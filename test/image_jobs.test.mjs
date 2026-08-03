import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ImageJobError, ImageJobManager } from '../src/image_jobs.mjs';

const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

async function managerFor(testContext, options = {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'codex-pulse-images-'));
  testContext.after(() => rm(directory, { recursive: true, force: true }));
  const manager = new ImageJobManager({ dataDirectory: directory, ...options });
  await manager.initialize();
  return manager;
}

async function waitForTerminal(manager, jobId) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const job = manager.get(jobId);
    if (['completed', 'failed', 'canceled'].includes(job.state)) return job;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error('Задача не завершилась');
}

test('запрещает удалённый image relay', () => {
  assert.throws(
    () => new ImageJobManager({ baseUrl: 'https://example.com', dataDirectory: '/tmp/images' }),
    /локальным HTTP-адресом/,
  );
});

test('генерирует варианты последовательно и не раскрывает промпт', async (testContext) => {
  const calls = [];
  let lastSuccess = null;
  const manager = await managerFor(testContext, {
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), body: JSON.parse(options.body) });
      return jsonResponse({ data: [{ b64_json: TINY_PNG }] });
    },
    setLastSuccess: (value) => { lastSuccess = value; },
  });
  const created = manager.create({
    mode: 'single',
    prompt: 'Секретный тестовый промпт',
    count: 2,
    size: '1024x1024',
    quality: 'low',
    format: 'png',
  });
  const completed = await waitForTerminal(manager, created.id);

  assert.equal(completed.state, 'completed');
  assert.equal(completed.results.length, 2);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((call) => call.url.endsWith('/v1/images/generations')));
  assert.ok(calls.every((call) => call.body.model === 'gpt-image-2' && call.body.n === 1));
  assert.equal(JSON.stringify(completed).includes('Секретный тестовый промпт'), false);
  assert.equal(JSON.stringify(completed).includes(TINY_PNG), false);
  assert.ok(lastSuccess);
  const file = await manager.file(completed.id, completed.results[0].id);
  assert.equal(file.mimeType, 'image/png');
  assert.ok(file.buffer.length > 0);
});

test('ограничивает пакет и очередь', async (testContext) => {
  const manager = await managerFor(testContext, {
    fetchImpl: async () => new Promise(() => {}),
  });
  assert.throws(
    () => manager.create({ mode: 'batch', prompts: Array.from({ length: 7 }, (_, index) => `Prompt ${index}`) }),
    (error) => error instanceof ImageJobError && error.statusCode === 400,
  );
  manager.create({ prompt: 'Первый' });
  manager.create({ prompt: 'Второй' });
  manager.create({ prompt: 'Третий' });
  assert.throws(
    () => manager.create({ prompt: 'Четвёртый' }),
    (error) => error instanceof ImageJobError && error.statusCode === 429,
  );
});

test('выполняет пакетные промпты отдельными запросами', async (testContext) => {
  const prompts = [];
  const manager = await managerFor(testContext, {
    fetchImpl: async (_url, options) => {
      prompts.push(JSON.parse(options.body).prompt);
      return jsonResponse({ data: [{ b64_json: TINY_PNG }] });
    },
  });
  const created = manager.create({ mode: 'batch', prompts: ['Первый баннер', 'Второй баннер'], quality: 'low' });
  const completed = await waitForTerminal(manager, created.id);

  assert.equal(completed.state, 'completed');
  assert.equal(completed.results.length, 2);
  assert.deepEqual(prompts, ['Первый баннер', 'Второй баннер']);
  assert.equal(JSON.stringify(completed).includes('Первый баннер'), false);
});

test('проверяет Sol по каталогу и Image 2 по relay', async (testContext) => {
  const manager = await managerFor(testContext, {
    fetchImpl: async (url) => String(url).includes('/healthz')
      ? jsonResponse({ status: 'ok' })
      : jsonResponse({ models: [{ slug: 'gpt-5.6-sol', context_window: 1_050_000 }] }),
  });
  const sol = await manager.checkModel('gpt-5.6-sol');
  const image = await manager.checkModel('gpt-image-2');

  assert.equal(sol.status, 'available');
  assert.equal(sol.catalogPresent, true);
  assert.equal(sol.contextWindow, 1_050_000);
  assert.equal(image.status, 'ready');
  assert.equal(image.relayReachable, true);
  assert.equal(image.catalogPresent, null);
});

test('возвращает безопасную ошибку вместо сырого upstream body', async (testContext) => {
  const manager = await managerFor(testContext, {
    fetchImpl: async () => jsonResponse({ error: { message: 'sensitive upstream details' } }, 502),
  });
  const created = manager.create({ prompt: 'Безопасный тест' });
  const failed = await waitForTerminal(manager, created.id);

  assert.equal(failed.state, 'failed');
  assert.equal(failed.error, 'Провайдер изображений временно недоступен.');
  assert.equal(JSON.stringify(failed).includes('sensitive upstream details'), false);
});

