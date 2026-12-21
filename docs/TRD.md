# The Press Release: Technical Requirements Document (TRD)

Version 0.2 · 19 December 2026 · Status: draft for owner review

Changes in 0.2: email provider changed from Resend to Brevo; design tokens added (4.4); M0 marked done; implementation notes from M0 added (section 19).
Companion document: [PRD.md](PRD.md) (what is built and why)

---

## 1. Principles

These decisions exist because the previous version of this project became too complex to run. Every technical choice below follows them.

1. **Two apps, one database.** `frontend/` (Next.js) and `backend/` (Express). Nothing else to run in Phase 1: no Redis, no queue worker, no Docker requirement.
2. **Boring and common.** Popular libraries with plain defaults. A new developer should understand any file in a few minutes.
3. **Few dependencies.** Add a package only when writing it ourselves would be clearly worse.
4. **Every setting is an environment variable with an example.** No hidden machine-specific setup.
5. **One way to do each thing.** One validation library, one ORM, one auth method, one email function.
6. **Small documentation set:** README, PRD, TRD, API. No per-phase or per-PR documents.

## 2. Technology stack

| Area | Choice | Notes |
|---|---|---|
| Runtime | **Node.js 22 LTS** | Pin in `.nvmrc` and `engines` as `>=22` (not an exact patch version) |
| Frontend | **Next.js** (current stable, App Router), React, TypeScript | UI only; no database access |
| Styling | **Tailwind CSS** | One global stylesheet plus utility classes; no per-page CSS files |
| Backend | **Express** (JavaScript or TypeScript, see note) | REST JSON API |
| ORM and migrations | **Prisma** (current stable) | Schema is the source of truth |
| Database | **PostgreSQL** | Neon in hosting; local Postgres or a Neon dev branch for development |
| Auth | Email and password, **bcryptjs**, **JWT in an httpOnly cookie** | No third-party auth service |
| Validation | **Zod** | Shared by every route |
| Rich text | **Tiptap** in the browser; JSON stored in the database | Server validates and sanitises (section 8) |
| Images | **Cloudinary** (upload through the backend) | Free tier is enough for Phase 1 |
| Email | **Brevo** (transactional email API, called with plain `fetch`, no SDK) | `console` transport in development |
| Security helpers | `helmet`, `cors` (strict), `express-rate-limit`, `cookie-parser` | |
| Tests | **Vitest** and **Supertest** (backend), **Playwright** (a few smoke tests) | |
| Lint and format | ESLint and Prettier in both apps | |
| Hosting | Vercel (frontend), Render (backend), Neon (database) | |

**Language note:** the backend should be written in **TypeScript** as well, so Prisma types flow end to end. If the team prefers plain JavaScript, everything in this document still applies except file extensions.

**Explicitly not used in Phase 1:** NestJS, Redis, BullMQ, Argon2 (native build issues; bcryptjs is pure JavaScript), Sharp, ProseMirror packages directly, MFA libraries, custom server entry files or proxy middleware, Docker as a requirement.

## 3. Repository layout

```
press-release/
├── README.md                  # fresh-machine setup, 10 to 20 lines of commands
├── .gitignore
├── .nvmrc                     # 22
├── docs/
│   ├── PRD.md
│   ├── TRD.md
│   └── API.md                 # endpoint reference (written during M2 to M4)
│
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts            # industries, regions, admin sync (7.5)
│   ├── seed-data/
│   │   ├── taxonomy.ts        # industries and regions
│   │   └── demo-releases.ts   # copied from the old project's sample releases
│   ├── src/
│   │   ├── server.ts          # starts the HTTP server
│   │   ├── app.ts             # Express app: middleware, routes, error handler
│   │   ├── config/
│   │   │   ├── env.ts         # reads and validates environment variables
│   │   │   └── limits.ts      # title, summary, body, image limits (one place)
│   │   ├── db/prisma.ts
│   │   ├── middleware/
│   │   │   ├── auth.ts        # loadUser, requireAuth, requireRole
│   │   │   ├── origin.ts      # checks Origin header on state-changing requests
│   │   │   ├── rateLimit.ts
│   │   │   ├── validate.ts    # Zod body/query/params helper
│   │   │   └── error.ts       # one error format
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── me.routes.ts          # profile and shortlist
│   │   │   ├── public.routes.ts
│   │   │   ├── publisher.routes.ts   # organisation and own releases
│   │   │   ├── admin.routes.ts
│   │   │   ├── upload.routes.ts
│   │   │   └── contact.routes.ts
│   │   ├── services/
│   │   │   ├── auth.service.ts
│   │   │   ├── release.service.ts    # create, update, status transitions
│   │   │   ├── richtext.service.ts   # validate JSON, render HTML, extract text
│   │   │   ├── email.service.ts
│   │   │   ├── image.service.ts
│   │   │   └── slug.ts
│   │   └── validators/        # Zod schemas, one file per area
│   └── test/                  # *.test.ts
│
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── next.config.mjs        # rewrites /api/* to the backend
    ├── .env.example
    ├── public/assets/         # logo, favicon, demo images (from old project)
    └── src/
        ├── proxy.ts           # redirects logged-out visitors to the right portal login
        ├── app/
        │   ├── layout.tsx
        │   ├── globals.css
        │   ├── page.tsx                       # homepage
        │   ├── releases/page.tsx              # archive
        │   ├── releases/[organisation]/[slug]/page.tsx  # release page
        │   ├── shortlist/page.tsx
        │   ├── login/page.tsx
        │   ├── register/page.tsx
        │   ├── verify-email/page.tsx
        │   ├── forgot-password/page.tsx
        │   ├── reset-password/page.tsx
        │   ├── account/page.tsx               # profile and password
        │   ├── dashboard/                     # publisher
        │   │   ├── page.tsx                   # my releases
        │   │   ├── organisation/page.tsx
        │   │   ├── releases/new/page.tsx
        │   │   └── releases/[ref]/edit/page.tsx   # ref = {title-slug}-{code}
        │   ├── admin/
        │   │   ├── page.tsx                   # review queue
        │   │   ├── releases/[ref]/page.tsx    # review page
        │   │   └── organisations/page.tsx
        │   ├── how-it-works/page.tsx
        │   ├── why-us/page.tsx
        │   ├── faqs/page.tsx
        │   ├── pricing/page.tsx
        │   ├── editorial-guidelines/page.tsx
        │   ├── about/page.tsx
        │   ├── contact/page.tsx
        │   ├── terms/page.tsx
        │   ├── privacy/page.tsx
        │   ├── sitemap.ts
        │   └── robots.ts
        ├── components/        # Header, Footer, ReleaseCard, ReleaseForm,
        │                      # RichTextEditor, RichTextView, Filters,
        │                      # SaveButton, ImageUpload, Pagination;
        │                      # design-system pieces (4.4): Button, Badge
        │                      # (release status), Card, Field, Eyebrow, AccentBar
        ├── content/           # static page text (typed objects or markdown)
        └── lib/
            ├── api.ts         # fetch helper (server and browser)
            ├── auth.ts        # getCurrentUser() for server components
            └── config.ts      # site name, country, timezone, locale
```

Target size: about 70 source files in total (the earlier version had over 300).

## 4. Runtime architecture

```
Browser ──► Vercel (Next.js) ──rewrite /api/*──► Render (Express) ──► Neon (Postgres)
                │                                      │
                └── server components call the         ├──► Cloudinary (images)
                    backend directly (API_URL)         └──► Brevo (email)
```

### 4.1 One origin for the browser
`next.config.mjs` rewrites `/api/:path*` to `${API_URL}/api/:path*`. The browser only ever talks to the frontend origin, so there is **no CORS problem and no cross-site cookie problem**, locally or in production. The backend still has CORS configured (allow only `FRONTEND_URL`) as a safety net.

### 4.2 Server components
Public pages are server-rendered. They call the backend directly using `API_URL` and the `revalidate` option (60 seconds for lists, 300 for release pages). Pages for logged-in users forward the incoming `cookie` header to the backend. Because Render's free tier sleeps, the API helper uses a 30 second timeout and the UI shows a "waking up" state (PRD FR-14).

### 4.3 Local ports
Backend `http://localhost:4000`, frontend `http://localhost:3000`.

### 4.4 Design tokens
The brand in PRD section 4.8 is implemented once, as Tailwind v4 theme tokens in the `@theme` block of `frontend/src/app/globals.css`. Components use the generated utilities (`bg-navy`, `text-charcoal`, `border-line`, `font-serif` and so on); hex values and arbitrary values such as `text-[#123456]` are not used anywhere else.

