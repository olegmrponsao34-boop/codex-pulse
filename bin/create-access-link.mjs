#!/usr/bin/env node
import { createHash, randomBytes } from 'node:crypto';
import { PulseStore } from '../src/store.mjs';

const dataDirectory = process.env.PULSE_DATA_DIR ?? '/var/lib/codex-pulse';
const publicOrigin = process.env.PULSE_PUBLIC_ORIGIN ?? 'http://127.0.0.1:8765';
const hours = Math.max(1, Math.min(72, Number(process.argv[2]) || 24));
const token = randomBytes(32).toString('base64url');
const store = new PulseStore(dataDirectory);

store.setSetting('access_claim_hash', createHash('sha256').update(token).digest('hex'));
store.setSetting('access_claim_expires_at', Date.now() + hours * 60 * 60 * 1000);
store.setSetting('access_claim_claimed_at', '0');
store.close();

console.log(`${publicOrigin}/claim/${token}`);
