# Laptop Zone — Client (React + Vite)

React 19 + Vite frontend for Laptop Zone, connected to the `Server/` API.
Phases 3–6 delivered the storefront, admin catalogue/inventory/inquiry
management, and Cloudinary image uploads. Phase 7 adds featured products,
promotional pricing, badges/highlights, flexible specs, wholesale inquiries,
business settings, SEO metadata endpoints, customer UX improvements, a
real-count admin dashboard, and Phase 7 tests. The homepage hero is the
original static component (Phase 7 hero management was rolled back).

## Setup

```bash
cd Client
npm install
```

Copy `.env.example` to `.env` if the API is not on the default URL:

```text
VITE_API_URL=http://localhost:5000/api
```

Only `VITE_API_URL` belongs in the client environment. **Never** add Cloudinary
credentials or any `VITE_CLOUDINARY_*` variable — every `VITE_*` value is
embedded in the browser bundle. Cloudinary upload signatures are requested from
the authenticated `POST /api/uploads/signature` endpoint on the server.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Production build to `dist/` (see Deployment below). |
| `npm run lint` | ESLint over the project. |
| `npm test` | Run Vitest unit/component tests once (`vitest run`). |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run preview` | Preview the production build. |

## Production build and deployment

The client is a static React SPA. The build outputs to `dist/`; hosting it
requires the deployment decisions below. No provider is assumed — the steps
work on any static host, CDN, or web server.

- **API URL is fixed at build time.** `VITE_API_URL` is embedded into the
  bundle by Vite, so set it to the **public** URL of the deployed API before
  running `npm run build`:

  ```text
  VITE_API_URL=https://api.yourdomain.com/api
  ```

  The client sends requests to `${VITE_API_URL}/products`,
  `${VITE_API_URL}/settings/public`, etc. There is no runtime API URL
  setting — you must rebuild after changing it.

- **SPA fallback is required.** The app uses `BrowserRouter`, so the host must
  serve `index.html` for every unmatched path (`/products`, `/admin/inquiries`,
  `/products/my-laptop`, …). On a typical web server this is a catch-all
  rewrite to `/index.html` (e.g. an nginx `try_files $uri /index.html;` rule or
  the static-hosting equivalent). Without it, deep links and page refreshes
  return 404s.

- **The API is a separate service.** This client does not serve the backend.
  The Express API in `Server/` must be deployed independently and its origin
  added to the server's `CLIENT_URL` allowlist (see `Server/README.md`).

- **No SEO server-side rendering.** `sitemap.xml` and `robots.txt` are served
  by the API (`GET /sitemap.xml`, `GET /robots.txt` on the API origin). Social
  crawlers that do not execute JavaScript will not see the client-side
  per-page Open Graph tags.

- **Cloudinary uploads stay server-side.** Never set `VITE_CLOUDINARY_*`
  variables; credentials live in `Server/.env` only.

### Deployment checklist

1. Deploy `Server/` (see `Server/README.md`) and note its public origin.
2. Build the client with `VITE_API_URL` set to that origin: `npm run build`.
3. Host `dist/` with a SPA fallback to `index.html`.
4. Set the client origin in the server's `CLIENT_URL` (comma-separated) and
   restart the server.
5. Verify `GET https://api.yourdomain.com/api/health` returns
   `{ "success": true, "status": "ok", ... }`.

### Outstanding deployment decisions (need owner approval)

- **Hosting provider for the static client** (static host/CDN vs. web server)
  and where the SPA fallback will be configured.
- **Hosting provider for the API** and how the reverse proxy is configured
  (see `Server/README.md` for `trust proxy`, TLS/security headers, and gzip).
- **Public domain(s)** for `CLIENT_URL` and the `siteUrl` business setting
  (used for canonical URLs and the sitemap origin).
- **MongoDB hosting** (e.g. MongoDB Atlas) and whether it is a replica set
  (required for transactional product/category writes).
- **Cloudinary account** for image uploads (`CLOUDINARY_*` in `Server/.env`).
- **Rate-limiter storage**: the backend limiters are in-memory and per process;
  a multi-instance deployment should use a shared store such as Redis.

### Known limitations

- The admin bearer token is stored in `sessionStorage` (scoped to one tab,
  cleared on close). It remains readable by JavaScript, so XSS is a residual
  risk until the backend moves to HttpOnly cookies.
- The production build still reports Vite's large-chunk advisory. The admin
  routes are now code-split (`React.lazy`) and load on demand; the remaining
  initial chunk is the storefront plus shared framework code
  (React, React Router, axios, icon sets).

## Phase 7 features

### Customer storefront

- **Hero:** `components/home/Hero.jsx` is the original static hero with its
  built-in headline, description, image, and Shop Laptops / Wholesale
  Inquiry CTAs. It does not call any hero configuration API.
- **Featured products:** `components/home/FeaturedProducts.jsx` loads active
  featured products (`GET /api/products/featured`), keeps Laptop/Accessory
  tabs, and shows loading, empty, and retryable error states.
- **Promotions, badges, highlights, specs:** `services/adapters.js` maps
  public products to `price`, `oldPrice`, `saleActive`, `discountPercent`,
  allowlisted `badges`, `highlights`, and only-populated `specEntries`.
  `ProductCard.jsx`, `ProductDetails.jsx`, and `SpecsTable.jsx` display the
  active sale price/regular price/discount, badges, highlights, and grouped
  specs (accessories are not forced into laptop specification fields).
