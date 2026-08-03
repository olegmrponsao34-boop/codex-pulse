import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { scanSessions } from '../src/session_scanner.mjs';

function tokenUsage({ input, cached, output, reasoning, total }) {
  return {
    input_tokens: input,
    cached_input_tokens: cached,
    cache_write_input_tokens: 0,
    output_tokens: output,
    reasoning_output_tokens: reasoning,
    total_tokens: total,
  };
}

function sessionMeta(timestamp, id, extra = {}) {
  return {
    timestamp,
    type: 'session_meta',
    payload: {
      id,
      timestamp,
      cwd: `/workspace/${id}`,
      source: 'codex-cli',
      ...extra,
    },
  };
}

function turnContext(timestamp, model) {
  return {
    timestamp,
    type: 'turn_context',
    payload: { model, turn_id: `${model}-${timestamp}` },
  };
}

function tokenCount(timestamp, usage) {
  return {
    timestamp,
    type: 'event_msg',
    payload: {
      type: 'token_count',
      info: {
        total_token_usage: usage,
        last_token_usage: usage,
        model_context_window: 200_000,
      },
    },
  };
}

async function writeRollout(codexHome, name, events, { archived = false } = {}) {
  const directory = path.join(
    codexHome,
    archived ? 'archived_sessions' : 'sessions',
    '2026',
    '08',
    '02',
  );
  await mkdir(directory, { recursive: true });
  await writeFile(
    path.join(directory, `${name}.jsonl`),
    `${events.map((event) => JSON.stringify(event)).join('\n')}\n`,
  );
}

