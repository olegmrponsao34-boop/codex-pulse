import { createReadStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import readline from 'node:readline';
import { estimateCredits, CREDIT_PRICING } from './pricing.mjs';

const TOKEN_FIELDS = Object.freeze([
  'input_tokens',
  'cached_input_tokens',
  'cache_write_input_tokens',
  'output_tokens',
  'reasoning_output_tokens',
  'total_tokens',
]);

const NORMALIZED_TOKEN_FIELDS = Object.freeze([
  'inputTokens',
  'cachedTokens',
  'cacheWriteTokens',
  'outputTokens',
  'reasoningTokens',
  'totalTokens',
]);

function emptyUsage() {
  return {
    inputTokens: 0,
    cachedTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: 0,
    reasoningTokens: 0,
    totalTokens: 0,
  };
}

function normalizeUsage(value = {}) {
  return {
    inputTokens: Number(value.input_tokens) || 0,
    cachedTokens: Number(value.cached_input_tokens) || 0,
    cacheWriteTokens: Number(value.cache_write_input_tokens) || 0,
    outputTokens: Number(value.output_tokens) || 0,
    reasoningTokens: Number(value.reasoning_output_tokens) || 0,
    totalTokens: Number(value.total_tokens) || 0,
  };
}

function addUsage(target, value) {
  target.inputTokens += value.inputTokens;
  target.cachedTokens += value.cachedTokens;
  target.cacheWriteTokens += value.cacheWriteTokens;
  target.outputTokens += value.outputTokens;
  target.reasoningTokens += value.reasoningTokens;
  target.totalTokens += value.totalTokens;
  return target;
}

function usageDelta(previous, current) {
  const delta = emptyUsage();
  for (const field of NORMALIZED_TOKEN_FIELDS) {
    delta[field] = current[field] >= previous[field]
      ? current[field] - previous[field]
      : current[field];
  }
  return delta;
}

function usageDifference(total, excluded) {
  const difference = emptyUsage();
  for (const field of NORMALIZED_TOKEN_FIELDS) {
    difference[field] = Math.max(0, total[field] - excluded[field]);
  }
  return difference;
}

function safeTimestamp(value, fallback) {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function dayKey(timestamp) {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function aggregateTokenEvents(tokenEvents, { startIndex = 0, baseline = emptyUsage() } = {}) {
  const usage = emptyUsage();
  const daily = new Map();
  const models = new Map();
  let previousUsage = baseline;

  for (let index = startIndex; index < tokenEvents.length; index += 1) {
    const event = tokenEvents[index];
    const delta = usageDelta(previousUsage, event.usage);
    previousUsage = event.usage;
    addUsage(usage, delta);

    const date = dayKey(event.timestamp);
    const dailyKey = `${date}|${event.model}`;
    const dailyUsage = daily.get(dailyKey) ?? {
      date,
      model: event.model,
      usage: emptyUsage(),
    };
    addUsage(dailyUsage.usage, delta);
    daily.set(dailyKey, dailyUsage);

    const modelUsage = models.get(event.model) ?? emptyUsage();
    addUsage(modelUsage, delta);
    models.set(event.model, modelUsage);
  }

  return { usage, daily, models };
}

function usageSignature(usage) {
  return NORMALIZED_TOKEN_FIELDS.map((field) => usage[field]).join(':');
}

function usageRegressed(previousUsage, currentUsage) {
  return NORMALIZED_TOKEN_FIELDS.some((field) => currentUsage[field] < previousUsage[field]);
}

function usageSegments(events) {
  const segments = [];
  let segment = 0;
  for (let index = 0; index < events.length; index += 1) {
    if (index > 0 && usageRegressed(events[index - 1].usage, events[index].usage)) segment += 1;
    segments.push(segment);
  }
  return segments;
}

function firstIndexAfter(indexes, currentIndex, segments, expectedSegment) {
  let low = 0;
  let high = indexes.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (indexes[middle] <= currentIndex) low = middle + 1;
    else high = middle;
  }
  for (let position = low; position < indexes.length; position += 1) {
    const index = indexes[position];
    if (expectedSegment === null || segments[index] === expectedSegment) return index;
    if (segments[index] > expectedSegment) break;
  }
  return -1;
}

function sharedCheckpointBoundary(childEvents, parentEvents) {
  const childSegments = usageSegments(childEvents);
  const parentSegments = usageSegments(parentEvents);
  const parentIndexes = new Map();
  for (let index = 0; index < parentEvents.length; index += 1) {
    const signature = usageSignature(parentEvents[index].usage);
    const indexes = parentIndexes.get(signature) ?? [];
    indexes.push(index);
    parentIndexes.set(signature, indexes);
  }

  let parentIndex = -1;
  let segmentOffset = null;
  let boundary = 0;
  let matchedEvents = 0;
  for (let childIndex = 0; childIndex < childEvents.length; childIndex += 1) {
    const indexes = parentIndexes.get(usageSignature(childEvents[childIndex].usage));
    if (!indexes) continue;
    const expectedSegment = segmentOffset === null
      ? null
      : childSegments[childIndex] + segmentOffset;
    const matchIndex = firstIndexAfter(indexes, parentIndex, parentSegments, expectedSegment);
    if (matchIndex < 0) continue;
    if (segmentOffset === null) {
      segmentOffset = parentSegments[matchIndex] - childSegments[childIndex];
    }
    parentIndex = matchIndex;
    boundary = childIndex + 1;
    matchedEvents += 1;
  }

  return { boundary, matchedEvents };
}

function sessionKey(profileId, rolloutId) {
  return `${profileId}\u0000${rolloutId}`;
}

async function walkJsonl(directory, cutoff, output) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await walkJsonl(path, cutoff, output);
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
      try {
        const metadata = await stat(path);
        if (metadata.mtimeMs >= cutoff) output.push({ path, metadata });
      } catch {
        // Ignore files that disappear during rotation.
      }
    }
  }
}

