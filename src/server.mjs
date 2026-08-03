import { createServer } from 'node:http';
import { readFile, stat, watch } from 'node:fs/promises';
import { createHash, timingSafeEqual } from 'node:crypto';
import { extname, resolve, join } from 'node:path';
import { homedir } from 'node:os';
import { URL } from 'node:url';
import { PulseStore } from './store.mjs';
import { collectSystemMetrics } from './system_metrics.mjs';
import { scanSessions } from './session_scanner.mjs';
import { fetchCodexSnapshot } from './codex_rpc.mjs';
import { DeviceLoginManager, ProfileRegistry } from './profiles.mjs';
import { OpenCodexClient, OpenCodexClientError } from './opencodex_client.mjs';
import { ImageJobError, ImageJobManager } from './image_jobs.mjs';
import { isAllowedMutationOrigin, parseAllowedMutationOrigins } from './request_security.mjs';

const VERSION = '1.0.0';
const homeDirectory = homedir() || process.env.HOME || process.cwd();
const projectRoot = resolve(import.meta.dirname ?? '.');

// Автоопределение путей: работаем как на сервере, так и на рабочей машине.
const HOST = process.env.PULSE_HOST ?? '127.0.0.1';
const PORT = Number(process.env.PULSE_PORT ?? 8765);
const PUBLIC_DIRECTORY = resolve(process.env.PULSE_PUBLIC_DIR ?? join(projectRoot, '..', 'public'));
const DATA_DIRECTORY = resolve(process.env.PULSE_DATA_DIR ?? join(projectRoot, '..', 'data'));
const DEFAULT_CODEX_HOME = resolve(process.env.PULSE_CODEX_HOME ?? join(homeDirectory, '.codex'));
const PROFILES_DIRECTORY = resolve(process.env.PULSE_PROFILES_DIR ?? join(homeDirectory, '.codex-profiles'));
const CREDENTIALS_PATH = resolve(process.env.PULSE_CREDENTIALS_PATH ?? join(homeDirectory, '.codex-pulse-access'));

// Демо-режим: позволяет запускать панель без настроенного Codex и пула аккаунтов.
const DEMO_MODE = /^(1|true|yes|on)$/i.test(String(process.env.PULSE_DEMO ?? ''));
// OpenCodex-пул подключается только когда явно указан url и включён флаг (или найден локальный сервис).
const OPENCODEX_URL = String(process.env.PULSE_OPENCODEX_URL ?? '').trim();
const OPENCODEX_ENABLED = !DEMO_MODE && (
  Boolean(OPENCODEX_URL)
  || /^(1|true|yes|on)$/i.test(String(process.env.PULSE_OPENCODEX_ENABLED ?? ''))
);

const PULSE_PORT = 8765;
const PUBLIC_ORIGIN = process.env.PULSE_PUBLIC_ORIGIN ?? `http://127.0.0.1:${PULSE_PORT}`;
const LOCAL_ORIGINS = `http://127.0.0.1:${PULSE_PORT},http://localhost:${PULSE_PORT},http://127.0.0.1:9876,http://localhost:9876`;
const MUTATION_ORIGINS = parseAllowedMutationOrigins(
  process.env.PULSE_MUTATION_ORIGINS
    ?? `${PUBLIC_ORIGIN},${LOCAL_ORIGINS}`,
);
const REFRESH_INTERVAL_MS = Math.max(30_000, Number(process.env.PULSE_REFRESH_INTERVAL_MS ?? 60_000));
const RPC_TIMEOUT_MS = Math.max(5_000, Number(process.env.PULSE_RPC_TIMEOUT_MS ?? 20_000));
const ALERT_THRESHOLDS = String(process.env.PULSE_ALERT_THRESHOLDS ?? '70,90,98')
  .split(',')
  .map(Number)
  .filter((value) => Number.isFinite(value) && value > 0 && value <= 100)
  .sort((left, right) => left - right);

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
});

const store = new PulseStore(DATA_DIRECTORY);
const registry = new ProfileRegistry({
  defaultCodexHome: DEFAULT_CODEX_HOME,
  profilesDirectory: PROFILES_DIRECTORY,
  store,
});
const openCodex = new OpenCodexClient({
  baseUrl: OPENCODEX_URL || 'http://127.0.0.1:10100',
  enabled: OPENCODEX_ENABLED,
});
const imageJobs = new ImageJobManager({
  baseUrl: OPENCODEX_URL || 'http://127.0.0.1:10100',
  dataDirectory: resolve(DATA_DIRECTORY, 'images'),
  getLastSuccess: () => store.getSetting('image_last_success_at'),
  setLastSuccess: (value) => store.setSetting('image_last_success_at', value),
});

function clamp(value, minimum = 0, maximum = 100) {
  return Math.max(minimum, Math.min(maximum, Number(value) || 0));
}