test('deduplicates replayed cumulative prefixes across forks', async (t) => {
  const codexHome = await mkdtemp(path.join(os.tmpdir(), 'codex-pulse-scanner-'));
  t.after(() => rm(codexHome, { recursive: true, force: true }));

  const day = new Date().toISOString().slice(0, 10);
  const at = (seconds) => `${day}T12:00:${String(seconds).padStart(2, '0')}.000Z`;
  const first = tokenUsage({ input: 80, cached: 40, output: 20, reasoning: 5, total: 100 });
  const second = tokenUsage({ input: 180, cached: 100, output: 40, reasoning: 10, total: 220 });
  const third = tokenUsage({ input: 290, cached: 160, output: 70, reasoning: 20, total: 360 });

  await writeRollout(codexHome, 'root', [
    sessionMeta(at(1), 'root'),
    turnContext(at(2), 'gpt-5.6-sol'),
    tokenCount(at(3), first),
    tokenCount(at(4), second),
    turnContext(at(5), 'gpt-5.6-terra'),
    tokenCount(at(6), third),
    tokenCount(at(7), tokenUsage({ input: 400, cached: 200, output: 100, reasoning: 30, total: 500 })),
  ]);

  await writeRollout(codexHome, 'fork-one', [
    sessionMeta(at(8), 'fork-one', { parent_thread_id: 'root', forked_from_id: 'root' }),
    sessionMeta(at(1), 'root'),
    turnContext(at(9), 'gpt-5.4'),
    tokenCount(at(10), first),
    tokenCount(at(11), second),
    turnContext(at(12), 'gpt-5.6-luna'),
    tokenCount(at(13), tokenUsage({ input: 260, cached: 120, output: 70, reasoning: 18, total: 330 })),
    tokenCount(at(14), tokenUsage({ input: 300, cached: 130, output: 90, reasoning: 25, total: 390 })),
  ]);

  await writeRollout(codexHome, 'fork-two', [
    sessionMeta(at(15), 'fork-two', { parent_thread_id: 'root', forked_from_id: 'root' }),
    sessionMeta(at(1), 'root'),
    turnContext(at(16), 'gpt-5.4-mini'),
    tokenCount(at(17), first),
    tokenCount(at(18), second),
    tokenCount(at(19), third),
    turnContext(at(20), 'gpt-5.6-sol'),
    tokenCount(at(21), tokenUsage({ input: 350, cached: 175, output: 90, reasoning: 28, total: 440 })),
  ]);

  await writeRollout(codexHome, 'fork-three', [
    sessionMeta(at(22), 'fork-three', { parent_thread_id: 'root' }),
    sessionMeta(at(1), 'root'),
    turnContext(at(23), 'gpt-5.5'),
    tokenCount(at(24), first),
    turnContext(at(25), 'gpt-5.6-terra'),
    tokenCount(at(26), tokenUsage({ input: 150, cached: 60, output: 30, reasoning: 9, total: 180 })),
  ]);

  await writeRollout(codexHome, 'solo', [
    sessionMeta(at(27), 'solo'),
    turnContext(at(28), 'gpt-5.6-luna'),
    tokenCount(at(29), tokenUsage({ input: 50, cached: 10, output: 10, reasoning: 2, total: 60 })),
    tokenCount(at(30), tokenUsage({ input: 90, cached: 30, output: 20, reasoning: 4, total: 110 })),
  ]);

  const snapshot = await scanSessions([
    { id: 'main', label: 'Основной', codexHome },
  ]);

  assert.deepEqual(
    {
      inputTokens: snapshot.usage.inputTokens,
      cachedTokens: snapshot.usage.cachedTokens,
      outputTokens: snapshot.usage.outputTokens,
      reasoningTokens: snapshot.usage.reasoningTokens,
      totalTokens: snapshot.usage.totalTokens,
    },
    {
      inputTokens: 740,
      cachedTokens: 295,
      outputTokens: 200,
      reasoningTokens: 61,
      totalTokens: 940,
    },
  );
  assert.equal(snapshot.usage.rawTokens, 1_620);
  assert.equal(snapshot.usage.forkOverlapTokens, 680);
  assert.deepEqual(snapshot.usage.rawUsage, {
    inputTokens: 1_290,
    cachedTokens: 595,
    cacheWriteTokens: 0,
    outputTokens: 330,
    reasoningTokens: 96,
    totalTokens: 1_620,
  });
  assert.deepEqual(snapshot.usage.forkOverlapUsage, {
    inputTokens: 550,
    cachedTokens: 300,
    cacheWriteTokens: 0,
    outputTokens: 130,
    reasoningTokens: 35,
    totalTokens: 680,
  });
  assert.equal(snapshot.usage.todayTokens, 940);
  assert.equal(snapshot.usage.last7dTokens, 940);
  assert.equal(snapshot.usage.rollouts, 5);
  assert.equal(snapshot.usage.threads, 2);
  assert.equal(snapshot.usage.forksDetected, 3);
  assert.equal(snapshot.usage.forksDeduplicated, 3);
  assert.equal(snapshot.usage.unresolvedForkParents, 0);
  assert.ok(Math.abs(snapshot.usage.estimatedCredits - 0.0950425) < 1e-12);
  assert.deepEqual(
    snapshot.sessions.map((session) => session.id).sort(),
    ['fork-one', 'fork-three', 'fork-two', 'root', 'solo'],
  );
  assert.deepEqual(
    Object.fromEntries(snapshot.models.map((row) => [row.model, row.usage.totalTokens])),
    {
      'gpt-5.6-terra': 360,
      'gpt-5.6-sol': 300,
      'gpt-5.6-luna': 280,
    },
  );
  const solo = snapshot.sessions.find((session) => session.id === 'solo');
  assert.equal(solo.usage.totalTokens, 110);
  assert.equal(solo.rawUsage.totalTokens, 110);
  assert.equal(solo.forkOverlapUsage.totalTokens, 0);
  assert.deepEqual(
    Object.fromEntries(
      snapshot.sessions
        .filter((session) => session.parentRolloutId === 'root')
        .map((session) => [session.id, session.sharedPrefixEvents]),
    ),
    { 'fork-one': 2, 'fork-two': 3, 'fork-three': 1 },
  );
});

