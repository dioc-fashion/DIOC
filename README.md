# DIOC

DIOC is a Next.js storefront for the DIOC fashion brand. The repository also contains the DIOC Studio administration app under `admin`, which runs as a Cloudflare-hosted admin Worker (with an optional local mode) to manage the catalogue and publish it to the storefront.

## Run the website locally

Requirements: Node.js 20 or newer.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_SITE_URL` for canonical links and metadata. The support email defaults to `dominicnjoroge079@gmail.com` and can be overridden with `NEXT_PUBLIC_SUPPORT_EMAIL`; enquiries can be sent by WhatsApp or email. Never commit local environment files.

## Run the administration studio

The hosted admin is available at `https://dioc-studio-admin.dominicnjoroge079.workers.dev`. On first visit, create the online administrator account and store the one-time recovery key privately. This online account is separate from any local admin account. The admin uses Cloudflare D1 for state and sessions and KV for product images, backups and the published catalogue; it never stores Cloudflare or GitHub tokens.

For local administration on your computer (Node HTTP server + React/Vite, local JSON data store and image folder):

```powershell
Set-Location .\admin
npm install
npm run build
npm start
```

Open `http://127.0.0.1:4173`. The first launch asks you to create an administrator account and shows a one-time recovery key. From the repository root you can also run `npm run admin` to build and start it in one step. Local data is stored under `%APPDATA%\DIOC\Studio\` by default, or in the folder set by `DIOC_ADMIN_DATA_DIR`.

See [ADMIN_PORTAL_SETUP.md](./ADMIN_PORTAL_SETUP.md) for security, storage, backups and publishing details.

## Website catalogue publishing

The public storefront is `https://dioc-storefront.dominicnjoroge079.workers.dev`. There are two supported publishing paths:

- **Online admin (Publishing → Publish to live storefront):** writes product images and the validated catalogue snapshot directly to the shared `dioc-catalog-data` KV namespace (`CATALOG_KV`). No Git push, build or Wrangler login is needed in the browser, and the storefront Worker picks up the new snapshot at runtime (Cloudflare KV usually propagates changes within a minute). Automatic publishing is optional.
- **Local admin (Publish & deploy to Cloudflare):** in **Settings → Website repository**, choose a clean Git checkout of this website repository; the production clone `DIOC-cloudflare-deploy` is detected automatically when it sits next to the project (override with `DIOC_ADMIN_WEBSITE_REPO`). Publishing exports the catalogue, runs `admin/publish-local-catalog.mjs`, updates `lib/published-catalog.json`, `lib/published-catalog.ts`, `lib/published-catalog.manifest.json` and `public/catalog-images`, commits only those generated paths, pushes the current branch and runs `npm run cf:deploy` in the checkout to build and deploy the storefront. This requires an authenticated `npx wrangler login` on that PC.

The storefront validates every snapshot against the manifest's SHA-256 version and product IDs. It uses the shared KV catalogue when it is valid and newer than the bundled snapshot, and otherwise falls back to the bundled snapshot. Draft and archived products stay private. See [ADMIN_PORTAL_SETUP.md](./ADMIN_PORTAL_SETUP.md) for publishing requirements and retry workflows.

## Shopping and client care

- Bags and wishlists are guest features stored privately in the browser on the customer's device.
- Orders are completed as a WhatsApp conversation with the DIOC team. The website does not collect card details or initiate mobile-money payments.
- The contact form hands the enquiry to WhatsApp or email (`dominicnjoroge079@gmail.com` by default).
- About, FAQ, size guide, journal articles and policy pages are complete and linked from the footer.

## Validation

```powershell
npm run build
npm run admin:build
npm run admin:test
```

## Deploy to Cloudflare Workers

This storefront uses dynamic Next.js rendering, so deploy it as a Worker with OpenNext rather than as a static Cloudflare Pages site.

1. Connect the GitHub repository to **Workers Builds** and select the `main` branch.
2. Set the project root to `/`, build command to `npm run cf:build`, and deploy command to `npx opennextjs-cloudflare deploy`. The deploy command populates the Workers static-assets cache used by prerendered pages before running `wrangler deploy`.
3. Configure `NEXT_PUBLIC_SITE_URL` as a Cloudflare build variable. The support email defaults to `dominicnjoroge079@gmail.com`; set `NEXT_PUBLIC_SUPPORT_EMAIL` as a build variable only if it changes. The Worker expects the `CATALOG_KV` KV binding (namespace `dioc-catalog-data`) declared in `wrangler.jsonc`; no server secrets or Supabase credentials are required.
4. The production storefront is available at `https://dioc-storefront.dominicnjoroge079.workers.dev`.

`npm run cf:preview` runs the built Worker locally. `npm run cf:deploy` builds, populates the static-assets cache and deploys directly from an authenticated local terminal. The online admin is a separate Worker (`dioc-studio-admin`) configured in `admin/wrangler.jsonc`; from the repository root run `npm run admin:db:init` once to create its D1 tables and `npm run admin:deploy` to build and deploy it. Never commit `.env.local`, `.dev.vars`, API tokens, or service-role credentials.

See [DEVELOPMENT.md](./DEVELOPMENT.md) for project status and [ADMIN_PORTAL_SETUP.md](./ADMIN_PORTAL_SETUP.md) for administration and catalogue publishing.

## Upload this project to GitHub

After installing Git, run these commands from the project folder. Review `git status` before adding files; `.env.local` and `.dev.vars` are intentionally ignored.

```powershell
git init
git add .
git status
git commit -m "Prepare DIOC storefront for Cloudflare"
git branch -M main
git remote add origin https://github.com/dioc-fashion/DIOC.git
git push -u origin main
```
