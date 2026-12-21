# The Press Release: API reference

All paths start with `/api`. The browser calls them on the frontend origin (Next.js forwards
`/api/*` to the backend); server components call the backend directly with `API_URL`.

- Bodies are JSON unless stated. Send cookies (`credentials: "same-origin"`).
- `POST`, `PUT`, `PATCH` and `DELETE` with an `Origin` header other than `FRONTEND_URL` get `403 BAD_ORIGIN`.
- Session: httpOnly cookie `tpr_session` (7 days), set by register and login.

## Errors

Every error has the same shape and a matching HTTP status:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Some fields are invalid", "fields": { "title": "Title must be at most 120 characters" } } }
```

| Status | Codes |
|---|---|
| 400 | `VALIDATION_ERROR` (with `fields`), `INVALID_JSON`, `INVALID_TOKEN` |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` (admin portal), `NOT_REGISTERED`, `WRONG_PASSWORD` |
| 403 | `FORBIDDEN`, `BAD_ORIGIN`, `EMAIL_NOT_VERIFIED`, `ORGANISATION_NOT_VERIFIED` |
| 404 | `NOT_FOUND` (also for another organisation's records) |
| 409 | `EMAIL_TAKEN`, `RELEASE_LOCKED`, `INVALID_STATUS_CHANGE`, `STATUS_CHANGED` |
| 413 | `PAYLOAD_TOO_LARGE`, `VALIDATION_ERROR` (image too large) |
| 429 | `RATE_LIMITED`: the message says how long to wait ("Please wait 12 minutes and try again"), and the `Retry-After` header gives the seconds |
| 502 / 503 | `EMAIL_FAILED`, `UPLOAD_FAILED`, `UPLOADS_UNAVAILABLE`, `DATABASE_UNAVAILABLE` (the database could not be reached; try again shortly) |

## Objects

**User** (returned by auth and account routes)

```json
{ "id": "uuid", "email": "jo@example.com", "name": "Jo", "role": "PUBLISHER", "emailVerified": true,
  "organisation": { "id": "uuid", "name": "Kiwi Widgets Ltd", "slug": "kiwi-widgets-ltd", "status": "VERIFIED" } }
```

`organisation` is `null` for readers and admins.

**Release (publisher view)**: all release columns except `bodyText`, plus `industry` and `region`
(`{ id, name, slug }`), `editable` (true for `DRAFT` and `REJECTED`) and `rejectionReason`
(the latest rejection reason while `REJECTED`, else `null`).

## Health

`GET /health` → `200 { "status": "ok", "database": "ok", "time": "…" }`, or `503` with `"database": "error"`.

## Auth and account (M1)

| Method and path | Body | Result |
|---|---|---|
| `POST /auth/register/reader` | `{ name, email, password }` | `201 { user, verificationEmailSent }`, sets the cookie. `409 EMAIL_TAKEN` |
| `POST /auth/register/publisher` | `{ name, email, password, organisationName, organisationWebsite? }` | Same, and creates the `PENDING` organisation. There is no admin registration; a `role` field is ignored |
| `POST /auth/login` | `{ email, password, portal: "reader" \| "publisher" \| "admin" }` | `200 { user }`, sets the cookie. Reader and publisher portals: unknown email `401 NOT_REGISTERED` with `fields.email`; wrong password `401 WRONG_PASSWORD` with `fields.password`. Right password, wrong portal: `403 WRONG_PORTAL` "This is a publisher account, please use Publisher login." with `fields.portal` = the right portal (reader and publisher portals only). The admin portal answers every mismatch with `401 INVALID_CREDENTIALS`; the reader and publisher portals answer the admin account exactly as an unknown email (`NOT_REGISTERED`). The admin portal has a stricter limit (5 per 15 minutes per IP and per email) |
| `POST /auth/logout` | none | `204`, clears the cookie |
| `GET /auth/me` | | `200 { user }` or `200 { user: null }` when logged out |
| `POST /auth/verify-email` | `{ token }` | `200 { user }`. `400 INVALID_TOKEN` if used, expired or unknown |
| `POST /auth/resend-verification` | none (logged in) | `200 { message }` |
| `POST /auth/forgot-password` | `{ email }` | `200 { message }` whether or not the email exists. Never sends a link for the admin. The emailed link is `/reset-password?token=…&portal=reader\|publisher` |
| `POST /auth/reset-password` | `{ token, password }` | `200 { message }`; the token works once, for 1 hour |
| `PATCH /me` | `{ name }` | `200 { user }` |
| `POST /me/password` | `{ currentPassword, newPassword }` | `200 { message }`. `403 ADMIN_PASSWORD_MANAGED` for the admin (TRD 7.5) |

Passwords: 10 to 128 characters. Rate limits per TRD 7.4.

## Public (M4)

No login needed. Every public query uses `publicReleaseWhere()`: status `PUBLISHED`, organisation
`VERIFIED`, and `isDemo = false` unless `SHOW_DEMO_CONTENT=true`.

| Method and path | Result |
|---|---|
| `GET /public/taxonomy` | `{ industries: [{ id, name, slug, count }], regions: [{ id, name, slug }] }` (regions of the default country, "National" first; `count` is the number of public releases in the industry) |
| `GET /public/releases` | `{ items: [card], page, pageSize, total, totalPages }` (query below) |
| `GET /public/releases/:organisation/:slug` | `{ release, related: [card] }`; `404` if not public. The page lives at `/releases/{organisation}/{slug}` |
| `GET /public/legacy-releases/:slug` | `{ organisationSlug, slug }` for an address used before December 2026; `404` if unknown or not public. The frontend answers the old `/releases/{slug}` with a `301` to the new address |
| `GET /public/featured` | `{ items: [card] }`, up to 6, most recently featured first |
| `GET /public/sitemap` | `{ releases: [{ slug, updatedAt, organisation: { slug } }] }`, public releases except demo ones (for `sitemap.xml`) |
| `POST /contact` | see below |

**Query for `/public/releases`:** `q` (searches title, summary and body, case-insensitive, up to
200 characters) · `industry` and `region` (slugs) · `from` and `to` (`YYYY-MM-DD`, whole days in
`Pacific/Auckland`; `to` must not be before `from`) · `sort` `newest` (default) or `oldest` ·
`page` (default 1) · `pageSize` (default 12, at most 50). Empty values are ignored; a malformed
slug or date returns `400 VALIDATION_ERROR`.

**Card:** `{ id, slug, title, summary, coverImageUrl, coverImageAlt, publishedAt, isDemo, city,
industry: { name, slug }, region: { name, slug }, organisation: { name, slug } }`. The public address is `/releases/{organisation.slug}/{slug}`.

**Release:** card fields plus `bodyHtml` (sanitised), `byline`, `boilerplate`, `contactName`,
`contactEmail`, `contactPhone`, `updatedAt`, and `organisation: { name, slug, logoUrl, website }`.
`related` holds up to three other public releases from the same industry, newest first.

### Contact form

`POST /contact` with `{ name, email, subject, message, website }` → `200 { message }`.
Limits: name up to 100 characters, subject 3 to 150, message 10 to 5,000. `website` is a honeypot
field hidden from people: when it is filled the response is the same `200` but nothing is sent.
The message is emailed to `CONTACT_RECIPIENT` with the sender as reply-to, never stored. 5 per hour
per IP. If the email cannot be sent: `502 EMAIL_FAILED`.

## Shortlist (M5)

Any logged-in user (TRD 7.3). At most 500 saved releases per user.

| Method and path | Result |
|---|---|
| `GET /me/shortlist` | `{ items, max: 500 }`, newest saved first. An item is `{ releaseId, savedAt, available: true, release: card }` or, when the release is no longer public (unpublished, organisation suspended, demo hidden), `{ releaseId, savedAt, available: false, title }` |
| `GET /me/shortlist/ids` | `{ ids: ["uuid", …] }`, for Save button states |
| `PUT /me/shortlist/:releaseId` | `201 { saved: true }`, or `200` if it was already saved. `404` if the release is not public or the id is malformed. `409 SHORTLIST_FULL` at 500 |
| `DELETE /me/shortlist/:releaseId` | `204`, whether or not it was saved (works for unavailable releases too) |

## Publisher (M2)

All routes need role `PUBLISHER`. A record that belongs to another organisation returns `404`.

### Organisation

| Method and path | Body | Result |
|---|---|---|
| `GET /organisation` | | `{ organisation: { id, name, slug, website, description, logoUrl, boilerplate, contactName, contactEmail, contactPhone, status } }` |
| `PATCH /organisation` | `{ name, website?, description?, logoUrl?, boilerplate?, contactName?, contactEmail?, contactPhone? }` | `{ organisation }`. `status` and `slug` cannot be changed here. `logoUrl` must be one of our uploaded images |

### Releases

| Method and path | Body | Result |
|---|---|---|
| `GET /releases?status=DRAFT` | | `{ items: [{ id, code, ref, slug, title, status, wordCount, createdAt, updatedAt, submittedAt, publishedAt, industry: { name }, region: { name }, rejectionReason }], counts: { DRAFT: 1, PENDING: 0, … } }`, newest change first |
| `POST /releases` | release form (below) | `201 { release }` as `DRAFT` |
| `GET /releases/:ref` | | `{ release }` (includes `code`, `ref`, `slug`, null until first publication, and `organisation: { slug }`) |
| `PATCH /releases/:ref` | release form | `{ release }`. A `REJECTED` release becomes `DRAFT`. `409 RELEASE_LOCKED` for `PENDING`, `PUBLISHED`, `WITHDRAWN` |
| `DELETE /releases/:ref` | | `204`. Drafts only (`409 RELEASE_LOCKED` otherwise) |
| `POST /releases/:ref/submit` | `{ declaration: true }` | `{ release }` as `PENDING`. See checks below |
| `POST /releases/:ref/duplicate` | none | `201 { release }`: a new `DRAFT` with the same content, a new code and no slug |

**Release form** (create and update send the whole form):

```json
{
  "title": "Kiwi Widgets opens a new factory",
  "summary": "Kiwi Widgets Ltd will open a new factory in Hamilton next spring, creating 120 jobs.",
  "bodyJson": { "type": "doc", "content": [ { "type": "paragraph", "content": [ { "type": "text", "text": "…" } ] } ] },
  "industryId": "uuid", "regionId": "uuid",
  "city": "Hamilton", "byline": "By Jo Smith", "boilerplate": "About Kiwi Widgets…",
  "contactName": "Jo Smith", "contactEmail": "media@kiwiwidgets.co.nz", "contactPhone": null,
  "coverImageUrl": "https://res.cloudinary.com/<cloud>/image/upload/v1/…/cover.jpg",
  "coverImagePublicId": "the-press-release/organisations/<id>/cover", "coverImageAlt": "Staff at the opening"
}
```

- Drafts may be incomplete; only `industryId` and `regionId` are needed to save. Maximum lengths
  always apply. A cover image needs `coverImageAlt`.
- `bodyJson` is validated against the allowed rich text set (PRD 6.2, TRD 8). `bodyHtml`, `bodyText`
  and `wordCount` are derived by the server and never accepted. Body errors come back as `fields.bodyJson`.

**Submit checks, in order:** `404` not yours · `409 INVALID_STATUS_CHANGE` not a draft ·
`403 EMAIL_NOT_VERIFIED` · `403 ORGANISATION_NOT_VERIFIED` (pending or suspended) ·
`400 VALIDATION_ERROR` "Your release is not ready to submit" with one `fields` entry per problem
(title 10 to 120 characters, summary 30 to 300, body 50 to 1,500 words, contact name and email,
cover alt text, `declaration`).

### Image upload

`POST /uploads/image`: `multipart/form-data` with one field `file` (JPG, PNG or WebP, at most 5 MB
and 6,000 px on the longest side; the file signature must match the type). 30 per hour per user.

→ `201 { "url": "https://res.cloudinary.com/…", "publicId": "…", "width": 1600, "height": 900 }`.
`503 UPLOADS_UNAVAILABLE` when Cloudinary is not configured.

## Admin (M3)

All routes need role `ADMIN` (visitors get `401`, other roles `403`). Every approve, reject and
unpublish writes a `ReleaseReview` row (who, when, why); the history is kept across resubmissions.

| Method and path | Body | Result |
|---|---|---|
| `GET /admin/releases?status=PENDING` | | `{ items, counts }`. `status` defaults to `PENDING` (oldest submitted first); `PUBLISHED` is newest published first, others newest change first. Items: `{ id, code, ref, slug, title, status, featured, isDemo, submittedAt, publishedAt, updatedAt, industry: { name }, region: { name }, organisation: { id, name, slug, status } }` |
| `GET /admin/releases/:ref` | | `{ release }`: all columns except `bodyText`, plus `industry`, `region`, `organisation` (with `owner: { name, email, emailVerifiedAt }`) and `reviews: [{ id, decision, reason, createdAt, reviewer: { name } }]`, newest first |
| `POST /admin/releases/:ref/approve` | none | `{ release }`. `PENDING` → `PUBLISHED`. On first publication sets the public slug (the title, at most 60 characters, unique within the organisation: `-2`, `-3`…) and `publishedAt`; a release published before keeps both. The email links to `/releases/{organisation}/{slug}`. Emails the publisher. `409` if not pending or the organisation is not verified |
| `POST /admin/releases/:ref/reject` | `{ reason }` (20 to 2,000 characters) | `{ release }`. `PENDING` → `REJECTED`. Emails the publisher the reason |
| `POST /admin/releases/:ref/unpublish` | `{ reason }` (20 to 2,000 characters) | `{ release }`. `PUBLISHED` → `WITHDRAWN`, unfeatured. `publishedAt` and the slug stay. No email |
| `POST /admin/releases/:ref/feature` | `{ featured: true \| false }` | `{ release }`. Published releases only (`409` otherwise) |
| `GET /admin/overview` | | `{ users: { readers, publishers, readersUnverified, publishersUnverified, newReaders30d, newPublishers30d }, organisations: { PENDING, VERIFIED, SUSPENDED, total }, releases: { DRAFT, PENDING, PUBLISHED, REJECTED, WITHDRAWN, total, published30d, featured, oldestPendingAt }, publishers: [{ id, name, slug, status, ownerName, isDemo, live, pending, drafts, total, lastPublishedAt, joinedAt }], publishersShown }`. Publishers sorted by live releases, then all releases, then name; at most 100. No emails |
| `GET /admin/organisations?status=PENDING` | | `{ items: [{ id, name, slug, website, status, createdAt, owner: { name, email, emailVerified }, releaseCount }], counts: { PENDING, VERIFIED, SUSPENDED } }`. No `status` lists all |
| `POST /admin/organisations/:id/verify` | none | `{ organisation: { id, status } }`. `PENDING` → `VERIFIED`; emails the publisher |
| `POST /admin/organisations/:id/suspend` | none | `PENDING` or `VERIFIED` → `SUSPENDED` (its releases are hidden from public pages; it cannot submit) |
| `POST /admin/organisations/:id/reactivate` | none | `SUSPENDED` → `VERIFIED` |

A change that is not allowed from the current status returns `409 INVALID_STATUS_CHANGE`; a
request that loses a race with another returns `409 STATUS_CHANGED`.

## Emails

Sent by the backend (`MAIL_TRANSPORT=console` prints them in the terminal; `brevo` sends them):
verify email (register, resend), password reset, release approved, release rejected (with the
reason), organisation verified, contact message (to `CONTACT_RECIPIENT`, reply-to the sender).