function maskEmail(email) {
  if (!email || !String(email).includes('@')) return null;
  const [local, domain] = String(email).split('@', 2);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'•'.repeat(Math.max(3, Math.min(8, local.length - visible.length)))}@${domain}`;
}

function windowKind(window, fallback = 'primary') {
  const minutes = Number(window?.windowMinutes);
  if (minutes >= 7 * 24 * 60) return 'weekly';
  if (minutes > 0 && minutes <= 6 * 60) return 'session';
  return fallback;
}

function windowLabel(kind, limitName = null) {
  if (limitName) return limitName;
  if (kind === 'session') return 'Лимит сессии';
  if (kind === 'weekly') return 'Недельный лимит';
  return 'Дополнительный лимит';
}

function normalizeWindow(window, fallbackKind, limitId = 'codex', limitName = null) {
  if (!window || !Number.isFinite(Number(window.usedPercent))) return null;
  const kind = windowKind(window, fallbackKind);
  const usedPercent = clamp(window.usedPercent);
  return {
    id: `${limitId}:${kind}`,
    limitId,
    kind,
    label: windowLabel(kind, limitName),
    usedPercent,
    remainingPercent: Number.isFinite(Number(window.remainingPercent))
      ? clamp(window.remainingPercent)
      : 100 - usedPercent,
    windowMinutes: Number(window.windowMinutes) || null,
    resetsAt: Number(window.resetsAt) || null,
  };
}

function normalizeRateLimits(rateLimits = {}) {
  const windows = [];
  const primary = normalizeWindow(rateLimits.primary, 'primary');
  const secondary = normalizeWindow(rateLimits.secondary, 'secondary');
  if (primary) windows.push(primary);
  if (secondary && !windows.some((item) => item.kind === secondary.kind && item.resetsAt === secondary.resetsAt)) {
    windows.push(secondary);
  }
  for (const group of rateLimits.additional ?? []) {
    const limitId = String(group.limitId ?? 'additional');
    const extraPrimary = normalizeWindow(group.primary, `${limitId}-primary`, limitId, group.limitName);
    const extraSecondary = normalizeWindow(group.secondary, `${limitId}-secondary`, limitId, group.limitName);
    if (extraPrimary) windows.push(extraPrimary);
    if (extraSecondary) windows.push(extraSecondary);
  }
  return {
    windows,
    credits: rateLimits.credits ?? null,
    spendControlReached: rateLimits.spendControlReached ?? null,
    rateLimitReachedType: rateLimits.rateLimitReachedType ?? null,
  };
}

function publicSession(session) {
  if (!session) return null;
  return {
    id: session.id,
    profileId: session.profileId,
    profileLabel: session.profileLabel,
    project: session.project,
    model: session.model,
    effort: session.effort,
    source: session.source,
    cliVersion: session.cliVersion,
    startedAt: session.startedAt,
    lastActivity: session.lastActivity,
    turns: session.turns,
    completedTurns: session.completedTurns,
    durationMs: session.durationMs,
    active: session.active,
    usage: session.usage,
    lastUsage: session.lastUsage,
    contextWindow: session.contextWindow,
    contextUsedTokens: session.contextUsedTokens,
    contextUsedPercent: session.contextUsedPercent,
    estimatedCredits: session.estimatedCredits,
  };
}

function safeError(error) {
  const message = String(error?.message ?? '');
  if (error instanceof OpenCodexClientError) return message;
  if (/timeout/i.test(message)) return 'Codex не ответил вовремя';
  if (/not authenticated|login|auth/i.test(message)) return 'Требуется вход в аккаунт';
  return 'Не удалось получить данные Codex';
}

function openCodexQuotaWindows(account) {
  const quota = account?.quota;
  if (!quota) return [];
  return [
    ['session', 'Лимит 5 часов', quota.fiveHourPercent, quota.fiveHourResetAt, 5 * 60],
    ['weekly', 'Недельный лимит', quota.weeklyPercent, quota.weeklyResetAt, 7 * 24 * 60],
    ['monthly', 'Месячный лимит', quota.monthlyPercent, quota.monthlyResetAt, 30 * 24 * 60],
  ].flatMap(([kind, label, usedPercent, resetsAt, windowMinutes]) => Number.isFinite(usedPercent) ? [{
    id: `opencodex:${account.id}:${kind}`,
    limitId: 'opencodex',
    kind,
    label,
    usedPercent,
    remainingPercent: Math.max(0, 100 - usedPercent),
    windowMinutes,
    resetsAt: Number(resetsAt) || null,
  }] : []);
}

function unavailableOpenCodex(error, cached = null) {
  if (cached) {
    return {
      ...cached,
      stale: true,
      error: safeError(error),
    };
  }
  return {
    available: false,
    version: null,
    generatedAt: new Date().toISOString(),
    stale: true,
    health: 'unavailable',
    accounts: [],
    error: safeError(error),
  };
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = index++;
      results[current] = await mapper(items[current], current);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

function profileCapacity(account) {
  if (!account.authenticated || account.health === 'error' || !account.windows.length) return -1;
  return Math.min(...account.windows.map((window) => window.remainingPercent));
}

class Collector {
  constructor() {
    this.snapshot = null;
    this.sessionData = null;
    this.lastRefreshAt = 0;
    this.refreshPromise = null;
    this.accountCache = new Map();
    this.openCodexCache = null;
    this.lastPruneAt = 0;
  }

  async refresh(force = false) {
    if (this.refreshPromise) return this.refreshPromise;
    if (!force && Date.now() - this.lastRefreshAt < Math.min(REFRESH_INTERVAL_MS / 2, 30_000)) {
      return this.snapshot;
    }
    this.refreshPromise = this.performRefresh(force)
      .finally(() => { this.refreshPromise = null; });
    return this.refreshPromise;
  }

  async performRefresh(force = false) {
    const startedAt = Date.now();
    const profiles = DEMO_MODE ? [] : await registry.list();
    const openCodexPromise = DEMO_MODE
      ? Promise.resolve(unavailableOpenCodex(new Error('Демо-режим: пул OpenCodex не подключён')))
      : openCodex.status({ forceRefresh: force })
          .then((snapshot) => {
            this.openCodexCache = snapshot;
            for (const account of snapshot.accounts) {
              const windows = openCodexQuotaWindows(account);
              if (!windows.length) continue;
              store.recordQuotaSnapshot({
                id: `opencodex:${account.id}`,
                label: account.alias || (account.isMain ? 'OpenCodex · основной' : account.id),
              }, {
                account: { planType: account.plan },
                rateLimits: { windows },
                source: 'opencodex',
              });
            }
            return snapshot;
          })
          .catch((error) => {
            console.error(JSON.stringify({
              level: 'warn',
              event: 'opencodex_snapshot_failed',
              message: safeError(error),
            }));
            return unavailableOpenCodex(error, this.openCodexCache);
          });
    const accounts = DEMO_MODE ? [] : await mapWithConcurrency(profiles, 2, async (profile) => {
      if (!profile.authenticated) {
        return {
          id: profile.id,
          label: profile.label,
          active: profile.active,
          managed: profile.managed,
          authenticated: false,
          emailMasked: null,
          plan: null,
          health: 'unauthenticated',
          stale: false,
          source: null,
          fetchedAt: null,
          windows: [],
          credits: null,
          error: 'Войдите в аккаунт',
        };
      }
      try {
        const raw = await fetchCodexSnapshot({
          codexHome: profile.codexHome,
          timeoutMs: RPC_TIMEOUT_MS,
          refreshToken: false,
        });
        const normalized = normalizeRateLimits(raw.rateLimits);
        const account = {
          id: profile.id,
          label: profile.label,
          active: profile.active,
          managed: profile.managed,
          authenticated: true,
          emailMasked: maskEmail(raw.account?.email),
          plan: raw.account?.planType ?? null,
          health: normalized.rateLimitReachedType ? 'warning' : 'ok',
          stale: false,
          source: raw.source,
          fetchedAt: raw.fetchedAt,
          windows: normalized.windows,
          credits: normalized.credits,
          spendControlReached: normalized.spendControlReached,
          rateLimitReachedType: normalized.rateLimitReachedType,
          error: null,
        };
        this.accountCache.set(profile.id, account);
        store.recordQuotaSnapshot(profile, {
          account: raw.account,
          rateLimits: { windows: normalized.windows },
          source: raw.source,
        });
        return account;
      } catch (error) {
        console.error(JSON.stringify({
          level: 'warn',
          event: 'codex_snapshot_failed',
          profileId: profile.id,
          message: safeError(error),
        }));
        const cached = this.accountCache.get(profile.id);
        if (cached) {
          return {
            ...cached,
            active: profile.active,
            health: 'warning',
            stale: true,
            error: safeError(error),
          };
        }
        return {
          id: profile.id,
          label: profile.label,
          active: profile.active,
          managed: profile.managed,
          authenticated: true,
          emailMasked: null,
          plan: null,
          health: 'error',
          stale: true,
          source: null,
          fetchedAt: null,
          windows: [],
          credits: null,
          error: safeError(error),
        };
      }
    });

    const [sessionData, system, openCodexSnapshot] = await Promise.all([
      DEMO_MODE ? { usage: { totalTokens: 0, cachedTokens: 0, rawTokens: 0, forkOverlapTokens: 0, rollouts: 0, threads: 0 }, models: [], sessions: [], daily: [], activeSession: null, generatedAt: new Date().toISOString() } : scanSessions(profiles, { days: 30, maxFiles: 1500 }),
      collectSystemMetrics(),
      openCodexPromise,
    ]);
    this.sessionData = sessionData;
    const ranked = [...accounts]
      .map((account) => ({ account, capacity: profileCapacity(account) }))
      .filter((item) => item.capacity >= 0)
      .sort((left, right) => right.capacity - left.capacity);
    const recommended = ranked[0]?.account ?? null;
    const readyAccounts = accounts.filter((account) => account.authenticated && account.health !== 'error');
    const quotaGroups = new Map();
    for (const account of readyAccounts) {
      for (const window of account.windows) {
        const group = quotaGroups.get(window.kind) ?? [];
        group.push(window);
        quotaGroups.set(window.kind, group);
      }
    }
    const aggregateWindows = [...quotaGroups.entries()].map(([kind, windows]) => ({
      kind,
      label: windowLabel(kind),
      accounts: windows.length,
      averageUsedPercent: windows.reduce((sum, item) => sum + item.usedPercent, 0) / windows.length,
      averageRemainingPercent: windows.reduce((sum, item) => sum + item.remainingPercent, 0) / windows.length,
      bestRemainingPercent: Math.max(...windows.map((item) => item.remainingPercent)),
    }));

    this.recordAlerts(accounts, system, openCodexSnapshot);
    if (Date.now() - this.lastPruneAt > 24 * 60 * 60 * 1000) {
      store.prune(45);
      this.lastPruneAt = Date.now();
    }
    const activeSession = publicSession(sessionData.activeSession);
    this.snapshot = {
      schemaVersion: 1,
      version: VERSION,
      mode: DEMO_MODE ? 'demo' : 'runtime',
      opencodexEnabled: OPENCODEX_ENABLED,
      generatedAt: new Date().toISOString(),
      refreshDurationMs: Date.now() - startedAt,
      refreshIntervalSeconds: REFRESH_INTERVAL_MS / 1000,
      stale: accounts.some((account) => account.stale) || openCodexSnapshot.stale,
      activeProfile: registry.activeId(),
      recommendedProfile: recommended ? {
        id: recommended.id,
        label: recommended.label,
        remainingPercent: profileCapacity(recommended),
      } : null,
      accounts,
      aggregate: {
        profilesTotal: accounts.length,
        profilesReady: readyAccounts.length,
        openCodexProfilesTotal: openCodexSnapshot.accounts?.length ?? 0,
        openCodexProfilesReady: (openCodexSnapshot.accounts ?? [])
          .filter((account) => !account.paused && !account.needsReauth && account.health === 'healthy').length,
        nominalRemainingAccounts: ranked.reduce((sum, item) => sum + item.capacity / 100, 0),
        windows: aggregateWindows,
      },
      usage: sessionData.usage,
      models: sessionData.models,
      context: activeSession ? {
        usedTokens: activeSession.contextUsedTokens,
        windowTokens: activeSession.contextWindow,
        usedPercent: activeSession.contextUsedPercent,
      } : null,
      activeSession,
      recentSessions: sessionData.sessions.slice(0, 8).map(publicSession),
      alerts: store.recentAlerts(25),
      opencodex: openCodexSnapshot,
      visualAssets: {
        enabled: true,
        preferredModel: 'gpt-image-2',
        snapshot: 'gpt-image-2-2026-04-21',
        imagegenSkill: 'installed',
        webAssetSkill: 'craft-web-visual-assets',
        openCodexRelay: Boolean(
          openCodexSnapshot.available
          && openCodexSnapshot.accountMode === 'pool'
          && (openCodexSnapshot.accounts ?? []).some((account) => account.hasCredential && !account.needsReauth),
        ),
        note: 'Hero, banner, OG и иллюстрации: Imagegen → оптимизация → responsive QA',
      },
      system,
      service: {
        status: DEMO_MODE
          ? 'ok'
          : accounts.some((account) => account.health === 'error')
            || !openCodexSnapshot.available
            || openCodexSnapshot.health === 'at-risk'
            ? 'degraded'
            : 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
      },
    };
    this.lastRefreshAt = Date.now();
    return this.snapshot;
  }

  recordAlerts(accounts, system, openCodexSnapshot) {
    for (const account of accounts) {
      if (!account.authenticated) continue;
      if (account.health === 'error' || account.stale) {
        store.addAlert({
          profileId: account.id,
          severity: 'warning',
          code: 'account-stale',
          message: `Данные профиля «${account.label}» временно недоступны`,
        });
      }
      for (const window of account.windows) {
        const crossed = ALERT_THRESHOLDS.filter((threshold) => window.usedPercent >= threshold).at(-1);
        if (!crossed) continue;
        store.addAlert({
          profileId: account.id,
          severity: crossed >= 98 ? 'critical' : crossed >= 90 ? 'warning' : 'info',
          code: `quota-${window.kind}-${crossed}`,
          message: `Профиль «${account.label}»: использовано ${Math.round(window.usedPercent)}% — ${window.label.toLowerCase()}`,
          metadata: { kind: window.kind, usedPercent: window.usedPercent, threshold: crossed },
        });
      }
    }
    for (const account of openCodexSnapshot.accounts ?? []) {
      const label = account.alias || (account.isMain ? 'Основной OpenCodex' : account.id);
      if (account.needsReauth || account.health !== 'healthy') {
        store.addAlert({
          profileId: `opencodex:${account.id}`,
          severity: account.needsReauth ? 'critical' : 'warning',
          code: account.needsReauth ? 'opencodex-reauth' : 'opencodex-health',
          message: account.needsReauth
            ? `OpenCodex «${label}»: требуется повторный вход`
            : `OpenCodex «${label}»: состояние ${account.health}`,
        });
      }
      for (const window of openCodexQuotaWindows(account)) {
        const crossed = ALERT_THRESHOLDS.filter((threshold) => window.usedPercent >= threshold).at(-1);
        if (!crossed) continue;
        store.addAlert({
          profileId: `opencodex:${account.id}`,
          severity: crossed >= 98 ? 'critical' : crossed >= 90 ? 'warning' : 'info',
          code: `opencodex-quota-${window.kind}-${crossed}`,
          message: `OpenCodex «${label}»: использовано ${Math.round(window.usedPercent)}% — ${window.label.toLowerCase()}`,
          metadata: { kind: window.kind, usedPercent: window.usedPercent, threshold: crossed },
        });
      }
    }
    if (system.disk.usedPercent >= 85) {
      store.addAlert({
        severity: system.disk.usedPercent >= 92 ? 'critical' : 'warning',
        code: 'disk-pressure',
        message: `Диск VDS заполнен на ${Math.round(system.disk.usedPercent)}%`,
      });
    }
    if (system.memory.usedPercent >= 90) {
      store.addAlert({
        severity: 'warning',
        code: 'memory-pressure',
        message: `Оперативная память занята на ${Math.round(system.memory.usedPercent)}%`,
      });
    }
  }
}

const collector = new Collector();
const loginManager = new DeviceLoginManager({
  onComplete: async (entry) => {
    if (entry.success) {
      store.addAlert({
        profileId: entry.profileId,
        severity: 'info',
        code: 'account-login',
        message: `Вход в профиль «${entry.profileLabel}» выполнен`,
      });
      await collector.refresh(true);
    }
  },
});

function securityHeaders(isApi = false) {
  return {
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    ...(isApi ? { 'Cache-Control': 'no-store, max-age=0' } : {}),
  };
}

function sendJson(response, statusCode, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(statusCode, {
    ...securityHeaders(true),
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  response.end(body);
}

function sendError(response, statusCode, message, code = 'request_error') {
  sendJson(response, statusCode, { error: { code, message } });
}

function sendPrivateImage(response, file) {
  response.writeHead(200, {
    ...securityHeaders(true),
    'Content-Type': file.mimeType,
    'Content-Length': file.buffer.length,
    'Content-Disposition': `inline; filename="${file.filename}"`,
    'Cache-Control': 'private, no-store, max-age=0',
  });
  response.end(file.buffer);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function claimTokenMatches(token, expectedHash) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || !/^[a-f0-9]{64}$/.test(expectedHash ?? '')) return false;
  const actual = Buffer.from(createHash('sha256').update(token).digest('hex'), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function readPulseCredentials() {
  const content = await readFile(CREDENTIALS_PATH, 'utf8');
  const fields = Object.fromEntries(content.split(/\r?\n/).flatMap((line) => {
    const index = line.indexOf('=');
    return index > 0 ? [[line.slice(0, index), line.slice(index + 1)]] : [];
  }));
  if (!fields.URL || !fields.USERNAME || !fields.PASSWORD) throw new Error('Файл доступа неполный');
  return { url: fields.URL, username: fields.USERNAME, password: fields.PASSWORD };
}

async function serveCredentialClaim(token, response) {
  const expectedHash = store.getSetting('access_claim_hash');
  const expiresAt = Number(store.getSetting('access_claim_expires_at', 0));
  const claimedAt = Number(store.getSetting('access_claim_claimed_at', 0));
  const now = Date.now();
  const viewingDeadline = claimedAt ? claimedAt + 15 * 60 * 1000 : expiresAt;
  if (!claimTokenMatches(token, expectedHash) || !expiresAt || now > expiresAt || now > viewingDeadline) {
    return sendError(response, 410, 'Приватная ссылка недействительна или уже истекла', 'claim_expired');
  }
  if (!claimedAt) store.setSetting('access_claim_claimed_at', now);
  const credentials = await readPulseCredentials();
  const availableUntil = Math.min(expiresAt, claimedAt ? viewingDeadline : now + 15 * 60 * 1000);
  const body = `<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Доступ к Codex Pulse</title><link rel="stylesheet" href="/styles.css"><script defer src="/claim.js"></script></head>
