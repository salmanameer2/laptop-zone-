# Laptop Zone — Server (Phases 3–7)

Express 5 + MongoDB (Mongoose) API for Laptop Zone. Phase 3 delivered the
backend foundation, admin authentication, and admin provisioning script.
Phase 4 adds the catalogue and business APIs: Products, Categories, Inventory,
and Inquiries, with validation, security hardening, and tests. Phase 6 adds
admin-only Cloudinary image uploads: server-signed direct-upload parameters,
post-write safe cleanup, and a durable cleanup retry queue. Phase 7 adds
featured-product ordering, promotional pricing, allowlisted badges/highlights,
flexible product specifications, wholesale inquiry fields and internal notes,
singleton business settings, real dashboard counts, and sitemap/robots SEO
endpoints. The homepage hero is the original static storefront component; the
Phase 7 hero management API and admin UI have been removed.

The React frontend under `Client/` consumes these APIs, including the admin
settings/dashboard views and the Phase 6 image upload controls. Cart,
checkout, orders, payments, reviews, customer accounts, and deployment are
outside the scope of Phases 3–7.

## Project structure

```text
Server/
├─ config/
│  ├─ cloudinary.js             # Server-only Cloudinary credentials + SDK setup
│  ├─ db.js                    # Mongoose connection, safe error formatting
│  └─ env.js                   # dotenv loading and configuration validation
├─ controllers/
│  ├─ authController.js        # login, me, logout handlers
│  ├─ productController.js     # public + admin product handlers (incl. featured)
│  ├─ categoryController.js    # public + admin category handlers
│  ├─ inventoryController.js   # admin inventory handlers
│  ├─ inquiryController.js     # public submit + admin inquiry/notes handlers
│  ├─ settingsController.js    # public + admin business settings handlers
│  ├─ dashboardController.js   # real-count admin dashboard summary
│  └─ uploadController.js      # admin upload signature + cleanup handlers
├─ middleware/
│  ├─ authMiddleware.js        # Bearer JWT verification + active admin lookup
│  ├─ cacheMiddleware.js       # Cache-Control: no-store for admin responses
│  ├─ errorMiddleware.js       # 404 handler and central error handler
│  └─ rateLimitMiddleware.js   # In-memory rate limiter (login + inquiries)
├─ models/
│  ├─ Admin.js                 # Admin account model
│  ├─ Product.js               # Product catalogue model
│  ├─ Category.js              # Product category model
│  ├─ Inventory.js             # Authoritative per-product stock record
│  ├─ Inquiry.js               # Customer inquiry model (incl. wholesale fields)
│  ├─ BusinessSettings.js      # Singleton public business settings document
│  └─ ImageCleanupTask.js      # Durable queue for failed/deferred Cloudinary deletions
├─ routes/
│  ├─ authRoutes.js            # /api/auth routes
│  ├─ productRoutes.js         # /api/products routes
│  ├─ categoryRoutes.js        # /api/categories routes
│  ├─ inventoryRoutes.js       # /api/inventory routes
│  ├─ inquiryRoutes.js         # /api/inquiries routes
│  ├─ settingsRoutes.js        # /api/settings routes (public + admin)
│  ├─ adminRoutes.js           # /api/admin/dashboard route (admin only)
│  ├─ seoRoutes.js             # /sitemap.xml and /robots.txt
│  └─ uploadRoutes.js          # /api/uploads routes (admin only)
├─ scripts/
│  ├─ createAdmin.js           # `npm run admin:create`
│  └─ retryImageCleanup.js     # `npm run images:retry-cleanup`
├─ services/
│  ├─ adminService.js          # Admin creation logic
│  ├─ authService.js           # Credential verification and JWT handling
│  ├─ cloudinaryService.js     # Signing, managed-ID parsing, cleanup + retry logic
│  ├─ productService.js        # Product queries, featured listing, transactional writes
│  ├─ categoryService.js       # Category queries, counts, safe deletion
│  ├─ inventoryService.js      # Atomic stock operations and low-stock filters
│  ├─ inquiryService.js        # Public submission + admin inquiry management
│  ├─ settingsService.js       # Singleton business settings read/upsert
│  ├─ dashboardService.js      # Live product/inventory/inquiry counts
│  └─ seoService.js            # sitemap.xml and robots.txt builders
├─ tests/
│  ├─ phase3.test.js           # Phase 3 tests (mocked DB)
│  ├─ phase4-models.test.js    # Model validation/serialization/index tests
│  ├─ phase4-products.test.js  # Product API tests (mocked models)
│  ├─ phase4-categories.test.js
│  ├─ phase4-inventory.test.js
│  ├─ phase4-inquiries.test.js
│  ├─ phase4-security.test.js  # Auth, ObjectId, injection, body-limit tests
│  ├─ phase4-integration.test.js # Real MongoDB tests (opt-in script)
│  ├─ phase6-uploads.test.js   # Cloudinary upload/cleanup tests (mocked SDK)
│  ├─ phase7.test.js           # Phase 7 products/settings/inquiries/SEO/dashboard tests
│  └─ helpers/phase4TestUtils.js
├─ utils/
│  ├─ AppError.js
│  ├─ catalogConstants.js      # Shared enums, defaults, and limits
│  ├─ httpResponses.js         # Success/validation/pagination helpers
│  ├─ mongoErrors.js           # Duplicate-key mapping to safe 409 errors
│  ├─ passwords.js
│  ├─ serializers.js           # Public/admin allowlist serializers + sale state
│  ├─ siteDefaults.js          # Fallback business settings content
│  ├─ transactions.js          # Replica-set transaction helper with fallback
│  └─ uploadConstants.js       # Upload folders (product/category), formats, limits
├─ validators/
│  ├─ authValidators.js
│  ├─ commonValidators.js      # Shared string/query/ObjectId validation
│  ├─ productValidators.js
│  ├─ categoryValidators.js
│  ├─ inventoryValidators.js
│  ├─ inquiryValidators.js
│  ├─ settingsValidators.js    # Business settings/URL/phone validation
│  └─ uploadValidators.js
├─ server.js                   # Express app and startup/shutdown
├─ .env.example                # Placeholders only
└─ .gitignore                  # Ignores .env, node_modules, logs
```

The project is CommonJS (`"type": "commonjs"`). Phase 6 adds the server-side
`cloudinary` SDK dependency; all Cloudinary SDK calls stay in `Server/`.

