import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const IMAGE_MODEL = 'gpt-image-2';
const CHECKABLE_MODELS = new Set(['gpt-5.6-sol', IMAGE_MODEL]);
const IMAGE_SIZES = new Set(['auto', '1024x1024', '1536x864', '1536x1024', '1024x1536']);
const IMAGE_QUALITIES = new Set(['low', 'medium', 'high']);
const IMAGE_FORMATS = new Set(['webp', 'png', 'jpeg']);
const TERMINAL_STATES = new Set(['completed', 'failed', 'canceled']);
const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const MAX_PROMPT_LENGTH = 4_000;
const MAX_BATCH_ITEMS = 6;
const MAX_SINGLE_VARIANTS = 4;
const MAX_ACTIVE_JOBS = 3;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_RESPONSE_BYTES = 100 * 1024 * 1024;
const MAX_GALLERY_IMAGES = 100;
const MAX_GALLERY_BYTES = 2 * 1024 * 1024 * 1024;
const ORPHAN_TTL_MS = 24 * 60 * 60 * 1000;
const MANIFEST_NAME = 'manifest.json';

export class ImageJobError extends Error {
  constructor(message, { statusCode = 400, code = 'image_job_error' } = {}) {
    super(message);
    this.name = 'ImageJobError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function validateBaseUrl(value) {
  const url = new URL(value);
  const loopback = url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '[::1]';
  if (url.protocol !== 'http:' || !loopback || url.username || url.password || url.search || url.hash) {
    throw new Error('Image relay должен быть локальным HTTP-адресом');
  }
  url.pathname = url.pathname.replace(/\/+$/, '');
  return url;
}

function safeTimestamp(value) {
  const timestamp = Date.parse(String(value ?? ''));
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

function normalizePrompt(value) {
  const prompt = String(value ?? '').trim();
  if (!prompt || prompt.length > MAX_PROMPT_LENGTH) {
    throw new ImageJobError(`Промпт должен содержать от 1 до ${MAX_PROMPT_LENGTH} символов`);
  }
  return prompt;
}

function integerInRange(value, minimum, maximum, fallback) {
  const number = Number(value ?? fallback);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new ImageJobError(`Количество должно быть от ${minimum} до ${maximum}`);
  }
  return number;
}

function normalizeSettings(input = {}) {
  const mode = input.mode === 'batch' ? 'batch' : 'single';
  let prompts;
  if (mode === 'batch') {
    const candidates = Array.isArray(input.prompts)
      ? input.prompts
      : String(input.prompt ?? '').split(/\r?\n/);
    prompts = candidates.map((prompt) => String(prompt).trim()).filter(Boolean).map(normalizePrompt);
    if (!prompts.length || prompts.length > MAX_BATCH_ITEMS) {
      throw new ImageJobError(`Пакет должен содержать от 1 до ${MAX_BATCH_ITEMS} непустых строк`);
    }
  } else {
    const prompt = normalizePrompt(input.prompt);
    const count = integerInRange(input.count, 1, MAX_SINGLE_VARIANTS, 1);
    prompts = Array.from({ length: count }, () => prompt);
  }
  const size = IMAGE_SIZES.has(input.size) ? input.size : '1024x1024';
  const quality = IMAGE_QUALITIES.has(input.quality) ? input.quality : 'medium';
  const format = IMAGE_FORMATS.has(input.format) ? input.format : 'webp';
  const [width, height] = size === 'auto' ? [1024, 1024] : size.split('x').map(Number);
  return { mode, prompts, size, quality, format, width, height };
}

function detectImage(buffer) {
  if (buffer.length > MAX_IMAGE_BYTES) {
    throw new ImageJobError('Полученное изображение превышает безопасный размер', { statusCode: 502 });
  }
  if (buffer.length >= 24 && buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) {
    return { mimeType: 'image/png', extension: 'png', width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (buffer.length >= 12 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg', width: null, height: null };
  }
  if (buffer.length >= 16 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return { mimeType: 'image/webp', extension: 'webp', width: null, height: null };
  }
  throw new ImageJobError('Провайдер вернул неподдерживаемый формат изображения', { statusCode: 502 });
}

function decodeImage(value) {
  const encoded = typeof value === 'string' ? value : '';
  if (!encoded || encoded.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 8 || encoded.length % 4 !== 0
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    throw new ImageJobError('Провайдер вернул повреждённое изображение', { statusCode: 502 });
  }
  const buffer = Buffer.from(encoded, 'base64');
  const normalizedInput = encoded.replace(/=+$/, '');
  if (buffer.toString('base64').replace(/=+$/, '') !== normalizedInput) {
    throw new ImageJobError('Провайдер вернул повреждённое изображение', { statusCode: 502 });
  }
  return { buffer, ...detectImage(buffer) };
}

function upstreamError(status) {
  if (status === 400) return 'Провайдер отклонил запрос. Проверьте промпт и параметры.';
  if (status === 401 || status === 403) return 'Маршрут изображений требует повторной авторизации.';
  if (status === 429) return 'Лимит генерации временно исчерпан. Попробуйте позже.';
  if (status === 499) return 'Генерация отменена.';
  if (status >= 500) return 'Провайдер изображений временно недоступен.';
  return 'Не удалось выполнить генерацию.';
}

function publicJob(job) {
  return {
    id: job.id,
    state: job.state,
    createdAt: job.createdAt,
    startedAt: job.startedAt,
    completedAt: job.completedAt,
    cancelRequested: job.cancelRequested,
    progress: { completed: job.completed, total: job.total },
    settings: {
      mode: job.mode,
      model: IMAGE_MODEL,
      size: job.size,
      quality: job.quality,
      format: job.format,
    },
    results: job.results.map((result) => ({
      id: result.id,
      url: `/api/images/jobs/${job.id}/files/${result.id}`,
      mimeType: result.mimeType,
      bytes: result.bytes,
      width: result.width,
      height: result.height,
      index: result.index,
    })),
    error: job.error,
  };
}

export class ImageJobManager {
  constructor({
    baseUrl = 'http://127.0.0.1:10100',
    dataDirectory,
    fetchImpl = fetch,
    getLastSuccess = () => null,
    setLastSuccess = () => {},
    now = () => Date.now(),
    generationTimeoutMs = 310_000,
  } = {}) {
    if (!dataDirectory) throw new Error('Нужен каталог для изображений');
    this.baseUrl = validateBaseUrl(baseUrl);
    this.dataDirectory = resolve(dataDirectory);
    this.fetchImpl = fetchImpl;
    this.getLastSuccess = getLastSuccess;
    this.setLastSuccess = setLastSuccess;
    this.now = now;
    this.generationTimeoutMs = Math.max(100, Number(generationTimeoutMs) || 310_000);
    this.jobs = new Map();
    this.queue = [];
    this.runningJobId = null;
    this.runningPromise = null;
    this.closed = false;
    this.cleanupTimer = null;
    this.lastSuccessfulGenerationAt = safeTimestamp(this.getLastSuccess());
  }

  async initialize() {
    await mkdir(this.dataDirectory, { recursive: true, mode: 0o700 });
    await this.loadGallery();
    await this.maintenance();
    this.cleanupTimer = setInterval(() => this.maintenance().catch(() => {}), 60 * 60 * 1000);
    this.cleanupTimer.unref?.();
  }

  activeCount() {
    return [...this.jobs.values()].filter((job) => !TERMINAL_STATES.has(job.state)).length;
  }

  create(input) {
    if (this.closed) throw new ImageJobError('Image Studio завершает работу', { statusCode: 503 });
    if (this.activeCount() >= MAX_ACTIVE_JOBS) {
      throw new ImageJobError('Очередь генерации заполнена. Дождитесь текущих задач.', { statusCode: 429, code: 'image_queue_full' });
    }
    const normalized = normalizeSettings(input);
    const id = randomUUID();
    const job = {
      id,
      state: 'queued',
      createdAt: new Date(this.now()).toISOString(),
      startedAt: null,
      completedAt: null,
      cancelRequested: false,
      completed: 0,
      total: normalized.prompts.length,
      results: [],
      error: null,
      controller: null,
      ...normalized,
    };
    this.jobs.set(id, job);
    this.queue.push(id);
    queueMicrotask(() => this.pump().catch(() => {}));
    return publicJob(job);
  }

  get(id) {
    if (!ID_PATTERN.test(String(id))) throw new ImageJobError('Задача генерации не найдена', { statusCode: 404 });
    const job = this.jobs.get(id);
    if (!job) throw new ImageJobError('Задача генерации не найдена', { statusCode: 404 });
    return publicJob(job);
  }

  cancel(id) {
    if (!ID_PATTERN.test(String(id))) throw new ImageJobError('Задача генерации не найдена', { statusCode: 404 });
    const job = this.jobs.get(id);
    if (!job) throw new ImageJobError('Задача генерации не найдена', { statusCode: 404 });
    if (TERMINAL_STATES.has(job.state)) return publicJob(job);
    job.cancelRequested = true;
    if (job.state === 'queued') {
      this.queue = this.queue.filter((jobId) => jobId !== job.id);
      job.state = 'canceled';
      job.completedAt = new Date(this.now()).toISOString();
    } else {
      job.controller?.abort();
    }
    return publicJob(job);
  }

  async file(jobId, fileId) {
    if (!ID_PATTERN.test(String(jobId)) || !ID_PATTERN.test(String(fileId))) {
      throw new ImageJobError('Файл изображения не найден', { statusCode: 404 });
    }
    const job = this.jobs.get(jobId);
    const result = job?.results.find((item) => item.id === fileId);
    if (!result) throw new ImageJobError('Файл изображения не найден', { statusCode: 404 });
    return {
      buffer: await readFile(result.path),
      mimeType: result.mimeType,
      filename: `codex-pulse-${result.index}.${result.extension}`,
    };
  }

  gallery() {
    const jobs = [...this.jobs.values()]
      .filter((job) => job.results.length > 0 && TERMINAL_STATES.has(job.state))
      .sort((left, right) => Date.parse(right.completedAt) - Date.parse(left.completedAt));
    return {
      jobs: jobs.map(publicJob),
      totalImages: jobs.reduce((sum, job) => sum + job.results.length, 0),
      totalBytes: jobs.reduce((sum, job) => sum + job.results.reduce((jobSum, result) => jobSum + result.bytes, 0), 0),
      limits: { images: MAX_GALLERY_IMAGES, bytes: MAX_GALLERY_BYTES },
    };
  }

  async delete(id) {
    if (!ID_PATTERN.test(String(id))) throw new ImageJobError('Задача генерации не найдена', { statusCode: 404 });
    const job = this.jobs.get(id);
    if (!job) throw new ImageJobError('Задача генерации не найдена', { statusCode: 404 });
    if (!TERMINAL_STATES.has(job.state)) {
      throw new ImageJobError('Сначала отмените активную генерацию', { statusCode: 409 });
    }
    this.jobs.delete(id);
    await rm(join(this.dataDirectory, id), { recursive: true, force: true });
    return { ok: true };
  }

  async checkModel(model) {
    if (!CHECKABLE_MODELS.has(model)) throw new ImageJobError('Эта модель не поддерживается проверкой');
    const startedAt = this.now();
    try {
      if (model === IMAGE_MODEL) {
        const response = await this.fetchImpl(new URL('/healthz', this.baseUrl), {
          headers: { Accept: 'application/json' },
          redirect: 'error',
          signal: AbortSignal.timeout(5_000),
        });
        return {
          model,
          status: response.ok ? (this.lastSuccessfulGenerationAt ? 'available' : 'ready') : 'unreachable',
          relayReachable: response.ok,
          catalogPresent: null,
          contextWindow: null,
          latencyMs: this.now() - startedAt,
          lastSuccessfulGenerationAt: this.lastSuccessfulGenerationAt,
        };
      }
      const response = await this.fetchImpl(new URL('/v1/models?client_version=1.0.0', this.baseUrl), {
        headers: { Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error('catalog unavailable');
      const payload = await this.readJson(response, 4 * 1024 * 1024);
      const models = Array.isArray(payload.models) ? payload.models : Array.isArray(payload.data) ? payload.data : [];
      const entry = models.find((item) => item?.slug === model || item?.id === model);
      const contextWindow = Number(entry?.context_window ?? entry?.contextWindow);
      return {
        model,
        status: entry ? 'available' : 'missing',
        relayReachable: true,
        catalogPresent: Boolean(entry),
        contextWindow: Number.isFinite(contextWindow) ? contextWindow : null,
        latencyMs: this.now() - startedAt,
        lastSuccessfulGenerationAt: null,
      };
    } catch {
      return {
        model,
        status: 'unreachable',
        relayReachable: false,
        catalogPresent: null,
        contextWindow: null,
        latencyMs: this.now() - startedAt,
        lastSuccessfulGenerationAt: model === IMAGE_MODEL ? this.lastSuccessfulGenerationAt : null,
      };
    }
  }

  async readJson(response, maximumBytes) {
    const declaredLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(declaredLength) && declaredLength > maximumBytes) {
      throw new ImageJobError('Ответ провайдера слишком большой', { statusCode: 502 });
    }
    const chunks = [];
    let totalBytes = 0;
    if (response.body) {
      const reader = response.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > maximumBytes) {
          await reader.cancel().catch(() => {});
          throw new ImageJobError('Ответ провайдера слишком большой', { statusCode: 502 });
        }
        chunks.push(Buffer.from(value));
      }
    }
    try {
      return JSON.parse(Buffer.concat(chunks, totalBytes).toString('utf8'));
    } catch {
      throw new ImageJobError('Провайдер вернул некорректный ответ', { statusCode: 502 });
    }
  }

  async generate(prompt, job, signal) {
    const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(this.generationTimeoutMs)]);
    const response = await this.fetchImpl(new URL('/v1/images/generations', this.baseUrl), {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        prompt,
        n: 1,
        size: job.size,
        quality: job.quality,
        output_format: job.format,
        ...(job.format === 'webp' || job.format === 'jpeg' ? { output_compression: 86 } : {}),
      }),
      redirect: 'error',
      signal: requestSignal,
    });
    if (!response.ok) throw new ImageJobError(upstreamError(response.status), { statusCode: response.status });
    const payload = await this.readJson(response, MAX_RESPONSE_BYTES);
    const encoded = Array.isArray(payload.data) ? payload.data[0]?.b64_json : null;
    return decodeImage(encoded);
  }

  async pump() {
    if (this.closed || this.runningJobId || !this.queue.length) return;
    const id = this.queue.shift();
    const job = this.jobs.get(id);
    if (!job || job.state !== 'queued') return queueMicrotask(() => this.pump().catch(() => {}));
    this.runningJobId = id;
    this.runningPromise = this.run(job);
    try {
      await this.runningPromise;
    } finally {
      this.runningPromise = null;
      this.runningJobId = null;
      if (!this.closed) queueMicrotask(() => this.pump().catch(() => {}));
    }
  }

  async close() {
    if (this.closed) return;
    this.closed = true;
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
    this.cleanupTimer = null;
    const completedAt = new Date(this.now()).toISOString();
    for (const jobId of this.queue) {
      const job = this.jobs.get(jobId);
      if (!job || job.state !== 'queued') continue;
      job.state = 'canceled';
      job.completedAt = completedAt;
      job.prompts = [];
    }
    this.queue = [];
    const runningJob = this.runningJobId ? this.jobs.get(this.runningJobId) : null;
    if (!runningJob || TERMINAL_STATES.has(runningJob.state)) return;
    runningJob.cancelRequested = true;
    runningJob.controller?.abort();
    if (this.runningPromise) {
      await Promise.race([
        this.runningPromise.catch(() => {}),
        new Promise((resolvePromise) => setTimeout(resolvePromise, 4_000)),
      ]);
    }
    if (!TERMINAL_STATES.has(runningJob.state)) {
      runningJob.state = 'failed';
      runningJob.error = 'Генерация прервана остановкой сервиса; готовые файлы сохранены.';
      runningJob.completedAt = new Date(this.now()).toISOString();
      runningJob.prompts = [];
      await this.persistJob(runningJob).catch(() => {});
    }
  }

  async run(job) {
    job.state = 'running';
    job.startedAt = new Date(this.now()).toISOString();
    const jobDirectory = join(this.dataDirectory, job.id);
    let finalState = 'completed';
    let finalError = null;
    try {
      await mkdir(jobDirectory, { recursive: true, mode: 0o700 });
      for (let index = 0; index < job.prompts.length; index += 1) {
        if (job.cancelRequested) break;
        job.controller = new AbortController();
        const image = await this.generate(job.prompts[index], job, job.controller.signal);
        if (job.cancelRequested) break;
        const fileId = randomUUID();
        const path = join(jobDirectory, `${fileId}.${image.extension}`);
        await writeFile(path, image.buffer, { mode: 0o600, flag: 'wx' });
        job.results.push({
          id: fileId,
          path,
          extension: image.extension,
          mimeType: image.mimeType,
          bytes: image.buffer.length,
          width: image.width || job.width,
          height: image.height || job.height,
          index: index + 1,
        });
        job.completed += 1;
        await this.persistJob(job);
      }
      if (job.cancelRequested) {
        finalState = 'canceled';
      } else {
        this.lastSuccessfulGenerationAt = new Date(this.now()).toISOString();
        try { this.setLastSuccess(this.lastSuccessfulGenerationAt); } catch {}
      }
    } catch (error) {
      if (job.cancelRequested || error?.name === 'AbortError') {
        finalState = 'canceled';
      } else {
        finalState = 'failed';
        finalError = error instanceof ImageJobError ? error.message : 'Генерация завершилась с ошибкой.';
      }
    } finally {
      job.controller = null;
      job.prompts = [];
      job.completedAt = new Date(this.now()).toISOString();
      job.state = finalState;
      job.error = finalError;
      await this.persistJob(job).catch(() => {});
      await this.maintenance().catch(() => {});
    }
  }

  async persistJob(job) {
    if (!job.results.length) return;
    const manifest = {
      version: 1,
      id: job.id,
      state: job.state,
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
      completed: job.completed,
      total: job.total,
      mode: job.mode,
      size: job.size,
      quality: job.quality,
      format: job.format,
      width: job.width,
      height: job.height,
      results: job.results.map((result) => ({
        id: result.id,
        extension: result.extension,
        mimeType: result.mimeType,
        bytes: result.bytes,
        width: result.width,
        height: result.height,
        index: result.index,
      })),
    };
    const directory = join(this.dataDirectory, job.id);
    const temporaryPath = join(directory, `.${MANIFEST_NAME}.${randomUUID()}.tmp`);
    const manifestPath = join(directory, MANIFEST_NAME);
    const handle = await open(temporaryPath, 'w', 0o600);
    try {
      await handle.writeFile(JSON.stringify(manifest));
      await handle.sync();
    } finally {
      await handle.close();
    }
    try {
      await rename(temporaryPath, manifestPath);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }
  }

  async loadGallery() {
    const cutoff = this.now() - ORPHAN_TTL_MS;
    const entries = await readdir(this.dataDirectory, { withFileTypes: true });
    await Promise.all(entries.filter((entry) => entry.isDirectory() && ID_PATTERN.test(entry.name)).map(async (entry) => {
      const path = join(this.dataDirectory, entry.name);
      try {
        const manifest = JSON.parse(await readFile(join(path, MANIFEST_NAME), 'utf8'));
        if (manifest?.version !== 1 || manifest.id !== entry.name
          || !Array.isArray(manifest.results) || !manifest.results.length) throw new Error('invalid manifest');
        const results = [];
        for (const result of manifest.results) {
          if (!ID_PATTERN.test(String(result?.id)) || !['png', 'jpg', 'webp'].includes(result?.extension)
            || !['image/png', 'image/jpeg', 'image/webp'].includes(result?.mimeType)) continue;
          const filePath = join(path, `${result.id}.${result.extension}`);
          const fileMetadata = await stat(filePath);
          if (!fileMetadata.isFile() || fileMetadata.size <= 0 || fileMetadata.size > MAX_IMAGE_BYTES) continue;
          results.push({
            id: result.id,
            path: filePath,
            extension: result.extension,
            mimeType: result.mimeType,
            bytes: fileMetadata.size,
            width: Number(result.width) || Number(manifest.width) || 1024,
            height: Number(result.height) || Number(manifest.height) || 1024,
            index: Number(result.index) || 1,
          });
        }
        if (!results.length) throw new Error('empty manifest');
        const restoredState = TERMINAL_STATES.has(manifest.state) ? manifest.state : 'failed';
        this.jobs.set(entry.name, {
          id: entry.name,
          state: restoredState,
          createdAt: safeTimestamp(manifest.createdAt) || new Date(this.now()).toISOString(),
          startedAt: safeTimestamp(manifest.startedAt),
          completedAt: safeTimestamp(manifest.completedAt) || safeTimestamp(manifest.createdAt) || new Date(this.now()).toISOString(),
          cancelRequested: false,
          completed: results.length,
          total: Math.max(results.length, Number(manifest.total) || results.length),
          results,
          error: restoredState === manifest.state ? null : 'Генерация была прервана рестартом; готовые файлы сохранены.',
          controller: null,
          prompts: [],
          mode: manifest.mode === 'batch' ? 'batch' : 'single',
          size: IMAGE_SIZES.has(manifest.size) ? manifest.size : '1024x1024',
          quality: IMAGE_QUALITIES.has(manifest.quality) ? manifest.quality : 'medium',
          format: IMAGE_FORMATS.has(manifest.format) ? manifest.format : 'webp',
          width: Number(manifest.width) || 1024,
          height: Number(manifest.height) || 1024,
        });
      } catch {
        if (!await this.recoverDirectory(entry.name, path)) {
          const metadata = await stat(path);
          if (metadata.mtimeMs < cutoff) await rm(path, { recursive: true, force: true });
        }
      }
    }));
  }

  async recoverDirectory(jobId, directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const results = [];
    for (const entry of entries) {
      const match = /^([0-9a-f-]{36})\.(png|jpg|webp)$/.exec(entry.name);
      if (!entry.isFile() || !match || !ID_PATTERN.test(match[1])) continue;
      try {
        const path = join(directory, entry.name);
        const metadata = await stat(path);
        if (metadata.size <= 0 || metadata.size > MAX_IMAGE_BYTES) continue;
        const image = detectImage(await readFile(path));
        if (image.extension !== match[2]) continue;
        results.push({
          id: match[1],
          path,
          extension: image.extension,
          mimeType: image.mimeType,
          bytes: metadata.size,
          width: image.width || 1024,
          height: image.height || 1024,
          index: results.length + 1,
        });
      } catch {}
    }
    if (!results.length) return false;
    const metadata = await stat(directory);
    const completedAt = new Date(metadata.mtimeMs).toISOString();
    const job = {
      id: jobId,
      state: 'failed',
      createdAt: completedAt,
      startedAt: null,
      completedAt,
      cancelRequested: false,
      completed: results.length,
      total: results.length,
      results,
      error: 'Готовые файлы восстановлены после прерванной генерации.',
      controller: null,
      prompts: [],
      mode: results.length > 1 ? 'batch' : 'single',
      size: `${results[0].width}x${results[0].height}`,
      quality: 'medium',
      format: results[0].extension === 'jpg' ? 'jpeg' : results[0].extension,
      width: results[0].width,
      height: results[0].height,
    };
    this.jobs.set(jobId, job);
    await this.persistJob(job);
    return true;
  }

  async pruneOrphans() {
    const cutoff = this.now() - ORPHAN_TTL_MS;
    const entries = await readdir(this.dataDirectory, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || !ID_PATTERN.test(entry.name) || this.jobs.has(entry.name)) continue;
      const path = join(this.dataDirectory, entry.name);
      if (await this.recoverDirectory(entry.name, path).catch(() => false)) continue;
      const metadata = await stat(path);
      if (metadata.mtimeMs < cutoff) await rm(path, { recursive: true, force: true });
    }
  }

  async maintenance() {
    await this.pruneOrphans();
    await this.enforceGalleryLimits();
  }

  async enforceGalleryLimits() {
    const jobs = [...this.jobs.values()]
      .filter((job) => job.results.length > 0 && TERMINAL_STATES.has(job.state))
      .sort((left, right) => Date.parse(right.completedAt) - Date.parse(left.completedAt));
    let images = 0;
    let bytes = 0;
    for (const job of jobs) {
      const jobImages = job.results.length;
      const jobBytes = job.results.reduce((sum, result) => sum + result.bytes, 0);
      if (images + jobImages <= MAX_GALLERY_IMAGES && bytes + jobBytes <= MAX_GALLERY_BYTES) {
        images += jobImages;
        bytes += jobBytes;
        continue;
      }
      this.jobs.delete(job.id);
      await rm(join(this.dataDirectory, job.id), { recursive: true, force: true });
    }
  }
}

export const IMAGE_JOB_LIMITS = Object.freeze({
  maxBatchItems: MAX_BATCH_ITEMS,
  maxSingleVariants: MAX_SINGLE_VARIANTS,
  maxActiveJobs: MAX_ACTIVE_JOBS,
  maxGalleryImages: MAX_GALLERY_IMAGES,
  maxGalleryBytes: MAX_GALLERY_BYTES,
});
