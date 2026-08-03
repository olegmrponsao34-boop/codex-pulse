import assert from "node:assert/strict";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test, { after } from "node:test";

import {
  CodexRpcError,
  fetchCodexSnapshot,
  normalizeRateLimitWindow,
} from "../src/codex_rpc.mjs";

const fakeBinDirectory = await mkdtemp(path.join(os.tmpdir(), "codex-rpc-test-"));
const fakeCodexPath = path.join(fakeBinDirectory, "codex");
const originalPath = process.env.PATH;

await writeFile(
  fakeCodexPath,
  `#!/usr/bin/env node
const path = require("node:path");
const readline = require("node:readline");

const mode = path.basename(process.env.CODEX_HOME || "normal");
const expectedArgs = ["app-server", "--listen", "stdio://"];
const argsAreValid = JSON.stringify(process.argv.slice(2)) === JSON.stringify(expectedArgs);
let initialized = false;

if (mode === "timeout") {
  process.on("SIGTERM", () => {});
  setInterval(() => {}, 1_000);
}

const lines = readline.createInterface({ input: process.stdin });
const send = (message) => process.stdout.write(JSON.stringify(message) + "\\n");

lines.on("line", (line) => {
  const message = JSON.parse(line);
  if (mode === "timeout") return;

  if (message.method === "initialize") {
    if (!argsAreValid || message.params?.clientInfo?.name !== "codex-pulse") {
      send({ id: message.id, error: { code: -1, message: "SECRET_BAD_INITIALIZE" } });
      return;
    }
    send({ id: message.id, result: { userAgent: "fake", codexHome: process.env.CODEX_HOME } });
    return;
  }

  if (message.method === "initialized") {
    initialized = true;
    return;
  }

  if (!initialized) {
    send({ id: message.id, error: { code: -2, message: "SECRET_NOT_INITIALIZED" } });
    return;
  }

  if (message.method === "account/read") {
    if (mode === "remote-error") {
      send({
        id: message.id,
        error: {
          code: 401,
          message: "SECRET_ACCESS_TOKEN_IN_REMOTE_ERROR",
          data: { accessToken: "SECRET_REMOTE_DATA" },
        },
      });
      return;
    }
    send({
      id: message.id,
      result: {
        requiresOpenaiAuth: true,
        account: {
          type: "chatgpt",
          email: message.params?.refreshToken
            ? "refreshed@example.com"
            : "stale@example.com",
          planType: "plus",
          accessToken: "SECRET_ACCOUNT_TOKEN",
        },
      },
    });
    return;
  }

  if (message.method === "account/rateLimits/read") {
    if (Object.prototype.hasOwnProperty.call(message, "params")) {
      send({ id: message.id, error: { code: -3, message: "SECRET_UNEXPECTED_PARAMS" } });
      return;
    }
    const main = {
      limitId: "codex",
      limitName: "Codex",
      primary: { usedPercent: 25, windowDurationMins: 300, resetsAt: 2_000_000_000 },
      secondary: { usedPercent: 60, windowDurationMins: 10_080, resetsAt: 2_000_100_000 },
      credits: {
        hasCredits: true,
        unlimited: false,
        balance: "12.50",
        token: "SECRET_CREDIT_TOKEN",
      },
      spendControlReached: false,
      rateLimitReachedType: null,
      accessToken: "SECRET_LIMIT_TOKEN",
    };
    send({
      id: message.id,
      result: {
        rateLimits: main,
        rateLimitsByLimitId: {
          zeta: {
            limitName: "Zeta",
            primary: { usedPercent: 110, windowDurationMins: 60, resetsAt: -1 },
            secondary: null,
            credits: null,
            spendControlReached: true,
            rateLimitReachedType: "rate_limit_reached",
          },
          codex: main,
          alpha: {
            limitId: "alpha",
            limitName: "Alpha",
            primary: null,
            secondary: null,
            credits: null,
            spendControlReached: null,
            rateLimitReachedType: null,
          },
        },
        rateLimitResetCredits: {
          availableCount: 1,
          credits: [{ id: "SECRET_OPAQUE_CREDIT_ID" }],
        },
        refreshToken: "SECRET_RESPONSE_TOKEN",
      },
    });
  }
});

process.stderr.write("SECRET_STDERR_TOKEN\\n");
`,
  { mode: 0o700 },
);
await chmod(fakeCodexPath, 0o700);
process.env.PATH = `${fakeBinDirectory}${path.delimiter}${originalPath ?? ""}`;

