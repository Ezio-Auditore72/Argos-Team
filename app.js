import baseLessons, { totalLessons } from './lessons.js';
let lessons = baseLessons;
const getCurrentCategories = () => [...new Set(lessons.map(item => item.category))];

const $ = (selector, root = document) => root.querySelector(selector);
const grid = $('#lesson-grid');
const filters = $('#filters');
const search = $('#search');
const dialog = $('#lesson-dialog');
const detail = $('#lesson-detail');
const toast = $('#toast');
const completedKey = 'argos-team-completed-v1';
const positionKey = 'argos-team-reading-position-v1';
const favoriteKey = 'argos-team-favorites-v1';

let activeCategory = 'همه';
let favoritesOnly = false;
let currentLesson = null;
let fontSize = 16;
let lastFocused = null;
let revealObserver = null;
let chapterObserver = null;
let toastTimer = 0;
let lastSavedPercent = -1;
let previousHash = '';
const categoryAccents = ['#70a9ff', '#58d9c8', '#9c8cff', '#e1b86d', '#ed8fa2', '#7ec8ef', '#b69bff'];

const fa = value => Number(value).toLocaleString('fa-IR');
const norm = value => String(value ?? '')
  .toLocaleLowerCase('fa')
  .replace(/[يى]/g, 'ی')
  .replace(/ك/g, 'ک')
  .replace(/[\u200c\u200f\u202a-\u202e]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function readStore(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}
function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    showToast('ذخیره‌سازی در این مرورگر در دسترس نیست.');
    return false;
  }
}
const completedLessons = () => readStore(completedKey);
const readingPositions = () => readStore(positionKey);
const favoriteLessons = () => readStore(favoriteKey);
function toggleFavorite(id) {
  const state = favoriteLessons();
  if (state[id]) delete state[id]; else state[id] = true;
  writeStore(favoriteKey, state);
  renderLessons();
  showToast(state[id] ? 'به علاقه‌مندی‌ها اضافه شد.' : 'از علاقه‌مندی‌ها حذف شد.');
}
function setCompleted(id, isComplete) {
  const state = completedLessons();
  if (isComplete) state[id] = true;
  else delete state[id];
  writeStore(completedKey, state);
}
function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2600);
}

$('#lesson-count').textContent = fa(totalLessons);
$('#category-count').textContent = fa(getCurrentCategories().length);

function renderFilters() {
  const names = ['همه', ...getCurrentCategories()];
  filters.innerHTML = names.map((name, index) => {
    const selected = name === activeCategory;
    const count = name === 'همه' ? lessons.length : lessons.filter(item => item.category === name).length;
    return `<button class="filter ${selected && !favoritesOnly ? 'active' : ''}" type="button" data-category="${escapeHTML(name)}" aria-pressed="${selected && !favoritesOnly}" style="--i:${index}">${escapeHTML(name)}<span>${fa(count)}</span></button>`;
  }).join('') + `<button class="filter favorite-filter ${favoritesOnly ? 'active' : ''}" type="button" data-favorites="true" aria-pressed="${favoritesOnly}">♥ علاقه‌مندی‌ها <span>${fa(Object.keys(favoriteLessons()).length)}</span></button>`;
}

function getVisibleLessons() {
  const term = norm(search.value);
  const list = lessons.filter(item => {
    const matchesCategory = activeCategory === 'همه' || item.category === activeCategory;
    const searchable = norm([
      item.title, item.summary, item.category, item.level,
      ...(item.objectives || []),
      ...(item.sections || []).flatMap(section => [section.title, section.content]),
      item.practice,
      ...(item.quiz || []).map(question => [question.question, ...(question.options || [])].join(' '))
    ].join(' '));
    return matchesCategory && (!favoritesOnly || Boolean(favoriteLessons()[item.id])) && (!term || searchable.includes(term));
  });

  const sort = $('#sort').value;
  if (sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title, 'fa'));
  if (sort === 'level') {
    const order = { 'مقدماتی': 1, 'متوسط': 2, 'پیشرفته': 3 };
    list.sort((a, b) => (order[a.level] || 9) - (order[b.level] || 9) || a.id - b.id);
  }
  return list;
}

