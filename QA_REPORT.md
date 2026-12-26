# QA Report — ARGOS TEAM / AV72 Studio

## Automated checks
- `app.js`: passed `node --check`
- `lessons.js`: passed `node --check`
- Lesson data preserved from previous ARGOS TEAM release (25 lesson records).
- CSS contains responsive overrides for <=760px, <=420px, <=350px and reduced-motion preferences.
- Consent UI and essential-consent cookie logic added.
- No analytics or advertising scripts/cookies introduced.

## Responsive scenarios addressed in CSS
- 320–420px: compact header, wrapped hero actions, single-column cards, compact reader controls, full-screen reader.
- 421–760px: mobile navigation, vertically stacked hero, compact art, horizontal filter scroller, single-column lesson grid, full-screen reader.
- Tablet and desktop: original multi-column layouts retained, with mobile overrides isolated to narrow viewports.
- Safe-area aware viewport meta retained; dialog uses dynamic viewport height on mobile.

## Functional additions
- Cookie consent stored in `argos_consent` for 180 days; settings can be reopened from footer.
- Reading progress and completed lessons remain local to the browser.
- Favorite lessons stored in localStorage and can be filtered from the category strip.
- Existing search, category filter, sorting, direct lesson links, quiz feedback, focus mode and font sizing retained.

## Manual QA still required
A real-device/browser pass was not available in this build environment. Before production, verify:
1. iOS Safari and Android Chrome at 320px, 360px, 390px and 430px widths.
2. Open/close mobile menu and lesson dialog; check no horizontal overflow.
3. Cookie banner buttons and settings entry point on HTTPS hosting.
4. Reader controls fit at 320px and browser zoom 200%.
5. Keyboard navigation, screen reader announcements and reduced-motion behavior.
6. If analytics, embeds or other third-party services are added later, update the consent categories and privacy notice before enabling them.
