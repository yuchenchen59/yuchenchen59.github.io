/* B 版頁面行為：語言切換、頁首與手機選單、進場、詢價表單。
   表單是概念示範：不送出、不儲存（沒有 fetch、沒有 localStorage）。 */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const isEn = () => root.lang === 'en', L = (zh, en) => isEn() ? en : zh;

/* 語言 */
function setLang(en) {
  root.lang = en ? 'en' : 'zh-Hant-TW';
  $$('[data-lang]').forEach(b => b.setAttribute('aria-label', en ? '切換為中文' : 'Switch to English'));
  $$('option[data-zh]').forEach(o => o.textContent = o.dataset[en ? 'en' : 'zh']);
  $$('[data-ph-zh]').forEach(i => i.placeholder = i.dataset[en ? 'phEn' : 'phZh']);
  $('#burger').setAttribute('aria-label', menu.hidden ? L('開啟選單', 'Open menu') : L('關閉選單', 'Close menu'));
  document.title = en ? 'Yeuli International Design | Garment manufacturing in Taiwan (concept B)' : '宇儷國際設計｜台灣成衣製造，品牌驗廠與國防部交貨實績（概念提案 B）';
  document.dispatchEvent(new CustomEvent('yl:lang'));
  if (form) { fields.forEach(f => f.el.getAttribute('aria-invalid') === 'true' && check(f)); if (!$('#done').hidden) summary(); if (!$('#errsum').hidden) errSummary(); note(); }
}

/* 頁首、選單 */
const hd = $('#hd'), menu = $('#menu'), burger = $('#burger');
const onScroll = () => hd.classList.toggle('top', scrollY < 12);
addEventListener('scroll', onScroll, { passive: true }); onScroll();
function toggleMenu(open) {
  menu.hidden = !open; burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? L('關閉選單', 'Close menu') : L('開啟選單', 'Open menu'));
  document.body.style.overflow = open ? 'hidden' : '';
}
burger.onclick = () => toggleMenu(menu.hidden);
menu.addEventListener('click', e => { if (e.target.closest('a')) toggleMenu(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { toggleMenu(false); burger.focus(); } });
matchMedia('(min-width:1001px)').addEventListener('change', e => e.matches && toggleMenu(false));

/* 目前所在區塊 */
const links = $$('.nav a'), secs = links.map(a => $(a.getAttribute('href')));
if ('IntersectionObserver' in window) {
  const spy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach((a, i) => a.classList.toggle('on', secs[i] === e.target)); }), { rootMargin: '-45% 0px -50% 0px' });
  [...secs, $('#enquiry'), $('.hero')].forEach(s => s && spy.observe(s));
  if (!still) {
    root.classList.add('anim');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
    $$('.rv').forEach((el, i) => { el.style.transitionDelay = (el.parentElement.querySelectorAll(':scope>.rv').length > 1 ? [...el.parentElement.children].indexOf(el) * 60 : 0) + 'ms'; io.observe(el); });
  }
}