## Environment configuration

Copy `.env.example` to `.env` and fill in your own values. `.env` is ignored by
Git; never commit real credentials.

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No (default `5000`) | Port the API listens on. |
| `NODE_ENV` | No (default `development`) | `development`, `test`, or `production`. |
| `MONGODB_URI` | Yes | Your own MongoDB or MongoDB Atlas connection string. Must use `mongodb://` or `mongodb+srv://`. |
| `JWT_SECRET` | Yes | Random secret, at least 32 characters. Used to sign admin tokens. |
| `JWT_EXPIRES_IN` | No (default `2h`) | Token lifetime, e.g. `30m`, `2h`, `7d`. |
| `CLIENT_URL` | Required in production; dev fallback `http://localhost:5173` | Allowed frontend origin(s), comma-separated. No wildcard CORS. |
| `ADMIN_EMAIL` | Only for `npm run admin:create` | Email of the admin to provision. |
| `ADMIN_PASSWORD` | Only for `npm run admin:create` | Password for the admin to provision. Remove after provisioning. |
| `CLOUDINARY_CLOUD_NAME` | Required for uploads | Your Cloudinary cloud name. Server env only. |
| `CLOUDINARY_API_KEY` | Required for uploads | Cloudinary API key sent with the signed upload request. Server env only. |
| `CLOUDINARY_API_SECRET` | Required for uploads | Signs uploads and authorises deletions. **Server-only secret** — never prefix with `VITE_`, return in a response, log, or commit. |

Cloudinary uploads stay disabled until all three Cloudinary variables are set.
The rest of the catalogue API works without them; signature requests return a
clear safe service-unavailable error, and post-write cleanup is queued for retry
once credentials are added. Configuration validation errors name only the
problem variable and never echo values. Find the credentials in the Cloudinary
dashboard. For local setup, put them in `Server/.env` only — do not add them to
`Client/.env` or any `VITE_*` variable, because every `VITE_*` value is bundled
into browser code.

Phase 7 adds no new environment variables. `sitemap.xml` and `robots.txt` use
the business settings `siteUrl` when it is set to a valid `http(s)` URL;
otherwise they fall back to the first `CLIENT_URL` origin (or
`http://localhost:5173` in local development).

### MongoDB replica set requirement

Product creation/deletion and category deletion use multi-document
transactions when the connected deployment supports them. **A MongoDB replica
set is required for full transactional safety** — MongoDB Atlas clusters are
replica sets, or you can run a local replica set.

- On a replica set / Atlas cluster, writes run inside a MongoDB transaction and
  commit or roll back atomically.
- On a standalone server that does not support transactions, the helper falls
  back to non-transactional execution. Product creation compensates by deleting
  the product if inventory creation fails, so a product is not left without an
  inventory record, but this fallback is best-effort rather than atomic.
- Stock adjustments themselves are single-document atomic `findOneAndUpdate`
  operations and do not require transactions.

Generate a JWT secret (for example, in PowerShell or Git Bash) with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

No MongoDB connection string is provided or hardcoded in this repository. You
must supply your own `MONGODB_URI`.

## Scripts

Run these from `Server/`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the API with nodemon (development). |
| `npm start` | Start the API with Node. |
| `npm run admin:create` | Provision one admin account from environment variables. |
| `npm run images:retry-cleanup` | Process queued Cloudinary cleanup tasks from `ImageCleanupTask` (needs `MONGODB_URI` and Cloudinary credentials). Safe to run repeatedly; run manually or from a scheduler. |
| `npm test` | Run Phase 3, Phase 4, Phase 6, and Phase 7 mocked/model tests (no database or real Cloudinary account required). |
| `npm run test:integration` | Run Phase 4 real MongoDB integration tests. Uses `MONGODB_URI` from the environment or `Server/.env`, always targets the dedicated `laptopzone_phase4_test` database, and drops that database before and after the run. |

## Admin provisioning

There is no public registration endpoint and no default/demo credentials in
the database. To create the first admin:

1. Ensure `MONGODB_URI` and `JWT_SECRET` are set in `Server/.env`.
2. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `Server/.env` (or in your shell
   environment for one command only).
3. Run:

   ```bash
   cd Server
   npm run admin:create
   ```

4. Remove `ADMIN_PASSWORD` from `.env` after provisioning.

Password requirements enforced by the script: at least 8 characters, 72 bytes
or fewer (bcrypt limit), and at least one letter and one number. The script
hashes the password with bcrypt (12 salt rounds), stores only the hash, never
prints the password or hash, and refuses to create a duplicate admin for an
email that already exists.

## Authentication approach (Phase 3, unchanged)

- Passwords are hashed with **bcrypt** and stored as `passwordHash` with
  `select: false` on the schema. Password hashes are never returned by any
  endpoint or log.
- `POST /api/auth/login` returns a **JWT Bearer token** signed with HS256 using
  `JWT_SECRET`, valid for `JWT_EXPIRES_IN`. Tokens include `sub` (admin id),
  `role`, issuer `laptop-zone-api`, and audience `laptop-zone-admin`.
- Protected requests send `Authorization: Bearer <token>`. Every Product,
  Category, Inventory, and Inquiry admin route uses the existing
  `requireAdminAuth` middleware.
- Invalid, expired, malformed, or wrong-secret tokens are rejected with `401`.
  The token subject is re-checked against an active admin in MongoDB.
- Invalid login attempts return the same generic message whether the email is
  unknown, the password is wrong, or the account is inactive. A dummy bcrypt
  comparison is used for unknown emails to reduce timing differences.
- **Logout is stateless for Bearer tokens.** `POST /api/auth/logout` returns a
  success response; the server cannot revoke an individual bearer token before
  its expiry. During Phase 5 the frontend must delete its stored token on
  logout. There is currently no server-side token denylist/refresh-token store.
- **Login rate limiting:** 10 attempts per 15 minutes per IP + email (successful
  login resets the counter for that key). The limiter is in-memory,
  dependency-free, and per process.
- **Inquiry rate limiting:** public `POST /api/inquiries` allows 30 submissions
  per 10 minutes per IP. This limiter is also in-memory and per process.

## Data models and relationships

