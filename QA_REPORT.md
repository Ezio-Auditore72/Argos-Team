# QA Report — ARGOS TEAM / AV72 Studio

## Source baseline

Updated from the live repository `Ezio-Auditore72/Argos-Team` (default branch `main`). The existing 25 lesson records and original homepage/library have been preserved and extended.

## Automated checks

- `node --check` passed for `app.js`, `lessons.js`, `academy.js`, `editor.js`, `site.js` and `sw.js`.
- JSON parsing passed for `content.json` and `manifest.webmanifest`.
- XML parsing passed for `sitemap.xml`.
- Static HTML audit found no duplicate IDs in `index.html`, `academy.html` or `editor.html`.
- Static local-reference audit found no missing local CSS, JavaScript, icon, manifest or page paths in those HTML files.
- Lesson catalogue: 25 base lesson records retained; the original `lessons.js` data file is unchanged.
- Updated browser-local editor drafts now also preview on the homepage when the network is unavailable.

## New functionality

- Added `academy.html` student dashboard and static learning workspace.
- Added seven category learning paths with per-path progress from local completion records.
- Added full-text lesson search over metadata, objectives, chapters, practice and quiz questions.
- Added randomized timed quizzes from existing lesson question bank, scoring and explanations.
- Added local assignment drafts and TXT export.
- Added per-lesson local notes and export.
- Added local achievements and printable, non-verifiable completion certificates.
- Added personal Q&A storage, static announcements, read-state and FAQ.
- Added local content editor with JSON import/export for lesson overrides, course descriptions, announcements and FAQs.
- Added privacy categories, theme preferences, PWA manifest/service worker, sitemap and robots file.
- Maintained the brand distinction: ARGOS TEAM is the original creator; AV72 Studio maintains and updates the site.

## Static-hosting limitations

GitHub Pages does not execute PHP or other server-side runtimes. This version therefore does not implement central accounts, secure online admin authorization, a shared database, teacher-side assignment grading, public Q&A backend, server Push notifications or centrally verifiable certificates. The editor is intentionally local-only and does not contain a secret or GitHub token.

## Tests not performed / blocked

- A live browser automation pass could not be completed in this environment because browser navigation was blocked by the execution environment. No claim is made that interactive browser workflows passed.
- No real-device visual check, screen-reader audit, Lighthouse run, Core Web Vitals measurement, or production GitHub Pages deployment test has been performed.

## Manual QA still required

- Run on real Android Chrome and iOS Safari at 320, 360, 390 and 430 px widths.
- Confirm page layouts at 200% zoom and with keyboard-only/screen-reader navigation.
- Verify PWA installation prompts and offline cache on an actual HTTPS deployment.
- Verify GitHub Pages deployment from the chosen branch and ensure the service worker serves the new release.
- Inspect Core Web Vitals using browser tooling; no field performance measurement has been performed here.
