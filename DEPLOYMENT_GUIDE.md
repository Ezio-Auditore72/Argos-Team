# Deployment Guide — GitHub Pages

## Repository

`https://github.com/Ezio-Auditore72/Argos-Team`

Published project URL:

`https://ezio-auditore72.github.io/Argos-Team/`

## Deploy

1. Put the complete site files in the root of the configured Pages publishing branch/folder.
2. Ensure `index.html` is at the publishing root.
3. Verify `Settings → Pages` points to the intended branch and root folder (or the configured GitHub Actions workflow).
4. Merge the reviewed Pull Request into the publishing branch.
5. Open `/`, `/academy.html`, and `/editor.html` over HTTPS.
6. Confirm the browser console has no module, JSON, manifest or service-worker errors.

## PWA scope

The manifest and service worker use relative paths and a `./` scope so they work under the project prefix `/Argos-Team/`. If the repository path changes, recheck `manifest.webmanifest`, `sw.js`, canonical URLs, sitemap and robots file.

## Publishing edited course content

1. Open `editor.html` in the browser.
2. Edit lessons and other public content.
3. Download `content.json`.
4. Replace the repository's root `content.json` with the exported file in a new branch.
5. Review the JSON diff and merge the PR.

The editor does not push to GitHub. Never put a GitHub Personal Access Token or other credential into a browser-side file.

## Cache updates

A new service-worker release uses a new cache name. For future releases, increment `CACHE_NAME` in `sw.js`. If the browser still shows an old version after deployment, update the service worker or clear this site's storage in browser developer tools.

## Pre-release QA

Test mobile widths (320, 360, 390, 430 px), keyboard-only use, 200% zoom, reduced-motion mode, Android Chrome, iOS Safari and a desktop Chromium/Firefox browser. Check the browser console and offline behaviour after the first successful online load.
