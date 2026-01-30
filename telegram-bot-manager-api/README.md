# Telegram Bot Manager API

NestJS + Prisma backend for managing Telegram bots. In development it uses long polling; in production it registers Telegram webhooks automatically. Bots can be created, started/stopped, and their updates are persisted to PostgreSQL alongside moderation metadata.

## Stack
- Node.js 20+
- NestJS + Telegraf (polling in dev, webhooks in prod)
- Prisma + PostgreSQL
- pnpm

## Setup
1. Copy `.env.example` to `.env` and set values:
   - `DATABASE_URL` — Postgres connection string (schema `public` assumed)
   - `PORT` — API port (default `3001`)
   - `CORS_ORIGIN` — allowed origins (comma-separated or `*`)
   - `AUTO_START_BOTS` — `true` to restart bots marked as `RUNNING` on boot
   - `JWT_SECRET` — at least 16 chars
   - `WEBHOOK_BASE_URL` — `https://` base URL to this API (required when `NODE_ENV=production` so webhooks can be registered)
   - `WEBHOOK_SECRET_TOKEN` — optional shared secret to validate Telegram webhook calls
2. Install deps: `pnpm install`
3. Generate Prisma client: `pnpm prisma:generate`
4. Run migrations against **your** database: `pnpm prisma:migrate`
5. Start dev server (polling): `pnpm run start:dev`
6. Start prod server (webhook): `NODE_ENV=production pnpm run start:prod`

The app fails fast if required env vars are missing or the database cannot be reached.

## Docs & health
- Swagger UI: `/docs`
- Health check: `GET /health` → `{ ok: true }`

## Extras
- Join challenges (button/keyword) with kick-on-fail
- Anti-spam thresholds with warn/mute/ban ladder
- Scheduled announcements with optional buttons and pinning

## Webhooks vs polling
- Development uses long polling automatically.
- Production uses Telegram webhooks. Starting a bot will call `setWebhook` to `WEBHOOK_BASE_URL/webhooks/telegram/:botId` and verify the `X-Telegram-Bot-Api-Secret-Token` header when `WEBHOOK_SECRET_TOKEN` is set.
- Example manual webhook registration if you want to call Telegram yourself:

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_TOKEN>/setWebhook" \
  -d "url=https://your-domain.com/webhooks/telegram/<BOT_ID>" \
  -d "secret_token=${WEBHOOK_SECRET_TOKEN}"
```

## Commands
- `pnpm run start` / `pnpm run start:dev` — run the API
- `pnpm prisma:migrate` — apply Prisma migrations
- `pnpm prisma:studio` — inspect data
- `pnpm test` — test runner (no custom tests added yet)

## API Overview
Auth (multi-tenant):
- `POST /auth/register` `{ email, password, name }` → `{ token, user }`
- `POST /auth/login` `{ email, password }` → `{ token, user }`
- `GET /auth/me` — current user (Bearer token required)

Bots & updates (Bearer token required):
- `GET /bots` — list bots (responses include `tokenMasked` and `welcomeMessage`)
- `POST /bots` — create bot `{ name, token }` (status defaults to `STOPPED`)
- `GET /bots/:id` — bot details
- `PATCH /bots/:id` — update `name` or `token` (token change rejected while `RUNNING`)
- `POST /bots/:id/start` — start the bot (polling in dev, webhook in prod)
- `POST /bots/:id/stop` — stop the bot
- `DELETE /bots/:id` — delete (conflict if running)
- `GET /bots/:id/updates?limit=50` — latest updates (limit 1–200)

Moderation & chat management (Bearer token required):
- `PATCH /bots/:id/welcome-message` `{ welcomeMessage }` — set/clear welcome message posted in chats when someone joins (`{name}` placeholder supported)
- `GET /bots/:id/rules` — list keyword rules
- `POST /bots/:id/rules` `{ keyword, action: 'BAN'|'RESTRICT'|'DELETE_MESSAGE' }` — create rule (keywords are stored lowercased)
- `PATCH /bots/:id/rules/:ruleId` — update keyword/action
- `DELETE /bots/:id/rules/:ruleId` — remove rule
- `GET /bots/:id/chats` — chats the bot has seen with member counts
- `GET /bots/:id/chats/:chatId/members` — tracked members for a chat
- `POST /bots/:id/chats/:chatId/members/:memberId/moderate` `{ action: 'ban'|'unban'|'mute'|'unmute' }`

## Notes & Troubleshooting
- Invalid Telegram tokens or network issues will surface as `ERROR` status when starting a bot.
- Set `CORS_ORIGIN` to your frontend origin to avoid browser CORS errors.
- Webhook mode requires a publicly reachable `WEBHOOK_BASE_URL` (HTTPS). Use polling locally.
- If DB connectivity fails on startup, verify `DATABASE_URL` and that Postgres is reachable.
