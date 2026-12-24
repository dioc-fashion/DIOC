# DIOC Studio — administration

DIOC Studio lives in `admin/` and manages products, stock, backups and catalogue publishing. It can run in two places:

- **Online admin (recommended):** a separate Cloudflare Worker at `https://dioc-studio-admin.dominicnjoroge079.workers.dev`. It has its own secure sign-in and publishes directly to the live storefront through Cloudflare storage.
- **Local admin:** the same workspace run on your computer with Node. It stores data under `%APPDATA%\DIOC\Studio\` and publishes by committing a snapshot to the website checkout and running `npm run cf:deploy`.

Both connect to the same public storefront, `https://dioc-storefront.dominicnjoroge079.workers.dev`. The admin is not mounted on the storefront: `/admin`, `/local-admin` and `/api/admin/*` remain absent from the public website.

A Chrome/Edge extension is also included in `admin/chrome-extension` for laptop access: open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select that folder. It opens the online or local studio in a dedicated app-like window using the real admin origin (see `admin/chrome-extension/README.md`).

## Online admin

Open `https://dioc-studio-admin.dominicnjoroge079.workers.dev`.

### First visit

1. The first visit asks you to create an **online administrator** name and a password of at least 12 characters.
2. Store the one-time recovery key shown next somewhere private. It is required to reset the password and is displayed only once.
3. Sign in with the new account. This online account is separate from any local admin account (for example `DOMI` on this PC).

Complete the first-time setup promptly, because the setup screen is open until an administrator exists.

### Security

- Passwords and recovery keys are hashed with PBKDF2-SHA256 using the Workers Web Crypto API; neither is stored in plaintext.
- Sign-in sessions are stored server-side in Cloudflare D1. The browser receives an `HttpOnly; Secure; SameSite=Strict` cookie.
- Five failed sign-in attempts temporarily lock the account for five minutes.
- The session locks after the idle timeout configured in **Settings** (15 minutes by default).
- State-changing requests must be same-origin. The admin Worker serves a strict Content Security Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` and HSTS.
- The admin never stores Cloudflare or GitHub tokens in its data.

### Cloudflare storage

The online Worker uses three Cloudflare resources:

| Resource | Binding | Purpose |
| --- | --- | --- |
| D1 database `dioc-admin-db` | `ADMIN_DB` | `admin_state` (administrator credentials and workspace JSON, with revision checks) and `admin_sessions` |
| KV namespace `dioc-admin-data` | `ADMIN_KV` | Product images under `media:<productId>/<fileName>` and encrypted backups under `backup:<fileName>` |
| KV namespace `dioc-catalog-data` | `CATALOG_KV` | Shared published catalogue and images read by the storefront |

Images are stored in `ADMIN_KV` and served by the admin Worker at `/media/<productId>/<fileName>`. Workspace state is kept in a single D1 row; if it grows too large, archive or delete old records. Encrypted backups are capped at 24 MB in cloud mode.

### Publishing from the online admin

Use **Publishing** to **Validate catalogue** or **Publish to live storefront** (automatic publishing can also be enabled in **Settings**).

Publishing maps published products into the same snapshot format as the local admin, writes images to `CATALOG_KV` under `image:<fileName>`, then writes `catalog:published` and finally `catalog:manifest`. Writing the manifest last keeps the live catalogue consistent. Draft and archived products are not published.

The storefront Worker reads `CATALOG_KV` at request time and uses the cloud catalogue when its manifest is valid and its `generatedAt` is newer than the bundled snapshot; otherwise it falls back safely to the bundled `lib/published-catalog.json` (still verified against its SHA-256 manifest). Because Cloudflare KV is eventually consistent, changes usually appear within a minute; if a just-published image briefly returns 404, refresh after a few seconds.

## Local admin

### Run

Requirements: Node.js 20 or newer (Node 24 recommended), plus Git and Wrangler authentication only if you use the local Git-based publishing flow.

```powershell
Set-Location .\admin
npm install
npm run build
npm start
```

Open `http://127.0.0.1:4173`. From the repository root, `npm run admin` builds and starts the same workspace. To use a custom data directory:

```powershell
$env:DIOC_ADMIN_DATA_DIR = "D:\DIOC\StudioData"
npm start
```

### Security and local data

- The first launch asks you to create an administrator name and a password of at least 12 characters.
- Passwords and recovery keys are hashed with scrypt; neither is stored in plaintext.
- The recovery key is shown once and is required to reset the administrator password.
- Five failed sign-in attempts temporarily lock the account for five minutes; the session locks after the idle timeout in **Settings**.
- The server binds to `127.0.0.1` and uses an `HttpOnly; SameSite=Strict` session cookie. Do not expose it to a network.
- The admin never stores Cloudflare or GitHub tokens; Git and Wrangler credentials stay in your system configuration.