after(async () => {
  process.env.PATH = originalPath;
  await rm(fakeBinDirectory, { recursive: true, force: true });
});

test("normalizes rate-limit windows", () => {
  assert.deepEqual(
    normalizeRateLimitWindow({
      usedPercent: 37,
      windowDurationMins: 300,
      resetsAt: 2_000_000_000,
    }),
    {
      usedPercent: 37,
      remainingPercent: 63,
      windowMinutes: 300,
      resetsAt: 2_000_000_000,
    },
  );
  assert.deepEqual(
    normalizeRateLimitWindow({
      usedPercent: 130,
      windowDurationMins: -5,
      resetsAt: -1,
    }),
    {
      usedPercent: 100,
      remainingPercent: 0,
      windowMinutes: null,
      resetsAt: null,
    },
  );
  assert.equal(normalizeRateLimitWindow(null), null);
});

test("fetches and allowlists account and rate-limit data", async () => {
  const snapshot = await fetchCodexSnapshot({
    codexHome: "/virtual/normal",
    refreshToken: true,
    timeoutMs: 2_000,
  });

  assert.deepEqual(snapshot.account, {
    type: "chatgpt",
    email: "refreshed@example.com",
    planType: "plus",
  });
  assert.deepEqual(snapshot.rateLimits.primary, {
    usedPercent: 25,
    remainingPercent: 75,
    windowMinutes: 300,
    resetsAt: 2_000_000_000,
  });
  assert.deepEqual(snapshot.rateLimits.secondary, {
    usedPercent: 60,
    remainingPercent: 40,
    windowMinutes: 10_080,
    resetsAt: 2_000_100_000,
  });
  assert.deepEqual(snapshot.rateLimits.credits, {
    hasCredits: true,
    unlimited: false,
    balance: "12.50",
  });
  assert.deepEqual(
    snapshot.rateLimits.additional.map((bucket) => bucket.limitId),
    ["alpha", "zeta"],
  );
  assert.deepEqual(snapshot.rateLimits.additional[1].primary, {
    usedPercent: 100,
    remainingPercent: 0,
    windowMinutes: 60,
    resetsAt: null,
  });
  assert.equal(snapshot.rateLimits.spendControlReached, false);
  assert.equal(snapshot.rateLimits.rateLimitReachedType, null);
  assert.equal(snapshot.source, "codex-app-server");
  assert.ok(Number.isFinite(Date.parse(snapshot.fetchedAt)));

  const serialized = JSON.stringify(snapshot);
  assert.doesNotMatch(serialized, /SECRET_/);
  assert.doesNotMatch(serialized, /accessToken|refreshToken/);
});

test("does not expose remote error messages or data", async () => {
  await assert.rejects(
    fetchCodexSnapshot({
      codexHome: "/virtual/remote-error",
      timeoutMs: 2_000,
    }),
    (error) => {
      assert.ok(error instanceof CodexRpcError);
      assert.equal(error.code, "REMOTE_ERROR");
      assert.doesNotMatch(error.message, /SECRET_|TOKEN|401/);
      return true;
    },
  );
});

test("times out and terminates an unresponsive app-server", async () => {
  const startedAt = Date.now();

  await assert.rejects(
    fetchCodexSnapshot({
      codexHome: "/virtual/timeout",
      timeoutMs: 50,
    }),
    (error) => {
      assert.ok(error instanceof CodexRpcError);
      assert.equal(error.code, "TIMEOUT");
      return true;
    },
  );

  assert.ok(Date.now() - startedAt < 2_000);
});