| Model | Key fields | Notes |
| --- | --- | --- |
| `Product` | `name`, `slug`, `sku`, `brand`, `category` (ObjectId ref `Category`), `type` (`Laptop`/`Accessory`), `condition` (`New`/`Used`/`Refurbished`), `shortDescription`, `description`, `specifications` (`processor`, `ram`, `storage`, `graphics`, `display`, `operatingSystem`, `connectivity`, `battery`, `additional[]`), `retailPrice`, `wholesalePrice`, `salePrice`, `saleStartDate`, `saleEndDate`, `badges`, `highlights`, `images` (`url`, `publicId`, `alt`, `isPrimary`), `featured`, `featuredOrder`, `status` (`Active`/`Draft`/`Archived`), timestamps | Unique `sku` and `slug`; indexes on `brand`, `category`, `status`, `type`, `createdAt`, `{ status, featured, featuredOrder, createdAt }`, and `badges`. At least one image is required when `status` is `Active`. `wholesalePrice` is excluded by default from document serialization and never returned by public APIs. Phase 7 fields are optional and backward compatible: `salePrice` (positive, below `retailPrice`), sale dates (`saleEndDate >= saleStartDate`), up to 3 badges from the allowlist, up to 6 highlights (60 chars each), and `featuredOrder` (0–9999, default 0). Spec fields are optional; accessories are not required to fill laptop specs. |
| `Category` | `name`, `slug`, `description`, `type` (`Laptop`/`Accessory`), `image` (`url`, `publicId`, `alt`), `status` (`Active`/`Inactive`), timestamps | Unique `slug`; auto-generated from `name` when omitted. API responses include a computed `productCount`. |
| `Inventory` | `product` (unique ObjectId ref `Product`), `quantity` (integer >= 0), `lowStockThreshold` (integer >= 0), timestamps | Authoritative source of stock; exactly one record per product. API responses include `isLowStock`, `isOutOfStock`, and `stockStatus` (`in_stock`/`low_stock`/`out_of_stock`). |
| `Inquiry` | `customerName`, `email`, `phone`, `inquiryType` (`Product`/`Wholesale`/`General`), `product` (optional ObjectId ref `Product`), `subject`, `message`, `status` (`New`/`In Progress`/`Resolved`), `isRead`, `internalNotes`, optional wholesale fields `contactPerson`, `businessName`, `whatsapp`, `productOfInterest`, `estimatedQuantity` (integer 1–1,000,000), timestamps | Public clients can only create an inquiry; viewing and managing inquiries (including private `internalNotes`) is admin-only. Indexes on `status` and `createdAt`. Wholesale fields are optional for backward compatibility with existing Phase 4 submissions. |
| `BusinessSettings` | singleton `key` (`business-settings`, unique/immutable), `businessName`, `ownerName`, `rating` (0–5, optional), `tagline`, `description`, `phone`, `whatsapp`, `email`, `address` (`line1`, `line2`, `city`, `country`), `mapUrl`, `hours[]` (`days`, `time`), `socials` (`facebook`, `instagram`, `youtube`, `x`), `footerInfo` (`about`, `note`), `siteUrl`, timestamps | At most one document exists via unique `key` and upsert. Admin account fields are not part of the model and can never be stored or returned. `ownerName` and `rating` are optional and only included in updates when the client sends them. |
| `ImageCleanupTask` | `publicId` (unique), `kind`, `url`, `reason`, `attempts`, `lastAttemptAt`, timestamps | Durable queue of Cloudinary deletions that failed or were deferred (unconfigured Cloudinary, reference-check error, transient API error). Processed by `npm run images:retry-cleanup`; removed automatically after a successful deletion or `not found`. |

Relationships and lifecycle rules:

- A **Category** has many **Products**. Deleting a category is rejected with
  `409` while any product (in any status) is still assigned to it.
- A **Product** belongs to one Category and has exactly one **Inventory**
  record. Creating a product automatically creates its inventory record (the
  optional `inventory` field in the create request can set the initial
  `quantity` and `lowStockThreshold`, defaulting to `0` and `5`).
- Deleting a product deletes its Inventory record and clears the `product`
  reference on related Inquiries (history is preserved with `product: null`).
- An **Inquiry** optionally references one Product. Public submissions may only
  reference an existing `Active` product.

## API conventions

Base URL in local development: `http://localhost:5000`. All responses are JSON.

Success responses use:

```json
{ "success": true, "message": "Human-readable message.", "data": {}, "pagination": {} }
```

`pagination` is present on list endpoints and has the shape
`{ "page": 1, "limit": 12, "total": 0, "totalPages": 0 }`.

Error responses use:

```json
{ "success": false, "message": "Human-readable error message." }
```

Validation failures return `400` and include an `errors` array of fixed,
human-readable messages:

```json
{ "success": false, "message": "Validation failed.", "errors": ["..."] }
```

Other status codes: `201` created, `400` invalid identifier/validation,
`401` unauthenticated, `403` disallowed CORS origin, `404` not found,
`409` duplicate/conflict (duplicate SKU/slug, insufficient stock, category in
use), `413` body too large, `429` rate limited, `500` generic internal error.
Internal details and stack traces are never sent to clients. Admin routes send
`Cache-Control: no-store`.

## API endpoints

### Health and Auth (Phase 3, unchanged)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check. |
| `POST` | `/api/auth/login` | Public | Login with `email` + `password`; returns JWT and safe admin profile. |
| `GET` | `/api/auth/me` | Admin | Returns the current safe admin profile. |
| `POST` | `/api/auth/logout` | Public | Stateless logout acknowledgement. |

Phase 3 login/me/logout response shapes are unchanged by Phase 4. Login
responses remain `{ success, message, token, tokenType, expiresIn, admin }`
and auth failures keep the existing messages documented in the Phase 3 tests.

