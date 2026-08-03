import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_SHUTDOWN_TIMEOUT_MS = 250;
const SOURCE = "codex-app-server";

export class CodexRpcError extends Error {
  constructor(message, { code, cause } = {}) {
    super(message, { cause });
    this.name = "CodexRpcError";
    this.code = code;
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function finiteInteger(value) {
  const number = finiteNumber(value);
  return number === null ? null : Math.trunc(number);
}

function nullableString(value) {
  return typeof value === "string" ? value : null;
}

function clampPercent(value) {
  const number = finiteNumber(value);
  return number === null ? null : Math.min(100, Math.max(0, number));
}

function positiveTimeout(value, name) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new TypeError(`${name} must be a positive finite number`);
  }

  return Math.ceil(value);
}

export function normalizeRateLimitWindow(window) {
  if (!isRecord(window)) {
    return null;
  }

  const usedPercent = clampPercent(window.usedPercent);
  const windowMinutes = finiteInteger(window.windowDurationMins);
  const resetsAt = finiteInteger(window.resetsAt);

  return {
    usedPercent,
    remainingPercent: usedPercent === null ? null : 100 - usedPercent,
    windowMinutes:
      windowMinutes !== null && windowMinutes >= 0 ? windowMinutes : null,
    resetsAt: resetsAt !== null && resetsAt >= 0 ? resetsAt : null,
  };
}

function normalizeCredits(credits) {
  if (!isRecord(credits)) {
    return null;
  }

  return {
    hasCredits:
      typeof credits.hasCredits === "boolean" ? credits.hasCredits : null,
    unlimited: typeof credits.unlimited === "boolean" ? credits.unlimited : null,
    balance: nullableString(credits.balance),
  };
}

function normalizeRateLimitBucket(snapshot, fallbackLimitId = null) {
  if (!isRecord(snapshot)) {
    return null;
  }

  return {
    limitId: nullableString(snapshot.limitId) ?? nullableString(fallbackLimitId),
    limitName: nullableString(snapshot.limitName),
    primary: normalizeRateLimitWindow(snapshot.primary),
    secondary: normalizeRateLimitWindow(snapshot.secondary),
    credits: normalizeCredits(snapshot.credits),
    spendControlReached:
      typeof snapshot.spendControlReached === "boolean"
        ? snapshot.spendControlReached
        : null,
    rateLimitReachedType: nullableString(snapshot.rateLimitReachedType),
  };
}

function normalizeAccount(response) {
  const account = isRecord(response?.account) ? response.account : null;

  return {
    type: nullableString(account?.type),
    email: nullableString(account?.email),
    planType: nullableString(account?.planType),
  };
}

function normalizeSnapshot(accountResponse, rateLimitResponse, fetchedAt) {
  const mainBucket = normalizeRateLimitBucket(rateLimitResponse?.rateLimits);
  const mainLimitId = mainBucket?.limitId ?? null;
  const byLimitId = isRecord(rateLimitResponse?.rateLimitsByLimitId)
    ? rateLimitResponse.rateLimitsByLimitId
    : {};
  const additional = [];

  for (const [limitId, snapshot] of Object.entries(byLimitId)) {
    if (limitId === mainLimitId) {
      continue;
    }

    const bucket = normalizeRateLimitBucket(snapshot, limitId);
    if (bucket) {
      additional.push(bucket);
    }
  }

  additional.sort((left, right) =>
    (left.limitId ?? "").localeCompare(right.limitId ?? ""),
  );

  return {
    account: normalizeAccount(accountResponse),
    rateLimits: {
      primary: mainBucket?.primary ?? null,
      secondary: mainBucket?.secondary ?? null,
      additional,
      credits: mainBucket?.credits ?? null,
      spendControlReached: mainBucket?.spendControlReached ?? null,
      rateLimitReachedType: mainBucket?.rateLimitReachedType ?? null,
    },
    source: SOURCE,
    fetchedAt,
  };
}

class StdioRpcSession {
  constructor({ codexHome, shutdownTimeoutMs = DEFAULT_SHUTDOWN_TIMEOUT_MS }) {
    const env = { ...process.env };
    if (codexHome !== undefined) {
      if (typeof codexHome !== "string" || codexHome.length === 0) {
        throw new TypeError("codexHome must be a non-empty string");
      }
      env.CODEX_HOME = codexHome;
    }

    this.shutdownTimeoutMs = positiveTimeout(
      shutdownTimeoutMs,
      "shutdownTimeoutMs",
    );
    this.nextId = 1;
    this.pending = new Map();
    this.closing = false;
    this.exited = false;
    this.exitPromise = new Promise((resolve) => {
      this.resolveExit = resolve;
    });

    try {
      this.child = spawn("codex", ["app-server", "--listen", "stdio://"], {
        env,
        stdio: ["pipe", "pipe", "pipe"],
        windowsHide: true,
      });
    } catch (cause) {
      throw new CodexRpcError("Unable to start Codex app-server", {
        code: "SPAWN_FAILED",
        cause,
      });
    }

    this.child.once("error", (cause) => {
      this.exited = true;
      this.resolveExit();
      this.fail(
        new CodexRpcError("Codex app-server process failed", {
          code: "PROCESS_ERROR",
          cause,
        }),
      );
    });
    this.child.once("exit", () => {
      this.exited = true;
      this.resolveExit();
      if (!this.closing) {
        this.fail(
          new CodexRpcError("Codex app-server exited before replying", {
            code: "EARLY_EXIT",
          }),
        );
      }
    });

    this.child.stdin.on("error", (cause) => {
      if (!this.closing) {
        this.fail(
          new CodexRpcError("Codex app-server input failed", {
            code: "STDIN_ERROR",
            cause,
          }),
        );
      }
    });

    this.child.stderr.on("data", () => {});
    this.child.stderr.on("error", () => {});

    this.lines = createInterface({ input: this.child.stdout });
    this.lines.on("line", (line) => this.handleLine(line));
    this.lines.on("error", (cause) => {
      if (!this.closing) {
        this.fail(
          new CodexRpcError("Codex app-server output failed", {
            code: "STDOUT_ERROR",
            cause,
          }),
        );
      }
    });
  }

