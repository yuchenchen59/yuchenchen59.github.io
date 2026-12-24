/* A 版的互動：語言切換、選單、打版場景的捲動、開發單工具、詢價單。
   全部在瀏覽器裡執行，不送出、不儲存任何資料。 */
{
const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isEn = () => root.lang === 'en', bi = (zh, en) => `<span class="zh">${zh}</span><span class="en">${en}</span>`;
const N = n => Math.round(n).toLocaleString('en-US');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches || /[?&]still=1/.test(location.search);
root.classList.add('js'); if (still) root.classList.add('still');
const onLang = [];
const setLang = en => { root.lang = en ? 'en' : 'zh-Hant-TW'; onLang.forEach(f => f(en)); };
$$('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(!isEn())));
onLang.push(en => $$('option[data-zh]').forEach(o => o.textContent = o.dataset[en ? 'en' : 'zh']));

/* ---------- 選單 ---------- */
const mb = $('#menu-btn'), menu = $('#menu');
const openMenu = o => { menu.hidden = !o; mb.setAttribute('aria-expanded', o); };
mb.addEventListener('click', () => openMenu(menu.hidden));
menu.addEventListener('click', e => e.target.closest('a') && openMenu(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { openMenu(false); mb.focus(); } });
matchMedia('(min-width:1121px)').addEventListener('change', () => openMenu(false));
// 導覽目前位置
const navA = $$('.nv a'), secs = navA.map(a => $(a.getAttribute('href')));
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) navA.forEach((a, i) => a.classList.toggle('cur', secs[i] === e.target)); }), { rootMargin: '-45% 0px -50% 0px' });
  secs.forEach(s => s && io.observe(s));
  const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .05 });
  $$('.rv').forEach(e => rv.observe(e));
} else $$('.rv').forEach(e => e.classList.add('in'));

/* ---------- 打版場景 ---------- */
{
  const scene = $('#scene'), stage = $('.stage'), svg = $('#pat'), caps = $$('.cap>div'), trk = $$('.trk li'), bars = $$('.trk i');
  const mq = matchMedia('(max-width:860px)'), R = [[.06, .16], [.335, .43], [.57, .69], [.86, .95]];
  const seg = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  let sc, tick = 0;
  const span = () => scene.offsetHeight - stage.offsetHeight, top = () => parseFloat(getComputedStyle(stage).top) || 0;
  const upd = () => {
    tick = 0;
    const p = still ? 0 : seg((top() - scene.getBoundingClientRect().top) / span(), 0, 1), k = sc.set(p);
    caps.forEach((e, i) => e.classList.toggle('on', i === k));
    const kk = k < 0 ? R.findIndex(r => p < r[1]) + 1 : k;
    trk.forEach((e, i) => { e.classList.toggle('on', kk === i + 1); e.classList.toggle('dn', kk > i + 1); bars[i].style.width = seg(p, ...R[i]) * 100 + '%'; });
    stage.classList.toggle('go', p > .03);
  };
  const build = () => { sc = YScene(svg, mq.matches); sc.lang(isEn()); upd(); };
  mq.addEventListener('change', build); onLang.push(en => sc.lang(en)); build();
  if (still) {
    // 靜態版：四個步驟各畫一張完成狀態的圖，文字直接排在旁邊
    const fr = $('.frames'); fr.hidden = false;
    [.25, .5, .75, 1].forEach((p, i) => {
      const c = caps[i + 1], f = document.createElement('figure');
      f.innerHTML = `<p class="eb">0${i + 1} / 04</p><h3>${$('h2', c).innerHTML}</h3><p class="d">${$('.ld', c).innerHTML}</p><svg role="img" aria-label="${esc($('.fc', c).textContent.trim())}"></svg>`;
      fr.append(f); const s = YScene($('svg', f), true); s.set(p); s.lang(isEn()); onLang.push(en => s.lang(en));
    });
  } else {
    addEventListener('scroll', () => tick || (tick = requestAnimationFrame(upd)), { passive: true });
    addEventListener('resize', upd);
    $$('.trk button').forEach(b => b.addEventListener('click', () => scrollTo({ top: scene.getBoundingClientRect().top + scrollY - top() + span() * b.dataset.go, behavior: 'smooth' })));
  }
}

