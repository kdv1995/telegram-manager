# Telegram Bot Manager — Implementation Plan (plan.md)


Build a **minimal Telegram Bot Manager** with:

- **Backend:** NestJS + Prisma + PostgreSQL
- **Frontend:** React (Vite) + TypeScript + shadcn/ui + Tailwind
- **Telegram integration:** **Long polling** per bot token (no webhooks)
- **Two separate repos** (no monorepo)
- User (you) will:
  - provide `DATABASE_URL` and Telegram tokens
  - run Prisma migrations yourself
  - do deployment/infrastructure yourself

### MVP Features
1. **Bots CRUD**
   - Create bot (name + token)
   - List bots
   - View bot details
   - Update bot name and/or token
   - Delete bot
2. **Start/Stop polling per bot**
   - Start polling
   - Stop polling
   - Persist bot status in DB
3. **Updates log**
   - Store received Telegram updates (JSON) in DB
   - View latest updates per bot in UI

### Non-goals (for MVP)
- User authentication / RBAC
- Multi-tenant accounts
- Webhooks
- Advanced command builder / flows
- Message sending UI (optional later)

---

## 1) Repositories

### Repo A — Backend
**Name suggestion:** `telegram-bot-manager-api`

Tech:
- Node.js 20+ (or 22+)
- NestJS
- Prisma
- PostgreSQL
- Telegram polling via **Telegraf** (recommended for clean polling lifecycle)

### Repo B — Frontend
**Name suggestion:** `telegram-bot-manager-web`

Tech:
- Vite + React + TypeScript
- shadcn/ui + Tailwind
- React Router
- TanStack Query (recommended)
- react-hook-form + zod (recommended)

---

## 2) Shared Architecture (Contract-First)

### Entities

#### Bot (DB)
- `id` (uuid)
- `name` (string)
- `token` (string) — store raw token in DB for MVP (note: sensitive)
- `username` (string, nullable) — from `getMe` when available
- `status` (enum: `STOPPED | RUNNING | ERROR`)
- `lastError` (text, nullable)
- `createdAt` / `updatedAt` (datetime)

**Security rule (MVP):**  
Backend **must never return the raw token** in any GET response. Return only a masked token like `1234…wxyz`.

#### BotUpdate (DB)
- `id` (uuid)
- `botId` (uuid FK -> Bot)
- `updateId` (int) — Telegram `update_id`
- `type` (string) — derived type e.g. `message`, `callback_query`, `edited_message`, etc.
- `payload` (jsonb) — raw update object
- `receivedAt` (datetime)

Constraints:
- Unique index: `(botId, updateId)` to avoid duplicates

---

## 3) Backend — Detailed Step-by-Step (Repo A)

### 3.1 Scaffold & Tooling
1. Create repo and init:
   - `mkdir telegram-bot-manager-api && cd telegram-bot-manager-api`
   - `git init`

2. Create Nest app:
   - `npx @nestjs/cli new .`
   - Choose package manager (pnpm recommended, npm ok)

3. Add baseline tooling:
   - Prettier + ESLint config (Nest default is fine)
   - Add `dotenv` + config validation (zod recommended)

**Files to create/update:**
- `README.md`
- `.env.example`
- `src/config/env.ts` (zod validation)
- `src/config/config.module.ts` (wrap Nest Config)

`.env.example`:
- `DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DB?schema=public`
- `PORT=3001`
- `CORS_ORIGIN=http://localhost:5173`
- `AUTO_START_BOTS=false` (optional)

Acceptance:
- `pnpm start:dev` boots successfully with env validation errors when missing required keys.

---

### 3.2 Prisma Setup
1. Install Prisma:
   - `pnpm add prisma @prisma/client`
   - `pnpm prisma init`

2. Configure datasource to Postgres using `DATABASE_URL`.

3. Create Prisma schema:
**File:** `prisma/schema.prisma`

Models:
- `Bot`
- `BotUpdate`
- `BotStatus` enum

4. Generate migration:
- `pnpm prisma migrate dev --name init`
  - (You will run migrations yourself later; still commit migrations in repo.)

Acceptance:
- `pnpm prisma generate` works
- `pnpm prisma studio` shows models

---

### 3.3 Nest Modules & Structure
Create these modules/services:

1. `PrismaModule`
   - provides PrismaClient
**Files:**
- `src/prisma/prisma.module.ts`
- `src/prisma/prisma.service.ts`

2. `BotsModule` (CRUD + status)
**Files:**
- `src/bots/bots.module.ts`
- `src/bots/bots.controller.ts`
- `src/bots/bots.service.ts`
- `src/bots/dto/*.ts`
- `src/bots/bots.types.ts` (DTO response types)
- `src/bots/bots.mapper.ts` (mask token, map DB -> API)

3. `PollingModule` (Telegram polling manager)
**Files:**
- `src/polling/polling.module.ts`
- `src/polling/polling.service.ts`
- `src/polling/telegraf.factory.ts` (optional helper)