test('deduplicates the same rollout across active and archived storage', async (t) => {
  const codexHome = await mkdtemp(path.join(os.tmpdir(), 'codex-pulse-scanner-'));
  t.after(() => rm(codexHome, { recursive: true, force: true }));

  const day = new Date().toISOString().slice(0, 10);
  const at = (seconds) => `${day}T12:00:${String(seconds).padStart(2, '0')}.000Z`;
  const events = [
    sessionMeta(at(1), 'same-rollout'),
    turnContext(at(2), 'gpt-5.6-sol'),
    tokenCount(at(3), tokenUsage({ input: 80, cached: 30, output: 20, reasoning: 5, total: 100 })),
    tokenCount(at(4), tokenUsage({ input: 160, cached: 60, output: 40, reasoning: 10, total: 200 })),
  ];

  await writeRollout(codexHome, 'active-copy', events);
  await writeRollout(codexHome, 'archived-copy', events, { archived: true });

  const snapshot = await scanSessions([
    { id: 'main', label: 'Основной', codexHome },
  ]);

  assert.equal(snapshot.filesScanned, 2);
  assert.equal(snapshot.sessions.length, 1);
  assert.equal(snapshot.sessions[0].id, 'same-rollout');
  assert.equal(snapshot.usage.totalTokens, 200);
  assert.equal(snapshot.usage.rawTokens, 200);
  assert.equal(snapshot.usage.rollouts, 1);
  assert.equal(snapshot.usage.threads, 1);
  assert.equal(snapshot.usage.duplicateRolloutFiles, 1);
});

test('matches skipped checkpoints across nested forks', async (t) => {
  const codexHome = await mkdtemp(path.join(os.tmpdir(), 'codex-pulse-scanner-'));
  t.after(() => rm(codexHome, { recursive: true, force: true }));

  const day = new Date().toISOString().slice(0, 10);
  const at = (seconds) => `${day}T12:00:${String(seconds).padStart(2, '0')}.000Z`;
  const first = tokenUsage({ input: 80, cached: 30, output: 20, reasoning: 5, total: 100 });
  const second = tokenUsage({ input: 160, cached: 60, output: 40, reasoning: 10, total: 200 });
  const third = tokenUsage({ input: 240, cached: 90, output: 60, reasoning: 15, total: 300 });
  const fourth = tokenUsage({ input: 320, cached: 120, output: 80, reasoning: 20, total: 400 });
  const fifth = tokenUsage({ input: 440, cached: 160, output: 110, reasoning: 30, total: 550 });

  await writeRollout(codexHome, 'root', [
    sessionMeta(at(1), 'root'),
    turnContext(at(2), 'gpt-5.6-sol'),
    tokenCount(at(3), first),
    tokenCount(at(4), third),
  ]);
  await writeRollout(codexHome, 'fork', [
    sessionMeta(at(5), 'fork', { parent_thread_id: 'root', forked_from_id: 'root' }),
    turnContext(at(6), 'gpt-5.6-sol'),
    tokenCount(at(7), first),
    tokenCount(at(8), second),
    tokenCount(at(9), third),
    tokenCount(at(10), fourth),
  ]);
  await writeRollout(codexHome, 'nested', [
    sessionMeta(at(11), 'nested', { parent_thread_id: 'root', forked_from_id: 'fork' }),
    turnContext(at(12), 'gpt-5.6-sol'),
    tokenCount(at(13), second),
    tokenCount(at(14), fourth),
    tokenCount(at(15), fifth),
  ]);

  const snapshot = await scanSessions([
    { id: 'main', label: 'Основной', codexHome },
  ]);
  const sessions = Object.fromEntries(snapshot.sessions.map((session) => [session.id, session]));

  assert.equal(snapshot.usage.totalTokens, 550);
  assert.equal(snapshot.usage.rawTokens, 1_250);
  assert.equal(snapshot.usage.forkOverlapTokens, 700);
  assert.equal(snapshot.usage.rollouts, 3);
  assert.equal(snapshot.usage.threads, 1);
  assert.equal(snapshot.usage.forksDetected, 2);
  assert.equal(snapshot.usage.forksDeduplicated, 2);
  assert.equal(sessions.fork.parentRolloutId, 'root');
  assert.equal(sessions.fork.sharedPrefixEvents, 3);
  assert.equal(sessions.fork.sharedCheckpointEvents, 2);
  assert.equal(sessions.fork.usage.totalTokens, 100);
  assert.equal(sessions.nested.parentRolloutId, 'fork');
  assert.equal(sessions.nested.threadId, 'root');
  assert.equal(sessions.nested.sharedPrefixEvents, 2);
  assert.equal(sessions.nested.sharedCheckpointEvents, 2);
  assert.equal(sessions.nested.usage.totalTokens, 150);
});

