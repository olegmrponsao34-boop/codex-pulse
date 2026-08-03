import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const RANGE_SECONDS = Object.freeze({
  '24h': 24 * 60 * 60,
  '7d': 7 * 24 * 60 * 60,
  '30d': 30 * 24 * 60 * 60,
});

function asNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export class PulseStore {
  constructor(dataDirectory) {
    mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
    this.path = join(dataDirectory, 'pulse.db');
    this.db = new DatabaseSync(this.path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS quota_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        captured_at INTEGER NOT NULL,
        profile_id TEXT NOT NULL,
        profile_label TEXT NOT NULL,
        plan_type TEXT,
        window_kind TEXT NOT NULL,
        used_percent REAL NOT NULL,
        remaining_percent REAL NOT NULL,
        window_minutes INTEGER,
        resets_at INTEGER,
        source TEXT NOT NULL,
        UNIQUE(captured_at, profile_id, window_kind)
      );

      CREATE INDEX IF NOT EXISTS quota_snapshots_lookup
        ON quota_snapshots(profile_id, window_kind, captured_at DESC);

      CREATE TABLE IF NOT EXISTS alert_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at INTEGER NOT NULL,
        profile_id TEXT,
        severity TEXT NOT NULL,
        code TEXT NOT NULL,
        message TEXT NOT NULL,
        metadata_json TEXT,
        UNIQUE(profile_id, code, created_at)
      );

      CREATE INDEX IF NOT EXISTS alert_events_recent
        ON alert_events(created_at DESC);

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);

    this.insertQuota = this.db.prepare(`
      INSERT OR IGNORE INTO quota_snapshots (
        captured_at, profile_id, profile_label, plan_type, window_kind,
        used_percent, remaining_percent, window_minutes, resets_at, source
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    this.insertAlert = this.db.prepare(`
      INSERT OR IGNORE INTO alert_events (
        created_at, profile_id, severity, code, message, metadata_json
      ) VALUES (?, ?, ?, ?, ?, ?)
    `);
    this.setSettingStatement = this.db.prepare(`
      INSERT INTO settings(key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);
    this.getSettingStatement = this.db.prepare('SELECT value FROM settings WHERE key = ?');
  }

  recordQuotaSnapshot(profile, snapshot, capturedAt = Math.floor(Date.now() / 1000)) {
    const windows = snapshot?.rateLimits?.windows ?? [];
    const bucket = Math.floor(capturedAt / 300) * 300;
    this.db.exec('BEGIN IMMEDIATE');
    try {
      for (const window of windows) {
        const usedPercent = asNumber(window.usedPercent);
        if (usedPercent === null) continue;
        this.insertQuota.run(
          bucket,
          profile.id,
          profile.label,
          snapshot?.account?.planType ?? null,
          window.kind ?? 'unknown',
          usedPercent,
          asNumber(window.remainingPercent) ?? Math.max(0, 100 - usedPercent),
          asNumber(window.windowMinutes),
          asNumber(window.resetsAt),
          snapshot.source ?? 'codex-app-server',
        );
      }
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  history(range = '24h') {
    const seconds = RANGE_SECONDS[range] ?? RANGE_SECONDS['24h'];
    const since = Math.floor(Date.now() / 1000) - seconds;
    return this.db.prepare(`
      SELECT captured_at AS timestamp, profile_id AS profileId,
             profile_label AS profileLabel, plan_type AS planType,
             window_kind AS kind, used_percent AS usedPercent,
             remaining_percent AS remainingPercent,
             window_minutes AS windowMinutes, resets_at AS resetsAt
      FROM quota_snapshots
      WHERE captured_at >= ?
      ORDER BY captured_at ASC, profile_id ASC, window_kind ASC
    `).all(since);
  }

  latestQuotaByProfile() {
    return this.db.prepare(`
      SELECT q.profile_id AS profileId, q.profile_label AS profileLabel,
             q.window_kind AS kind, q.used_percent AS usedPercent,
             q.remaining_percent AS remainingPercent, q.resets_at AS resetsAt,
             q.captured_at AS capturedAt
      FROM quota_snapshots q
      JOIN (
        SELECT profile_id, window_kind, MAX(captured_at) AS captured_at
        FROM quota_snapshots
        GROUP BY profile_id, window_kind
      ) latest
        ON latest.profile_id = q.profile_id
       AND latest.window_kind = q.window_kind
       AND latest.captured_at = q.captured_at
      ORDER BY q.profile_id, q.window_kind
    `).all();
  }

  addAlert({ profileId = null, severity = 'info', code, message, metadata = null, createdAt }) {
    const timestamp = createdAt ?? Math.floor(Date.now() / 1000);
    const bucket = Math.floor(timestamp / 900) * 900;
    this.insertAlert.run(
      bucket,
      profileId,
      severity,
      code,
      message,
      metadata ? JSON.stringify(metadata) : null,
    );
  }

  recentAlerts(limit = 40) {
    const safeLimit = Math.max(1, Math.min(200, Number(limit) || 40));
    return this.db.prepare(`
      SELECT created_at AS createdAt, profile_id AS profileId,
             severity, code, message, metadata_json AS metadataJson
      FROM alert_events
      ORDER BY created_at DESC
      LIMIT ?
    `).all(safeLimit).map((row) => ({
      ...row,
      metadata: row.metadataJson ? JSON.parse(row.metadataJson) : null,
      metadataJson: undefined,
    }));
  }

  setSetting(key, value) {
    this.setSettingStatement.run(key, String(value), Math.floor(Date.now() / 1000));
  }

  getSetting(key, fallback = null) {
    return this.getSettingStatement.get(key)?.value ?? fallback;
  }

  prune(days = 45) {
    const cutoff = Math.floor(Date.now() / 1000) - days * 24 * 60 * 60;
    this.db.prepare('DELETE FROM quota_snapshots WHERE captured_at < ?').run(cutoff);
    this.db.prepare('DELETE FROM alert_events WHERE created_at < ?').run(cutoff);
    this.db.exec('PRAGMA optimize');
  }

  close() {
    this.db.close();
  }
}

export function ensureParentDirectory(path) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
}
