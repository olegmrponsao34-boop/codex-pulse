import { spawn } from 'node:child_process';
import {
  access,
  chmod,
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { constants } from 'node:fs';
import { join, resolve } from 'node:path';
import readline from 'node:readline';
import { randomUUID } from 'node:crypto';

const PROFILE_ID = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const LABEL_MAX_LENGTH = 48;

async function exists(path) {
  try {
    await access(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function ensureSymlink(target, path) {
  if (await exists(path)) return;
  try {
    await symlink(target, path, 'dir');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}

async function readManifest(path, fallback) {
  try {
    const parsed = JSON.parse(await readFile(path, 'utf8'));
    return {
      ...fallback,
      label: typeof parsed.label === 'string' ? parsed.label.slice(0, LABEL_MAX_LENGTH) : fallback.label,
      createdAt: parsed.createdAt ?? fallback.createdAt,
    };
  } catch {
    return fallback;
  }
}

export class ProfileRegistry {
  constructor({ defaultCodexHome, profilesDirectory, store }) {
    this.defaultCodexHome = resolve(defaultCodexHome);
    this.profilesDirectory = resolve(profilesDirectory);
    this.store = store;
  }

  validateId(id) {
    if (!PROFILE_ID.test(id) || id === 'default') {
      throw new Error('Profile id must match [a-z0-9][a-z0-9_-]{0,31} and cannot be default');
    }
    return id;
  }

  validateLabel(label, fallback) {
    const normalized = String(label ?? fallback).trim().slice(0, LABEL_MAX_LENGTH);
    if (!normalized) throw new Error('Profile label cannot be empty');
    return normalized;
  }

  async initialize() {
    await mkdir(this.profilesDirectory, { recursive: true, mode: 0o700 });
    await chmod(this.profilesDirectory, 0o700);
    if (!this.store.getSetting('active_profile')) this.store.setSetting('active_profile', 'default');
  }

  async list() {
    await this.initialize();
    const profiles = [{
      id: 'default',
      label: 'Основной',
      codexHome: this.defaultCodexHome,
      managed: false,
      createdAt: null,
    }];
    const entries = await readdir(this.profilesDirectory, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || !PROFILE_ID.test(entry.name)) continue;
      const codexHome = join(this.profilesDirectory, entry.name);
      const manifest = await readManifest(join(codexHome, 'profile.json'), {
        id: entry.name,
        label: entry.name,
        createdAt: null,
      });
      profiles.push({
        id: entry.name,
        label: manifest.label,
        codexHome,
        managed: true,
        createdAt: manifest.createdAt,
      });
    }
    const activeId = this.store.getSetting('active_profile', 'default');
    return Promise.all(profiles.map(async (profile) => ({
      ...profile,
      active: profile.id === activeId,
      authenticated: await exists(join(profile.codexHome, 'auth.json')),
    })));
  }

  async get(id) {
    return (await this.list()).find((profile) => profile.id === id) ?? null;
  }

  async create(id, label) {
    this.validateId(id);
    const normalizedLabel = this.validateLabel(label, id);
    const codexHome = join(this.profilesDirectory, id);
    if (await exists(codexHome)) throw new Error('Profile already exists');
    await mkdir(codexHome, { recursive: false, mode: 0o700 });
    await chmod(codexHome, 0o700);

    const sourceConfig = join(this.defaultCodexHome, 'config.toml');
    if (await exists(sourceConfig)) {
      await copyFile(sourceConfig, join(codexHome, 'config.toml'));
      await chmod(join(codexHome, 'config.toml'), 0o600);
    }
    for (const sharedDirectory of ['skills', 'plugins']) {
      const source = join(this.defaultCodexHome, sharedDirectory);
      if (await exists(source)) await ensureSymlink(source, join(codexHome, sharedDirectory));
    }
    const manifest = {
      id,
      label: normalizedLabel,
      createdAt: new Date().toISOString(),
      isolation: 'CODEX_HOME',
    };
    await writeFile(join(codexHome, 'profile.json'), `${JSON.stringify(manifest, null, 2)}\n`, {
      mode: 0o600,
      flag: 'wx',
    });
    return {
      id,
      label: normalizedLabel,
      codexHome,
      managed: true,
      active: false,
      authenticated: false,
      createdAt: manifest.createdAt,
    };
  }

  async activate(id) {
    const profile = await this.get(id);
    if (!profile) throw new Error('Profile not found');
    this.store.setSetting('active_profile', profile.id);
    return profile;
  }

  activeId() {
    return this.store.getSetting('active_profile', 'default');
  }
}

class JsonlRpcProcess {
  constructor(codexHome, timeoutMs = 30_000) {
    this.codexHome = codexHome;
    this.timeoutMs = timeoutMs;
    this.nextId = 1;
    this.pending = new Map();
    this.notificationHandlers = new Set();
    this.closed = false;
    this.child = null;
  }

  async start() {
    this.child = spawn('/usr/bin/codex', [
      '-s', 'read-only',
      '-a', 'never',
      'app-server',
      '--stdio',
    ], {
      env: {
        ...process.env,
        CODEX_HOME: this.codexHome,
        NO_COLOR: '1',
        RUST_LOG: 'error',
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.child.once('error', (error) => this.failAll(error));
    this.child.once('exit', (code, signal) => {
      if (!this.closed) this.failAll(new Error(`Codex app-server exited (${code ?? signal ?? 'unknown'})`));
    });
    const output = readline.createInterface({ input: this.child.stdout, crlfDelay: Infinity });
    output.on('line', (line) => this.handleLine(line));
    this.child.stderr.resume();

    await this.request('initialize', {
      clientInfo: { name: 'codex-pulse', title: 'Codex Pulse', version: '1.0.0' },
      capabilities: {
        experimentalApi: false,
        requestAttestation: false,
        optOutNotificationMethods: [],
      },
    });
    this.notify('initialized');
  }

  handleLine(line) {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (message.id !== undefined && this.pending.has(message.id)) {
      const pending = this.pending.get(message.id);
      this.pending.delete(message.id);
      clearTimeout(pending.timer);
      if (message.error) pending.reject(new Error(message.error.message ?? 'Codex RPC error'));
      else pending.resolve(message.result);
      return;
    }
    if (typeof message.method === 'string') {
      for (const handler of this.notificationHandlers) handler(message);
    }
  }

  request(method, params) {
    if (!this.child || this.closed) return Promise.reject(new Error('Codex RPC process is not running'));
    const id = this.nextId++;
    const request = params === undefined ? { method, id } : { method, id, params };
    return new Promise((resolvePromise, rejectPromise) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rejectPromise(new Error(`Codex RPC timeout: ${method}`));
      }, this.timeoutMs);
      this.pending.set(id, { resolve: resolvePromise, reject: rejectPromise, timer });
      this.child.stdin.write(`${JSON.stringify(request)}\n`);
    });
  }

  notify(method, params) {
    if (!this.child || this.closed) return;
    const notification = params === undefined ? { method } : { method, params };
    this.child.stdin.write(`${JSON.stringify(notification)}\n`);
  }

  onNotification(handler) {
    this.notificationHandlers.add(handler);
    return () => this.notificationHandlers.delete(handler);
  }

  failAll(error) {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.failAll(new Error('Codex RPC process closed'));
    this.child?.stdin.end();
    this.child?.kill('SIGTERM');
    const child = this.child;
    setTimeout(() => {
      if (child && child.exitCode === null) child.kill('SIGKILL');
    }, 2000).unref();
  }
}

export class DeviceLoginManager {
  constructor({ onComplete } = {}) {
    this.logins = new Map();
    this.profileLogins = new Map();
    this.onComplete = onComplete;
  }

  async start(profile) {
    const existingId = this.profileLogins.get(profile.id);
    if (existingId) {
      const existing = this.logins.get(existingId);
      if (existing?.status === 'pending') return this.publicState(existing);
    }

    const rpc = new JsonlRpcProcess(profile.codexHome, 45_000);
    await rpc.start();
    const response = await rpc.request('account/login/start', { type: 'chatgptDeviceCode' });
    if (response?.type !== 'chatgptDeviceCode') {
      rpc.close();
      throw new Error('Codex did not return a device-code login');
    }

    const publicId = randomUUID();
    const entry = {
      id: publicId,
      upstreamLoginId: response.loginId,
      profileId: profile.id,
      profileLabel: profile.label,
      verificationUrl: response.verificationUrl,
      userCode: response.userCode,
      status: 'pending',
      success: null,
      error: null,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      rpc,
    };
    this.logins.set(publicId, entry);
    this.profileLogins.set(profile.id, publicId);
    const unsubscribe = rpc.onNotification((message) => {
      if (message.method !== 'account/login/completed') return;
      if (message.params?.loginId !== entry.upstreamLoginId) return;
      entry.status = message.params.success ? 'completed' : 'failed';
      entry.success = Boolean(message.params.success);
      entry.error = message.params.success ? null : 'Codex login failed';
      entry.completedAt = new Date().toISOString();
      unsubscribe();
      rpc.close();
      this.profileLogins.delete(profile.id);
      Promise.resolve(this.onComplete?.(entry)).catch(() => {});
    });
    setTimeout(() => {
      if (entry.status !== 'pending') return;
      entry.status = 'expired';
      entry.success = false;
      entry.error = 'Device code expired';
      unsubscribe();
      rpc.close();
      this.profileLogins.delete(profile.id);
    }, 15 * 60 * 1000).unref();
    return this.publicState(entry);
  }

  status(id) {
    const entry = this.logins.get(id);
    return entry ? this.publicState(entry) : null;
  }

  publicState(entry) {
    return {
      loginId: entry.id,
      profileId: entry.profileId,
      profileLabel: entry.profileLabel,
      verificationUrl: entry.verificationUrl,
      userCode: entry.userCode,
      status: entry.status,
      success: entry.success,
      error: entry.error,
      createdAt: entry.createdAt,
      completedAt: entry.completedAt ?? null,
      expiresAt: entry.expiresAt,
    };
  }

  close() {
    for (const entry of this.logins.values()) entry.rpc?.close();
  }
}

export async function profilePathIsSafe(path, root) {
  try {
    const metadata = await lstat(path);
    return metadata.isDirectory() && resolve(path).startsWith(`${resolve(root)}/`);
  } catch {
    return false;
  }
}
