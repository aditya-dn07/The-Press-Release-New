# The Press Release: Product Requirements Document (PRD)

Version 0.2 · 19 December 2026 · Status: draft for owner review

Changes in 0.2: email provider is now Brevo (section 11, item 5); brand and visual design added (section 4.8).
Companion document: [TRD.md](TRD.md) (how it is built)

---

## 1. Summary

The Press Release is a website where organisations publish press releases and the public reads them.

- A **publisher** (an organisation) writes a release and submits it.
- An **admin** reviews it and approves or rejects it.
- Approved releases become public. **Readers** can browse, search and filter, and can optionally create an account to keep a personal shortlist.

The first market is **New Zealand**. The product must be built so that other countries can be added later without a rewrite (see section 9).

This is a clean restart. It deliberately keeps scope small so that Phase 1 can be finished, deployed and used. A previous version of this product grew too large to maintain; the "Out of scope" list in section 10 exists to prevent that.

## 2. Goals and non-goals

### Goals (Phase 1)
1. A publisher can register, get verified, write a release with a rich text body, and submit it.
2. An admin can review and publish or reject (with a reason) in a few clicks.
3. The public can find and read releases quickly: search, filters, clean article pages, good SEO.
4. A reader can save releases to a shortlist after logging in. Login is never required just to read.
5. The whole thing runs locally with two commands and deploys to Vercel, Render and Neon.

### Non-goals (Phase 1)
Payments, MFA, scheduled publishing, RSS, reports, team members, versioning, a CMS for static pages, multi-country UI. See section 10.

## 3. Users and roles

| Role | How they get it | Can do |
|---|---|---|
| **Visitor** | No account | Browse, search, filter, read releases and static pages, send a contact message |
| **Reader** | Registers as a reader | Everything a visitor can, plus save releases to a shortlist and manage their profile |
| **Publisher** | Registers as a publisher (creates an organisation) | Manage own organisation profile, create, edit, submit and track own releases |
| **Admin** | One account only, defined by the server settings (`ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`). Never by registration, and no screen or API can create or promote an admin | Review queue, approve, reject, unpublish, feature releases, verify or suspend organisations |

One account has exactly one role. A person who wants to be both a reader and a publisher uses two email addresses in Phase 1.

**Admin login.** The owner sets the admin's email and password in the server settings. Every time the backend starts it makes the admin account match them, so changing the settings and restarting is how the admin login is changed. The password must be at least 10 characters; if it is shorter, the backend does not start and says why in plain English. The admin cannot change the password on the account page (it shows a note instead) and cannot use "Forgot password".

## 4. Functional requirements

Requirement IDs (FR-xx) are used by the milestones in the TRD.

### 4.1 Accounts (all roles)
- **FR-01** Register with email and password. Each role has its own portal, so there is no "I am a reader or publisher" choice:
  - **Reader:** `/login` and `/register` (name, email, password).
  - **Publisher:** `/publisher/login` and `/publisher/register` (name, organisation name, website, email, password).
  - **Admin:** `/admin/login` only. No registration, no password reset, and not linked from the public header or footer.
  Each portal page has its own heading, short copy, a short benefits list and its own colour accent (reader: blue tint, publisher: navy, admin: grey with a lock badge), plus cross links such as "Publishing a release? Publisher login".
- **FR-02** Log in and log out. Session lasts 7 days. On the reader and publisher logins, an email with no account gets "You are not registered yet" with a link to create an account, and a wrong password gets "The password is incorrect" with a link to reset it; each message also sits under its field, and what was typed is kept. Too many attempts get a message saying how long to wait. A reader or publisher who logs in through the other portal is told, only after the password is checked, "This is a publisher account, please use Publisher login" (or the reverse), with a link. The admin portal only ever says the email or password is incorrect, and has a stricter attempt limit. Protected pages send visitors to the right login and back: `/dashboard` to Publisher login, `/shortlist` and `/account` to Reader login, `/admin` to Admin login. Forgot and reset password pages are shared and link back to the right portal.
- **FR-03** Email verification link after registration. The user can ask for the link to be sent again.
- **FR-04** Forgot password and reset password by email link (link valid for 1 hour, single use).
- **FR-05** Password minimum 10 characters. Rate limits on login, register and reset.
- **FR-06** Logged-in users can change their name and password.

