import assert from 'node:assert/strict';
import test from 'node:test';
import { OpenCodexClient, OpenCodexClientError } from '../src/opencodex_client.mjs';

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function routedFetch(routes, calls = []) {
  return async (url, options) => {
    const key = `${options.method} ${url.pathname}${url.search}`;
    calls.push({
      key,
      headers: options.headers,
      body: options.body ? JSON.parse(options.body) : null,
    });
    const route = routes[key];
    return route instanceof Response ? route : jsonResponse(route ?? { error: 'missing route' }, route ? 200 : 404);
  };
}

test('запрещает удалённый OpenCodex endpoint', () => {
  assert.throws(
    () => new OpenCodexClient({ baseUrl: 'https://example.com', tokenProvider: () => 'secret' }),
    /локальному HTTP-адресу/,
  );
});

test('нормализует пул и не возвращает admin token', async () => {
  const calls = [];
  const client = new OpenCodexClient({
    tokenProvider: () => 'ocx_admin_test_secret',
    fetchImpl: routedFetch({
      'GET /api/codex-auth/accounts?refresh=1': {
        accounts: [{
          id: '__main__', email: 'full@example.com', plan: 'plus', isMain: true,
          paused: false, needsReauth: false, hasCredential: true,
          health: { status: 'healthy' },
          quota: { weeklyPercent: 42, weeklyResetAt: 1_800_000_000, updatedAt: 1_700_000_000_000 },
        }],
      },
      'GET /api/codex-auth/active': {
        activeCodexAccountId: '__main__', autoSwitchThreshold: 80,
        upstreamFailoverThreshold: 3, accountPoolStrategy: 'quota', accountPoolStickyLimit: 1,
      },
      'GET /api/config': { providers: { openai: { codexAccountMode: 'pool' } } },
      'GET /api/startup-health': { status: 'healthy', serviceRunning: true, rebootSafe: true },
    }, calls),
  });

  const snapshot = await client.status({ forceRefresh: true });
  assert.equal(snapshot.accounts[0].emailMasked, 'fu•••@example.com');
  assert.equal(snapshot.accounts[0].quota.weeklyPercent, 42);
  assert.equal(snapshot.accounts[0].active, true);
  assert.equal(snapshot.accountMode, 'pool');
  assert.equal(JSON.stringify(snapshot).includes('ocx_admin_test_secret'), false);
  assert.ok(calls.every((call) => call.headers['X-OpenCodex-API-Key'] === 'ocx_admin_test_secret'));
});

test('проксирует безопасные настройки пула', async () => {
  const calls = [];
  const fetchImpl = routedFetch({
    'PUT /api/codex-auth/pool-strategy': { ok: true },
    'PUT /api/codex-auth/auto-switch': { ok: true },
    'GET /api/codex-auth/accounts': { accounts: [] },
    'GET /api/codex-auth/active': {
      activeCodexAccountId: null, autoSwitchThreshold: 75,
      upstreamFailoverThreshold: 3, accountPoolStrategy: 'fill-first', accountPoolStickyLimit: 4,
    },
    'GET /api/config': { providers: { openai: { codexAccountMode: 'pool' } } },
    'GET /api/startup-health': { status: 'healthy' },
  }, calls);
  const client = new OpenCodexClient({ tokenProvider: () => 'secret', fetchImpl });
  const snapshot = await client.updateSettings({
    strategy: 'fill-first', stickyLimit: 4, autoSwitchThreshold: 75,
  });

  assert.equal(snapshot.strategy, 'fill-first');
  assert.deepEqual(calls[0].body, { strategy: 'fill-first', stickyLimit: 4 });
  assert.deepEqual(calls[1].body, { threshold: 75 });
  await assert.rejects(
    () => client.updateSettings({ strategy: 'random' }),
    (error) => error instanceof OpenCodexClientError && error.statusCode === 400,
  );
});

test('возвращает только HTTPS-ссылку авторизации', async () => {
  const secureClient = new OpenCodexClient({
    tokenProvider: () => 'secret',
    fetchImpl: routedFetch({
      'POST /api/codex-auth/login': {
        ok: true,
        flowId: 'flow-secure',
        url: 'https://login.invalid/oauth/device?code=test',
      },
    }),
  });
  const insecureClient = new OpenCodexClient({
    tokenProvider: () => 'secret',
    fetchImpl: routedFetch({
      'POST /api/codex-auth/login': {
        ok: true,
        flowId: 'flow-insecure',
        url: 'http://login.invalid/oauth/device?code=test',
      },
    }),
  });

  assert.equal((await secureClient.startLogin()).url, 'https://login.invalid/oauth/device?code=test');
  assert.equal((await insecureClient.startLogin()).url, null);
});

test('останавливается без локального admin token', async () => {
  const client = new OpenCodexClient({ tokenProvider: () => '', fetchImpl: async () => jsonResponse({}) });
  await assert.rejects(
    () => client.request('/api/config'),
    (error) => error instanceof OpenCodexClientError && error.statusCode === 503,
  );
});
