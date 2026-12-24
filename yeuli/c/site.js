/* C 版頁面行為：語言切換、頁首選單、第一屏網版台、詢價單。沒有任何資料送出或儲存。 */
{
const D = document, H = D.documentElement, $ = s => D.querySelector(s), $$ = s => [...D.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const isEn = () => H.lang === 'en', T = (zh, en) => isEn() ? en : zh;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- 語言 ---------- */
const TITLE = [D.title, 'Yeuli International Design | Screen, DTG and sublimation print from a brand-audited garment maker in Taiwan'];
const ATTR = [['enLabel', 'zhLabel', 'aria-label'], ['enAlt', 'zhAlt', 'alt'], ['enPh', 'zhPh', 'placeholder']];
function setLang(en) {
  H.lang = en ? 'en' : 'zh-Hant-TW'; D.title = TITLE[+en];
  $$('[data-en]').forEach(e => { if (e.dataset.zh == null) e.dataset.zh = e.textContent; e.textContent = en ? e.dataset.en : e.dataset.zh; });
  ATTR.forEach(([ek, zk, at]) => $$(`[data-${ek.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}]`).forEach(e => { if (e.dataset[zk] == null) e.dataset[zk] = e.getAttribute(at) || ''; e.setAttribute(at, en ? e.dataset[ek] : e.dataset[zk]); }));
  D.dispatchEvent(new CustomEvent('yl:lang'));
}
$('#lang').onclick = () => setLang(!isEn());

/* ---------- 頁首：手機選單、目前所在段落 ---------- */
const hd = $('#hd'), menu = $('#menu');
const setMenu = open => { hd.classList.toggle('open', open); H.classList.toggle('lock', open); menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? T('關閉選單', 'Close menu') : T('開啟選單', 'Open menu')); };
menu.onclick = () => setMenu(!hd.classList.contains('open'));
$$('#nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
D.addEventListener('keydown', e => { if (e.key === 'Escape' && hd.classList.contains('open')) { setMenu(false); menu.focus(); } });
matchMedia('(min-width:1021px)').addEventListener('change', () => setMenu(false));
addEventListener('scroll', () => hd.classList.toggle('scrolled', scrollY > 8), { passive: true });
if ('IntersectionObserver' in window) {
  const links = $$('#nav a[href^="#"]:not(.m-only)'), by = {}; links.forEach(a => by[a.getAttribute('href').slice(1)] = a);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(a => a === by[e.target.id] ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => io.observe(s));
}

/* 三種印法：手機是頁籤，一次看一種。頁籤會貼在頁首下方，卡片底部另有「下一種」 */
{
  const cmp = $('.cmp'), tabs = $$('.cmp-tabs button'), wrap = $('.cmp-wrap');
  const show = (m, jump) => {
    cmp.dataset.show = m; tabs.forEach(q => q.setAttribute('aria-pressed', q.dataset.m === String(m))); $('#cmp-n').textContent = `${+m + 1} / ${tabs.length}`;
    if (jump) { const top = wrap.getBoundingClientRect().top, line = hd.getBoundingClientRect().bottom + 10; if (top < line - 4 || jump === 'next') scrollTo({ top: scrollY + top - line, behavior: still ? 'auto' : 'smooth' }); }
  };
  tabs.forEach(b => b.onclick = () => show(b.dataset.m, true));
  $$('.cmp-next').forEach(b => b.onclick = () => { show(b.dataset.m, 'next'); tabs[b.dataset.m].focus({ preventScroll: true }); });
}

/* ---------- 第一屏：網版台。進站先看到印好的成品，停約三秒後自動示範三版（約 2.4 秒），再邀請自己拖一次 ---------- */
{
  const HERO = window.YHERO, art = $('#hero-art'), stage = $('#stage'), sq = $('#sq'), NL = HERO.layers.length;
  art.innerHTML = `<defs>${HERO.defs}${HERO.layers.map((l, i) => `<clipPath id="hc${i}"><rect x="0" y="0" width="800" height="520"/></clipPath>`).join('')}</defs>${HERO.garment}${HERO.layers.map((l, i) => `<g color="${l.ink}" clip-path="url(#hc${i})">${l.svg}</g>`).join('')}<use href="#hb" fill="url(#hk)" opacity=".5"/>`;
  const rects = HERO.layers.map((l, i) => art.querySelector(`#hc${i} rect`));
  let layer = NL, x = 0, mode = 'done', raf = 0, grab = null, demo = 0;
  const render = () => {
    const W = stage.clientWidth, sw = sq.hidden ? 0 : sq.offsetWidth, c = W ? (x * (W - sw) + sw / 2) / W * 800 : x * 800;
    rects.forEach((r, i) => r.setAttribute('width', i < layer ? 800 : i === layer && x > 0 ? (x >= 1 ? 800 : c) : 0));
    sq.style.transform = `translateX(${x * (W - sw)}px)`; sq.classList.toggle('moved', x > .03); sq.setAttribute('aria-valuenow', Math.round(x * 100));
  };
  const ui = () => {
    const done = mode === 'done', n = Math.min(layer + 1, NL), L = HERO.layers[Math.min(layer, NL - 1)];
    $('#inks').innerHTML = HERO.layers.map((l, i) => `<li class="${i < layer ? 'ok' : i === layer ? 'on' : ''}"><i style="background:${l.ink}"></i><span>0${i + 1} ${T(l.name.zh, l.name.en)}</span></li>`).join('');
    $('#press-no').textContent = `SCREEN 0${n} / 0${NL}`;
    $('#press-msg').textContent = done ? T('三版套準完成', '3 screens in register') : mode === 'auto' ? T(`第 ${n} 版・${L.name.zh}`, `Screen\u00a0${n}: ${L.name.en}`) : T(`第 ${n} 版・按住刮刀往右拖`, `Screen\u00a0${n}: drag\u00a0right`);
    $('#press-try').textContent = mode === 'manual' ? T('自動示範', 'Replay demo') : T('自己刮一次', 'Pull it yourself');
    sq.style.setProperty('--inkc', L.ink); sq.hidden = done; stage.classList.toggle('done', done); stage.classList.toggle('manual', mode === 'manual');
  };
  const finish = () => { cancelAnimationFrame(raf); mode = 'done'; layer = NL; x = 0; grab = null; ui(); render(); };
  const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  function auto(lead) {
    cancelAnimationFrame(raf); mode = 'auto'; layer = 0; x = 0; ui(); render();
    if (still) return finish();
    const DUR = 640, GAP = 130; let t0 = null; clearTimeout(demo);
    const tick = t => { if (t0 === null) t0 = t + lead; const e = (t - t0) / DUR; x = ease(e); render(); if (e >= 1) { layer++; x = 0; if (layer >= NL) return finish(); ui(); t0 = t + GAP; } raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  const manual = () => { clearTimeout(demo); cancelAnimationFrame(raf); mode = 'manual'; layer = 0; x = 0; ui(); render(); };
  const adv = v => { x = Math.max(x, Math.min(1, v)); if (x >= .985) { layer++; x = 0; if (layer >= NL) { finish(); $('#press-try').focus({ preventScroll: true }); } else { ui(); render(); } return true; } render(); return false; };
  sq.addEventListener('pointerdown', e => { if (mode === 'auto') { cancelAnimationFrame(raf); mode = 'manual'; ui(); } try { sq.setPointerCapture(e.pointerId); } catch {} grab = { x0: e.clientX, v: x }; sq.classList.add('grab'); });
  sq.addEventListener('pointermove', e => { if (!grab) return; const span = Math.max(1, stage.clientWidth - sq.offsetWidth); if (adv(grab.v + (e.clientX - grab.x0) / span)) { grab = null; sq.classList.remove('grab'); } });
  const up = () => { grab = null; sq.classList.remove('grab'); }; sq.addEventListener('pointerup', up); sq.addEventListener('pointercancel', up);
  sq.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); if (mode === 'auto') { cancelAnimationFrame(raf); mode = 'manual'; ui(); } adv(x + .125); } });
  $('#press-try').onclick = () => { if (mode === 'manual') auto(0); else { manual(); sq.focus({ preventScroll: true }); } };
  addEventListener('resize', render); D.addEventListener('yl:lang', ui);
  finish();
  // 自動示範：等訪客看過標題再開始；已經往下捲、分頁在背景或已經動手操作就不播。減少動態效果時維持成品畫面
  // 自動示範等頁面與字型都載完、再停 3.4 秒才開始：訪客先看到成品，再看它一版一版印出來
  if (!still) Promise.all([new Promise(r => D.readyState === 'complete' ? r() : addEventListener('load', r, { once: true })), D.fonts ? D.fonts.ready : 0])
    .then(() => { if (mode === 'done') demo = setTimeout(() => { if (mode === 'done' && scrollY < 200 && !D.hidden) auto(260); }, 3400); });
}