/* ---------- 款式預覽：正面與背面各一件 ---------- */
const SH = {
  tee: 'M74 34C86 46 114 46 126 34L150 44 188 84 164 106 148 92V204H52V92L36 106 12 84 50 44Z',
  long: 'M74 34C86 46 114 46 126 34L150 44 172 80 190 178 168 184 148 100V204H52V100L32 184 10 178 28 80 50 44Z',
  tank: 'M72 30C76 62 124 62 128 30L142 30C142 66 150 82 156 92L152 204H48L44 92C50 82 58 66 58 30Z',
  shorts: 'M50 50H150L170 168 108 172 100 104 92 172 30 168Z',
  pants: 'M58 26H142L156 212H114L100 86 86 212H44Z'
};
function flat(r, back) {
  const s = r.garment?.shape || 'tee', base = { polo: 'tee', jacket: 'long', hoodie: 'long' }[s] || s, hex = r.color?.hex || '#ffffff';
  const dark = YP.lum(hex) < .45, ln = dark ? '#ffffff' : '#0e1a3d', top = !/shorts|pants/.test(s);
  let d = SH[base]; if (back && top && base !== 'tank') d = d.replace('C86 46 114 46 126 34', 'C88 39 112 39 126 34'); if (back && base === 'tank') d = d.replace('C76 62 124 62 128 30', 'C78 44 122 44 128 30');
  const x = [], dash = 'stroke-dasharray="3 2.6" stroke-width="1"';
  if (base === 'tee') x.push(`<path d="M50 44C56 60 56 78 52 92M150 44C144 60 144 78 148 92"/><path d="M16.5 79.5L40.5 101.5M183.5 79.5L159.5 101.5M52 197H148" ${dash}/>`);
  if (base === 'long') x.push(`<path d="M50 44C56 62 56 82 52 100M150 44C144 62 144 82 148 100"/><path d="M12 170L34 176M188 170L166 176M52 197H148" ${dash}/>`);
  if (base === 'tank') x.push(`<path d="M48 197H152" ${dash}/>`);
  if (top && s !== 'polo' && s !== 'jacket' && s !== 'hoodie') x.push(back ? (base === 'tank' ? '' : `<path d="M71 31C87 34 113 34 129 31L126 34C112 39 88 39 74 34Z" fill="${ln}" fill-opacity=".28"/>`) : (base === 'tank' ? '' : `<path d="M71 31C83 36 117 36 129 31L126 34C114 46 86 46 74 34Z" fill="${ln}" fill-opacity=".16"/><path d="M78 37C88 51 112 51 122 37" ${dash}/>`));
  if (s === 'polo') x.push(back ? `<path d="M70 30C86 26 114 26 130 30L126 36C112 41 88 41 74 36Z" fill="${hex}"/>` : `<path d="M74 34L88 58 100 44 112 58 126 34 118 27H82Z" fill="${hex}"/><path d="M94 50V86H106V50"/><circle cx="100" cy="62" r="1.7" fill="${ln}"/><circle cx="100" cy="76" r="1.7" fill="${ln}"/>`);
  if (s === 'jacket') x.push(back ? `<path d="M72 30C86 22 114 22 128 30L126 36C112 41 88 41 74 36Z" fill="${hex}"/>` : `<path d="M74 34L82 20H118L126 34C114 44 86 44 74 34Z" fill="${hex}"/><path d="M100 42V204"/><path d="M66 148L78 170M134 148L122 170"/>`);
  if (s === 'hoodie') x.push(back ? `<path d="M70 38C60 0 140 0 130 38C116 48 84 48 70 38Z" fill="${hex}"/><path d="M100 10V44" ${dash}/>` : `<path d="M70 38C62 6 138 6 130 38C118 60 82 60 70 38Z" fill="${hex}"/><path d="M78 36C84 52 116 52 122 36" /><path d="M93 54V84M107 54V84M70 158H130L140 190H60Z"/>`);
  if (!top) x.push(`<path d="${s === 'shorts' ? 'M49 61H151' : 'M57 37H143'}"/><path d="${s === 'shorts' ? 'M100 61V104' : 'M100 37V86'}" ${dash}/>`);
  // 印花位置框：只畫在對應的那一面
  const P = back ? { 後背: [66, 58, 68, 58], 滿版: [58, 52, 84, 146] } : { 左胸: [110, 64, 24, 16], 右胸: [66, 64, 24, 16], 胸前: [72, 66, 56, 36], 滿版: [58, 52, 84, 146], 袖子: 1 };
  const mc = dark ? '#ffb39c' : '#e4572e', dp = r.deco, marks = [];
  if (dp && !dp.none && top) dp.pos.forEach((p, i) => {
    const b = P[p.zh]; if (!b) return;
    const badge = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="13" fill="#e4572e" stroke="#fff" stroke-width="1.5"/><text x="${cx}" y="${cy + 6}" text-anchor="middle" font-size="17.5" font-weight="700" fill="#fff" font-family="Archivo,sans-serif">${i + 1}</text>`;
    if (b === 1) { if (base === 'tank') return; marks.push(`<rect x="-10" y="-7" width="20" height="14" transform="translate(${base === 'long' ? '170 120) rotate(78' : '166 82) rotate(42'})" fill="${mc}" fill-opacity=".2" stroke="${mc}" stroke-width="1.6" stroke-dasharray="4 2.5"/>` + badge(base === 'long' ? 186 : 184, base === 'long' ? 108 : 62)); return; }
    marks.push(`<g fill="none" stroke="${mc}"><rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" fill="${mc}" fill-opacity=".14" stroke-width="1.6" stroke-dasharray="4 2.5"/><path d="M${b[0]} ${b[1]}L${b[0] + b[2]} ${b[1] + b[3]}M${b[0] + b[2]} ${b[1]}L${b[0]} ${b[1] + b[3]}" stroke-width=".7" opacity=".8"/></g>` + badge(b[0] + b[2], b[1]));
  });
  const name = (isEn() ? (r.color?.en || 'Unspecified colour') + ' ' + (r.garment?.en || 'top').toLowerCase() : (r.color?.zh || '未指定顏色') + (r.garment?.zh || '上衣')) + (isEn() ? (back ? ', back view' : ', front view') : (back ? '背面' : '正面'));
  return `<svg viewBox="0 0 200 222" role="img" aria-label="${esc(name)}"><path d="${d}" fill="${hex}" stroke="${dark ? '#ffffffd9' : '#0e1a3d'}" stroke-width="2" stroke-linejoin="round"/><g stroke="${ln}" fill="none" stroke-width="1.4" stroke-linejoin="round" opacity="${dark ? .7 : .85}">${x.join('')}</g>${marks.join('')}</svg>`;
}