test('восстанавливает приватную галерею после рестарта', async (testContext) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'codex-pulse-gallery-'));
  testContext.after(() => rm(directory, { recursive: true, force: true }));
  const generate = async () => jsonResponse({ data: [{ b64_json: TINY_PNG }] });
  const firstManager = new ImageJobManager({ dataDirectory: directory, fetchImpl: generate });
  await firstManager.initialize();
  const completed = await waitForTerminal(firstManager, firstManager.create({ prompt: 'Галерея' }).id);
  assert.equal(firstManager.gallery().totalImages, 1);

  const restoredManager = new ImageJobManager({ dataDirectory: directory, fetchImpl: generate });
  await restoredManager.initialize();
  const gallery = restoredManager.gallery();
  assert.equal(gallery.totalImages, 1);
  assert.equal(gallery.jobs[0].id, completed.id);
  assert.equal(JSON.stringify(gallery).includes('Галерея'), false);
  const file = await restoredManager.file(completed.id, completed.results[0].id);
  assert.equal(file.mimeType, 'image/png');
  await restoredManager.delete(completed.id);
  assert.equal(restoredManager.gallery().totalImages, 0);
});

test('продолжает очередь после внутренней ошибки worker', async (testContext) => {
  const manager = await managerFor(testContext, {
    fetchImpl: async () => jsonResponse({ data: [{ b64_json: TINY_PNG }] }),
  });
  const originalRun = manager.run.bind(manager);
  let failFirst = true;
  manager.run = async (job) => {
    if (failFirst) {
      failFirst = false;
      job.state = 'failed';
      job.completedAt = new Date().toISOString();
      throw new Error('cleanup failed');
    }
    return originalRun(job);
  };
  manager.create({ prompt: 'Первая' });
  const second = manager.create({ prompt: 'Вторая' });
  const completed = await waitForTerminal(manager, second.id);
  assert.equal(completed.state, 'completed');
  assert.equal(manager.runningJobId, null);
});

test('timeout освобождает единственный worker', async (testContext) => {
  let calls = 0;
  const manager = await managerFor(testContext, {
    generationTimeoutMs: 20,
    fetchImpl: async (_url, options) => {
      calls += 1;
      return new Promise((_resolve, reject) => {
        options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
      });
    },
  });
  const first = manager.create({ prompt: 'Таймаут 1' });
  const second = manager.create({ prompt: 'Таймаут 2' });
  assert.equal((await waitForTerminal(manager, first.id)).state, 'failed');
  assert.equal((await waitForTerminal(manager, second.id)).state, 'failed');
  assert.equal(calls, 2);
});

test('graceful close отменяет активную генерацию', async (testContext) => {
  const manager = await managerFor(testContext, {
    fetchImpl: async (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
    }),
  });
  const created = manager.create({ prompt: 'Остановить' });
  for (let attempt = 0; attempt < 100 && manager.get(created.id).state !== 'running'; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  await manager.close();
  assert.equal(manager.get(created.id).state, 'canceled');
  assert.throws(() => manager.create({ prompt: 'Поздно' }), /завершает работу/);
});

test('останавливает чтение chunked ответа на лимите', async (testContext) => {
  let canceled = false;
  const manager = await managerFor(testContext, { fetchImpl: async () => jsonResponse({}) });
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(8));
      controller.enqueue(new Uint8Array(8));
    },
    cancel() { canceled = true; },
  });
  await assert.rejects(
    () => manager.readJson(new Response(body), 10),
    (error) => error instanceof ImageJobError && error.statusCode === 502,
  );
  assert.equal(canceled, true);
});

test('восстанавливает частичный batch после рестарта', async (testContext) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'codex-pulse-partial-'));
  testContext.after(() => rm(directory, { recursive: true, force: true }));
  let call = 0;
  const firstManager = new ImageJobManager({
    dataDirectory: directory,
    fetchImpl: async () => {
      call += 1;
      if (call === 1) return jsonResponse({ data: [{ b64_json: TINY_PNG }] });
      return new Promise(() => {});
    },
  });
  await firstManager.initialize();
  const created = firstManager.create({ mode: 'batch', prompts: ['Готовый', 'Зависший'] });
  for (let attempt = 0; attempt < 100 && firstManager.get(created.id).progress.completed < 1; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(firstManager.get(created.id).progress.completed, 1);

  const restoredManager = new ImageJobManager({ dataDirectory: directory, fetchImpl: async () => jsonResponse({}) });
  await restoredManager.initialize();
  const restored = restoredManager.gallery().jobs[0];
  assert.equal(restored.state, 'failed');
  assert.equal(restored.results.length, 1);
});

test('восстанавливает валидный файл при повреждённом manifest', async (testContext) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'codex-pulse-orphan-'));
  testContext.after(() => rm(directory, { recursive: true, force: true }));
  const jobId = randomUUID();
  const fileId = randomUUID();
  const jobDirectory = path.join(directory, jobId);
  await mkdir(jobDirectory, { recursive: true });
  await writeFile(path.join(jobDirectory, `${fileId}.png`), Buffer.from(TINY_PNG, 'base64'));
  await writeFile(path.join(jobDirectory, 'manifest.json'), '{broken');
  const manager = new ImageJobManager({ dataDirectory: directory, fetchImpl: async () => jsonResponse({}) });
  await manager.initialize();
  assert.equal(manager.gallery().totalImages, 1);
  assert.equal(manager.gallery().jobs[0].state, 'failed');
});
