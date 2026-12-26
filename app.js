import lessons, { getCategories, totalLessons } from './lessons.js';

const grid = document.querySelector('#lesson-grid');
const filters = document.querySelector('#filters');
const search = document.querySelector('#search');
const dialog = document.querySelector('#lesson-dialog');
const detail = document.querySelector('#lesson-detail');
document.querySelector('#lesson-count').textContent = totalLessons.toLocaleString('fa-IR');

let activeCategory = 'همه';
function renderFilters() {
  const names = ['همه', ...getCategories()];
  filters.innerHTML = names.map(name => `<button class="filter ${name===activeCategory?'active':''}" data-category="${escapeHTML(name)}">${escapeHTML(name)}</button>`).join('');
  filters.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    activeCategory = button.dataset.category; renderFilters(); renderLessons();
  }));
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function renderLessons() {
  const term = search.value.trim().toLocaleLowerCase('fa');
  const visible = lessons.filter(item =>
    (activeCategory === 'همه' || item.category === activeCategory) &&
    [item.title,item.summary,item.category,item.level].join(' ').toLocaleLowerCase('fa').includes(term)
  );
  grid.innerHTML = visible.length ? visible.map(item => `
    <article class="lesson-card">
      <div class="card-top"><span class="number">${String(item.id).padStart(2,'0')}</span><span class="level">${escapeHTML(item.level)}</span></div>
      <div class="category">${escapeHTML(item.category)}</div>
      <h3>${escapeHTML(item.title)}</h3>
      <p>${escapeHTML(item.summary)}</p>
      <div class="card-bottom"><span>${escapeHTML(item.duration)}</span><button data-id="${item.id}">مطالعه جزوه ←</button></div>
    </article>`).join('') : '<p class="empty">آموزشی با این مشخصات پیدا نشد.</p>';
  grid.querySelectorAll('button[data-id]').forEach(button => button.addEventListener('click', () => openLesson(Number(button.dataset.id))));
}
function openLesson(id) {
  const lesson = lessons.find(item => item.id === id);
  if (!lesson) return;
  detail.innerHTML = `
    <div class="eyebrow">ARGOS ACADEMY • LESSON ${String(lesson.id).padStart(2,'0')}</div>
    <h2>${escapeHTML(lesson.title)}</h2><p class="detail-summary">${escapeHTML(lesson.summary)}</p>
    <div class="detail-meta"><span>${escapeHTML(lesson.category)}</span><span>${escapeHTML(lesson.level)}</span><span>${escapeHTML(lesson.duration)}</span></div>
    <h3>اهداف یادگیری</h3><ul>${lesson.objectives.map(x=>`<li>${escapeHTML(x)}</li>`).join('')}</ul>
    <h3>متن جزوه</h3>${lesson.sections.map((section,i)=>`<section class="chapter"><h4>${i+1}. ${escapeHTML(section.title)}</h4><p>${escapeHTML(section.content)}</p></section>`).join('')}
    <section class="practice"><h3>تمرین عملی</h3><p>${escapeHTML(lesson.practice)}</p></section>
    <section class="quiz"><h3>آزمون پایان درس</h3><p>${escapeHTML(lesson.quiz[0].question)}</p>
      <div class="quiz-options">${lesson.quiz[0].options.map((option,i)=>`<button data-answer="${i}">${escapeHTML(option)}</button>`).join('')}</div>
      <p id="quiz-result" class="quiz-result" aria-live="polite"></p>
    </section>`;
  detail.querySelectorAll('[data-answer]').forEach(button => button.addEventListener('click', () => {
    const correct = Number(button.dataset.answer) === lesson.quiz[0].answer;
    const result = detail.querySelector('#quiz-result');
    result.textContent = correct ? 'آفرین! پاسخ درست است. ' + lesson.quiz[0].explanation : 'این پاسخ درست نیست؛ دوباره متن جزوه را مرور کن.';
    result.className = 'quiz-result ' + (correct ? 'correct' : 'incorrect');
  }));
  dialog.showModal();
}
search.addEventListener('input', renderLessons);
document.querySelector('#close-dialog').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
renderFilters(); renderLessons();
