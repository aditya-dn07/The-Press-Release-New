# The Press Release

Organisations publish press releases; an admin reviews them; the public reads them.
Docs: [PRD](docs/PRD.md) (what and why) · [TRD](docs/TRD.md) (how).

Two apps: `backend/` (Express + Prisma, port 4000) and `frontend/` (Next.js, port 3000), one PostgreSQL database (Neon).

## Fresh-machine setup

Needs Node.js 22 or newer and a PostgreSQL database (a Neon dev branch is easiest; use its **direct**, non-pooled connection string).

```bash
# Backend
cd backend
npm install
cp .env.example .env        # then set DATABASE_URL, JWT_SECRET (32+ random characters), ADMIN_EMAIL and ADMIN_PASSWORD
npx prisma migrate deploy   # create the tables
npm run seed                # country, industries, regions, admin user
npm run seed:demo           # optional: 12 fictional demo releases (shown when SHOW_DEMO_CONTENT=true)
npm run dev                 # http://localhost:4000/api/health

# Frontend (second terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev                 # http://localhost:3000
```

**Admin login.** The single admin account comes only from `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 10 characters) in `backend/.env`. Every backend start (and `npm run seed`) creates the admin or updates its email and password to match, so to change the admin login, edit `.env` and restart the backend. There is no admin sign-up, and the admin password cannot be changed on the account page.

Generate a `JWT_SECRET` with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
If a required variable is missing or still a placeholder, the backend prints which one and exits.

## Scripts (both apps)

`npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm run format`

Backend only: `npm run db:migrate` (create a migration after editing `prisma/schema.prisma`) · `npm run db:deploy` · `npm run seed` · `npm run seed:demo` · `npm test`

Frontend only: `npm run test:e2e` (Playwright, see below)

## Tests (backend)

Tests wipe their database, so they use a separate Neon branch (for example `test`). Create `backend/.env.test` with:

```
DATABASE_URL=<your Neon test branch's direct URL>
```

Then run `npm test` in `backend/`. It applies migrations to that database first and refuses to run if the URL matches `.env`, unless `.env.test` also contains `ALLOW_TEST_DB_WIPE=true` (currently set: tests share the dev database). The test setup re-creates the admin from `.env` after wiping users, so the admin can still log in after a test run (demo releases need `npm run seed:demo` again).

Email: `MAIL_TRANSPORT=console` prints emails (with their links) in the backend terminal; `brevo` sends them for real.

## End-to-end tests (frontend)

With both apps running and the seed applied, run `npm run test:e2e` in `frontend/`. It uses the installed Microsoft Edge (`PLAYWRIGHT_CHANNEL=chrome` for Chrome) and reads the admin login from `backend/.env` (or `E2E_ADMIN_EMAIL` / `E2E_ADMIN_PASSWORD`).

- `e2e/journey.spec.ts`: the full Phase 1 journey (publisher registers, admin verifies, publisher writes and submits a release with formatted text and an uploaded image, admin rejects then approves, the release is found in archive search, a reader saves it, admin unpublishes). It uploads a real image, so Cloudinary must be configured.
- `e2e/ui-audit.spec.ts`: every page at 360, 390, 768 and 1280 px with an accessibility scan (axe), a sideways-scroll check and a tap-target report. Screenshots go to `test-results/ui/`.

If port 3000 is taken, run the frontend with `npm run dev -- --port 3001`, start the backend with `FRONTEND_URL=http://localhost:3001`, and set `E2E_BASE_URL=http://localhost:3001`. Registration is limited to 5 per hour per IP even locally; restart the backend to reset it between repeated runs.