4. `UpdatesModule` (read-only querying of updates)
**Files:**
- `src/updates/updates.module.ts`
- `src/updates/updates.controller.ts`
- `src/updates/updates.service.ts`

5. `HealthModule`
**Files:**
- `src/health/health.controller.ts`

Acceptance:
- App starts and exposes `/health`

---

### 3.4 API Contract (Backend)
Base URL example: `http://localhost:3001`

#### Bot DTOs
- `BotResponse`:
  - `id, name, username, status, lastError, tokenMasked, createdAt, updatedAt`
- never include `token`

#### Endpoints

1. `GET /bots`
- returns list of `BotResponse`

2. `POST /bots`
Body:
- `name: string`
- `token: string`
Behavior:
- create bot in DB (status `STOPPED`)
- optionally call `getMe` to set `username` (recommended)
Return:
- `BotResponse`

3. `GET /bots/:id`
Return:
- `BotResponse`

4. `PATCH /bots/:id`
Body:
- `name?: string`
- `token?: string`
Behavior:
- if bot is RUNNING and token changes: either reject OR auto-restart (pick one)
  - MVP recommended: **reject token change while RUNNING**
Return:
- `BotResponse`

5. `DELETE /bots/:id`
Behavior:
- if RUNNING: stop first, then delete (or reject; pick one)
Return:
- `{ ok: true }`

6. `POST /bots/:id/start`
Behavior:
- start polling (Telegraf.launch with polling)
- set status RUNNING
- on failure set ERROR + lastError
Return:
- `BotResponse`

7. `POST /bots/:id/stop`
Behavior:
- stop polling
- set status STOPPED
Return:
- `BotResponse`

8. `GET /bots/:id/updates?limit=50`
Return:
- list of updates: `{ id, updateId, type, receivedAt, payload }`

9. `GET /health`
Return:
- `{ ok: true }`

Acceptance:
- All endpoints work via curl/Postman.
- Token is never returned.

---

### 3.5 Telegram Polling Implementation Details
Library: **Telegraf**

Core requirement:
- Support multiple bots concurrently.
- Each bot can be started/stopped independently.
- On each update received, store it in DB.

**Polling runtime model:**
- `PollingService` keeps an in-memory map:
  - `Map<botId, TelegrafInstance>`
- `start(botId)`:
  - read token from DB
  - create telegraf instance
  - attach handlers:
    - `bot.on('message', ...)`
    - `bot.on('callback_query', ...)`
    - `bot.on('edited_message', ...)`
    - fallback `bot.on('update', ...)` if needed
  - on each update:
    - compute `type` (best-effort)
    - store as BotUpdate with `update_id`
  - `await bot.launch()` (polling)
- `stop(botId)`:
  - `bot.stop()`
  - delete from map

**Resilience rules (MVP):**
- If launch fails (invalid token, network):
  - set bot status `ERROR`
  - store `lastError`
- If runtime handler errors:
  - log error
  - keep polling unless fatal

**Auto-start behavior (optional):**
- If `AUTO_START_BOTS=true`, on app bootstrap:
  - query DB for bots with status RUNNING
  - start polling for them

Acceptance:
- Starting a bot begins saving updates to DB.
- Stopping a bot stops saving updates.

---

### 3.6 Validation & Error Handling
- Use `class-validator` for DTO validation
- Return consistent error shape:
  - `{ message, error, statusCode }` (Nest default is fine)

Edge cases:
- Start already running -> 409
- Stop already stopped -> 409 (or idempotent 200; pick one and be consistent)
- Updates list for unknown bot -> 404

---

### 3.7 Swagger (Recommended)
Add Swagger at `/docs`:
- `@nestjs/swagger`
- document all endpoints and DTOs

Acceptance:
- `/docs` loads locally

---

### 3.8 Backend Tests (Minimal but Useful)
1. Unit tests:
- `bots.service.spec.ts` (CRUD with mocked Prisma)
- `polling.service.spec.ts` (start/stop state transitions with mocked Telegraf)

2. E2E smoke:
- `/health`
- `/bots` CRUD

Acceptance:
- `pnpm test` passes

---

### 3.9 Backend Deliverables Checklist
- [ ] Prisma schema + migrations committed
- [ ] `.env.example` included
- [ ] Bot CRUD endpoints working
- [ ] Start/Stop endpoints working
- [ ] Updates persisted and queryable
- [ ] Token never returned
- [ ] README with run steps

---

## 4) Frontend — Detailed Step-by-Step (Repo B)

### 4.1 Scaffold & Tooling
1. Create repo:
- `mkdir telegram-bot-manager-web && cd telegram-bot-manager-web`
- `git init`

2. Create Vite app:
- `pnpm create vite . --template react-ts`

3. Install dependencies:
- Tailwind + PostCSS + Autoprefixer
- shadcn/ui initialization
- React Router
- TanStack Query
- react-hook-form + zod + @hookform/resolvers

**Files to create/update:**
- `README.md`
- `.env.example`
- `src/main.tsx` (Router + QueryClientProvider)
- `src/lib/api.ts` (fetch client)
- `src/lib/env.ts` (read VITE_API_URL)
- `src/lib/types.ts` (shared API types)

