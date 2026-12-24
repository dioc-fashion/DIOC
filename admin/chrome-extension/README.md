# DIOC Studio — Chrome extension

A Manifest V3 extension for Chrome/Edge on your laptop. Clicking its icon opens DIOC Studio in a dedicated, app-like window with the real admin URL (so login, cookies, Cloudflare D1/KV and publishing work exactly as in a normal browser). It does not store passwords or Cloudflare/GitHub tokens.

## Install (unpacked, on your laptop)

1. Open Chrome and go to `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked**.
4. Select this folder: `admin/chrome-extension` (the folder containing `manifest.json`).
5. Pin **DIOC Studio** to the toolbar ( puzzle piece → pin) for one-click access.

## Use

- **Open online studio** → opens `https://dioc-studio-admin.dominicnjoroge079.workers.dev` in its own window.
- **Open local studio** → opens `http://127.0.0.1:4173` (only works when the local admin server is running on this PC).
- **View live storefront** → opens `https://dioc-storefront.dominicnjoroge079.workers.dev`.

Sign in on first use and store the one-time recovery key privately. The session cookie lives in your Chrome profile, so you only sign in once. Publishing from the online studio updates the live storefront directly (KV propagation usually within a minute).

## Notes

- The admin intentionally sends `X-Frame-Options: DENY`, `frame-ancestors 'none'` and `HttpOnly; SameSite=Strict` cookies, so it must open as a real top-level window rather than inside an extension iframe. This keeps the same security guarantees as the hosted admin.
- To update the extension after pulling repo changes, go to `chrome://extensions` and click **Reload** on DIOC Studio.
- This extension is for your laptop only; it is not published to the Chrome Web Store.