### Products

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/products` | Public | List active products. |
| `GET` | `/api/products/featured` | Public | List active featured products (default limit 8, max 24). |
| `GET` | `/api/products/:slug` | Public | Get one active product by slug. |
| `GET` | `/api/products/admin` | Admin | List products of every status. |
| `GET` | `/api/products/admin/:id` | Admin | Get one product by ObjectId. |
| `POST` | `/api/products` | Admin | Create a product and its inventory record. |
| `PUT` | `/api/products/:id` | Admin | Partially update a product by ObjectId. |
| `DELETE` | `/api/products/:id` | Admin | Delete product, its inventory, and clear inquiry references. |

`GET /api/products` query parameters (all optional, allowlisted):

| Parameter | Values / rules |
| --- | --- |
| `search` | Case-insensitive literal search across name, brand, SKU, short description (regex special characters escaped, max 100 chars). |
| `category` | Category ObjectId or category slug. |
| `brand` | Case-insensitive exact brand match (max 80 chars). |
| `condition` | `New`, `Used`, or `Refurbished`. |
| `type` | `Laptop` or `Accessory`. |
| `minPrice`, `maxPrice` | Non-negative numbers in retail price; `minPrice <= maxPrice`. (Filters compare `retailPrice`; they are not sale-price-aware.) |
| `featured` | `true` or `false`. |
| `inStock` | `true` (has inventory with `quantity > 0`) or `false`. |
| `onSale` | `true` or `false` — whether an active, in-window promotion currently applies. |
| `sort` | `newest` (default), `oldest`, `price_asc`, `price_desc`, `name_asc`, `name_desc`, `featured` (or `featured_order`: featured first, then `featuredOrder` ascending, then newest). |
| `page` | Positive integer (default 1, max 1,000,000). |
| `limit` | Integer 1–50 for public lists (default 12), 1–100 for admin lists. |
| `status` | Admin list only: `Active`, `Draft`, or `Archived`. Ignored on public lists, which always force `Active`. |

`GET /api/products/featured` returns only `Active` products with
`featured: true`, ordered by `featuredOrder` ascending and then newest first. It
accepts only `limit` (1–24, default 8).

Public product responses include `id`, `name`, `slug`, `sku`, `brand`,
`category` (`id`, `name`, `slug`, `type`), `type`, `condition`,
`shortDescription`, `description`, `specifications`, `retailPrice`,
`salePrice` (active sale price, or `null` when no promotion is active),
`saleActive`, `discountPercent` (0 when inactive), `badges` (allowlisted,
deduplicated), `highlights`, `images` (`url`, `alt`, `isPrimary` — no
`publicId`), `featured`, `createdAt`, and `updatedAt`. They **never** include
`wholesalePrice`, `status`, `featuredOrder`, sale dates, or image `publicId`
values. Expired/future-dated promotions are returned with `saleActive: false`,
`salePrice: null`, and `discountPercent: 0`. Admin product responses
additionally include `wholesalePrice`, `status`, `featuredOrder`, `salePrice`
(raw configured value), `saleStartDate`, `saleEndDate`, and image `publicId`.

`specifications` always returns the normalized grouped shape:
`processor`, `ram`, `storage`, `graphics`, `display`, `operatingSystem`,
`connectivity`, `battery` (strings, `""` when unset) and `additional[]` of
`{ label, value }` (up to 30). All spec fields are optional; clients render
only populated entries.

Product create body: `name`, `sku`, `brand`, `category` (ObjectId), `type`,
`retailPrice`, and `wholesalePrice` are required; `slug` (auto-generated from
`name` if omitted), `condition` (default `New`), `shortDescription`,
`description`, `specifications`, `images`, `featured` (default `false`),
`featuredOrder` (0–9999, default 0), `salePrice` (positive and below
`retailPrice` when set; `null` clears), `saleStartDate`, `saleEndDate`
(`saleEndDate` must be on or after `saleStartDate`), `badges` (max 3 from
`New Arrival`, `Best Seller`, `Hot Deal`, `Recommended`, `Limited Stock`),
`highlights` (max 6 strings, 60 chars each), `status` (default `Draft`), and
optional `inventory: { quantity, lowStockThreshold }` are accepted. Product
update accepts the product fields (not `inventory`) and merges them with the
existing record before validating; renaming a product without an explicit
`slug` regenerates the slug. Sale fields, badges, highlights, and the new spec
keys are optional and backward compatible with existing records.

### Categories

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/categories` | Public | List active categories with active product counts. Optional `type` filter. |
| `GET` | `/api/categories/:slug` | Public | Get one active category by slug with its active product count. |
| `GET` | `/api/categories/admin` | Admin | List all categories. Optional `type`, `status`, `search` filters. |
| `GET` | `/api/categories/admin/:id` | Admin | Get one category by ObjectId with total product count. |
| `POST` | `/api/categories` | Admin | Create a category. |
| `PUT` | `/api/categories/:id` | Admin | Partially update a category. |
| `DELETE` | `/api/categories/:id` | Admin | Delete a category only when no products are assigned. |

Category body fields: `name` and `type` (`Laptop`/`Accessory`) required on
create; `slug` auto-generated from `name` if omitted; optional `description`,
`image: { url, publicId, alt }`, and `status` (`Active`/`Inactive`, default
`Active`). Renaming without an explicit `slug` regenerates the slug.

Public category responses include `id`, `name`, `slug`, `description`, `type`,
`image: { url, alt }`, `status`, `productCount`, `createdAt`, and `updatedAt`.
Admin responses also include `image.publicId`. Public product counts count
active products only; admin counts include every product assigned to the
category. Deleting a category with products returns `409`:
`Cannot delete this category because products are still assigned to it. Reassign or delete those products first.`

### Image uploads (Phase 6 — Cloudinary, admin only)

