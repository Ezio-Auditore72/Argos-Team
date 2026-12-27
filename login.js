'use strict';

// Client-side entry gate for casual access only. This is not server authentication.
const PASSWORD_SALT = 'argos-team-shared-entry-v1';
const PASSWORD_SHA256 = 'f3c17fb6a01344ee5b7f0c20ca0d2397c0990c9e0216f3d8f70914afd8eff273';
const SESSION_KEY = 'argos-team-entry-session-v1';
const ALLOWED_DESTINATIONS = new Set(['home.html', 'academy.html', 'editor.html']);

const form = document.getElementById('login-form');
const passwordInput = document.getElementById('login-password');
const submitButton = document.getElementById('login-submit');
const feedback = document.getElementById('login-feedback');
const toggleButton = document.getElementById('toggle-password');

function getDestination() {
  const baseUrl = new URL('./', window.location.href);
  const requested = new URLSearchParams(window.location.search).get('next');
  if (!requested) return new URL('home.html', baseUrl).href;

  try {
    const target = new URL(requested, baseUrl);
    if (target.origin !== baseUrl.origin || !target.pathname.startsWith(baseUrl.pathname)) {
      return new URL('home.html', baseUrl).href;
    }

    const relativePath = target.pathname.slice(baseUrl.pathname.length);
    if (!ALLOWED_DESTINATIONS.has(relativePath)) return new URL('home.html', baseUrl).href;
    return target.href;
  } catch {
    return new URL('home.html', baseUrl).href;
  }
}

function showFeedback(message, isError = true) {
  feedback.textContent = message;
  feedback.hidden = false;
  feedback.classList.toggle('is-success', !isError);
  passwordInput.setAttribute('aria-invalid', String(isError));
}

async function digestPassword(value) {
  if (!window.crypto?.subtle || !window.TextEncoder) {
    throw new Error('رمزنگاری امن در این مرورگر در دسترس نیست. سایت را با HTTPS باز کنید.');
  }
  const input = new TextEncoder().encode(`${PASSWORD_SALT}:${value}`);
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function equalDigest(left, right) {
  if (left.length !== right.length) return false;
  let result = 0;
  for (let index = 0; index < left.length; index += 1) {
    result |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return result === 0;
}

const params = new URLSearchParams(window.location.search);
if (params.get('logout') === '1') {
  sessionStorage.removeItem(SESSION_KEY);
  params.delete('logout');
  const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params}` : ''}${window.location.hash}`;
  history.replaceState(null, '', cleanUrl);
  showFeedback('از محیط ARGOS TEAM خارج شدید.', false);
}

if (sessionStorage.getItem(SESSION_KEY) === 'granted' && params.get('logout') !== '1') {
  window.location.replace(getDestination());
}

if (toggleButton) {
  toggleButton.addEventListener('click', () => {
    const show = passwordInput.type === 'password';
    passwordInput.type = show ? 'text' : 'password';
    toggleButton.setAttribute('aria-pressed', String(show));
    toggleButton.setAttribute('aria-label', show ? 'پنهان‌کردن رمز عبور' : 'نمایش رمز عبور');
    passwordInput.focus();
  });
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const value = passwordInput.value;
  if (!value) {
    showFeedback('ابتدا رمز عبور را وارد کنید.');
    passwordInput.focus();
    return;
  }

  submitButton.disabled = true;
  submitButton.querySelector('span').textContent = 'در حال بررسی...';
  feedback.hidden = true;

  try {
    const candidate = await digestPassword(value);
    if (!equalDigest(candidate, PASSWORD_SHA256)) {
      showFeedback('رمز عبور صحیح نیست. دوباره تلاش کنید.');
      passwordInput.value = '';
      passwordInput.focus();
      return;
    }

    sessionStorage.setItem(SESSION_KEY, 'granted');
    window.location.replace(getDestination());
  } catch (error) {
    showFeedback(error instanceof Error ? error.message : 'امکان بررسی رمز عبور وجود ندارد.');
  } finally {
    submitButton.disabled = false;
    submitButton.querySelector('span').textContent = 'ورود به سایت';
  }
});
