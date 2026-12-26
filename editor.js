import lessons from './lessons.js';

const $ = selector => document.querySelector(selector);
const STORAGE_KEY = 'argos-editor-draft-v1';
let content = { schemaVersion: 1, lessonOverrides: {}, courseMetadata: {}, announcements: [], faqs: [] };
let activeLesson = null;
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function notify(message) { const node=$('#toast'); node.textContent=message; node.classList.add('is-visible'); setTimeout(()=>node.classList.remove('is-visible'),2600); }
function setStatus(message) { $('#lesson-status').textContent=message; }
function parseJsonField(selector, label) { try { return JSON.parse($(selector).value); } catch(error) { throw new Error(`${label}: JSON معتبر نیست. ${error.message}`); } }
function serializeContent() { return JSON.stringify(content,null,2); }

function validateLessonFields(data) {
  if (!Array.isArray(data.objectives) || !data.objectives.every(item => typeof item === 'string')) throw new Error('اهداف باید آرایه‌ای از متن باشند.');
  if (!Array.isArray(data.sections) || !data.sections.length || !data.sections.every(item => item && typeof item.title === 'string' && typeof item.content === 'string')) throw new Error('فصل‌ها باید آرایه‌ای از اشیای دارای title و content باشند.');
  if (!Array.isArray(data.quiz) || !data.quiz.every(item => item && typeof item.question === 'string' && Array.isArray(item.options) && item.options.length >= 2 && item.options.every(option => typeof option === 'string') && Number.isInteger(item.answer) && item.answer >= 0 && item.answer < item.options.length)) throw new Error('هر سؤال باید متن، حداقل دو گزینه و شماره پاسخ صحیح معتبر داشته باشد.');
}
function validateContentDocument(data) {
  if (!data || data.schemaVersion !== 1 || !data.lessonOverrides || Array.isArray(data.lessonOverrides) || typeof data.lessonOverrides !== 'object') throw new Error('ساختار فایل محتوا معتبر نیست.');
  for (const [id, lesson] of Object.entries(data.lessonOverrides)) {
    if (!/^\d+$/.test(id) || !lesson || typeof lesson !== 'object') throw new Error(`شناسه یا اطلاعات درس ${id} معتبر نیست.`);
    validateLessonFields(lesson);
  }
  if (data.courseMetadata != null) {
    if (typeof data.courseMetadata !== 'object' || Array.isArray(data.courseMetadata)) throw new Error('توضیحات مسیرها باید JSON Object باشند.');
    for (const [category, meta] of Object.entries(data.courseMetadata)) if (!category.trim() || !meta || typeof meta !== 'object' || Array.isArray(meta) || (meta.title != null && typeof meta.title !== 'string') || (meta.description != null && typeof meta.description !== 'string')) throw new Error(`اطلاعات مسیر «${category}» معتبر نیست.`);
  }
  for (const key of ['announcements','faqs','instructors']) if (data[key] != null && !Array.isArray(data[key])) throw new Error(`${key} باید آرایه JSON باشد.`);
  for (const item of data.announcements || []) if (!item || typeof item.id !== 'string' || typeof item.title !== 'string' || typeof item.body !== 'string') throw new Error('هر اطلاعیه باید id، title و body متنی داشته باشد.');
  for (const item of data.faqs || []) if (!item || typeof item.question !== 'string' || typeof item.answer !== 'string') throw new Error('هر FAQ باید question و answer متنی داشته باشد.');
  for (const item of data.instructors || []) if (!item || typeof item.name !== 'string' || typeof item.bio !== 'string') throw new Error('هر پروفایل مدرس باید name و bio متنی داشته باشد.');
  return data;
}