Images upload **directly from the browser to Cloudinary** with short-lived
signed parameters issued by the API; image bytes never pass through Express.
All routes below use `requireAdminAuth` and `Cache-Control: no-store`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/uploads/signature` | Admin | Validate declared file metadata and return signed direct-upload parameters. |
| `POST` | `/api/uploads/cleanup` | Admin | Delete one managed, unreferenced Cloudinary asset (for example an image removed before saving). |

#### Requesting an upload signature

Request body:

```json
{
  "kind": "product",
  "file": { "name": "laptop.jpg", "type": "image/jpeg", "size": 240000 }
}
```

Server-side validation (authoritative; the browser repeats it only for instant
feedback):

- `kind` must be `product` or `category`.
- `file.name`: 1–255 characters, no `/`, `\`, or `..`.
- Allowed formats: `jpg`, `jpeg`, `png`, `webp`, `avif`, `gif`. The extension
  must match an allowed MIME type (`image/jpeg`, `image/png`, `image/webp`,
  `image/avif`, `image/gif`).
- `file.size`: positive integer up to **8 MB** (`8,388,608` bytes).

The server — never the browser — chooses the folder, unique public ID,
timestamp, and `allowed_formats`, then signs
`{ public_id, timestamp, allowed_formats }` with `CLOUDINARY_API_SECRET`:

- Product images: folder `laptop-zone/products`, public ID
  `laptop-zone/products/<uuid>`.
- Category images: folder `laptop-zone/categories`, public ID
  `laptop-zone/categories/<uuid>`.
- Signature validity: **600 seconds (10 minutes)**.

Success response `data` includes `cloudName`, `apiKey`, `timestamp`,
`signature`, `publicId`, `folder`, `uploadUrl`, `uploadParams`,
`allowedFormats`, `maxFileSizeBytes`, and `expiresInSeconds`. The API secret is
never included. The browser posts a `multipart/form-data` request directly to
`uploadUrl` with `file`, `api_key`, `signature`, `public_id`, `timestamp`, and
`allowed_formats`. No Laptop Zone bearer token is attached to the Cloudinary
request; the token is only sent to `/api/uploads/signature`.

The browser stores the Cloudinary response as:

- Product: `{ url: secure_url, publicId, alt, isPrimary }` (first image is
  primary). Up to 12 images per product; products saved as `Active` need at
  least one image.
- Category: `{ url: secure_url, publicId, alt }` in the single `image` field.

Public product/category responses expose image `url` and `alt` only — never
`publicId`. Admin responses also include `publicId`.

#### Cleaning up uploads

`POST /api/uploads/cleanup` body: `{ "publicId": "laptop-zone/products/<uuid>" }`.

Safety rules enforced by the service:

- Only public IDs inside `laptop-zone/products/` or
  `laptop-zone/categories/` are accepted. Bundled paths, external URLs, and
  arbitrary Cloudinary IDs (including legacy hero IDs) are rejected with `400`.
- Before deleting, the service checks `Product.images.publicId` and
  `Category.image.publicId`. If any record still references the asset, it
  returns `409` and does not call Cloudinary.
- A missing asset (`not found`) is treated as already cleaned up.
- If Cloudinary is not configured, the call records an `ImageCleanupTask` and
  returns `503`. If Cloudinary fails or returns an unexpected result, it records
  a task and returns `502`. The error message never includes credentials.
- Success returns `{ publicId, kind, removed: true, alreadyMissing }`.

Saved-asset lifecycle: Product `PUT`/`DELETE` and Category `PUT`/`DELETE`
commit the database change **first**, then clean up only managed images that
were present before and absent after the write (and only for the same kind).
Database failures never trigger cleanup of previously saved assets. If cleanup
fails after a successful write, the write still succeeds and the deletion is
queued.

Durable retry: `ImageCleanupTask` entries are processed by:

```bash
cd Server
npm run images:retry-cleanup
```

The script requires `MONGODB_URI` and configured Cloudinary credentials, checks
each queued asset against current Product/Category references again before
destroying it, deletes the task on `ok`/`not found`, skips
still-referenced assets, and increments `attempts`/`lastAttemptAt`/`reason` on
failure. It is
safe to run repeatedly and can be scheduled (for example every few minutes).
The cleanup endpoint is idempotent and bounded to managed folders; there is no
generic "delete any public ID" endpoint.

### Inventory (admin only)

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/inventory` | List inventory records with product summary and stock state. |
| `GET` | `/api/inventory/:productId` | Get the inventory record for one product. |
| `PATCH` | `/api/inventory/:productId/adjust` | Atomically increase, decrease, or set quantity. |
| `PATCH` | `/api/inventory/:productId` | Set absolute `quantity` and/or `lowStockThreshold` (upserts if missing). |

`GET /api/inventory` query parameters: `search` (matches product name, SKU, or
brand), `stockStatus` (`in_stock`, `low_stock`, `out_of_stock`), `category`
(category ObjectId or slug), `sort` (`newest`, `oldest`, `updated`,
`quantity_asc`, `quantity_desc`), `page`, and `limit` (default 20, max 100).

`PATCH /api/inventory/:productId/adjust` body:
`{ "action": "increase" | "decrease" | "set", "amount": <integer> }`.
`increase` and `decrease` require `amount > 0`; `set` accepts `0`. Decrease is
performed with a guarded atomic update and returns `409`
`Insufficient stock. Only N unit(s) available.` when stock is insufficient.
Stock quantity can never become negative.

`PATCH /api/inventory/:productId` body: `{ "quantity"?: <integer 0..10000000>,
"lowStockThreshold"?: <integer 0..10000000> }` (at least one field).

Inventory responses include `id`, `product` (`id`, `name`, `sku`, `brand`,
`type`, `status`, `retailPrice`, `image`), `quantity`, `lowStockThreshold`,
`isLowStock`, `isOutOfStock`, `stockStatus`, `createdAt`, and `updatedAt`.
`out_of_stock` means `quantity === 0`; `low_stock` means
`0 < quantity <= lowStockThreshold`; otherwise `in_stock`.

### Inquiries

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/inquiries` | Public (rate limited) | Submit an inquiry. |
| `GET` | `/api/inquiries` | Admin | List search/filter inquiries with pagination. |
| `GET` | `/api/inquiries/:id` | Admin | Get one inquiry. |
| `PATCH` | `/api/inquiries/:id/status` | Admin | Set `status` to `New`, `In Progress`, or `Resolved`. |
| `PATCH` | `/api/inquiries/:id/read` | Admin | Mark read/unread (`{ "isRead": true|false }`); empty body marks read. |
| `PATCH` | `/api/inquiries/:id/notes` | Admin | Set private `internalNotes` (`{ "internalNotes": "..." }`, max 2,000 chars; empty string clears). |
| `DELETE` | `/api/inquiries/:id` | Admin | Delete an inquiry. |

Public submit body: `customerName`, `email`, `phone`, `subject`, and `message`
are required; `inquiryType` (`Product`/`Wholesale`/`General`, default
`General`) and optional `product` ObjectId are accepted. Phase 7 adds optional
wholesale details: `contactPerson` (<= 100), `businessName` (<= 150),
`whatsapp` (valid phone), `productOfInterest` (<= 160), and
`estimatedQuantity` (integer 1–1,000,000). These optional fields preserve
backward compatibility with existing Phase 4 submissions; only `inquiryType:
"Wholesale"` intake uses them in the UI. Client-supplied `status`, `isRead`,
`internalNotes`, and any other admin fields are ignored. A supplied product
must exist and be `Active`.

The public success response (`201`) is a minimal receipt only:
`{ "success": true, "message": "Inquiry submitted successfully.", "data": { "id", "inquiryType", "status", "createdAt" } }`.
Private inquiry details (email, phone, message, business details,
`internalNotes`) are never returned publicly.

`GET /api/inquiries` query parameters: `search` (customer name, contact
person, business name, email, phone, WhatsApp, product of interest, subject,
message), `status`, `inquiryType`, `isRead` (`true`/`false`), `product`
(ObjectId), `sort` (`newest` default, `oldest`), `page`, and `limit` (default
20, max 100). Admin responses include full inquiry details — including
wholesale fields and `internalNotes` — and a product reference (`id`, `name`,
`slug`, `sku`) when present. `internalNotes` is `select: false` on the schema
and is explicitly included only by admin inquiry queries; the dashboard
summary blanks it in recent-inquiry rows.

### Business settings (Phase 7)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/settings/public` | Public | Return public business details with fallbacks when unset. |
| `GET` | `/api/settings` | Admin | Return the editable settings document including `updatedAt`. |
| `PUT` / `PATCH` | `/api/settings` | Admin | Validate and upsert the singleton settings document. |

