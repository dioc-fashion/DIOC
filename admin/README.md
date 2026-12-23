# DIOC Studio

Administration workspace for the DIOC storefront. The same `admin/` source runs in two modes:

- **Online admin (Cloudflare Worker):** `https://dioc-studio-admin.dominicnjoroge079.workers.dev` — create your online administrator account and recovery key on first visit. Data is stored in Cloudflare D1 and KV, and publishing writes the live catalogue directly to the shared `dioc-catalog-data` KV namespace read by the storefront.
- **Local admin (Node):** `npm install`, `npm run build`, `npm start`, then open `http://127.0.0.1:4173`. Data is stored under `%APPDATA%\DIOC\Studio\` by default; set `DIOC_ADMIN_DATA_DIR` to use another folder. Local publishing commits the snapshot to the website checkout and runs `npm run cf:deploy`.

Deploy the online admin from the repository root with `npm run admin:db:init` (first time) and `npm run admin:deploy`.

See [../ADMIN_PORTAL_SETUP.md](../ADMIN_PORTAL_SETUP.md) for setup, security, storage, backups and publishing details.

```powershell
npm test
```
