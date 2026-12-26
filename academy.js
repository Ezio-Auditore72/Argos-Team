import baseLessons from './lessons.js';
const getCurrentCategories = () => [...new Set(lessons.map(item => item.category))];

const $ = (selector, root = document) => root.querySelector(selector);
const fa = value => Number(value || 0).toLocaleString('fa-IR');
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const normalize = value => String(value ?? '').toLocaleLowerCase('fa').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200f\u202a-\u202e]/g,' ').replace(/\s+/g,' ').trim();
const shuffle = list => [...list].map(value => ({ value, sort: Math.random() })).sort((a,b) => a.sort-b.sort).map(x => x.value);
const KEYS = {
  completed: 'argos-team-completed-v1',
  favorites: 'argos-team-favorites-v1',
  notes: 'argos-team-notes-v1',
  assignments: 'argos-team-assignments-v1',
  attempts: 'argos-team-quiz-attempts-v1',
  questions: 'argos-team-questions-v1',
  seen: 'argos-team-seen-announcements-v1'
};
let lessons = baseLessons;
let content = { schemaVersion: 1, lessonOverrides: {}, courseMetadata: {}, announcements: [], faqs: [] };
let activeQuiz = null;
let quizTimer = 0;
let quizSeconds = 600;
let toastTimer = 0;