/* ---------- 開發單工具 ---------- */
const EX = [
  [['路跑團服', '公司路跑要做 300 件吸濕排汗短袖，深藍底，胸口印 logo，背後放贊助商，S 到 3XL，兩個月後要穿。'], ['品牌 T 恤', '我是插畫家，想做黑色純棉 T 恤，圖是漸層的老虎，印在胸口，先做 40 件試賣。'], ['只講一句', '想做帽T，左胸要有我們的 logo，大概一百件，多少錢？']],
  [['Company run', 'We need 300 navy moisture-wicking tees for a company run, with our logo on the chest and sponsors on the back. Sizes S to 3XL, in-hand in 8 weeks.'], ['Brand tee', 'Black cotton tees for my illustration brand: a gradient tiger printed on the chest, 40 pcs for a first retail drop.'], ['One line', 'Hoodies with our logo on the left chest, around 100 pcs. How much?']]
];
const CAT = { sport: ['運動服', 'Sportswear'], casual: ['休閒服', 'Casualwear'], polo: ['POLO 衫', 'Polo shirts'], knit: ['針織 T 恤', 'Knit tees'], other: ['其他', 'Other'] };
const PRT = { '': ['尚未決定', 'Not decided'], screen: ['傳統網版', 'Screen printing'], dtg: ['數位直噴', 'Direct-to-garment'], sub: ['數位昇華', 'Dye sublimation'], ask: ['請業務建議', 'Please advise'], none: ['不需印花', 'No print'] };
let fillForm = () => {};
{
  const el = $('#bf');
  el.innerHTML = `<div class="bf-l"><div class="bf-in"><label class="bf-h" for="bf-in">${bi('用平常說話的方式，寫下您的需求', 'Describe what you need, in your own words')}</label><textarea id="bf-in" spellcheck="false"></textarea><div class="bf-ex"><span>${bi('範例', 'Examples')}</span></div></div>
<div class="bf-pv"><div class="bf-pvh"><span>${bi('款式預覽・示意', 'Style preview · illustrative')}</span><span class="bf-col"></span></div><div class="bf-figs"><figure><div></div><figcaption>${bi('正面', 'FRONT')}</figcaption></figure><figure><div></div><figcaption>${bi('背面', 'BACK')}</figcaption></figure></div><p class="bf-leg"></p></div><div class="bf-q" aria-live="polite"></div></div>
<div class="bf-r"><div class="bf-sheet"><div class="bf-top"><h3>${bi('開發單草稿', 'Development brief')}</h3><div class="bf-key"><span class="tg said">${bi('您提到的', 'You said')}</span><span class="tg sug">${bi('系統建議', 'Suggested')}</span><span class="tg miss">${bi('還缺', 'Missing')}</span></div><p class="bf-cnt" aria-live="polite"></p><div class="bf-meter"><i></i></div></div>
<dl class="bf-rows"></dl></div>
<div class="bf-end"><div class="bf-acts"><button type="button" class="btn" id="bf-send">${bi('帶入詢價單', 'Carry into enquiry form')}</button><button type="button" class="btn ghost" id="bf-copy">${bi('複製開發單', 'Copy brief')}</button></div>
<p class="bf-note">${bi('結果為自動初步判讀，實際以業務確認為準。文字只在您的瀏覽器內處理，不會送出。', 'This is an automatic first reading; our sales team confirms the final details. Your text is processed in your browser only and is not sent anywhere.')}</p></div></div>`;
  const ta = $('textarea', el), exBox = $('.bf-ex', el), figs = $$('.bf-figs div', el), leg = $('.bf-leg', el), col = $('.bf-col', el), rowsEl = $('.bf-rows', el), qEl = $('.bf-q', el), cnt = $('.bf-cnt', el), meter = $('.bf-meter i', el);
  let last, exI = 0;
  const rows = (r, en) => {
    const L = (z, e) => en ? e : z, W = o => en ? o.en : o.zh, u = en ? { 件: 'pcs', 套: 'sets' } : { 件: '件', 套: '套' }, d = r.deco;
    return [
      { k: L('品項', 'Garment'), v: r.garment && W(r.garment) },
      { k: L('數量', 'Quantity'), v: r.qty && `${r.qty.approx ? L('約 ', 'approx. ') : ''}${N(r.qty.n)} ${u[r.qty.unit]}` },
      { k: L('底色', 'Body colour'), v: r.color && W(r.color) },
      { k: L('布料', 'Fabric'), v: [...r.funcs.map(W), r.gsm].filter(Boolean).join(L('、', ', ')) },
      { k: L('圖案', 'Artwork'), v: d && (d.none ? L('不印花', 'No print') : [d.pos.map(W).join(L('、', ', ')), d.colors && L(`${d.colors} 色`, `${d.colors} colour${d.colors > 1 ? 's' : ''}`), d.gradient && L('有漸層或照片', 'gradient or photo'), d.embroidery && L('刺繡', 'embroidery'), d.personal && L('每件內容不同', 'individually personalised')].filter(Boolean).join(L('，', '; ')) || L('有圖案，位置與顏色未說明', 'Artwork required; position and colours not given')) },
      r.route && { k: L('建議印法', 'Print method'), v: W(r.route), sub: en ? r.route.whyEn : r.route.why, sug: 1 },
      { k: L('尺寸', 'Sizes'), v: r.sizes && W(r.sizes) },
      { k: L('希望交期', 'In-hand date'), v: r.due && L(`${r.due.date}（距今 ${r.due.days} 天）`, `${r.due.date} (${r.due.days} days from today)`) },
      { k: L('預算', 'Budget'), v: r.budget && L(`${N(r.budget.n)} 元${r.budget.per ? '（每件）' : '（總額或單價待確認）'}`, `TWD ${N(r.budget.n)}${r.budget.per ? ' per piece' : ' (total or unit price to confirm)'}`) },
      { k: L('用途', 'End use'), v: r.use && W(r.use) }
    ].filter(Boolean);
  };
  const text = (r, en) => [en ? '[Development brief]' : '【開發單】', ...rows(r, en).map(x => `${x.k}${en ? ': ' : '：'}${x.v || (en ? 'to be confirmed' : '待確認')}`), ...(r.questions.length ? ['', en ? 'To be confirmed:' : '待確認事項：', ...r.questions.map((q, i) => `${i + 1}. ${en ? q.en : q.zh}`)] : []), '', (en ? 'Original request: ' : '原始需求：') + r.raw.trim()].join('\n');
  const draw = () => {
    const en = isEn(), r = last = YP.parseBrief(ta.value), d = r.deco;
    figs[0].innerHTML = flat(r, false); figs[1].innerHTML = flat(r, true);
    col.innerHTML = `<u style="background:${r.color?.hex || '#fff'}"></u>` + (r.color ? esc(en ? r.color.en : r.color.zh) : en ? 'Colour not given, shown in white' : '底色未指定，以白色示意');
    const face = { 後背: ['背面', 'back'], 袖子: ['袖子', 'sleeve'] };
    leg.innerHTML = !d ? (en ? 'No print position given yet.' : '尚未提到印花位置。') : d.none ? (en ? 'No print.' : '不印花。') : d.pos.length ? d.pos.map((p, i) => `<span><b>${i + 1}</b>${esc(en ? p.en : p.zh)}</span>`).join('') : (en ? 'Artwork required; position not given yet.' : '需要圖案，位置尚未說明。');
    const rs = rows(r, en), q = r.questions.slice(0, 4);
    cnt.textContent = en ? `${r.done} of ${r.total} quotation details captured` : `報價需要的 ${r.total} 項資料，已有 ${r.done} 項`;
    meter.style.width = r.done / r.total * 100 + '%';
    rowsEl.innerHTML = rs.map(x => `<div class="${x.v ? '' : 'm'}"><dt>${esc(x.k)}</dt><dd>${esc(x.v || (en ? 'Not mentioned' : '沒有提到'))}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</dd><span class="tg ${x.sug ? 'sug' : x.v ? 'said' : 'miss'}">${x.sug ? (en ? 'Suggested' : '系統建議') : x.v ? (en ? 'You said' : '您提到的') : (en ? 'Missing' : '還缺')}</span></div>`).join('');
    qEl.innerHTML = q.length ? `<h4>${en ? 'Our sales team will ask next' : '業務接著會問您'}</h4><ol>${q.map(i => `<li>${esc(en ? i.en : i.zh)}</li>`).join('')}</ol>` : `<h4>${en ? 'All nine details are in. Ready for the enquiry form.' : '九項資料都有了，可以直接帶入詢價單。'}</h4>`;
  };
  const chips = () => { $$('button', exBox).forEach(b => b.remove()); EX[+isEn()].forEach((x, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.setAttribute('aria-pressed', ta.value === x[1]); b.onclick = () => { ta.value = x[1]; exI = i; chips(); draw(); }; exBox.append(b); }); };
  ta.addEventListener('input', () => { exI = -1; chips(); draw(); });
  onLang.push(en => { const from = EX[+!en].findIndex(x => x[1] === ta.value); if (from >= 0) ta.value = EX[+en][from][1]; ta.placeholder = en ? 'e.g. 300 navy moisture-wicking tees, logo on the chest…' : '例如：公司路跑要做 300 件排汗短袖，深藍底，胸口印 logo…'; chips(); draw(); });
  $('#bf-copy').onclick = async e => {
    const b = e.currentTarget, t = text(last, isEn()), old = b.innerHTML;
    try { await navigator.clipboard.writeText(t); b.innerHTML = bi('已複製', 'Copied'); }
    catch { let x = $('.copybox', el); if (!x) { x = document.createElement('textarea'); x.className = 'copybox'; x.setAttribute('aria-label', isEn() ? 'Copy manually' : '請手動複製'); b.parentElement.after(x); } x.value = t; x.focus(); x.select(); b.innerHTML = bi('請手動複製下方文字', 'Copy the text below'); }
    setTimeout(() => b.innerHTML = old, 2200);
  };
  $('#bf-send').onclick = () => fillForm({ cat: last.category || '', qty: last.qty ? last.qty.n : '', date: last.due ? last.due.iso : '', print: last.route ? ({ screen: 'screen', dtg: 'dtg', sub: 'sub' }[last.route.key] || 'ask') : last.deco?.none ? 'none' : '', msg: text(last, isEn()) }, true);
  ta.value = EX[0][0][1];
}