Acceptance: a new user can register, verify, log out, log in, and reset their password without admin help. Unverified users can log in but cannot submit a release.

### 4.2 Public site
- **FR-10 Homepage:** navy hero with headline, tagline, search and two actions (browse releases, publish a release); the lead featured release as a large card, then other featured releases; a grid of latest releases; industry cards with an icon and the number of releases; three how it works steps; call to action for publishers.
- **FR-11 Archive** (`/releases`): list of published releases as cards (image, title, summary, organisation, industry, region, date). Search box, filters for **industry**, **region** and **date range**, sort by newest or oldest, pagination (12 per page). Filters live in the URL so results can be shared. From 1024 px the filters sit in a bar; on smaller screens they open in a drawer from a Filters button that shows how many are active.
- **FR-12 Release page** (`/releases/{organisation-slug}/{title-slug}`, for example `/releases/kiwi-widgets-ltd/kiwi-widgets-opens-a-new-factory`; addresses used before December 2026, `/releases/{slug}`, redirect permanently to the new one): title, organisation name and logo, byline, published date, industry and region, cover image, rich text body, contact details for media enquiries, boilerplate ("About the organisation"), Save button, Share (copy link), Print. Related releases (same industry).
- **FR-13 SEO:** page titles and descriptions, Open Graph tags, `sitemap.xml`, `robots.txt`, canonical URLs. Demo releases are marked `noindex`.
- **FR-14 Empty and error states:** friendly messages for no results, 404, and "backend waking up" (hosted free tier can be slow on first request).
- **FR-15 Contact form** sends a message to the site owner's email. Spam protection: hidden honeypot field and rate limit.

### 4.3 Reader shortlist
- **FR-20** A **Save** button appears on every release card and release page.
- **FR-21** If a visitor clicks Save while logged out, they are asked to log in or register, then returned to the same page and the release is saved.
- **FR-22** `/shortlist` shows the reader's saved releases (newest saved first) with a Remove button. Maximum 500 saved items.
- **FR-23** Saved releases that are later unpublished show as "No longer available" with a Remove button.

### 4.4 Publisher
- **FR-30 Organisation profile:** name, website, short description, logo, default boilerplate, default media contact. A publisher has exactly one organisation in Phase 1.
- **FR-31 Verification:** a new organisation is **Pending**. Publishers can create drafts immediately but **cannot submit** until an admin sets the organisation to **Verified**. Admin can also **Suspend** an organisation (its releases stay hidden and it cannot submit).
- **FR-32 Release editor:** fields listed in section 6. Autosave is not required; an explicit **Save draft** button is.
- **FR-33 Rich text body:** the body is edited in a rich text editor (section 6.2).
- **FR-34 Images:** one cover image per release plus inline images in the body. Every image needs alt text.
- **FR-35 Submit for review:** the publisher ticks one declaration ("I am authorised to publish this release and the information is accurate") and submits. The system shows a clear list of anything missing.
- **FR-36 Status tracking:** the dashboard shows a summary card per status (with its count, also the filter) and lists the publisher’s releases with status badges. A rejected release shows the admin's reason and can be edited and resubmitted.
- **FR-37 Withdraw:** a publisher can delete a draft. A published release can only be unpublished by an admin (publisher can request this through the contact form).

### 4.5 Admin
- **FR-39 Admin overview** (`/admin/overview`, where the admin lands after login): totals for readers and publishers (new in the last 30 days, emails not confirmed), live releases (published in the last 30 days, featured), releases waiting for review (age of the oldest) and organisations to verify; releases and organisations by status; and a table of every publisher with its status and how many releases are live, waiting, in draft and in all, plus the last publication date, most live first. Counts on screen only: exports, reports over time and view analytics stay in section 10.
- **FR-40 Review queue** (`/admin`): summary cards per status, then pending releases, oldest first, with organisation, industry, region, submitted time, how long each has waited (highlighted from 2 days) and a Review action.
- **FR-41 Review page:** shows the release exactly as it will appear publicly, plus organisation info. Buttons: **Approve and publish** and **Reject** (reason required, minimum 20 characters).
- **FR-42 Decisions are recorded** with who, when and why (history kept even after resubmission).
- **FR-43 Unpublish** a published release (reason required). It disappears from public pages and shortlists.
- **FR-44 Feature / unfeature** a published release. Featured releases appear on the homepage.
- **FR-45 Organisations list:** filter by status, Verify, Suspend, Reactivate.
- **FR-46 Contact messages** are emailed, not stored. (A stored inbox is Phase 2.)

