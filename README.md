# Laptop Zone

A two-part application: a React 19 + Vite storefront (`Client/`) and an
Express 5 + MongoDB (Mongoose) API (`Server/`).

- **Customer storefront:** home, product catalogue (search, filters, sort,
  pagination), product details, featured products, promotional pricing,
  badges/highlights/specs, wholesale inquiry form, business settings-driven
  contact info, client-side SEO metadata.
- **Admin area:** login, dashboard with real counts, product/category
  management, inventory management, inquiry management (with private internal
  notes), business settings, and Cloudinary image uploads (signed direct
  uploads; credentials are server-side only).
- **SEO endpoints:** `GET /sitemap.xml` and `GET /robots.txt` are served by
  the API.

Phases 1–7 are complete (Phase 7 Hero Management was rolled back; the homepage
hero is the original static component). This repository is prepared for
deployment but has **not** been deployed. Cart, checkout, orders, payments,
customer accounts, and reviews are intentionally out of scope.

## Repository layout

```text
React App/
├─ Client/            React + Vite storefront (static SPA build → dist/)
│  ├─ .env.example    VITE_API_URL only — never Cloudinary credentials
│  └─ README.md       Client setup, scripts, tests, deployment
├─ Server/            Express 5 + Mongoose API
│  ├─ .env.example    Server environment placeholders (see below)
│  └─ README.md       Full API, validation, security, and deployment docs
└─ README.md          This file
```

## Prerequisites

- Node.js 20+ (both apps use modern syntax; `Server` is CommonJS, `Client` is
  ESM). Tested locally with Node 22/23-class tooling.
- MongoDB: local instance, or MongoDB Atlas (Atlas clusters are replica sets,
  which enable transactional product/category writes).
- Cloudinary account (only needed for image uploads; the catalogue works
  without it until all three `CLOUDINARY_*` variables are set).
- A way to run two processes locally (two terminals, or
  `concurrently`-style tooling).

## Quick start (local development)

1. **Server** — create `Server/.env` from `Server/.env.example` and fill in
   `MONGODB_URI`, `JWT_SECRET` (≥ 32 random characters), and
   `CLIENT_URL=http://localhost:5173`. `CLOUDINARY_*` are optional.
   ```bash
   cd Server
   npm install
   npm run dev          # API on http://localhost:5000
   ```

2. **Provision the first admin** (one-time):
   ```bash
   cd Server
   npm run admin:create   # uses ADMIN_EMAIL / ADMIN_PASSWORD from Server/.env
   ```
   Remove `ADMIN_PASSWORD` from `.env` afterwards.

3. **Client** — `VITE_API_URL` defaults to `http://localhost:5000/api`, so a
   `.env` is optional for local work.
   ```bash
   cd Client
   npm install
   npm run dev          # Vite on http://localhost:5173
   ```

Open http://localhost:5173. Admin area is at http://localhost:5173/admin/login.

## Environment variables

**Client** (`Client/.env.example`):

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Base URL of the API including the `/api` prefix, e.g. `http://localhost:5000/api`. Embedded at build time. |

Never add `VITE_CLOUDINARY_*` or any other secret to the client.