function saveLocalDraft() { try { localStorage.setItem(STORAGE_KEY,serializeContent()); return true; } catch { notify('ذخیره محلی انجام نشد؛ فضای مرورگر کافی نیست.'); return false; } }
async function loadData() {
  try { const response=await fetch('./content.json',{cache:'no-cache'}); if(response.ok){ const parsed=await response.json(); if(parsed?.schemaVersion===1) content={...content,...validateContentDocument(parsed)}; } } catch { /* content defaults are safe */ }
  try { const draft=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null'); if(draft?.schemaVersion===1) content={...content,...draft}; } catch { /* ignore invalid local drafts */ }
}
function mergedLesson(id) { const base=lessons.find(item=>item.id===Number(id)); return {...base,...(content.lessonOverrides?.[id]||{}),id:base.id}; }
function initPicker() { $('#lesson-picker').innerHTML=lessons.map(item=>`<option value="${item.id}">${esc(item.title)}</option>`).join(''); $('#lesson-picker').addEventListener('change',loadLessonForm); $('#editor-lesson-count').textContent=lessons.length; $('#editor-announcement-count').textContent=content.announcements?.length||0; }
function loadLessonForm() {
  const id=Number($('#lesson-picker').value); activeLesson=mergedLesson(id);
  $('#lesson-title').value=activeLesson.title||''; $('#lesson-category').value=activeLesson.category||''; $('#lesson-level').value=activeLesson.level||'مقدماتی'; $('#lesson-duration').value=activeLesson.duration||''; $('#lesson-summary').value=activeLesson.summary||''; $('#lesson-practice').value=activeLesson.practice||'';
  $('#lesson-objectives').value=JSON.stringify(activeLesson.objectives||[],null,2); $('#lesson-sections').value=JSON.stringify(activeLesson.sections||[],null,2); $('#lesson-quiz').value=JSON.stringify(activeLesson.quiz||[],null,2); setStatus('اطلاعات درس بارگذاری شد.');
}
function saveLesson() {
  try {
    const id=Number($('#lesson-picker').value); const base=lessons.find(item=>item.id===id);
    content.lessonOverrides=content.lessonOverrides||{};
    content.lessonOverrides[id]={
      title:$('#lesson-title').value.trim(), category:$('#lesson-category').value.trim(), level:$('#lesson-level').value,
      duration:$('#lesson-duration').value.trim(), summary:$('#lesson-summary').value.trim(), practice:$('#lesson-practice').value.trim(),
      objectives:parseJsonField('#lesson-objectives','اهداف'), sections:parseJsonField('#lesson-sections','فصل‌ها'), quiz:parseJsonField('#lesson-quiz','آزمون')
    };
    if(!content.lessonOverrides[id].title || !content.lessonOverrides[id].category) throw new Error('عنوان و حوزه آموزشی الزامی هستند.');
    validateLessonFields(content.lessonOverrides[id]);
    if(!base) throw new Error('درس پایه پیدا نشد.');
    saveLocalDraft(); setStatus(`تغییرات درس ${id} در حافظه محلی ذخیره شد.`); notify('تغییرات درس ذخیره شد.');
  } catch(error) { setStatus(error.message); notify(error.message); }
}
function loadOtherFields() {
  $('#course-metadata').value=JSON.stringify(content.courseMetadata||{},null,2);
  $('#announcements-json').value=JSON.stringify(content.announcements||[],null,2);
  $('#faqs-json').value=JSON.stringify(content.faqs||[],null,2);
  $('#instructors-json').value=JSON.stringify(content.instructors||[],null,2);
}
function saveCourseMeta() {
  try { const parsed=parseJsonField('#course-metadata','مسیرهای یادگیری'); if(!parsed||Array.isArray(parsed)||typeof parsed!=='object') throw new Error('توضیحات مسیرها باید یک JSON Object باشند.'); content.courseMetadata=parsed; saveLocalDraft(); notify('توضیحات مسیرها ذخیره شد.'); }
  catch(error) { notify(error.message); }
}
function saveAnnouncements() {
  try { const announcements=parseJsonField('#announcements-json','اطلاعیه‌ها'); const faqs=parseJsonField('#faqs-json','پرسش‌های متداول'); const instructors=parseJsonField('#instructors-json','مدرسین'); if(!Array.isArray(announcements)||!Array.isArray(faqs)||!Array.isArray(instructors)) throw new Error('اطلاعیه‌ها، FAQ و مدرسین باید آرایه JSON باشند.'); validateContentDocument({schemaVersion:1,lessonOverrides:content.lessonOverrides||{},courseMetadata:content.courseMetadata||{},announcements,faqs,instructors}); content.announcements=announcements; content.faqs=faqs; content.instructors=instructors; saveLocalDraft(); $('#editor-announcement-count').textContent=announcements.length; notify('اطلاعیه‌ها و پرسش‌های متداول ذخیره شدند.'); }
  catch(error) { notify(error.message); }
}
function exportContent() {
  try { validateContentDocument(content); } catch(error) { notify(error.message); return; }
  const blob=new Blob([serializeContent()],{type:'application/json;charset=utf-8'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='content.json'; document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url); $('#export-status').textContent=`فایل content.json در ${new Date().toLocaleString('fa-IR')} ساخته شد؛ برای انتشار باید آن را در مخزن GitHub جایگزین کنی.`;
}
async function importContent(file) {
  try { const parsed=validateContentDocument(JSON.parse(await file.text())); content={...content,...parsed}; saveLocalDraft(); loadOtherFields(); loadLessonForm(); $('#editor-announcement-count').textContent=content.announcements?.length||0; notify('محتوا وارد شد. برای انتشار خروجی بگیر.'); }
  catch(error) { notify(`ورود فایل انجام نشد: ${error.message}`); }
}
function setup() {
  initPicker(); loadOtherFields(); loadLessonForm();
  $('#save-lesson').addEventListener('click',saveLesson); $('#reset-lesson').addEventListener('click',loadLessonForm); $('#save-course-meta').addEventListener('click',saveCourseMeta); $('#save-announcements').addEventListener('click',saveAnnouncements); $('#export-content').addEventListener('click',exportContent);
  $('#import-content').addEventListener('change',event=>{const file=event.target.files?.[0];if(file) importContent(file);event.target.value='';});
  $('#preview-academy').addEventListener('click',()=>{saveLocalDraft();window.open('./academy.html','_blank','noopener');});
}
loadData().then(setup).catch(error=>{console.error(error);notify('بارگذاری ویرایشگر با خطا روبه‌رو شد.');});