function renderLessons() {
  const list = getVisibleLessons();
  const completed = completedLessons();
  const favorites = favoriteLessons();
  $('#result-count').textContent = fa(list.length);
  $('#clear-search').classList.toggle('visible', Boolean(search.value));
  grid.setAttribute('aria-busy', 'false');

  if (!list.length) {
    grid.innerHTML = `<div class="empty-state"><span aria-hidden="true">⌕</span><h3>نتیجه‌ای پیدا نشد</h3><p>عبارت جست‌وجو یا فیلتر دسته‌بندی را تغییر بده.</p><button id="reset-filters" class="text-btn" type="button">پاک‌کردن فیلترها ↶</button></div>`;
    $('#reset-filters').addEventListener('click', resetFilters);
    return;
  }

  grid.innerHTML = list.map((item, index) => {
    const categoryIndex = Math.max(0, getCurrentCategories().indexOf(item.category));
    return `
    <article class="lesson-card reveal-card" data-id="${Number(item.id)}" tabindex="0" role="button" aria-label="مطالعه ${escapeHTML(item.title)}" style="--i:${index % 9};--category-accent:${categoryAccents[categoryIndex % categoryAccents.length]}">
      <div class="card-top"><span class="number">${String(item.id).padStart(2, '0')}</span><div class="card-badges"><button class="favorite-toggle ${favorites[item.id] ? 'is-favorite' : ''}" type="button" data-favorite="${Number(item.id)}" aria-label="${favorites[item.id] ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}" aria-pressed="${Boolean(favorites[item.id])}">${favorites[item.id] ? '♥' : '♡'}</button><span class="level">${escapeHTML(item.level)}</span></div></div>
      <div class="category-line"><span class="category-dot" aria-hidden="true"></span>${escapeHTML(item.category)}</div>
      <h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.summary)}</p>
      <div class="card-bottom"><span class="duration">◷ ${escapeHTML(item.duration)}</span><span class="card-action">${completed[item.id] ? 'مرور دوباره' : 'مطالعه جزوه'} <b aria-hidden="true">←</b></span></div>
      ${completed[item.id] ? '<div class="completed-mark">✓ مطالعه‌شده</div>' : ''}
    </article>`;
  }).join('');

  grid.querySelectorAll('.favorite-toggle').forEach(button => button.addEventListener('click', event => {
    event.stopPropagation();
    toggleFavorite(Number(button.dataset.favorite));
  }));
  grid.querySelectorAll('.lesson-card').forEach(card => {
    const open = () => openLesson(Number(card.dataset.id));
    card.addEventListener('click', open);
    card.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });
  });
  observeReveals();
}

function resetFilters() {
  activeCategory = 'همه';
  favoritesOnly = false;
  search.value = '';
  $('#sort').value = 'default';
  renderFilters();
  renderLessons();
}