`.env.example`:
- `VITE_API_URL=http://localhost:3001`

Acceptance:
- `pnpm dev` starts and renders app shell

---

### 4.2 UI Routes & Pages
Routes:
- `/bots` (list)
- `/bots/:id` (detail)
- redirect `/` -> `/bots`

Pages:

1. **Bots List Page** (`src/pages/BotsListPage.tsx`)
- Table of bots (shadcn Table)
- Create bot dialog (shadcn Dialog)
- Actions per row:
  - View
  - Start/Stop
  - Delete

2. **Bot Detail Page** (`src/pages/BotDetailPage.tsx`)
- Bot header: name, username, status badge, last error (if any)
- Start/Stop button
- Update bot form (name + optional replace token)
- Updates panel:
  - list last N updates
  - show `type`, `receivedAt`
  - expand/collapse to view JSON payload in a `<pre>` block

Components to create:
- `src/components/BotStatusBadge.tsx`
- `src/components/BotFormDialog.tsx`
- `src/components/ConfirmDialog.tsx`
- `src/components/UpdatesList.tsx`

Acceptance:
- User can fully manage bots from UI.

---

### 4.3 Data Fetching (TanStack Query)
Queries:
- `useBots()` -> `GET /bots`
- `useBot(id)` -> `GET /bots/:id`
- `useBotUpdates(id, limit)` -> `GET /bots/:id/updates?limit=...`

Mutations:
- `createBot` -> `POST /bots`
- `updateBot` -> `PATCH /bots/:id`
- `deleteBot` -> `DELETE /bots/:id`
- `startBot` -> `POST /bots/:id/start`
- `stopBot` -> `POST /bots/:id/stop`

Rules:
- After mutations, invalidate relevant queries.

Acceptance:
- Start/Stop updates status in UI without refresh.

---

### 4.4 Forms & Validation
Use zod schemas:
- Create bot: `name` required, `token` required
- Update bot: `name` optional, `token` optional

UX rules:
- Do not show full token ever.
- Show `tokenMasked` and an optional field “Replace token”.

Acceptance:
- Validation errors display using shadcn Form components.

---

### 4.5 Styling & Layout
- `src/components/AppLayout.tsx`
  - top bar: “Telegram Bot Manager”
  - content container

Use shadcn:
- Button, Input, Dialog, Card, Badge, Table, Tabs (optional), Toast/Sonner

Acceptance:
- UI is clean, functional, minimal.

---

### 4.6 Frontend Tests (Optional for MVP)
- Minimal: unit test for `api.ts` helpers (if desired)
- Otherwise skip for speed

---

### 4.7 Frontend Deliverables Checklist
- [ ] shadcn/ui + Tailwind configured
- [ ] Bots list page working
- [ ] Create/update/delete bot working
- [ ] Start/stop working
- [ ] Updates list renders and expands payload JSON
- [ ] `.env.example` included
- [ ] README with run steps

---

## 5) README Content Requirements (Both Repos)

### Backend README must include:
- Prereqs: Node version, Postgres
- Setup:
  - copy `.env.example` -> `.env`
  - set `DATABASE_URL`
  - install deps, prisma generate, run server
- How to run migrations (mention user will do it)
- Swagger URL `/docs`
- Common troubleshooting:
  - invalid telegram token
  - CORS origin mismatch

### Frontend README must include:
- Setup:
  - copy `.env.example` -> `.env`
  - set `VITE_API_URL`
  - install deps, run dev server

---

## 6) Acceptance Criteria (End-to-End)

1. Start backend (`localhost:3001`) and frontend (`localhost:5173`)
2. In UI, create a bot with a valid Telegram token
3. Bot appears in list with `STOPPED`
4. Click Start -> status becomes `RUNNING`
5. Send a message to the bot in Telegram
6. Open bot detail page -> see update appear in updates list
7. Click Stop -> status becomes `STOPPED`
8. Send another message -> no new updates are recorded while stopped

---

## 7) Suggested Commit Plan (For Codex)

### Backend commits
1. `chore: scaffold nest app + env validation`
2. `chore: add prisma schema + init migration`
3. `feat: bots CRUD endpoints + token masking`
4. `feat: polling service start/stop with telegraf`
5. `feat: updates persistence + read endpoints`
6. `docs: swagger + readme`
7. `test: basic unit/e2e`

### Frontend commits
1. `chore: scaffold vite react + tailwind + shadcn`
2. `feat: routing + layout`
3. `feat: bots list + create dialog`
4. `feat: bot detail + start/stop + update form`
5. `feat: updates list viewer`
6. `docs: readme`

---

## 8) Future Enhancements (After MVP)
- Encrypt tokens at rest (KMS or libsodium)
- Auth (admin login)
- “Send message” / broadcast tool
- Commands + scenarios builder
- Webhook mode
- Worker/queue for heavy processing
- Pagination + search for updates
- Export updates to JSON/CSV

