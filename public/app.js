(() => {
  "use strict";

  const API = Object.freeze({
    snapshot: "/api/snapshot",
    history: "/api/history",
    sessions: "/api/sessions",
    system: "/api/system",
    refresh: "/api/refresh",
    accounts: "/api/accounts",
    openCodex: "/api/opencodex",
    modelCheck: "/api/models/check",
    imageJobs: "/api/images/jobs",
    imageGallery: "/api/images/gallery",
  });

  const dom = {
    root: document.documentElement,
    themeMeta: document.querySelector('meta[name="theme-color"]'),
    connection: document.querySelector("#connection-state"),
    refreshButton: document.querySelector("#refresh-button"),
    refreshInterval: document.querySelector("#refresh-interval"),
    themeToggle: document.querySelector("#theme-toggle"),
    nextRefresh: document.querySelector("#next-refresh"),
    heroHealth: document.querySelector("#hero-health"),
    heroHealthOrb: document.querySelector("#hero-health-orb"),
    errorNotice: document.querySelector("#error-notice"),
    errorMessage: document.querySelector("#error-message"),
    errorRetry: document.querySelector("#error-retry"),
    staleNotice: document.querySelector("#stale-notice"),
    staleTime: document.querySelector("#stale-time"),
    updatedAt: document.querySelector("#updated-at"),
    quotaGrid: document.querySelector("#quota-grid"),
    quotaTemplate: document.querySelector("#quota-template"),
    tokensTotal: document.querySelector("#tokens-total"),
    tokensBreakdown: document.querySelector("#tokens-breakdown"),
    tokensOutputBreakdown: document.querySelector("#tokens-output-breakdown"),
    tokensDedupNote: document.querySelector("#tokens-dedup-note"),
    tokensTrend: document.querySelector("#tokens-trend"),
    cacheRatio: document.querySelector("#cache-ratio"),
    cachedTokens: document.querySelector("#cached-tokens"),
    cacheTrend: document.querySelector("#cache-trend"),
    contextValue: document.querySelector("#context-value"),
    contextDetail: document.querySelector("#context-detail"),
    contextTrend: document.querySelector("#context-trend"),
    sessionsCount: document.querySelector("#sessions-count"),
    sessionsDetail: document.querySelector("#sessions-detail"),
    sessionsTrend: document.querySelector("#sessions-trend"),
    modelCheckForm: document.querySelector("#model-check-form"),
    modelCheckModel: document.querySelector("#model-check-model"),
    modelCheckRun: document.querySelector("#model-check-run"),
    modelCheckOrb: document.querySelector("#model-check-orb"),
    modelCheckStatus: document.querySelector("#model-check-status"),
    modelCheckRoute: document.querySelector("#model-check-route"),
    modelCheckContext: document.querySelector("#model-check-context"),
    modelCheckLatency: document.querySelector("#model-check-latency"),
    modelCheckNote: document.querySelector("#model-check-note"),
    imageForm: document.querySelector("#image-form"),
    imageModeButtons: document.querySelectorAll("[data-image-mode]"),
    imagePromptLabel: document.querySelector("#image-prompt-label"),
    imagePrompt: document.querySelector("#image-prompt"),
    imagePromptHint: document.querySelector("#image-prompt-hint"),
    imageSize: document.querySelector("#image-size"),
    imageQuality: document.querySelector("#image-quality"),
    imageFormat: document.querySelector("#image-format"),
    imageCountField: document.querySelector("#image-count-field"),
    imageCount: document.querySelector("#image-count"),
    imageGenerate: document.querySelector("#image-generate"),
    imageCancel: document.querySelector("#image-cancel"),
    imageStatus: document.querySelector("#image-status"),
    imageGalleryCount: document.querySelector("#image-gallery-count"),
    imageGalleryRefresh: document.querySelector("#image-gallery-refresh"),
    imageResults: document.querySelector("#image-results"),
    accountsGrid: document.querySelector("#accounts-grid"),
    accountTemplate: document.querySelector("#account-template"),
    addAccountButton: document.querySelector("#add-account-button"),
    addAccountDialog: document.querySelector("#add-account-dialog"),
    addAccountForm: document.querySelector("#add-account-form"),
    accountIdInput: document.querySelector("#account-id-input"),
    accountLabelInput: document.querySelector("#account-label-input"),
    accountSaveButton: document.querySelector("#account-save-button"),
    loginDialog: document.querySelector("#login-dialog"),
    deviceCode: document.querySelector("#device-code"),
    loginStatus: document.querySelector("#login-status"),
    copyCodeButton: document.querySelector("#copy-code-button"),
    openLoginButton: document.querySelector("#open-login-button"),
    openCodexConsole: document.querySelector("#opencodex-console"),
    openCodexHealth: document.querySelector("#opencodex-health"),
    openCodexMode: document.querySelector("#opencodex-mode"),
    openCodexActiveName: document.querySelector("#opencodex-active-name"),
    openCodexActiveDetail: document.querySelector("#opencodex-active-detail"),
    openCodexAccountCount: document.querySelector("#opencodex-account-count"),
    openCodexStrategyLabel: document.querySelector("#opencodex-strategy-label"),
    openCodexVersion: document.querySelector("#opencodex-version"),
    openCodexThresholdLabel: document.querySelector("#opencodex-threshold-label"),
    openCodexReadyCount: document.querySelector("#opencodex-ready-count"),
    openCodexAccounts: document.querySelector("#opencodex-accounts"),
    openCodexAccountTemplate: document.querySelector("#opencodex-account-template"),
    openCodexRefreshButton: document.querySelector("#opencodex-refresh-button"),
    openCodexLoginButton: document.querySelector("#opencodex-login-button"),
    openCodexSettingsForm: document.querySelector("#opencodex-settings-form"),
    openCodexStrategy: document.querySelector("#opencodex-strategy"),
    openCodexStrategyHint: document.querySelector("#opencodex-strategy-hint"),
    openCodexStickyLimit: document.querySelector("#opencodex-sticky-limit"),
    openCodexThreshold: document.querySelector("#opencodex-threshold"),
    openCodexThresholdOutput: document.querySelector("#opencodex-threshold-output"),
    openCodexSettingsSave: document.querySelector("#opencodex-settings-save"),
    openCodexSettingsState: document.querySelector("#opencodex-settings-state"),
    openCodexLoginDialog: document.querySelector("#opencodex-login-dialog"),
    openCodexLoginClose: document.querySelector("#opencodex-login-close"),
    openCodexLoginLead: document.querySelector("#opencodex-login-lead"),
    openCodexFlowCodePanel: document.querySelector("#opencodex-flow-code-panel"),
    openCodexDeviceCode: document.querySelector("#opencodex-device-code"),
    openCodexFlowLinkPanel: document.querySelector("#opencodex-flow-link-panel"),
    openCodexFlowLink: document.querySelector("#opencodex-flow-link"),
    openCodexCopyLink: document.querySelector("#opencodex-copy-link"),
    openCodexBrowserActions: document.querySelector("#opencodex-browser-actions"),
    openCodexCopyCode: document.querySelector("#opencodex-copy-code"),
    openCodexOpenLogin: document.querySelector("#opencodex-open-login"),
    openCodexFlowInputField: document.querySelector("#opencodex-flow-input-field"),
    openCodexFlowInput: document.querySelector("#opencodex-flow-input"),
    openCodexLoginStatus: document.querySelector("#opencodex-login-status"),
    openCodexFlowCancel: document.querySelector("#opencodex-flow-cancel"),
    openCodexFlowSubmit: document.querySelector("#opencodex-flow-submit"),
    rangeSelector: document.querySelector("#range-selector"),
    historyChart: document.querySelector("#history-chart"),
    chartEmpty: document.querySelector("#chart-empty"),
    chartSummary: document.querySelector("#chart-summary"),
    systemHealth: document.querySelector("#system-health"),
    cpuValue: document.querySelector("#cpu-value"),
    cpuProgress: document.querySelector("#cpu-progress"),
    memoryValue: document.querySelector("#memory-value"),
    memoryProgress: document.querySelector("#memory-progress"),
    diskValue: document.querySelector("#disk-value"),
    diskProgress: document.querySelector("#disk-progress"),
    uptimeValue: document.querySelector("#uptime-value"),
    codexVersion: document.querySelector("#codex-version"),
    collectorVersion: document.querySelector("#collector-version"),
    hostValue: document.querySelector("#host-value"),
    modelsList: document.querySelector("#models-list"),
    modelsCount: document.querySelector("#models-count"),
    projectsList: document.querySelector("#projects-list"),
    projectsCount: document.querySelector("#projects-count"),
    sessionsTable: document.querySelector("#sessions-table"),
    sessionsUpdated: document.querySelector("#sessions-updated"),
    toastRegion: document.querySelector("#toast-region"),
  };

  const state = {
    snapshot: null,
    accounts: [],
    sessions: [],
    system: null,
    history: [],
    range: "24h",
    loading: false,
    refreshEvery: 30000,
    refreshTimer: null,
    nextRefreshAt: null,
    lastSnapshotAt: null,
    lastFetchOkay: false,
    chartHoverIndex: -1,
    chartLayout: null,
    resizeTimer: null,
    loginPollToken: 0,
    loginCode: "",
    loginUrl: "",
    openCodex: null,
    openCodexBusy: false,
    openCodexFlowToken: 0,
    openCodexFlowId: "",
    openCodexFlowAccountId: "",
    openCodexFlowReauth: false,
    openCodexFlowCode: "",
    openCodexFlowUrl: "",
    openCodexCodeSubmitted: false,
    imageMode: "single",
    imageJobId: "",
    imagePollToken: 0,
  };

  const compactNumber = new Intl.NumberFormat("ru-RU", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  const regularNumber = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
  const fullNumber = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });
  const dateTimeFormat = new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const shortTimeFormat = new Intl.DateTimeFormat("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });

  function first(...values) {
    return values.find((value) => value !== undefined && value !== null);
  }

  function numeric(value) {
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    if (typeof value !== "string" || value.trim() === "") return null;
    const parsed = Number.parseFloat(value.replace(/\s/g, "").replace(",", "."));
    return Number.isFinite(parsed) ? parsed : null;
  }

  function booleanValue(value, fallback = false) {
    if (value === undefined || value === null) return fallback;
    if (typeof value === "string") return /^(1|true|yes|on|ready|active)$/i.test(value);
    return Boolean(value);
  }

  function clamp(value, minimum = 0, maximum = 100) {
    return Math.min(maximum, Math.max(minimum, numeric(value) ?? minimum));
  }

  function percentValue(value) {
    const parsed = numeric(value);
    return parsed === null ? null : clamp(parsed);
  }

  function ratioPercent(value) {
    const parsed = numeric(value);
    if (parsed === null) return null;
    return clamp(Math.abs(parsed) <= 1 ? parsed * 100 : parsed);
  }

  function arrayValue(value) {
    if (Array.isArray(value)) return value;
    if (!value || typeof value !== "object") return [];
    return Object.entries(value)
      .filter(([, item]) => item && typeof item === "object")
      .map(([key, item]) => ({ kind: key, ...item }));
  }

  function safeString(value, fallback = "—", maximum = 120) {
    if (typeof value !== "string" && typeof value !== "number") return fallback;
    const result = String(value).replace(/[\u0000-\u001f\u007f]/g, "").trim();
    return result ? result.slice(0, maximum) : fallback;
  }

  function projectName(value) {
    const clean = safeString(value, "Без проекта", 260).replace(/\\/g, "/");
    const segments = clean.split("/").filter(Boolean);
    return safeString(segments.at(-1), "Без проекта", 64);
  }

  function toTimestamp(value) {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime();
    const number = numeric(value);
    if (number !== null && (typeof value === "number" || /^\d+(\.\d+)?$/.test(String(value)))) {
      const milliseconds = number < 1e12 ? number * 1000 : number;
      return Number.isFinite(milliseconds) ? milliseconds : null;
    }
    if (typeof value !== "string") return null;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }

  function formatNumber(value, compact = true) {
    const parsed = numeric(value);
    if (parsed === null) return "—";
    return (compact ? compactNumber : fullNumber).format(parsed);
  }

  function formatPercent(value, digits = 0) {
    const parsed = numeric(value);
    if (parsed === null) return "—";
    return `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits }).format(parsed)}%`;
  }

  function formatPoints(value, digits = 1) {
    const parsed = numeric(value);
    if (parsed === null) return "—";
    return `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits }).format(parsed)} п.п.`;
  }

  function formatBytes(value) {
    const bytes = numeric(value);
    if (bytes === null || bytes < 0) return "—";
    if (bytes < 1024 * 1024) return `${regularNumber.format(bytes / 1024)} КБ`;
    return `${regularNumber.format(bytes / (1024 * 1024))} МБ`;
  }

  function formatDateTime(timestamp) {
    return timestamp ? dateTimeFormat.format(new Date(timestamp)) : "—";
  }

  function formatClock(timestamp) {
    return timestamp ? shortTimeFormat.format(new Date(timestamp)) : "—";
  }

  function plural(number, forms) {
    const absolute = Math.abs(number) % 100;
    const last = absolute % 10;
    if (absolute > 10 && absolute < 20) return forms[2];
    if (last > 1 && last < 5) return forms[1];
    if (last === 1) return forms[0];
    return forms[2];
  }

  function formatDuration(milliseconds) {
    const parsed = numeric(milliseconds);
    if (parsed === null || parsed < 0) return "—";
    const totalSeconds = Math.floor(parsed / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    if (days) return `${days} ${plural(days, ["день", "дня", "дней"])} ${hours} ч`;
    if (hours) return `${hours} ч ${minutes} мин`;
    if (minutes) return `${minutes} мин`;
    return `${Math.max(0, totalSeconds)} сек`;
  }

  function formatUptime(value) {
    const parsed = numeric(value);
    if (parsed === null) return "—";
    return formatDuration(parsed > 1e8 ? parsed : parsed * 1000);
  }

  function formatCountdown(timestamp) {
    if (!timestamp) return "—";
    const difference = Math.max(0, timestamp - Date.now());
    if (difference < 1000) return "сейчас";
    const totalSeconds = Math.ceil(difference / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (days) return `${days} д ${hours} ч`;
    if (hours) return `${hours} ч ${minutes} мин`;
    if (minutes) return `${minutes} мин ${seconds} сек`;
    return `${seconds} сек`;
  }

  function relativeTime(timestamp) {
    if (!timestamp) return "—";
    const seconds = Math.round((Date.now() - timestamp) / 1000);
    if (seconds < 5) return "только что";
    if (seconds < 60) return `${seconds} сек назад`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} мин назад`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ч назад`;
    return formatDateTime(timestamp);
  }

  function initials(value) {
    const words = safeString(value, "К", 64).split(/[\s_-]+/).filter(Boolean);
    return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase() || "К";
  }

  function setText(element, value) {
    if (element) element.textContent = value;
  }

  function setBusy(button, busy) {
    if (!button) return;
    button.disabled = busy;
    button.classList.toggle("is-loading", busy);
  }

  function statusClass(element, status) {
    if (!element) return;
    element.classList.remove("is-healthy", "is-degraded", "is-unhealthy", "is-online", "is-stale", "is-offline");
    if (status) element.classList.add(status);
  }

  function safeUrl(value) {
    try {
      const url = new URL(String(value));
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch {
      return "";
    }
  }

  function showToast(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast is-${type}`;
    toast.textContent = safeString(message, "Готово", 180);
    dom.toastRegion.append(toast);
    window.setTimeout(() => toast.remove(), 3800);
  }

  async function request(path, options = {}) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    const method = String(options.method || "GET").toUpperCase();
    const headers = new Headers({ Accept: "application/json" });
    let body;

    if (method !== "GET" && method !== "HEAD") {
      headers.set("X-Codex-Pulse-Request", "1");
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
    }

    try {
      const response = await fetch(path, {
        method,
        headers,
        body,
        cache: "no-store",
        credentials: "same-origin",
        signal: controller.signal,
      });
      if (response.status === 204) return {};
      const contentType = response.headers.get("content-type") || "";
      const payload = contentType.includes("application/json") ? await response.json().catch(() => ({})) : {};
      if (!response.ok) {
        throw new Error(safeString(payload?.error?.message, `API вернул код ${response.status}`, 180));
      }
      return payload;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw new Error("API не ответил вовремя");
      }
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function normalizeQuotaWindow(item, sourceLabel = "Лимит Codex", index = 0) {
    if (!item || typeof item !== "object") return null;
    const kind = safeString(first(item.kind, item.type, item.name), `window-${index}`, 48).toLowerCase();
    const windowMinutes = numeric(first(
      item.windowMinutes,
      item.window_minutes,
      item.durationMinutes,
      numeric(item.windowSeconds) !== null ? numeric(item.windowSeconds) / 60 : null,
    ));
    let used = percentValue(first(item.usedPercent, item.used_percent, item.usagePercent, item.utilizationPercent, item.percent));
    let remaining = percentValue(first(item.remainingPercent, item.remaining_percent));
    const usedUnits = numeric(first(item.used, item.consumed));
    const limitUnits = numeric(first(item.limit, item.total, item.capacity));

    if (used === null && remaining !== null) used = 100 - remaining;
    if (used === null && usedUnits !== null && limitUnits && limitUnits > 0) used = clamp((usedUnits / limitUnits) * 100);
    if (used === null) used = 0;
    if (remaining === null) remaining = clamp(100 - used);

    let resetAt = toTimestamp(first(item.resetsAt, item.resetAt, item.reset_at, item.resetTime, item.reset));
    const resetAfter = numeric(first(item.resetAfterSeconds, item.reset_after_seconds));
    if (!resetAt && resetAfter !== null) resetAt = Date.now() + resetAfter * 1000;

    let elapsed = percentValue(first(item.elapsedPercent, item.elapsed_percent, item.pace?.elapsedPercent));
    if (elapsed === null && resetAt && windowMinutes && windowMinutes > 0) {
      const startAt = resetAt - windowMinutes * 60000;
      elapsed = clamp(((Date.now() - startAt) / (windowMinutes * 60000)) * 100);
    }
    if (elapsed === null) elapsed = used;

    const directPace = numeric(first(item.paceRatio, item.pace?.ratio));
    const paceRatio = directPace ?? (elapsed > 0 ? used / elapsed : 0);
    const lowerLabel = safeString(first(item.label, item.title), "", 64).toLowerCase();
    const combined = `${kind} ${lowerLabel}`;
    let title = safeString(first(item.label, item.title), "", 64);
    if (!title || title === "—") {
      if (windowMinutes && Math.abs(windowMinutes - 300) < 5) title = "Пятичасовое окно";
      else if (windowMinutes && Math.abs(windowMinutes - 10080) < 60) title = "Недельное окно";
      else if (/secondary|week|7d|weekly/.test(combined)) title = "Недельное окно";
      else if (/primary|5h|five/.test(combined)) title = "Пятичасовое окно";
      else title = `Окно ${index + 1}`;
    }

    return {
      id: `${kind}-${index}`,
      title,
      sourceLabel: safeString(sourceLabel, "Лимит Codex", 64),
      used,
      remaining,
      resetAt,
      elapsed,
      paceRatio: Math.max(0, paceRatio),
    };
  }

  function normalizeAccounts(payload, snapshot) {
    const rawAccounts = Array.isArray(payload) ? payload : arrayValue(first(payload?.accounts, snapshot?.accounts));
    const activeProfile = safeString(first(payload?.activeProfile, snapshot?.activeProfile), "", 80);
    return rawAccounts.map((account, index) => {
      const id = safeString(first(account.id, account.profileId, account.name), `profile-${index + 1}`, 80);
      const label = safeString(first(account.label, account.displayName, account.name), `Профиль ${index + 1}`, 64);
      const authenticated = Boolean(first(account.authenticated, account.ready, account.loggedIn, false));
      const active = Boolean(first(account.active, account.isActive, id === activeProfile, false));
      const rawHealth = safeString(first(account.health, account.status), authenticated ? "ready" : "disconnected", 32).toLowerCase();
      const credits = numeric(first(account.credits?.remaining, account.credits?.balance, account.credits?.amount, account.credits));
      const windows = arrayValue(first(account.windows, account.quotas, account.limits))
        .map((windowItem, windowIndex) => normalizeQuotaWindow(windowItem, label, windowIndex))
        .filter(Boolean);
      return {
        id,
        label,
        email: safeString(first(account.emailMasked, account.maskedEmail), "Адрес скрыт", 96),
        plan: safeString(first(account.plan, account.subscription), "Не определён", 40),
        credits,
        authenticated,
        active,
        health: rawHealth,
        windows,
      };
    });
  }

  function normalizeQuotas(snapshot) {
    if (!snapshot || typeof snapshot !== "object") return [];
    let source = first(snapshot.quotas, snapshot.windows, snapshot.limits, snapshot.rateLimits);
    let sourceLabel = "Лимиты Codex";

    if (!source) {
      const activeAccount = state.accounts.find((account) => account.active) || state.accounts.find((account) => account.authenticated) || state.accounts[0];
      if (activeAccount) {
        source = activeAccount.windows;
        sourceLabel = activeAccount.label;
      }
    }

    const windows = arrayValue(source)
      .map((windowItem, index) => {
        if (windowItem?.used !== undefined && windowItem?.title && windowItem?.sourceLabel) return windowItem;
        return normalizeQuotaWindow(windowItem, sourceLabel, index);
      })
      .filter(Boolean);

    if (windows.length) return windows.slice(0, 4);
    const aggregateUsed = percentValue(snapshot.aggregate?.usedPercent);
    if (aggregateUsed !== null) {
      return [normalizeQuotaWindow({
        kind: "aggregate",
        label: "Общий расход",
        usedPercent: aggregateUsed,
        remainingPercent: snapshot.aggregate?.remainingPercent,
      }, "Все готовые профили", 0)].filter(Boolean);
    }
    return [];
  }

  function renderQuotas(snapshot) {
    const quotas = normalizeQuotas(snapshot);
    dom.quotaGrid.replaceChildren();
    dom.quotaGrid.setAttribute("aria-busy", "false");

    if (!quotas.length) {
      const empty = document.createElement("article");
      empty.className = "quota-card";
      const title = document.createElement("h3");
      title.className = "quota-card__title";
      title.textContent = "Лимиты ещё не получены";
      const text = document.createElement("p");
      text.className = "pace-hint";
      text.textContent = "Подключите аккаунт или дождитесь первого снимка коллектора.";
      empty.append(title, text);
      dom.quotaGrid.append(empty);
      return;
    }

    for (const quota of quotas) {
      const card = dom.quotaTemplate.content.firstElementChild.cloneNode(true);
      const severity = quota.used >= 90 ? "critical" : quota.used >= 70 ? "warning" : "healthy";
      if (severity !== "healthy") card.classList.add(`is-${severity}`);
      card.setAttribute("aria-label", `${quota.title}: использовано ${formatPercent(quota.used, 1)}`);
      setText(card.querySelector(".quota-card__label"), quota.sourceLabel);
      setText(card.querySelector(".quota-card__title"), quota.title);
      setText(card.querySelector(".quota-card__state"), severity === "critical" ? "Почти исчерпан" : severity === "warning" ? "Внимание" : "В норме");
      setText(card.querySelector(".gauge__copy strong"), formatPercent(quota.used, quota.used % 1 ? 1 : 0));
      card.querySelector(".gauge__value").setAttribute("stroke-dashoffset", String(100 - clamp(quota.used)));
      setText(card.querySelector(".quota-remaining"), `${formatPercent(quota.remaining, quota.remaining % 1 ? 1 : 0)} квоты`);
      const countdown = card.querySelector(".quota-countdown");
      if (quota.resetAt) countdown.dataset.resetAt = String(quota.resetAt);
      setText(countdown, formatCountdown(quota.resetAt));
      setText(card.querySelector(".quota-reset-at"), formatDateTime(quota.resetAt));
      const difference = quota.used - quota.elapsed;
      const earlyEstimate = quota.elapsed > 0 && quota.elapsed < 10;
      const elapsedDigits = quota.elapsed < 5 ? 2 : 1;
      const paceLabel = earlyEstimate
        ? "Рано оценивать темп"
        : difference > 5
        ? `Опережение +${formatPoints(difference)}`
        : difference < -5
          ? `Запас ${formatPoints(Math.abs(difference))}`
          : "Идёт по графику";
      setText(card.querySelector(".pace-label"), paceLabel);
      setText(card.querySelector(".elapsed-label"), `Прошло ${formatPercent(quota.elapsed, elapsedDigits)} окна`);
      const comparison = card.querySelector(".pace-comparison");
      comparison.style.setProperty("--used", `${clamp(quota.used)}%`);
      comparison.style.setProperty("--elapsed", `${clamp(quota.elapsed)}%`);
      comparison.setAttribute("aria-label", `Потрачено ${formatPercent(quota.used, 1)}, прошло ${formatPercent(quota.elapsed, elapsedDigits)} времени окна`);
      const pace = quota.elapsed > 0 ? `×${regularNumber.format(quota.paceRatio)}` : "—";
      const hint = quota.elapsed <= 0
        ? "Время окна ещё не определено."
        : earlyEstimate
          ? `Потрачено ${formatPercent(quota.used, 1)} квоты; окно только началось.`
        : difference > 5
          ? `Темп ${pace} к равномерному.`
          : difference < -5
            ? `Темп ${pace} к равномерному · есть запас.`
            : "Фактический расход близок к равномерному графику.";
      setText(card.querySelector(".pace-hint"), hint);
      dom.quotaGrid.append(card);
    }
  }

  function renderUsage(snapshot) {
    const usage = snapshot?.usage || {};
    const context = snapshot?.context || usage.context || {};
    const totalTokens = first(usage.totalTokens, usage.tokens, snapshot?.totalTokens);
    const inputTokens = first(usage.inputTokens, usage.input, 0);
    const outputTokens = first(usage.outputTokens, usage.output, 0);
    const cached = first(usage.cachedTokens, usage.cacheTokens);
    const reasoning = first(usage.reasoningTokens, usage.reasoning, 0);
    const rawTokens = first(usage.rawTokens, totalTokens);
    const forkOverlapTokens = first(usage.forkOverlapTokens, 0);
    const rollouts = first(usage.rollouts, state.sessions.length);
    const threads = first(usage.threads, rollouts);
    const unresolvedForkParents = first(usage.unresolvedForkParents, 0);
    const cache = ratioPercent(first(usage.cacheRatio, usage.cacheHitRatio, usage.cachePercent));
    let contextPercent = percentValue(first(context.usedPercent, context.percent));
    const contextUsed = numeric(first(context.usedTokens, context.used));
    const contextWindow = numeric(first(context.windowTokens, context.window, context.limit));
    if (contextPercent === null && contextUsed !== null && contextWindow) contextPercent = clamp((contextUsed / contextWindow) * 100);
    const activeSessions = state.sessions.filter((session) => session.status === "active").length;

    setText(dom.tokensTotal, formatNumber(totalTokens));
    setText(dom.tokensBreakdown, `Вход: ${formatNumber(inputTokens)} (из них кэш: ${formatNumber(cached)})`);
    setText(dom.tokensOutputBreakdown, `Выход: ${formatNumber(outputTokens)} (из них reasoning: ${formatNumber(reasoning)})`);
    setText(
      dom.tokensDedupNote,
      numeric(forkOverlapTokens) > 0
        ? `Fork-повторы исключены: ${formatNumber(forkOverlapTokens)} из raw ${formatNumber(rawTokens)}${numeric(unresolvedForkParents) > 0 ? ` · без родителя: ${formatNumber(unresolvedForkParents, false)}` : ""}`
        : `Fork-повторы не найдены · raw ${formatNumber(rawTokens)}${numeric(unresolvedForkParents) > 0 ? ` · без родителя: ${formatNumber(unresolvedForkParents, false)}` : ""}`,
    );
    setText(dom.tokensTrend, numeric(usage.todayTokens) !== null ? `сегодня ${formatNumber(usage.todayTokens)}` : "—");
    setText(dom.cacheRatio, cache === null ? "—" : formatPercent(cache, 1));
    setText(dom.cachedTokens, `Кэшировано: ${formatNumber(cached)}`);
    setText(dom.cacheTrend, cache === null ? "—" : cache >= 50 ? "хорошо" : "низко");
    dom.cacheTrend.classList.toggle("is-positive", cache !== null && cache >= 50);
    dom.cacheTrend.classList.toggle("is-negative", cache !== null && cache < 25);
    setText(dom.contextValue, contextPercent === null ? "—" : formatPercent(contextPercent, 1));
    setText(dom.contextDetail, `Окно: ${formatNumber(contextUsed)} / ${formatNumber(contextWindow)}`);
    setText(dom.contextTrend, contextPercent === null ? "—" : contextPercent >= 80 ? "мало места" : "в норме");
    dom.contextTrend.classList.toggle("is-negative", contextPercent !== null && contextPercent >= 80);
    dom.contextTrend.classList.toggle("is-positive", contextPercent !== null && contextPercent < 60);
    setText(dom.sessionsCount, formatNumber(threads, false));
    setText(dom.sessionsDetail, `Rollouts: ${formatNumber(rollouts, false)} · активных: ${activeSessions}`);
    setText(dom.sessionsTrend, activeSessions ? `${activeSessions} сейчас` : "нет активных");
    dom.sessionsTrend.classList.toggle("is-positive", activeSessions > 0);
  }

  function renderModelCheck(result) {
    const status = safeString(result?.status, "unreachable", 24);
    const healthy = status === "available" || status === "ready";
    statusClass(dom.modelCheckOrb, healthy ? "is-healthy" : status === "missing" ? "is-degraded" : "is-unhealthy");
    setText(dom.modelCheckStatus, status === "available"
      ? result?.model === "gpt-image-2" ? "Генерация подтверждена" : "Модель доступна"
      : status === "ready"
        ? "Маршрут готов"
        : status === "missing"
          ? "Нет в каталоге"
          : "Relay недоступен");
    setText(dom.modelCheckRoute, result?.relayReachable ? "Доступен" : "Недоступен");
    setText(dom.modelCheckContext, numeric(result?.contextWindow) ? `${formatNumber(result.contextWindow, false)} токенов` : "Отдельный image relay");
    setText(dom.modelCheckLatency, numeric(result?.latencyMs) === null ? "—" : `${fullNumber.format(result.latencyMs)} мс`);
    if (result?.model === "gpt-image-2") {
      setText(dom.modelCheckNote, result.lastSuccessfulGenerationAt
        ? `Последняя успешная генерация: ${formatDateTime(toTimestamp(result.lastSuccessfulGenerationAt))}.`
        : "Relay отвечает; точную доступность подтвердит первая генерация.");
    } else {
      setText(dom.modelCheckNote, result?.catalogPresent
        ? "Модель найдена в живом каталоге OpenCodex."
        : "Модель не найдена в текущем каталоге OpenCodex.");
    }
  }

  async function checkSelectedModel(event) {
    event?.preventDefault();
    setBusy(dom.modelCheckRun, true);
    statusClass(dom.modelCheckOrb, "is-degraded");
    setText(dom.modelCheckStatus, "Проверяем…");
    try {
      const result = await request(`${API.modelCheck}?model=${encodeURIComponent(dom.modelCheckModel.value)}`);
      renderModelCheck(result);
    } catch (error) {
      statusClass(dom.modelCheckOrb, "is-unhealthy");
      setText(dom.modelCheckStatus, "Проверка не удалась");
      setText(dom.modelCheckRoute, "Недоступен");
      setText(dom.modelCheckContext, "—");
      setText(dom.modelCheckLatency, "—");
      setText(dom.modelCheckNote, error instanceof Error ? error.message : "Повторите проверку позже.");
    } finally {
      setBusy(dom.modelCheckRun, false);
    }
  }

  function setImageMode(mode) {
    state.imageMode = mode === "batch" ? "batch" : "single";
    dom.imageModeButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.imageMode === state.imageMode));
    });
    const batch = state.imageMode === "batch";
    dom.imageCountField.hidden = batch;
    setText(dom.imagePromptLabel, batch ? "Промпты — по одному на строку" : "Промпт");
    setText(dom.imagePromptHint, batch ? "До 6 строк; каждая создаёт отдельное изображение." : "Один промпт, до 4 вариантов.");
    dom.imagePrompt.placeholder = batch
      ? "Hero для SaaS-панели…\nOG-обложка продукта…\nМобильный рекламный баннер…"
      : "Опишите hero, баннер, OG-обложку или другую сцену…";
  }

  function imageResultPath(value) {
    const path = safeString(value, "", 240);
    return /^\/api\/images\/jobs\/[0-9a-f-]+\/files\/[0-9a-f-]+$/.test(path) ? path : "";
  }

  function createImageResultCard(jobId, result) {
    const url = imageResultPath(result.url);
    if (!url) return null;
    const card = document.createElement("article");
    card.className = "image-result-card";
    card.dataset.imageResult = `${jobId}:${result.id}`;
    const image = document.createElement("img");
    image.src = url;
    image.alt = `Сгенерированный вариант ${result.index || 1}`;
    image.loading = "lazy";
    image.decoding = "async";
    image.width = Math.max(1, numeric(result.width) || 1024);
    image.height = Math.max(1, numeric(result.height) || 1024);
    const footer = document.createElement("div");
    const meta = document.createElement("span");
    meta.textContent = `Вариант ${result.index || 1} · ${formatBytes(result.bytes)}`;
    const actions = document.createElement("div");
    const open = document.createElement("a");
    open.href = url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.textContent = "Открыть";
    const download = document.createElement("a");
    download.href = url;
    download.download = "";
    download.textContent = "Скачать";
    actions.append(open, download);
    footer.append(meta, actions);
    card.append(image, footer);
    return card;
  }

  function renderImageResults(job) {
    if (dom.imageResults.dataset.jobId !== job.id) {
      dom.imageResults.replaceChildren();
      dom.imageResults.dataset.jobId = job.id;
    }
    for (const result of arrayValue(job.results)) {
      const resultKey = `${job.id}:${result.id}`;
      if (dom.imageResults.querySelector(`[data-image-result="${resultKey}"]`)) continue;
      const card = createImageResultCard(job.id, result);
      if (card) dom.imageResults.append(card);
    }
    if (!job.results?.length) {
      let empty = dom.imageResults.querySelector(".image-results__empty");
      if (!empty) {
        empty = document.createElement("div");
        empty.className = "image-results__empty";
        dom.imageResults.append(empty);
      }
      empty.textContent = job.state === "failed"
        ? "Изображения не созданы."
        : job.state === "canceled"
          ? "Задача отменена."
          : "Генерация выполняется — результаты появятся здесь.";
    } else {
      dom.imageResults.querySelector(".image-results__empty")?.remove();
    }
  }

  function renderImageGallery(payload) {
    const jobs = arrayValue(payload?.jobs);
    const totalImages = numeric(payload?.totalImages) || 0;
    setText(dom.imageGalleryCount, `${fullNumber.format(totalImages)} ${plural(totalImages, ["изображение", "изображения", "изображений"])}`);
    dom.imageResults.replaceChildren();
    dom.imageResults.dataset.jobId = "gallery";
    if (!jobs.length) {
      const empty = document.createElement("div");
      empty.className = "image-results__empty";
      empty.textContent = "Галерея пуста. Первая успешная генерация сохранится автоматически.";
      dom.imageResults.append(empty);
      return;
    }
    for (const job of jobs) {
      const group = document.createElement("section");
      group.className = "image-gallery-job";
      group.dataset.imageGalleryJob = job.id;
      const header = document.createElement("header");
      const copy = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = formatDateTime(toTimestamp(job.completedAt));
      const detail = document.createElement("span");
      const results = arrayValue(job.results);
      group.classList.toggle("is-batch", results.length > 1);
      detail.textContent = `${safeString(job.settings?.size, "—", 24)} · ${results.length} ${plural(results.length, ["файл", "файла", "файлов"])}`;
      copy.append(title, detail);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.dataset.imageJobDelete = job.id;
      remove.textContent = "Удалить";
      remove.setAttribute("aria-label", `Удалить генерацию от ${title.textContent}`);
      header.append(copy, remove);
      const grid = document.createElement("div");
      grid.className = "image-gallery-grid";
      for (const result of results) {
        const card = createImageResultCard(job.id, result);
        if (card) grid.append(card);
      }
      group.append(header, grid);
      dom.imageResults.append(group);
    }
  }

  async function loadImageGallery() {
    setBusy(dom.imageGalleryRefresh, true);
    try {
      renderImageGallery(await request(API.imageGallery));
    } catch (error) {
      setText(dom.imageGalleryCount, "Недоступна");
      if (!dom.imageResults.children.length) {
        const empty = document.createElement("div");
        empty.className = "image-results__empty";
        empty.textContent = error instanceof Error ? error.message : "Не удалось загрузить галерею.";
        dom.imageResults.append(empty);
      }
    } finally {
      setBusy(dom.imageGalleryRefresh, false);
    }
  }

  async function deleteGalleryJob(jobId, button) {
    if (!window.confirm("Удалить эту генерацию и её файлы?")) return;
    setBusy(button, true);
    try {
      await request(`${API.imageJobs}/${encodeURIComponent(jobId)}/delete`, { method: "POST", body: {} });
      showToast("Генерация удалена");
      await loadImageGallery();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось удалить генерацию", "error");
      setBusy(button, false);
    }
  }

  function renderImageJob(job) {
    state.imageJobId = safeString(job?.id, "", 64);
    const current = numeric(job?.progress?.completed) || 0;
    const total = numeric(job?.progress?.total) || 0;
    const active = job?.state === "queued" || job?.state === "running";
    setBusy(dom.imageGenerate, active);
    dom.imageCancel.hidden = !active;
    dom.imageCancel.disabled = Boolean(job?.cancelRequested);
    setText(dom.imageStatus, job?.state === "queued"
      ? `В очереди · ${current}/${total}`
      : job?.state === "running"
        ? `Генерация · ${current}/${total}`
        : job?.state === "completed"
          ? `Готово · ${current}/${total}`
          : job?.state === "canceled"
            ? `Отменено · ${current}/${total}`
            : job?.state === "failed"
              ? safeString(job.error, "Ошибка генерации", 160)
              : "Готово к задаче");
    renderImageResults(job);
    if (!active) {
      try { sessionStorage.removeItem("codex-pulse-image-job"); } catch {}
    }
  }

  async function pollImageJob(jobId, token) {
    await new Promise((resolve) => window.setTimeout(resolve, 1500));
    if (token !== state.imagePollToken || jobId !== state.imageJobId) return;
    try {
      const job = await request(`${API.imageJobs}/${encodeURIComponent(jobId)}`);
      if (token !== state.imagePollToken) return;
      renderImageJob(job);
      if (job.state === "queued" || job.state === "running") pollImageJob(jobId, token);
      else loadImageGallery();
    } catch (error) {
      setBusy(dom.imageGenerate, false);
      dom.imageCancel.hidden = true;
      setText(dom.imageStatus, error instanceof Error ? error.message : "Не удалось получить статус задачи");
    }
  }

  async function startImageJob(event) {
    event.preventDefault();
    if (!dom.imageForm.reportValidity()) return;
    const prompt = dom.imagePrompt.value.trim();
    const prompts = state.imageMode === "batch" ? prompt.split(/\r?\n/).map((item) => item.trim()).filter(Boolean) : undefined;
    if (state.imageMode === "batch" && (prompts.length < 1 || prompts.length > 6)) {
      showToast("Пакет должен содержать от 1 до 6 строк", "error");
      return;
    }
    setBusy(dom.imageGenerate, true);
    dom.imageResults.replaceChildren();
    dom.imageResults.dataset.jobId = "";
    setText(dom.imageStatus, "Создаём задачу…");
    state.imagePollToken += 1;
    try {
      const job = await request(API.imageJobs, {
        method: "POST",
        body: {
          mode: state.imageMode,
          prompt,
          prompts,
          count: Number(dom.imageCount.value),
          size: dom.imageSize.value,
          quality: dom.imageQuality.value,
          format: dom.imageFormat.value,
        },
      });
      state.imageJobId = job.id;
      try { sessionStorage.setItem("codex-pulse-image-job", job.id); } catch {}
      renderImageJob(job);
      pollImageJob(job.id, state.imagePollToken);
    } catch (error) {
      setBusy(dom.imageGenerate, false);
      setText(dom.imageStatus, error instanceof Error ? error.message : "Не удалось создать задачу");
      showToast(error instanceof Error ? error.message : "Не удалось создать задачу", "error");
    }
  }

  async function cancelImageJob() {
    if (!state.imageJobId) return;
    setBusy(dom.imageCancel, true);
    try {
      const job = await request(`${API.imageJobs}/${encodeURIComponent(state.imageJobId)}/cancel`, { method: "POST", body: {} });
      renderImageJob(job);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось отменить задачу", "error");
    } finally {
      dom.imageCancel.classList.remove("is-loading");
      if (!dom.imageCancel.hidden) dom.imageCancel.disabled = true;
    }
  }

  async function restoreImageJob() {
    let jobId = "";
    try { jobId = sessionStorage.getItem("codex-pulse-image-job") || ""; } catch {}
    if (!/^[0-9a-f-]{36}$/.test(jobId)) return false;
    state.imageJobId = jobId;
    state.imagePollToken += 1;
    try {
      const job = await request(`${API.imageJobs}/${encodeURIComponent(jobId)}`);
      renderImageJob(job);
      if (job.state === "queued" || job.state === "running") {
        pollImageJob(jobId, state.imagePollToken);
        return true;
      }
    } catch {
      try { sessionStorage.removeItem("codex-pulse-image-job"); } catch {}
    }
    return false;
  }

  async function initializeImageStudio() {
    if (!await restoreImageJob()) await loadImageGallery();
  }

  function renderAccounts(accounts) {
    state.accounts = accounts;
    dom.accountsGrid.replaceChildren();
    dom.accountsGrid.setAttribute("aria-busy", "false");

    if (!accounts.length) {
      const empty = document.createElement("article");
      empty.className = "account-card";
      const title = document.createElement("h3");
      title.className = "quota-card__title";
      title.textContent = "Профилей пока нет";
      const text = document.createElement("p");
      text.className = "pace-hint";
      text.textContent = "Добавьте профиль и войдите через одноразовый код устройства.";
      empty.append(title, text);
      dom.accountsGrid.append(empty);
      return;
    }

    for (const account of accounts) {
      const card = dom.accountTemplate.content.firstElementChild.cloneNode(true);
      const ready = account.authenticated && !/error|expired|invalid|unhealthy/.test(account.health);
      card.dataset.accountId = account.id;
      card.classList.toggle("is-active", account.active);
      card.classList.toggle("is-ready", ready);
      card.classList.toggle("is-unhealthy", /error|expired|invalid|unhealthy/.test(account.health));
      setText(card.querySelector(".account-avatar"), initials(account.label));
      setText(card.querySelector(".account-identity h3"), account.label);
      setText(card.querySelector(".account-identity p"), account.email);
      card.querySelector(".account-active").hidden = !account.active;
      setText(card.querySelector(".account-plan"), `План: ${account.plan}`);
      setText(card.querySelector(".account-credits"), `Кредиты: ${formatNumber(account.credits, false)}`);
      setText(card.querySelector(".account-health b"), ready ? "Подключён" : /error|invalid|unhealthy/.test(account.health) ? "Требует внимания" : "Не подключён");

      const windowsNode = card.querySelector(".account-windows");
      if (!account.windows.length) {
        const empty = document.createElement("div");
        empty.className = "list-empty";
        empty.textContent = ready ? "Квоты ещё не получены" : "Войдите, чтобы получить квоты";
        windowsNode.append(empty);
      } else {
        account.windows.slice(0, 2).forEach((windowItem) => {
          const row = document.createElement("div");
          row.className = "account-window";
          if (windowItem.used >= 90) row.classList.add("is-critical");
          else if (windowItem.used >= 70) row.classList.add("is-warning");
          const labels = document.createElement("div");
          labels.className = "account-window__labels";
          const label = document.createElement("span");
          label.textContent = windowItem.title;
          const value = document.createElement("strong");
          value.textContent = formatPercent(windowItem.used);
          labels.append(label, value);
          const progress = document.createElement("progress");
          progress.max = 100;
          progress.value = clamp(windowItem.used);
          progress.textContent = formatPercent(windowItem.used);
          row.append(labels, progress);
          windowsNode.append(row);
        });
      }

      const loginButton = card.querySelector(".account-login");
      const activateButton = card.querySelector(".account-activate");
      setText(loginButton.querySelector("span"), account.authenticated ? "Войти заново" : "Войти");
      loginButton.dataset.action = "login";
      activateButton.dataset.action = "activate";
      activateButton.disabled = account.active || !account.authenticated;
      setText(activateButton.querySelector("span"), account.active ? "Уже активный" : "Сделать активным");
      dom.accountsGrid.append(card);
    }
  }

  function openCodexStrategyLabel(strategy) {
    if (strategy === "round-robin") return "По очереди";
    if (strategy === "fill-first") return "Сначала заполнить";
    return "По доступной квоте";
  }

  function openCodexStrategyHint(strategy) {
    if (strategy === "round-robin") return "Распределяет запросы по аккаунтам по очереди.";
    if (strategy === "fill-first") return "Использует первый доступный аккаунт до порога.";
    return "Выбирает аккаунт с наибольшим запасом.";
  }

  function normalizeOpenCodex(payload, snapshot) {
    let raw = payload?.opencodex;
    if (!raw && payload && typeof payload === "object" && ("available" in payload || "accounts" in payload || "strategy" in payload)) raw = payload;
    if (!raw) raw = snapshot?.opencodex || {};
    const rawStrategy = safeString(raw.strategy, "quota", 32).toLowerCase().replace("round_robin", "round-robin");
    const strategy = ["quota", "round-robin", "fill-first"].includes(rawStrategy) ? rawStrategy : "quota";
    const activeId = safeString(raw.activeId, "", 96);
    const accounts = arrayValue(raw.accounts).map((account, index) => {
      const id = safeString(first(account.id, account.accountId), `opencodex-${index + 1}`, 96);
      const quota = account.quota && typeof account.quota === "object" ? account.quota : {};
      const isMain = booleanValue(account.isMain);
      return {
        id,
        alias: safeString(first(account.alias, account.label), isMain ? "Основной аккаунт" : `Аккаунт ${index + 1}`, 64),
        email: safeString(account.emailMasked, "Адрес скрыт", 96),
        plan: safeString(account.plan, "Не определён", 40),
        isMain,
        active: booleanValue(account.active) || id === activeId,
        paused: booleanValue(account.paused),
        needsReauth: booleanValue(account.needsReauth),
        health: safeString(account.health, "unknown", 32).toLowerCase(),
        quota: {
          fiveHour: percentValue(quota.fiveHourPercent),
          weekly: percentValue(quota.weeklyPercent),
          monthly: percentValue(quota.monthlyPercent),
          resetAt: toTimestamp(first(quota.resetAt, quota.fiveHourResetAt, quota.weeklyResetAt, quota.monthlyResetAt)),
          updatedAt: toTimestamp(quota.updatedAt),
        },
      };
    });
    const available = booleanValue(raw.available, Boolean(raw.version || accounts.length));
    const stickyLimit = Math.round(clamp(first(raw.stickyLimit, 1), 1, 100));
    const autoSwitchThreshold = percentValue(first(raw.autoSwitchThreshold, 80)) ?? 80;
    return {
      available,
      stale: booleanValue(raw.stale),
      version: safeString(raw.version, "—", 40),
      health: safeString(raw.health, available ? "healthy" : "unavailable", 32).toLowerCase(),
      accountMode: safeString(raw.accountMode, available ? "pool" : "unavailable", 32).toLowerCase(),
      activeId,
      strategy,
      stickyLimit,
      autoSwitchThreshold,
      accounts,
    };
  }

  function openCodexModeLabel(mode) {
    if (/single|one/.test(mode)) return "Один аккаунт";
    if (/manual/.test(mode)) return "Ручное переключение";
    if (/pool|multi|managed/.test(mode)) return "Пул управляет аккаунтами";
    return "Режим не определён";
  }

  function openCodexHealthState(pool) {
    if (!pool.available) return { label: "Недоступен", className: "is-unhealthy" };
    if (/error|failed|down|unhealthy|unavailable/.test(pool.health)) return { label: "Проблема", className: "is-unhealthy" };
    if (pool.stale || /degraded|warning|stale/.test(pool.health) || pool.accounts.some((account) => account.needsReauth)) return { label: pool.stale ? "Данные устарели" : "Нужно внимание", className: "is-degraded" };
    return { label: "В норме", className: "" };
  }

  function renderOpenCodexQuota(card, name, value) {
    const row = card.querySelector(`[data-quota="${name}"]`);
    const progress = row.querySelector("progress");
    row.classList.remove("is-warning", "is-critical");
    if (value !== null && value >= 90) row.classList.add("is-critical");
    else if (value !== null && value >= 70) row.classList.add("is-warning");
    setText(row.querySelector("strong"), value === null ? "—" : formatPercent(value, value % 1 ? 1 : 0));
    progress.value = value ?? 0;
    progress.textContent = value === null ? "Нет данных" : formatPercent(value, 1);
  }

  function renderOpenCodex(pool) {
    state.openCodex = pool;
    const active = pool.accounts.find((account) => account.active) || pool.accounts.find((account) => account.id === pool.activeId);
    const readyAccounts = pool.accounts.filter((account) => !account.paused && !account.needsReauth && !/error|failed|down|unhealthy/.test(account.health));
    const health = openCodexHealthState(pool);

    dom.openCodexConsole.classList.toggle("is-unavailable", !pool.available);
    dom.openCodexHealth.classList.remove("is-degraded", "is-unhealthy");
    if (health.className) dom.openCodexHealth.classList.add(health.className);
    setText(dom.openCodexHealth, health.label);
    setText(dom.openCodexMode, openCodexModeLabel(pool.accountMode));
    setText(dom.openCodexActiveName, active?.alias || (pool.available ? "Аккаунт не выбран" : "OpenCodex недоступен"));
    setText(dom.openCodexActiveDetail, active ? `${active.email} · план ${active.plan}` : pool.available ? "Выберите готовый аккаунт из ротации" : "Проверьте службу OpenCodex на сервере");
    setText(dom.openCodexAccountCount, String(pool.accounts.length));
    setText(dom.openCodexStrategyLabel, openCodexStrategyLabel(pool.strategy));
    setText(dom.openCodexVersion, pool.version);
    setText(dom.openCodexThresholdLabel, `${formatPercent(pool.autoSwitchThreshold)} · ${pool.stickyLimit} запр.`);
    setText(dom.openCodexReadyCount, readyAccounts.length === 1 ? "1 готов" : `${readyAccounts.length} готовы`);
    dom.openCodexLoginButton.disabled = !pool.available;
    dom.openCodexSettingsSave.disabled = !pool.available;
    dom.openCodexStrategy.disabled = !pool.available;
    dom.openCodexStickyLimit.disabled = !pool.available;
    dom.openCodexThreshold.disabled = !pool.available;

    if (!dom.openCodexSettingsForm.contains(document.activeElement)) {
      dom.openCodexStrategy.value = pool.strategy;
      dom.openCodexStickyLimit.value = String(pool.stickyLimit);
      dom.openCodexThreshold.value = String(pool.autoSwitchThreshold);
      setText(dom.openCodexThresholdOutput, formatPercent(pool.autoSwitchThreshold));
      setText(dom.openCodexStrategyHint, openCodexStrategyHint(pool.strategy));
      setText(dom.openCodexSettingsState, pool.available ? "Синхронизировано" : "Недоступно");
      dom.openCodexSettingsState.classList.remove("is-success", "is-error");
    }

    dom.openCodexAccounts.replaceChildren();
    dom.openCodexAccounts.setAttribute("aria-busy", "false");
    if (!pool.accounts.length) {
      const empty = document.createElement("div");
      empty.className = "list-empty";
      empty.textContent = pool.available
        ? "В пуле пока нет аккаунтов. Нажмите «Подключить аккаунт», чтобы запустить безопасный вход."
        : "OpenCodex не отвечает. Обновите пул после запуска службы.";
      dom.openCodexAccounts.append(empty);
      return;
    }

    for (const account of pool.accounts) {
      const card = dom.openCodexAccountTemplate.content.firstElementChild.cloneNode(true);
      const unhealthy = /error|failed|down|unhealthy/.test(account.health);
      card.dataset.openCodexAccountId = account.id;
      card.classList.toggle("is-active", account.active);
      card.classList.toggle("is-paused", account.paused);
      card.classList.toggle("needs-reauth", account.needsReauth);
      card.classList.toggle("is-unhealthy", unhealthy);
      setText(card.querySelector(".pool-account__avatar"), initials(account.alias));
      setText(card.querySelector(".account-identity h3"), account.alias);
      setText(card.querySelector(".account-identity p"), account.email);
      card.querySelector(".pool-badge--main").hidden = !account.isMain;
      card.querySelector(".pool-badge--active").hidden = !account.active;
      const stateLabel = account.paused
        ? "На паузе"
        : account.needsReauth
          ? "Нужно войти заново"
          : unhealthy
            ? "Ошибка аккаунта"
            : account.active
              ? "Обрабатывает запросы"
              : "Готов к ротации";
      setText(card.querySelector(".pool-account__state strong"), stateLabel);
      setText(card.querySelector(".pool-account__plan"), `План: ${account.plan}`);
      renderOpenCodexQuota(card, "five-hour", account.quota.fiveHour);
      renderOpenCodexQuota(card, "weekly", account.quota.weekly);
      renderOpenCodexQuota(card, "monthly", account.quota.monthly);
      const resetNode = card.querySelector(".pool-account__reset");
      if (account.quota.resetAt) resetNode.dataset.resetAt = String(account.quota.resetAt);
      setText(resetNode, formatCountdown(account.quota.resetAt));
      setText(card.querySelector(".pool-account__updated"), account.quota.updatedAt ? `Данные ${relativeTime(account.quota.updatedAt)}` : "Нет снимка");

      const loginButton = card.querySelector(".pool-account-login");
      const activateButton = card.querySelector(".pool-account-activate");
      const pauseButton = card.querySelector(".pool-account-pause");
      loginButton.dataset.action = "login";
      activateButton.dataset.action = "activate";
      pauseButton.dataset.action = "pause";
      setText(loginButton.querySelector("span"), account.needsReauth ? "Перевойти" : "Обновить вход");
      setText(activateButton.querySelector("span"), account.active ? "В работе" : "Переключить");
      setText(pauseButton.querySelector("span"), account.paused ? "Возобновить" : "Пауза");
      pauseButton.classList.toggle("is-resume", account.paused);
      pauseButton.dataset.paused = String(!account.paused);
      loginButton.disabled = !pool.available;
      activateButton.disabled = !pool.available || account.active || account.paused || account.needsReauth;
      pauseButton.disabled = !pool.available;
      dom.openCodexAccounts.append(card);
    }
  }

  function normalizeSessions(payload) {
    const sessions = Array.isArray(payload) ? payload : arrayValue(first(payload?.sessions, payload?.items, payload?.data));
    return sessions.map((session, index) => {
      const rawStatus = safeString(first(session.status, session.state), "finished", 24).toLowerCase();
      let status = "finished";
      if (/active|running|working|busy/.test(rawStatus)) status = "active";
      else if (/error|failed|crash/.test(rawStatus)) status = "error";
      else if (/idle|paused|waiting/.test(rawStatus)) status = "idle";
      const startedAt = toTimestamp(first(session.startedAt, session.createdAt, session.start));
      const updatedAt = toTimestamp(first(session.lastActivity, session.updatedAt, session.endedAt, session.timestamp));
      let durationMs = numeric(first(session.durationMs, session.duration));
      if (durationMs !== null && durationMs < 1e6 && !session.durationMs) durationMs *= 1000;
      if (durationMs === null && startedAt) durationMs = Math.max(0, (updatedAt || Date.now()) - startedAt);
      return {
        id: safeString(first(session.id, session.sessionId), `session-${index}`, 96),
        project: projectName(first(session.project, session.cwd, session.workspace)),
        model: safeString(first(session.model, session.modelId), "Не определена", 72),
        tokens: first(session.totalTokens, session.tokens, session.usage?.totalTokens),
        cache: ratioPercent(first(session.cacheRatio, session.usage?.cacheRatio, session.cachePercent)),
        durationMs,
        status,
        updatedAt,
      };
    }).sort((left, right) => (right.updatedAt || 0) - (left.updatedAt || 0));
  }

  function renderSessions(sessions) {
    state.sessions = sessions;
    dom.sessionsTable.replaceChildren();
    setText(dom.sessionsUpdated, sessions.length ? `Обновлено ${relativeTime(sessions[0].updatedAt)}` : "Нет данных");

    if (!sessions.length) {
      const row = document.createElement("tr");
      const cell = document.createElement("td");
      cell.colSpan = 7;
      cell.className = "table-empty";
      cell.textContent = "Сессий пока нет. Они появятся после запуска Codex CLI.";
      row.append(cell);
      dom.sessionsTable.append(row);
      return;
    }

    for (const session of sessions.slice(0, 20)) {
      const row = document.createElement("tr");
      const values = [
        session.project,
        session.model,
        formatNumber(session.tokens),
        session.cache === null ? "—" : formatPercent(session.cache, 1),
        formatDuration(session.durationMs),
      ];
      values.forEach((value, index) => {
        const cell = document.createElement("td");
        cell.textContent = value;
        if (index === 0) cell.className = "table-primary";
        row.append(cell);
      });
      const statusCell = document.createElement("td");
      const status = document.createElement("span");
      status.className = "session-state";
      if (session.status === "error") status.classList.add("is-error");
      if (session.status === "idle") status.classList.add("is-idle");
      status.textContent = session.status === "active" ? "Активна" : session.status === "error" ? "Ошибка" : session.status === "idle" ? "Ожидание" : "Завершена";
      statusCell.append(status);
      const updatedCell = document.createElement("td");
      updatedCell.textContent = relativeTime(session.updatedAt);
      row.append(statusCell, updatedCell);
      dom.sessionsTable.append(row);
    }
  }

  function namedUsage(source, sessions, field) {
    const list = arrayValue(source).map((item) => ({
      name: safeString(first(item.name, item.label, item[field], item.id, item.kind), "Не определено", 80),
      tokens: numeric(first(item.tokens, item.totalTokens, item.value, item.usage)) || 0,
      count: numeric(first(item.count, item.sessions, item.requests)) || 0,
    })).filter((item) => item.name !== "Не определено");
    if (list.length) return list.sort((left, right) => right.tokens - left.tokens);

    const aggregate = new Map();
    for (const session of sessions) {
      const name = session[field];
      if (!name || name === "Не определена" || name === "Без проекта") continue;
      const current = aggregate.get(name) || { name, tokens: 0, count: 0 };
      current.tokens += numeric(session.tokens) || 0;
      current.count += 1;
      aggregate.set(name, current);
    }
    return [...aggregate.values()].sort((left, right) => right.tokens - left.tokens);
  }

  function renderRankedList(container, countNode, items, noun) {
    container.replaceChildren();
    setText(countNode, String(items.length));
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "list-empty";
      empty.textContent = `${noun} появятся после сбора статистики.`;
      container.append(empty);
      return;
    }
    const maximum = Math.max(...items.map((item) => item.tokens || item.count || 1), 1);
    for (const item of items.slice(0, 7)) {
      const row = document.createElement("div");
      row.className = "ranked-row";
      const main = document.createElement("div");
      main.className = "ranked-row__main";
      const mark = document.createElement("span");
      mark.className = "ranked-row__mark";
      mark.textContent = initials(item.name);
      const copy = document.createElement("div");
      copy.className = "ranked-row__copy";
      const title = document.createElement("strong");
      title.textContent = item.name;
      const subtitle = document.createElement("span");
      subtitle.textContent = `${item.count || 0} ${plural(item.count || 0, ["сессия", "сессии", "сессий"])}`;
      copy.append(title, subtitle);
      main.append(mark, copy);
      const value = document.createElement("div");
      value.className = "ranked-row__value";
      const tokenValue = document.createElement("strong");
      tokenValue.textContent = formatNumber(item.tokens);
      const tokenLabel = document.createElement("span");
      tokenLabel.textContent = "токенов";
      value.append(tokenValue, tokenLabel);
      const progress = document.createElement("progress");
      progress.className = "ranked-row__bar";
      progress.max = 100;
      progress.value = ((item.tokens || item.count || 1) / maximum) * 100;
      progress.textContent = formatPercent(progress.value);
      row.append(main, value, progress);
      container.append(row);
    }
  }

  function renderDistributions(snapshot) {
    const usage = snapshot?.usage || {};
    const models = namedUsage(first(snapshot?.models, usage.models, usage.byModel), state.sessions, "model");
    const projects = namedUsage(first(snapshot?.projects, usage.projects, usage.byProject), state.sessions, "project")
      .map((item) => ({ ...item, name: projectName(item.name) }));
    renderRankedList(dom.modelsList, dom.modelsCount, models, "Модели");
    renderRankedList(dom.projectsList, dom.projectsCount, projects, "Проекты");
  }

  function resourcePercent(value) {
    if (numeric(value) !== null) return percentValue(value);
    if (!value || typeof value !== "object") return null;
    const direct = percentValue(first(value.usedPercent, value.usagePercent, value.percent, value.loadPercent));
    if (direct !== null) return direct;
    const used = numeric(first(value.used, value.usedBytes));
    const total = numeric(first(value.total, value.totalBytes, value.capacity));
    return used !== null && total ? clamp((used / total) * 100) : null;
  }

  function renderResource(valueNode, progressNode, percent) {
    setText(valueNode, percent === null ? "—" : formatPercent(percent, 1));
    progressNode.value = percent ?? 0;
    progressNode.textContent = percent === null ? "Нет данных" : formatPercent(percent, 1);
    progressNode.classList.toggle("is-warning", percent !== null && percent >= 70 && percent < 90);
    progressNode.classList.toggle("is-critical", percent !== null && percent >= 90);
  }

  function renderSystem(payload, snapshot) {
    const system = first(payload?.system, payload, snapshot?.system, {});
    state.system = system;
    const cpu = resourcePercent(first(system.cpu, system.cpuPercent, system.cpuUsage));
    const memory = resourcePercent(first(system.memory, system.mem, system.memoryPercent));
    const disk = resourcePercent(first(system.disk, system.storage, system.diskPercent));
    renderResource(dom.cpuValue, dom.cpuProgress, cpu);
    renderResource(dom.memoryValue, dom.memoryProgress, memory);
    renderResource(dom.diskValue, dom.diskProgress, disk);

    const service = system.service || {};
    const rawHealth = safeString(first(service.health, service.status, system.health, system.status), "unknown", 32).toLowerCase();
    const overloaded = [cpu, memory, disk].some((value) => value !== null && value >= 90);
    const degraded = [cpu, memory, disk].some((value) => value !== null && value >= 75);
    const unhealthy = overloaded || /down|error|failed|unhealthy|stopped/.test(rawHealth);
    dom.systemHealth.classList.remove("is-degraded", "is-unhealthy");
    if (unhealthy) dom.systemHealth.classList.add("is-unhealthy");
    else if (degraded || /degraded|warning/.test(rawHealth)) dom.systemHealth.classList.add("is-degraded");
    setText(dom.systemHealth, unhealthy ? "Проблема" : degraded ? "Нагрузка" : "В норме");
    setText(dom.uptimeValue, formatUptime(first(system.uptimeSeconds, system.uptime, service.uptimeSeconds)));
    setText(dom.codexVersion, safeString(first(system.codexVersion, system.codex?.version, snapshot?.version), "—", 40));
    setText(dom.collectorVersion, safeString(first(service.version, system.collectorVersion, payload?.version), "—", 40));
    setText(dom.hostValue, safeString(first(system.hostname, system.host, system.node), "Локальный VDS", 64));
  }

  function normalizeHistory(payload) {
    const series = arrayValue(first(payload?.series, payload?.points, payload?.history, Array.isArray(payload) ? payload : null));
    const grouped = new Map();
    for (const item of series) {
      const timestamp = toTimestamp(first(item.timestamp, item.time, item.createdAt, item.generatedAt, item.date));
      const used = percentValue(first(item.usedPercent, item.usagePercent, item.percent, item.value));
      const cache = ratioPercent(first(item.cacheRatio, item.cachePercent));
      if (!timestamp || used === null) continue;
      const current = grouped.get(timestamp) || { timestamp, usedTotal: 0, usedCount: 0, cacheTotal: 0, cacheCount: 0, tokens: 0 };
      current.usedTotal += used;
      current.usedCount += 1;
      if (cache !== null) {
        current.cacheTotal += cache;
        current.cacheCount += 1;
      }
      current.tokens += numeric(first(item.tokens, item.totalTokens)) || 0;
      grouped.set(timestamp, current);
    }

    let points = [...grouped.values()].map((item) => ({
      timestamp: item.timestamp,
      used: item.usedTotal / item.usedCount,
      cache: item.cacheCount ? item.cacheTotal / item.cacheCount : null,
      tokens: item.tokens || null,
    })).sort((left, right) => left.timestamp - right.timestamp);

    if (!points.length) {
      const daily = arrayValue(first(payload?.tokenDaily, payload?.daily));
      const raw = daily.map((item) => ({
        timestamp: toTimestamp(first(item.timestamp, item.date, item.day)),
        tokens: numeric(first(item.tokens, item.totalTokens, item.value)),
        cache: ratioPercent(first(item.cacheRatio, item.cachePercent)),
      })).filter((item) => item.timestamp && item.tokens !== null);
      const maximum = Math.max(...raw.map((item) => item.tokens), 1);
      points = raw.map((item) => ({ ...item, used: clamp((item.tokens / maximum) * 100) }));
    }

    return points;
  }

  function cssColor(name) {
    return getComputedStyle(dom.root).getPropertyValue(name).trim();
  }

  function roundedRect(ctx, x, y, width, height, radius) {
    const safeRadius = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + safeRadius, y);
    ctx.arcTo(x + width, y, x + width, y + height, safeRadius);
    ctx.arcTo(x + width, y + height, x, y + height, safeRadius);
    ctx.arcTo(x, y + height, x, y, safeRadius);
    ctx.arcTo(x, y, x + width, y, safeRadius);
    ctx.closePath();
  }

  function drawSeries(ctx, points, xValues, yFor, key, color, dashed = false) {
    const available = points.map((point, index) => ({ value: point[key], x: xValues[index] })).filter((point) => point.value !== null);
    if (!available.length) return;
    ctx.save();
    ctx.beginPath();
    available.forEach((point, index) => {
      const y = yFor(point.value);
      if (index === 0) ctx.moveTo(point.x, y);
      else ctx.lineTo(point.x, y);
    });
    ctx.lineWidth = dashed ? 1.6 : 2.2;
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (dashed) ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.restore();
  }

  function drawChart() {
    const canvas = dom.historyChart;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width);
    const height = Math.round(bounds.height);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.clearRect(0, 0, width, height);

    const points = state.history;
    dom.chartEmpty.hidden = points.length > 1;
    if (points.length < 2) {
      state.chartLayout = null;
      return;
    }

    const colors = {
      text: cssColor("--muted"),
      border: cssColor("--border"),
      accent: cssColor("--accent"),
      cyan: cssColor("--cyan"),
      surface: cssColor("--surface-solid"),
      strong: cssColor("--text"),
    };
    const padding = { top: 18, right: 18, bottom: 31, left: 43 };
    const plotWidth = width - padding.left - padding.right;
    const plotHeight = height - padding.top - padding.bottom;
    const xValues = points.map((_, index) => padding.left + (index / (points.length - 1)) * plotWidth);
    const yFor = (value) => padding.top + (1 - clamp(value) / 100) * plotHeight;

    ctx.font = "9px ui-sans-serif, system-ui, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    for (let value = 0; value <= 100; value += 25) {
      const y = yFor(value);
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(width - padding.right, y);
      ctx.strokeStyle = colors.border;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = colors.text;
      ctx.fillText(`${value}%`, padding.left - 8, y);
    }

    const labelCount = Math.min(width < 500 ? 3 : 5, points.length);
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    for (let index = 0; index < labelCount; index += 1) {
      const pointIndex = Math.round((index / (labelCount - 1)) * (points.length - 1));
      const point = points[pointIndex];
      const label = state.range === "24h"
        ? shortTimeFormat.format(new Date(point.timestamp))
        : new Intl.DateTimeFormat("ru-RU", { day: "2-digit", month: "short" }).format(new Date(point.timestamp));
      ctx.fillStyle = colors.text;
      ctx.fillText(label, xValues[pointIndex], height - 2);
    }

    const gradient = ctx.createLinearGradient(0, padding.top, 0, padding.top + plotHeight);
    gradient.addColorStop(0, `${colors.accent}38`);
    gradient.addColorStop(1, `${colors.accent}00`);
    ctx.beginPath();
    points.forEach((point, index) => {
      const x = xValues[index];
      const y = yFor(point.used);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(xValues.at(-1), padding.top + plotHeight);
    ctx.lineTo(xValues[0], padding.top + plotHeight);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    drawSeries(ctx, points, xValues, yFor, "used", colors.accent);
    drawSeries(ctx, points, xValues, yFor, "cache", colors.cyan, true);

    state.chartLayout = { xValues, yFor, width, height, padding, colors };
    if (state.chartHoverIndex >= 0 && state.chartHoverIndex < points.length) {
      const point = points[state.chartHoverIndex];
      const x = xValues[state.chartHoverIndex];
      const y = yFor(point.used);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, padding.top);
      ctx.lineTo(x, padding.top + plotHeight);
      ctx.strokeStyle = colors.border;
      ctx.setLineDash([3, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = colors.accent;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = colors.surface;
      ctx.stroke();

      const boxWidth = 148;
      const boxHeight = point.cache === null ? 48 : 62;
      const boxX = Math.min(Math.max(x - boxWidth / 2, 7), width - boxWidth - 7);
      const boxY = y - boxHeight - 13 < 4 ? y + 13 : y - boxHeight - 13;
      roundedRect(ctx, boxX, boxY, boxWidth, boxHeight, 8);
      ctx.fillStyle = colors.surface;
      ctx.fill();
      ctx.strokeStyle = colors.border;
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = colors.strong;
      ctx.font = "600 9px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(formatDateTime(point.timestamp), boxX + 10, boxY + 8);
      ctx.fillStyle = colors.accent;
      ctx.font = "9px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(`Расход: ${formatPercent(point.used, 1)}`, boxX + 10, boxY + 25);
      if (point.cache !== null) {
        ctx.fillStyle = colors.cyan;
        ctx.fillText(`Кэш: ${formatPercent(point.cache, 1)}`, boxX + 10, boxY + 40);
      }
      ctx.restore();
    }
  }

  function renderHistory(payload) {
    state.history = normalizeHistory(payload);
    state.chartHoverIndex = -1;
    const firstPoint = state.history[0];
    const lastPoint = state.history.at(-1);
    if (firstPoint && lastPoint) {
      const summary = `История: от ${formatPercent(firstPoint.used, 1)} до ${formatPercent(lastPoint.used, 1)} расхода за выбранный период.`;
      setText(dom.chartSummary, summary);
      dom.historyChart.setAttribute("aria-label", summary);
    } else {
      setText(dom.chartSummary, "Исторических данных пока нет.");
      dom.historyChart.setAttribute("aria-label", "Исторических данных пока нет");
    }
    window.requestAnimationFrame(drawChart);
  }

  function snapshotTimestamp(snapshot) {
    return toTimestamp(first(snapshot?.generatedAt, snapshot?.updatedAt, snapshot?.timestamp, snapshot?.createdAt));
  }

  function hasCriticalAlerts(snapshot) {
    return arrayValue(snapshot?.alerts).some((alert) => /critical|error|fatal/.test(safeString(first(alert.severity, alert.level, alert.type), "", 24).toLowerCase()));
  }

  function updateFreshness() {
    const explicitStale = Boolean(state.snapshot?.stale);
    const tooOld = state.lastSnapshotAt ? Date.now() - state.lastSnapshotAt > Math.max(180000, state.refreshEvery * 4) : false;
    const stale = explicitStale || tooOld;
    dom.staleNotice.hidden = !stale || !state.lastFetchOkay;
    setText(dom.staleTime, formatDateTime(state.lastSnapshotAt));

    if (!state.lastFetchOkay) {
      statusClass(dom.connection, "is-offline");
      setText(dom.connection.querySelector(".connection__label"), "API недоступен");
      statusClass(dom.heroHealthOrb, "is-unhealthy");
      setText(dom.heroHealth, "Нет подключения");
    } else if (stale) {
      statusClass(dom.connection, "is-stale");
      setText(dom.connection.querySelector(".connection__label"), "Данные устарели");
      statusClass(dom.heroHealthOrb, "is-degraded");
      setText(dom.heroHealth, "Требуется обновление");
    } else if (hasCriticalAlerts(state.snapshot)) {
      statusClass(dom.connection, "is-stale");
      setText(dom.connection.querySelector(".connection__label"), "Есть предупреждения");
      statusClass(dom.heroHealthOrb, "is-degraded");
      setText(dom.heroHealth, "Нужно внимание");
    } else {
      statusClass(dom.connection, "is-online");
      setText(dom.connection.querySelector(".connection__label"), "Данные актуальны");
      statusClass(dom.heroHealthOrb, "is-healthy");
      setText(dom.heroHealth, "Всё работает");
    }
  }

  function renderSnapshot(snapshot) {
    state.snapshot = snapshot || {};
    state.lastSnapshotAt = snapshotTimestamp(snapshot) || Date.now();
    setText(dom.updatedAt, formatClock(state.lastSnapshotAt));
    dom.updatedAt.dateTime = new Date(state.lastSnapshotAt).toISOString();
    renderQuotas(snapshot);
    renderUsage(snapshot);
    renderDistributions(snapshot);
    updateFreshness();
  }

  function showMainError(error) {
    const message = error instanceof Error ? error.message : "Проверьте доступность API.";
    dom.errorNotice.hidden = false;
    setText(dom.errorMessage, safeString(message, "Проверьте доступность API.", 120));
    state.lastFetchOkay = false;
    updateFreshness();
  }

  function hideMainError() {
    dom.errorNotice.hidden = true;
  }

  async function loadHistory(range = state.range) {
    try {
      const payload = await request(`${API.history}?range=${encodeURIComponent(range)}`);
      if (range === state.range) renderHistory(payload);
    } catch {
      if (!state.history.length) renderHistory({});
    }
  }

  function scheduleRefresh() {
    window.clearTimeout(state.refreshTimer);
    state.refreshTimer = null;
    if (!state.refreshEvery) {
      state.nextRefreshAt = null;
      setText(dom.nextRefresh, "Авто: выкл.");
      return;
    }
    state.nextRefreshAt = Date.now() + state.refreshEvery;
    state.refreshTimer = window.setTimeout(() => refreshDashboard(), state.refreshEvery);
  }

  async function refreshDashboard(options = {}) {
    if (state.loading) return;
    state.loading = true;
    setBusy(dom.refreshButton, true);

    try {
      if (options.force) await request(API.refresh, { method: "POST" });
      const [snapshotResult, sessionsResult, systemResult, accountsResult, historyResult, openCodexResult] = await Promise.allSettled([
        request(API.snapshot),
        request(API.sessions),
        request(API.system),
        request(API.accounts),
        request(`${API.history}?range=${encodeURIComponent(state.range)}`),
        request(API.openCodex),
      ]);

      if (snapshotResult.status === "rejected") {
        showMainError(snapshotResult.reason);
        const fallbackSnapshot = state.snapshot || {};
        renderSessions(sessionsResult.status === "fulfilled" ? normalizeSessions(sessionsResult.value) : state.sessions);
        renderAccounts(normalizeAccounts(accountsResult.status === "fulfilled" ? accountsResult.value : null, fallbackSnapshot));
        renderSystem(systemResult.status === "fulfilled" ? systemResult.value : null, fallbackSnapshot);
        renderOpenCodex(normalizeOpenCodex(openCodexResult.status === "fulfilled" ? openCodexResult.value : null, fallbackSnapshot));
        if (!state.snapshot) {
          renderQuotas({});
          renderUsage({});
          renderDistributions({});
          setText(dom.updatedAt, "—");
        }
        if (historyResult.status === "fulfilled") renderHistory(historyResult.value);
        else if (!state.history.length) renderHistory({});
      } else {
        state.lastFetchOkay = true;
        hideMainError();
        const snapshot = snapshotResult.value || {};
        const sessions = sessionsResult.status === "fulfilled" ? normalizeSessions(sessionsResult.value) : state.sessions;
        renderSessions(sessions);
        const accountsPayload = accountsResult.status === "fulfilled" ? accountsResult.value : null;
        renderAccounts(normalizeAccounts(accountsPayload, snapshot));
        renderSystem(systemResult.status === "fulfilled" ? systemResult.value : null, snapshot);
        renderOpenCodex(normalizeOpenCodex(openCodexResult.status === "fulfilled" ? openCodexResult.value : null, snapshot));
        renderSnapshot(snapshot);
        if (historyResult.status === "fulfilled") renderHistory(historyResult.value);
        else if (!state.history.length) renderHistory({});
        if (options.force) showToast("Данные обновлены");
      }
    } catch (error) {
      showMainError(error);
    } finally {
      state.loading = false;
      setBusy(dom.refreshButton, false);
      scheduleRefresh();
    }
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
    if (dialog === dom.loginDialog) state.loginPollToken += 1;
    if (dialog === dom.openCodexLoginDialog) state.openCodexFlowToken += 1;
  }

  function setLoginStatus(message, type = "pending") {
    dom.loginStatus.classList.remove("is-success", "is-error");
    if (type === "success") dom.loginStatus.classList.add("is-success");
    if (type === "error") dom.loginStatus.classList.add("is-error");
    const orb = dom.loginStatus.querySelector(".status-orb");
    statusClass(orb, type === "success" ? "is-healthy" : type === "error" ? "is-unhealthy" : "is-degraded");
    setText(dom.loginStatus.querySelector("strong"), message);
  }

  async function pollLogin(loginId, token) {
    await new Promise((resolve) => window.setTimeout(resolve, 1800));
    if (token !== state.loginPollToken || !dom.loginDialog.open) return;
    try {
      const result = await request(`${API.accounts}/login/${encodeURIComponent(loginId)}`);
      const status = safeString(first(result.status, result.state), "pending", 32).toLowerCase();
      if (/complete|authorized|success|ready|authenticated/.test(status)) {
        setLoginStatus("Авторизация завершена", "success");
        showToast("Аккаунт успешно подключён");
        window.setTimeout(() => {
          closeDialog(dom.loginDialog);
          refreshDashboard();
        }, 900);
        return;
      }
      if (/expired|denied|error|failed|cancel/.test(status)) {
        setLoginStatus(status.includes("expired") ? "Код истёк. Начните вход заново." : "Авторизация не завершена", "error");
        return;
      }
      setLoginStatus("Ожидаем подтверждение в браузере…");
      pollLogin(loginId, token);
    } catch {
      setLoginStatus("Не удалось проверить статус. Повторяем…", "error");
      pollLogin(loginId, token);
    }
  }

  async function startLogin(accountId, button) {
    setBusy(button, true);
    try {
      const result = await request(`${API.accounts}/${encodeURIComponent(accountId)}/login`, {
        method: "POST",
        body: {},
      });
      const loginId = safeString(result.loginId, "", 160);
      state.loginCode = safeString(result.userCode, "—", 64);
      state.loginUrl = safeUrl(result.verificationUrl);
      if (!loginId || state.loginCode === "—") throw new Error("Сервер не вернул код устройства");
      setText(dom.deviceCode, state.loginCode);
      dom.openLoginButton.disabled = !state.loginUrl;
      setLoginStatus("Ожидаем подтверждение в браузере…");
      openDialog(dom.loginDialog);
      state.loginPollToken += 1;
      pollLogin(loginId, state.loginPollToken);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось начать вход", "error");
    } finally {
      setBusy(button, false);
    }
  }

  async function activateAccount(accountId, button) {
    setBusy(button, true);
    try {
      await request(`${API.accounts}/${encodeURIComponent(accountId)}/activate`, { method: "POST", body: {} });
      showToast("Активный профиль изменён");
      await refreshDashboard();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось активировать профиль", "error");
    } finally {
      setBusy(button, false);
    }
  }

  async function copyText(value, successMessage) {
    if (!value) return false;
    try {
      await navigator.clipboard.writeText(value);
      showToast(successMessage);
      return true;
    } catch {
      const previousFocus = document.activeElement;
      const input = document.createElement("textarea");
      input.className = "sr-only";
      input.value = value;
      input.setAttribute("readonly", "");
      document.body.append(input);
      input.focus();
      input.select();
      input.setSelectionRange(0, input.value.length);
      let copied = false;
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
      input.remove();
      if (previousFocus?.isConnected && typeof previousFocus.focus === "function") {
        previousFocus.focus({ preventScroll: true });
      }
      if (copied) showToast(successMessage);
      return copied;
    }
  }

  async function copyLoginCode() {
    if (!state.loginCode || state.loginCode === "—") return;
    const copied = await copyText(state.loginCode, "Код скопирован");
    if (!copied) showToast("Не удалось скопировать код", "error");
  }

  function setOpenCodexLoginStatus(message, type = "pending") {
    dom.openCodexLoginStatus.classList.remove("is-success", "is-error");
    if (type === "success") dom.openCodexLoginStatus.classList.add("is-success");
    if (type === "error") dom.openCodexLoginStatus.classList.add("is-error");
    const orb = dom.openCodexLoginStatus.querySelector(".status-orb");
    statusClass(orb, type === "success" ? "is-healthy" : type === "error" ? "is-unhealthy" : "is-degraded");
    setText(dom.openCodexLoginStatus.querySelector("strong"), message);
  }

  function resetOpenCodexFlowView() {
    state.openCodexFlowId = "";
    state.openCodexFlowAccountId = "";
    state.openCodexFlowReauth = false;
    state.openCodexFlowCode = "";
    state.openCodexFlowUrl = "";
    state.openCodexCodeSubmitted = false;
    dom.openCodexFlowCodePanel.hidden = true;
    dom.openCodexFlowLinkPanel.hidden = true;
    dom.openCodexBrowserActions.hidden = true;
    dom.openCodexCopyCode.hidden = true;
    dom.openCodexOpenLogin.hidden = true;
    dom.openCodexOpenLogin.removeAttribute("href");
    dom.openCodexFlowInputField.hidden = true;
    dom.openCodexFlowSubmit.hidden = true;
    dom.openCodexFlowInput.value = "";
    dom.openCodexFlowLink.value = "";
    setText(dom.openCodexDeviceCode, "—");
    setText(dom.openCodexLoginLead, "Откройте страницу авторизации. Пароль и токены не проходят через эту панель.");
    setOpenCodexLoginStatus("Подготавливаем вход…");
  }

  function openCodexFlowPayload(result) {
    if (result?.flow && typeof result.flow === "object") return { ...result, ...result.flow };
    return result && typeof result === "object" ? result : {};
  }

  function applyOpenCodexFlowResult(result, token) {
    const flow = openCodexFlowPayload(result);
    const status = safeString(first(flow.status, flow.state), "pending", 48).toLowerCase();
    const code = safeString(first(flow.userCode, flow.deviceCode), "", 96);
    const url = safeUrl(first(flow.verificationUrl, flow.authorizationUrl, flow.loginUrl, flow.url));
    if (code) state.openCodexFlowCode = code;
    if (url) state.openCodexFlowUrl = url;

    dom.openCodexFlowCodePanel.hidden = !state.openCodexFlowCode;
    dom.openCodexFlowLinkPanel.hidden = !state.openCodexFlowUrl;
    dom.openCodexCopyCode.hidden = !state.openCodexFlowCode;
    dom.openCodexOpenLogin.hidden = !state.openCodexFlowUrl;
    if (state.openCodexFlowUrl) dom.openCodexOpenLogin.href = state.openCodexFlowUrl;
    else dom.openCodexOpenLogin.removeAttribute("href");
    dom.openCodexBrowserActions.hidden = !state.openCodexFlowCode && !state.openCodexFlowUrl;
    setText(dom.openCodexDeviceCode, state.openCodexFlowCode || "—");
    dom.openCodexFlowLink.value = state.openCodexFlowUrl;

    const explicitInput = booleanValue(first(flow.requiresInput, flow.inputRequired, flow.codeInputRequired, false));
    const statusNeedsInput = /awaiting[-_ ]?input|input_required|paste_code/.test(status)
      || (!state.openCodexFlowCode && /awaiting[-_ ]?code|code_required/.test(status));
    const needsInput = !state.openCodexCodeSubmitted && (explicitInput
      || (booleanValue(flow.requiresCode) && !state.openCodexFlowCode)
      || statusNeedsInput
      || (!state.openCodexFlowCode && Boolean(state.openCodexFlowUrl)));
    const flowInputWasHidden = dom.openCodexFlowInputField.hidden;
    dom.openCodexFlowInputField.hidden = !needsInput;
    dom.openCodexFlowSubmit.hidden = !needsInput;
    if (needsInput) {
      setText(dom.openCodexLoginLead, "Завершите вход в браузере и вставьте полученный код подтверждения.");
      if (flowInputWasHidden && window.matchMedia("(min-width: 720px)").matches) {
        window.setTimeout(() => dom.openCodexFlowInput.focus(), 0);
      }
    } else if (state.openCodexFlowCode) {
      setText(dom.openCodexLoginLead, "Откройте страницу авторизации и введите одноразовый код. Пароль остаётся у провайдера.");
    }

    if (/done|complete|authorized|success|ready|authenticated/.test(status)) {
      state.openCodexFlowToken += 1;
      state.openCodexFlowId = "";
      setOpenCodexLoginStatus("Авторизация завершена", "success");
      showToast("Аккаунт добавлен в пул");
      window.setTimeout(() => {
        closeDialog(dom.openCodexLoginDialog);
        resetOpenCodexFlowView();
        refreshOpenCodex();
      }, 850);
      return true;
    }
    if (/expired|denied|error|failed|cancelled|canceled/.test(status)) {
      setOpenCodexLoginStatus(status.includes("expired") ? "Срок входа истёк. Запустите его заново." : "Вход не завершён", "error");
      return true;
    }

    if (needsInput) setOpenCodexLoginStatus("Ожидаем код подтверждения");
    else if (state.openCodexFlowUrl || state.openCodexFlowCode) setOpenCodexLoginStatus("Ожидаем подтверждение в браузере…");
    else setOpenCodexLoginStatus("OpenCodex подготавливает авторизацию…");
    return token !== state.openCodexFlowToken;
  }

  function openCodexFlowStatusPath(flowId) {
    const parameters = new URLSearchParams();
    if (state.openCodexFlowAccountId) parameters.set("accountId", state.openCodexFlowAccountId);
    parameters.set("reauth", state.openCodexFlowReauth ? "1" : "0");
    return `${API.openCodex}/login/${encodeURIComponent(flowId)}?${parameters.toString()}`;
  }

  async function pollOpenCodexFlow(flowId, token) {
    await new Promise((resolve) => window.setTimeout(resolve, 1800));
    if (token !== state.openCodexFlowToken || !dom.openCodexLoginDialog.open) return;
    try {
      const result = await request(openCodexFlowStatusPath(flowId));
      const terminal = applyOpenCodexFlowResult(result, token);
      if (!terminal && token === state.openCodexFlowToken) pollOpenCodexFlow(flowId, token);
    } catch {
      if (token !== state.openCodexFlowToken) return;
      setOpenCodexLoginStatus("Связь с OpenCodex прервана. Повторяем…", "error");
      pollOpenCodexFlow(flowId, token);
    }
  }

  async function startOpenCodexLogin(options = {}) {
    const button = options.button || dom.openCodexLoginButton;
    setBusy(button, true);
    resetOpenCodexFlowView();
    try {
      const body = {};
      if (options.accountId) body.accountId = options.accountId;
      if (options.reauth) body.reauth = true;
      const result = await request(`${API.openCodex}/login`, { method: "POST", body });
      const flow = openCodexFlowPayload(result);
      const flowId = safeString(first(flow.flowId, flow.id), "", 160);
      if (!flowId) throw new Error("OpenCodex не вернул идентификатор входа");
      state.openCodexFlowId = flowId;
      state.openCodexFlowAccountId = safeString(options.accountId, "", 96);
      state.openCodexFlowReauth = Boolean(options.reauth);
      state.openCodexFlowToken += 1;
      const token = state.openCodexFlowToken;
      openDialog(dom.openCodexLoginDialog);
      const terminal = applyOpenCodexFlowResult(result, token);
      if (!terminal) pollOpenCodexFlow(flowId, token);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось начать вход", "error");
    } finally {
      setBusy(button, false);
    }
  }

  async function cancelOpenCodexFlow() {
    const flowId = state.openCodexFlowId;
    state.openCodexFlowToken += 1;
    state.openCodexFlowId = "";
    closeDialog(dom.openCodexLoginDialog);
    resetOpenCodexFlowView();
    if (!flowId) return;
    try {
      await request(`${API.openCodex}/login/${encodeURIComponent(flowId)}/cancel`, { method: "POST", body: {} });
    } catch {
      showToast("Локальный поток входа уже завершён", "error");
    }
  }

  async function submitOpenCodexFlowCode() {
    const input = dom.openCodexFlowInput.value.trim();
    const flowId = state.openCodexFlowId;
    if (!input || !flowId) {
      dom.openCodexFlowInput.focus();
      return;
    }
    setBusy(dom.openCodexFlowSubmit, true);
    dom.openCodexFlowInput.value = "";
    try {
      const result = await request(`${API.openCodex}/login/${encodeURIComponent(flowId)}/code`, {
        method: "POST",
        body: { input },
      });
      state.openCodexCodeSubmitted = true;
      dom.openCodexFlowInputField.hidden = true;
      dom.openCodexFlowSubmit.hidden = true;
      const flow = openCodexFlowPayload(result);
      if (flow.status || flow.state) applyOpenCodexFlowResult(result, state.openCodexFlowToken);
      else setOpenCodexLoginStatus("Код передан. Ожидаем завершение входа…");
    } catch (error) {
      state.openCodexCodeSubmitted = false;
      dom.openCodexFlowInputField.hidden = false;
      dom.openCodexFlowSubmit.hidden = false;
      setOpenCodexLoginStatus(error instanceof Error ? error.message : "Код не принят", "error");
    } finally {
      setBusy(dom.openCodexFlowSubmit, false);
    }
  }

  async function copyOpenCodexCode() {
    if (!state.openCodexFlowCode) return;
    const copied = await copyText(state.openCodexFlowCode, "Одноразовый код скопирован");
    if (!copied) showToast("Не удалось скопировать код", "error");
  }

  function selectOpenCodexFlowLink() {
    dom.openCodexFlowLink.focus();
    dom.openCodexFlowLink.select();
    dom.openCodexFlowLink.setSelectionRange(0, dom.openCodexFlowLink.value.length);
  }

  async function copyOpenCodexLink() {
    if (!state.openCodexFlowUrl) return;
    const copied = await copyText(state.openCodexFlowUrl, "Ссылка для входа скопирована");
    if (!copied) {
      selectOpenCodexFlowLink();
      showToast("Ссылка выделена — выберите «Копировать»");
    }
  }

  async function refreshOpenCodex(force = false) {
    if (state.openCodexBusy) return;
    state.openCodexBusy = true;
    setBusy(dom.openCodexRefreshButton, true);
    try {
      if (force) await request(`${API.openCodex}/refresh`, { method: "POST", body: {} });
      const payload = await request(API.openCodex);
      renderOpenCodex(normalizeOpenCodex(payload, state.snapshot));
      if (force) showToast("Пул OpenCodex обновлён");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось обновить пул", "error");
      if (!state.openCodex) renderOpenCodex(normalizeOpenCodex(null, state.snapshot));
    } finally {
      state.openCodexBusy = false;
      setBusy(dom.openCodexRefreshButton, false);
    }
  }

  async function activateOpenCodexAccount(accountId, button) {
    setBusy(button, true);
    try {
      await request(`${API.openCodex}/accounts/${encodeURIComponent(accountId)}/activate`, { method: "POST", body: {} });
      showToast("Активный аккаунт переключён");
      await refreshOpenCodex();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось переключить аккаунт", "error");
    } finally {
      setBusy(button, false);
    }
  }

  async function pauseOpenCodexAccount(accountId, paused, button) {
    setBusy(button, true);
    try {
      await request(`${API.openCodex}/accounts/${encodeURIComponent(accountId)}/pause`, {
        method: "POST",
        body: { paused },
      });
      showToast(paused ? "Аккаунт поставлен на паузу" : "Аккаунт возвращён в ротацию");
      await refreshOpenCodex();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Не удалось изменить паузу", "error");
    } finally {
      setBusy(button, false);
    }
  }

  async function saveOpenCodexSettings() {
    const strategy = dom.openCodexStrategy.value;
    const stickyLimit = Math.round(clamp(dom.openCodexStickyLimit.value, 1, 100));
    const autoSwitchThreshold = Math.round(clamp(dom.openCodexThreshold.value));
    dom.openCodexStickyLimit.value = String(stickyLimit);
    setBusy(dom.openCodexSettingsSave, true);
    dom.openCodexSettingsState.classList.remove("is-success", "is-error");
    setText(dom.openCodexSettingsState, "Сохраняем…");
    try {
      await request(`${API.openCodex}/settings`, {
        method: "POST",
        body: { strategy, stickyLimit, autoSwitchThreshold },
      });
      dom.openCodexSettingsState.classList.add("is-success");
      setText(dom.openCodexSettingsState, "Сохранено");
      showToast("Правила маршрутизации сохранены");
      await refreshOpenCodex();
    } catch (error) {
      dom.openCodexSettingsState.classList.add("is-error");
      setText(dom.openCodexSettingsState, "Ошибка сохранения");
      showToast(error instanceof Error ? error.message : "Не удалось сохранить правила", "error");
    } finally {
      setBusy(dom.openCodexSettingsSave, false);
    }
  }

  function applyTheme(theme) {
    const selected = theme === "light" ? "light" : "dark";
    dom.root.dataset.theme = selected;
    dom.themeMeta?.setAttribute("content", selected === "light" ? "#f3f5f9" : "#090b10");
    try {
      localStorage.setItem("codex-pulse-theme", selected);
    } catch {}
    window.requestAnimationFrame(drawChart);
  }

  function loadPreferences() {
    let theme = "";
    let interval = "";
    try {
      theme = localStorage.getItem("codex-pulse-theme") || "";
      interval = localStorage.getItem("codex-pulse-refresh") || "";
    } catch {}
    if (!theme) theme = window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
    applyTheme(theme);
    if (["0", "15000", "30000", "60000"].includes(interval)) dom.refreshInterval.value = interval;
    state.refreshEvery = Number(dom.refreshInterval.value) || 0;
  }

  function tick() {
    document.querySelectorAll(".quota-countdown[data-reset-at]").forEach((node) => {
      setText(node, formatCountdown(numeric(node.dataset.resetAt)));
    });
    document.querySelectorAll(".pool-account__reset[data-reset-at]").forEach((node) => {
      setText(node, formatCountdown(numeric(node.dataset.resetAt)));
    });
    if (state.nextRefreshAt) setText(dom.nextRefresh, `Авто: ${formatCountdown(state.nextRefreshAt)}`);
    updateFreshness();
  }

  function bindEvents() {
    dom.refreshButton.addEventListener("click", () => refreshDashboard({ force: true }));
    dom.errorRetry.addEventListener("click", () => refreshDashboard({ force: true }));
    dom.themeToggle.addEventListener("click", () => applyTheme(dom.root.dataset.theme === "dark" ? "light" : "dark"));
    dom.refreshInterval.addEventListener("change", () => {
      state.refreshEvery = Number(dom.refreshInterval.value) || 0;
      try {
        localStorage.setItem("codex-pulse-refresh", String(state.refreshEvery));
      } catch {}
      scheduleRefresh();
      tick();
    });

    dom.modelCheckForm.addEventListener("submit", checkSelectedModel);
    dom.imageModeButtons.forEach((button) => {
      button.addEventListener("click", () => setImageMode(button.dataset.imageMode));
    });
    dom.imageForm.addEventListener("submit", startImageJob);
    dom.imageCancel.addEventListener("click", cancelImageJob);
    dom.imageGalleryRefresh.addEventListener("click", loadImageGallery);
    dom.imageResults.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-image-job-delete]");
      if (button) deleteGalleryJob(button.dataset.imageJobDelete, button);
    });

    dom.openCodexRefreshButton.addEventListener("click", () => refreshOpenCodex(true));
    dom.openCodexLoginButton.addEventListener("click", () => startOpenCodexLogin({ button: dom.openCodexLoginButton }));
    dom.openCodexSettingsForm.addEventListener("submit", (event) => {
      event.preventDefault();
      saveOpenCodexSettings();
    });
    dom.openCodexStrategy.addEventListener("change", () => {
      setText(dom.openCodexStrategyHint, openCodexStrategyHint(dom.openCodexStrategy.value));
      dom.openCodexSettingsState.classList.remove("is-success", "is-error");
      setText(dom.openCodexSettingsState, "Есть изменения");
    });
    dom.openCodexStickyLimit.addEventListener("input", () => {
      dom.openCodexSettingsState.classList.remove("is-success", "is-error");
      setText(dom.openCodexSettingsState, "Есть изменения");
    });
    dom.openCodexThreshold.addEventListener("input", () => {
      setText(dom.openCodexThresholdOutput, formatPercent(dom.openCodexThreshold.value));
      dom.openCodexSettingsState.classList.remove("is-success", "is-error");
      setText(dom.openCodexSettingsState, "Есть изменения");
    });
    dom.openCodexAccounts.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-action]");
      const card = button?.closest("[data-open-codex-account-id]");
      if (!button || !card) return;
      const accountId = card.dataset.openCodexAccountId;
      if (button.dataset.action === "login") startOpenCodexLogin({ accountId, reauth: true, button });
      if (button.dataset.action === "activate") activateOpenCodexAccount(accountId, button);
      if (button.dataset.action === "pause") pauseOpenCodexAccount(accountId, button.dataset.paused === "true", button);
    });
    dom.openCodexLoginClose.addEventListener("click", cancelOpenCodexFlow);
    dom.openCodexFlowCancel.addEventListener("click", cancelOpenCodexFlow);
    dom.openCodexFlowSubmit.addEventListener("click", submitOpenCodexFlowCode);
    dom.openCodexFlowInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        submitOpenCodexFlowCode();
      }
    });
    dom.openCodexCopyCode.addEventListener("click", copyOpenCodexCode);
    dom.openCodexCopyLink.addEventListener("click", copyOpenCodexLink);
    dom.openCodexFlowLink.addEventListener("click", selectOpenCodexFlowLink);
    dom.openCodexFlowLink.addEventListener("focus", () => dom.openCodexFlowLink.select());
    dom.openCodexLoginDialog.addEventListener("click", (event) => {
      if (event.target === dom.openCodexLoginDialog) cancelOpenCodexFlow();
    });
    dom.openCodexLoginDialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      cancelOpenCodexFlow();
    });

    dom.rangeSelector.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-range]");
      if (!button || button.dataset.range === state.range) return;
      state.range = button.dataset.range;
      dom.rangeSelector.querySelectorAll("button[data-range]").forEach((item) => {
        item.setAttribute("aria-pressed", String(item === button));
      });
      dom.chartEmpty.hidden = true;
      loadHistory(state.range);
    });

    dom.historyChart.addEventListener("pointermove", (event) => {
      if (!state.chartLayout || !state.history.length) return;
      const rect = dom.historyChart.getBoundingClientRect();
      const pointerX = event.clientX - rect.left;
      let nearest = 0;
      let distance = Number.POSITIVE_INFINITY;
      state.chartLayout.xValues.forEach((x, index) => {
        const currentDistance = Math.abs(x - pointerX);
        if (currentDistance < distance) {
          distance = currentDistance;
          nearest = index;
        }
      });
      if (nearest !== state.chartHoverIndex) {
        state.chartHoverIndex = nearest;
        const point = state.history[nearest];
        setText(dom.chartSummary, `${formatDateTime(point.timestamp)}: расход ${formatPercent(point.used, 1)}${point.cache === null ? "" : `, кэш ${formatPercent(point.cache, 1)}`}.`);
        drawChart();
      }
    });
    dom.historyChart.addEventListener("pointerleave", () => {
      state.chartHoverIndex = -1;
      drawChart();
    });

    dom.addAccountButton.addEventListener("click", () => {
      dom.addAccountForm.reset();
      openDialog(dom.addAccountDialog);
      window.setTimeout(() => dom.accountIdInput.focus(), 0);
    });
    document.querySelectorAll(".modal-close").forEach((button) => {
      button.addEventListener("click", () => closeDialog(button.closest("dialog")));
    });
    [dom.addAccountDialog, dom.loginDialog].forEach((dialog) => {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) closeDialog(dialog);
      });
      dialog.addEventListener("cancel", () => {
        if (dialog === dom.loginDialog) state.loginPollToken += 1;
      });
    });
    dom.addAccountForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!dom.addAccountForm.reportValidity()) return;
      const id = dom.accountIdInput.value.trim();
      const label = dom.accountLabelInput.value.trim();
      setBusy(dom.accountSaveButton, true);
      try {
        await request(API.accounts, { method: "POST", body: { id, label } });
        closeDialog(dom.addAccountDialog);
        showToast("Профиль создан");
        await refreshDashboard();
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Не удалось создать профиль", "error");
      } finally {
        setBusy(dom.accountSaveButton, false);
      }
    });
    dom.accountsGrid.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-action]");
      const card = button?.closest("[data-account-id]");
      if (!button || !card) return;
      if (button.dataset.action === "login") startLogin(card.dataset.accountId, button);
      if (button.dataset.action === "activate") activateAccount(card.dataset.accountId, button);
    });
    dom.copyCodeButton.addEventListener("click", copyLoginCode);
    dom.openLoginButton.addEventListener("click", () => {
      if (!state.loginUrl) return;
      const opened = window.open(state.loginUrl, "_blank", "noopener,noreferrer");
      if (opened) opened.opener = null;
    });

    window.addEventListener("resize", () => {
      window.clearTimeout(state.resizeTimer);
      state.resizeTimer = window.setTimeout(drawChart, 120);
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && state.lastSnapshotAt && Date.now() - state.lastSnapshotAt > Math.max(60000, state.refreshEvery * 2)) refreshDashboard();
    });
  }

  loadPreferences();
  bindEvents();
  setImageMode("single");
  checkSelectedModel();
  initializeImageStudio();
  window.setInterval(tick, 1000);
  tick();
  refreshDashboard();
})();
