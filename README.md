# IMAXX TV Admin

The staff dashboard for IMAXX TV, an OTT platform. One dashboard, with **Creator Management** as a section: catalogue (movies, series, episodes), media library,
home page builder, moderation, creators, live streams, users and roles, pricing and offers, transactions and refunds, rewards and referrals, notifications and support, and settings.

It is a standalone frontend demo. There is no backend, hosted database or credentials to set up: it runs from local seed data and a local SQLite file.
Payments, WhatsApp delivery, transcoding and AI subtitles are **simulated and labelled as such** in the UI.

> This folder is one half of the IMAXX demo. The viewer-facing website is a separate, standalone project in the sibling `view` folder.
> **The two apps do not share a database and do not sync.** Publishing a title here does not make it appear in the Viewer demo.
> Real Admin-to-Viewer publishing will go through the shared IMAXX backend or an explicitly configured staging API (see [Connecting a real API](#connecting-a-real-api)).

## Standalone folder

This folder (`admin`) is self-contained: it has its own `package.json`, `package-lock.json` and `node_modules`, and nothing is installed in the parent folder.
It does not import from the sibling `view` folder or from the old `apps/` and `packages/` folders. You can copy it anywhere and run `npm install` and `npm run build` there.
The Admin always runs on port 3001. Use PowerShell or any terminal, for example:

```powershell
cd "C:\Asynk clients\IMAXX OTT project\admin"
npm install
npm run dev
```

The local demo stores of the two apps **sync only once both are connected to a shared API**. Until then, changes made in one app never appear in the other.

## Quick start

Requirements: **Node 22.13 or newer** (the demo store uses the built-in `node:sqlite`; verified on v22.23.3) and npm 10+. Google Chrome is only needed for the browser tests.

```bash
npm install
npm run dev        # http://localhost:3001
```

The first request creates `.demo/imaxx-demo.db` and seeds it. The seed is deterministic, so everyone starts from the same data.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3001 |
| `npm run build` then `npm run start` | Production build and run on port 3001 |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm run seed` | Open the demo store, seeding it only when empty |
| `npm run reset` | Wipe and reseed the demo store (also Settings > Reset demo data, as a Super admin) |
| `npm run tmdb:import` | Optional: replace the seed catalogue with real TMDB titles (needs your own `TMDB_READ_ACCESS_TOKEN`). Add `-- --add` to keep the seed titles |
| `npm test` | Admin API checks, then browser checks (the app must be running) |

## Demo sign-ins

Password `admin1234`, on the login page (the buttons fill the email for you). Every address ends in `@imaxx.demo`.

| Account | Role | Sees |
| --- | --- | --- |
| `admin@` | Super admin | Everything, including roles, audit and settings |
| `content@` | Content manager | Catalogue, media, home page, live streams, analytics |
| `moderator@` | Moderator | Moderation, users (read), creators |
| `support@` | Support agent | Tickets, notifications, users (read) |
| `finance@` | Finance | Pricing, offers, transactions, rewards |
| `creator@` | Creator (Studio Kaveri, scoped) | Only Studio Kaveri's titles and live streams |
| `creator2@` | Creator (Rooftop Films, scoped) | Only Rooftop Films' titles and live streams |

Each role gets a different menu, and the server rejects routes outside the role (a direct URL shows an access-denied message).

## Configuration (all optional)

Copy `.env.example` to `.env`. Next.js reads it for the app; `tsx` scripts read it through `src/server/demo/env.ts`.

| Variable | Effect |
| --- | --- |
| `IMAXX_OPTIONAL_FEATURES` | Comma list from `adTier, gift, watchParty, tipping, ppv, menuI18n`. All off by default (shown in Settings) |
| `TMDB_READ_ACCESS_TOKEN` | TMDB **API Read Access Token**, server side only. Enables Import from TMDB in the title editor (text fields only) and `npm run tmdb:import`. Never sent to the browser or logged. Without it the editor offers bundled sample suggestions |
| `NEXT_PUBLIC_VIEWER_URL` | Optional base URL of a Viewer deployment that reads the same catalogue. Adds an "open title page" link to published titles. Public build-time value: no secrets |
| `IMAXX_DEMO_DIR`, `IMAXX_DEMO_DB` | Move the local store |

## How it is built

```
src/app/            Next.js App Router pages, plus thin route handlers: /api/demo/[...path], /art/[kind], /demo-assets/[...path]
src/components/     Admin UI (shell, content list and title editor, media library, home builder, moderation, creators, pricing, rewards, support, users, settings)
src/lib/client.ts   The one place the UI creates the API client, and the permission helper
src/api-client/     Typed feature methods the UI calls (publishTitle, saveHome, refund ...) and the transport
src/contracts/      Types and Zod schemas (including the permission list)
src/ui/             Shared UI kit (buttons, fields, dialogs, tables, toasts) and the design tokens in styles.css
src/server/demo/    The local demo backend: router, staff auth and permissions, title lifecycle and publish validation, billing, rewards, SQLite store, seed
assets/subs/        Sample subtitle files used by the seed
```

* UI code calls only the typed methods in `src/api-client`. A thin route handler hands each request to `src/server/demo/admin-routes.ts`.
* Permissions are enforced on the server for every route; the menu merely hides what a role cannot use. Creator accounts are scoped to their own titles and live streams.
* **Publishing is validated** (`publishProblems`): a synopsis, a valid and fully processed main video (or published episodes for a series), no unapproved subtitle drafts, pricing for rent/buy titles, a release date for Coming soon titles. The editor lists what blocks publishing.
* Subtitle AI drafts are labelled and must be approved before a title can publish. Uploads are validated by file signature, and a video gets only the rendition it really has.
* Decisions (moderation, refunds, unpublishing, creator status) need a reason and are saved in the audit log.

Shared field definitions (titles, episodes, publish state, artwork, viewing access): [docs/data-contract.md](docs/data-contract.md).

## Demo data and the Viewer app

* The seed is **fictional**: titles, people, prices and artwork are made up or generated. It also contains demo viewer accounts, plans and transactions so the Users, Pricing and Transactions screens have something to show.
* This Admin has its own seed and its own store. The Viewer project has a different one. They **do not sync**, even when run side by side on one machine.
* Sample **video clips are not included**: the Admin never plays them, and uploads are validated rather than played. The seeded media records point at Viewer-hosted clip paths that do not resolve here.
* Anything that needs both apps (publish reaching viewers, moderation of a real viewer report, support replies...) is listed in [docs/integration-tests.md](docs/integration-tests.md) as future integration testing.
* `npm run reset` returns to the seed.

### Optional: real TMDB data

`npm run tmdb:import` fetches about 70 real titles (posters, backdrops, cast photos, ratings, official YouTube trailers) with **your own** token and writes them to this app's local store.
Images load straight from TMDB's image servers; nothing is copied into the project.

* Replace mode re-points every stored reference (watch history, rentals, reviews, banners) to a new title of the same kind and access class. `-- --add` keeps the existing titles instead.
* `npm run reset` goes back to the fictional seed. TMDB data is free for non-commercial use under TMDB's terms. Check them before any commercial launch.
* The imported data lives only in `.demo/`, which is git-ignored. Do not commit TMDB data.

## Connecting a real API

Replace the demo pieces; the UI does not import `src/server/demo`.

| Demo piece | File | Replace with |
| --- | --- | --- |
| Transport | `src/api-client/core.ts` (`baseUrl`, `fetcher`) | Real API base URL and auth |
| Typed methods | `src/api-client/admin.ts` | Calls to the real IMAXX endpoints |
| Staff auth, roles, audit | `src/server/demo/admin-routes.ts` | Your staff identity and permission service |
| Refunds, invoices | `src/server/demo/billing.ts` | Payment gateway |
| Uploads, transcoding, subtitles | `admin-routes.ts` (media section) | Object storage and a transcoding pipeline |
| Metadata lookup | `src/server/demo/tmdb.ts` | Keep (server side) or your catalogue source |
| Persistence and seed | `store.ts`, `seed.ts` | Your database |

The `/api/demo/*` route shapes are a **demo contract**, not the IMAXX API.

## Tests

The app must be running (`npm run dev`, or `npm run build && npm run start`). The API suite resets the demo store first.

* `npm run test:api` runs `scripts/e2e.mjs`: title lifecycle (create, validate, edit, publish, unpublish, delete), moderation and support decisions, rewards rules, role and creator scoping, home builder, subtitle approval gate, upload validation, creator live streams, Creator Management, refunds, CSV export.
* `npm run test:ui` runs `scripts/ui-flows.mjs` in Chrome via Playwright: role menus and access denial, editing a title, the publish panel, Creator Management, and publishing a title.
* `scripts/fixtures/sample-upload.mp4` is a small generated clip used to test upload validation.
* `scripts/tour.mjs` and `scripts/shot.mjs` are helpers that visit pages and report overflow and console errors.

## Known limits

* Tested in Chrome only. No Safari or Firefox. No screen-reader pass (semantic markup, labels, focus rings and keyboard paths are in place).
* Admin flows are checked in the browser for sign-in as two roles, access denial, creating, editing and publishing a title, and Creator Management. Other screens are checked by loading them and through the API checks, not by clicking every control.
* Not built, because they need providers: real payment refunds, WhatsApp delivery, a transcoding pipeline, real AI subtitle generation.
#   i m a x x - o t t - a d m i n  
 