function openLesson(id) {
  const lesson = lessons.find(item => item.id === Number(id));
  if (!lesson) return;

  if (!dialog.open) {
    lastFocused = document.activeElement;
    previousHash = window.location.hash.startsWith('#lesson-') ? '' : window.location.hash;
  }
  currentLesson = lesson;
  if (window.location.hash !== `#lesson-${lesson.id}`) history.replaceState(null, '', `${window.location.pathname}${window.location.search}#lesson-${lesson.id}`);
  const completed = completedLessons();
  const positions = readingPositions();
  const sections = lesson.sections || [];
  const quiz = lesson.quiz || [];
  const savedPercent = Math.max(0, Math.min(100, Number(positions[id]) || 0));

  detail.innerHTML = `
    <aside class="reader-sidebar" aria-label="فهرست محتوای درس">
      <div class="sidebar-label">محتوای این درس</div>
      <div class="sidebar-title">${escapeHTML(lesson.title)}</div>
      <div class="sidebar-meta">${escapeHTML(lesson.level)} · ${escapeHTML(lesson.duration)}</div>
      <nav class="toc" aria-label="فهرست فصل‌ها">
        ${sections.map((section, index) => `<a href="#chapter-${index}" class="toc-link ${index === 0 ? 'active' : ''}"><span>${fa(index + 1)}</span>${escapeHTML(section.title)}</a>`).join('')}
        <a href="#practice" class="toc-link"><span>✦</span>تمرین عملی</a>
        <a href="#quiz" class="toc-link"><span>✓</span>آزمون پایان درس</a>
      </nav>
      <div class="sidebar-progress"><span>وضعیت مطالعه</span><b id="reader-status">${completed[id] ? 'تکمیل‌شده' : savedPercent ? `ادامه از ${fa(Math.round(savedPercent))}٪` : 'در حال مطالعه'}</b></div>
    </aside>
    <article class="reader-content" id="reader-content" tabindex="-1">
      <div class="reader-eyebrow">ARGOS TEAM <span>/</span> BY AV72 STUDIO <span>/</span> LESSON ${String(lesson.id).padStart(2, '0')}</div>
      <div class="reader-heading-row"><div><div class="reader-category">${escapeHTML(lesson.category)}</div><h2 id="dialog-title">${escapeHTML(lesson.title)}</h2></div><span class="reader-level">${escapeHTML(lesson.level)}</span></div>
      <p class="reader-summary">${escapeHTML(lesson.summary)}</p>
      <section class="objectives"><h3>اهداف یادگیری</h3><ul>${(lesson.objectives || []).map(item => `<li>${escapeHTML(item)}</li>`).join('')}</ul></section>
      <div class="reader-section-title"><span>01</span><h3>محتوای آموزشی</h3></div>
      ${sections.map((section, index) => `<section class="chapter" id="chapter-${index}"><div class="chapter-number">${fa(index + 1).padStart(2, '۰')}</div><h4>${escapeHTML(section.title)}</h4><p>${escapeHTML(section.content)}</p></section>`).join('')}
      <section class="practice" id="practice"><div class="section-icon" aria-hidden="true">✦</div><div><h3>تمرین عملی</h3><p>${escapeHTML(lesson.practice)}</p></div></section>
      <section class="quiz" id="quiz"><div class="quiz-head"><div><div class="eyebrow">KNOWLEDGE CHECK</div><h3>آزمون پایان درس</h3></div><span class="question-count">${fa(quiz.length)} سؤال</span></div>
        ${quiz.length ? quiz.map((question, questionIndex) => `<div class="quiz-question" data-question="${questionIndex}"><p>${escapeHTML(question.question)}</p><div class="quiz-options">${(question.options || []).map((option, optionIndex) => `<button type="button" data-answer="${optionIndex}" data-question="${questionIndex}" aria-pressed="false"><span>${String.fromCharCode(65 + optionIndex)}</span>${escapeHTML(option)}</button>`).join('')}</div><p class="quiz-result" id="quiz-result-${questionIndex}" aria-live="polite"></p></div>`).join('') : '<p>برای این درس هنوز سؤالی ثبت نشده است.</p>'}
      </section>
      <div class="reader-complete"><div><b>به پایان این درس رسیدی؟</b><span>وضعیت مطالعه فقط در همین مرورگر ذخیره می‌شود.</span></div><button id="mark-complete" class="primary-btn" type="button">${completed[id] ? '✓ تکمیل‌شده' : 'علامت‌گذاری به‌عنوان تکمیل‌شده'}</button></div>
      <div class="lesson-navigation"><button id="prev-lesson" type="button">→ درس قبلی</button><span>${fa(lessons.findIndex(item => item.id === id) + 1)} / ${fa(totalLessons)}</span><button id="next-lesson" type="button">درس بعدی ←</button></div>
    </article>`;

  const currentIndex = lessons.findIndex(item => item.id === lesson.id);
  $('#prev-lesson').disabled = currentIndex <= 0;
  $('#next-lesson').disabled = currentIndex >= lessons.length - 1;
  $('#mark-complete').addEventListener('click', () => {
    const nowComplete = !completedLessons()[id];
    setCompleted(id, nowComplete);
    $('#mark-complete').textContent = nowComplete ? '✓ تکمیل‌شده' : 'علامت‌گذاری به‌عنوان تکمیل‌شده';
    $('#reader-status').textContent = nowComplete ? 'تکمیل‌شده' : 'در حال مطالعه';
    renderLessons();
    showToast(nowComplete ? 'پیشرفت این درس ثبت شد.' : 'وضعیت تکمیل درس برداشته شد.');
  });
  $('#prev-lesson').addEventListener('click', () => moveLesson(-1));
  $('#next-lesson').addEventListener('click', () => moveLesson(1));

  quiz.forEach((question, questionIndex) => {
    const buttons = detail.querySelectorAll(`[data-question="${questionIndex}"][data-answer]`);
    buttons.forEach(button => button.addEventListener('click', () => {
      if (buttons[0]?.disabled) return;
      const chosen = Number(button.dataset.answer);
      const correct = chosen === Number(question.answer);
      buttons.forEach((option, optionIndex) => {
        option.disabled = true;
        option.setAttribute('aria-pressed', String(optionIndex === chosen));
        if (optionIndex === Number(question.answer)) option.classList.add('is-correct');
        else if (optionIndex === chosen) option.classList.add('is-wrong');
      });
      const result = $(`#quiz-result-${questionIndex}`, detail);
      result.textContent = (correct ? 'آفرین! پاسخ درست است. ' : 'این پاسخ درست نیست. پاسخ صحیح مشخص شده است. ') + (question.explanation || '');
      result.className = `quiz-result ${correct ? 'correct' : 'incorrect'}`;
    }));
  });

  const readerContent = $('#reader-content', detail);
  fontSize = 16;
  readerContent.style.setProperty('--reader-font', `${fontSize}px`);
  dialog.classList.remove('focus-mode');
  $('#focus-toggle').setAttribute('aria-pressed', 'false');
  $('#focus-toggle').textContent = 'حالت تمرکز';
  lastSavedPercent = -1;
  readerContent.addEventListener('scroll', updateReaderProgress, { passive: true });
  setupChapterObserver(readerContent);
  $('#reader-progress-bar').style.width = `${savedPercent}%`;
  $('.reader-progress').setAttribute('aria-valuenow', String(Math.round(savedPercent)));

  if (!dialog.open) dialog.showModal();
  document.body.classList.add('dialog-open');
  $('#close-dialog').focus();

  requestAnimationFrame(() => {
    const max = readerContent.scrollHeight - readerContent.clientHeight;
    readerContent.scrollTop = max > 0 ? max * savedPercent / 100 : 0;
    updateReaderProgress();
  });
}