test('counts cumulative token resets from the new baseline', async (t) => {
  const codexHome = await mkdtemp(path.join(os.tmpdir(), 'codex-pulse-scanner-'));
  t.after(() => rm(codexHome, { recursive: true, force: true }));

  const day = new Date().toISOString().slice(0, 10);
  const at = (seconds) => `${day}T12:00:${String(seconds).padStart(2, '0')}.000Z`;
  await writeRollout(codexHome, 'reset', [
    sessionMeta(at(1), 'reset'),
    turnContext(at(2), 'gpt-5.6-sol'),
    tokenCount(at(3), tokenUsage({ input: 160, cached: 60, output: 40, reasoning: 10, total: 200 })),
    tokenCount(at(4), tokenUsage({ input: 40, cached: 10, output: 10, reasoning: 2, total: 50 })),
    tokenCount(at(5), tokenUsage({ input: 80, cached: 30, output: 20, reasoning: 5, total: 100 })),
  ]);

  const snapshot = await scanSessions([
    { id: 'main', label: 'Основной', codexHome },
  ]);

  assert.deepEqual(snapshot.sessions[0].usage, {
    inputTokens: 240,
    cachedTokens: 90,
    cacheWriteTokens: 0,
    outputTokens: 60,
    reasoningTokens: 15,
    totalTokens: 300,
  });
  assert.equal(snapshot.usage.totalTokens, 300);
  assert.equal(snapshot.usage.rawTokens, 300);
  assert.equal(snapshot.usage.forkOverlapTokens, 0);
});

test('does not match fork checkpoints across a cumulative reset', async (t) => {
  const codexHome = await mkdtemp(path.join(os.tmpdir(), 'codex-pulse-scanner-'));
  t.after(() => rm(codexHome, { recursive: true, force: true }));

  const day = new Date().toISOString().slice(0, 10);
  const at = (seconds) => `${day}T12:00:${String(seconds).padStart(2, '0')}.000Z`;
  const first = tokenUsage({ input: 80, cached: 30, output: 20, reasoning: 5, total: 100 });
  const second = tokenUsage({ input: 160, cached: 60, output: 40, reasoning: 10, total: 200 });
  const reset = tokenUsage({ input: 40, cached: 10, output: 10, reasoning: 2, total: 50 });

  await writeRollout(codexHome, 'root', [
    sessionMeta(at(1), 'root'),
    turnContext(at(2), 'gpt-5.6-sol'),
    tokenCount(at(3), first),
    tokenCount(at(4), second),
  ]);
  await writeRollout(codexHome, 'fork', [
    sessionMeta(at(5), 'fork', { parent_thread_id: 'root', forked_from_id: 'root' }),
    turnContext(at(6), 'gpt-5.6-sol'),
    tokenCount(at(7), first),
    tokenCount(at(8), reset),
    tokenCount(at(9), second),
  ]);

  const snapshot = await scanSessions([
    { id: 'main', label: 'Основной', codexHome },
  ]);
  const fork = snapshot.sessions.find((session) => session.id === 'fork');

  assert.equal(fork.sharedPrefixEvents, 1);
  assert.equal(fork.sharedCheckpointEvents, 1);
  assert.equal(fork.usage.totalTokens, 200);
  assert.equal(snapshot.usage.totalTokens, 400);
  assert.equal(snapshot.usage.rawTokens, 500);
  assert.equal(snapshot.usage.forkOverlapTokens, 100);
});
