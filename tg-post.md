🚀 Сделал **Codex Pulse** — локальную веб-панель для Codex CLI. Закинул в опенсорс, ставь в одну команду.

Что внутри:
📊 Лимиты и квоты Codex по каждому аккаунту/профилю — остатки, сбросы, история в SQLite
🧠 Токены: вход/выход, кэш, reasoning, dedup по multi-agent forks — БЕЗ текста промптов
💻 CPU, RAM, диск, uptime, версии + Prometheus-метрики (/metrics)
🖼 Image Studio: генерация картинок (gpt-image-2) с приватной галереей
🔄 (опция) Пул аккаунтов OpenCodex: стратегии quota/round-robin/fill-first, переключение, повторный вход — токены в браузер не уходят

Ключевое:
— ноль runtime-зависимостей, только Node.js ≥ 24
— слушает ТОЛЬКО 127.0.0.1, для публикации — reverse proxy с Basic Auth
— демо-режим без настроенного Codex (можно посмотреть интерфейс до установки)
— пути определяются сами (~/.codex), OpenCodex-пул подключается флагом

Установка одной командой:
• Ubuntu/Debian:
curl -fsSL https://raw.githubusercontent.com/olegmrponsao34-boop/codex-pulse/main/scripts/install.sh | bash
• macOS:
./scripts/install-macos.sh --demo
• Windows (PowerShell):
.\scripts\install.ps1 -Demo

Если уже есть Codex — сразу запускай runtime-режим и смотри свои лимиты вживую.

Репо: https://github.com/olegmrponsao34-boop/codex-pulse
Скрины и доки в README. 30 тестов, MIT.

⚠️ Дисклеймер: опциональный пул аккаунтов — только для СВОИХ аккаунтов и в рамках ToS. Инструмент для мониторинга, не для обхода лимитов.

Фидбек, issues, PR — велком. Кому пригодилось — ставьте ⭐, буду докручивать.