| Token | Value | Utility examples |
|---|---|---|
| `--color-navy` | `#001E50` | `bg-navy`, `text-navy` |
| `--color-navy-dark` | `#00143A` | `hover:bg-navy-dark` |
| `--color-brand` | `#0046B6` | `text-brand`, `bg-brand`, focus ring |
| `--color-brand-dark` | `#003A99` | `hover:text-brand-dark` |
| `--color-brand-tint` | `#E6EEFB` | `bg-brand-tint` |
| `--color-charcoal` | `#393A3C` | `text-charcoal` (body default) |
| `--color-muted` | `#5B5E63` | `text-muted` |
| `--color-line` | `#D9DEE7` | `border-line` |
| `--color-surface` | `#F5F7FA` | `bg-surface` |
| `--color-success` / `--color-warning` / `--color-danger` | `#1B7F4B` / `#A15C00` / `#B42318` | status badges only |
| `--font-serif` | Source Serif 4 | headlines, release titles |
| `--font-sans` | Public Sans | everything else (body default) |
| `--radius-card` | 8 px | `rounded-card` |

Fonts are loaded with `next/font/google` in `layout.tsx` (self-hosted at build time, no runtime request to Google) and exposed as CSS variables that the `@theme` fonts point to.

Shared UI components in `frontend/src/components/`: `Button` (primary navy, secondary brand-blue outline, danger), `Badge` (release status), `Card`, `Field` and `Input`, `Eyebrow` (small uppercase label), `AccentBar` (the blue bar from the logo), alongside `Header` and `Footer`. Pages compose these and do not add their own colours.

Focus: a global `:focus-visible` rule draws a 2 px `brand` outline with a 2 px offset; inside navy areas (`.on-navy`) the outline is white.

## 5. Environment variables

### `backend/.env.example`
```
NODE_ENV=development
PORT=4000
FRONTEND_URL=http://localhost:3000
DATABASE_URL=postgresql://user:password@localhost:5432/press_release
JWT_SECRET=change_me_to_a_long_random_string   # at least 32 characters
COOKIE_SECURE=false                            # true in production

MAIL_TRANSPORT=console                         # console | brevo
BREVO_API_KEY=                                 # required when MAIL_TRANSPORT=brevo
MAIL_FROM_EMAIL=no-reply@example.com           # must be a verified sender in Brevo
MAIL_FROM_NAME="The Press Release"
CONTACT_RECIPIENT=owner@example.com

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

ADMIN_EMAIL=admin@example.com                  # the one admin login, synced on every start (7.5)
ADMIN_PASSWORD=change_me_please_123            # at least 10 characters, or the backend will not start
SHOW_DEMO_CONTENT=true                         # false in production unless wanted
```

### `frontend/.env.example`
```
API_URL=http://localhost:4000                  # server-side only, never NEXT_PUBLIC
SITE_URL=http://localhost:3000                 # canonical links and sitemap
```

`env.ts` validates variables with Zod at start-up and exits with a plain-English message if anything is missing or still a placeholder. This is what prevents the "it does not start and I do not know why" problem.

## 6. Data model

Prisma schema outline (field types simplified). All ids are UUIDs. All timestamps are stored in UTC.

```prisma
enum Role               { READER PUBLISHER ADMIN }
enum OrganisationStatus { PENDING VERIFIED SUSPENDED }
enum ReleaseStatus      { DRAFT PENDING PUBLISHED REJECTED WITHDRAWN }
enum ReviewDecision     { APPROVED REJECTED UNPUBLISHED }
enum TokenType          { VERIFY_EMAIL RESET_PASSWORD }

model User {
  id              String   @id @default(uuid())
  email           String   @unique          // stored lowercase
  passwordHash    String
  name            String
  role            Role
  emailVerifiedAt DateTime?
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
  organisation    Organisation?             // publishers only
  shortlist       Shortlist[]
  tokens          EmailToken[]
}

model Organisation {
  id          String   @id @default(uuid())
  ownerId     String   @unique
  owner       User     @relation(fields: [ownerId], references: [id])
  name        String
  slug        String   @unique
  website     String?
  description String?
  logoUrl     String?
  boilerplate String?
  contactName String?
  contactEmail String?
  contactPhone String?
  status      OrganisationStatus @default(PENDING)
  countryCode String   @default("NZ")
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  releases    Release[]
}

model Country  { code String @id  name String  regions Region[] }   // NZ only at launch
model Region   { id String @id @default(uuid())
                 countryCode String  country Country @relation(fields:[countryCode], references:[code])
                 name String  slug String  sortOrder Int
                 @@unique([countryCode, slug]) }                   // includes a "National" row
model Industry { id String @id @default(uuid())  name String  slug String @unique  sortOrder Int }

model Release {
  id             String   @id @default(uuid())
  slug           String?                    // public title slug, set on first publication, never changes; null for never-published drafts
  code           String   @unique           // 8 characters, used in dashboard and admin addresses
  legacySlug     String?                    // the pre-December 2026 slug, for the 301 from /releases/{slug}
  organisationId String
  organisation   Organisation @relation(fields:[organisationId], references:[id])
  status         ReleaseStatus @default(DRAFT)

  title          String
  summary        String
  bodyJson       Json                       // Tiptap document (source of truth)
  bodyHtml       String                     // sanitised HTML, derived on save
  bodyText       String                     // plain text, derived on save (search, word count)
  wordCount      Int
  byline         String?
  city           String?
  boilerplate    String?
  contactName    String
  contactEmail   String
  contactPhone   String?

  coverImageUrl      String?
  coverImagePublicId String?
  coverImageAlt      String?

  industryId     String
  regionId       String
  countryCode    String   @default("NZ")

  featured       Boolean  @default(false)
  featuredAt     DateTime?
  isDemo         Boolean  @default(false)

  submittedAt    DateTime?
  publishedAt    DateTime?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  reviews        ReleaseReview[]
  // @@unique([organisationId, slug]), @@index([legacySlug])
  shortlistedBy  Shortlist[]

  @@index([status, publishedAt(sort: Desc)])
  @@index([organisationId, status])
  @@index([industryId, status])
  @@index([regionId, status])
}

model ReleaseReview {            // permanent decision history
  id         String   @id @default(uuid())
  releaseId  String
  reviewerId String
  decision   ReviewDecision
  reason     String?
  createdAt  DateTime @default(now())
}

model Shortlist {
  userId     String
  releaseId  String
  createdAt  DateTime @default(now())
  @@id([userId, releaseId])
}

model EmailToken {               // verify email and reset password
  id        String   @id @default(uuid())
  userId    String
  type      TokenType
  tokenHash String   @unique     // SHA-256 of the random token; the raw token is only in the email
  expiresAt DateTime
  usedAt    DateTime?
}
```

Notes:
- One industry and one region per release in Phase 1. Many-to-many is a Phase 2 migration.
- `bodyHtml` and `bodyText` are never accepted from clients. They are always derived from `bodyJson` on the server.
- A database migration is created for every schema change. Migrations are committed. `prisma migrate reset` is only ever run on local databases.
- Public queries must always filter `status = PUBLISHED`, `organisation.status = VERIFIED`, and (unless `SHOW_DEMO_CONTENT=true`) `isDemo = false`. This lives in one helper, `publicReleaseWhere()`, and nowhere else.

## 7. Authentication and authorisation

### 7.1 Sessions
- Register: validate, lowercase the email, hash the password with **bcryptjs (cost 12)**, create the user (and the organisation for publishers) in one transaction, send the verification email.
- Login: constant-time comparison; the same error message for unknown email and wrong password. The body names the **portal** (`reader`, `publisher`, `admin`). Only after the password is verified is the role compared with the portal: a reader or publisher on the other portal gets `403 WRONG_PORTAL` naming the right one; the admin portal, and the admin account on any other portal, always get the generic `401 INVALID_CREDENTIALS`. No cookie is set on a mismatch.
- On success the server sets a cookie `tpr_session` containing a signed JWT (HS256) with `sub` (user id) and `exp` (7 days).
  Cookie attributes: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `COOKIE_SECURE=true`.
- `loadUser` middleware runs on every request: verifies the JWT, loads the user from the database (so role changes and suspensions apply immediately), and attaches `req.user`.
- Logout clears the cookie. (Server-side token revocation is a Phase 2 item; the 7-day expiry limits exposure.)

### 7.2 Passwords and tokens
- Minimum 10 characters, maximum 128.
- Verification and reset tokens: 32 random bytes, base64url, stored only as SHA-256 hashes, single use, expiry 24 hours (verify) and 1 hour (reset). Reset invalidates other outstanding reset tokens.
- Forgot-password always returns the same response whether or not the email exists.

### 7.3 Authorisation rules (enforced in the backend, never only in the UI)

| Action | Rule |
|---|---|
| Public routes | No login needed |
| Shortlist, account | Any logged-in user |
| Organisation and release routes | Role `PUBLISHER`, and the record must belong to `req.user`'s organisation |
| Submit release | Publisher, email verified, organisation `VERIFIED`, release `DRAFT` |
| Admin routes | Role `ADMIN` |
| Edit release | Owner, status `DRAFT` or `REJECTED` only |

