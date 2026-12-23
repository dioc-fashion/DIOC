# DIOC Studio — local administration

The administration app lives in `admin/`. It is a private local browser workspace made of a Node HTTP server and a React/Vite interface. It runs only on your computer, stores data locally, and publishes a static catalogue snapshot to the storefront repository.

There is no deployed admin route on the public website: the former cloud admin, `/local-admin` notice and Tauri desktop app have been removed.

## Requirements

- Node.js 20 or newer (Node 24 is recommended)
- Git configured with push access to the website repository
- A clean checkout of the DIOC website repository

## Run

```powershell
Set-Location .\admin
npm install
npm run build
npm start
```

Open `http://127.0.0.1:4173`.

From the repository root, `npm run admin` builds and starts the same workspace. To use a custom data directory:

```powershell
$env:DIOC_ADMIN_DATA_DIR = "D:\DIOC\StudioData"
npm start
```

## First launch and security

- The first launch asks you to create an administrator name and a password of at least 12 characters.
- Passwords and recovery keys are hashed with scrypt; neither is stored in plaintext.
- The recovery key is shown once. Store it privately — it is required to reset the administrator password.
- Five failed sign-in attempts temporarily lock the account for five minutes.
- The session locks after the idle timeout configured in **Settings** (15 minutes by default).
- The server binds to `127.0.0.1` and uses an HttpOnly, SameSite=Strict session cookie. Do not expose it to a network.

## Local data

By default data is stored under:

```text
%APPDATA%\DIOC\Studio\
```

It contains:

- `store.json` — administrator credentials, settings, products, stock history, activity and publishing jobs
- `uploads\` — managed product images
- `exports\` — generated catalogue export JSON files
- `backups\` — encrypted `.diocbackup` files

The old desktop app data directory (`%APPDATA%\ke.co.dioc.local-admin\DIOC\`) is left untouched as a historical backup and is not used by DIOC Studio.

## Catalogue management

- **Dashboard** shows product counts, stock totals, low-stock items and recent activity.
- **Products** lists, searches and filters the catalogue. Products can be draft, published or archived.
- **New product / Edit product** manages details, audience, pricing, sale pricing, stock, sizes, colours, tags and up to 12 JPEG/PNG/WebP images (10 MB each).
- **Inventory** adjusts stock with a required reason and records every movement.
- Archived products can be permanently deleted, including their managed images.
- Published products appear in the next snapshot. Draft and archived products stay local.

## Publishing to the storefront

The public storefront for this project is `https://dioc-storefront.dominicnjoroge079.workers.dev`.

1. Open **Settings**.
2. **Website repository path** defaults to the production clone `DIOC-cloudflare-deploy` next to this project when it exists (override with `DIOC_ADMIN_WEBSITE_REPO`). You can also set it to any clean checkout of this website repository (for example `C:\Users\YOU\dioc-website`). It must contain `admin/publish-local-catalog.mjs`, have an initial commit, an `origin` remote and working Git push authentication.
3. Check **Public storefront URL** (default `https://dioc-storefront.dominicnjoroge079.workers.dev`).
4. Enable **Automatically publish and deploy after product, stock or archive changes** if desired, then save.
5. Make sure this PC is signed in to Cloudflare for Wrangler: run `npx wrangler login` once in a terminal if needed.
6. Use **Publishing** to run **Prepare snapshot only** or **Publish & deploy to Cloudflare** manually. The Publishing desk shows the live storefront link and requires Wrangler authentication on this PC.

Publishing exports the catalogue, runs `admin/publish-local-catalog.mjs` in the configured checkout, updates:

- `lib/published-catalog.json`
- `lib/published-catalog.ts`
- `lib/published-catalog.manifest.json`
- `public/catalog-images\`

For a full publish, only those generated paths are committed and the current branch is pushed, and then the admin runs `npm run cf:deploy` in that checkout. `cf:deploy` performs the OpenNext build (`opennextjs-cloudflare build`), populates the Workers static-assets cache and deploys the Worker with Wrangler (`opennextjs-cloudflare deploy`), so the live site updates immediately without relying on a Workers Builds hook. Transient Wrangler authentication errors are retried once; if the error persists, run `npx wrangler login` and retry.

If publishing fails, the local product edit remains saved and the failure is recorded in the publishing history. If the snapshot was already pushed but the Cloudflare deployment failed, choose **Publish & deploy to Cloudflare** again to retry the deployment. The admin never stores Cloudflare or GitHub tokens; Git and Wrangler credentials stay in the system configuration.

## Import and export

- **Publishing → Download export JSON** downloads a portable catalogue export including image data.
- **Publishing → Choose export JSON** imports a DIOC export (format version 1). Existing product IDs are skipped so nothing is overwritten.
- **Backups** creates AES-256-GCM encrypted `.diocbackup` files using a passphrase you choose. Restoring requires that passphrase and replaces the current local catalogue and images, then signs you out.

## Tests and build

```powershell
npm run build
npm test
```

Tests cover credentials and recovery, product CRUD and images, stock adjustments, SKU and sale validation, export/import, encrypted backup/restore, and prepare/push publishing against a temporary Git repository.