  handleLine(line) {
    if (line.trim().length === 0) {
      return;
    }

    let message;
    try {
      message = JSON.parse(line);
    } catch {
      this.fail(
        new CodexRpcError("Codex app-server returned invalid JSON", {
          code: "INVALID_JSON",
        }),
      );
      return;
    }

    if (!isRecord(message) || !("id" in message)) {
      return;
    }

    const pending = this.pending.get(message.id);
    if (!pending) {
      return;
    }

    this.pending.delete(message.id);
    if (isRecord(message.error)) {
      pending.reject(
        new CodexRpcError(`Codex RPC method ${pending.method} failed`, {
          code: "REMOTE_ERROR",
        }),
      );
      return;
    }

    if (!("result" in message)) {
      pending.reject(
        new CodexRpcError("Codex app-server returned an invalid response", {
          code: "INVALID_RESPONSE",
        }),
      );
      return;
    }

    pending.resolve(message.result);
  }

  request(method, params) {
    if (this.closing || this.exited) {
      return Promise.reject(
        new CodexRpcError("Codex app-server is not available", {
          code: "NOT_AVAILABLE",
        }),
      );
    }

    const id = this.nextId;
    this.nextId += 1;
    const message = params === undefined ? { id, method } : { id, method, params };

    return new Promise((resolve, reject) => {
      this.pending.set(id, { method, resolve, reject });
      this.child.stdin.write(`${JSON.stringify(message)}\n`, (cause) => {
        if (!cause) {
          return;
        }

        this.pending.delete(id);
        reject(
          new CodexRpcError("Unable to write to Codex app-server", {
            code: "WRITE_FAILED",
            cause,
          }),
        );
      });
    });
  }

  notify(method) {
    if (this.closing || this.exited) {
      throw new CodexRpcError("Codex app-server is not available", {
        code: "NOT_AVAILABLE",
      });
    }

    this.child.stdin.write(`${JSON.stringify({ method })}\n`);
  }

  fail(error) {
    for (const pending of this.pending.values()) {
      pending.reject(error);
    }
    this.pending.clear();
  }

  async waitForExit(timeoutMs) {
    if (this.exited) {
      return true;
    }

    let timer;
    const timedOut = new Promise((resolve) => {
      timer = setTimeout(() => resolve(false), timeoutMs);
      timer.unref?.();
    });
    const exited = this.exitPromise.then(() => true);
    const result = await Promise.race([exited, timedOut]);
    clearTimeout(timer);
    return result;
  }

  async close() {
    if (this.closing) {
      return;
    }

    this.closing = true;
    this.fail(
      new CodexRpcError("Codex app-server session closed", {
        code: "SESSION_CLOSED",
      }),
    );
    this.lines.close();

    if (!this.exited) {
      this.child.stdin.end();
    }
    if (await this.waitForExit(this.shutdownTimeoutMs)) {
      return;
    }

    try {
      this.child.kill("SIGTERM");
    } catch {}
    if (await this.waitForExit(this.shutdownTimeoutMs)) {
      return;
    }

    try {
      this.child.kill("SIGKILL");
    } catch {}
    await this.waitForExit(this.shutdownTimeoutMs);
  }
}

export async function fetchCodexSnapshot({
  codexHome,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  refreshToken = false,
} = {}) {
  const safeTimeoutMs = positiveTimeout(timeoutMs, "timeoutMs");
  if (typeof refreshToken !== "boolean") {
    throw new TypeError("refreshToken must be a boolean");
  }

  const session = new StdioRpcSession({ codexHome });
  let timer;
  const timedOut = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new CodexRpcError("Timed out while reading Codex account state", {
          code: "TIMEOUT",
        }),
      );
    }, safeTimeoutMs);
    timer.unref?.();
  });

  const readSnapshot = async () => {
    await session.request("initialize", {
      clientInfo: {
        name: "codex-pulse",
        title: "Codex Pulse",
        version: "1.0.0",
      },
      capabilities: {
        experimentalApi: false,
        requestAttestation: false,
      },
    });
    session.notify("initialized");

    const accountResponse = await session.request("account/read", {
      refreshToken,
    });
    const rateLimitResponse = await session.request("account/rateLimits/read");

    return normalizeSnapshot(
      accountResponse,
      rateLimitResponse,
      new Date().toISOString(),
    );
  };

  try {
    return await Promise.race([readSnapshot(), timedOut]);
  } finally {
    clearTimeout(timer);
    await session.close();
  }
}
