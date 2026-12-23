# DIOC development status

## Completed
- Next.js TypeScript storefront with a responsive luxury design system and shared header, announcement bar, footer, cart drawer and scroll progress mounted once in the app layout.
- Full storefront routes: home, shop, women, men, kids hub and boys/girls/unisex collections, collections, new arrivals, product detail with related pieces, search, wishlist, bag, account, contact, about, FAQ, size guide, journal and individual journal articles, plus shipping, returns, payments, terms and privacy policies.
- Published catalogue loader in `lib/catalog-server.ts`: validates the bundled snapshot and reads the shared Cloudflare KV catalogue (`CATALOG_KV`) at runtime, preferring whichever valid snapshot has the newer `generatedAt` and falling back safely to bundled files. `/api/catalog` exposes the active version, product count and source (`cloud` or `bundled`); `/catalog-images/[fileName]` serves published KV images.
- Guest bag and wishlist persisted locally with stock-capped quantities, effective sale-price sorting, sale/sold-out badges and WhatsApp order conversations.
- Complete launch copy for policies, FAQs, size guide, journal articles, about page and contact handoff in `lib/content.ts` and the corresponding pages.
- Contact form hands off to WhatsApp or email (`dominicnjoroge079@gmail.com` by default), with clear status feedback.
- Per-page metadata, Open Graph/Twitter tags, canonical links, JSON-LD FAQ schema, expanded sitemap and robots rules, and security headers in `middleware.ts`.
- DIOC Studio in `admin` runs in two modes from one React/Vite interface:
  - **Online admin:** separate Cloudflare Worker `dioc-studio-admin` (`admin/worker.mjs`, `admin/wrangler.jsonc`) at `https://dioc-studio-admin.dominicnjoroge079.workers.dev`, with static assets from `admin/dist`, D1 `dioc-admin-db` (`admin_state` with revision checks and `admin_sessions`), KV `dioc-admin-data` for product images/backups, and shared KV `dioc-catalog-data` for publishing. Uses PBKDF2-SHA256 credentials via Web Crypto, server-side sessions with `HttpOnly; Secure; SameSite=Strict` cookies, lockout, idle auto-lock, same-origin checks and security headers. Publishing writes images first, then `catalog:published`, then `catalog:manifest` so the live storefront stays consistent (Cloudflare KV propagation usually completes within a minute).
  - **Local admin:** Node HTTP server (`admin/server.mjs`) + local `AdminStore`, local JSON store and image folder under `%APPDATA%\DIOC\Studio\`, scrypt-hashed credentials, encrypted AES-256-GCM backups, import/export and Git snapshot publishing + `npm run cf:deploy`. It writes `lib/published-catalog.json`, `lib/published-catalog.ts`, `lib/published-catalog.manifest.json` and `public/catalog-images`.
- Shared catalogue mapping lives in `admin/lib/catalog-publish.mjs` and product validation/image rules in `admin/lib/product-rules.mjs`. New backups in both modes use PBKDF2-SHA256 so they can be restored in either workspace (local restore also accepts legacy scrypt backups).
- The former Tauri desktop admin and browser admin routes have been removed. The storefront has no `/admin`, `/local-admin` or `/api/admin/*` routes; the admin is a separate Worker.
- Supabase/PostgreSQL starter migrations remain in `supabase/` for future use; the current storefront and admin do not require Supabase credentials.

## Local setup
1. Install Node.js 20+.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SITE_URL`; the support email defaults to `dominicnjoroge079@gmail.com` and can be overridden with `NEXT_PUBLIC_SUPPORT_EMAIL`.
3. Run `npm install` then `npm run dev` for the storefront.
4. Visit `http://localhost:3000`.
5. For administration, open the hosted admin at `https://dioc-studio-admin.dominicnjoroge079.workers.dev` and create the online administrator account + recovery key on first visit. For local mode, run `npm install`, `npm run build` and `npm start` in `admin`, or run `npm run admin` from the root and open `http://127.0.0.1:4173`. See [ADMIN_PORTAL_SETUP.md](./ADMIN_PORTAL_SETUP.md).

## Cloudflare Workers
- The storefront requires server-side Next.js rendering. Deploy through Cloudflare Workers using the OpenNext adapter; a static Pages deployment does not support all storefront routes.
- Connect the GitHub repository to Workers Builds with root directory `/`, build command `npm run cf:build`, and deploy command `npx opennextjs-cloudflare deploy`. The deploy command copies prerendered route cache into the Worker's static assets before deploying; `open-next.config.ts` enables the static-assets incremental cache for those pages.
- Configure `NEXT_PUBLIC_SITE_URL` as a build variable in Cloudflare. The support email defaults to `dominicnjoroge079@gmail.com`; set `NEXT_PUBLIC_SUPPORT_EMAIL` only if it changes. Do not upload `.env.local`, `.dev.vars`, or any privileged credentials to GitHub.
- `npm run cf:preview` builds and runs the site in the local Workers runtime. `npm run cf:deploy` builds, populates the cache and deploys directly from a Cloudflare-authenticated terminal.
- The storefront Worker binds `CATALOG_KV` to the shared `dioc-catalog-data` namespace in `wrangler.jsonc`.
- The online admin Worker is deployed separately from the repository root: `npm run admin:db:init` creates the D1 tables once, and `npm run admin:deploy` builds `admin/dist` and deploys `dioc-studio-admin` using `admin/wrangler.jsonc`.
- Build and Cloudflare task scripts use `scripts/run-cloudflare-task.mjs` to prevent overlapping builds in the same checkout.

## Admin and published catalogue
- The production storefront URL is `https://dioc-storefront.dominicnjoroge079.workers.dev`. The hosted admin is `https://dioc-studio-admin.dominicnjoroge079.workers.dev` (separate Worker; `/admin`, `/local-admin` and `/api/admin/*` remain absent from the storefront).
- Online admin state lives in D1 `dioc-admin-db`; product images (`media:*`) and backups (`backup:*`) live in KV `dioc-admin-data`; published catalogue data (`catalog:*`, `image:*`) lives in shared KV `dioc-catalog-data`.
- The storefront serves whichever valid snapshot is newer by `generatedAt`: the shared KV catalogue (`catalog:published` + `catalog:manifest`) read at runtime, or the bundled snapshot (`lib/published-catalog.json` checked against `lib/published-catalog.manifest.json`). Local images under `public/catalog-images` are static assets; new cloud-published images are served by `app/catalog-images/[fileName]/route.ts` from KV.
- Online admin **Publishing** writes the snapshot and images to `dioc-catalog-data` directly and supports validate, publish, automatic publishing, JSON export/import and encrypted backups. It needs no GitHub or Cloudflare token in the admin.
- Local admin **Settings** can target a clean website Git checkout (auto-detected from the sibling `DIOC-cloudflare-deploy` clone, or `DIOC_ADMIN_WEBSITE_REPO`). Local publishing regenerates the snapshot, commits only generated catalogue paths, pushes the current branch and runs `npm run cf:deploy` in the checkout (requires Wrangler authentication on that PC). Local data lives under `%APPDATA%\DIOC\Studio\` by default (`DIOC_ADMIN_DATA_DIR` overrides).
- Both modes create AES-256-GCM encrypted backups with a user-supplied passphrase; the passphrase is never stored. New backups use PBKDF2-SHA256 and are portable between modes; local restore also accepts legacy scrypt backups.
- See [ADMIN_PORTAL_SETUP.md](./ADMIN_PORTAL_SETUP.md) for setup, publishing requirements, backups and recovery.

## Owner sign-off before launch
- Confirm the business-owned values in `lib/content.ts` match DIOC's approved terms: returns window (currently 7 days), delivery timelines (Nairobi 1–3 business days, other counties 2–5), delivery-fee handling, refund timing (5–10 business days), privacy/data-controller wording, and the published size charts. The copy is complete and launch-ready but should be approved by the owner.
- Import and publish the approved products, photos, stock and prices from the admin. The current snapshot contains the catalogue published on 22 December 2026.
- Support email is configured as `dominicnjoroge079@gmail.com` and shown on the contact page and footer; override `NEXT_PUBLIC_SUPPORT_EMAIL` if it changes.
- Customer accounts and passwords are intentionally not enabled. The account page shows the device's bag and wishlist and directs customers to WhatsApp client care. There is no server-side order creation or online payment/M-Pesa integration; WhatsApp remains the order conversation flow.
- Add analytics/monitoring identifiers or a custom domain in Cloudflare if required; these are operational settings rather than application code.
- The Supabase migrations under `supabase/` are retained as a foundation for a future live database and are not used by the current static-snapshot storefront.

## Testing performed
- Root storefront production build (`npm run build`) succeeds with all routes compiled.
- Admin frontend production build (`npm run admin:build`) succeeds.
- Admin backend tests (`npm run admin:test`) pass 13/13: local and cloud credentials/recovery, product CRUD and images, stock adjustments, SKU/sale validation, export/import, encrypted backup/restore (including stale media cleanup), prepare/push publishing + Cloudflare deploy invocation against a temporary Git repository, and the cloud store/Worker API with mocked D1/KV bindings.
- Admin HTTP smoke checks: local setup, login cookie, product creation, dashboard, export and logout.
- Online admin and publishing end-to-end check (temporary test product, cleaned up afterwards): setup/login/logout, KV image upload/serve, validate/publish to shared KV, storefront `/api/catalog` switching to `source: cloud`, storefront `/catalog-images/<file>` serving the KV image, and shop/product/home pages rendering the cloud product. Production admin was returned to `setupRequired: true` with no sessions, no KV keys and the bundled storefront catalogue active.
- Public-site route smoke checks: all storefront routes including prerendered about, FAQ, size guide, policy and journal article pages return 200 on the deployed Worker; `/privacy` redirects to `/policies/privacy`, `/api/catalog` reports the active catalogue version and source, and `/admin`, `/local-admin` and `/api/admin/products` return 404.

## UI architecture
- App-wide chrome and the single cart/wishlist provider are composed in `app/layout.tsx`.
- Reusable motion components live in `components/animation/`; global brand and responsive overrides live in `app/premium.css`.
- Tailwind is not installed or used in the storefront; the existing custom CSS system is retained to avoid introducing an unused styling stack.
- The admin has its own React/Vite interface and CSS in `admin/src`; the production build in `admin/dist` is served by `admin/worker.mjs` on Cloudflare and by `admin/server.mjs` on localhost in local mode. The UI adapts its copy and publishing controls to the active runtime (`cloud` or `local`).