/* 詢價表單 */
const form = $('#form');
/* 數量欄：和規格對照用同一套數字解析（3000、3,000、1萬2千、12k、300-500、3-5k）。讀不準就算格式錯誤，不猜 */
const readQty = v => window.YP && window.YP.parseQty ? window.YP.parseQty(v) : (/^\d[\d,]*(?:\s*[-–~～]\s*\d[\d,]*)?$/.test(v) ? (([n, max]) => (n > 0 && (max == null || max > n) ? { n, max: max || null } : null))(v.replace(/,/g, '').split(/\s*[-–~～]\s*/).map(Number)) : null);
const fields = [
  { id: 'company', zh: '公司名稱', en: 'Company', req: 1 },
  { id: 'name', zh: '聯絡人', en: 'Contact person', req: 1 },
  { id: 'email', zh: 'Email', en: 'Email', req: 1, test: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), bad: ['Email 格式不正確，例：name@company.com', 'Enter a valid email, e.g. name@company.com'] },
  { id: 'tel', zh: '電話', en: 'Phone', test: v => /^[+\d][\d\s\-()#]{5,}$/.test(v), bad: ['電話只能包含數字、空格與 + - ( ) #', 'Use digits, spaces and + - ( ) # only'] },
  { id: 'item', zh: '品項', en: 'Garment type', req: 1, pick: 1 },
  { id: 'qty', zh: '數量', en: 'Quantity', req: 1, test: v => !!readQty(v), bad: ['請填大於 0 的整數，例：3000、1萬2千；還沒確定可以填範圍，例：300-500', 'Enter a whole number above 0, e.g. 3000 or 12k, or a range such as 300-500'] },
  { id: 'due', zh: '希望交期', en: 'Target delivery', req: 1 },
  { id: 'print', zh: '印花方式', en: 'Print method' },
  { id: 'msg', zh: '需求說明', en: 'Requirements', req: 1, test: v => v.length >= 10, bad: ['請至少寫 10 個字，說明布料、顏色或印花位置', 'Please write at least 10 characters about fabric, colours or print placement'] }
].map(f => ({ ...f, el: $('#f-' + f.id), err: $('#e-' + f.id) }));
const fileIn = $('#f-file'), fname = $('#f-fname');
let carried = false, blanks = [];

function check(f) {
  const v = f.el.value.trim();
  let msg = '';
  if (f.req && !v) msg = f.pick ? L(`請選擇${f.zh}`, `Select a ${f.en.toLowerCase()}`) : L(`請填寫${/^[A-Za-z]/.test(f.zh) ? ' ' : ''}${f.zh}`, `Enter ${f.en === 'Email' ? 'your email' : f.en === 'Company' ? 'your company name' : f.en === 'Contact person' ? 'a contact person' : f.en === 'Requirements' ? 'your requirements' : f.en === 'Quantity' ? 'a quantity' : 'a target delivery date or lead time'}`);
  else if (v && f.test && !f.test(v)) msg = L(f.bad[0], f.bad[1]);
  if (f.err) f.err.textContent = msg;
  msg ? f.el.setAttribute('aria-invalid', 'true') : f.el.removeAttribute('aria-invalid');
  return msg;
}
function errSummary() {
  const bad = fields.filter(f => f.el.getAttribute('aria-invalid') === 'true'), box = $('#errsum');
  box.hidden = !bad.length;
  box.innerHTML = bad.length ? `<b>${L(`還有 ${bad.length} 個欄位需要修正`, `${bad.length} field${bad.length > 1 ? 's need' : ' needs'} attention`)}</b>${bad.map(f => `<a href="#f-${f.id}">${L(f.zh, f.en)}</a>`).join(L('、', ', '))}` : '';
  return bad;
}
function note() {
  const n = $('#carried'); n.hidden = !carried;
  const miss = blanks.map(id => fields.find(f => f.id === id)).map(f => L(f.zh, f.en.toLowerCase()));
  n.textContent = L('已帶入規格對照的結果（標示底色的欄位）。', 'Your spec check result has been carried in (highlighted fields). ')
    + (miss.length ? L(`${miss.join('、')}沒有讀到明確的值，已留空，請自行填寫。`, `We could not read a clear value for ${miss.join(', ')}, so ${miss.length > 1 ? 'those fields are' : 'that field is'} left blank for you to fill in. `) : '')
    + L('請補上公司與聯絡資料，內容都可以再修改。', 'Add your company and contact details; everything remains editable.');
}
function summary() {
  const val = f => f.el.tagName === 'SELECT' ? (f.el.value || f.id === 'print' ? f.el.selectedOptions[0].textContent : '') : f.el.value.trim();
  const rows = fields.map(f => [L(f.zh, f.en), f.id === 'qty' ? (q => q ? q.n.toLocaleString('en-US') + (q.max ? '–' + q.max.toLocaleString('en-US') : '') + L(' 件', ' pcs') : f.el.value.trim())(readQty(f.el.value.trim())) : val(f)]);
  rows.push([L('附檔', 'Attachment'), fileIn.files[0] ? fileIn.files[0].name : '']);
  const dl = $('#sum'); dl.textContent = '';
  rows.forEach(([k, v]) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; dd.textContent = v || L('未填', 'Not provided'); if (!v) dd.style.cssText = 'font-weight:400;color:#56554f'; d.append(dt, dd); dl.append(d); });
}
function fileName() {
  const f = fileIn.files[0];
  fname.classList.toggle('has', !!f);
  if (f) fname.textContent = `${f.name}（${f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB'}）`;
  else fname.innerHTML = '<span class="zh">尚未選擇檔案</span><span class="en">No file chosen</span>';
}
fields.forEach(f => {
  f.el.addEventListener('blur', () => {
    if (f.id === 'qty') { const v = f.el.value.trim(), q = v && !/^\d[\d,]*(?:\s*[-–~～]\s*\d[\d,]*)?$/.test(v) && readQty(v); if (q) f.el.value = q.max ? `${q.n}-${q.max}` : String(q.n); } // 「1萬2千」離開欄位時改寫成 12000，讓客人看到我們怎麼讀
    if (f.el.value.trim() || f.el.getAttribute('aria-invalid')) { check(f); if (!$('#errsum').hidden) errSummary(); }
  });
  f.el.addEventListener('input', () => { f.el.closest('.f').classList.remove('filled'); if (f.el.getAttribute('aria-invalid')) { check(f); if (!$('#errsum').hidden) errSummary(); } });
});
fileIn.addEventListener('change', fileName);
form.addEventListener('submit', e => {
  e.preventDefault();
  fields.forEach(check);
  const bad = errSummary();
  if (bad.length) { bad[0].el.focus({ preventScroll: true }); bad[0].el.closest('.f').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); return; }
  summary(); form.hidden = true; const d = $('#done'); d.hidden = false;
  $('#enquiry').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); d.focus({ preventScroll: true });
});
$('#errsum').addEventListener('click', e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); $(a.getAttribute('href')).focus(); } });
$('#edit').onclick = () => { $('#done').hidden = true; form.hidden = false; $('#f-company').focus(); };
$('#reset').onclick = () => { form.reset(); carried = false; blanks = []; note(); fileName(); fields.forEach(f => { f.el.removeAttribute('aria-invalid'); if (f.err) f.err.textContent = ''; f.el.closest('.f').classList.remove('filled'); }); errSummary(); $('#done').hidden = true; form.hidden = false; $('#f-company').focus(); };

