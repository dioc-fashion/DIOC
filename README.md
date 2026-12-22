# DIOC

DIOC is a Next.js storefront for the DIOC fashion brand. The repository also contains the separate Windows desktop administration app under `desktop-admin`, which publishes the public catalogue snapshot.

## Run the website locally

Requirements: Node.js 20 or newer.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Set `NEXT_PUBLIC_SITE_URL` for canonical links and metadata. The support email defaults to `dominicnjoroge079@gmail.com` and can be overridden with `NEXT_PUBLIC_SUPPORT_EMAIL`; enquiries can be sent by WhatsApp or email. Never commit local environment files.

## Website catalogue publishing

The desktop administration app stores catalogue records and photos locally. Configure **Store settings → Website repository** and enable automatic publishing to generate `lib/published-catalog.json`, `lib/published-catalog.ts`, `lib/published-catalog.manifest.json` and `public/catalog-images`, commit those generated files, and push to the Cloudflare-connected Git branch after product, status, deletion, or stock changes. The storefront validates the published JSON against the manifest's SHA-256 version and product IDs before serving it. Cloudflare Workers Builds deploys the new snapshot. See [ADMIN_PORTAL_SETUP.md](./ADMIN_PORTAL_SETUP.md) for requirements and the retry workflow.

## Shopping and client care

- Bags and wishlists are guest features stored privately in the browser on the customer's device.
- Orders are completed as a WhatsApp conversation with the DIOC team. The website does not collect card details or initiate mobile-money payments.
- The contact form hands the enquiry to WhatsApp or email (`dominicnjoroge079@gmail.com` by default).
- About, FAQ, size guide, journal articles and policy pages are complete and linked from the footer.

## Validation

```powershell
npm run build
```

Desktop administration app:

```powershell
Set-Location .\desktop-admin
npm run build
npm test
cargo test --manifest-path src-tauri\Cargo.toml
```

## Deploy to Cloudflare Workers

This storefront uses dynamic Next.js rendering, so deploy it as a Worker with OpenNext rather than as a static Cloudflare Pages site.

1. Connect the GitHub repository to **Workers Builds** and select the `main` branch.
2. Set the project root to `/`, build command to `npm run cf:build`, and deploy command to `npx opennextjs-cloudflare deploy`. The deploy command populates the Workers static-assets cache used by prerendered pages before running `wrangler deploy`.
3. Configure `NEXT_PUBLIC_SITE_URL` as a Cloudflare build variable. The support email defaults to `dominicnjoroge079@gmail.com`; set `NEXT_PUBLIC_SUPPORT_EMAIL` as a build variable only if it changes. No server secrets or Supabase credentials are required for the published snapshot workflow.
4. The production storefront is available at `https://dioc-storefront.dominicnjoroge079.workers.dev`.

`npm run cf:preview` runs the built Worker locally. `npm run cf:deploy` builds, populates the static-assets cache and deploys directly from an authenticated local terminal. Never commit `.env.local`, `.dev.vars`, API tokens, or service-role credentials.

See [DEVELOPMENT.md](./DEVELOPMENT.md) for project status and [ADMIN_PORTAL_SETUP.md](./ADMIN_PORTAL_SETUP.md) for desktop administration and catalogue publishing.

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