### 4.6 Emails (Phase 1 only)
1. Verify email address
2. Password reset
3. Release approved (to publisher)
4. Release rejected with reason (to publisher)
5. Organisation verified (to publisher)
6. Contact form message (to site owner)

In development emails print to the terminal so no provider is needed.

### 4.7 Static pages
Pages: **How it works, Why us, FAQs, Pricing, Editorial guidelines, Terms, Privacy, Contact, About.** Content is stored as files in the frontend code in Phase 1 (no editor for staff). The starting text is taken from the earlier project archive (see TRD section 13). The earlier project's Pricing page only says "Details coming soon" (no plans were defined), so Phase 1 keeps it as a "coming soon" page with a link to Contact. Real plans, if wanted, are added by the owner later; there is no checkout in Phase 1. The About page has no source text in the earlier project and must be written by the owner (a short draft will be provided).

Terms and Privacy are legal documents. The copied text is a starting draft and **must be reviewed by the owner or a lawyer before launch.**

### 4.8 Brand and visual design
The look comes from the logo (`frontend/public/assets/logo-tpr.png`): a navy serif wordmark, one blue bar, and a charcoal, letter-spaced tagline **"PUBLISH. BE SEEN. BE TRUSTED."** on white. The site should feel like an editorial, trustworthy newsroom.

**Colours**

| Name | Hex | Used for |
|---|---|---|
| Navy | `#001E50` | Headings, header and footer, primary buttons |
| Navy dark | `#00143A` | Hover on navy |
| Brand blue | `#0046B6` | Links, focus ring, accent bar, secondary buttons |
| Brand blue dark | `#003A99` | Hover on brand blue |
| Brand tint | `#E6EEFB` | Selected rows, info panels |
| Charcoal | `#393A3C` | Body text |
| Muted | `#5B5E63` | Secondary text |
| Line | `#D9DEE7` | Borders |
| Surface | `#F5F7FA` | Section backgrounds |
| White | `#FFFFFF` | Page background |
| Success / Warning / Danger | `#1B7F4B` / `#A15C00` / `#B42318` | Status only, always shown with a text label |

**Derived tints (Change 6).** Mixed from the colours above only, for depth, never for text on its own:

| Name | Value | Used for |
|---|---|---|
| Navy mid | `#0A2D6E` | Second stop of the navy gradient |
| Brand soft | `#C7D7F2` | Dashed empty state borders, illustration lines |
| Navy wash | `#F0F4FA` | Section bands between white sections |
| Navy gradient | `linear-gradient(135deg, #001E50, #0A2D6E)` | Homepage hero, publisher call to action, footer |

White text on both gradient stops passes AA (16.1:1 and 13.0:1); Line `#D9DEE7` text on them is 11.9:1 and 9.6:1. On Navy wash, Muted text is 5.9:1 and Brand blue 7.5:1.

**Type:** Source Serif 4 (bold) for headlines and release titles; Public Sans for everything else. Small uppercase, letter-spaced labels for eyebrows and tags.

**Rules**
1. Light theme only.
2. One primary action per screen, in navy.
3. Cards are white with a 1 px border and a 6 to 8 px radius.
4. Status badges: Draft grey, Pending warning, Published success, Rejected danger, Withdrawn grey outline. Colour is never the only signal; the badge always shows the status word.
5. A visible 2 px blue focus ring on every interactive element (white on navy backgrounds, where blue does not have enough contrast).
6. All text meets WCAG AA contrast (every pair above has been checked).
7. No per-page colours or one-off styles: pages use the shared components and design tokens only (TRD section 4.4).
8. Spacing follows one scale (4, 8, 12, 16, 24, 32, 48, 64, 96 px). Cards lift slightly on hover and show the focus ring when anything inside them has focus; motion is short (150 to 250 ms) and switched off when the visitor prefers reduced motion.
9. Icons are inline SVG line icons in `currentColor`, decorative next to visible text. Empty lists show a small inline illustration, one or two friendly sentences and, where it helps, one action.
10. **Copy rule:** no em dashes, en dashes or spaced hyphens as separators anywhere visible: pages, emails, demo content and seed data. Use a full stop, a comma, a colon or "to" for ranges ("9 to 5"). An automated test (`backend/test/copy-rule.test.ts`) fails the build on these characters.