A publisher requesting another organisation's release gets **404** (not 403) so existence is not leaked.

### 7.4 Request protection
- **CSRF:** `SameSite=Lax` cookies plus an `origin` middleware that rejects any `POST`, `PUT`, `PATCH` or `DELETE` whose `Origin` header is present and is not `FRONTEND_URL`. All state changes use these methods, never `GET`.
- **Rate limits** (per IP, plus per email where relevant): login 10 per 15 minutes, and the admin portal also 5 per 15 minutes; register 5 per hour; forgot-password 5 per hour; contact 5 per hour; uploads 30 per hour per user; general API 300 per minute.
- `helmet` defaults; `x-powered-by` disabled; JSON body limit 1 MB (rich text bodies are well under this); `trust proxy` set correctly for Render.

### 7.5 The admin account
- There is exactly one admin, and its login comes only from `backend/.env`: `ADMIN_EMAIL` and `ADMIN_PASSWORD` (10 to 128 characters).
- `env.ts` refuses to start, with a plain-English line for each problem, if either is missing, the email is not an email address, or the password is too short, too long or still the example value. Nothing fails silently.
- `services/admin-account.ts` exports `syncAdminAccount()`, called on **every backend start** (before the server listens), by **`npm run seed`**, and by the **test setup** (after each wipe of users and once more when every test file ends):
  - no admin row: create it (name "Administrator", email marked verified);
  - an admin row exists (the one with the `.env` email, otherwise the oldest admin): update its email and, if the password no longer matches, its bcrypt hash; mark the email verified. The row keeps its id, so its review history stays attached;
  - any other row with the `ADMIN` role is changed to `READER`, so only one admin exists;
  - if `ADMIN_EMAIL` belongs to a reader or publisher, start-up stops with a message: an existing account is never turned into the admin.
  Changing `.env` and restarting the backend therefore changes the admin login. The password is never logged; start-up prints only "Admin account … created / updated / matches backend/.env".
- No API creates or promotes an admin: register accepts only `READER` and `PUBLISHER`, and no route changes a role. `POST /me/password` returns `403 ADMIN_PASSWORD_MANAGED` for the admin, forgot-password sends no link for the admin (same response as for an unknown email) and a reset token belonging to the admin is refused. The account page shows the admin a note instead of the change-password form.

## 8. Rich text

### 8.1 Allowed content
Exactly the set in PRD section 6.2: paragraph, bold, italic, heading levels 2 and 3, bullet list, ordered list, blockquote, link, image with alt and optional caption, horizontal rule.

### 8.2 Flow
1. **Browser:** Tiptap editor (StarterKit configured to the allowed set, plus Link and a small custom Image node). The editor outputs JSON.
2. **Save request:** the client sends `bodyJson` only.
3. **Server (`richtext.service.ts`):**
   1. Build the ProseMirror schema from the same Tiptap extension list and call `schema.nodeFromJSON(json).check()`. Reject anything that is not valid for the schema (unknown node types, marks, attributes).
   2. Enforce extra rules: links only `http`, `https`, `mailto`; images only from the Cloudinary account's domain; every image has non-empty alt text; maximum document depth and node count.
   3. Render **HTML** with `generateHTML` from `@tiptap/html`, then pass through `sanitize-html` with a strict allow-list as a second layer. Add `rel="noopener noreferrer nofollow"` and `target="_blank"` to external links.
   4. Extract **plain text** and **word count** from the same document.
   5. Store `bodyJson`, `bodyHtml`, `bodyText`, `wordCount`.
4. **Public page:** renders the stored `bodyHtml` with a typographic stylesheet (`.prose`). Only server-generated, sanitised HTML is ever inserted into the page.
5. **Editor for later edits** loads `bodyJson`.

The extension list lives in a small shared file copied into both apps. A backend test loads the frontend copy and fails if the two differ. (If the team later adds an npm workspace, this becomes a shared package.)

### 8.3 Pasting
The editor strips unsupported formatting on paste (Tiptap handles this through the schema).

## 9. Images

- `POST /api/uploads/image` (publisher only): multipart with one file field, handled by `multer` in memory.
- Validation: MIME type and file signature must be JPEG, PNG or WebP; maximum 5 MB (from `limits.ts`); maximum 6000 px on the longest side.
- Upload to Cloudinary into a folder per organisation, with transformation presets (card 800 px, hero 1600 px) generated on delivery. Response: `{ url, publicId, width, height }`.
- Alt text is entered in the UI and stored with the cover image fields or inside the body image node. The API refuses to save a release with an image and empty alt text.
- Phase 1 does not delete Cloudinary assets when releases are removed (a clean-up job is Phase 2).

## 10. Email

`email.service.ts` exposes one function per message: `sendVerifyEmail`, `sendResetPassword`, `sendReleaseApproved`, `sendReleaseRejected`, `sendOrganisationVerified`, `sendContactMessage`.

- `MAIL_TRANSPORT=console` prints the email (including the link) to the backend terminal, so development needs no provider.
- `MAIL_TRANSPORT=brevo` sends through Brevo's transactional email API. No SDK: one plain `fetch` call in `email.service.ts`:
  - `POST https://api.brevo.com/v3/smtp/email`
  - Headers: `api-key: ${BREVO_API_KEY}`, `content-type: application/json`, `accept: application/json`
  - Body: `{ "sender": { "email": MAIL_FROM_EMAIL, "name": MAIL_FROM_NAME }, "to": [{ "email": "...", "name": "..." }], "subject": "...", "htmlContent": "...", "textContent": "..." }`
  - 10 second timeout (`AbortSignal.timeout(10_000)`); a non-2xx response or timeout counts as a failed send.
- A failed send is logged and the user action still succeeds, except password reset and verification, which tell the user to try again.
- `env.ts` requires `BREVO_API_KEY`, `MAIL_FROM_EMAIL` and `MAIL_FROM_NAME` only when `MAIL_TRANSPORT=brevo`.
- Templates are simple HTML strings with a plain-text alternative, no template engine.
- Before launch, the sender address (`MAIL_FROM_EMAIL`) must be a verified sender in Brevo, ideally on an authenticated domain (SPF/DKIM) for good delivery (PRD section 11, item 5).

## 11. Search, filtering and pagination

`GET /api/public/releases` query parameters:

| Param | Meaning |
|---|---|
| `q` | Search text; matches title, summary and `bodyText` (case-insensitive, Prisma `contains`) |
| `industry` | Industry slug |
| `region` | Region slug |
| `from`, `to` | Dates (`YYYY-MM-DD`) applied to `publishedAt` in the site timezone |
| `sort` | `newest` (default) or `oldest` |
| `page`, `pageSize` | Default 1 and 12; `pageSize` capped at 50 |

Response: `{ items, page, pageSize, total, totalPages }`.

Phase 1 uses `contains` queries, which is fine for thousands of releases. When volume grows, add a `pg_trgm` or full-text index in a migration; the API does not change.

## 12. API summary

All paths are prefixed `/api`. Errors always have the shape `{ "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "fields": { "title": "Too short" } } }` with a correct HTTP status. Full request and response examples go in `docs/API.md` as each milestone completes.

**Auth and account**
- `POST /auth/register/reader`, `POST /auth/register/publisher`, `POST /auth/login` (`portal`), `POST /auth/logout`, `GET /auth/me`
- `POST /auth/verify-email`, `POST /auth/resend-verification`
- `POST /auth/forgot-password`, `POST /auth/reset-password`
- `PATCH /me` (name), `POST /me/password`

**Public**
- `GET /public/releases`, `GET /public/releases/:organisation/:slug` (includes related releases), `GET /public/legacy-releases/:slug` (old address lookup for the 301)
- `GET /public/featured`, `GET /public/taxonomy` (industries and regions)
- `POST /contact`
- `GET /health`

**Reader shortlist (logged in)**
- `GET /me/shortlist`, `PUT /me/shortlist/:releaseId`, `DELETE /me/shortlist/:releaseId`

**Publisher**
- `GET /organisation`, `PATCH /organisation`
- `GET /releases` (own, filter by `status`), `POST /releases`
- `GET /releases/:ref`, `PATCH /releases/:ref`, `DELETE /releases/:ref` (draft only)
- `POST /releases/:ref/submit`, `POST /releases/:ref/duplicate`
- `:ref` is `{title-slug}-{code}`, a bare code, or the id; only the code is used for the lookup
- `POST /uploads/image`

**Admin**
- `GET /admin/releases?status=PENDING`, `GET /admin/releases/:ref`
- `POST /admin/releases/:ref/approve`, `POST /admin/releases/:ref/reject` (`{ reason }`)
- `POST /admin/releases/:ref/unpublish` (`{ reason }`), `POST /admin/releases/:ref/feature` (`{ featured }`)
- `GET /admin/organisations?status=`, `POST /admin/organisations/:id/verify`, `/suspend`, `/reactivate`

