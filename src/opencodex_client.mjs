import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const DEFAULT_BASE_URL = 'http://127.0.0.1:10100';
const DEFAULT_TIMEOUT_MS = 12_000;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const ACCOUNT_ID = /^(?:__main__|[A-Za-z0-9][A-Za-z0-9._:-]{0,127})$/;
const FLOW_ID = /^[A-Za-z0-9._:-]{1,160}$/;
const STRATEGIES = new Set(['quota', 'round-robin', 'fill-first']);

function clampPercent(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : null;
}

function finiteNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function unquote(value) {
  const trimmed = String(value ?? '').trim();
  if (trimmed.length >= 2 && ((trimmed.startsWith('"') && trimmed.endsWith('"'))
    || (trimmed.startsWith("'") && trimmed.endsWith("'")))) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function tokenFromEnvironmentFile(path = '/etc/opencodex.env') {
  try {
    const content = readFileSync(path, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const match = /^\s*(?:export\s+)?OPENCODEX_ADMIN_AUTH_TOKEN\s*=\s*(.*?)\s*$/.exec(line);
      if (match) return unquote(match[1]);
    }
  } catch {
    return '';
  }
  return '';
}

export function loadOpenCodexAdminToken() {
  const candidates = [
    process.env.PULSE_OPENCODEX_ADMIN_TOKEN,
    process.env.OPENCODEX_ADMIN_AUTH_TOKEN,
    tokenFromEnvironmentFile(),
    (() => {
      const home = homedir() || process.env.HOME || '';
      const path = home ? join(home, '.opencodex', 'admin-api-token') : '';
      if (!path) return '';
      try { return readFileSync(path, 'utf8').trim(); } catch { return ''; }
    })(),
  ];
  return candidates.map((value) => String(value ?? '').trim()).find(Boolean) ?? '';
}

function validateBaseUrl(value) {
  const url = new URL(value);
  const loopback = url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '[::1]';
  if (url.protocol !== 'http:' || !loopback || url.username || url.password || url.search || url.hash) {
    throw new Error('OpenCodex должен быть доступен только по локальному HTTP-адресу');
  }
  url.pathname = url.pathname.replace(/\/+$/, '');
  return url;
}

function maskEmail(value) {
  const email = typeof value === 'string' ? value.trim() : '';
  if (!email.includes('@')) return null;
  const [local, domain] = email.split('@', 2);
  if (!local || !domain) return null;
  if (local.includes('*') || local.includes('•')) return `${local}@${domain}`;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'•'.repeat(Math.max(3, Math.min(8, local.length - visible.length)))}@${domain}`;
}

function normalizeQuota(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const quota = {
    fiveHourPercent: clampPercent(raw.fiveHourPercent),
    weeklyPercent: clampPercent(raw.weeklyPercent),
    monthlyPercent: clampPercent(raw.monthlyPercent),
    fiveHourResetAt: finiteNumber(raw.fiveHourResetAt),
    weeklyResetAt: finiteNumber(raw.weeklyResetAt),
    monthlyResetAt: finiteNumber(raw.monthlyResetAt),
    resetCredits: finiteNumber(raw.resetCredits),
    updatedAt: finiteNumber(raw.updatedAt),
  };
  return Object.values(quota).some((value) => value !== null) ? quota : null;
}

function normalizeHealth(raw) {
  if (typeof raw === 'string') return raw.slice(0, 40);
  if (raw && typeof raw.status === 'string') return raw.status.slice(0, 40);
  return 'unknown';
}

function normalizeAccount(raw, activeId) {
  const id = typeof raw?.id === 'string' && ACCOUNT_ID.test(raw.id) ? raw.id : null;
  if (!id) return null;
  return {
    id,
    alias: typeof raw.alias === 'string' ? raw.alias.slice(0, 80) : null,
    emailMasked: maskEmail(raw.email),
    plan: typeof raw.plan === 'string' ? raw.plan.slice(0, 40) : null,
    isMain: raw.isMain === true,
    active: id === activeId,
    paused: raw.paused === true,
    needsReauth: raw.needsReauth === true,
    hasCredential: raw.hasCredential === true,
    health: normalizeHealth(raw.health),
    quota: normalizeQuota(raw.quota),
  };
}

function readInstalledVersion() {
  for (const path of [
    '/usr/lib/node_modules/@bitkyc08/opencodex/package.json',
    '/opt/opencodex/package.json',
  ]) {
    try {
      const parsed = JSON.parse(readFileSync(path, 'utf8'));
      if (typeof parsed.version === 'string') return parsed.version;
    } catch {
      continue;
    }
  }
  return null;
}

export class OpenCodexClientError extends Error {
  constructor(message, { statusCode = 502, upstreamStatus = null } = {}) {
    super(message);
    this.name = 'OpenCodexClientError';
    this.statusCode = statusCode;
    this.upstreamStatus = upstreamStatus;
  }
}

export class OpenCodexClient {
  constructor({
    baseUrl = process.env.PULSE_OPENCODEX_URL ?? DEFAULT_BASE_URL,
    timeoutMs = Number(process.env.PULSE_OPENCODEX_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS),
    tokenProvider = loadOpenCodexAdminToken,
    fetchImpl = globalThis.fetch,
    enabled = true,
  } = {}) {
    this.baseUrl = validateBaseUrl(baseUrl);
    this.timeoutMs = Math.max(2_000, Number(timeoutMs) || DEFAULT_TIMEOUT_MS);
    this.tokenProvider = tokenProvider;
    this.fetchImpl = fetchImpl;
    this.version = readInstalledVersion();
    this.enabled = enabled === true;
  }

  assertEnabled() {
    if (!this.enabled) {
      throw new OpenCodexClientError('OpenCodex-пул отключён (PULSE_OPENCODEX_ENABLED/URL)', { statusCode: 501 });
    }
  }

  validateAccountId(value) {
    const id = String(value ?? '').trim();
    if (!ACCOUNT_ID.test(id)) throw new OpenCodexClientError('Некорректный идентификатор аккаунта', { statusCode: 400 });
    return id;
  }

  validateFlowId(value) {
    const flowId = String(value ?? '').trim();
    if (!FLOW_ID.test(flowId)) throw new OpenCodexClientError('Некорректный идентификатор входа', { statusCode: 400 });
    return flowId;
  }

  async request(path, { method = 'GET', body, timeoutMs = this.timeoutMs } = {}) {
    if (!path.startsWith('/api/')) throw new OpenCodexClientError('OpenCodex API path is not allowed');
    const token = this.tokenProvider();
    if (!token) throw new OpenCodexClientError('Не найден локальный admin-токен OpenCodex', { statusCode: 503 });
    const url = new URL(path, this.baseUrl);
    if (url.origin !== this.baseUrl.origin) throw new OpenCodexClientError('OpenCodex API origin is not allowed');
    let response;
    try {
      response = await this.fetchImpl(url, {
        method,
        redirect: 'error',
        headers: {
          Accept: 'application/json',
          'X-OpenCodex-API-Key': token,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      const timedOut = error?.name === 'TimeoutError' || error?.name === 'AbortError';
      throw new OpenCodexClientError(
        timedOut ? 'OpenCodex не ответил вовремя' : 'OpenCodex недоступен по локальному адресу',
        { statusCode: 503 },
      );
    }
    const text = await response.text();
    if (Buffer.byteLength(text) > MAX_RESPONSE_BYTES) {
      throw new OpenCodexClientError('Ответ OpenCodex слишком большой');
    }
    let payload = {};
    if (text) {
      try { payload = JSON.parse(text); } catch { throw new OpenCodexClientError('OpenCodex вернул некорректный JSON'); }
    }
    if (!response.ok) {
      const message = response.status === 401
        ? 'Локальная авторизация OpenCodex отклонена'
        : response.status === 404
          ? 'Метод OpenCodex не найден'
          : response.status === 409
            ? 'OpenCodex отклонил конфликтующую операцию'
            : response.status === 429 || response.status === 503
              ? 'OpenCodex занят, повторите через несколько секунд'
              : 'OpenCodex не выполнил операцию';
      throw new OpenCodexClientError(message, {
        statusCode: response.status >= 400 && response.status < 500 ? response.status : 502,
        upstreamStatus: response.status,
      });
    }
    return payload;
  }

  async status({ forceRefresh = false } = {}) {
    this.assertEnabled();
    const accountsPath = `/api/codex-auth/accounts${forceRefresh ? '?refresh=1' : ''}`;
    const [accountsPayload, active, config, startup] = await Promise.all([
      this.request(accountsPath, { timeoutMs: forceRefresh ? Math.max(this.timeoutMs, 30_000) : this.timeoutMs }),
      this.request('/api/codex-auth/active'),
      this.request('/api/config'),
      this.request('/api/startup-health'),
    ]);
    const activeId = typeof active.activeCodexAccountId === 'string' ? active.activeCodexAccountId : null;
    const accounts = (Array.isArray(accountsPayload.accounts) ? accountsPayload.accounts : [])
      .map((account) => normalizeAccount(account, activeId))
      .filter(Boolean);
    const openai = config?.providers?.openai ?? {};
    return {
      available: true,
      version: this.version,
      generatedAt: new Date().toISOString(),
      stale: false,
      health: typeof startup?.status === 'string' ? startup.status : 'unknown',
      protection: typeof startup?.protection === 'string' ? startup.protection : null,
      rebootSafe: startup?.rebootSafe === true,
      serviceInstalled: startup?.serviceInstalled === true,
      serviceRunning: startup?.serviceRunning === true,
      serviceViable: startup?.serviceViable === true,
      routingInjected: startup?.routingInjected === true,
      recommendedCommand: typeof startup?.recommendedCommand === 'string' ? startup.recommendedCommand : null,
      accountMode: typeof openai.codexAccountMode === 'string' ? openai.codexAccountMode : null,
      activeId,
      strategy: STRATEGIES.has(active.accountPoolStrategy) ? active.accountPoolStrategy : 'quota',
      stickyLimit: finiteNumber(active.accountPoolStickyLimit),
      autoSwitchThreshold: finiteNumber(active.autoSwitchThreshold),
      upstreamFailoverThreshold: finiteNumber(active.upstreamFailoverThreshold),
      accounts,
    };
  }

  async activate(accountId) {
    const id = this.validateAccountId(accountId);
    return this.request('/api/codex-auth/active', { method: 'PUT', body: { accountId: id } });
  }

  async pause(accountId, paused) {
    const id = this.validateAccountId(accountId);
    if (typeof paused !== 'boolean') throw new OpenCodexClientError('Поле paused должно быть boolean', { statusCode: 400 });
    return this.request('/api/codex-auth/accounts/pause', { method: 'PUT', body: { id, paused } });
  }

  async updateSettings({ strategy, stickyLimit, autoSwitchThreshold } = {}) {
    const operations = [];
    if (strategy !== undefined || stickyLimit !== undefined) {
      const body = {};
      if (strategy !== undefined) {
        if (!STRATEGIES.has(strategy)) throw new OpenCodexClientError('Неизвестная стратегия пула', { statusCode: 400 });
        body.strategy = strategy;
      }
      if (stickyLimit !== undefined) {
        const value = Number(stickyLimit);
        if (!Number.isInteger(value) || value < 1 || value > 100) {
          throw new OpenCodexClientError('Sticky limit должен быть целым числом 1–100', { statusCode: 400 });
        }
        body.stickyLimit = value;
      }
      operations.push(() => this.request('/api/codex-auth/pool-strategy', { method: 'PUT', body }));
    }
    if (autoSwitchThreshold !== undefined) {
      const threshold = Number(autoSwitchThreshold);
      if (!Number.isInteger(threshold) || threshold < 0 || threshold > 100) {
        throw new OpenCodexClientError('Порог автопереключения должен быть целым числом 0–100', { statusCode: 400 });
      }
      operations.push(() => this.request('/api/codex-auth/auto-switch', { method: 'PUT', body: { threshold } }));
    }
    if (!operations.length) throw new OpenCodexClientError('Нет настроек для изменения', { statusCode: 400 });
    for (const operation of operations) await operation();
    return this.status({ forceRefresh: false });
  }

  async startLogin({ accountId, reauth = false } = {}) {
    const body = { reauth: reauth === true };
    if (accountId) body.id = this.validateAccountId(accountId);
    if (body.reauth && !body.id) throw new OpenCodexClientError('Для повторного входа нужен аккаунт', { statusCode: 400 });
    const payload = await this.request('/api/codex-auth/login', { method: 'POST', body, timeoutMs: 20_000 });
    return {
      ok: payload.ok === true,
      flowId: this.validateFlowId(payload.flowId),
      url: typeof payload.url === 'string' && /^https:\/\//.test(payload.url) ? payload.url : null,
      instructions: typeof payload.instructions === 'string' ? payload.instructions.slice(0, 2_000) : null,
      accountId: body.id ?? null,
      reauth: body.reauth,
    };
  }

  async loginStatus(flowId, { accountId, reauth = false } = {}) {
    const id = this.validateFlowId(flowId);
    const params = new URLSearchParams({ flowId: id });
    if (accountId) params.set('accountId', this.validateAccountId(accountId));
    if (reauth) params.set('reauth', '1');
    const payload = await this.request(`/api/codex-auth/login-status?${params}`);
    return {
      status: typeof payload.status === 'string' ? payload.status : 'unknown',
      accountId: typeof payload.accountId === 'string' && ACCOUNT_ID.test(payload.accountId) ? payload.accountId : null,
      emailMasked: maskEmail(payload.email),
      error: typeof payload.error === 'string' ? payload.error.slice(0, 500) : null,
    };
  }

  async submitLoginCode(flowId, input) {
    const id = this.validateFlowId(flowId);
    const code = String(input ?? '');
    if (!code || code.length > 4_096) throw new OpenCodexClientError('Код или redirect URL имеет неверную длину', { statusCode: 400 });
    return this.request('/api/codex-auth/login/code', { method: 'POST', body: { flowId: id, input: code } });
  }

  async cancelLogin(flowId) {
    const id = this.validateFlowId(flowId);
    return this.request('/api/codex-auth/login/cancel', { method: 'POST', body: { flowId: id } });
  }
}