**Header**
- Desktop (1024 px and wider): logo, main navigation (Releases, How it works, Pricing, About, with the current section marked), a search field that opens the archive search, then either a **Log in** menu (Reader login, Publisher login) and the navy **Publish** button (publisher registration), or, when logged in, an account menu showing the person's initials with Dashboard (publishers) or Shortlist (readers), Admin (admin only), Account and Log out.
- Below 1024 px: logo, a search button (opens a search field under the header) and a menu button that opens a full-height drawer holding search, the navigation, the login links or account links, and Publish. The drawer is a modal dialog: focus moves in and stays in, Escape closes it and returns focus to the menu button, and the page behind does not scroll.
- The header stays at the top while scrolling and gains a subtle shadow once the page has scrolled. The skip link stays first in the tab order; every control is at least 44 px; nothing overflows at 360 px. Menus are disclosure buttons with plain links, so they work the same with mouse, touch and keyboard.

## 5. Release lifecycle

```
            save                submit                approve
  (new) ──────────► DRAFT ───────────────► PENDING ───────────► PUBLISHED
                      ▲                       │                       │
                      │      reject (reason)  │                       │ unpublish (reason)
                      │                       ▼                       ▼
                      └─────────────────── REJECTED               WITHDRAWN
                         edit + resubmit
```

Rules:
1. Only the owning publisher can edit a **Draft** or **Rejected** release. Editing a Rejected release moves it back to Draft.
2. A **Pending** release is locked. The publisher cannot edit it (prevents changes after review started).
3. A **Published** release cannot be edited by the publisher. Corrections go through admin (unpublish, publisher fixes, resubmit as a new draft copy: "Duplicate as draft" is available on Withdrawn and Published releases).
4. Only an admin can publish, reject, unpublish or feature.
5. `publishedAt` is set on approval and never changes. The public address is made on first publication from the organisation slug and the title (lowercase, accents removed, at most 60 characters cut at a word, `-2`, `-3` if the organisation already used it) and never changes after that, even if the title or organisation name changes. The published date is shown on the page and in structured data, not in the address. Publisher and admin pages use `{title-slug}-{code}` (an 8 character code), never internal ids.

## 6. Release content

### 6.1 Fields

| Field | Required | Rules |
|---|---|---|
| Title | Yes | 10 to 120 characters |
| Summary | Yes | 30 to 300 characters, plain text, shown on cards and in search results |
| Body | Yes | Rich text, 50 to 1,500 words |
| Industry | Yes | One, from the fixed list (6.3) |
| Region | Yes | One, from the fixed list (6.4) |
| City or town | No | Free text, up to 80 characters |
| Byline | No | Up to 100 characters (for example "By Jane Smith, Communications Lead") |
| Cover image | No | JPG, PNG or WebP, up to 5 MB. Alt text required when an image is set |
| Media contact | Yes | Name and email required, phone optional |
| Boilerplate | No | Short "About the organisation" paragraph (plain text, up to 600 characters). Pre-filled from the organisation profile |
| Declaration | Yes, at submit | One checkbox |

Word and character limits are constants in one config file so they can be changed without code changes elsewhere.

### 6.2 Rich text body
The editor supports exactly this set and nothing else:

- Paragraphs, **bold**, *italic*
- Headings level 2 and level 3 (level 1 is the release title)
- Bulleted and numbered lists
- Block quote
- Links (http, https and mailto only)
- Inline images (uploaded through the platform, alt text required, optional caption)
- Horizontal rule
- Tables: insert, add or remove rows and columns, header row on or off, delete table, optional caption (shown above the table and read out by screen readers). At most 8 columns and 40 rows, no merged cells; each cell holds one paragraph of text with bold, italic and links. On release pages a wide table scrolls sideways inside its own box (navy header row, light borders), so the page never does, down to 360 px.

Not supported in Phase 1: video embeds, raw HTML, text colours, fonts, comments, tracked changes. Pasted content is cleaned to the allowed set.