**Server** (`Server/.env.example`) — see `Server/README.md` for details:

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No (default 5000) | API port. |
| `NODE_ENV` | No (default development) | `development`, `test`, or `production`. |
| `MONGODB_URI` | Yes | MongoDB connection string (`mongodb://` or `mongodb+srv://`). |
| `JWT_SECRET` | Yes | ≥ 32 chars; signs admin tokens. |
| `JWT_EXPIRES_IN` | No (default `2h`) | Admin token lifetime. |
| `CLIENT_URL` | Production only | Comma-separated allowed frontend origins. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin:create` only | First-admin provisioning; remove the password afterwards. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Uploads only | Server-side Cloudinary credentials. |

## Commands

| Where | Command | Purpose |
| --- | --- | --- |
| Server | `npm run dev` | API with nodemon. |
| Server | `npm start` | API with Node (production). |
| Server | `npm run admin:create` | Provision one admin. |
| Server | `npm run images:retry-cleanup` | Retry queued Cloudinary deletions. |
| Server | `npm test` | 137 mocked/model tests, no DB needed. |
| Server | `npm run test:integration` | 8 real-Mongo tests on the dedicated `laptopzone_phase4_test` DB (opt-in). |
| Client | `npm run dev` | Vite dev server. |
| Client | `npm run build` | Production build to `dist/`. |
| Client | `npm run lint` | ESLint. |
| Client | `npm test` | 57 Vitest tests. |
| Client | `npm run preview` | Preview the production build. |

## Production build and deployment

Platform-neutral instructions and hosting decisions are documented in
`Client/README.md` and `Server/README.md`. The key points:

1. Deploy `Server/` first (`NODE_ENV=production`, `CLIENT_URL`, MongoDB,
   JWT, optionally Cloudinary). Health check: `GET /api/health`.
2. Build the client with `VITE_API_URL` pointing at the deployed API:
   `npm run build` in `Client/`.
3. Host `Client/dist/` with an SPA fallback to `index.html` (required by
   `BrowserRouter`).
4. Add the client origin to the server's `CLIENT_URL` and restart.

Hosting-specific decisions that still need owner approval are listed in both
READMEs (provider, domains, reverse-proxy hops/`trust proxy`, security headers
and gzip at the proxy, rate-limiter storage for multiple instances, MongoDB
replica-set hosting, Cloudinary account).

## Security notes

- No public registration; one admin provisioned by script. Passwords are
  bcrypt-hashed (12 rounds) and never returned.
- Every admin route requires a valid JWT (`requireAdminAuth`) and sends
  `Cache-Control: no-store`. Tokens are re-validated against the active admin
  in MongoDB on every request.
- CORS allowlist only (`CLIENT_URL`); no wildcard. `X-Powered-By` disabled;
  `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` set.
- Request body limit 100 kB; malformed/oversized JSON returns safe errors.
- Login (10/15 min per IP+email) and inquiry (30/10 min per IP) rate limiters
  are in-memory and per process.
- Error responses never include stack traces, connection strings, or secrets;
  internal errors are logged with credentials redacted.
- Cloudinary credentials are read only on the server, never exposed via
  `VITE_*`, never returned by any endpoint. Uploads are server-signed,
  folder-bounded, and cleanup is reference-checked with a durable retry queue.
- The admin bearer token lives in `sessionStorage`; it is readable by
  JavaScript, so XSS remains a residual risk until the backend moves to
  HttpOnly cookies. Logout is stateless (no token denylist).
- Render inquiry/settings text as plain text, never raw HTML (no
  sanitization is performed).

## Known limitations and outstanding decisions

- Deployment has not been performed; hosting providers and domains are
  undecided (see the “Outstanding deployment decisions” sections in each
  README).
- Rate limiters are per-process; multi-instance deployments need a shared
  store (e.g. Redis).
- Standalone (non-replica-set) MongoDB loses multi-document transactions;
  product/category writes then fall back to best-effort compensation.
- No server-side rendering: social crawlers without JavaScript do not see the
  client-side Open Graph tags (sitemap/robots are served by the API).
- Cloudinary live upload/delete verification still requires configured
  credentials and manual testing in the admin UI.
- Abandoned uploads: images removed from an unsaved product form before
  saving are cleaned up, but navigating away from the product form without
  saving may leave uploaded assets orphaned in Cloudinary (the backend never
  deletes referenced assets; run the retry script on a schedule).
- `minPrice`/`maxPrice` filters and price sorting compare `retailPrice`, not
  the active sale price.
- Wholesale requests are inquiries only — there is no online wholesale
  ordering or wholesale price exposure.