### Status transitions
Implemented in one function in `release.service.ts` with an explicit table of allowed transitions. Every route that changes status calls it, so the rules in PRD section 5 cannot be bypassed.

| From | To | Who |
|---|---|---|
| (new) | DRAFT | Publisher |
| DRAFT | PENDING | Publisher (with checks) |
| PENDING | PUBLISHED | Admin |
| PENDING | REJECTED | Admin (reason) |
| REJECTED | DRAFT | Publisher (on edit) |
| PUBLISHED | WITHDRAWN | Admin (reason) |

Each approve, reject and unpublish writes a `ReleaseReview` row and sends the matching email in the same request.

## 13. Static content and demo data from the earlier project

Source: the archive `The-Press-Release-main.zip`. Content is copied (text and images), not code.

| Need | Source in the archive | Destination |
|---|---|---|
| How it works | `frontend/src/app/how-it-works/page.tsx` (text lives inside the `Original()` JSX component) | `frontend/src/content/how-it-works.ts` |
| Why us | `frontend/src/app/why-us/page.tsx` | `content/why-us.ts` |
| FAQs (groups of question and answer) | `frontend/src/app/faqs/page.tsx` | `content/faqs.ts` |
| Pricing | `frontend/src/app/pricing/page.tsx` has only a "Details coming soon" message; no plans exist | `content/pricing.ts` (same "coming soon" text) |
| About | No source page | Written new by the owner |
| Editorial guidelines | `frontend/src/app/editorial-guidelines/page.tsx` | `content/editorial-guidelines.ts` |
| Terms and Privacy | `frontend/src/app/terms/page.tsx`, `privacy/page.tsx` | `content/terms.ts`, `privacy.ts` (review before launch) |
| Homepage copy | `frontend/src/app/page.tsx` | Homepage component |
| Demo releases (title, summary, category, body, image) | `frontend/src/lib/sample-releases.ts` | `backend/seed-data/demo-releases.ts` |
| Logo, favicon, sample images | `frontend/public/assets/` | `frontend/public/assets/` |

Conversion notes:
- In the archive, each static page wraps its text in a `ManagedPage` component (a database-backed CMS override) and keeps the original text inside the page's JSX. Only the **text and headings** are copied. The wrapper, CMS code and the many page-specific CSS files are **not** copied.
- The archive stores release bodies as Markdown-like text with `##` headings. The seed script converts those into Tiptap JSON so demo releases go through the same save path as real ones.
- Archive categories become our industries. The archive's own taxonomy is placeholder data, so the lists in PRD sections 6.3 and 6.4 replace it.
- Copy that makes factual or legal claims (pricing limits, "why us" statements, Terms, Privacy) is reviewed by the owner before launch. The old project tracked these in a "copy claims register"; Phase 1 uses a simple checklist in the pull request instead.

## 14. Hosting and deployment

| Piece | Service | Settings |
|---|---|---|
| Database | Neon (free) | One project, branches `main` (production) and `dev`. Use the pooled connection string for the app and the direct one for migrations if Prisma requires it |
| Backend | Render web service | Root `backend/`. Build: `npm ci --include=dev && npx prisma generate && npm run build`. Start: `npx prisma migrate deploy && node dist/server.js`. Health check `/api/health`. Environment variables as in section 5 with `NODE_ENV=production`, `COOKIE_SECURE=true`, `MAIL_TRANSPORT=brevo` |
| Frontend | Vercel | Root `frontend/`. `API_URL` set to the Render URL. `SITE_URL` set to the public domain |
| Images | Cloudinary | Folder per organisation |
| Email | Brevo | Verified sender (`MAIL_FROM_EMAIL`), authenticated domain recommended |

Notes:
- Render's free instances sleep after inactivity; the first request can take 30 to 60 seconds. The frontend handles this (section 4.2). A paid instance removes the delay and is recommended before real launch.
- The Render build needs enough memory to compile TypeScript. If the build runs out of memory, compile in the build command (not at start) as shown above.
- Seeding production: run `npm run seed` once from a trusted machine with production environment variables to create the taxonomy (the admin account is also created by every backend start from `ADMIN_EMAIL` and `ADMIN_PASSWORD`, section 7.5). Demo releases are seeded only when requested (`npm run seed:demo`).
- Deploys are triggered from GitHub pushes to `main`. A GitHub Action runs lint, type-check, build and tests on every pull request.

## 15. Testing

Minimum required before Phase 1 is accepted (PRD section 8):

- **Backend (Vitest and Supertest, against a test database):**
  - Register, verify, login, logout, reset password
  - Permission tests: a publisher cannot read or edit another organisation's release; a reader cannot reach publisher or admin routes; unverified organisations cannot submit
  - Every allowed and every forbidden status transition
  - Rich text: valid document accepted; script tags, unknown nodes, `javascript:` links and images from other domains rejected
  - Public queries never return non-published, suspended-organisation or demo (when disabled) releases
  - Shortlist add, remove, and listing after unpublish
- **Frontend (Playwright smoke tests):** the full journey in PRD section 8, item 2; archive filters update the URL; keyboard-only login.
- **Accessibility:** automated scan (axe) on home, archive, release page, login and editor.

## 16. Delivery plan (about 3 weeks)

Each milestone ends with a working, demonstrable state and its tests passing. Do not start the next milestone until the current one is demonstrated.

| # | Milestone | Covers | Done when |
|---|---|---|---|
| **M0** ✅ Done | Foundation (1 to 2 days) | Both apps scaffolded, Prisma connected to Neon, migrations and seed run, `/api/health` and rewrite working, env validation, README | A fresh clone runs both apps with the README; the frontend home page shows data from the backend |
| **M1** ✅ Done | Accounts (3 to 4 days) | FR-01 to FR-06, header with session state, route protection | Register, verify (link in terminal), login, logout, reset password all work; role routes protected; tests pass |
| **M2** ✅ Done | Publisher releases (4 to 5 days) | FR-30 to FR-37, rich text, images | A verified publisher creates a release with formatted text and images, saves a draft, and submits it; invalid bodies are rejected |
| **M3** ✅ Done | Admin review (3 days) | FR-40 to FR-46, emails | Admin approves and rejects; publisher sees status and reason and receives emails; unpublish works; history is recorded |
| **M4** ✅ Done | Public site (4 days) | FR-10 to FR-15 | Homepage, archive with filters and search, release page, SEO files, contact form |
| **M5** ✅ Done | Shortlist (1 to 2 days) | FR-20 to FR-23 | Save from cards and pages, login redirect round trip, shortlist page |
| **M6** ✅ Done locally (deploy: owner) | Content and launch (3 to 4 days) | Static pages, demo content, accessibility pass, deploy | All pages live with copied content; demo releases seeded; deployed on Vercel, Render and Neon; PRD section 8 checklist satisfied |

## 17. Working agreements

1. Work in small pull requests tied to a milestone and FR numbers.
2. No new dependency without a one-line reason in the pull request.
3. No new document files. Update the README, PRD, TRD or API reference instead.
4. If something is not in the PRD, it is not built in Phase 1. Add it to Phase 2 notes instead.
5. Keep components small and plain. If a file passes about 250 lines, split it.
6. Never commit secrets. Only `.env.example` files are committed.
7. When a bug is found, add a test that fails first, then fix it.

## 18. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Scope grows again | PRD section 10 and working agreement 4; milestones end with a demo |
| Rich text allows unsafe content | Schema validation, allow-list sanitiser, only server-rendered HTML shown, dedicated tests |
| Free hosting is slow after idle | "Waking up" UI state, documented, paid tier before launch |
| Email not delivered | Console transport for development; verified domain before launch; failures logged |
| Tiptap versions between apps drift | Shared extension file plus parity test |
| Legal text is wrong for the business | Owner and legal review before launch (PRD section 11) |
| Local setup fails on a new machine | Env validation with clear messages; single README; no Docker or Redis required |

## 19. Implementation notes from completed milestones

Decisions made while building, where this document was silent or the tools had moved on. Later milestones follow these.

### M0 Foundation (done, 19 December 2026)