### 6.3 Industries (starting list, editable by seed file)
Agriculture and Forestry · Arts, Culture and Media · Construction and Property · Education · Energy and Utilities · Finance and Insurance · Food and Beverage · Government and Public Sector · Health and Wellbeing · Hospitality and Tourism · Manufacturing · Non-profit and Community · Retail and E-commerce · Science and Research · Sport and Recreation · Technology and Software · Transport and Logistics · Other

### 6.4 Regions (New Zealand, 16 regions)
Northland · Auckland · Waikato · Bay of Plenty · Gisborne · Hawke's Bay · Taranaki · Manawatū-Whanganui · Wellington · Tasman · Nelson · Marlborough · West Coast · Canterbury · Otago · Southland

An extra entry **"National"** is available for releases that are not tied to one region.

## 7. Non-functional requirements

- **Performance:** public pages load in under 2.5 seconds on a mid-range phone on 4G (largest contentful paint). Archive responses under 500 ms on a warm server.
- **Accessibility:** WCAG 2.2 AA for public pages and forms (keyboard use, visible focus, contrast, labels, alt text).
- **Responsive:** works from 360 px wide phones to large desktops.
- **Security:** passwords hashed, httpOnly session cookie, input validated on the server, uploaded images validated, rich text sanitised, rate limits on sensitive actions.
- **Privacy:** collect only email, name, password hash and what the user enters. No tracking scripts in Phase 1. A user can request account deletion through the contact form (self-service deletion is Phase 2).
- **Reliability:** database backups come from the hosting provider (Neon). Health endpoint for uptime checks.
- **Maintainability:** one command to start each app, a README that works on a fresh machine, and at most four documents in the repository (README, PRD, TRD, API).

## 8. Success criteria for Phase 1

Phase 1 is done when all of the following are true:

1. A new person can follow the README and run both apps locally in under 15 minutes.
2. The end-to-end journey works on the deployed site: publisher registers, admin verifies, publisher writes and submits a release with images, admin approves, release is visible in archive search, a reader saves it to a shortlist.
3. All FR items in section 4 are implemented or explicitly moved to Phase 2 in writing.
4. Automated tests cover login, permissions, and every release status transition.
5. Public pages pass an accessibility check with no serious issues and have working SEO tags.
6. At least 12 realistic demo releases exist (from the sample content) and are marked as demo.

## 9. Future-proofing for other countries

Not built in Phase 1, but the design must not block it:

- Regions belong to a **Country** record (New Zealand is the first and only country at launch). Organisations and releases carry a country code that defaults to `NZ`.
- Site name, tagline, default country, timezone, currency and locale come from one site configuration file and are not hard-coded in components.
- Static page copy avoids unnecessary "New Zealand" wording except where it is genuinely about NZ.
- Dates are stored in UTC and displayed in the site timezone (`Pacific/Auckland` at launch).

Phase 2 or 3 then adds a country switcher, a regions list per country and per-country legal text.

## 10. Out of scope and roadmap

### Phase 1 (this document)
Everything in section 4.

### Phase 2 (after Phase 1 is live)
- Stored contact inbox and an admin notification centre
- RSS feeds (site, industry, region) and a "Follow industry or region" feature for readers
- Organisation public newsroom pages
- Multiple industries and regions per release
- Team members for an organisation (Owner and Contributor)
- Scheduled publishing
- MFA for admin
- Self-service account deletion
- Release analytics (views per release) for publishers

### Phase 3 and later
- Plans, billing and payments (Stripe)
- Multi-country support and country switcher
- Release versions and diff view for reviewers
- CMS for static pages
- Reports and CSV export
- Audit log
- Public API

Anything not listed in Phase 1 should not be added to Phase 1 without removing something of equal size.

## 11. Assumptions and open items

1. "Blog" content means a **release**. There is no separate blog section.
2. Reader login is optional. Reading and searching never require an account.
3. Industry and region lists in section 6 are a proposal and need owner approval.
4. The site owner's email for contact messages and the admin account email are provided by the owner at setup.
5. Email provider is **Brevo**. Emails can only be sent from a sender address verified in Brevo (`MAIL_FROM_EMAIL`). Before launch, verify the sender and authenticate the sending domain (SPF/DKIM) so verification and reset emails reach real inboxes.
6. Word limits (50 to 1,500) and the 5 MB image limit are starting values.
7. Legal text (Terms, Privacy) needs review before launch.