/* ---------- 詢價單 ---------- */
{
  const form = $('#enq'), done = $('#enq-done'), sum = $('#enq-sum'), carried = $('#enq-carried');
  const F = k => $('#f-' + k), KEYS = ['company', 'contact', 'email', 'phone', 'item', 'qty', 'due', 'method', 'notes'];
  const LABEL = { company: ['公司名稱', 'Company'], contact: ['聯絡人', 'Contact name'], email: ['Email', 'Email'], phone: ['電話', 'Phone'], item: ['品項', 'Product'], qty: ['數量', 'Quantity'], due: ['希望交期', 'Target delivery date'], method: ['印花方式', 'Print method'], notes: ['需求說明', 'Details'], files: ['附檔', 'Attachments'] };
  const MSG = {
    company: { required: ['請填公司名稱。', 'Enter your company name.'] }, contact: { required: ['請填聯絡人姓名。', 'Enter a contact name.'] },
    email: { required: ['請填 Email，方便業務回覆。', 'Enter an email address so we can reply.'], format: ['Email 格式不正確，例如 name@company.com。', 'That email does not look right. Example: name@company.com.'] },
    phone: { format: ['電話請填至少 7 碼數字，可以含 + - ( ) # 與空格。', 'Use at least 7 digits. You may include + - ( ) # and spaces.'] },
    item: { required: ['請選一個品項。', 'Choose a product.'] },
    qty: { required: ['請填數量。', 'Enter a quantity.'], format: ['數量請填 1 以上的整數，例如 1200。', 'Enter a whole number of 1 or more, e.g. 1200.'] },
    due: { past: ['希望交期不能早於今天。', 'The date cannot be earlier than today.'], format: ['日期格式不正確。', 'That date is not valid.'] },
    method: { format: ['請重新選擇印花方式。', 'Choose a print method again.'] }, notes: { long: ['需求說明請控制在 2000 字以內。', 'Keep the details under 2,000 characters.'] }
  };
  let shown = false, errors = {}, files = [], carriedFile = '', block = '', last = null;
  const read = () => Object.fromEntries(KEYS.map(k => [k, F(k).value]));
  const optText = (k, v) => { const o = [...F(k).options].find(o => o.value === v); return o ? o.textContent : ''; };
  function paintErrors() {
    KEYS.forEach(k => { const el = F(k), p = $('#e-' + k), code = errors[k]; if (!p) return; el.setAttribute('aria-invalid', !!code); el.closest('.f').classList.toggle('bad', !!code); p.hidden = !code; p.textContent = code ? T(...MSG[k][code]) : ''; });
    const bad = KEYS.filter(k => errors[k]);
    sum.hidden = !bad.length;
    if (bad.length) sum.innerHTML = `<b>${T(`有 ${bad.length} 個欄位需要修正`, `${bad.length} field${bad.length === 1 ? ' needs' : 's need'} attention`)}</b><ul>${bad.map(k => `<li><a href="#f-${k}">${T(...LABEL[k])}${T('：', ': ')}${T(...MSG[k][errors[k]])}</a></li>`).join('')}</ul>`;
  }
  const check = () => { const v = YP.validateEnquiry(read()); errors = v.errors; return v; };
  KEYS.forEach(k => { const h = () => { if (!shown) return; check(); paintErrors(); }; F(k).addEventListener('input', h); F(k).addEventListener('change', h); });
  sum.addEventListener('click', e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); $(a.getAttribute('href')).focus(); } });
  const fileList = () => { const all = [...(carriedFile ? [[carriedFile, T('檔名由印花檢查帶入', 'name carried from the print check')]] : []), ...files.map(f => [f.name, f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB'])]; $('#f-files').innerHTML = all.length ? all.map(([n, s]) => `<li><b>${esc(n)}</b><small>${esc(s)}</small></li>`).join('') : `<li class="none">${T('尚未選擇檔案', 'No file chosen')}</li>`; return all; };
  F('file').addEventListener('change', e => { files = [...e.target.files]; fileList(); });
  function summary() {
    const d = last, fl = fileList().map(f => f[0]), rows = [['company', d.company], ['contact', d.contact], ['email', d.email], ['phone', d.phone], ['item', optText('item', d.item)], ['qty', Number(d.qty).toLocaleString('en-US') + T(' 件', ' pcs')], ['due', d.due ? d.due.replace(/-/g, '/') : ''], ['method', d.method ? optText('method', d.method) : ''], ['notes', d.notes], ['files', fl.join('、')]];
    $('#enq-list').innerHTML = rows.map(([k, v]) => `<div><dt>${T(...LABEL[k])}</dt><dd${v ? '' : ' class="none"'}>${v ? esc(v).replace(/\n/g, '<br>') : T('未填', 'Not given')}</dd></div>`).join('');
  }
  form.addEventListener('submit', e => {
    e.preventDefault(); shown = true; const v = check(); paintErrors();
    if (!v.ok) { sum.focus(); sum.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); return; }
    last = v.data; summary(); form.hidden = true; done.hidden = false; done.focus({ preventScroll: true }); $('#enquiry').scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
  });
  $('#enq-edit').onclick = () => { done.hidden = true; form.hidden = false; F('company').focus(); };
  $('#enq-new').onclick = () => { form.reset(); files = []; carriedFile = ''; block = ''; shown = false; errors = {}; carried.hidden = true; paintErrors(); fileList(); done.hidden = true; form.hidden = false; F('company').focus(); };
  const go = focusKey => { done.hidden = true; form.hidden = false; $('#enquiry').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); const el = F(focusKey); setTimeout(() => el.focus({ preventScroll: true }), still ? 0 : 500); };
  // 印花檢查的結果帶進來：印花方式、數量、需求說明，以及上傳的檔名
  D.addEventListener('yl:enquiry', e => {
    const d = e.detail, n = F('notes');
    F('method').value = d.method; F('qty').value = d.qty;
    n.value = (block && n.value.includes(block) ? n.value.replace(block, d.note) : (n.value.trim() ? n.value.trim() + '\n\n' : '') + d.note); block = d.note;
    carriedFile = d.file || ''; fileList();
    carried.hidden = false; carried.dataset.on = '1'; carriedText();
    if (shown) { check(); paintErrors(); }
    go(F('company').value.trim() ? 'item' : 'company');
  });
  const carriedText = () => { if (carried.dataset.on) carried.textContent = T('已帶入印花檢查結果：印花方式、數量與需求說明已填好，請補上公司與聯絡資料。', 'Print check result added: method, quantity and details are filled in. Please add your company and contact details.'); };
  $$('[data-item]').forEach(b => b.onclick = () => { F('item').value = b.dataset.item; if (shown) { check(); paintErrors(); } go(F('company').value.trim() ? 'qty' : 'company'); });
  D.addEventListener('yl:lang', () => { paintErrors(); fileList(); carriedText(); if (last && !done.hidden) summary(); });
  fileList();
}

if (/[?&]lang=en\b/.test(location.search)) setLang(true);
}