function read(key, fallback = {}) {
  try { const parsed = JSON.parse(localStorage.getItem(key) || 'null'); return parsed ?? fallback; }
  catch { return fallback; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { notify('فضای ذخیره‌سازی مرورگر در دسترس نیست.'); return false; }
}
function notify(message) {
  const node = $('#toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('is-visible'), 2600);
}
function getCompleted() { return read(KEYS.completed, {}); }
function getNotes() { return read(KEYS.notes, {}); }
function getAssignments() { return read(KEYS.assignments, {}); }
function getAttempts() { return read(KEYS.attempts, []); }
function completedCount() { return Object.keys(getCompleted()).filter(id => getCompleted()[id]).length; }
function getCourseItems(category) { return lessons.filter(item => item.category === category); }
function getCourseProgress(category) {
  const items = getCourseItems(category);
  const completed = getCompleted();
  const count = items.filter(item => completed[item.id]).length;
  return { count, total: items.length, percent: items.length ? Math.round(count / items.length * 100) : 0 };
}

async function loadContent() {
  try {
    const response = await fetch('./content.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('content.json unavailable');
    const data = await response.json();
    if (data && Number(data.schemaVersion) === 1) content = { ...content, ...data };
  } catch { /* The base lesson catalogue remains usable when the optional content file is unavailable. */ }
  try {
    const localDraft = JSON.parse(localStorage.getItem('argos-editor-draft-v1') || 'null');
    if (localDraft?.schemaVersion === 1) content = { ...content, ...localDraft };
  } catch { /* ignore malformed local drafts */ }
  if (!content.lessonOverrides || typeof content.lessonOverrides !== 'object' || Array.isArray(content.lessonOverrides)) content.lessonOverrides = {};
  if (!content.courseMetadata || typeof content.courseMetadata !== 'object' || Array.isArray(content.courseMetadata)) content.courseMetadata = {};
  if (!Array.isArray(content.announcements)) content.announcements = [];
  if (!Array.isArray(content.faqs)) content.faqs = [];
  if (!Array.isArray(content.instructors)) content.instructors = [];
  content.announcements = content.announcements.filter(item => item && typeof item === 'object' && typeof item.title === 'string' && typeof item.body === 'string');
  content.faqs = content.faqs.filter(item => item && typeof item === 'object' && typeof item.question === 'string' && typeof item.answer === 'string');
  content.instructors = content.instructors.filter(item => item && typeof item === 'object' && typeof item.name === 'string' && typeof item.bio === 'string');
  const overrides = content.lessonOverrides || {};
  lessons = baseLessons.map(lesson => {
    const change = overrides[lesson.id] || overrides[String(lesson.id)] || {};
    const candidate = { ...lesson, ...change, id: lesson.id, slug: lesson.slug };
    if (!Array.isArray(candidate.objectives)) candidate.objectives = lesson.objectives;
    if (!Array.isArray(candidate.sections)) candidate.sections = lesson.sections;
    if (!Array.isArray(candidate.quiz)) candidate.quiz = lesson.quiz;
    if (typeof candidate.category !== 'string' || !candidate.category.trim()) candidate.category = lesson.category;
    if (typeof candidate.title !== 'string' || !candidate.title.trim()) candidate.title = lesson.title;
    return candidate;
  });
}

function updateDashboard() {
  const completed = completedCount();
  const total = lessons.length;
  $('#stat-completed').textContent = fa(completed);
  $('#stat-progress').textContent = `${fa(Math.round(completed / Math.max(1,total) * 100))}٪`;
  $('#stat-attempts').textContent = fa(getAttempts().length);
  $('#stat-notes').textContent = fa(Object.values(getNotes()).filter(note => String(note || '').trim()).length);
}

function renderCourses() {
  const categories = getCurrentCategories();
  $('#course-grid').innerHTML = categories.map((category, index) => {
    const stats = getCourseProgress(category);
    const meta = content.courseMetadata?.[category] || {};
    const items = getCourseItems(category);
    const levels = [...new Set(items.map(item => item.level))];
    return `<article class="course-card" style="--course-index:${index}">
      <div class="course-card-top"><span class="course-number">PATH / ${String(index + 1).padStart(2,'0')}</span><span class="course-levels">${levels.map(esc).join(' · ')}</span></div>
      <h3>${esc(meta.title || category)}</h3><p>${esc(meta.description || `${items.length} درس برای یادگیری ${category}، از مفاهیم پایه تا تمرین عملی.`)}</p>
      <div class="course-meta"><span>${fa(items.length)} درس</span><span>${fa(stats.percent)}٪ تکمیل</span></div>
      <div class="progress-track" role="progressbar" aria-label="پیشرفت ${esc(category)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${stats.percent}"><span style="width:${stats.percent}%"></span></div>
      <button class="secondary-btn" type="button" data-course="${esc(category)}">مشاهده مسیر ←</button>
    </article>`;
  }).join('');
}

function renderCourseDetail(category) {
  const node = $('#course-detail');
  if (!category || !getCurrentCategories().includes(category)) { node.hidden = true; return; }
  const items = getCourseItems(category);
  const meta = content.courseMetadata?.[category] || {};
  const levels = ['مقدماتی','متوسط','پیشرفته'];
  const stats = getCourseProgress(category);
  node.innerHTML = `<div class="course-detail-head"><div><div class="eyebrow">COURSE / ${esc(category)}</div><h3>${esc(meta.title || category)}</h3><p>${esc(meta.description || 'این مسیر از درس‌های موجود در کتابخانه آموزشی ساخته شده است.')}</p></div><button class="quiet-btn" id="close-course-detail" type="button" aria-label="بستن جزئیات مسیر">×</button></div>
    <div class="course-detail-progress"><strong>${fa(stats.count)} از ${fa(stats.total)} درس تکمیل شده</strong><span>${fa(stats.percent)}٪</span></div>
    <div class="progress-track"><span style="width:${stats.percent}%"></span></div>
    ${levels.map(level => { const group = items.filter(item => item.level === level); if (!group.length) return ''; return `<div class="path-level"><h4>${esc(level)}</h4><div class="path-lessons">${group.map((item, index) => `<a class="path-lesson ${getCompleted()[item.id] ? 'is-complete' : ''}" href="./index.html#lesson-${item.id}"><span class="path-index">${fa(index + 1)}</span><span><b>${esc(item.title)}</b><small>${esc(item.duration)} · ${esc(item.summary)}</small></span><i>${getCompleted()[item.id] ? '✓' : '↗'}</i></a>`).join('')}</div></div>`; }).join('')}`;
  node.hidden = false;
  node.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  $('#close-course-detail').addEventListener('click', () => { node.hidden = true; history.replaceState(null, '', `${location.pathname}${location.hash}`); });
  const url = new URL(location.href); url.searchParams.set('course', category); history.replaceState(null, '', url);
}

function renderSearchResults(query) {
  const host = $('#course-search-results');
  if (!host) return;
  const term = normalize(query);
  if (!term) { host.hidden = true; host.innerHTML = ''; return; }
  const matches = lessons.filter(item => normalize([item.title,item.summary,item.category,item.level,item.practice,...(item.objectives||[]),...(item.sections||[]).flatMap(section=>[section.title,section.content]),...(item.quiz||[]).map(q=>q.question)].join(' ')).includes(term));
  host.hidden = false;
  host.innerHTML = matches.length ? matches.slice(0,20).map(item => `<a class="search-result" href="./index.html#lesson-${item.id}"><span><b>${esc(item.title)}</b><small>${esc(item.category)} · ${esc(item.level)}</small></span><i>↗</i></a>`).join('') : '<p class="empty-search">نتیجه‌ای برای این عبارت پیدا نشد.</p>';
}

function setupQuizControls() {
  const options = ['<option value="all">همه حوزه‌ها</option>', ...getCurrentCategories().map(category => `<option value="${esc(category)}">${esc(category)}</option>` )];
  $('#quiz-category').innerHTML = options.join('');
  $('#quiz-category').addEventListener('change', () => renderQuizHistory());
  $('#start-quiz').addEventListener('click', startQuiz);
  renderQuizHistory();
}
function startQuiz() {
  clearInterval(quizTimer);
  const category = $('#quiz-category').value;
  let bank = lessons.filter(item => category === 'all' || item.category === category).flatMap(lesson => (lesson.quiz || []).map((question, index) => ({
    id: `${lesson.id}-${index}`, lessonId: lesson.id, lessonTitle: lesson.title, category: lesson.category,
    question: question.question, options: question.options || [], answer: Number(question.answer), explanation: question.explanation || ''
  })));
  if (!bank.length) { notify('برای این حوزه سؤال ثبت نشده است.'); return; }
  const count = Math.min(Number($('#quiz-count').value) || 5, bank.length);
  const picked = shuffle(bank).slice(0, count).map(item => {
    const options = item.options.map((text,index) => ({ text, correct: index === item.answer }));
    const mixed = shuffle(options);
    return { ...item, options: mixed, answer: mixed.findIndex(option => option.correct) };
  });
  activeQuiz = { category, questions: picked, startedAt: Date.now() };
  quizSeconds = 600;
  renderQuizStage();
  updateTimerLabel();
  quizTimer = setInterval(() => {
    quizSeconds -= 1;
    updateTimerLabel();
    if (quizSeconds <= 0) finishQuiz(true);
  }, 1000);
}
function updateTimerLabel() {
  const timer = $('#quiz-timer');
  if (!timer) return;
  const minutes = Math.floor(Math.max(0,quizSeconds) / 60);
  const seconds = Math.max(0,quizSeconds) % 60;
  timer.textContent = `${fa(minutes).padStart(2,'۰')}:${fa(seconds).padStart(2,'۰')}`;
}
function renderQuizStage() {
  const host = $('#quiz-stage');
  host.innerHTML = `<form id="quiz-form" class="active-quiz"><div class="quiz-stage-head"><div><div class="eyebrow">TIMED ASSESSMENT</div><h3>آزمون ${esc(activeQuiz.category === 'all' ? 'همه حوزه‌ها' : activeQuiz.category)}</h3><p>${fa(activeQuiz.questions.length)} سؤال · زمان مجاز ۱۰ دقیقه</p></div><div class="quiz-timer" id="quiz-timer" aria-live="off">۱۰:۰۰</div></div>
    ${activeQuiz.questions.map((question,index) => `<fieldset class="quiz-question"><legend><span>سؤال ${fa(index+1)}</span>${esc(question.question)}</legend><small class="question-origin">درس: ${esc(question.lessonTitle)}</small><div class="quiz-option-grid">${question.options.map((option,optIndex) => `<label><input type="radio" name="q-${index}" value="${optIndex}" required><span>${esc(option.text)}</span></label>`).join('')}</div></fieldset>`).join('')}
    <div class="quiz-submit-row"><span>پس از ثبت، پاسخ صحیح و توضیحات نمایش داده می‌شود.</span><button class="primary-btn" type="submit">ثبت و مشاهده نتیجه ←</button></div></form>`;
  $('#quiz-form').addEventListener('submit', event => { event.preventDefault(); finishQuiz(false); });
}
function finishQuiz(expired) {
  if (!activeQuiz) return;
  clearInterval(quizTimer);
  const form = $('#quiz-form');
  const answers = activeQuiz.questions.map((question,index) => {
    const selected = form?.querySelector(`input[name="q-${index}"]:checked`);
    return selected ? Number(selected.value) : -1;
  });
  const score = activeQuiz.questions.reduce((sum,question,index) => sum + (answers[index] === question.answer ? 1 : 0), 0);
  const result = { id: `attempt-${Date.now()}`, category: activeQuiz.category, score, total: activeQuiz.questions.length, date: new Date().toISOString(), expired, answers, details: activeQuiz.questions.map((question,index) => ({ question: question.question, lessonTitle: question.lessonTitle, selected: answers[index], correct: question.answer, options: question.options.map(option => option.text), explanation: question.explanation })) };
  const history = getAttempts(); history.unshift(result); write(KEYS.attempts, history.slice(0,50));
  $('#quiz-stage').innerHTML = `<div class="quiz-result"><div class="result-score"><strong>${fa(score)} / ${fa(result.total)}</strong><span>${fa(Math.round(score/result.total*100))}٪</span></div><h3>${expired ? 'زمان آزمون به پایان رسید' : 'نتیجه آزمون تو'}</h3><p>${score === result.total ? 'عالی! به همه سؤال‌ها درست پاسخ دادی.' : 'پاسخ‌ها و توضیحات را مرور کن و دوباره تمرین کن.'}</p><div class="answer-review">${result.details.map((item,index) => `<article class="answer-item ${item.selected === item.correct ? 'correct' : 'incorrect'}"><b>${fa(index+1)}. ${esc(item.question)}</b><p>پاسخ تو: ${item.selected < 0 ? 'بدون پاسخ' : esc(item.options[item.selected])}</p><p>پاسخ صحیح: ${esc(item.options[item.correct] || '')}</p><small>${esc(item.explanation)}</small></article>`).join('')}</div><button id="retry-quiz" class="primary-btn" type="button">آزمون دوباره ←</button></div>`;
  $('#retry-quiz').addEventListener('click', startQuiz);
  activeQuiz = null;
  updateDashboard(); renderQuizHistory(); renderAchievements();
}
function renderQuizHistory() {
  const host = $('#quiz-history');
  const category = $('#quiz-category')?.value || 'all';
  const records = getAttempts().filter(item => category === 'all' || item.category === category);
  host.innerHTML = records.length ? records.slice(0,6).map(item => `<div class="history-item"><span><b>${esc(item.category === 'all' ? 'همه حوزه‌ها' : item.category)}</b><small>${new Date(item.date).toLocaleString('fa-IR')}</small></span><strong>${fa(item.score)} / ${fa(item.total)}</strong></div>`).join('') : '<p class="fine-print">هنوز آزمونی ثبت نشده است.</p>';
}

function setupAssignments() {
  $('#assignment-lesson').innerHTML = lessons.map(item => `<option value="${item.id}">${esc(item.title)}</option>`).join('');
  $('#assignment-lesson').addEventListener('change', loadAssignment);
  $('#save-assignment').addEventListener('click', () => {
    const id = $('#assignment-lesson').value;
    const items = getAssignments(); items[id] = $('#assignment-answer').value;
    if (write(KEYS.assignments, items)) notify('پیش‌نویس تمرین ذخیره شد.');
  });
  $('#export-assignment').addEventListener('click', () => {
    const id = $('#assignment-lesson').value;
    const lesson = lessons.find(item => item.id === Number(id));
    downloadText(`argos-assignment-${id}.txt`, `ARGOS TEAM · تمرین آموزشی\nدرس: ${lesson?.title || ''}\n\nشرح تمرین:\n${lesson?.practice || ''}\n\nپاسخ دانشجو:\n${$('#assignment-answer').value}`);
  });
  loadAssignment();
}
function loadAssignment() {
  const id = Number($('#assignment-lesson').value);
  const lesson = lessons.find(item => item.id === id);
  $('#assignment-prompt').textContent = lesson?.practice || 'تمرین مستقلی برای این درس ثبت نشده است.';
  $('#assignment-answer').value = getAssignments()[id] || '';
}

function setupNotes() {
  $('#note-lesson').innerHTML = lessons.map(item => `<option value="${item.id}">${esc(item.title)}</option>`).join('');
  $('#note-lesson').addEventListener('change', loadNote);
  $('#save-note').addEventListener('click', () => {
    const id = $('#note-lesson').value; const notes = getNotes(); notes[id] = $('#note-content').value;
    if (write(KEYS.notes, notes)) { $('#note-status').textContent = `آخرین ذخیره: ${new Date().toLocaleTimeString('fa-IR')}`; updateDashboard(); renderAchievements(); }
  });
  $('#export-notes').addEventListener('click', () => {
    const notes = getNotes();
    const text = Object.entries(notes).filter(([,value]) => String(value).trim()).map(([id,value]) => `${lessons.find(item => item.id === Number(id))?.title || `درس ${id}`}\n${value}`).join('\n\n--------------------\n\n');
    downloadText('argos-team-my-notes.txt', `ARGOS TEAM · یادداشت‌های من\n\n${text || 'یادداشتی ثبت نشده است.'}`);
  });
  loadNote();
}
function loadNote() {
  const id = $('#note-lesson').value; $('#note-content').value = getNotes()[id] || ''; $('#note-status').textContent = 'یادداشت این درس بارگذاری شد.';
}

function renderAchievements() {
  const done = completedCount(); const attempts = getAttempts(); const notes = Object.values(getNotes()).filter(value => String(value).trim()).length;
  const questions = read(KEYS.questions, []);
  const anyCourseComplete = getCurrentCategories().some(category => getCourseProgress(category).percent === 100);
  const checks = [
    ['شروع مسیر','اولین درس را تکمیل کن.',done>=1,'✦'],
    ['یادگیرنده پیگیر','۵ درس را تکمیل کن.',done>=5,'◈'],
    ['دانش‌پژوه','۱۰ درس را تکمیل کن.',done>=10,'⌘'],
    ['تسلط بر کتابخانه','تمام ۲۵ درس را تکمیل کن.',done>=lessons.length,'◆'],
    ['آزمون‌گر','حداقل یک آزمون انجام بده.',attempts.length>=1,'◎'],
    ['نمره کامل','در یک آزمون به همه سؤال‌ها درست پاسخ بده.',attempts.some(item=>item.score===item.total),'★'],
    ['یادداشت‌بردار','اولین یادداشت را ذخیره کن.',notes>=1,'✎'],
    ['پرسشگر','اولین پرسش را ثبت کن.',questions.length>=1,'؟'],
    ['پایان یک مسیر','تمام درس‌های یک حوزه را تکمیل کن.',anyCourseComplete,'✓']
  ];
  $('#achievement-grid').innerHTML = checks.map(([title,desc,earned,icon]) => `<article class="achievement-card ${earned?'earned':''}"><span class="achievement-symbol">${icon}</span><div><h3>${esc(title)}</h3><p>${esc(desc)}</p><small>${earned?'به دست آمده':'هنوز باز نشده'}</small></div></article>`).join('');
}

function renderCertificates() {
  const host = $('#certificate-list');
  host.innerHTML = getCurrentCategories().map(category => {
    const progress = getCourseProgress(category);
    return `<article class="certificate-item"><div><b>${esc(content.courseMetadata?.[category]?.title || category)}</b><small>${fa(progress.count)} از ${fa(progress.total)} درس تکمیل شده</small></div><span class="certificate-state ${progress.percent===100?'ready':''}">${progress.percent===100?'آماده صدور':'در حال تکمیل'}</span><button type="button" class="secondary-btn" data-certificate="${esc(category)}" ${progress.percent===100?'':'disabled'}>ساخت گواهی</button></article>`;
  }).join('');
  host.querySelectorAll('[data-certificate]').forEach(button => button.addEventListener('click', () => printCertificate(button.dataset.certificate)));
}
function printCertificate(category) {
  const name = window.prompt('نامی که روی گواهی چاپ شود را وارد کن:','دانش‌پژوه ARGOS TEAM');
  if (!name || !name.trim()) return;
  const title = content.courseMetadata?.[category]?.title || category;
  const code = `ARGOS-LOCAL-${Date.now().toString(36).toUpperCase()}`;
  const printWindow = window.open('', '_blank');
  if (!printWindow) { notify('مرورگر پنجره چاپ را مسدود کرد. اجازه بازشدن پنجره را فعال کن.'); return; }
  printWindow.onload = () => printWindow.print();
  printWindow.document.write(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>گواهی ${esc(title)}</title><style>body{margin:0;background:#eef2f8;color:#14243b;font-family:Tahoma,Arial,sans-serif}.sheet{margin:35px auto;padding:60px 40px;max-width:900px;min-height:500px;background:#fff;border:12px double #263f66;text-align:center;box-sizing:border-box}.brand{font:900 20px monospace;letter-spacing:3px;color:#294a83}.kicker{margin-top:42px;color:#60718c}.name{font-size:38px;margin:28px}.course{font-size:27px;color:#315fa7}.desc{line-height:2.4}.code{margin-top:45px;font-size:12px;color:#66758a}@media print{body{background:white}.sheet{margin:0;max-width:none;min-height:100vh;page-break-inside:avoid}}</style><div class="sheet"><div class="brand">ARGOS TEAM</div><div class="kicker">گواهی تکمیل مسیر آموزشی</div><h1>گواهی پایان مسیر</h1><p>بدین‌وسیله تأیید می‌شود که</p><div class="name">${esc(name.trim())}</div><p>تمام درس‌های مسیر زیر را در این مرورگر تکمیل کرده است:</p><div class="course">${esc(title)}</div><p class="desc">این گواهی به‌صورت محلی توسط نسخه استاتیک آکادمی ساخته شده<br>و فاقد اعتبارسنجی مرکزی یا تأیید هویت مستقل است.</p><div class="code">شناسه محلی: ${code}<br>تاریخ: ${new Date().toLocaleDateString('fa-IR')}</div><p class="brand">CREATED BY ARGOS TEAM · WEBSITE UPDATES BY AV72 STUDIO</p></div></html>`);
  printWindow.document.close();
}

function renderQuestions() {
  const questions = read(KEYS.questions, []);
  $('#question-list').innerHTML = questions.length ? questions.slice().reverse().map(item => `<article class="personal-question"><b>${esc(item.topic)}</b><p>${esc(item.body)}</p><small>${new Date(item.date).toLocaleString('fa-IR')}</small></article>`).join('') : '<p class="fine-print">پرسشی ثبت نشده است.</p>';
}
function setupQuestions() {
  $('#submit-question').addEventListener('click', () => {
    const topic = $('#question-topic').value.trim(); const body = $('#question-body').value.trim();
    if (!topic || !body) { notify('موضوع و متن پرسش را کامل کن.'); return; }
    const questions = read(KEYS.questions, []); questions.push({ topic, body, date: new Date().toISOString() });
    if (write(KEYS.questions, questions)) { $('#question-topic').value=''; $('#question-body').value=''; renderQuestions(); renderAchievements(); notify('پرسش در همین مرورگر ذخیره شد.'); }
  });
  renderQuestions();
}

function renderAnnouncements() {
  const items = content.announcements || [];
  const seen = read(KEYS.seen, {});
  $('#announcement-list').innerHTML = items.length ? items.map(item => `<article class="announcement-item ${seen[item.id]?'seen':''}"><div class="announcement-meta"><span>${esc(item.type || 'اطلاعیه')}</span><time>${esc(item.date || '')}</time></div><h4>${esc(item.title)}</h4><p>${esc(item.body)}</p><button class="quiet-btn" type="button" data-seen="${esc(item.id)}">${seen[item.id]?'خوانده‌شده':'علامت‌گذاری به‌عنوان خوانده‌شده'}</button></article>`).join('') : '<p class="fine-print">اطلاعیه‌ای منتشر نشده است.</p>';
  $('#announcement-list').querySelectorAll('[data-seen]').forEach(button => button.addEventListener('click', () => { const current = read(KEYS.seen, {}); current[button.dataset.seen] = true; write(KEYS.seen, current); renderAnnouncements(); }));
}
function renderFaqs() {
  const host = $('#faq-list'); if (!host) return;
  const items = content.faqs || [];
  host.innerHTML = items.map((item,index) => `<details class="faq-item"><summary>${fa(index+1)}. ${esc(item.question)}</summary><p>${esc(item.answer)}</p></details>`).join('');
}

function renderInstructors() {
  const host = $('#instructor-grid');
  if (!host) return;
  const instructors = content.instructors || [];
  host.innerHTML = instructors.length ? instructors.map(item => `<article class="instructor-card"><span class="instructor-avatar">${esc(String(item.name).trim().slice(0,1))}</span><div><h4>${esc(item.name)}</h4><small>${esc(item.role || 'مدرس')}</small><p>${esc(item.bio)}</p><span class="instructor-expertise">${esc(item.expertise || '')}</span></div></article>`).join('') : '<p class="fine-print instructor-empty">پروفایل مدرسین هنوز از طرف تیم آموزشی در محتوای عمومی سایت ثبت نشده است.</p>';
}

function setupNotifications() {
  const button = $('#enable-notifications');
  button.addEventListener('click', async () => {
    if (!('Notification' in window)) { notify('این مرورگر اعلان را پشتیبانی نمی‌کند.'); return; }
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      const first = (content.announcements || [])[0];
      if (first) new Notification(first.title, { body: first.body, icon: './pwa-icon.svg' });
      notify('مجوز اعلان مرورگر فعال شد. اعلان سروری در این نسخه وجود ندارد.');
    } else notify('مجوز اعلان داده نشد.');
  });
}

function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove(); URL.revokeObjectURL(url);
}

function setupSearch() {
  const input = $('#course-search');
  input.addEventListener('input', () => renderSearchResults(input.value));
  input.addEventListener('keydown', event => { if (event.key === 'Escape') { input.value=''; renderSearchResults(''); } });
}

async function init() {
  await loadContent();
  updateDashboard(); renderCourses(); renderQuizHistory(); renderAchievements(); renderCertificates(); renderAnnouncements(); renderFaqs(); renderInstructors();
  setupQuizControls(); setupAssignments(); setupNotes(); setupQuestions(); setupNotifications(); setupSearch();
  $('#course-grid').addEventListener('click', event => { const button = event.target.closest('[data-course]'); if (button) renderCourseDetail(button.dataset.course); });
  $('#open-cookie-settings').addEventListener('click', () => $('#cookie-settings')?.click());
  const requestedCourse = new URLSearchParams(location.search).get('course');
  if (requestedCourse) renderCourseDetail(requestedCourse);
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } }), { threshold: .08 });
    document.querySelectorAll('.academy-section').forEach(section => observer.observe(section));
  } else document.querySelectorAll('.academy-section').forEach(section => section.classList.add('is-visible'));
}

init().catch(error => { console.error('ARGOS Academy initialization failed:', error); notify('بارگذاری بخشی از آکادمی ناموفق بود. صفحه را دوباره بارگذاری کن.'); });