async function discoverSessionFiles(codexHome, days) {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const files = [];
  await walkJsonl(join(codexHome, 'sessions'), cutoff, files);
  await walkJsonl(join(codexHome, 'archived_sessions'), cutoff, files);
  return files.sort((left, right) => right.metadata.mtimeMs - left.metadata.mtimeMs);
}

async function scanFile(file, profile) {
  const fallbackTimestamp = file.metadata.mtimeMs;
  const state = {
    id: basename(file.path, '.jsonl'),
    profileId: profile.id,
    profileLabel: profile.label,
    source: 'unknown',
    cwd: null,
    project: 'unknown',
    model: null,
    effort: null,
    cliVersion: null,
    startedAt: fallbackTimestamp,
    lastActivity: fallbackTimestamp,
    turns: new Set(),
    completedTurns: 0,
    durationMs: 0,
    lastStartedAt: 0,
    lastCompletedAt: 0,
    usage: emptyUsage(),
    lastUsage: emptyUsage(),
    contextWindow: null,
    rateLimits: null,
    parentThreadId: null,
    forkedFromId: null,
    tokenEvents: [],
    parseErrors: 0,
  };
  let hasSessionMeta = false;
  let currentModel = null;

  const lines = readline.createInterface({
    input: createReadStream(file.path, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  for await (const line of lines) {
    if (!line) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      state.parseErrors += 1;
      continue;
    }
    const timestamp = safeTimestamp(event.timestamp, fallbackTimestamp);
    state.lastActivity = Math.max(state.lastActivity, timestamp);

    if (event.type === 'session_meta') {
      const payload = event.payload ?? {};
      if (!hasSessionMeta) {
        state.id = payload.id ?? payload.session_id ?? state.id;
        state.parentThreadId = payload.parent_thread_id ?? payload.parentThreadId ?? null;
        state.forkedFromId = payload.forked_from_id ?? payload.forkedFromId ?? null;
        state.cwd = typeof payload.cwd === 'string' ? payload.cwd : state.cwd;
        state.project = state.cwd ? basename(state.cwd) || state.cwd : state.project;
        state.source = payload.source ?? state.source;
        state.cliVersion = payload.cli_version ?? state.cliVersion;
        state.startedAt = safeTimestamp(payload.timestamp, timestamp);
        hasSessionMeta = true;
      }
      continue;
    }

    if (event.type === 'turn_context') {
      const payload = event.payload ?? {};
      currentModel = payload.model ?? currentModel;
      state.model = currentModel;
      state.effort = payload.effort ?? state.effort;
      if (payload.turn_id) state.turns.add(payload.turn_id);
      continue;
    }

    if (event.type !== 'event_msg') continue;
    const payload = event.payload ?? {};
    if (payload.type === 'task_started') {
      state.lastStartedAt = safeTimestamp(payload.started_at, timestamp);
      if (payload.turn_id) state.turns.add(payload.turn_id);
      continue;
    }
    if (payload.type === 'task_complete') {
      state.lastCompletedAt = safeTimestamp(payload.completed_at, timestamp);
      state.completedTurns += 1;
      state.durationMs += Math.max(0, Number(payload.duration_ms) || 0);
      continue;
    }
    if (payload.type !== 'token_count' || !payload.info) continue;

    const totalUsage = normalizeUsage(payload.info.total_token_usage);
    state.usage = totalUsage;
    state.lastUsage = normalizeUsage(payload.info.last_token_usage);
    state.contextWindow = Number(payload.info.model_context_window) || state.contextWindow;
    state.rateLimits = payload.rate_limits ?? state.rateLimits;
    state.tokenEvents.push({
      timestamp,
      model: currentModel ?? 'unknown',
      usage: totalUsage,
    });
  }

  const rawAggregates = aggregateTokenEvents(state.tokenEvents);
  const contextUsedTokens = state.lastUsage.totalTokens || state.lastUsage.inputTokens;
  const contextUsedPercent = state.contextWindow
    ? Math.min(100, (contextUsedTokens / state.contextWindow) * 100)
    : null;
  const estimatedCredits = [...rawAggregates.models.entries()].reduce((sum, [model, usage]) => {
    return sum + (estimateCredits(model, usage) ?? 0);
  }, 0);

  return {
    id: state.id,
    profileId: state.profileId,
    profileLabel: state.profileLabel,
    project: state.project,
    cwd: state.cwd,
    model: state.model,
    effort: state.effort,
    source: state.source,
    cliVersion: state.cliVersion,
    startedAt: new Date(state.startedAt).toISOString(),
    lastActivity: new Date(state.lastActivity).toISOString(),
    turns: state.turns.size,
    completedTurns: state.completedTurns,
    durationMs: state.durationMs,
    active: state.lastStartedAt > state.lastCompletedAt && Date.now() - state.lastActivity < 15 * 60 * 1000,
    usage: state.usage,
    lastUsage: state.lastUsage,
    contextWindow: state.contextWindow,
    contextUsedTokens,
    contextUsedPercent,
    estimatedCredits,
    rateLimits: state.rateLimits,
    parseErrors: state.parseErrors,
    parentThreadId: state.parentThreadId,
    forkedFromId: state.forkedFromId,
    parentRolloutId: null,
    threadId: state.id,
    sharedPrefixEvents: 0,
    sharedCheckpointEvents: 0,
    rawUsage: rawAggregates.usage,
    forkOverlapUsage: emptyUsage(),
    daily: [...rawAggregates.daily.values()],
    models: [...rawAggregates.models.entries()].map(([model, usage]) => ({
      model,
      usage,
      estimatedCredits: estimateCredits(model, usage),
    })),
    tokenEvents: state.tokenEvents,
    sourceMtimeMs: file.metadata.mtimeMs,
  };
}

function compareSessionCopies(left, right) {
  const leftScore = [
    left.tokenEvents.length,
    left.completedTurns,
    left.turns,
    -left.parseErrors,
    left.sourceMtimeMs,
  ];
  const rightScore = [
    right.tokenEvents.length,
    right.completedTurns,
    right.turns,
    -right.parseErrors,
    right.sourceMtimeMs,
  ];
  for (let index = 0; index < leftScore.length; index += 1) {
    if (leftScore[index] !== rightScore[index]) return leftScore[index] - rightScore[index];
  }
  return 0;
}

function deduplicateRollouts(sessions) {
  const uniqueSessions = new Map();
  let duplicateRolloutFiles = 0;
  for (const session of sessions) {
    const key = sessionKey(session.profileId, session.id);
    const existing = uniqueSessions.get(key);
    if (!existing) {
      uniqueSessions.set(key, session);
      continue;
    }
    duplicateRolloutFiles += 1;
    if (compareSessionCopies(session, existing) > 0) uniqueSessions.set(key, session);
  }
  return {
    sessions: [...uniqueSessions.values()],
    duplicateRolloutFiles,
  };
}

function applyForkDeduplication(sessions) {
  const sessionMap = new Map(
    sessions.map((session) => [sessionKey(session.profileId, session.id), session]),
  );

  for (const session of sessions) {
    const candidateIds = [...new Set([
      session.forkedFromId,
      session.parentThreadId,
    ].filter(Boolean))];
    let parentSession = null;
    let checkpointMatch = { boundary: 0, matchedEvents: 0 };

    for (const candidateId of candidateIds) {
      const candidate = sessionMap.get(sessionKey(session.profileId, candidateId));
      if (!candidate || candidate === session) continue;
      const candidateMatch = sharedCheckpointBoundary(session.tokenEvents, candidate.tokenEvents);
      if (
        !parentSession
        || candidateMatch.boundary > checkpointMatch.boundary
        || (
          candidateMatch.boundary === checkpointMatch.boundary
          && candidateMatch.matchedEvents > checkpointMatch.matchedEvents
        )
      ) {
        parentSession = candidate;
        checkpointMatch = candidateMatch;
      }
    }

    const baseline = checkpointMatch.boundary > 0
      ? session.tokenEvents[checkpointMatch.boundary - 1].usage
      : emptyUsage();
    const corrected = aggregateTokenEvents(session.tokenEvents, {
      startIndex: checkpointMatch.boundary,
      baseline,
    });

    session.parentRolloutId = parentSession?.id ?? candidateIds[0] ?? null;
    session.sharedPrefixEvents = checkpointMatch.boundary;
    session.sharedCheckpointEvents = checkpointMatch.matchedEvents;
    session.usage = corrected.usage;
    session.forkOverlapUsage = usageDifference(session.rawUsage, corrected.usage);
    session.daily = [...corrected.daily.values()];
    session.models = [...corrected.models.entries()].map(([model, usage]) => ({
      model,
      usage,
      estimatedCredits: estimateCredits(model, usage),
    }));
    session.estimatedCredits = session.models.reduce((sum, row) => {
      return sum + (row.estimatedCredits ?? 0);
    }, 0);
  }

  for (const session of sessions) {
    const visited = new Set([sessionKey(session.profileId, session.id)]);
    let current = session;
    let threadId = session.id;
    while (current.parentRolloutId) {
      threadId = current.parentRolloutId;
      const parentKey = sessionKey(current.profileId, current.parentRolloutId);
      if (visited.has(parentKey)) break;
      visited.add(parentKey);
      const parent = sessionMap.get(parentKey);
      if (!parent) break;
      current = parent;
      threadId = current.id;
    }
    session.threadId = threadId;
    delete session.tokenEvents;
    delete session.sourceMtimeMs;
  }

  return {
    forksDetected: sessions.filter((session) => session.forkedFromId || session.parentThreadId).length,
    forksDeduplicated: sessions.filter((session) => session.sharedPrefixEvents > 0).length,
    unresolvedForkParents: sessions.filter((session) => {
      if (!session.forkedFromId && !session.parentThreadId) return false;
      return !sessionMap.has(sessionKey(session.profileId, session.parentRolloutId));
    }).length,
  };
}

export async function scanSessions(profiles, { days = 30, maxFiles = 1000 } = {}) {
  const discovered = [];
  for (const profile of profiles) {
    const files = await discoverSessionFiles(profile.codexHome, days);
    for (const file of files.slice(0, maxFiles)) discovered.push({ ...file, profile });
  }

  const scannedSessions = [];
  for (const file of discovered.sort((a, b) => b.metadata.mtimeMs - a.metadata.mtimeMs)) {
    try {
      scannedSessions.push(await scanFile(file, file.profile));
    } catch {
      // A single damaged or concurrently-written session must not break the dashboard.
    }
  }
  const deduplicated = deduplicateRollouts(scannedSessions);
  const sessions = deduplicated.sessions;
  const forkDiagnostics = applyForkDeduplication(sessions);
  sessions.sort((left, right) => Date.parse(right.lastActivity) - Date.parse(left.lastActivity));

  const total = emptyUsage();
  const rawTotal = emptyUsage();
  const forkOverlapTotal = emptyUsage();
  const dailyMap = new Map();
  const modelMap = new Map();
  for (const session of sessions) {
    addUsage(total, session.usage);
    addUsage(rawTotal, session.rawUsage);
    addUsage(forkOverlapTotal, session.forkOverlapUsage);
    for (const row of session.daily) {
      const key = `${row.date}|${row.model}|${session.profileId}`;
      const aggregate = dailyMap.get(key) ?? {
        date: row.date,
        model: row.model,
        profileId: session.profileId,
        profileLabel: session.profileLabel,
        usage: emptyUsage(),
      };
      addUsage(aggregate.usage, row.usage);
      dailyMap.set(key, aggregate);
    }
    for (const row of session.models) {
      const aggregate = modelMap.get(row.model) ?? { model: row.model, usage: emptyUsage() };
      addUsage(aggregate.usage, row.usage);
      modelMap.set(row.model, aggregate);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const todayTokens = daily.filter((row) => row.date === today)
    .reduce((sum, row) => sum + row.usage.totalTokens, 0);
  const last7dTokens = daily.filter((row) => Date.parse(`${row.date}T00:00:00Z`) >= sevenDaysAgo)
    .reduce((sum, row) => sum + row.usage.totalTokens, 0);
  const activeSession = sessions.find((session) => session.active) ?? sessions[0] ?? null;
  const models = [...modelMap.values()].map((row) => ({
    ...row,
    estimatedCredits: estimateCredits(row.model, row.usage),
  })).sort((left, right) => right.usage.totalTokens - left.usage.totalTokens);
  const estimatedCredits = models.reduce((sum, row) => sum + (row.estimatedCredits ?? 0), 0);
  const threads = new Set(
    sessions.map((session) => sessionKey(session.profileId, session.threadId)),
  ).size;

  return {
    generatedAt: new Date().toISOString(),
    filesScanned: discovered.length,
    sessions,
    activeSession,
    daily,
    models,
    usage: {
      ...total,
      todayTokens,
      last7dTokens,
      rawTokens: rawTotal.totalTokens,
      forkOverlapTokens: forkOverlapTotal.totalTokens,
      rawUsage: rawTotal,
      forkOverlapUsage: forkOverlapTotal,
      rollouts: sessions.length,
      threads,
      duplicateRolloutFiles: deduplicated.duplicateRolloutFiles,
      ...forkDiagnostics,
      cacheRatio: total.inputTokens > 0 ? (total.cachedTokens / total.inputTokens) * 100 : 0,
      estimatedCredits,
      estimatedCost: null,
      pricing: CREDIT_PRICING,
    },
  };
}

export function tokenFieldNames() {
  return [...TOKEN_FIELDS];
}