Settings are stored in a singleton `BusinessSettings` document keyed
`business-settings`. Fields: `businessName` (required, 2–120), `ownerName`
(optional, <= 120), `rating` (optional, number 0–5, shown as a
business-provided rating), `tagline` (<= 120), `description` (<= 600), `phone`
(required, valid phone), `whatsapp` (required, 10–15 digits after stripping
spaces/`+()-`), `email` (required, valid email), `address: { line1 (required),
line2, city (required), country }`, `mapUrl` (optional `http(s)` URL),
`hours[]` (<= 10 rows, each requiring both `days` and `time`), `socials: {
facebook, instagram, youtube, x }` (each optional but must be a valid
`http(s)` URL), `footerInfo: { about, note }`, and `siteUrl` (optional
`http(s)` URL, trailing slashes trimmed). Unknown keys — including attempts to
submit admin account fields — are ignored by the allowlist, and admin account
data is not part of the model. Public responses return the public allowlist
only; `updatedAt` is admin-only. When no document exists, public settings and
admin defaults come from `utils/siteDefaults.js`; the client also has built-in
fallbacks for blank values.

### Admin dashboard (Phase 7)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/admin/dashboard` | Admin | Return live, database-derived counts and the 5 most recent inquiries. |

Response `data` shape: `products: { total, active, featured }` (featured counts
only `Active` featured products), `inventory: { lowStock, outOfStock }`,
`inquiries: { total, new, unread, wholesale, recent }`. `recent` holds up to 5
inquiries sorted newest-first with their product reference and `internalNotes`
blanked. No fabricated analytics, time-series, or revenue figures are returned.

### SEO endpoints (Phase 7)

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/sitemap.xml` | Public | XML sitemap of static routes plus active category and active product URLs. |
| `GET` | `/robots.txt` | Public | Plain-text robots file allowing `/`, disallowing `/admin`, and pointing to the sitemap. |

Both endpoints use `Cache-Control: public, max-age=3600` and derive the site
origin from the business settings `siteUrl` when valid, otherwise the first
`CLIENT_URL` origin (or `http://localhost:5173`). The sitemap includes only
`Active` products/categories with their `updatedAt` as `lastmod`; if the
database is unavailable it still returns the static routes. These are DOM-only
SEO supports — there is no server-side rendering migration.

## Validation summary

- **ObjectIds** in route params (`:id`, `:productId`) and body/query references
  must be 24-character hexadecimal ObjectId strings; otherwise `400`
  `Invalid identifier.` (or a validation message for body/query fields).
- **Products:** required name (2–160), SKU (valid pattern, unique, uppercase),
  brand (<= 80), valid category reference that exists, type/condition/status
  enums, positive finite retail and wholesale prices (<= 1,000,000,000) with
  `wholesalePrice <= retailPrice`, at most 12 images with safe `http(s)` or
  local `/` URLs, max 30 additional specs, and at least one image for `Active`
  products. Optional Phase 7 fields: `salePrice` (positive, <= max price, and
  strictly below `retailPrice`), `saleStartDate`/`saleEndDate` (valid dates,
  end on or after start), `badges` (array, max 3, allowlist only,
  deduplicated), `highlights` (array, max 6 strings of 60 chars, trimmed and
  deduplicated), `featuredOrder` (integer 0–9999), and the extended
  specification keys `operatingSystem`, `connectivity`, `battery` (each
  <= 160 chars; additional spec labels <= 80, values <= 200). Duplicate SKU or
  slug returns `409`.
- **Categories:** name (2–80), `type` enum, `status` enum, valid slug (unique),
  description <= 500, safe image URL and bounded image fields. Duplicate slug
  returns `409`.
- **Inventory:** integer quantities/thresholds within range; adjustment actions
  and amounts validated; missing product `404`; insufficient stock `409`.
- **Inquiries:** customer name (2–100), valid email (<= 254), valid phone
  (7–15 digits, allowed punctuation), subject (2–150), message (10–2000),
  `inquiryType` enum, optional valid product reference. Optional wholesale
  fields: `contactPerson` (<= 100), `businessName` (<= 150), `whatsapp` (valid
  phone, <= 20), `productOfInterest` (<= 160), `estimatedQuantity` (whole
  number 1–1,000,000). Admin `internalNotes` <= 2,000 chars. No HTML
  sanitization is performed; clients must render text as text, never as raw
  HTML.
- **Settings:** required business name (2–120), phone, WhatsApp (10–15 digits),
  email, address line 1 and city; `http(s)` validation for map, social, and site
  URLs; <= 10 opening-hour rows; field lengths as documented above.
- **Query parameters:** only documented keys are read; unsupported keys such as
  `status[$ne]` or `$where` are ignored. Repeated/array query parameters for a
  single-value field are rejected; enum, numeric, boolean, pagination, and
  sort values are validated. Search text is regex-escaped.
- **Serialization:** explicit allowlist serializers prevent mass assignment
  and accidental leakage of `passwordHash`, `wholesalePrice` (public),
  `publicId` (public), `internalNotes` (public), admin account fields, or
  Mongoose internals. The `Product` schema also strips `wholesalePrice` in
  default `toJSON`/`toObject` transforms as defense in depth.
- **Private inquiry notes:** `internalNotes` is `select: false` on the schema,
  writable only through the admin-only `PATCH /api/inquiries/:id/notes` route,
  and never part of the public inquiry receipt.
