'use strict';

// Lightweight client-side route guard. It is not a security boundary on static hosting.
(() => {
  const SESSION_KEY = 'argos-team-entry-session-v1';
  try {
    if (sessionStorage.getItem(SESSION_KEY) === 'granted') return;
  } catch {
    // Continue to the entry page when session storage is unavailable.
  }

  const baseUrl = new URL('./', window.location.href);
  const relativePath = window.location.pathname.startsWith(baseUrl.pathname)
    ? window.location.pathname.slice(baseUrl.pathname.length)
    : 'home.html';
  const allowed = new Set(['home.html', 'academy.html', 'editor.html']);
  const safePath = allowed.has(relativePath) ? relativePath : 'home.html';
  const next = `${safePath}${window.location.search}${window.location.hash}`;
  const loginUrl = new URL('index.html', baseUrl);
  loginUrl.searchParams.set('next', next);
  window.location.replace(loginUrl.href);
})();
