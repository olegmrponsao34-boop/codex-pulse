import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { statfsSync } from 'node:fs';
import os from 'node:os';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
let cachedCodexVersion = null;

function parseMeminfo(text) {
  const values = new Map();
  for (const line of text.split('\n')) {
    const match = /^([^:]+):\s+(\d+)/.exec(line);
    if (match) values.set(match[1], Number(match[2]) * 1024);
  }
  const total = values.get('MemTotal') ?? os.totalmem();
  const available = values.get('MemAvailable') ?? os.freemem();
  const swapTotal = values.get('SwapTotal') ?? 0;
  const swapFree = values.get('SwapFree') ?? 0;
  return {
    totalBytes: total,
    usedBytes: Math.max(0, total - available),
    availableBytes: available,
    usedPercent: total > 0 ? ((total - available) / total) * 100 : 0,
    swapTotalBytes: swapTotal,
    swapUsedBytes: Math.max(0, swapTotal - swapFree),
  };
}

async function codexVersion() {
  if (cachedCodexVersion) return cachedCodexVersion;
  try {
    const { stdout } = await execFileAsync('/usr/bin/codex', ['--version'], {
      timeout: 5000,
      env: { ...process.env, NO_COLOR: '1' },
    });
    cachedCodexVersion = stdout.trim().replace(/^codex-cli\s+/, '');
  } catch {
    cachedCodexVersion = 'unknown';
  }
  return cachedCodexVersion;
}

export async function collectSystemMetrics() {
  const [meminfo, loadavg, version] = await Promise.all([
    readFile('/proc/meminfo', 'utf8').catch(() => ''),
    readFile('/proc/loadavg', 'utf8').catch(() => ''),
    codexVersion(),
  ]);
  const memory = parseMeminfo(meminfo);
  const diskStats = statfsSync('/');
  const diskTotal = diskStats.blocks * diskStats.bsize;
  const diskAvailable = diskStats.bavail * diskStats.bsize;
  const load = loadavg.trim().split(/\s+/).slice(0, 3).map(Number);
  const cpuCount = Math.max(1, os.cpus().length);

  return {
    hostname: os.hostname(),
    platform: `${os.platform()} ${os.release()}`,
    uptimeSeconds: Math.floor(os.uptime()),
    cpu: {
      cores: cpuCount,
      load1: Number.isFinite(load[0]) ? load[0] : 0,
      load5: Number.isFinite(load[1]) ? load[1] : 0,
      load15: Number.isFinite(load[2]) ? load[2] : 0,
      loadPercent: Number.isFinite(load[0]) ? Math.min(100, (load[0] / cpuCount) * 100) : 0,
    },
    memory,
    disk: {
      totalBytes: diskTotal,
      usedBytes: diskTotal - diskAvailable,
      availableBytes: diskAvailable,
      usedPercent: diskTotal > 0 ? ((diskTotal - diskAvailable) / diskTotal) * 100 : 0,
    },
    codexVersion: version,
    nodeVersion: process.version,
  };
}
