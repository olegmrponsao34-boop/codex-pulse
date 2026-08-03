#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { PulseStore } from '../src/store.mjs';
import { ProfileRegistry } from '../src/profiles.mjs';

const dataDirectory = process.env.PULSE_DATA_DIR ?? '/var/lib/codex-pulse';
const defaultCodexHome = process.env.PULSE_CODEX_HOME ?? '/root/.codex';
const profilesDirectory = process.env.PULSE_PROFILES_DIR ?? '/root/.codex-profiles';
const store = new PulseStore(dataDirectory);
const registry = new ProfileRegistry({ defaultCodexHome, profilesDirectory, store });

function help() {
  console.log(`Codex Profile — безопасные профили аккаунтов через отдельные CODEX_HOME

Команды:
  codex-profile list                         Показать профили и последние квоты
  codex-profile init <id> [название]         Создать изолированный профиль
  codex-profile login <id>                   Войти через официальный device code
  codex-profile use <id>                     Выбрать профиль для codexx --active
  codex-profile cli [id] [--] [аргументы]    Запустить Codex с выбранным профилем
  codex-profile auto [--] [аргументы]        Запустить профиль с лучшим остатком квоты
  codex-profile env <id>                     Вывести команду export CODEX_HOME
  codex-profile doctor <id>                  Проверить профиль штатным codex doctor

Примеры:
  codex-profile init work "Рабочий Plus"
  codex-profile login work
  codex-profile cli work
  codex-profile auto -- -C /opt/project
`);
}

function groupLatestQuota(rows) {
  const grouped = new Map();
  for (const row of rows) {
    const entry = grouped.get(row.profileId) ?? {
      profileId: row.profileId,
      remaining: [],
      capturedAt: 0,
    };
    entry.remaining.push(Number(row.remainingPercent));
    entry.capturedAt = Math.max(entry.capturedAt, Number(row.capturedAt));
    grouped.set(row.profileId, entry);
  }
  return grouped;
}

async function listProfiles() {
  const profiles = await registry.list();
  const quota = groupLatestQuota(store.latestQuotaByProfile());
  console.log('Профили Codex:');
  for (const profile of profiles) {
    const snapshot = quota.get(profile.id);
    const remaining = snapshot?.remaining.length
      ? `${Math.round(Math.min(...snapshot.remaining))}% минимум осталось`
      : 'квота ещё не собрана';
    const markers = [
      profile.active ? 'активный' : null,
      profile.authenticated ? 'вход выполнен' : 'нужен вход',
    ].filter(Boolean).join(', ');
    console.log(`  ${profile.id.padEnd(16)} ${profile.label} — ${markers}; ${remaining}`);
  }
}

async function resolveProfile(id, { requireAuth = false } = {}) {
  const profile = await registry.get(id);
  if (!profile) throw new Error(`Профиль «${id}» не найден`);
  if (requireAuth && !profile.authenticated) {
    throw new Error(`Сначала выполните: codex-profile login ${profile.id}`);
  }
  return profile;
}

function runCodex(profile, args) {
  console.log(`Codex профиль: ${profile.label} (${profile.id})`);
  const child = spawn('/usr/bin/codex', args, {
    env: { ...process.env, CODEX_HOME: profile.codexHome },
    stdio: 'inherit',
  });
  child.once('error', (error) => {
    console.error(`Не удалось запустить Codex: ${error.message}`);
    process.exitCode = 1;
  });
  child.once('exit', (code, signal) => {
    if (signal) process.kill(process.pid, signal);
    else process.exitCode = code ?? 1;
  });
}

async function recommendedProfile() {
  const profiles = await registry.list();
  const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
  const quota = groupLatestQuota(store.latestQuotaByProfile());
  const freshAfter = Math.floor(Date.now() / 1000) - 15 * 60;
  const ranked = [...quota.values()]
    .filter((item) => item.capturedAt >= freshAfter && item.remaining.length)
    .map((item) => ({
      ...item,
      profile: profileMap.get(item.profileId),
      score: Math.min(...item.remaining),
    }))
    .filter((item) => item.profile?.authenticated)
    .sort((left, right) => right.score - left.score);
  if (ranked[0]) {
    console.log(`Автовыбор: ${ranked[0].profile.label}, доступно минимум ${Math.round(ranked[0].score)}%`);
    return ranked[0].profile;
  }
  const active = profiles.find((profile) => profile.active && profile.authenticated);
  if (active) {
    console.log('Свежих квот нет — используется активный профиль');
    return active;
  }
  const first = profiles.find((profile) => profile.authenticated);
  if (first) return first;
  throw new Error('Нет ни одного профиля с выполненным входом');
}

function codexArgs(values) {
  return values[0] === '--' ? values.slice(1) : values;
}

async function main() {
  await registry.initialize();
  const [command = 'help', ...args] = process.argv.slice(2);
  if (command === 'help' || command === '--help' || command === '-h') return help();
  if (command === 'list') return listProfiles();
  if (command === 'init') {
    if (!args[0]) throw new Error('Укажите id нового профиля');
    const profile = await registry.create(args[0], args.slice(1).join(' ') || args[0]);
    console.log(`Профиль «${profile.label}» создан: ${profile.codexHome}`);
    console.log(`Следующий шаг: codex-profile login ${profile.id}`);
    return;
  }
  if (command === 'login') {
    if (!args[0]) throw new Error('Укажите профиль для входа');
    const profile = await resolveProfile(args[0]);
    return runCodex(profile, ['login', '--device-auth']);
  }
  if (command === 'use') {
    if (!args[0]) throw new Error('Укажите профиль');
    const profile = await registry.activate(args[0]);
    console.log(`Активный профиль codexx: ${profile.label} (${profile.id})`);
    return;
  }
  if (command === 'env') {
    if (!args[0]) throw new Error('Укажите профиль');
    const profile = await resolveProfile(args[0]);
    console.log(`export CODEX_HOME='${profile.codexHome.replaceAll("'", "'\\''")}'`);
    return;
  }
  if (command === 'doctor') {
    if (!args[0]) throw new Error('Укажите профиль');
    const profile = await resolveProfile(args[0]);
    return runCodex(profile, ['doctor', '--summary']);
  }
  if (command === 'auto') {
    const profile = await recommendedProfile();
    return runCodex(profile, codexArgs(args));
  }
  if (command === 'cli') {
    let profileId = registry.activeId();
    let remainingArgs = args;
    if (args[0] && args[0] !== '--' && await registry.get(args[0])) {
      profileId = args[0];
      remainingArgs = args.slice(1);
    }
    const profile = await resolveProfile(profileId, { requireAuth: true });
    return runCodex(profile, codexArgs(remainingArgs));
  }
  throw new Error(`Неизвестная команда: ${command}`);
}

try {
  await main();
} catch (error) {
  console.error(`Ошибка: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (!['cli', 'auto', 'login', 'doctor'].includes(process.argv[2])) store.close();
}