function setupChapterObserver(root) {
  chapterObserver?.disconnect();
  if (!('IntersectionObserver' in window)) return;
  chapterObserver = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    const id = visible.target.id;
    detail.querySelectorAll('.toc-link').forEach(link => {
      const active = link.getAttribute('href') === `#${id}`;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }, { root, rootMargin: '-12% 0px -68% 0px', threshold: [0, .15, .4, .7] });
  root.querySelectorAll('.chapter, #practice, #quiz').forEach(section => chapterObserver.observe(section));
}

function updateReaderProgress() {
  const content = $('#reader-content', detail);
  if (!content || !currentLesson) return;
  const max = content.scrollHeight - content.clientHeight;
  const percent = max > 0 ? Math.max(0, Math.min(100, content.scrollTop / max * 100)) : 100;
  $('#reader-progress-bar').style.width = `${percent}%`;
  $('.reader-progress').setAttribute('aria-valuenow', String(Math.round(percent)));
  const status = $('#reader-status');
  if (status && !completedLessons()[currentLesson.id]) status.textContent = percent > 1 ? `ادامه از ${fa(Math.round(percent))}٪` : 'در حال مطالعه';
  if (Math.abs(percent - lastSavedPercent) >= 2 || percent === 100) {
    const positions = readingPositions();
    positions[currentLesson.id] = Math.round(percent);
    writeStore(positionKey, positions);
    lastSavedPercent = percent;
  }
}

function moveLesson(direction) {
  if (!currentLesson) return;
  const index = lessons.findIndex(item => item.id === currentLesson.id);
  const next = lessons[index + direction];
  if (next) openLesson(next.id);
}

function closeReader() {
  if (dialog.open) dialog.close();
}
dialog.addEventListener('close', () => {
  if (window.location.hash.startsWith('#lesson-')) history.replaceState(null, '', `${window.location.pathname}${window.location.search}${previousHash}`);
  document.body.classList.remove('dialog-open');
  dialog.classList.remove('focus-mode');
  chapterObserver?.disconnect();
  if (lastFocused?.isConnected) lastFocused.focus();
  else if (currentLesson) document.querySelector(`.lesson-card[data-id="${currentLesson.id}"]`)?.focus();
});
dialog.addEventListener('click', event => {
  if (event.target === dialog) closeReader();
});
$('#close-dialog').addEventListener('click', closeReader);
$('#font-up').addEventListener('click', () => {
  fontSize = Math.min(23, fontSize + 1);
  $('#reader-content')?.style.setProperty('--reader-font', `${fontSize}px`);
});
$('#font-down').addEventListener('click', () => {
  fontSize = Math.max(14, fontSize - 1);
  $('#reader-content')?.style.setProperty('--reader-font', `${fontSize}px`);
});
$('#focus-toggle').addEventListener('click', event => {
  const enabled = dialog.classList.toggle('focus-mode');
  event.currentTarget.setAttribute('aria-pressed', String(enabled));
  event.currentTarget.textContent = enabled ? 'خروج از تمرکز' : 'حالت تمرکز';
});
$('#share-lesson').addEventListener('click', async () => {
  if (!currentLesson) return;
  const url = new URL(window.location.href);
  url.hash = `lesson-${currentLesson.id}`;
  try {
    await navigator.clipboard.writeText(url.href);
    showToast('پیوند اختصاصی درس کپی شد.');
  } catch {
    showToast('دسترسی کپی در این مرورگر ممکن نیست؛ نشانی صفحه را دستی کپی کن.');
  }
});

