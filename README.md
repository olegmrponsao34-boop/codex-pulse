# Codex Pulse

> Локальная веб-панель для **Codex CLI**: лимиты, квоты, сессии, системные метрики и Image Studio — в одном интерфейсе. Работает standalone (демо) или с опциональным локальным пулом аккаунтов OpenCodex.

![dashboard](docs/screenshots/dashboard-dark.png)

<p align="center">
  <a href="#установка"><b>Установка за 1 команду</b></a> ·
  <a href="#фичи">Фичи</a> ·
  <a href="#режимы">Режимы</a> ·
  <a href="#безопасность">Безопасность</a> ·
  <a href="#licence">Лицензия</a>
</p>

[![Node](https://img.shields.io/badge/node-%3E%3D24-339933?logo=nodedotjs)](https://nodejs.org)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-30%20passing-brightgreen)](test/)

---

## Что это

**Codex Pulse** — приватная панель, которая слушает **только `127.0.0.1:8765`** и показывает:

- **Лимиты и квоты** Codex по каждому профилю/аккаунту: остатки, сбросы, история в SQLite.
- **Использование**: токены (вход/выход, кэш, reasoning), fork-dedup, контекст, модели, проекты — **без текста промптов**.
- **Активную сессию** и последние сессии.
- **Систему**: CPU, RAM, swap, диск, uptime, версии Codex/OpenCodex/Node + Prometheus-метрики (`/metrics`).
- **Проверку моделей** без генерации и расхода квоты.
- **Image Studio**: одиночная и пакетная генерация изображений (gpt-image-2) с приватной галереей.
- **(Опция) Пул аккаунтов OpenCodex**: переключение аккаунтов, стратегии `quota`/`round-robin`/`fill-first`, повторный вход — без передачи OAuth-токенов браузеру.

Ноль runtime-зависимостей — только Node.js ≥ 24.

---

## Установка

> Нужен **Node.js ≥ 24**. Панель по умолчанию работает в **демо-режиме** (без данных Codex), чтобы каждый мог посмотреть интерфейс.

### Linux (Ubuntu / Debian)

```bash
curl -fsSL https://raw.githubusercontent.com/olegmrponsao34-boop/codex-pulse/main/scripts/install.sh | bash
```

Демо-режим без прав root:

```bash
./scripts/install.sh --demo
```

Установит Node.js 24, скопирует код в `/opt/codex-pulse`, создаст защищённый systemd-сервис (loopback-only) и откроет панель на `http://127.0.0.1:8765`.

### macOS

```bash
brew install node
./scripts/install-macos.sh --demo
```

### Windows (PowerShell)

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\install.ps1 -Demo
```

Откроет панель на `http://127.0.0.1:8765`. Для фоновой службы — NSSM (см. вывод скрипта).

### Вручную

```bash
git clone https://github.com/olegmrponsao34-boop/codex-pulse
cd codex-pulse
npm test          # 30 тестов
npm start         # runtime-режим
npm run demo      # демо-режим
```

Панель: <http://127.0.0.1:8765>

---

## Режимы

| Режим | Переменная | Что показывает |
|---|---|---|
| **Демо** (по умолчанию при `PULSE_DEMO=1`) | `PULSE_DEMO=1` | Пустой интерфейс, системные метрики, без данных Codex/пула |
| **Runtime** | `PULSE_DEMO=0` (или не задана) | Реальные лимиты/сессии вашего Codex |
| **С пулом OpenCodex** | `PULSE_OPENCODEX_ENABLED=1` + `PULSE_OPENCODEX_URL` | Мультиаккаунт-пул |

Все пути автоматически определяются (`~/.codex`, `./public`, `./data`). Переопределить можно через переменные окружения — см. `.env.example`.

---

## Фичи

- 🎯 **Лимиты** по каждому профилю: окна (сессия/неделя/дополнительно), проценты, время сброса.
- 📊 **Токены**: total / cached / output / reasoning, dedup по multi-agent forks.
- 🧠 **Контекст**: используемые токены и окно активной сессии.
- 💻 **Система**: память, диск, CPU, uptime, версии — и `/metrics` для Prometheus.
- 🖼 **Image Studio**: промпты → WebP/PNG/JPEG, до 4 вариантов, приватная галерея (лимит 100 шт / 2 ГБ).
- 🔁 **(Опция) Пул аккаунтов**: стратегии распределения, пауза, переключение, повторный OAuth-вход.
- 🛡 **Безопасность**: loopback-only, строгая валидация Origin для изменяющих запросов, маскировка email, без передачи токенов в браузер.

---

## Скриншоты

| Дашборд | Модели и изображения |
|---|---|
| ![dashboard](docs/screenshots/dashboard-dark.webp) | ![model-tools](docs/screenshots/model-tools-dark.webp) |

| Пул аккаунтов (опция) | Сессии и система |
|---|---|
| ![pool](docs/screenshots/pool-dark.webp) | ![sessions](docs/screenshots/sessions-dark.webp) |

Полная страница (тёмная тема):

![full-page](docs/screenshots/full-page-dark.png)

---

## Безопасность

- Панель слушает **только `127.0.0.1`**. Для публичного доступа — reverse proxy (Caddy/nginx) с TLS и Basic Auth: см. `deploy/Caddyfile.snippet`.
- Изменяющие запросы принимаются только с разрешённых Origin (строгая проверка).
- Web API отдаёт только агрегаты и маскированные данные — **никогда** `auth.json`, токены, промпты или полные пути.
- systemd-юнит изолирует процесс (capabilities, namespaces, read-only FS, лимиты).
- Без домена используйте SSH-туннель: `deploy/IP-MODE.md`.

Подробнее: [deploy/SECURITY.md](deploy/SECURITY.md)

---

## Структура

```text
src/        Node.js backend (zero deps)
public/     статический интерфейс (index.html, app.js, styles.css)
bin/        хелперы: codex-profile, codex-pulse-tunnel, access-link, rotate-credentials
deploy/     systemd, tmpfiles, Caddy, IP-режим, безопасность
scripts/    автобустрап: install.sh, install-macos.sh, install.ps1, uninstall.*
test/       тесты node:test
docs/       скриншоты
```

## Разработка

```bash
npm run check    # синтаксис всех модулей
npm test         # node --test
```

## Licence

[MIT](LICENSE)

---

## Отказ от ответственности

Инструмент предназначен для мониторинга **собственных** учётных записей и рабочих
процессов. Опциональный пул аккаунтов должен использоваться только с аккаунтами
одного владельца и в рамках правил сервиса. Автор не несёт ответственности за
злоупотребление.