- **Wholesale inquiries:** `InquiryForm.jsx` renders the optional
  business/wholesale fieldset (contact person, business name, WhatsApp,
  product of interest, estimated quantity) when `inquiryType="Wholesale"`,
  validates locally, and maps payloads through `services/inquiryService.js`.
  The customer UI never shows wholesale prices or internal notes and has no
  online wholesale ordering.
- **Business settings:** `SiteSettingsContext.jsx` loads
  `GET /api/settings/public`, updates contact/WhatsApp helpers, and refreshes
  on the `lz:public-settings-updated` event. `Header`, `Footer`, `Contact`,
  `FloatingWhatsApp`, and policy/contact views use these values with built-in
  fallbacks when fields are missing.
- **SEO:** `hooks/usePageMeta.js` sets per-page title, description, robots,
  canonical URL, Open Graph, Twitter card, and JSON-LD. `ProductDetails.jsx`
  supplies product-specific metadata and accurate Product structured data
  without wholesale price, fake ratings, or stock claims. The server serves
  `/sitemap.xml` and `/robots.txt` (no SSR migration).

### Admin

- **Products:** `AdminProducts.jsx` and `AdminProductForm.jsx` support the
  featured toggle, featured ordering, sale price/start/end dates, allowlisted
  badges, highlights, and flexible grouped specs/additional fields.
- **Inquiries:** `AdminInquiries.jsx` and `AdminInquiryDetails.jsx` filter by
  inquiry type (including Wholesale), view business details and quantities,
  update status, save private internal notes, and delete with confirmation.
- **Business settings:** `AdminSettings.jsx` edits business name, owner name,
  business rating, tagline, description, phone, WhatsApp, email, address, map
  URL, opening hours, social links, footer text, and site URL, with
  client-side validation and server error mapping.
- **Dashboard:** `AdminDashboard.jsx` shows real counts aggregated from the
  live admin APIs (products total/active/featured, low/out-of-stock inventory,
  inquiries total/new/unread, inquiry type mix including wholesale, recent
  inquiries and products) with shortcuts to admin sections. No fabricated
  analytics are shown. `src/services/dashboardService.js` also wraps the
  backend `GET /api/admin/dashboard` summary endpoint.

## Image uploads (Phase 6)

- `src/services/uploadService.js` validates image metadata
  (jpg/jpeg/png/webp/avif/gif, MIME/extension match, 8 MB limit), requests a
  short-lived signature via `/api/uploads/signature`, uploads directly to
  Cloudinary with `XMLHttpRequest` for progress events, and calls the
  admin-only `/api/uploads/cleanup` endpoint for unsaved uploads. Managed
  public IDs cover `laptop-zone/products/` and `laptop-zone/categories/`.
- `ProductImagePicker.jsx` supports multi-image uploads (picker or drag/drop,
  previews, progress, retry/cancel, remove, reorder, 12-image limit, bundled
  images, manual URLs).
- `CategoryImageField.jsx` supports one category image with preview, progress,
  retry/discard, replace/remove, bundled images, and manual URLs.

Uploads require Cloudinary credentials in `Server/.env`
(`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`). See
`Server/README.md` for backend endpoints, validation limits, and safe cleanup
behavior.

## Tests

`npm test` currently runs **57 Vitest tests across 11 files**:

- `src/services/uploadService.test.js` — validation, signature checks, XHR
  progress, error/timeout/abort mapping, cleanup calls, and rejection of
  non-product/category public IDs (including legacy hero IDs).
- `src/components/admin/ProductImagePicker.test.jsx` — multi-file uploads,
  progress, failure/retry, duplicate prevention, removal cleanup, reorder, and
  image-limit UI.
- `src/components/admin/CategoryImageField.test.jsx` — preview badges, upload
  progress, failure/retry/discard, replace, drop, remove, and local validation.
- `src/services/adapters.phase7.test.js` — public/admin product sale, badge,
  highlight, and spec normalization; settings fallbacks; wholesale inquiry
  mapping.
- `src/services/inquiryService.test.js` — wholesale payload mapping,
  optional-field omission, client-managed field stripping, admin filters and
  notes/status/delete endpoints.
- `src/components/common/InquiryForm.test.jsx` — wholesale fieldset, local
  validation, payload submission, success/error states, and compact general
  inquiries.
- `src/hooks/usePageMeta.test.jsx` — title/description/canonical/Open Graph/
  Twitter/robots/JSON-LD and lifecycle fallbacks.
- `src/components/products/ProductCard.test.jsx` — active sale and regular
  price display, discount/badges/highlights, honest stock label, and WhatsApp
  link.
- `src/components/home/Hero.test.jsx` — original static hero copy, image,
  CTAs, trust items, and no hero configuration API call.
- `src/components/home/FeaturedProducts.test.jsx` — empty, error/retry, and
  Laptop/Accessory tab states.
- `src/pages/admin/AdminDashboard.test.jsx` — live product/featured/stock/
  inquiry counts, wholesale type mix, and shortcut links from mocked admin
  services.

Tests mock services/components as needed and do not require a running API or a
real Cloudinary account. `npm run lint` and `npm run build` pass; the build
reports only Vite's large-chunk advisory. Live Cloudinary upload verification
still requires configured credentials and manual testing.