By default data is stored under `%APPDATA%\DIOC\Studio\`:

- `store.json` — administrator credentials, settings, products, stock history, activity and publishing jobs
- `uploads\` — managed product images
- `exports\` — generated catalogue export JSON files
- `backups\` — encrypted `.diocbackup` files

The old desktop app data directory (`%APPDATA%\ke.co.dioc.local-admin\DIOC\`) is left untouched as a historical backup and is not used by DIOC Studio.

### Publishing from the local admin

The local admin publishes into the website checkout, which is then deployed to Cloudflare:

1. Open **Settings**.
2. **Website repository path** defaults to the production clone `DIOC-cloudflare-deploy` next to this project when it exists (override with `DIOC_ADMIN_WEBSITE_REPO`). It must be a clean Git checkout containing `admin/publish-local-catalog.mjs`, with an initial commit, an `origin` remote and working Git push authentication.
3. Check **Public storefront URL** (default `https://dioc-storefront.dominicnjoroge079.workers.dev`).
4. Optionally enable automatic publish and deploy, then save.
5. Make sure this PC is signed in to Cloudflare for Wrangler (`npx wrangler login` once if needed).
6. Use **Publishing** to run **Prepare snapshot only** or **Publish & deploy to Cloudflare**.

Local publishing exports the catalogue, runs `admin/publish-local-catalog.mjs` in the configured checkout and updates:

- `lib/published-catalog.json`
- `lib/published-catalog.ts`
- `lib/published-catalog.manifest.json`
- `public/catalog-images\`

For a full publish, only those generated paths are committed and the current branch is pushed, and then the admin runs `npm run cf:deploy` in that checkout. `cf:deploy` performs the OpenNext build, populates the Workers static-assets cache and deploys the Worker with Wrangler. Transient Wrangler authentication errors are retried once; if the error persists, run `npx wrangler login` and retry.

Because the storefront prefers whichever valid snapshot has the newer `generatedAt`, both publishing paths work: a local publish updates the bundled snapshot used after deployment, while an online publish updates the shared KV catalogue immediately without rebuilding the Worker. If a local publish produces a newer snapshot than the cloud KV copy, the bundled snapshot wins; if the online admin publishes later, the KV copy wins.

## Catalogue management

- **Dashboard** shows product counts, stock totals, low-stock items and recent activity.
- **Products** lists, searches and filters the catalogue. Products can be draft, published or archived.
- **New product / Edit product** manages details, audience, pricing, sale pricing, stock, sizes, colours, tags and up to 12 JPEG/PNG/WebP images (10 MB each).
- **Inventory** adjusts stock with a required reason and records every movement.
- Archived products can be permanently deleted, including their managed images.
- Published products appear on the storefront after the next catalogue publication. Draft and archived products stay private.

## Import, export and backups

- **Publishing → Download export JSON** downloads a portable catalogue export including image data.
- **Publishing → Choose export JSON** imports a DIOC export (format version 1). Existing product IDs are skipped so nothing is overwritten.
- **Backups** creates AES-256-GCM encrypted `.diocbackup` files using a passphrase you choose. New backups use PBKDF2-SHA256 key derivation in both local and online admin, so they can be restored in either workspace (the local admin can also restore legacy scrypt backups). Restoring requires the passphrase, replaces the current catalogue and images, and signs you out.
- In online mode, backups are stored in `ADMIN_KV`; download anything you want to keep outside Cloudflare using the admin's export.

## Deployment (maintainers)

The online admin is the Worker `dioc-studio-admin`, configured by `admin/wrangler.jsonc`, with static assets built from `admin/dist` and Worker code in `admin/worker.mjs`.

```powershell
# First-time database tables (admin_state, admin_sessions)
npm run admin:db:init

# Build the React UI and deploy the online admin Worker
npm run admin:deploy
```

The storefront Worker `dioc-storefront` reads the shared KV namespace through the `CATALOG_KV` binding in `wrangler.jsonc` and serves dynamic catalogue images from `app/catalog-images/[fileName]/route.ts`.

```powershell
# From the production checkout (DIOC-cloudflare-deploy)
npm run cf:deploy
```

Never commit `.env.local`, `.dev.vars`, API tokens or service-role credentials. Wrangler authentication is used only from your terminal during deployment.

## Tests and build

From `admin/`:

```powershell
npm run build
npm test
```

Tests cover local and cloud credentials/recovery, product CRUD and images, stock adjustments, SKU and sale validation, export/import, encrypted backup/restore, prepare/push publishing against a temporary Git repository, and the cloud store/Worker API with mocked D1 and KV bindings.