- **Public content controls:** badges are restricted to the 5-item allowlist
  (and re-filtered by the serializer), highlights are plain trimmed strings
  (never HTML), and settings serializers return only the public allowlist.

## Security measures

- Existing JWT `requireAdminAuth` protects every admin route; missing, invalid,
  malformed, wrong-secret, expired, or inactive-admin tokens return `401`.
- Admin responses use `Cache-Control: no-store`.
- JSON body limit is `100kb`; malformed JSON and oversized bodies return safe
  `400`/`413` errors without stack traces.
- Central error handling maps validation, cast, duplicate-key, and JWT errors to
  safe messages; unexpected errors return only `Internal server error.`
- Duplicate-key errors are mapped to field-specific `409` messages.
- CORS allows only configured origins; `X-Powered-By` is disabled and basic
  security headers (`X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`) are set.
- Operator-injection and mass-assignment attempts are rejected/ignored through
  plain-object checks, explicit field allowlists, typed validation, and
  server-assigned fields (`status`, `isRead`, slugs, timestamps, stock links).
- Public inquiry submission is rate limited; admin inquiry endpoints require
  authentication.
- **Cloudinary secrets:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
  `CLOUDINARY_API_SECRET` are read only from `Server/.env` via `config/env.js`.
  The API secret is used only in server-side signing/destroy calls, is never
  returned in any response, and safe error paths redact credential values.
  Never expose these through `VITE_*` variables.
- **Signed direct uploads:** `/api/uploads/signature` and
  `/api/uploads/cleanup` are admin-only (`requireAdminAuth`) with `no-store`.
  The server chooses and signs the folder, public ID, timestamp, and
  `allowed_formats`; upload metadata is validated server-side before signing.
  The browser uploads to Cloudinary without the Laptop Zone bearer token.
- **Safe deletion:** cleanup accepts only managed product/category Cloudinary
  folders and re-checks Product/Category references immediately before
  deletion. Saved
  assets are cleaned up only after a successful DB write; failed cleanup is
  queued for retry instead of failing the catalogue write or blocking on
  Cloudinary.

## Production deployment

No provider is assumed; the steps below are platform-neutral. The React client
is a separate static build under `Client/` — see `Client/README.md` for its
SPA-fallback and `VITE_API_URL` requirements.

### Starting in production

```bash
cd Server
npm install --omit=dev
npm start   # runs `node server.js`
```

`NODE_ENV=production` and `CLIENT_URL` must be set (see
`config/env.js`; `CLIENT_URL` is validated as required in production). Set
`PORT` if the platform expects something other than 5000. All required
variables are validated at startup and failures name only the problem
variable — never values.

### Health check

`GET /api/health` returns HTTP 200 with
`{ "success": true, "status": "ok", "message": "Laptop Zone API is running.", "timestamp": "…" }`.
Use it for load-balancer and uptime checks. It does not query MongoDB;
configure your monitoring to also alert on startup failures (the process exits
if MongoDB cannot be connected).

### Production configuration requirements

| Concern | Requirement |
| --- | --- |
| `CLIENT_URL` | The exact origin(s) of the deployed client, comma-separated. No wildcards. |
| TLS | Terminate HTTPS at the reverse proxy/CDN in front of the API. |
| Reverse proxy | Set a single trusted proxy hop so `request.ip` (used by the login/inquiry rate limiters) is the real client IP — e.g. Express `trust proxy: 1` behind one nginx layer, **or** the provider's equivalent. Only enable the number of hops you actually have. |
| Security headers | The app sets `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`. Add `Content-Security-Policy`, `Strict-Transport-Security`, and `Permissions-Policy` at the proxy/CDN layer (app-level CSP would need careful tuning against Google Fonts and Tailwind). |
| gzip/compression | Enable at the reverse proxy/CDN layer. |
| Rate limiting | Login and inquiry limiters are in-memory and per process. Run a single instance, or replace them with a shared store (e.g. Redis) for multi-instance scale-out. |
| Mongo replica set | Use a replica set (Atlas clusters are) so product/category multi-document writes are transactional; see “MongoDB replica set requirement”. |
| Cloudinary retry | Schedule `npm run images:retry-cleanup` (e.g. every few minutes) so queued deletions complete. |
| Logs | Logs go to stdout/stderr; route them to the platform log collector. Connection strings and secrets are redacted from logs and errors. |

### Outstanding deployment decisions (need owner approval)

- Hosting provider(s) for the API and the static client, and the public
  domains for both.
- How many reverse-proxy hops sit in front of the API (sets `trust proxy`).
- Whether to run one API instance (in-memory rate limiters are fine) or
  multiple instances (requires a shared rate-limit store).
- MongoDB hosting and replica-set configuration.
- Cloudinary account for image uploads.
- Whether the API also serves the client bundle or the client is hosted
  separately (this repository keeps them separate).

## Tests

From `Server/`:

```bash
npm test                 # mocked/model tests, no database needed
npm run test:integration # real MongoDB integration tests (opt-in)
```

`npm test` runs `tests/phase3.test.js`, the Phase 4 mocked/model suites,
`tests/phase6-uploads.test.js`, and `tests/phase7.test.js` using Node's
built-in `node:test` runner. It does not connect to MongoDB and does not call
the real Cloudinary API — the Cloudinary SDK is mocked and Mongoose model
methods are patched where needed.

Current results:

- `npm test`: **137 tests passed**, 0 failed. This includes 24 Phase 6
  Cloudinary tests covering credential validation, admin authentication,
  signature metadata validation, folder/public-ID restrictions, safe
  post-write cleanup ordering (product/category update and delete),
  reference checks, cleanup queueing, retries, and public/admin serialization,
  plus 29 Phase 7 tests (`tests/phase7.test.js`) covering sale-state
  computation and validators, badges/highlights/specs serialization,
  featured-product listing and admin filters, wholesale inquiry
  submission/validation/admin notes/delete, public settings fallbacks and
  admin auth/validation/upsert/allowlist, sitemap/robots output, dashboard
  counts with internal-note blanking, and model constraints.
- `npm run test:integration`: **8 integration tests passed** against a real
  replica-set MongoDB deployment, using the dedicated
  `laptopzone_phase4_test` database only. The suite verifies real login,
  category/product CRUD, uniqueness, inventory initialization and atomic
  adjustments, low-stock/out-of-stock filters, inquiry flows, cascade deletion,
  and required indexes. The test database is dropped before and after the run;
  it is never run against the application database by default. (This suite was
  not re-run during Phase 7; the Phase 7 suite is mocked-only.)
