# Security Model — Static GitHub Pages Edition

## Current trust boundary

All published HTML, CSS, JavaScript and JSON are public client-side assets. Anyone can inspect and modify them in their own browser. `localStorage` belongs to the current browser profile and is not an authoritative database.

## Implemented precautions

- Dynamic lesson, quiz, announcement, Q&A and editor-preview text is HTML-escaped before HTML-template insertion.
- User text for notes, tasks and questions is kept in local browser storage and rendered as escaped text.
- No passwords, API keys, access tokens or payment data are requested or stored.
- No private GitHub token is embedded in the client bundle.
- No analytics, advertising, or third-party tracking code is included.
- Links opened to external sites use `rel="noopener noreferrer"` where applicable.
- Service worker caches same-origin static resources only.

## Not provided by static hosting

There is no backend authentication, administrator authorization, server-side validation, database access control, secure session, CSRF-protected mutation endpoint, rate limiting, private file storage, central audit log or authoritative certificate verification.

The local editor is deliberately not password-protected because a password check implemented in public JavaScript would be bypassable. Do not publish confidential content or use this interface to collect secrets.

## Required before adding a real backend

- Use a server-side authentication provider or well-reviewed BaaS.
- Enforce role-based authorization on every server request, not only in the UI.
- Define database row-level policies and test them using non-admin users.
- Validate and normalize all user input server-side.
- Apply rate limits, secure session/cookie attributes, CSRF controls where applicable, and audit logging.
- Store secrets only in server-side environment configuration.
- Create backup, retention, privacy and incident-response policies.
