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
  const mq = matchMedia('(max-width:1120px)'), R = [[.06, .16], [.335, .43], [.57, .69], [.86, .95]];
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
const CAMO = id => `<pattern id="${id}" width="46" height="40" patternUnits="userSpaceOnUse"><rect width="46" height="40" fill="#6b7350"/><path d="M0 8C8 2 14 12 22 8S34 0 46 8V18C38 24 30 14 22 20S8 26 0 18Z" fill="#414c34"/><path d="M6 28C12 22 20 30 26 26S38 30 40 36C32 42 24 34 16 38S4 36 6 28Z" fill="#8d8c66"/><path d="M28 2C32 0 38 4 36 8S28 8 28 2ZM-2 34C2 30 8 34 6 38S-2 40-2 34ZM44 34C48 30 54 34 52 38S44 40 44 34Z" fill="#2b3226"/></pattern>`;
/* 印花位置：每個位置只畫在它所在的那一面。左、右一律指穿著者的左右，所以正面圖上的「左」在畫面右邊 */
const SLOT = {
  top: { f: { lchest: [110, 64, 24, 16], rchest: [66, 64, 24, 16], front: [72, 66, 56, 36], frontF: [72, 66, 56, 36], hem: [108, 176, 30, 14], allF: [58, 52, 84, 146], all: [58, 52, 84, 146], allQ: [58, 52, 84, 146] },
    b: { back: [66, 58, 68, 58], neck: [88, 44, 24, 10], allB: [58, 46, 84, 152], all: [58, 46, 84, 152], allQ: [58, 46, 84, 152] } },
  tank: { f: { lchest: [106, 74, 22, 14], rchest: [72, 74, 22, 14], front: [76, 76, 48, 32], frontF: [76, 76, 48, 32], hem: [108, 176, 30, 14], allF: [60, 68, 80, 130], all: [60, 68, 80, 130], allQ: [60, 68, 80, 130] },
    b: { back: [70, 64, 60, 54], neck: [89, 50, 22, 9], allB: [60, 56, 80, 142], all: [60, 56, 80, 142], allQ: [60, 56, 80, 142] } },
  shorts: { f: { lleg: [120, 116, 28, 18], rleg: [52, 116, 28, 18], leg: [120, 116, 28, 18] }, b: {} },
  pants: { f: { lleg: [112, 60, 24, 18], rleg: [64, 60, 24, 18], leg: [112, 60, 24, 18] }, b: {} }
};
const SLV = { tee: [166, 82, 42, 188, 58], long: [170, 120, 78, 190, 104] }; // [中心 x, y, 旋轉, 圓點 x, y]，右袖取鏡射
const baseOf = r => { const s = r.garment?.shape || 'tee'; return s === 'polo' && r.garment.sleeve === 'long' ? 'long' : ({ polo: 'tee', jacket: 'long', hoodie: 'long' }[s] || s); };
// 預覽圖上畫得出來的位置；帽子、口袋、肩、領這些畫不出來的，在圖例註明
const drawn = (r, k) => { const s = r.garment?.shape || 'tee', base = baseOf(r), top = !/shorts|pants/.test(s); if (/sleeve/.test(k)) return top && !!SLV[base]; const S = SLOT[top ? (base === 'tank' ? 'tank' : 'top') : s] || SLOT.top; return !!(S.f[k] || S.b[k]); };
function flat(r, back) {
  const s = r.garment?.shape || 'tee', base = baseOf(r), c = r.color, hex = c?.hex || '#ffffff', id = 'cm' + (back ? 1 : 0), fill = c?.pattern === 'camo' ? `url(#${id})` : hex;
  const dark = YP.lum(hex) < .45, ln = dark ? '#ffffff' : '#0e1a3d', top = !/shorts|pants/.test(s);
  let d = SH[base]; if (back && top && base !== 'tank') d = d.replace('C86 46 114 46 126 34', 'C88 39 112 39 126 34'); if (back && base === 'tank') d = d.replace('C76 62 124 62 128 30', 'C78 44 122 44 128 30');
  const x = [], dash = 'stroke-dasharray="3 2.6" stroke-width="1"';
  if (base === 'tee') x.push(`<path d="M50 44C56 60 56 78 52 92M150 44C144 60 144 78 148 92"/><path d="M16.5 79.5L40.5 101.5M183.5 79.5L159.5 101.5M52 197H148" ${dash}/>`);
  if (base === 'long') x.push(`<path d="M50 44C56 62 56 82 52 100M150 44C144 62 144 82 148 100"/><path d="M12 170L34 176M188 170L166 176M52 197H148" ${dash}/>`);
  if (base === 'tank') x.push(`<path d="M48 197H152" ${dash}/>`);
  if (top && s !== 'polo' && s !== 'jacket' && s !== 'hoodie') x.push(back ? (base === 'tank' ? '' : `<path d="M71 31C87 34 113 34 129 31L126 34C112 39 88 39 74 34Z" fill="${ln}" fill-opacity=".28"/>`) : (base === 'tank' ? '' : `<path d="M71 31C83 36 117 36 129 31L126 34C114 46 86 46 74 34Z" fill="${ln}" fill-opacity=".16"/><path d="M78 37C88 51 112 51 122 37" ${dash}/>`));
  if (s === 'polo') x.push(back ? `<path d="M70 30C86 26 114 26 130 30L126 36C112 41 88 41 74 36Z" fill="${fill}"/>` : `<path d="M74 34L88 58 100 44 112 58 126 34 118 27H82Z" fill="${fill}"/><path d="M94 50V86H106V50"/><circle cx="100" cy="62" r="1.7" fill="${ln}"/><circle cx="100" cy="76" r="1.7" fill="${ln}"/>`);
  if (s === 'jacket') x.push(back ? `<path d="M72 30C86 22 114 22 128 30L126 36C112 41 88 41 74 36Z" fill="${fill}"/>` : `<path d="M74 34L82 20H118L126 34C114 44 86 44 74 34Z" fill="${fill}"/><path d="M100 42V204"/><path d="M66 148L78 170M134 148L122 170"/>`);
  if (s === 'hoodie') x.push(back ? `<path d="M70 38C60 0 140 0 130 38C116 48 84 48 70 38Z" fill="${fill}"/><path d="M100 10V44" ${dash}/>` : `<path d="M70 38C62 6 138 6 130 38C118 60 82 60 70 38Z" fill="${fill}"/><path d="M78 36C84 52 116 52 122 36" /><path d="M93 54V84M107 54V84M70 158H130L140 190H60Z"/>`);
  if (!top) x.push(`<path d="${s === 'shorts' ? 'M49 61H151' : 'M57 37H143'}"/><path d="${s === 'shorts' ? 'M100 61V104' : 'M100 37V86'}" ${dash}/>`);
  const P = (SLOT[top ? (base === 'tank' ? 'tank' : 'top') : s] || SLOT.top)[back ? 'b' : 'f'];
  const mc = dark ? '#ffb39c' : '#e4572e', dp = r.deco, marks = [], dots = [], placed = [];
  // 編號圓點：依序試幾個候選位置，挑一個不會壓到其他圓點的
  const dot = (n, cands) => { const p = cands.find(q => placed.every(o => Math.hypot(o[0] - q[0], o[1] - q[1]) >= 27)) || cands[0]; placed.push(p); dots.push(`<circle cx="${p[0]}" cy="${p[1]}" r="13" fill="#e4572e" stroke="#fff" stroke-width="1.5"/><text x="${p[0]}" y="${p[1] + 6}" text-anchor="middle" font-size="17.5" font-weight="700" fill="#fff" font-family="Archivo,sans-serif">${n}</text>`); };
  if (dp && !dp.none) dp.pos.forEach((p, i) => {
    const k = p.key, b = P[k];
    if (/sleeve/.test(k)) {
      const v = SLV[base]; if (back || !v || !top) return;
      const m = k === 'rsleeve' ? -1 : 1, cx = 100 + m * (v[0] - 100);
      marks.push(`<rect x="-10" y="-7" width="20" height="14" transform="translate(${cx} ${v[1]}) rotate(${m * v[2]})" fill="${mc}" fill-opacity=".2" stroke="${mc}" stroke-width="1.6" stroke-dasharray="4 2.5"/>`);
      return dot(i + 1, [[100 + m * (v[3] - 100), v[4]], [100 + m * (v[3] - 100), v[4] + 30]]);
    }
    if (!b) return;
    const [bx, by, bw, bh] = b, R = bx + bw, B = by + bh, all = /^all/.test(k);
    marks.push(`<g fill="none" stroke="${mc}"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${mc}" fill-opacity="${all ? .1 : .16}" stroke-width="1.6" stroke-dasharray="4 2.5"/><path d="M${bx} ${by}L${R} ${B}M${R} ${by}L${bx} ${B}" stroke-width=".7" opacity=".8"/></g>`);
    dot(i + 1, all ? [[bx, B - 4], [R, B - 4], [100, B]] : k === 'rchest' || k === 'rleg' ? [[bx - 2, by - 2], [bx - 2, B + 4], [R, B + 6]] : k === 'neck' ? [[R + 12, by + 3], [bx - 12, by + 3]] : k === 'hem' ? [[R + 4, by + 6], [bx - 6, by + 6]] : [[R + 2, by - 2], [bx - 2, by - 2], [R + 2, B + 2], [bx - 2, B + 2], [100, B + 6]]);
  });
  const name = (isEn() ? (c?.en || 'Unspecified colour') + ' ' + (r.garment?.en || 'top').toLowerCase() : (c?.zh || '未指定顏色') + (r.garment?.zh || '上衣')) + (isEn() ? (back ? ', back view' : ', front view') : (back ? '背面' : '正面'));
  return `<svg viewBox="0 0 200 222" role="img" aria-label="${esc(name)}">${c?.pattern === 'camo' ? `<defs>${CAMO(id)}</defs>` : ''}<path d="${d}" fill="${fill}" stroke="${dark ? '#ffffffd9' : '#0e1a3d'}" stroke-width="2" stroke-linejoin="round"/><g stroke="${ln}" fill="none" stroke-width="1.4" stroke-linejoin="round" opacity="${dark ? .7 : .85}">${x.join('')}</g>${marks.join('')}${dots.join('')}</svg>`;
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
<div class="bf-r"><div class="bf-sheet"><div class="bf-top"><h3>${bi('開發單草稿', 'Development brief')}</h3><div class="bf-key"><span class="tg said">${bi('您提到的', 'You said')}</span><span class="tg sug">${bi('系統建議', 'Suggested')}</span><span class="tg asm">${bi('系統假設', 'Assumed')}</span><span class="tg miss">${bi('還缺', 'Missing')}</span></div><p class="bf-cnt" aria-live="polite"></p><div class="bf-meter"><i></i></div></div>
<dl class="bf-rows"></dl></div>
<div class="bf-end"><div class="bf-acts"><button type="button" class="btn" id="bf-send">${bi('帶入詢價單', 'Carry into enquiry form')}</button><button type="button" class="btn ghost" id="bf-copy">${bi('複製開發單', 'Copy brief')}</button></div>
<p class="bf-note">${bi('結果為自動初步判讀，實際以業務確認為準。文字只在您的瀏覽器內處理，不會送出。', 'This is an automatic first reading; our sales team confirms the final details. Your text is processed in your browser only and is not sent anywhere.')}</p></div></div>`;
  const ta = $('textarea', el), exBox = $('.bf-ex', el), figs = $$('.bf-figs div', el), leg = $('.bf-leg', el), col = $('.bf-col', el), rowsEl = $('.bf-rows', el), qEl = $('.bf-q', el), cnt = $('.bf-cnt', el), meter = $('.bf-meter i', el);
  let last, exI = 0;
  const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const enDate = d => { const [y, m, dd] = d.split('/'); return `${dd} ${MO[m - 1]} ${y}`; };
  // 每一列：v 是讀到的內容；tag 是 said（您提到的）、sug（系統建議）、asm（系統假設）、miss（還缺）；sub 是補充，warn 時用紅字
  const rows = (r, en) => {
    const L = (z, e) => en ? e : z, W = o => en ? o.en : o.zh, U = u => en ? { 件: 'pcs', 套: 'sets' }[u] : u, d = r.deco, g = r.garment, q = r.qty, du = r.due, b = r.budget, sep = L('、', ', ');
    const out = [];
    const row = (k, v, o = {}) => out.push(Object.assign({ k, v, tag: v ? 'said' : 'miss' }, o));
    // 品項：泛稱不當成客人說的款式
    if (g && g.assumed) row(L('品項', 'Garment'), L(`${g.word}（款式未說明，先以短袖圓領示意）`, `${g.word[0].toUpperCase() + g.word.slice(1)} (style not given; shown as a short-sleeve crew neck)`) + (g.more ? sep + g.more.map(W).join(sep) : ''), { tag: 'asm' });
    else if (g && g.or) row(L('品項', 'Garment'), [g, ...(g.more || [])].map(W).join(L(' 或 ', ' or ')) + L('（尚未決定）', ' (not decided)'), { tag: 'miss' });
    else if (g) row(L('品項', 'Garment'), [g, ...(g.more || [])].map(W).join(sep));
    else row(L('品項', 'Garment'), r.garmentVague ? L(`只說「${r.garmentVague}」，還不知道是哪一種`, `Only "${r.garmentVague}" so far; garment type needed`) : '', { tag: 'miss' });
    // 數量：範圍、分項、各幾件都照客人說的寫
    if (q) {
      const n = `${q.approx ? L('約 ', 'approx. ') : ''}${N(q.n)} ${U(q.unit)}`, byCol = q.groups && q.groups === r.colors.length;
      row(L('數量', 'Quantity'), q.max ? (q.alt ? L(`${N(q.n)} ${q.unit}或 ${N(q.max)} ${q.unit}`, `${N(q.n)} or ${N(q.max)} ${U(q.unit)}`) : L(`${N(q.n)} 至 ${N(q.max)} ${q.unit}`, `${N(q.n)} to ${N(q.max)} ${U(q.unit)}`)) : q.list ? L(`${q.list.map(x => N(x) + ' ' + q.unit).join('＋')}，合計 ${N(q.n)} ${q.unit}`, `${q.list.map(N).join(' + ')} = ${N(q.n)} ${U(q.unit)}`)
        : q.each ? (q.exact ? L(`${byCol ? '每色' : '各'} ${N(q.each)} ${q.unit}，共 ${N(q.n)} ${q.unit}`, `${N(q.each)} ${byCol ? 'per colour' : 'each'}, ${N(q.n)} ${U(q.unit)} in total`) : L(`各 ${N(q.each)} ${q.unit}（總數待確認）`, `${N(q.each)} ${U(q.unit)} each (total to confirm)`))
        : q.cap ? L(`最多 ${N(q.n)} ${q.unit}`, `Up to ${N(q.n)} ${U(q.unit)}`) : q.min ? L(`${N(q.n)} ${q.unit}以上`, `${N(q.n)} ${U(q.unit)} or more`)
        : n + (q.dozen ? L(`（${N(q.dozen)} 打）`, ` (${N(q.dozen)} dozen)`) : ''),
        q.exact || q.each ? {} : { sub: q.spare ? L('另有備品，總數還需要確認。', 'Spares are extra, so the total still needs confirming.') : q.list ? L('分項加總而來，總數請再確認。', 'Added up from the parts; please confirm the total.') : L('還需要一個確定的數字。', 'One firm number is still needed.') });
    } else row(L('數量', 'Quantity'), r.qtyVague ? L(`只說「${r.qtyVague}」，需要一個數字`, `Only "${r.qtyVague}" so far; a number is needed`) : '', { tag: 'miss' });
    row(L('底色', 'Body colour'), [r.colors.map(W).join(r.colorOr ? L(' 或 ', ' or ') : sep) + (r.colorOr ? L('（尚未決定）', ' (not decided)') : '') + (r.colorSplit ? L('（各半）', ' (split evenly)') : ''), r.pantone && 'Pantone ' + r.pantone].filter(Boolean).join(sep), r.colorOr ? { tag: 'miss' } : {});
    row(L('布料', 'Fabric'), [...r.funcs.map(W), r.gsm].filter(Boolean).join(sep));
    const ex = d && d.excl ? d.excl.map(x => en ? x.en.toLowerCase() : x.zh).join(sep) : '';
    if (d && d.onlyExcl) row(L('圖案', 'Artwork'), L(`不印：${ex}（其他位置沒有提到）`, `No print on: ${ex} (other positions not mentioned)`), { tag: 'miss' });
    else row(L('圖案', 'Artwork'), d && (d.none ? L('不印花', 'No print') : [d.pos.map(W).join(sep), ex && L(`不印：${ex}`, `no print on: ${ex}`), d.colors && L(`${d.colors} 色`, `${d.colors} colour${d.colors > 1 ? 's' : ''}`), d.gradient && L('有漸層或照片', 'gradient or photo'), d.embroidery && L('刺繡', 'embroidery'), d.personal && L('每件內容不同', 'individually personalised')].filter(Boolean).join(L('，', '; ')) || L('有圖案，位置與顏色未說明', 'Artwork required; position and colours not given')));
    if (r.route) row(r.route.said ? L('指定印法', 'Print method') : r.route.undecided ? L('印法', 'Print method') : L('建議印法', 'Print method'), W(r.route), { sub: en ? r.route.whyEn : r.route.why, tag: r.route.said ? 'said' : r.route.undecided ? 'miss' : 'sug' });
    row(L('尺寸', 'Sizes'), r.sizes && W(r.sizes));
    // 交期：確切日期、只到月份、已經過了、只有說法，四種分開處理
    const bat = r.batches ? L(`，分 ${r.batches} 批交貨`, `, in ${r.batches} shipments`) : '', K = L('希望交期', 'In-hand date');
    const roll = du && du.rolled ? L(`今年的 ${du.rolled} 已經過了，先以明年計算，請確認年份。`, `${du.rolled} has already passed this year, so next year is assumed. Please confirm the year.`) : '';
    if (!du) row(K, '');
    else if (du.prec === 'vague') row(K, W(du), { tag: 'miss' });
    else if (du.prec === 'month') row(K, W(du) + bat, du.past ? { sub: L('這個月份已經過了，請確認年份。', 'This month has already passed. Please confirm the year.'), warn: 1 } : du.rolled ? { tag: 'asm', sub: roll, warn: 1 } : { sub: L('只說到月份，確切日期還需要確認。', 'Month only; the exact day still needs confirming.') });
    else if (du.past) row(K, (en ? enDate(du.date) : du.date) + (du.roc ? L(`（民國 ${du.roc} 年）`, ` (ROC year ${du.roc})`) : '') + bat, { sub: L(`這個日期已經過了${du.roc ? `，民國 ${du.roc} 年是西元 ${du.roc + 1911} 年` : ''}。請確認年份。`, `This date has already passed${du.roc ? `: ROC year ${du.roc} is ${du.roc + 1911}` : ''}. Please confirm the year.`), warn: 1 });
    else if (du.rolled) row(K, (en ? enDate(du.date) : du.date) + bat, { tag: 'asm', sub: roll, warn: 1 });
    else if (du.to) row(K, L(`${du.date} 至 ${du.to}`, `${enDate(du.date)} to ${enDate(du.to)}`) + bat, { sub: L('是一段期間，最晚哪一天要到貨還需要確認。', 'A date range; the latest in-hand day still needs confirming.') });
    else row(K, L(`${du.date}${du.roc ? `（民國 ${du.roc} 年）` : ''}，距今 ${du.days} 天`, `${enDate(du.date)}, ${du.days} days from today`) + bat);
    const amt = b && !b.open && N2(b.n) + (b.max ? L(' 至 ', ' to ') + N2(b.max) : '');
    row(L('預算', 'Budget'), b && (b.open ? L('不設上限', 'No fixed limit') : (b.cap && en ? 'Up to ' : '') + (b.cur === 'USD' ? `US$ ${amt}` : b.cur === 'TWD' ? L(`${amt} 元`, `TWD ${amt}`) : CUR[b.cur] ? L(`${CUR[b.cur][0]} ${amt}`, `${CUR[b.cur][1]} ${amt}`) : `$${amt}`) + (b.cap && !en ? '以內' : '') + L(`（${[b.per === true ? '每件' : b.per === false ? '總預算' : '單價或總額待確認', !b.cur && '幣別待確認'].filter(Boolean).join('，')}）`, [b.per === true ? ' per piece' : b.per === false ? ' in total' : ' (per piece or total to confirm)', !b.cur && ' (currency to confirm)'].filter(Boolean).join(''))));
    row(L('用途', 'End use'), r.use && W(r.use));
    return out;
  };
  const N2 = n => n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const CUR = { JPY: ['日圓', 'JPY'], CNY: ['人民幣', 'CNY'], EUR: ['歐元', 'EUR'], HKD: ['港幣', 'HKD'], GBP: ['英鎊', 'GBP'] };
  const TAG = { said: ['您提到的', 'You said'], sug: ['系統建議', 'Suggested'], asm: ['系統假設', 'Assumed'], miss: ['還缺', 'Missing'] };
  const text = (r, en) => [en ? '[Development brief]' : '【開發單】', ...rows(r, en).map(x => `${x.k}${en ? ': ' : '：'}${x.v || (en ? 'to be confirmed' : '待確認')}${x.tag === 'asm' ? (en ? ' [assumed]' : '〔系統假設〕') : ''}${x.warn ? (en ? ' [' : '〔') + x.sub + (en ? ']' : '〕') : ''}`), ...(r.questions.length ? ['', en ? 'To be confirmed:' : '待確認事項：', ...r.questions.map((q, i) => `${i + 1}. ${en ? q.en : q.zh}`)] : []), '', (en ? 'Original request: ' : '原始需求：') + r.raw.trim()].join('\n');
  const draw = () => {
    const en = isEn(), r = last = YP.parseBrief(ta.value), d = r.deco, g = r.garment;
    figs[0].innerHTML = flat(r, false); figs[1].innerHTML = flat(r, true);
    col.innerHTML = r.colors.length ? r.colors.map(c => `<u style="background:${c.hex}"></u>${esc(en ? c.en : c.zh)}`).join('') + (r.colors.length > 1 ? `<em>${en ? `shown in ${r.color.en.toLowerCase()}` : `以${r.color.zh}色示意`}</em>` : '') : `<u style="background:#fff"></u>` + (en ? 'Colour not given, shown in white' : '底色未指定，以白色示意');
    const top = !/shorts|pants/.test(g?.shape || ''), tbc = { sleeve: ['（左右待確認）', ' (side to confirm)'], leg: ['（左右待確認）', ' (side to confirm)'], allQ: ['（範圍待確認）', ' (extent to confirm)'] };
    const style = !g || g.assumed ? `<em>${en ? 'Style not given; drawn as a short-sleeve crew neck.' : '款式未說明，以短袖圓領示意。'}</em>` : '';
    leg.innerHTML = (!d ? (en ? 'No print position given yet.' : '尚未提到印花位置。') : d.none ? (en ? 'No print.' : '不印花。') : d.pos.length ? d.pos.map((p, i) => `<span><b>${i + 1}</b>${esc(en ? p.en : p.zh)}${tbc[p.key] ? tbc[p.key][+en] : ''}${drawn(r, p.key) ? '' : en ? ' (not marked on the drawing)' : '（圖上未標示）'}</span>`).join('') : d.onlyExcl ? '' : (en ? 'Artwork required; position not given yet.' : '需要圖案，位置尚未說明。'))
      + (d && d.excl ? `<span>${en ? 'No print on: ' : '不印：'}${esc(d.excl.map(x => en ? x.en.toLowerCase() : x.zh).join(en ? ', ' : '、'))}</span>` : '') + style;
    const rs = rows(r, en), q = r.questions.slice(0, 4);
    cnt.textContent = en ? `${r.done} of ${r.total} quotation details captured` : `報價需要的 ${r.total} 項資料，已有 ${r.done} 項`;
    meter.style.width = r.done / r.total * 100 + '%';
    rowsEl.innerHTML = rs.map(x => `<div class="${x.tag === 'miss' ? 'm' : ''}"><dt>${esc(x.k)}</dt><dd>${esc(x.v || (en ? 'Not mentioned' : '沒有提到'))}${x.sub ? `<small${x.warn ? ' class="wn"' : ''}>${esc(x.sub)}</small>` : ''}</dd><span class="tg ${x.tag}">${TAG[x.tag][+en]}</span></div>`).join('');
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
  // 只把讀得準的值帶進詢價單；讀到但還不確定的，在詢價單上方說明原因
  $('#bf-send').onclick = () => {
    const r = last, du = r.due, q = r.qty, g = r.garment, ro = r.route, why = [];
    if (du && du.prec === 'month' && !du.past) why.push([`交期只說到 ${du.zh}，請選一天，或勾選「尚未確定」。`, `Your brief gives ${du.en} only. Please pick a day, or tick "Not yet fixed".`]);
    else if (du && du.past) why.push([`交期 ${du.date || du.zh} 已經過了，沒有帶入，請重新選擇。`, `The date in your brief (${du.date ? enDate(du.date) : du.en}) has passed, so it was not carried over. Please choose again.`]);
    else if (du && du.prec === 'vague') why.push(['交期還沒有確切日期，請選一天，或勾選「尚未確定」。', 'No exact date yet. Please pick a day, or tick "Not yet fixed".']);
    else if (du && du.rolled) why.push([`今年的 ${du.rolled} 已經過了，交期沒有帶入，請確認年份後再選日期。`, `${du.rolled} has already passed this year, so the date was not carried over. Please confirm the year and pick a date.`]);
    else if (du && du.to) why.push([`交期是一段期間（${du.date} 至 ${du.to}），請選定一天。`, `Your brief gives a date range (${enDate(du.date)} to ${enDate(du.to)}). Please pick one day.`]);
    if (q && !q.exact) why.push(['數量還需要確認，請填一個數字。', 'The quantity still needs confirming. Please enter one number.']);
    if (g && g.or) why.push(['品項還沒有決定，請選擇。', 'The garment is not decided yet. Please choose a product.']);
    if (ro && ro.undecided) why.push(['印法還沒有決定，印花方式先留空。', 'The print method is not decided yet, so it has been left open.']);
    // 只帶讀得準的值：數量要是單一確定的數字、交期要是沒過期也沒跨年推定的確切日期、印法還沒決定就留空
    fillForm({ cat: g && g.or ? '' : r.category || '', qty: q && q.exact ? q.n : '', date: du && du.prec === 'day' && !du.past && !du.rolled && !du.to ? du.iso : '', print: ro ? (ro.undecided ? '' : ({ screen: 'screen', dtg: 'dtg', sub: 'sub' }[ro.key] || 'ask')) : r.deco?.none ? 'none' : '', msg: text(r, isEn()) }, true, why);
  };
  ta.value = EX[0][0][1];
}

/* ---------- 詢價單 ---------- */
{
  const form = $('#enq-form'), done = $('#enq-done'), sum = $('#enq-sum'), pre = $('#enq-pre'), list = $('#enq-list'), files = $('#f-files'), fi = $('#f-file');
  const F = n => form.elements[n], wrap = n => F(n).closest('.f');
  const today = () => { const d = new Date(); return YP.iso(d); };
  F('date').min = today();
  const tbd = $('#f-tbd');
  const setTbd = on => { tbd.checked = on; F('date').disabled = on; if (on) { F('date').value = ''; check('date'); } wrap('date').classList.toggle('off', on); };
  tbd.addEventListener('change', () => setTbd(tbd.checked));
  const RULE = {
    company: v => !v.trim() && ['請填寫公司名稱。', 'Please enter your company name.'],
    name: v => !v.trim() && ['請填寫聯絡人姓名。', 'Please enter a contact name.'],
    email: v => !v.trim() ? ['請填寫 Email。', 'Please enter your email address.'] : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) && ['Email 格式不正確，例如 name@company.com。', 'That email address does not look right, e.g. name@company.com.'],
    phone: v => v.trim() && !/^[\d+\-()#\s]{6,20}$/.test(v.trim()) && ['電話請填 6 碼以上的數字，可含 + - ( )，或留空。', 'Use at least 6 digits (+ - ( ) allowed), or leave this blank.'],
    cat: v => !v && ['請選擇品項。', 'Please choose a product.'],
    qty: v => !v.trim() ? ['請填寫數量。', 'Please enter a quantity.'] : !(/^\d+$/.test(v.trim()) && +v >= 1) && ['數量請填 1 以上的整數。', 'Quantity must be a whole number of 1 or more.'],
    date: v => tbd.checked ? false : !v ? ['請選擇希望交期，還沒確定可以勾選「尚未確定」。', 'Please choose a target date, or tick "Not yet fixed".'] : v < today() && ['希望交期不能早於今天。', 'The delivery date cannot be in the past.'],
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
      row('品項', 'Product', bi(...CAT[v('cat')])) + row('數量', 'Quantity', bi(N(v('qty')) + ' 件', N(v('qty')) + ' pcs')) + row('希望交期', 'Delivery date', tbd.checked ? bi('尚未確定', 'Not yet fixed') : esc(v('date').replace(/-/g, '/'))) + row('印花方式', 'Print method', bi(...PRT[v('print')])) +
      row('需求說明', 'Requirements', esc(v('msg'))) + row('附檔', 'Attachments', fi.files.length ? [...fi.files].map(f => esc(f.name)).join('<br>') + `<br><small>${bi('僅顯示檔名，檔案沒有上傳。', 'File names only; nothing was uploaded.')}</small>` : no);
  };
  // 手機上左欄在表單上方，帶入或送出後直接捲到表單那一格
  const goEnq = () => $(matchMedia('(max-width:860px)').matches ? '#enquiry .er' : '#enquiry').scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const bad = Object.keys(RULE).filter(n => !check(n));
    sum.hidden = !bad.length; pre.hidden = true;
    if (bad.length) { sum.innerHTML = bi(`還有 ${bad.length} 個欄位需要修正，請看紅色提示。`, `${bad.length} field${bad.length > 1 ? 's need' : ' needs'} attention. See the notes in red.`); F(bad[0]).focus(); return; }
    render(); form.hidden = true; done.hidden = false; done.focus({ preventScroll: true });
    goEnq();
  });
  $('#enq-edit').onclick = () => { done.hidden = true; form.hidden = false; F('company').focus(); };
  $('#enq-new').onclick = () => { form.reset(); setTbd(false); showFiles(); $$('.f', form).forEach(w => { w.classList.remove('bad', 'pre'); $('.err', w)?.remove(); }); sum.hidden = pre.hidden = true; done.hidden = true; form.hidden = false; F('company').focus(); };
  fillForm = (d, fromTool, why = []) => {
    done.hidden = true; form.hidden = false; sum.hidden = true;
    const got = [], gone = [];
    const LAB = { cat: ['品項', 'product'], qty: ['數量', 'quantity'], date: ['希望交期', 'delivery date'], print: ['印花方式', 'print method'], msg: ['需求說明', 'requirements'] };
    if (d.date) setTbd(false);
    for (const n in d) {
      const w = wrap(n);
      if (d[n] === '' || d[n] == null) {
        // 從開發單帶入時，這次沒讀到的品項、數量、交期、印法要清回空白並拿掉藍底，不留上一張開發單的值；公司與聯絡人不在 d 裡，不會動到
        if (fromTool) { if (F(n).value) gone.push(n); F(n).value = ''; w.classList.remove('pre'); if (w.classList.contains('bad')) check(n); }
        continue;
      }
      F(n).value = d[n]; w.classList.add('pre'); if (w.classList.contains('bad')) check(n); got.push(n);
    }
    if (fromTool) { pre.hidden = false; pre.innerHTML = bi(`已從開發單帶入：${got.map(n => LAB[n][0]).join('、')}。${gone.length ? `${gone.map(n => LAB[n][0]).join('、')}這次沒有確定的值，已清空。` : ''}請補上公司與聯絡方式${got.length < 5 ? '，以及其餘欄位' : ''}。${why.map(w => w[0]).join('')}`, `Carried over from your brief: ${got.map(n => LAB[n][1]).join(', ')}. ${gone.length ? `No firm ${gone.map(n => LAB[n][1]).join(', ').replace(/, ([^,]+)$/, ' or $1')} this time, so ${gone.length > 1 ? 'those fields were' : 'that field was'} cleared. ` : ''}Please add your company and contact details${got.length < 5 ? ' and the remaining fields' : ''}. ${why.map(w => w[1]).join(' ')}`); }
    goEnq();
    setTimeout(() => F('company').focus({ preventScroll: true }), still ? 0 : 600);
  };
  // 產品格的「詢問」連結：先選好品項
  $$('[data-cat]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); fillForm({ cat: a.dataset.cat }); }));
}
// 網址加 ?lang=en 可以直接開英文版
setLang(/[?&]lang=en\b/.test(location.search));
}
