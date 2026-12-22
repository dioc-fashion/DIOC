# DIOC development status

## Completed
- Next.js TypeScript storefront with a responsive luxury design system and shared header, announcement bar, footer, cart drawer and scroll progress mounted once in the app layout.
- Full storefront routes: home, shop, women, men, kids hub and boys/girls/unisex collections, collections, new arrivals, product detail with related pieces, search, wishlist, bag, account, contact, about, FAQ, size guide, journal and individual journal articles, plus shipping, returns, payments, terms and privacy policies.
- Static published catalogue with SHA-256 manifest integrity validation in `lib/catalog-server.ts`; `/api/catalog` exposes the published version and product count.
- Guest bag and wishlist persisted locally with stock-capped quantities, effective sale-price sorting, sale/sold-out badges and WhatsApp order conversations.
- Complete launch copy for policies, FAQs, size guide, journal articles, about page and contact handoff in `lib/content.ts` and the corresponding pages.
- Contact form hands off to WhatsApp or email (`dominicnjoroge079@gmail.com` by default), with clear status feedback.
- Per-page metadata, Open Graph/Twitter tags, canonical links, JSON-LD FAQ schema, expanded sitemap and robots rules, and security headers in `middleware.ts`.
- Standalone Tauri 2 desktop admin using local SQLite, managed product images, Argon2id authentication, AES-256-GCM backups and automatic Git snapshot publishing. The desktop app writes `lib/published-catalog.json`, `lib/published-catalog.ts`, `lib/published-catalog.manifest.json` and `public/catalog-images`.
- Supabase/PostgreSQL starter migrations remain in `supabase/` for future use; the current storefront does not require Supabase credentials.

## Local setup
1. Install Node.js 20+.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SITE_URL`; the support email defaults to `dominicnjoroge079@gmail.com` and can be overridden with `NEXT_PUBLIC_SUPPORT_EMAIL`.
3. Run `npm install` then `npm run dev`.
4. Visit `http://localhost:3000`.
5. See [ADMIN_PORTAL_SETUP.md](./ADMIN_PORTAL_SETUP.md) for local desktop admin setup, safe product/image migration, and public catalogue publishing.

## Cloudflare Workers
- The storefront requires server-side Next.js rendering. Deploy through Cloudflare Workers using the OpenNext adapter; a static Pages deployment does not support all storefront routes.
- Connect the GitHub repository to Workers Builds with root directory `/`, build command `npm run cf:build`, and deploy command `npx opennextjs-cloudflare deploy`. The deploy command copies prerendered route cache into the Worker's static assets before deploying; `open-next.config.ts` enables the static-assets incremental cache for those pages.
- Configure `NEXT_PUBLIC_SITE_URL` as a build variable in Cloudflare. The support email defaults to `dominicnjoroge079@gmail.com`; set `NEXT_PUBLIC_SUPPORT_EMAIL` only if it changes. Do not upload `.env.local`, `.dev.vars`, or any privileged credentials to GitHub.
- `npm run cf:preview` builds and runs the site in the local Workers runtime. `npm run cf:deploy` builds, populates the cache and deploys directly from a Cloudflare-authenticated terminal.
- Build and Cloudflare task scripts use `scripts/run-cloudflare-task.mjs` to prevent overlapping builds in the same checkout.

## Local admin and published catalogue
- The production storefront URL is `https://dioc-storefront.dominicnjoroge079.workers.dev`. Manage the business in the Windows desktop app under `desktop-admin`; `/admin` redirects to a migration notice and legacy `/api/admin/*` requests return `410 Gone`.
- The storefront serves the published static catalogue snapshot (`lib/published-catalog.json` checked against `lib/published-catalog.manifest.json`) and local images under `public/catalog-images`.
- The desktop admin stores its catalogue in local SQLite. Configure the admin's website repository and automatic publishing to regenerate, commit and push the snapshot; the Cloudflare Workers Build for that branch deploys it.
- See [ADMIN_PORTAL_SETUP.md](./ADMIN_PORTAL_SETUP.md) for desktop build, safe product/image migration, backup, automatic publishing requirements and retries.

## Owner sign-off before launch
- Confirm the business-owned values in `lib/content.ts` match DIOC's approved terms: returns window (currently 7 days), delivery timelines (Nairobi 1–3 business days, other counties 2–5), delivery-fee handling, refund timing (5–10 business days), privacy/data-controller wording, and the published size charts. The copy is complete and launch-ready but should be approved by the owner.
- Import and publish the approved products, photos, stock and prices from the desktop admin. The current snapshot contains the catalogue published on 22 December 2026.
- Support email is configured as `dominicnjoroge079@gmail.com` and shown on the contact page and footer; override `NEXT_PUBLIC_SUPPORT_EMAIL` if it changes.
- Customer accounts and passwords are intentionally not enabled. The account page shows the device's bag and wishlist and directs customers to WhatsApp client care. There is no server-side order creation or online payment/M-Pesa integration; WhatsApp remains the order conversation flow.
- Add analytics/monitoring identifiers or a custom domain in Cloudflare if required; these are operational settings rather than application code.
- The Supabase migrations under `supabase/` are retained as a foundation for a future live database and are not used by the current static-snapshot storefront.

## Testing performed
- Root storefront production build (`npm run build`) succeeds with all routes compiled.
- Desktop frontend production build (`npm run build` in `desktop-admin`) succeeds.
- Desktop publisher tests (`npm test` in `desktop-admin`) pass 8/8.
- Rust backend unit tests (`cargo test --manifest-path src-tauri\Cargo.toml`) pass 13/13.
- Windows NSIS installer build: `desktop-admin/src-tauri/target/release/bundle/nsis/DIOC Local Administration_0.1.0_x64-setup.exe`.
- Public-site route smoke checks: all storefront routes including prerendered about, FAQ, size guide, policy and journal article pages return 200 on the deployed Worker; `/privacy` redirects to `/policies/privacy`, `/admin` redirects to `/local-admin`, legacy admin APIs return 410, and `/api/catalog` reports the published snapshot version.
- Browser layout smoke checks for the admin save-action row at desktop, tablet and mobile widths.

## UI architecture
- App-wide chrome and the single cart/wishlist provider are composed in `app/layout.tsx`.
- Reusable motion components live in `components/animation/`; global brand and responsive overrides live in `app/premium.css`.
- Tailwind is not installed or used in this project; the existing custom CSS system is retained to avoid introducing an unused styling stack.