search.addEventListener('input', renderLessons);
$('#sort').addEventListener('change', renderLessons);
$('#clear-search').addEventListener('click', () => { search.value = ''; renderLessons(); search.focus(); });
filters.addEventListener('click', event => {
  const favoriteButton = event.target.closest('[data-favorites]');
  if (favoriteButton) {
    favoritesOnly = !favoritesOnly;
    renderFilters();
    renderLessons();
    return;
  }
  const button = event.target.closest('[data-category]');
  if (!button) return;
  favoritesOnly = false;
  activeCategory = button.dataset.category;
  renderFilters();
  renderLessons();
});

const menuToggle = $('#menu-toggle');
menuToggle.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'بستن منو' : 'بازکردن منو');
});
document.querySelectorAll('.desktop-nav a').forEach(link => link.addEventListener('click', () => {
  document.body.classList.remove('menu-open');
  menuToggle.setAttribute('aria-expanded', 'false');
}));
document.addEventListener('click', event => {
  if (document.body.classList.contains('menu-open') && !event.target.closest('.topbar')) {
    document.body.classList.remove('menu-open');
    menuToggle.setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('keydown', event => {
  if (event.key === '/' && !dialog.open && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    search.focus();
  }
});

function observeReveals() {
  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll('.reveal, .reveal-card').forEach(element => element.classList.add('is-visible'));
    return;
  }
  revealObserver?.disconnect();
  revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  }), { threshold: .08 });
  document.querySelectorAll('.reveal:not(.is-visible), .reveal-card:not(.is-visible)').forEach(element => revealObserver.observe(element));
}

const navLinks = [...document.querySelectorAll('.nav-link')];
if ('IntersectionObserver' in window) {
  const sectionObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) navLinks.forEach(link => link.classList.toggle('active', link.hash === `#${entry.target.id}`));
  }), { rootMargin: '-35% 0px -55% 0px' });
  ['home', 'courses', 'about'].forEach(id => {
    const section = document.getElementById(id);
    if (section) sectionObserver.observe(section);
  });
}


async function initializeLibrary() {
  let overrides = {};
  try {
    const response = await fetch('./content.json', { cache: 'no-cache' });
    if (response.ok) {
      const publicContent = await response.json();
      if (publicContent?.schemaVersion === 1 && publicContent.lessonOverrides && typeof publicContent.lessonOverrides === 'object' && !Array.isArray(publicContent.lessonOverrides)) {
        overrides = { ...publicContent.lessonOverrides };
      }
    }
  } catch { /* The original lesson catalogue remains available offline. */ }
  // Local editor drafts also apply offline; they are browser-local preview data, not published content.
  try {
    const localDraft = JSON.parse(localStorage.getItem('argos-editor-draft-v1') || 'null');
    if (localDraft?.schemaVersion === 1 && localDraft.lessonOverrides && typeof localDraft.lessonOverrides === 'object' && !Array.isArray(localDraft.lessonOverrides)) {
      overrides = { ...overrides, ...localDraft.lessonOverrides };
    }
  } catch { /* ignore malformed local editor drafts */ }
  lessons = baseLessons.map(lesson => {
    const candidate = { ...lesson, ...(overrides[lesson.id] || overrides[String(lesson.id)] || {}), id: lesson.id, slug: lesson.slug };
    if (!Array.isArray(candidate.objectives)) candidate.objectives = lesson.objectives;
    if (!Array.isArray(candidate.sections)) candidate.sections = lesson.sections;
    if (!Array.isArray(candidate.quiz)) candidate.quiz = lesson.quiz;
    if (typeof candidate.category !== 'string' || !candidate.category.trim()) candidate.category = lesson.category;
    if (typeof candidate.title !== 'string' || !candidate.title.trim()) candidate.title = lesson.title;
    return candidate;
  });
  $('#lesson-count').textContent = fa(lessons.length);
  $('#category-count').textContent = fa(getCurrentCategories().length);
  renderFilters();
  renderLessons();
  observeReveals();
  const directLesson = window.location.hash.match(/^#lesson-(\d+)$/);
  if (directLesson) openLesson(Number(directLesson[1]));
}
initializeLibrary().catch(error => { console.error('ARGOS library initialization failed:', error); renderFilters(); renderLessons(); observeReveals(); });