- Client (`cd Client`, `npm test`): **57 Vitest tests passed** across 11 files —
  the three Phase 6 upload suites plus Phase 7 suites for the static hero,
  adapters, inquiry service, inquiry form, SEO metadata hook, product card
  display, featured products states, and the admin dashboard counts.
  `npm run lint` and `npm run build` also pass (build reports only Vite's
  large-chunk advisory).

Integration safety: `tests/phase4-integration.test.js` reads `MONGODB_URI` from
the environment or `Server/.env`, replaces the database name with
`laptopzone_phase4_test`, refuses to proceed if the connected database is not
that `_test` database, never prints the connection string or credentials, and
drops the test database in cleanup. Without a configured `MONGODB_URI` it
reports skipped instead of touching a database.

Real Cloudinary upload verification: automated tests mock the Cloudinary SDK,
so they do not prove a live upload to a real account. Live verification requires
setting real `CLOUDINARY_*` values in `Server/.env` (they were not configured in
this workspace) and uploading a test image through the admin UI.

Phase 7 live verification: the Phase 7 backend and client suites use mocked
Mongoose models, mocked services, and a jsdom environment. They do not prove
live MongoDB persistence, browser behaviour, or real Cloudinary upload/delete
against a running deployment; manual smoke testing with configured
`MONGODB_URI`, `CLOUDINARY_*`, and both servers is still recommended.

## Known limitations

- **Cloudinary uploads require configuration:** without all three
  `CLOUDINARY_*` variables in `Server/.env`, `/api/uploads/signature` returns a
  safe service-unavailable error. The catalogue itself still works.
- **Direct-upload validation limits:** the server validates the declared file
  metadata (name, MIME, extension, size) before signing; because the file goes
  directly to Cloudinary, the server does not inspect the bytes itself.
  Cloudinary enforces the signed `allowed_formats` and image upload rules.
- **Cleanup is eventually consistent:** database writes commit before
  Cloudinary cleanup. If Cloudinary is unconfigured, unreachable, or fails, the
  deletion is queued in `ImageCleanupTask` and the asset remains in Cloudinary
  until `npm run images:retry-cleanup` is run (manually or on a schedule). Live
  Cloudinary verification was not possible in this workspace because
  credentials are not configured; the automated tests mock the Cloudinary SDK.
- **Abandoned uploads:** removing an uploaded image in the product or category
  form before saving triggers cleanup, and closing the category modal cleans
  up its unsaved upload. Navigating away from the product form via
  Cancel/browser navigation does not automatically request cleanup of uploaded
  images that are still in the form, so such assets may remain orphaned in
  Cloudinary. The backend never deletes referenced assets.
- The rate limiters (login and inquiry) are in-memory and per process; a
  multi-instance deployment should use a shared store such as Redis.
- Logout remains stateless; there is no token denylist/refresh-token store.
- On standalone MongoDB (no replica set), multi-document transactions are not
  available and the fallback described above is best-effort.
- Public listings expose only `Active` products/categories; Draft/Archived
  products and Inactive categories are visible only through admin endpoints.
- Inquiry text and all other user/admin text fields are validated for
  type/length only and are not HTML-sanitized; render them as plain text, never
  as raw HTML. Product highlights/badges are stored as plain strings and the
  client renders them as text.
- Public product `minPrice`/`maxPrice` filters and price sorting compare
  `retailPrice`, not the active sale price. This preserves existing Phase 4
  filter behaviour; sale awareness is limited to the optional `onSale` filter
  and the serialized sale fields.
- Wholesale inquiry fields (`contactPerson`, `businessName`, `whatsapp`,
  `productOfInterest`, `estimatedQuantity`) are optional server-side for
  backward compatibility with Phase 4 submissions; the client sends them for
  `Wholesale` inquiries. There is no online wholesale ordering or wholesale
  price exposure — wholesale requests are inquiries only.
- SEO metadata is applied client-side (DOM head updates via `usePageMeta`) plus
  server `sitemap.xml`/`robots.txt`; there is no server-side rendering or
  prerendering, so social crawlers that do not execute JavaScript may not see
  per-page Open Graph tags.
- Settings fallback values are used when no document exists or fields are
  blank; updating settings requires all required contact fields (business name,
  phone, WhatsApp, email, address line 1, city) to be provided together.
- Cart, checkout, orders, payments, customer accounts, reviews, and deployment
  are not part of Phase 7.

## Frontend status (Phase 7)

The React client under `Client/` is connected to these APIs. Phase 6 added the
image-upload controls; Phase 7 adds:

- **Homepage hero (`Home.jsx`, `components/home/Hero.jsx`):** the original
  static hero component renders the built-in copy, bundled image, and CTAs;
  there is no hero configuration API or admin hero view.
- **Featured products (`FeaturedProducts.jsx`, admin product form):** admin
  toggle/order, public featured list with Laptop/Accessory tabs and loading,
  empty, and retryable error states.
- **Promotions, badges, highlights, specs:** admin product form edits sale
  price/dates, allowlisted badges, highlights, and grouped specs; storefront
  cards/detail show active sale price, regular price, discount %, PKR
  formatting, badges, highlights, and only populated specs.
- **Wholesale inquiries:** wholesale inquiry form fields and validation;
  admin inquiry list/detail filters, quantities, status updates, private
  internal notes, contact review, and delete confirmation.
- **Business settings:** admin settings form; storefront header/footer/contact
  and WhatsApp links consume public settings with fallbacks.
- **Dashboard:** real product/inventory/inquiry counts and shortcuts
  aggregated from the live admin APIs (total/active/featured products,
  low/out-of-stock, total/new inquiries, inquiry type mix including wholesale,
  recent inquiries/products). The `GET /api/admin/dashboard` summary endpoint
  is also available and is exposed in the client via
  `src/services/dashboardService.js`.
- **SEO/UX:** per-page metadata via `usePageMeta`, mobile navigation,
  accessible forms/states, and improved search/empty/loading/error handling.
- **Tests:** client tests run with Vitest + Testing Library (`cd Client`,
  `npm test`); 57 tests across 11 files pass, with lint and production build
  clean (apart from Vite's chunk-size advisory).