**Prisma**
- **Prisma 7.10.1** (newest stable; npm's `latest` tag pointed at an 8.0 release candidate). Prisma 7 needs a driver adapter, so the backend also uses **`@prisma/adapter-pg`** and **`pg`**. `src/db/prisma.ts` creates `new PrismaClient({ adapter: new PrismaPg({ connectionString }) })`.
- Generator `prisma-client` writes the client to `backend/src/generated/prisma` (ESM, `.js` import extensions); it is git-ignored and regenerated by `postinstall`, `build` and `typecheck`.
- `backend/prisma.config.ts` holds the schema path, migrations path, seed command and datasource URL. It reads `process.env.DATABASE_URL` directly (not Prisma's `env()`), so `prisma generate` works in CI and builds without a database.
- The first migration (`20261219000000_init`) was generated with `prisma migrate diff --from-empty` and applied with `prisma migrate deploy`.

**Schema relations added to section 6.** The outline omitted the far side of several relations, so it would not validate. Added: `Release` → `Industry`, `Region`, `Country`; `Organisation` → `Country`; `ReleaseReview` → `Release` and reviewer `User` (`User.reviews`); `Shortlist` → `User` and `Release` (cascade on delete); `EmailToken` → `User` (cascade on delete). Indexes added on `ReleaseReview(releaseId)` and `EmailToken(userId, type)`. No fields or enums changed.

**Environment loading.** No `dotenv` package: `env.ts`, the seed and `prisma.config.ts` call Node's built-in `process.loadEnvFile(".env")` when the file exists. Hosted environments set real variables instead. Placeholder values (`change_me…`, `user:password@`) are rejected at start-up with a plain-English list.

**Dev tooling** (dev dependencies only): `tsx` runs the TypeScript dev server (`tsx watch`) and the seed; `typescript-eslint` and `eslint-config-prettier` for lint. The backend type-checks with `tsconfig.json` and builds `src/` only with `tsconfig.build.json` to `dist/server.js`.

**Database (Neon).** Use the **direct** (non-pooled) connection string for local development and migrations, ending in `?sslmode=verify-full&channel_binding=require`. With `sslmode=require`, `pg` prints a security warning because it now treats `require` as `verify-full`. A sleeping Neon compute can make the first connection fail with `P1001`; retry after a few seconds.

**Taxonomy.** Slugs are generated by `services/slug.ts` (macrons and apostrophes removed, e.g. `manawatu-whanganui`, `hawkes-bay`). The **"National"** region is sorted first (`sortOrder` 0), followed by the 16 regions north to south. The seed is safe to re-run and never changes an existing admin's password.

**Next.js 16**
- `agentRules: false` and `experimental.agentUpgrade: false` in `next.config.mjs` stop `next dev` from writing an `AGENTS.md` file (working agreement 3: no extra documents).
- The template's `cacheComponents` and `partialPrefetching` options were removed so the plain `fetch(..., { next: { revalidate } })` model in section 4.2 applies.
- Tailwind v4 is wired through `@tailwindcss/turbopack` (template default; no PostCSS config).
- `typecheck` runs `next typegen && tsc --noEmit` (route types such as `LayoutProps` are generated).
- If the backend is unreachable at build time, the home page renders the "waking up" message instead of failing the build.

**Port 3000 on Windows.** If another program is listening on `[::1]:3000` (for example the previous project's dev server), `http://localhost:3000` may reach that program instead of this frontend. Stop the other program, or use `http://127.0.0.1:3000`.

**Not yet switched to Brevo.** M0 was built with the 0.1 email variables, so `backend/.env.example` and `env.ts` still list `RESEND_API_KEY` and `MAIL_FROM`. Change them to the section 5 Brevo variables at the start of M1, before `email.service.ts` is written.

### M1 Accounts (done, 19 December 2026: 33 backend tests passing)

**Libraries added (TRD section 2 named the need, not the package):** `jsonwebtoken` (sign and verify the HS256 session JWT), `express-rate-limit` (section 7.4 limits), and for tests `vitest`, `supertest`, plus `vite@7` pinned (see the Windows note below).

**Brevo variables are now live in the backend.** `backend/.env.example` and `env.ts` use `MAIL_TRANSPORT=console|brevo`, `BREVO_API_KEY`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` (section 5). `email.service.ts` exposes `emailTransport.send` as an object so tests can capture emails. M1 implements `sendVerifyEmail` and `sendResetPassword`; the other four messages arrive with M3 and M4. With `MAIL_TRANSPORT=brevo`, every email really sends, including ones triggered while testing locally; use `console` for local demos (`MAIL_TRANSPORT=console npm run dev` overrides `.env` for one run).

**API behaviour decided in M1**
- `POST /auth/register` logs the user in straight away (sets the cookie) and returns `{ user, verificationEmailSent }`. Unverified users can log in; they cannot submit releases (enforced in M2). A duplicate email returns 409 `EMAIL_TAKEN`.
- `GET /auth/me` returns `200 { user: null }` when logged out (not 401), so the header can ask without producing errors.
- The user object returned everywhere is `{ id, email, name, role, emailVerified, organisation: { id, name, slug, status } | null }`.
- Publisher registration also creates the organisation (`PENDING`), with a unique slug (`kiwi-widgets-ltd`, then `-2`…), and fills the organisation's default media contact from the user. A website without `https://` is accepted and stored with it.
- A forgot-password request returns the same message whether or not the email exists. If the email provider fails for an existing account it returns 502 `EMAIL_FAILED` (TRD 10: reset and verification ask the user to retry).
- Token reuse, expiry and wrong token type all return 400 `INVALID_TOKEN`.

**Origin check in development.** `origin.ts` allows `FRONTEND_URL` and, outside production, its `localhost`/`127.0.0.1` twin, because the two spellings are the same machine (see the port 3000 note). Production allows `FRONTEND_URL` only. CORS uses the same list.

**Rate limits** are skipped when `NODE_ENV=test`. Before launch (M6), check `trust proxy`: requests arrive through Vercel's rewrite and Render's load balancer, so with `trust proxy = 1` every visitor may share Vercel's IP for per-IP limits. Set the hop count to match the real chain, or key limits on the forwarded client IP.

**Frontend**
- Next.js 16 renamed `middleware.ts` to **`proxy.ts`**: `frontend/src/proxy.ts` redirects `/account`, `/dashboard`, `/admin`, `/shortlist` to `/login?next=…` when no session cookie is present. Only same-site `next` paths are followed (`lib/redirect.ts`).
- The header learns the session in the browser (`SessionProvider` calls `/api/auth/me`), not by reading cookies during server rendering, which would make every public page dynamic and lose section 4.2's caching. Only logged-in pages such as `/account` read the session on the server (`lib/auth.ts`).
- Added shared components: `Notice` (info, success and error panels with text labels), `PasswordInput` (Show/Hide toggle), `FormShell`, `NavLinks` (marks the current page with `aria-current`), `SessionActions`, `VerifyBanner`, and inline SVG `icons.tsx`. `lib/useApiForm.ts` handles submit state, per-field server errors and focus on the first invalid field.
- UI audit with the `ui-ux-pro-max` skill (installed for the user, not in the repo): skip link, 44 px minimum targets, `cursor: pointer`, `touch-action: manipulation`, `prefers-reduced-motion`, `min-h-dvh`, SVG chevrons instead of text arrows.

**Tests currently run against the shared dev database** (`ALLOW_TEST_DB_WIPE=true` in `backend/.env.test`, owner's decision, 19 December 2026); move them to a separate Neon test branch before any real data exists, and remove that variable. After a test run, re-run `npm run seed` to restore the admin account.

**Tests.** `npm test` runs Vitest and Supertest against the database in `backend/.env.test` (intended to be a separate Neon `test` branch). The runner refuses to start if that URL is missing, still the placeholder, or the same as `.env`'s. It applies migrations first and wipes users between tests. Files run one at a time.

**Windows Smart App Control.** On the development PC, Windows Application Control blocks the unsigned native binary of `rolldown` (used by Vite 8 and therefore Vitest 5). The backend pins **Vitest 4 with Vite 7** (Rollup and esbuild binaries, which load). Do not switch the security setting off to work around it.

### M2 Publisher releases (done, 20 December 2026)

**Libraries added:** `multer` (TRD 9), `sanitize-html` and `@tiptap/html` (TRD 8) with its required server peer `happy-dom`, Tiptap 3 (`@tiptap/core`, `@tiptap/pm`, `@tiptap/starter-kit`, plus `@tiptap/react` in the frontend), and `image-size` (pure JavaScript; reads image dimensions for the 6,000 px check without Sharp). Cloudinary is called with plain `fetch` and a signed upload (SHA-1 of the sorted parameters plus the API secret), no SDK, like Brevo.

**Shared extension list.** `backend/src/shared/richtext-extensions.ts` and `frontend/src/lib/richtext-extensions.ts` are byte-identical; `test/richtext.test.ts` fails if they differ. StarterKit is configured down to the allowed set (no code, strike, underline or line breaks; headings 2 and 3), plus a custom `image` node (`src`, `alt`, `caption`) rendered as `<figure>`. Pasted images are dropped unless they came from the editor itself (`data-release-image`).

**Rich text validation (`richtext.service.ts`).** ProseMirror's `nodeFromJSON().check()` silently accepts unknown attributes, so the service first walks the raw JSON and rejects unknown node and mark types, unknown keys and attributes, heading levels other than 2 and 3, links other than `http`, `https` and `mailto`, images not under `https://res.cloudinary.com/<our cloud>/image/upload/`, empty alt text, more than 5,000 nodes or 12 levels of nesting. Then `check()`, `generateHTML`, and `sanitize-html` with the allowed tags only. Body images are delivered with the `hero` transformation (`c_limit,w_1600,f_auto,q_auto`). Errors come back as `fields.bodyJson`.

**Release API decisions**
- `POST /releases` and `PATCH /releases/:id` take the whole editor form (`title`, `summary`, `bodyJson`, `industryId`, `regionId`, `city`, `byline`, `boilerplate`, `contact*`, `coverImage*`). Drafts may be incomplete, but **industry and region are needed from the first save**, because the schema requires both on every release row. All other minimums are checked at submit.
- `POST /releases/:id/submit` takes `{ declaration: true }`. Order of checks: 404 (not yours), 409 (not a draft), 403 `EMAIL_NOT_VERIFIED`, 403 `ORGANISATION_NOT_VERIFIED` (pending or suspended), then 400 `VALIDATION_ERROR` "Your release is not ready to submit" listing every missing field, the declaration included.
- Editing a `REJECTED` release moves it to `DRAFT` in the same update. `PENDING`, `PUBLISHED` and `WITHDRAWN` return 409 `RELEASE_LOCKED`. Only drafts can be deleted (their review rows go with them).
- Duplicate works on any status and copies content only (new id, new slug, `DRAFT`, no dates, not featured).
- Draft slugs are `slugify(title)` plus 8 random characters and follow title changes until first publication; M3 fixes the slug on approval. (Replaced in Change 3: drafts have no slug.)
- `GET /releases` returns `{ items, counts }`; `rejectionReason` is the latest `REJECTED` review's reason.
- `changeStatus()` updates with `WHERE status = <expected>`, so two racing requests cannot both succeed (409 `STATUS_CHANGED`). The transition table holds exactly the six rows of section 12; M3's admin routes must call it too.
- Organisation `PATCH` never changes `status` or `slug`. Logos must be our Cloudinary URLs.
- Uploads: 30 per hour per user; file signature must match the declared type; Cloudinary folder `the-press-release/organisations/<id>`. Returns 503 `UPLOADS_UNAVAILABLE` when the Cloudinary variables are empty.

**Frontend.** New shared components: `RichTextEditor` (toolbar with text labels and `aria-pressed`, link and image panels; an image cannot be inserted without alt text; live word count), `ImageUpload`, `ReleaseForm`, `RichTextView`, plus `Textarea` and `Select` in `Field.tsx`. `.prose` in `globals.css` styles both the editor and the read-only view. The submit error lists each missing item as a link that moves focus to the field. The submit button is disabled with an explanation while the email or organisation is unverified.

**Tests.** `test/richtext.test.ts` and `test/releases.test.ts` cover all 60 combinations of from-status, to-status and actor, another organisation's release returning 404 on every route, rich-text rejections, submit checks, locking, duplicate, delete and uploads (Cloudinary mocked; tests set a fixed `test-cloud` account).

**Next.js build on the development PC.** Windows Application Control blocked Next.js's native SWC binary on 19 December. The frontend now runs `next dev --webpack` and `next build --webpack` with the WebAssembly compiler `@next/swc-wasm-nodejs` (dev dependency; `NEXT_TEST_WASM_DIR` in `frontend/.env.local` points at it). Lint, type-check, build and dev all work again; this costs some build speed only. Machines without the block can delete that variable.

**Closing checks (20 December 2026).** 125 backend tests pass; lint, type-check, Prettier and build pass in both apps. Playwright (`frontend/e2e/journey.spec.ts`) drives the real flow: register as publisher, pending organisation cannot submit, write a body with a heading, bold, a list and an uploaded image (real Cloudinary upload), save, duplicate and delete a draft, submit without the declaration (missing list shown), submit. The UI audit (`e2e/ui-audit.spec.ts`: axe, sideways scroll, tap targets at 360, 390, 768 and 1280 px) passes on every page. Fixed while checking: the editor's word count read 0 when a saved draft was opened (now counted on load); links inside running text are underlined globally so colour is not the only cue (axe `link-in-text-block`); the header "Log in" link was 40 px wide (now at least 44 px); the image panel closes with Escape; after registering, a publisher's "Continue" goes to the dashboard instead of the homepage.

**Local port 3000 taken.** On the development PC another project's dev server holds port 3000, so local checks run the frontend on **3001**, with the backend started with `FRONTEND_URL=http://localhost:3001` (`.claude/launch.json`). Playwright takes `E2E_BASE_URL=http://localhost:3001`. The README default (3000) is unchanged.

**Admin seed password.** `ADMIN_PASSWORD` in the local `backend/.env` is shorter than the 10-character minimum, so `npm run seed` refuses it. Local checks seed with a temporary value given on the command line (`ADMIN_PASSWORD=… npm run seed`); the owner should set a 10+ character value in `.env`.

### M3 Admin review (done, 20 December 2026: 139 backend tests)

**Backend.** `routes/admin.routes.ts` and `services/admin.service.ts` (section 12 admin routes). Every release decision calls `changeStatus()` inside a transaction together with its `ReleaseReview` row; the email is sent after the transaction commits.
- **Approve** fixes the public slug to the title (made unique with `-2`, `-3`…; the draft's random suffix is dropped) and sets `publishedAt`. It is refused (409) if the organisation is no longer verified, so a release from an organisation suspended after submitting cannot go live.
- **Reject** and **unpublish** need a reason of 20 to 2,000 characters (FR-41 gives only the minimum; the maximum is ours). **Unpublish** also clears `featured` and keeps `publishedAt` and the slug. There is no unpublish email (not one of the six in PRD 4.6).
- **Feature** works on published releases only. `featuredAt` records when.
- **Organisations:** verify (`PENDING` → `VERIFIED`, emails the publisher), suspend (`PENDING` or `VERIFIED` → `SUSPENDED`), reactivate (`SUSPENDED` → `VERIFIED`). A suspended organisation's pending releases stay in the queue but cannot be approved.
- **Emails:** all six functions now exist. `sendContactMessage` (used by M4) sets Brevo's `replyTo` to the sender. Brevo is unit-tested with a mocked `fetch` (`test/email.test.ts`); no real email is sent.
- **Prisma transactions wait up to 10 s to start** (`transactionOptions` in `db/prisma.ts`). A sleeping Neon compute made registration fail with P2028 at the default 2 s.
- The transition-table tests no longer reset the database before each of their 60 cases (pure functions; a slow Neon reset had timed two of them out).

**Frontend.** `/admin` (queue with Waiting, Published, Rejected, Withdrawn tabs), `/admin/releases/[id]` (preview, decision panel, organisation, history) and `/admin/organisations` (status tabs; Verify, Suspend with a confirm step, Reactivate). New shared components: `ReleaseArticle` (the release exactly as readers see it; used by the review page, the publisher's read-only view and, in M4, the public page), `FilterPills`, `AdminHeader`, `Tag` (in `Badge.tsx`, for "Featured" and "Demo").

**Checks.** Playwright journey extended: admin verifies the organisation in the UI, rejects with a too-short and then a real reason, publisher sees the reason, edits and resubmits, admin approves and features it (history shows both decisions), then unpublishes with a confirmation. The confirmation email link cannot be read by Playwright, so the journey marks the publisher's email as confirmed directly in the database; every other step uses the UI. UI audit now includes four admin pages. Fixed while checking: the Feature button kept its old label until the page refreshed; the decision panel came after the long preview on phones (now first); admin "Unpublished" tab renamed "Withdrawn" to match the badge; release title links in lists were 28 px tall (now 44 px tap area); unpublishing now asks for confirmation (it cannot be undone; ui-ux-pro-max audit).

**Development rate limits.** Registration is limited to 5 per hour per IP, also locally. Repeated end-to-end runs hit it; restart the backend (limits are in memory) between runs.

### M4 Public site (done, 20 December 2026)

**Backend.** `services/public.service.ts` holds `publicReleaseWhere()` and every public query (archive, release page, related, featured, sitemap). `config/site.ts` holds the backend's default country and timezone (PRD 9).
- Date filters are whole days in `Pacific/Auckland`: `from` is midnight at the start of that day, `to` runs up to midnight at the start of the next day; the zone offset is worked out with `Intl` for each date, so daylight saving is handled without a date library.
- Malformed filter values (`industry=Bad Slug!`, `from=31-12-2026`, `to` before `from`) return 400. `page` and `sort` fall back to their defaults instead.
- **Added `GET /public/sitemap`** (not in section 12): slugs and `updatedAt` of public non-demo releases, so `sitemap.xml` does not page through the archive.
- **Contact:** `POST /contact` with a honeypot field `website` (filled → same 200, nothing sent) and 5 per hour per IP. Decision: a failed contact email returns `502 EMAIL_FAILED` and the visitor is told to try again. TRD 10 lets other failed emails pass silently, but here the email is the whole action, so pretending it worked would lose the message.

**Frontend.** Homepage (search box, featured, latest, industries, publisher call to action), `/releases` (GET form: filters and page live in the URL; plain HTML, so it works before JavaScript loads), `/releases/[slug]` (`ReleaseArticle` with Copy link and Print, related releases, demo notice), `/contact`, `sitemap.xml`, `robots.txt`, custom 404 (`not-found.tsx`) and error page (`error.tsx`, "the server may be waking up"). New components: `ReleaseCard` and `ReleaseGrid`, `Filters`, `Pagination`, `ShareActions`, `WakingUp`; `lib/public.ts` loads public data and turns a failure other than 404 into the waking-up notice.
- **SEO:** a title template (`%s · The Press Release`) in the root layout, `metadataBase` from `SITE_URL`, canonical links on public pages, Open Graph and Twitter tags on release pages, `noindex` on demo releases and on filtered or searched archive pages (the plain archive is indexable). `robots.txt` disallows account, admin and auth pages.
- **Freshness after admin actions.** Public pages cache data for 60 s (lists) and 300 s (release pages, TRD 4.2), so a newly featured release took up to a minute to appear and an unpublished one stayed readable for up to five minutes. After approve, feature and unpublish, the admin screen now calls a server action (`lib/revalidate.ts`) that revalidates `/`, `/releases`, the release page and `sitemap.xml`. It only triggers a refetch, so it needs no authentication. The caching rules otherwise stay as TRD 4.2 says.
- Footer now has Releases and Contact; the static pages join it in M6. Published releases in the publisher's read-only view link to the public page and to "Ask us to unpublish it" (`/contact?topic=unpublish`, FR-37).

**Checks.** 12 new backend tests (`test/public.test.ts`): hidden statuses, pending and suspended organisations and demo content never appear in any public route (and demo appears when enabled, but never in the sitemap); search across title, summary and body; industry, region and sort; timezone date edges around midnight in summer and winter; pagination and the 50 cap; related releases; featured; contact send, honeypot, validation and email failure. The Playwright journey now also searches the archive, applies industry and region filters (checked in the URL), opens the release page and checks its title, description, Open Graph and canonical tags, finds it featured on the homepage and in `sitemap.xml`, and after unpublishing gets a 404. Checked by hand: contact validation and Enter-to-submit, a sent message printed by the console transport, and the waking-up notice with the backend stopped. Fixed while checking: stale public pages after admin actions (above); "All releases" link was 16 px tall; a contact reply promised a reply time the PRD does not state (now "we will reply by email").

### M5 Shortlist (done, 20 December 2026)

**Backend.** Shortlist routes in `me.routes.ts` (section 12) plus **`GET /me/shortlist/ids`** (not in section 12) so every Save button on a page gets its state from one request. Saving needs the release to be public right now (`publicReleaseWhere()`); saving twice is not an error; removing works whether or not the release is still public. Unavailable items return only the title and the saved date, none of the hidden release's content. Any logged-in role can save (TRD 7.3); only readers get a "Shortlist" button in the header, other roles reach it from their account page. Limit 500 (`SHORTLIST_MAX` in `limits.ts`), `409 SHORTLIST_FULL` beyond it.

**Frontend.** `ShortlistProvider` (in the root layout, inside `<main>`) loads the saved ids once per user and exposes save and remove. `SaveButton` (on every release card and the release page) toggles with `aria-pressed`; for a logged-out visitor it is a link to `/login?next=<this page>?save=<id>` (FR-21). The login page passes `next` on to "Create an account", so registering works the same way. Back on the page, the provider saves the release once the saved ids have loaded, removes `save` from the address and shows "Saved to your shortlist" on that page only. `/shortlist` lists cards with Remove, and "No longer available" cards (title, saved date, Remove) for releases taken down.

**Tests and checks.** 7 backend tests (`test/shortlist.test.ts`): login required; add, idempotent add, newest-first list, remove; users kept apart; non-public and malformed ids refused; unpublished and suspended releases listed as unavailable without content and still removable; the 500 limit; publishers and admins can save. The test setup now wakes the Neon database (`SELECT 1`, retried) before each file, because the first query after a pause sometimes took longer than the 10 s transaction wait. The Playwright journey (PRD 8 item 2) now runs end to end: a logged-out visitor clicks Save on the release, is sent to log in, chooses "Create an account", registers as a reader, lands back on the same release with it saved; the shortlist lists it; Save on an archive card toggles; after the admin unpublishes, the shortlist shows "No longer available" and Remove empties it. UI audit adds the shortlist (with a saved card) and the release page as a reader. The per-test time limit is now 90 s (was 30 s): against the remote Neon dev branch the longest tests, which make dozens of round trips, sometimes needed more than 30 s.

### M6 Content and launch (done locally, 20 December 2026; deployment left to the owner)

**Static pages.** `frontend/src/content/*.ts` (typed objects, `content/types.ts`) rendered by one `StaticPage` component: How it works, Why us, Pricing ("coming soon"), Editorial guidelines, About, Terms, Privacy; FAQs has its own page with expandable questions in three groups. Text comes from the earlier project (`The-Press-Release-main.zip`), with these changes:
- Removed or rewritten because the feature is not in Phase 1: RSS feeds, company newsrooms, location pages, email notifications, `/publisher/start`, billing and payments, invoices, refunds, partner and syndication networks, news aggregators, the offer of editing help.
- Toned down: "Master the art of writing press releases that … dominate search engine results" became a plain introduction.
- Added, describing Phase 1 as built: the review steps (How it works), "Reviewed before it is published" (Why us), "What we check before publishing" (Editorial guidelines), FAQ answers about the shortlist, verification, rejection, editing published releases, one role per account and account deletion, and two Privacy facts from PRD 7 (no tracking scripts; deletion on request).
- **About** is a new short draft (PRD 4.7). **Terms** and **Privacy** are copied drafts. All three show a "Draft" notice, are `noindex`, and are left out of `sitemap.xml` until the owner approves them.
- Homepage copy now uses the earlier project's wording where it fits ("an editorial platform built for discovery", "Ready to share your story?"), without its claims ("Premier … Distribution Service").
- Footer: three groups (Read, Publish, About) linking every static page. One logo is kept (`logo-tpr.png`, identical to the archive's); the archive's other logo variants were not copied.

**Demo releases.** `backend/seed-data/demo-releases.ts` holds 12 fictional releases: the 3 from the archive's `sample-releases.ts` and 9 written in the same style (each says it is fictional and makes no claims), covering 12 industries and 11 regions, 3 featured. `npm run seed:demo` (`prisma/seed-demo.ts`) converts their Markdown-like bodies to Tiptap JSON (`seed-data/markdown.ts`), validates and renders them with the same `renderBody()` as the editor, and creates one verified demo organisation per release (its user has a random password nobody knows). Re-running updates them in place. Cover images are the archive's sample images, served from `frontend/public/assets/demo/` rather than Cloudinary (decision: no external upload from a seed script); they are 0.8 MB JPEGs, acceptable for demo content but worth compressing. Demo releases are tagged "Demo" on cards, carry a notice on their page, are `noindex`, and are hidden when `SHOW_DEMO_CONTENT=false`.

**Backend.** Errors that mean the database cannot be reached (Prisma `P1001`, `P1002`, `P1017`, `P2024`, `P2028`) now return `503 DATABASE_UNAVAILABLE` instead of a generic 500, so clients can show "waking up". Seen during this milestone: the Neon dev branch was unreachable for about a minute.

**Tests.** `test/demo.test.ts` (12+ demo releases, valid slugs, industries and regions, every body passes `renderBody()` with 50 to 1,500 words, the converter) and `test/errors.test.ts` (error format, 503 mapping). Playwright: `e2e/keyboard.spec.ts` (skip link, visible 2 px focus ring, keyboard-only login with Enter, archive search with Enter); the journey also checks that the editor's image panel closes with Escape. The UI audit covers 32 pages and states; it now logs in once per role (it had been tripping the 10-per-15-minutes login limit).

**Full UI sweep fixes.** Footer "FAQs" and "Terms" links were under 44 px wide; on phones the release page's Save, Copy link and Print buttons squeezed the organisation and date into a one-word column (they now wrap below); list title links were 43.5 px tall (now 47 px); the mobile footer is two columns instead of one long list.

**Not done (owner):** deployment to Vercel, Render and Neon (section 14) was out of scope for this autonomous run (local only), as were the owner and legal review of Terms, Privacy and About.

### Manual walkthrough (21 December 2026)

Every flow was run by hand in a browser: visitor (homepage, search, filters, release page, copy link, every page link), publisher (register with validation errors, confirm email from the console link, organisation profile with a logo upload, write a release with bold, heading, list, quote, link and an inline image, cover image, save, reload), admin (wrong then right password, verify the organisation, review, reject with a too-short then a real reason, approve, feature, unpublish with confirmation), publisher (rejection reason on the dashboard and editor, edit, resubmit), reader (Save while logged out, register, return saved, Save on a card, shortlist, "No longer available", Remove) and the contact form, at desktop and phone widths. Also confirmed: a `javascript:` link and a missing alt text are refused in the editor; a cover image without alt text is refused on save with focus moved to the field; the emails print with working links.

Fixed after the walkthrough:
1. Save on a search or filtered list, while logged out, brought the visitor back to the unfiltered list. It now keeps the page's query string.
2. The release header read "Wellington · Wellington" when the city had the region's name; the city is now left out in that case.
3. After registering, the success message stayed scrolled out of view; it now takes focus.
4. The organisation profile's first section was titled "About you"; now "Your organisation".
5. Verifying, suspending or reactivating an organisation moved it out of the current list together with its confirmation; the page now shows the confirmation (`?done=…&org=…`).
6. Slow page loads in the logged-in areas gave no feedback; `dashboard/`, `admin/`, `account/` and `shortlist/` now have a `loading.tsx` placeholder (`components/PageLoading.tsx`, announced as "Loading…"). Not on public pages: a loading boundary there streams the response and turned the 404 of an unpublished or missing release into a status-200 soft 404 (caught by the journey test).
7. The login page now says why the visitor is there when they came from a Save button.
8. The contact form fills in the name and email of a logged-in user.

Observed, not changed: saving, submitting and logging in take 3 to 12 seconds locally, mostly round trips to the remote Neon database plus `next dev` compiling pages on first visit; Markdown-style typing shortcuts in the editor could not be checked with the test browser (the toolbar buttons were used and work).

### Change 1: admin login managed from .env (done, 20 December 2026)

- Implemented as section 7.5. `services/admin-account.ts` holds `adminSettingsProblems()` (used by `env.ts` and the seed, so both give the same plain-English messages) and `syncAdminAccount()` (backend start, seed, test setup).
- **Decision: extra admin rows are demoted to `READER`**, not deleted, so their review history (`ReleaseReview.reviewerId`) stays valid. **Decision: an `ADMIN_EMAIL` already used by a reader or publisher stops start-up** rather than converting that account.
- **Decision: the admin cannot use Forgot password.** A reset would be overwritten by `.env` on the next start, so forgot-password sends nothing for the admin (same response as for an unknown address) and `/me/password` returns `403 ADMIN_PASSWORD_MANAGED`.
- The bcrypt hash of the `.env` password is computed once per process and reused, because the test setup syncs before every test.
- `resetDb()` in `test/helpers.ts` now wipes users and then syncs the admin; `test/setup.ts` syncs once more after each file. `wipeUsers()` exists only for the sync tests. 15 new tests in `test/admin-account.test.ts`; two older tests that counted "all users" now exclude the admin. 179 backend tests pass.
- The local `ADMIN_PASSWORD` was 9 characters and would now stop the backend, so it was replaced with a generated 24-character value (the old file is kept as `backend/.env.backup-2026-12-20`, git-ignored). The owner should set their own value.
- **Second local dev server.** Another session's servers held ports 4000 and 3001 during this work, so `.claude/launch.json` gained `backend-4100` and `frontend-3100`. `next.config.mjs` reads an optional `NEXT_DIST_DIR` so two `next dev` processes do not share `.next` (Next adds that folder to `tsconfig.json`; `.next-*/` is git-, lint- and Prettier-ignored).
- Checks: Playwright `e2e/accounts.spec.ts` (admin sees the note and no password form; reader still has it), UI audit `account-reader`, `account-publisher`, `account-admin` at 360, 390, 768 and 1280 px with no serious axe issues; start-up with a 9-character password prints "ADMIN_PASSWORD is too short: it must be at least 10 characters" and exits.

### Change 2: separate login and register pages per role (done, 20 December 2026)

- **Backend.** `POST /auth/register` was replaced by `/auth/register/reader` and `/auth/register/publisher` (the old path now returns 404). `POST /auth/login` requires `portal`; the role check runs only after bcrypt, so the portal answer never helps guess passwords. `WRONG_PORTAL` returns `fields.portal` so the page can link to the right portal. **Decision:** the admin account on the reader or publisher portal gets the generic error too, so those portals never reveal which email is the admin's. The stricter admin limit (`rateLimits.adminLogin`, 5 per 15 minutes per IP and per email) runs in addition to the general login limits.
- **Emails.** Verification and reset links carry `&portal=reader|publisher` (from the account's role) and name the right login page; the organisation-verified email names Publisher login.
- **Frontend.** `lib/portals.ts` holds each portal's addresses and `loginPortalFor(path)`, used by `proxy.ts` (now also covering `/publisher/*`, with the three login and register pages left public) and by the server-side `requirePublisher`, `requireAdmin` and page redirects. `PortalShell` gives each portal its badge, panel colour and card stripe; `LoginForm` and `RegisterForm` moved to `components/` and take the portal. The old `/register?role=publisher` redirects to `/publisher/register`. After login with no `next`, readers go home, publishers to `/dashboard`, the admin to `/admin`. The login page explains why the visitor is there ("Please log in to continue", or the Save reason). The footer's Publish group gained "Publisher login"; nothing public links to `/admin/login`. The admin login has no Forgot link (section 7.5).
- **Tests.** `test/portals.test.ts` (14 tests): register per role, role field ignored, portal required, each portal's success, both mismatch messages only after a correct password, generic admin errors, admin hidden from other portals, email links. Playwright: `e2e/accounts.spec.ts` (redirects with `next` for six protected paths, headings and cross links, old register link, no public admin link, publisher on Reader login sent to Publisher login and back to `next`, generic admin error); the journey now registers through `/publisher/register` and the admin logs in at `/admin/login`; the keyboard test uses the admin portal. UI audit adds `login-required`, `publisher-login`, `publisher-register`, `admin-login` and `forgot-password-publisher`.

### Change 3: readable slugs and URLs (done, 21 December 2026)

- **Addresses.** Public: `/releases/{organisation-slug}/{title-slug}`. Publisher: `/dashboard/releases/{title-slug}-{code}/edit`. Admin: `/admin/releases/{title-slug}-{code}`. `lib/urls.ts` builds all three; `services/slug.ts` has `releaseSlugBase`, `releaseRef`, `codeFromRef` and `publicReleasePath`.
- **Slugs.** `slugify` lowercases, removes accents (NFKD) and maps letters NFKD cannot split (`ß` to `ss`, `æ`, `œ`, `ø`, `đ`, `ł`, `þ`, `ı`). A title made only of non-Latin letters gets `release`. Titles are cut at 60 characters on a word boundary. **Decision:** drafts have no slug at all (`null`); the slug is made by approve, unique within the organisation (`-2`, `-3`), and a release published before (unpublished, then edited and approved again) keeps its first slug. Organisation slugs were already fixed at registration and do not change on rename.
- **Codes.** 8 characters from `abcdefghjkmnpqrstuvwxyz23456789` (no `0`, `1`, `i`, `l`, `o`), unique, random. **Decision:** the database also has a default for `code` (`substr(md5(random || clock_timestamp), 1, 8)`) so direct inserts in seeds and tests work; the app always sets its own. Routes accept the full ref, a bare code or the old UUID, so old links and bookmarks still work; the frontend redirects a stale title part or a raw id to the canonical ref.
- **Migration** `20261220000000_readable_urls`: adds `code` (backfilled) and `legacySlug` (the old slug), makes `slug` nullable and clears it for never-published releases, cuts published slugs over 60 characters at a hyphen, removes clashes per organisation with `-2`, then adds `@@unique([organisationId, slug])`. **Decision:** published slugs were shortened rather than kept long; the old address is kept in `legacySlug`, so nothing breaks.
- **301.** `proxy.ts` sends a one-part `/releases/{slug}` to `GET /public/legacy-releases/:slug` and answers `301` to the new address (query kept); unknown or hidden releases fall through to the 404 page. Demo releases use their old seed slug as `legacySlug`.
- **Structured data.** The release page adds `NewsArticle` JSON-LD (`headline`, `datePublished`, `dateModified`, publisher, canonical URL) for non-demo releases only. **Decision:** demo releases get none, as they are not real news.
- **Tests.** `test/slugs.test.ts` (14: accents and special letters, non-Latin fallback, 60-character cut, long Maori title, codes, `-2`/`-3` clashes, same slug in two organisations, slug kept after unpublish and on organisation rename, ref lookup with a stale title, other organisation 404, legacy lookup); email, public, admin and release tests updated. Playwright `e2e/urls.spec.ts` (301 from an old demo address, card links, canonical and JSON-LD, no UUIDs in dashboard and admin addresses, stale title and raw id redirect); the journey checks the readable addresses.