/* ---------- 詢價單 ---------- */
{
  const form = $('#enq-form'), done = $('#enq-done'), sum = $('#enq-sum'), pre = $('#enq-pre'), list = $('#enq-list'), files = $('#f-files'), fi = $('#f-file');
  const F = n => form.elements[n], wrap = n => F(n).closest('.f');
  const today = () => { const d = new Date(); return YP.iso(d); };
  F('date').min = today();
  const RULE = {
    company: v => !v.trim() && ['請填寫公司名稱。', 'Please enter your company name.'],
    name: v => !v.trim() && ['請填寫聯絡人姓名。', 'Please enter a contact name.'],
    email: v => !v.trim() ? ['請填寫 Email。', 'Please enter your email address.'] : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) && ['Email 格式不正確，例如 name@company.com。', 'That email address does not look right, e.g. name@company.com.'],
    phone: v => v.trim() && !/^[\d+\-()#\s]{6,20}$/.test(v.trim()) && ['電話請填 6 碼以上的數字，可含 + - ( )，或留空。', 'Use at least 6 digits (+ - ( ) allowed), or leave this blank.'],
    cat: v => !v && ['請選擇品項。', 'Please choose a product.'],
    qty: v => !v.trim() ? ['請填寫數量。', 'Please enter a quantity.'] : !(/^\d+$/.test(v.trim()) && +v >= 1) && ['數量請填 1 以上的整數。', 'Quantity must be a whole number of 1 or more.'],
    date: v => !v ? ['請選擇希望交期。', 'Please choose a target delivery date.'] : v < today() && ['希望交期不能早於今天。', 'The delivery date cannot be in the past.'],
    msg: v => v.trim().length < 10 && ['請用至少 10 個字說明需求，例如款式、布料、印花位置。', 'Please describe the job in at least 10 characters: style, fabric, print position.']
  };
  const check = n => {
    const w = wrap(n), bad = RULE[n](F(n).value); let e = $('.err', w);
    w.classList.toggle('bad', !!bad); F(n).setAttribute('aria-invalid', !!bad);
    if (bad) { if (!e) { e = document.createElement('p'); e.className = 'err'; e.id = 'e-' + n; w.append(e); F(n).setAttribute('aria-describedby', e.id); } e.innerHTML = bi(bad[0], bad[1]); } else if (e) { e.remove(); F(n).removeAttribute('aria-describedby'); }
    return !bad;
  };
  Object.keys(RULE).forEach(n => {
    F(n).addEventListener('blur', () => (F(n).value || wrap(n).classList.contains('bad')) && check(n));
    F(n).addEventListener('input', () => { wrap(n).classList.remove('pre'); if (wrap(n).classList.contains('bad')) check(n); });
  });
  const kb = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const showFiles = () => { files.innerHTML = fi.files.length ? [...fi.files].map(f => `${esc(f.name)}（${kb(f.size)}）`).join('<br>') : bi('尚未選擇檔案', 'No file selected'); };
  fi.addEventListener('change', showFiles);
  const render = () => {
    const v = n => F(n).value.trim(), row = (zh, en, val) => `<div><dt>${bi(zh, en)}</dt><dd>${val}</dd></div>`, no = bi('未填', 'Not provided');
    list.innerHTML = row('公司名稱', 'Company', esc(v('company'))) + row('聯絡人', 'Contact', esc(v('name'))) + row('Email', 'Email', esc(v('email'))) + row('電話', 'Phone', v('phone') ? esc(v('phone')) : no) +
      row('品項', 'Product', bi(...CAT[v('cat')])) + row('數量', 'Quantity', bi(N(v('qty')) + ' 件', N(v('qty')) + ' pcs')) + row('希望交期', 'Delivery date', esc(v('date').replace(/-/g, '/'))) + row('印花方式', 'Print method', bi(...PRT[v('print')])) +
      row('需求說明', 'Requirements', esc(v('msg'))) + row('附檔', 'Attachments', fi.files.length ? [...fi.files].map(f => esc(f.name)).join('<br>') + `<br><small>${bi('僅顯示檔名，檔案沒有上傳。', 'File names only; nothing was uploaded.')}</small>` : no);
  };
  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = Object.keys(RULE).filter(n => !check(n));
    sum.hidden = !bad.length; pre.hidden = true;
    if (bad.length) { sum.innerHTML = bi(`還有 ${bad.length} 個欄位需要修正，請看紅色提示。`, `${bad.length} field${bad.length > 1 ? 's need' : ' needs'} attention. See the notes in red.`); F(bad[0]).focus(); return; }
    render(); form.hidden = true; done.hidden = false; done.focus({ preventScroll: true });
    $('#enquiry').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  });
  $('#enq-edit').onclick = () => { done.hidden = true; form.hidden = false; F('company').focus(); };
  $('#enq-new').onclick = () => { form.reset(); showFiles(); $$('.f', form).forEach(w => { w.classList.remove('bad', 'pre'); $('.err', w)?.remove(); }); sum.hidden = pre.hidden = true; done.hidden = true; form.hidden = false; F('company').focus(); };
  fillForm = (d, fromTool) => {
    done.hidden = true; form.hidden = false; sum.hidden = true;
    const got = [];
    const LAB = { cat: ['品項', 'product'], qty: ['數量', 'quantity'], date: ['希望交期', 'delivery date'], print: ['印花方式', 'print method'], msg: ['需求說明', 'requirements'] };
    for (const n in d) { if (d[n] === '' || d[n] == null) continue; F(n).value = d[n]; wrap(n).classList.add('pre'); if (wrap(n).classList.contains('bad')) check(n); got.push(n); }
    if (fromTool) { pre.hidden = false; pre.innerHTML = bi(`已從開發單帶入：${got.map(n => LAB[n][0]).join('、')}。請補上公司與聯絡方式${got.length < 5 ? '，以及其餘欄位' : ''}。`, `Carried over from your brief: ${got.map(n => LAB[n][1]).join(', ')}. Please add your company and contact details${got.length < 5 ? ' and the remaining fields' : ''}.`); }
    $('#enquiry').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
    setTimeout(() => F('company').focus({ preventScroll: true }), still ? 0 : 600);
  };
  // 產品格的「詢問」連結：先選好品項
  $$('[data-cat]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); fillForm({ cat: a.dataset.cat }); }));
}
setLang(false);
}
