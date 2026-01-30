# Telegram Bot Manager Web

React + Vite frontend for the Telegram Bot Manager API. Manage bots, start/stop polling, and inspect recent updates.

## Stack
- Vite + React + TypeScript
- React Router
- TanStack Query
- Tailwind + custom UI tokens
- react-hook-form + zod

## Setup
1. Copy env: `cp .env.example .env` and set `VITE_API_URL` (default `http://localhost:3001`).
2. Install deps: `pnpm install`
3. Run dev server: `pnpm dev` (app on `http://localhost:5173`)

## Scripts
- `pnpm dev` – start dev server
- `pnpm build` – production build
- `pnpm preview` – preview production build

## Notes
- Auth is email/password. Register at `/register`, then sign in at `/login`.
- API tokens are never shown in the UI; only masked values from the backend.
- If you hit CORS issues, align `VITE_API_URL` here with `CORS_ORIGIN` on the API.
- Bonus panels: join challenge settings, anti-spam thresholds, announcements scheduler, chat/member explorer.