<body><main class="claim-shell"><section class="claim-card">
<p class="eyebrow">Приватная записка</p><h1>Доступ к Codex Pulse</h1>
<p class="claim-note">Ссылка доступна только 15 минут после первого открытия. Не пересылайте её.</p>
<label>Адрес</label><div class="claim-row"><input id="claim-url" readonly value="${escapeHtml(credentials.url)}"><button type="button" data-copy="claim-url">Копировать</button></div>
<label>Логин</label><div class="claim-row"><input id="claim-user" readonly value="${escapeHtml(credentials.username)}"><button type="button" data-copy="claim-user">Копировать</button></div>
<label>Пароль</label><div class="claim-row"><input id="claim-password" readonly value="${escapeHtml(credentials.password)}"><button type="button" data-copy="claim-password">Копировать</button></div>
<a class="claim-open" href="${escapeHtml(credentials.url)}">Открыть Codex Pulse</a>
<p class="claim-expiry">Доступ к записке до ${escapeHtml(new Date(availableUntil).toLocaleString('ru-RU', { timeZone: 'Europe/Kyiv' }))}</p>
</section></main></body></html>`;
  response.writeHead(200, {
    ...securityHeaders(false),
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store, max-age=0',
    Pragma: 'no-cache',
  });
  response.end(body);
}

function assertLocalRequest(request) {
  const address = request.socket.remoteAddress;
  if (address !== '127.0.0.1' && address !== '::1' && address !== '::ffff:127.0.0.1') {
    throw Object.assign(new Error('Доступ разрешён только через локальный reverse proxy'), { statusCode: 403 });
  }
}

function assertMutationRequest(request) {
  assertLocalRequest(request);
  if (request.headers['x-codex-pulse-request'] !== '1') {
    throw Object.assign(new Error('Отсутствует защитный заголовок запроса'), { statusCode: 403 });
  }
  const origin = request.headers.origin;
  if (!isAllowedMutationOrigin(origin, MUTATION_ORIGINS)) {
    throw Object.assign(new Error('Источник запроса не разрешён'), { statusCode: 403 });
  }
}

async function readJsonBody(request, maximumBytes = 16 * 1024) {
  const contentType = String(request.headers['content-type'] ?? '');
  if (!contentType.startsWith('application/json')) {
    throw Object.assign(new Error('Ожидается application/json'), { statusCode: 415 });
  }
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > maximumBytes) {
      throw Object.assign(new Error('Тело запроса слишком большое'), { statusCode: 413 });
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw Object.assign(new Error('Некорректный JSON'), { statusCode: 400 });
  }
}

function historyDays(range) {
  if (range === '30d') return 30;
  if (range === '7d') return 7;
  return 1;
}

function decodePathSegment(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    throw Object.assign(new Error('Некорректный URL'), { statusCode: 400 });
  }
}

function prometheusEscape(value) {
  return String(value).replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n');
}

function buildPrometheus(snapshot) {
  const lines = [
    '# HELP codex_pulse_info Codex Pulse build information.',
    '# TYPE codex_pulse_info gauge',
    `codex_pulse_info{version="${VERSION}",codex_version="${prometheusEscape(snapshot.system.codexVersion)}"} 1`,
    '# HELP codex_pulse_quota_used_percent Used Codex quota percent.',
    '# TYPE codex_pulse_quota_used_percent gauge',
  ];
  for (const account of snapshot.accounts) {
    for (const window of account.windows) {
      lines.push(`codex_pulse_quota_used_percent{profile="${prometheusEscape(account.id)}",window="${prometheusEscape(window.kind)}"} ${window.usedPercent}`);
      lines.push(`codex_pulse_quota_remaining_percent{profile="${prometheusEscape(account.id)}",window="${prometheusEscape(window.kind)}"} ${window.remainingPercent}`);
      if (window.resetsAt) lines.push(`codex_pulse_quota_resets_at_seconds{profile="${prometheusEscape(account.id)}",window="${prometheusEscape(window.kind)}"} ${window.resetsAt}`);
    }
  }
  for (const account of snapshot.opencodex?.accounts ?? []) {
    for (const window of openCodexQuotaWindows(account)) {
      lines.push(`codex_pulse_quota_used_percent{profile="${prometheusEscape(`opencodex:${account.id}`)}",window="${prometheusEscape(window.kind)}"} ${window.usedPercent}`);
      lines.push(`codex_pulse_quota_remaining_percent{profile="${prometheusEscape(`opencodex:${account.id}`)}",window="${prometheusEscape(window.kind)}"} ${window.remainingPercent}`);
      if (window.resetsAt) lines.push(`codex_pulse_quota_resets_at_seconds{profile="${prometheusEscape(`opencodex:${account.id}`)}",window="${prometheusEscape(window.kind)}"} ${window.resetsAt}`);
    }
  }
  lines.push(`codex_pulse_opencodex_accounts ${snapshot.opencodex?.accounts?.length ?? 0}`);
  lines.push(`codex_pulse_opencodex_service_protected ${snapshot.opencodex?.rebootSafe ? 1 : 0}`);
  lines.push(`codex_pulse_tokens_total ${snapshot.usage.totalTokens}`);
  lines.push(`codex_pulse_tokens_raw_total ${snapshot.usage.rawTokens ?? snapshot.usage.totalTokens}`);
  lines.push(`codex_pulse_tokens_fork_overlap_total ${snapshot.usage.forkOverlapTokens ?? 0}`);
  lines.push(`codex_pulse_tokens_cached_total ${snapshot.usage.cachedTokens}`);
  lines.push(`codex_pulse_sessions_scanned ${snapshot.usage.rollouts ?? collector.sessionData?.sessions.length ?? 0}`);
  lines.push(`codex_pulse_rollouts_scanned ${snapshot.usage.rollouts ?? collector.sessionData?.sessions.length ?? 0}`);
  lines.push(`codex_pulse_threads_scanned ${snapshot.usage.threads ?? collector.sessionData?.sessions.length ?? 0}`);
  lines.push(`codex_pulse_vds_disk_used_percent ${snapshot.system.disk.usedPercent}`);
  lines.push(`codex_pulse_vds_memory_used_percent ${snapshot.system.memory.usedPercent}`);
  return `${lines.join('\n')}\n`;
}

async function serveStatic(pathname, response) {
  let relativePath = pathname === '/' ? '/index.html' : pathname;
  try {
    relativePath = decodeURIComponent(relativePath);
  } catch {
    sendError(response, 400, 'Некорректный путь');
    return;
  }
  const path = resolve(PUBLIC_DIRECTORY, `.${relativePath}`);
  if (!path.startsWith(`${PUBLIC_DIRECTORY}/`)) {
    sendError(response, 404, 'Файл не найден');
    return;
  }
  try {
    const metadata = await stat(path);
    if (!metadata.isFile()) throw new Error('not file');
    const content = await readFile(path);
    response.writeHead(200, {
      ...securityHeaders(false),
      'Content-Type': MIME_TYPES[extname(path)] ?? 'application/octet-stream',
      'Content-Length': content.length,
      'Cache-Control': ['.html', '.css', '.js'].includes(extname(path)) ? 'no-cache' : 'public, max-age=3600',
    });
    response.end(content);
  } catch {
    sendError(response, 404, 'Файл не найден');
  }
}

async function handleApi(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/api/models/check') {
    const model = url.searchParams.get('model') ?? '';
    return sendJson(response, 200, await imageJobs.checkModel(model));
  }
  if (request.method === 'GET' && url.pathname === '/api/images/gallery') {
    return sendJson(response, 200, imageJobs.gallery());
  }
  const imageFileMatch = /^\/api\/images\/jobs\/([^/]+)\/files\/([^/]+)$/.exec(url.pathname);
  if (request.method === 'GET' && imageFileMatch) {
    const file = await imageJobs.file(decodePathSegment(imageFileMatch[1]), decodePathSegment(imageFileMatch[2]));
    return sendPrivateImage(response, file);
  }
  const imageJobMatch = /^\/api\/images\/jobs\/([^/]+)$/.exec(url.pathname);
  if (request.method === 'GET' && imageJobMatch) {
    return sendJson(response, 200, imageJobs.get(decodePathSegment(imageJobMatch[1])));
  }
  if (request.method === 'GET' && url.pathname === '/api/snapshot') {
    const snapshot = await collector.refresh(false);
    if (!snapshot) return sendError(response, 503, 'Метрики ещё собираются', 'not_ready');
    return sendJson(response, 200, snapshot);
  }
  if (request.method === 'GET' && url.pathname === '/api/history') {
    const range = ['24h', '7d', '30d'].includes(url.searchParams.get('range'))
      ? url.searchParams.get('range')
      : '24h';
    await collector.refresh(false);
    const cutoff = Date.now() - historyDays(range) * 24 * 60 * 60 * 1000;
    return sendJson(response, 200, {
      range,
      generatedAt: new Date().toISOString(),
      series: store.history(range),
      tokenDaily: (collector.sessionData?.daily ?? []).filter((row) => Date.parse(`${row.date}T00:00:00Z`) >= cutoff),
    });
  }
  if (request.method === 'GET' && url.pathname === '/api/sessions') {
    await collector.refresh(false);
    const sessions = (collector.sessionData?.sessions ?? []).slice(0, 200).map(publicSession);
    return sendJson(response, 200, {
      generatedAt: collector.sessionData?.generatedAt ?? new Date().toISOString(),
      count: sessions.length,
      sessions,
    });
  }
  if (request.method === 'GET' && url.pathname === '/api/system') {
    const snapshot = await collector.refresh(false);
    return sendJson(response, 200, snapshot?.system ?? await collectSystemMetrics());
  }
  if (request.method === 'GET' && url.pathname === '/api/accounts') {
    const snapshot = await collector.refresh(false);
    return sendJson(response, 200, {
      activeProfile: registry.activeId(),
      recommendedProfile: snapshot?.recommendedProfile ?? null,
      accounts: snapshot?.accounts ?? [],
      cli: {
        command: 'codex-profile cli <профиль>',
        smartCommand: 'codexx --auto',
      },
    });
  }
  if (request.method === 'GET' && url.pathname === '/api/opencodex') {
    const snapshot = await collector.refresh(false);
    return sendJson(response, 200, snapshot?.opencodex ?? unavailableOpenCodex(new Error('OpenCodex ещё не опрошен')));
  }
  const loginStatusMatch = /^\/api\/accounts\/login\/([0-9a-f-]+)$/.exec(url.pathname);
  if (request.method === 'GET' && loginStatusMatch) {
    const login = loginManager.status(loginStatusMatch[1]);
    return login ? sendJson(response, 200, login) : sendError(response, 404, 'Попытка входа не найдена');
  }
  const openCodexLoginStatusMatch = /^\/api\/opencodex\/login\/([^/]+)$/.exec(url.pathname);
  if (request.method === 'GET' && openCodexLoginStatusMatch) {
    const flowId = decodePathSegment(openCodexLoginStatusMatch[1]);
    const accountId = url.searchParams.get('accountId') || undefined;
    const reauth = url.searchParams.get('reauth') === '1';
    const login = await openCodex.loginStatus(flowId, { accountId, reauth });
    if (login.status === 'done') await collector.refresh(true);
    return sendJson(response, 200, login);
  }

  if (request.method === 'POST') assertMutationRequest(request);
  if (request.method === 'POST' && url.pathname === '/api/images/jobs') {
    const body = await readJsonBody(request, 128 * 1024);
    return sendJson(response, 202, imageJobs.create(body));
  }
  const imageJobCancelMatch = /^\/api\/images\/jobs\/([^/]+)\/cancel$/.exec(url.pathname);
  if (request.method === 'POST' && imageJobCancelMatch) {
    return sendJson(response, 200, imageJobs.cancel(decodePathSegment(imageJobCancelMatch[1])));
  }
  const imageJobDeleteMatch = /^\/api\/images\/jobs\/([^/]+)\/delete$/.exec(url.pathname);
  if (request.method === 'POST' && imageJobDeleteMatch) {
    return sendJson(response, 200, await imageJobs.delete(decodePathSegment(imageJobDeleteMatch[1])));
  }
  if (request.method === 'POST' && url.pathname === '/api/refresh') {
    const snapshot = await collector.refresh(true);
    return sendJson(response, 200, { ok: true, generatedAt: snapshot.generatedAt });
  }
  if (request.method === 'POST' && url.pathname === '/api/opencodex/refresh') {
    const snapshot = await collector.refresh(true);
    return sendJson(response, 200, { ok: true, opencodex: snapshot.opencodex });
  }
  if (request.method === 'POST' && url.pathname === '/api/opencodex/settings') {
    const body = await readJsonBody(request);
    const opencodex = await openCodex.updateSettings({
      strategy: body.strategy,
      stickyLimit: body.stickyLimit,
      autoSwitchThreshold: body.autoSwitchThreshold,
    });
    collector.openCodexCache = opencodex;
    await collector.refresh(true);
    return sendJson(response, 200, { ok: true, opencodex });
  }
  if (request.method === 'POST' && url.pathname === '/api/opencodex/login') {
    const body = await readJsonBody(request);
    const login = await openCodex.startLogin({
      accountId: body.accountId,
      reauth: body.reauth === true,
    });
    return sendJson(response, 202, login);
  }
  const openCodexLoginCodeMatch = /^\/api\/opencodex\/login\/([^/]+)\/code$/.exec(url.pathname);
  if (request.method === 'POST' && openCodexLoginCodeMatch) {
    const flowId = decodePathSegment(openCodexLoginCodeMatch[1]);
    const body = await readJsonBody(request);
    await openCodex.submitLoginCode(flowId, body.input);
    return sendJson(response, 202, { ok: true });
  }
  const openCodexLoginCancelMatch = /^\/api\/opencodex\/login\/([^/]+)\/cancel$/.exec(url.pathname);
  if (request.method === 'POST' && openCodexLoginCancelMatch) {
    const flowId = decodePathSegment(openCodexLoginCancelMatch[1]);
    await openCodex.cancelLogin(flowId);
    return sendJson(response, 200, { ok: true });
  }
  const openCodexActivateMatch = /^\/api\/opencodex\/accounts\/([^/]+)\/activate$/.exec(url.pathname);
  if (request.method === 'POST' && openCodexActivateMatch) {
    const accountId = decodePathSegment(openCodexActivateMatch[1]);
    await openCodex.activate(accountId);
    const snapshot = await collector.refresh(true);
    return sendJson(response, 200, { ok: true, opencodex: snapshot.opencodex });
  }
  const openCodexPauseMatch = /^\/api\/opencodex\/accounts\/([^/]+)\/pause$/.exec(url.pathname);
  if (request.method === 'POST' && openCodexPauseMatch) {
    const accountId = decodePathSegment(openCodexPauseMatch[1]);
    const body = await readJsonBody(request);
    await openCodex.pause(accountId, body.paused);
    const snapshot = await collector.refresh(true);
    return sendJson(response, 200, { ok: true, opencodex: snapshot.opencodex });
  }
  if (request.method === 'POST' && url.pathname === '/api/accounts') {
    const body = await readJsonBody(request);
    const profile = await registry.create(String(body.id ?? ''), body.label);
    await collector.refresh(true);
    return sendJson(response, 201, {
      profile: { id: profile.id, label: profile.label, authenticated: false, active: false },
      next: 'login',
    });
  }
  const loginMatch = /^\/api\/accounts\/([a-z0-9_-]+)\/login$/.exec(url.pathname);
  if (request.method === 'POST' && loginMatch) {
    const profile = await registry.get(loginMatch[1]);
    if (!profile) return sendError(response, 404, 'Профиль не найден');
    const login = await loginManager.start(profile);
    return sendJson(response, 202, login);
  }
  const activateMatch = /^\/api\/accounts\/([a-z0-9_-]+)\/activate$/.exec(url.pathname);
  if (request.method === 'POST' && activateMatch) {
    const profile = await registry.activate(activateMatch[1]);
    await collector.refresh(true);
    return sendJson(response, 200, {
      ok: true,
      activeProfile: profile.id,
      message: `Профиль «${profile.label}» выбран для codexx`,
    });
  }
  return sendError(response, 404, 'API-метод не найден', 'not_found');
}

const server = createServer(async (request, response) => {
  const startedAt = Date.now();
  try {
    assertLocalRequest(request);
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (url.pathname === '/health') {
      const ready = Boolean(collector.snapshot);
      return sendJson(response, ready ? 200 : 503, {
        status: ready ? collector.snapshot.service.status : 'starting',
        version: VERSION,
        generatedAt: collector.snapshot?.generatedAt ?? null,
      });
    }
    if (url.pathname === '/metrics') {
      const snapshot = await collector.refresh(false);
      if (!snapshot) return sendError(response, 503, 'Метрики ещё собираются');
      const body = buildPrometheus(snapshot);
      response.writeHead(200, {
        ...securityHeaders(true),
        'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
        'Content-Length': Buffer.byteLength(body),
      });
      return response.end(body);
    }
    const claimMatch = /^\/claim\/([A-Za-z0-9_-]{43})$/.exec(url.pathname);
    if (request.method === 'GET' && claimMatch) return await serveCredentialClaim(claimMatch[1], response);
    if (url.pathname.startsWith('/api/')) return await handleApi(request, response, url);
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return sendError(response, 405, 'Метод не поддерживается');
    }
    return await serveStatic(url.pathname, response);
  } catch (error) {
    const statusCode = Number(error.statusCode) || 500;
    if (statusCode >= 500) {
      console.error(JSON.stringify({ level: 'error', event: 'request_failed', message: safeError(error) }));
    }
    const publicMessage = error instanceof OpenCodexClientError || error instanceof ImageJobError
      ? error.message
      : statusCode >= 500 ? 'Внутренняя ошибка сервиса' : error.message;
    if (!response.headersSent) sendError(response, statusCode, publicMessage);
    else response.end();
  } finally {
    if (request.url?.startsWith('/api/') && Date.now() - startedAt > 1000) {
      console.log(JSON.stringify({ level: 'info', event: 'slow_request', path: request.url.split('?')[0], durationMs: Date.now() - startedAt }));
    }
  }
});

try {
  await registry.initialize();
} catch (error) {
  if (!DEMO_MODE) throw error;
}
try {
  await imageJobs.initialize();
} catch (error) {
  if (!DEMO_MODE) throw error;
}
server.listen(PORT, HOST, () => {
  console.log(JSON.stringify({
    level: 'info',
    event: 'server_started',
    address: `${HOST}:${PORT}`,
    version: VERSION,
  }));
});
collector.refresh(true).catch((error) => {
  console.error(JSON.stringify({ level: 'error', event: 'initial_refresh_failed', message: safeError(error) }));
});
const refreshTimer = setInterval(() => {
  collector.refresh(true).catch((error) => {
    console.error(JSON.stringify({ level: 'warn', event: 'refresh_failed', message: safeError(error) }));
  });
}, REFRESH_INTERVAL_MS);
refreshTimer.unref();

let shutdownStarted = false;

function shutdown(signal) {
  if (shutdownStarted) return;
  shutdownStarted = true;
  console.log(JSON.stringify({ level: 'info', event: 'shutdown', signal }));
  clearInterval(refreshTimer);
  loginManager.close();
  const serverClosed = new Promise((resolvePromise) => server.close(resolvePromise));
  const forcedExit = setTimeout(() => process.exit(1), 5000);
  forcedExit.unref();
  Promise.allSettled([serverClosed, imageJobs.close()]).then(() => {
    clearTimeout(forcedExit);
    store.close();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