const go = () => { $('#done').hidden = true; form.hidden = false; $('#enquiry').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); };
/* 工具與產品卡用：把值填進表單 */
window.YForm = {
  /* fromTool：從規格對照帶入。只填讀得準的欄位；上一次帶入、這一次讀不到的欄位要清掉，不能留舊值 */
  fill(d, fromTool) {
    const map = { item: 'item', qty: 'qty', due: 'due', print: 'print', message: 'msg' };
    Object.entries(map).forEach(([k, id]) => {
      const f = fields.find(x => x.id === id), box = f.el.closest('.f'), v = d[k] == null ? '' : String(d[k]);
      if (!v) { if (fromTool && box.classList.contains('filled')) { f.el.value = ''; box.classList.remove('filled'); } return; }
      f.el.value = v; box.classList.add('filled'); if (f.el.getAttribute('aria-invalid')) check(f);
    });
    if (fromTool) { carried = true; blanks = ['item', 'qty', 'due'].concat(d.unsure || []).filter(id => !fields.find(x => x.id === id).el.value.trim()); }
    note(); errSummary(); go();
    setTimeout(() => $('#f-company').focus({ preventScroll: true }), still ? 0 : 600);
  }
};
$$('[data-item]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); window.YForm.fill({ item: a.dataset.item }); }));

$$('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(!isEn())));
if (/[?&]lang=en\b/.test(location.search)) setLang(true);
else $$('[data-ph-zh]').forEach(i => i.placeholder = i.dataset.phZh); // 中文是預設語言，進頁面就要有範例提示
}
