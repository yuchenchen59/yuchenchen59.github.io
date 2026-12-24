/* 三個工具的介面。全部在瀏覽器裡計算，不上傳、不送出、不呼叫外部 AI。
   <div class="tool" data-tool="brief|print|tender"></div> */
{
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = n => Math.round(n).toLocaleString('en-US');
const copy = async (btn, text, box) => {
  const old = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = '已複製'; }
  catch { let t = box.querySelector('.copybox'); if (!t) { t = document.createElement('textarea'); t.className = 'copybox'; t.setAttribute('aria-label', '請手動複製'); t.style.marginTop = '12px'; btn.parentElement.after(t); } t.value = text; t.focus(); t.select(); btn.textContent = '請手動複製下方文字'; }
  setTimeout(() => btn.textContent = old, 2200);
};

/* ---------- 款式圖 ---------- */
const SHAPE = {
  tee: 'M74 34C86 48 114 48 126 34L150 44 188 84 164 106 148 92 148 204 52 204 52 92 36 106 12 84 50 44Z',
  long: 'M74 34C86 48 114 48 126 34L150 44 172 80 190 178 168 184 148 100 148 204 52 204 52 100 32 184 10 178 28 80 50 44Z',
  tank: 'M72 30C76 62 124 62 128 30L142 30C142 66 150 82 156 92L152 204 48 204 44 92C50 82 58 66 58 30Z',
  shorts: 'M50 50L150 50 170 168 108 172 100 104 92 172 30 168Z',
  pants: 'M58 26L142 26 156 212 114 212 100 86 86 212 44 212Z'
};
function sketch(r) {
  const s = r.garment?.shape || 'tee', hex = r.color?.hex || '#fff', dark = YP.lum(hex) < .45, line = dark ? '#ffffff' : '#1c1c1e';
  const path = SHAPE[{ polo: 'tee', jacket: 'long', hoodie: 'long' }[s] || s];
  const x = [];
  if (s === 'polo') x.push(`<path d="M74 34L100 58 126 34 116 28 84 28Z" fill="${hex}"/><path d="M100 58V90M94 58V90H106V58"/><circle cx="100" cy="68" r="1.6"/><circle cx="100" cy="80" r="1.6"/>`);
  if (s === 'jacket') x.push(`<path d="M74 34L82 20 118 20 126 34C114 46 86 46 74 34Z" fill="${hex}"/><path d="M100 42V204"/><path d="M62 150L80 170M138 150L120 170"/>`);
  if (s === 'hoodie') x.push(`<path d="M70 38C62 6 138 6 130 38C118 58 82 58 70 38Z" fill="${hex}"/><path d="M92 50V84M108 50V84M70 160H130L142 192H58Z"/>`);
  if (s === 'tee' || s === 'long') x.push('<path d="M70 36C84 56 116 56 130 36" /><path d="M52 196H148" stroke-dasharray="3 3"/>');
  if (s === 'shorts' || s === 'pants') x.push(`<path d="M${s === 'shorts' ? '49 60H151' : '57 36H143'}"/>`);
  const pc = dark ? '#ffd23c' : '#d8232a', d = r.deco, marks = [];
  if (d && !d.none && !/shorts|pants/.test(s)) {
    const P = { 左胸: [112, 74, 20, 14], 右胸: [66, 74, 20, 14], 胸前: [72, 72, 56, 34], 後背: [68, 116, 64, 60], 袖子: [150, 66, 16, 12], 滿版: [56, 56, 88, 144] };
    (d.pos.length ? d.pos : [{ zh: '胸前' }]).forEach(p => { const b = P[p.zh], back = p.zh === '後背'; marks.push(`<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" fill="${back ? 'none' : pc}" fill-opacity=".85" stroke="${pc}" stroke-dasharray="${back ? '4 3' : 'none'}"/>${back ? `<text x="100" y="150" text-anchor="middle" font-size="11" fill="${pc}" stroke="none">後背</text>` : ''}`); });
  }
  return `<svg viewBox="0 0 200 222" role="img" aria-label="${esc((r.color?.zh || '未指定顏色') + (r.garment?.zh || '上衣'))}款式示意"><g stroke="${line}" fill="none" stroke-width="1.5" stroke-linejoin="round"><path d="${path}" fill="${hex}" stroke="#1c1c1e" stroke-width="2"/>${x.join('')}</g>${marks.join('')}</svg>`;
}

/* ---------- 1. 開發單 ---------- */
const BRIEFS = [
  ['路跑團服', '公司路跑要做 300 件吸濕排汗短袖，深藍底，胸口印 logo，背後放贊助商，S 到 3XL，兩個月後要穿。'],
  ['插畫品牌', '我是插畫家，想做黑色純棉 T 恤，圖是漸層的老虎，印在胸口，先做 40 件試賣。'],
  ['講得很少', '想做帽T，左胸要有我們的 logo，大概一百件，多少錢？']
];
function brief(el) {
  let en = false;
  el.innerHTML = `<div class="cols"><div class="pane"><h4><label for="bf-in">用平常講話的方式寫需求</label></h4><textarea id="bf-in"></textarea><div class="chips">${BRIEFS.map((b, i) => `<button type="button" data-i="${i}">${b[0]}</button>`).join('')}</div><p class="note">邊打邊整理。這個示範用規則判讀，資料只留在你的瀏覽器；正式版建議由語言模型判讀，再用同一套欄位檢查。</p></div><div class="pane" aria-live="polite"><div class="out"></div><div class="acts"><button type="button" class="go">複製開發單</button><button type="button" class="ghost lang">English</button></div></div></div>`;
  const ta = el.querySelector('textarea'), out = el.querySelector('.out'); let last;
  const rows = r => {
    const L = (z, e) => en ? e : z, W = o => en ? o.en : o.zh, u = en ? { 件: 'pcs', 套: 'sets' } : { 件: '件', 套: '套' };
    const row = (k, v, src) => ({ k, v, src });
    const d = r.deco;
    return [
      row(L('品項', 'Garment'), r.garment && W(r.garment), 'said'),
      row(L('數量', 'Quantity'), r.qty && `${r.qty.approx ? L('約 ', 'approx. ') : ''}${N(r.qty.n)} ${u[r.qty.unit]}`, 'said'),
      row(L('底色', 'Colour'), r.color && W(r.color), 'said'),
      row(L('布料', 'Fabric'), [...r.funcs.map(W), r.gsm].filter(Boolean).join(L('、', ', ')), 'said'),
      row(L('圖案', 'Artwork'), d && (d.none ? L('不印', 'None') : [d.pos.map(W).join(L('、', ', ')), d.colors && L(`${d.colors} 色`, `${d.colors} colour(s)`), d.gradient && L('有漸層或照片', 'gradient or photo'), d.personal && L('每件內容不同', 'individually personalised')].filter(Boolean).join(L('，', '; ')) || L('有圖案，細節未提供', 'Yes, details missing')), 'said'),
      row(L('建議印法', 'Print route'), r.route && (en ? r.route.en : `${r.route.zh}。${r.route.why}`), 'guess'),
      row(L('尺寸', 'Sizes'), r.sizes && (en ? r.sizes.replace(' 到 ', ' to ').replace('含兒童尺寸', 'incl. youth').replace('男女款', "men's and women's") : r.sizes), 'said'),
      row(L('到貨日', 'In-hand date'), r.due && L(`${r.due.date}，距今 ${r.due.days} 天`, `${r.due.date} (${r.due.days} days)`), 'said'),
      row(L('預算', 'Budget'), r.budget && (en ? 'TWD ' + r.budget.replace(/（.*/, '').replace(' 元', '') + (/每件/.test(r.budget) ? ' per piece' : ' (basis to confirm)') : r.budget), 'said'),
      row(L('用途', 'End use'), r.use && W(r.use), 'said')
    ].filter(x => x.src !== 'guess' || x.v);
  };
  const tag = x => x.v ? (x.src === 'guess' ? `<span class="tag">${en ? 'Suggested' : '系統建議'}</span>` : `<span class="tag said">${en ? 'Stated' : '客人說的'}</span>`) : `<span class="tag miss">${en ? 'Missing' : '還缺'}</span>`;
  const draw = () => {
    const r = last = YP.parseBrief(ta.value), rs = rows(r), q = r.questions.slice(0, 4);
    out.innerHTML = `<div class="sketch">${sketch(r)}<div><h3>${en ? 'Development sheet' : '開發單草稿'}</h3><p style="margin:4px 0 0">${en ? `${r.done} of ${r.total} fields filled` : `報價需要的 ${r.total} 項，已有 ${r.done} 項`}</p><div class="meter"><i style="width:${r.done / r.total * 100}%"></i></div></div></div><dl>${rs.map(x => `<div><dt>${esc(x.k)}</dt><dd>${esc(x.v || (en ? 'Not stated' : '沒有提到'))}</dd>${tag(x)}</div>`).join('')}</dl>${q.length ? `<div class="sec"><h4>${en ? 'Ask the buyer next' : '業務下一步先問這幾題'}</h4><ol>${q.map(i => `<li>${esc(en ? i.en : i.zh)}</li>`).join('')}</ol></div>` : `<div class="sec"><h4>${en ? 'Ready for quotation' : '資料齊了，可以進報價'}</h4></div>`}`;
    el.querySelector('.lang').textContent = en ? '切回中文' : 'English';
  };
  ta.addEventListener('input', draw);
  el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { ta.value = BRIEFS[b.dataset.i][1]; draw(); });
  el.querySelector('.lang').onclick = () => { en = !en; draw(); };
  el.querySelector('.go').onclick = e => copy(e.currentTarget, rows(last).map(x => `${x.k}: ${x.v || (en ? 'TBC' : '待確認')}`).concat('', en ? 'Open questions:' : '待確認問題：', last.questions.map((q, i) => `${i + 1}. ${en ? q.en : q.zh}`)).flat().join('\n'), el);
  ta.value = BRIEFS[0][1]; draw();
}

/* ---------- 2. 印花檢查 ---------- */
const svgURI = (inner, w = 600, h = 600) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 600 600">${inner}</svg>`);
const ART = window.YART || [];
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const lab = (r, g, b) => { const f = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, h = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; r = f(r); g = f(g); b = f(b); const x = h((.4124 * r + .3576 * g + .1805 * b) / .9505), y = h(.2126 * r + .7152 * g + .0722 * b), z = h((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function analyse(img, natW) {
  const W = 700, H = Math.max(1, Math.round(W * img.height / img.width)), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, n = W * H, ink = new Uint8Array(n);
  let clear = 0; for (let i = 0; i < n; i++) if (d[i * 4 + 3] < 40) clear++;
  const at = i => lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  let bg = null;
  if (clear / n < .02) { const cs = [0, W - 1, n - W, n - 1].map(at); if (cs.every(k => dE(k, cs[0]) < 8)) bg = cs[0]; }
  const L = new Array(n);
  let inkN = 0;
  for (let i = 0; i < n; i++) { if (d[i * 4 + 3] < 128) continue; L[i] = at(i); if (bg && dE(L[i], bg) < 10) continue; ink[i] = 1; inkN++; }
  // 分色：先用粗格統計找種子，再做幾輪 k-means，最後合併相近色
  const bins = new Map();
  for (let i = 0; i < n; i++) if (ink[i]) { const p = i * 4, k = (d[p] >> 4) << 8 | (d[p + 1] >> 4) << 4 | d[p + 2] >> 4, b = bins.get(k); b ? b.n++ : bins.set(k, { n: 1, l: L[i] }); }
  const seeds = []; for (const b of [...bins.values()].sort((a, b) => b.n - a.n)) { if (b.n / inkN < .0012 || seeds.length > 9) break; if (seeds.every(s => dE(s, b.l) > 16)) seeds.push(b.l); }
  if (!seeds.length && inkN) seeds.push([...bins.values()].sort((a, b) => b.n - a.n)[0].l);
  const id = new Int8Array(n).fill(-1); let cen = seeds.map(s => [...s]), sums;
  for (let it = 0; it < 4; it++) {
    sums = cen.map(() => [0, 0, 0, 0, 0, 0, 0]);
    for (let i = 0; i < n; i++) if (ink[i]) { let bi = 0, bd = 1e9; for (let k = 0; k < cen.length; k++) { const e = dE(L[i], cen[k]); if (e < bd) { bd = e; bi = k; } } id[i] = bi; const s = sums[bi], p = i * 4; s[0]++; s[1] += L[i][0]; s[2] += L[i][1]; s[3] += L[i][2]; s[4] += d[p]; s[5] += d[p + 1]; s[6] += d[p + 2]; }
    cen = cen.map((k, i) => sums[i][0] ? [1, 2, 3].map(j => sums[i][j] / sums[i][0]) : k);
  }
  // 漸層判斷：只看平滑處（和鄰居幾乎同色）的像素。平塗圖案在這些地方會貼著主色，照片和漸層不會
  let mid = 0, flat = 0;
  for (let i = W + 1; i < n - W - 1; i++) if (ink[i] && ink[i + 1] && ink[i + W] && ink[i - 1] && ink[i - W] && dE(L[i], L[i + 1]) < 4 && dE(L[i], L[i + W]) < 4 && dE(L[i], L[i - 1]) < 4 && dE(L[i], L[i - W]) < 4) { flat++; if (dE(L[i], cen[id[i]]) > 5) mid++; }
  const tone = flat ? mid / flat : 0;
  // 縮放產生的過渡色（夾在兩個主色之間、又幾乎沒有實心區塊）不算一個顏色，併回最近的主色
  const edgeTone = new Set(), mean = sums.map(s => s[0] ? [4, 5, 6].map(j => s[j] / s[0]) : null), inner = sums.map(() => 0);
  for (let y = 1; y < H - 1; y++) for (let q = 1; q < W - 1; q++) { const i = y * W + q, k = id[i]; if (k >= 0 && id[i - 1] === k && id[i + 1] === k && id[i - W] === k && id[i + W] === k) inner[k]++; }
  const ends = mean.map((m, k) => m && { k, m }).filter(Boolean); if (bg) ends.push({ k: -1, m: [d[0], d[1], d[2]] });
  for (const e of ends) { if (e.k < 0 || inner[e.k] / sums[e.k][0] > .35) continue; for (const a of ends) for (const b of ends) { if (a === e || b === e || a === b) continue; const v = b.m.map((x, j) => x - a.m[j]), w = e.m.map((x, j) => x - a.m[j]), vv = v.reduce((t, x) => t + x * x, 0), u = v.reduce((t, x, j) => t + x * w[j], 0) / (vv || 1); if (u > .06 && u < .94 && Math.hypot(...w.map((x, j) => x - u * v[j])) < 22) edgeTone.add(e.k); } }
  if (tone < .22 && edgeTone.size && edgeTone.size < ends.filter(e => e.k >= 0).length) {
    const keep = ends.filter(e => e.k >= 0 && !edgeTone.has(e.k)), to = {};
    edgeTone.forEach(k => to[k] = keep.reduce((p, e) => dE(cen[e.k], cen[k]) < dE(cen[p.k], cen[k]) ? e : p).k);
    for (let i = 0; i < n; i++) if (id[i] in to) id[i] = to[id[i]];
    edgeTone.forEach(k => { sums[to[k]][0] += sums[k][0]; sums[k][0] = 0; });
  }
  const plates = sums.map((s, k) => ({ k, share: s[0] / inkN, rgb: s[0] ? mean[k].map(Math.round) : [0, 0, 0] })).filter(p => p.share > .002).sort((a, b) => b.share - a.share);
  // 反鋸齒邊緣的混色像素併進旁邊的主色，分色版才乾淨
  const pure = new Uint8Array(n); for (let i = 0; i < n; i++) if (ink[i] && dE(L[i], cen[id[i]]) < 7) pure[i] = 1;
  if (tone < .22) { const src = id.slice(); for (let y = 2; y < H - 2; y++) for (let q = 2; q < W - 2; q++) { const i = y * W + q; if (!ink[i] || pure[i]) continue; let bk = -1, bd = 1e9; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const j = i + v * W + u; if (pure[j]) { const e = dE(L[i], cen[src[j]]) + (Math.abs(u) + Math.abs(v)) * 2; if (e < bd) { bd = e; bk = src[j]; } } } if (bk >= 0) id[i] = bk; } }
  // 最細筆畫：逐色量每個像素的水平與垂直連續長度，取較小者，再看最細的 0.15%
  const thinnest = (key, count) => {
    const run = new Uint16Array(n), hist = new Uint32Array(W + H + 1); let total = 0, acc = 0;
    for (let y = 0; y < H; y++) for (let i = 0; i < W;) { const k = key(y * W + i); if (k < 0) { i++; continue; } let j = i; while (j < W && key(y * W + j) === k) j++; for (let q = i; q < j; q++) run[y * W + q] = j - i; i = j; }
    for (let i = 0; i < W; i++) for (let y = 0; y < H;) { const k = key(y * W + i); if (k < 0) { y++; continue; } let j = y; while (j < H && key(j * W + i) === k) j++; for (let q = y; q < j; q++) run[q * W + i] = Math.min(run[q * W + i], j - y); y = j; }
    for (let i = 0; i < n; i++) if (key(i) >= 0 && count(i)) { hist[run[i]]++; total++; }
    for (let i = 1; i < hist.length; i++) { acc += hist[i]; if (acc >= Math.max(1, total * .0015)) return i; } return 1;
  };
  const thin = Math.min(thinnest(i => ink[i] ? 0 : -1, () => true), tone < .22 ? thinnest(i => ink[i] ? id[i] : -1, i => pure[i]) : 1e9);
  let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let i = 0; i < n; i++) if (ink[i]) { const q = i % W, y = (i - q) / W; x0 = Math.min(x0, q); x1 = Math.max(x1, q); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { W, H, id, plates, tone, thinPx: thin, natW, bg: !!bg, cover: inkN / n, inkN, box: [x0 / W, y0 / H, (x1 - x0 + 1) / W, (y1 - y0 + 1) / H] };
}
const plateCanvas = (a, on, colorOf) => { const c = document.createElement('canvas'); c.width = a.W; c.height = a.H; const x = c.getContext('2d'), im = x.createImageData(a.W, a.H), o = im.data; const map = {}; on.forEach(p => map[p.k] = colorOf ? colorOf(p) : p.rgb); for (let i = 0; i < a.id.length; i++) { const r = a.id[i] >= 0 && map[a.id[i]]; if (r) { o[i * 4] = r[0]; o[i * 4 + 1] = r[1]; o[i * 4 + 2] = r[2]; o[i * 4 + 3] = 255; } } x.putImageData(im, 0, 0); return c; };

function judge(a, o) {
  const mm = a.thinPx / a.W * o.cm * 10, dpi = a.vector ? Infinity : a.natW / (o.cm / 2.54), dark = YP.lum(o.fabric) < .45, photo = a.tone > .22 || a.plates.length > 7;
  const screens = a.plates.length + (dark ? 1 : 0), r = [];
  let s = 90, w = [];
  if (photo) { s -= 60; w.push('有漸層或照片，少量版子做不出來'); } else w.push(`${a.plates.length} 個主色${dark ? '，深色布加 1 版白墊底' : ''}，共 ${screens} 版`);
  if (screens > 6) { s -= 20; w.push('版數偏多'); }
  if (o.qty < 50) { s -= 35; w.push(`只做 ${o.qty} 件，開版費攤不掉`); } else w.push(`${N(o.qty)} 件可以攤平開版費`);
  if (mm < .5) { s -= 15; w.push('有太細的線，要加粗'); }
  r.push({ n: '網版印花', s, w });
  s = 70; w = [];
  if (photo) { s += 15; w.push('漸層和照片可以直接印'); } if (o.qty < 50) { s += 12; w.push('少量不必開版'); } if (o.qty > 300) { s -= 25; w.push('量大時逐件噴印較慢'); }
  if (o.poly) { s -= 25; w.push('聚酯布要先確認墨水與前處理'); } if (!w.length) w.push('可行，單件成本通常比網版高');
  r.push({ n: '數位直噴', s, w });
  s = 78; w = [];
  if (!o.poly) { s = 5; w.push('只適用聚酯布，棉布不行'); } if (dark) { s = Math.min(s, 8); w.push('昇華沒有白墨，深色布顯不出來'); } if (o.poly && !dark) { w.push('聚酯淺色布，顏色數不限'); if (photo) s += 14; if (o.qty < 50) s += 4; if (o.qty > 300 && !photo) s -= 10; }
  r.push({ n: '數位昇華', s, w });
  r.sort((x, y) => y.s - x.s);
  const fix = [];
  if (dpi < 150) fix.push(`解析度只有約 ${N(dpi)} dpi，印 ${o.cm} 公分會糊。請提供向量檔，或寬度至少 ${N(o.cm / 2.54 * 300)} 像素的圖。`);
  else if (dpi < 250) fix.push(`解析度約 ${N(dpi)} dpi，可以打樣，細節會軟。有向量檔更好。`);
  if (mm < .5 && !photo) fix.push(`最細的筆畫約 ${mm.toFixed(1)} 公釐，網版容易斷線，建議加粗到 0.5 公釐以上。`);
  if (a.bg) fix.push('圖檔有底色，已先當成透明處理。如果底色也要印，請另外告知。');
  if (a.cover > .55) fix.push('大面積滿墨會影響透氣，運動服可以考慮挖空或改用昇華。');
  return { r, fix, dpi, mm, screens, photo, dark };
}
const FAB = [['#ffffff', '白'], ['#1c1c1e', '黑'], ['#1b2a4a', '深藍'], ['#d8232a', '紅'], ['#a3a6aa', '灰']];
function tee(cv, fabric, art, cm, artH) {
  const W = cv.width = 720, H = cv.height = 640, x = cv.getContext('2d'); x.clearRect(0, 0, W, H);
  x.save(); x.translate(W / 2 - 300, 8); x.scale(3, 2.95); const p = new Path2D(SHAPE.tee); x.shadowColor = '#0003'; x.shadowBlur = 24; x.shadowOffsetY = 10; x.fillStyle = fabric; x.fill(p); x.shadowColor = 'transparent';
  const dk = YP.lum(fabric) < .45; x.strokeStyle = dk ? '#ffffff30' : '#00000026'; x.lineWidth = .8; x.stroke(p);
  x.beginPath(); x.moveTo(70, 36); x.bezierCurveTo(84, 56, 116, 56, 130, 36); x.moveTo(52, 92); x.lineTo(56, 70); x.moveTo(148, 92); x.lineTo(144, 70); x.stroke(); x.restore();
  const w = cm / 52 * 288, h = Math.min(w * artH, 390); if (art) x.drawImage(art, W / 2 - (h / artH) / 2, 168, h / artH, h); // 衣身寬約 52 公分
}
function printTool(el) {
  el.innerHTML = `<div class="cols"><div class="pane"><h4>選一張圖，或放自己的圖</h4><div class="chips">${ART.map((a, i) => `<button type="button" data-a="${i}" aria-pressed="${!i}">${a.name}</button>`).join('')}<button type="button" class="up">上傳圖檔</button><input type="file" id="pt-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></div><canvas class="teecv" role="img" aria-label="印在衣服上的預覽"></canvas><label class="f" for="pt-cm">印製寬度 <b class="cmv"></b><input type="range" id="pt-cm" min="6" max="38" value="28"></label><div class="grid2"><label class="f" for="pt-qty">件數<input type="number" id="pt-qty" min="1" max="100000" value="200" inputmode="numeric"></label><label class="f" for="pt-mat">布料<select id="pt-mat"><option value="c">棉或棉混紡</option><option value="p">聚酯排汗布</option></select></label></div><div class="chips" role="group" aria-label="布料顏色">${FAB.map((f, i) => `<button type="button" data-f="${f[0]}" aria-pressed="${i === 1}">${f[1]}</button>`).join('')}</div><p class="note">圖片只在你的瀏覽器裡分析，不會上傳。</p></div><div class="pane"><div class="res" aria-live="polite"></div></div></div>`;
  const $ = s => el.querySelector(s), o = { cm: 28, qty: 200, poly: false, fabric: '#1c1c1e' }; let a, on = [], name = '';
  const paint = () => { tee($('.teecv'), o.fabric, plateCanvas(a, on), o.cm, a.H / a.W); };
  const draw = () => {
    $('.cmv').textContent = o.cm + ' 公分'; const j = judge(a, o), hex = p => '#' + p.rgb.map(v => v.toString(16).padStart(2, '0')).join('');
    $('.res').innerHTML = `<div class="kpis"><div><b>${j.photo ? '全彩' : a.plates.length + ' 色'}</b>${j.photo ? '偵測到漸層或照片' : `主色${j.dark ? '，另加白墊底' : ''}`}</div><div><b>${a.vector ? '向量' : N(j.dpi) + ' dpi'}</b>${a.vector ? '放大不會糊' : `印 ${o.cm} 公分時`}</div><div><b>${j.photo ? '不適用' : (a.thinPx < 2 ? '&lt; ' : '') + Math.max(.1, j.mm).toFixed(1) + ' mm'}</b>最細筆畫</div></div><h4>建議印法</h4><div class="methods">${j.r.map((m, i) => `<div class="${i ? '' : 'best'}"><b><span>${m.n}</span><span>${i ? (m.s < 30 ? '不建議' : '可行') : '首選'}</span></b><div class="bar"><i style="width:${Math.max(4, Math.min(100, m.s))}%"></i></div><p>${m.w.join('；')}。</p></div>`).join('')}</div>${j.photo ? '' : `<div class="sec"><h4>分色版，點一下可以開關</h4><div class="plates">${a.plates.map((p, i) => `<button type="button" data-p="${i}" aria-pressed="${on.includes(p)}"><span></span><i style="background:${hex(p)}"></i>${hex(p)}<br>${Math.round(p.share * 100)}%</button>`).join('')}</div></div>`}<div class="sec"><h4>送印前要處理</h4>${j.fix.length ? `<ul>${j.fix.map(f => `<li>${f}</li>`).join('')}</ul>` : '<p style="margin:0">沒有發現問題，可以進打樣。</p>'}</div><div class="acts"><button type="button" class="go">複製檢查結果</button></div><p class="note">門檻用業界常見的經驗值（50 件、0.5 公釐、150 dpi），不是宇儷的標準。正式版要換成廠內師傅的數字。</p>`;
    el.querySelectorAll('[data-p]').forEach(b => { const p = a.plates[b.dataset.p], c = plateCanvas(a, [p], () => [20, 20, 20]); b.firstChild.append(c); b.onclick = () => { on = on.includes(p) ? on.filter(q => q !== p) : [...on, p]; b.setAttribute('aria-pressed', on.includes(p)); paint(); }; });
    $('.go').onclick = e => copy(e.currentTarget, [`印花檢查：${name}`, `印製寬度 ${o.cm} 公分，${o.qty} 件，${o.poly ? '聚酯' : '棉'}`, `顏色：${j.photo ? '全彩或漸層' : a.plates.map(hex).join('、')}`, `首選：${j.r[0].n}（${j.r[0].w.join('；')}）`, ...j.fix.map(f => '注意：' + f)].join('\n'), el);
    paint();
  };
  const use = async (src, nm, vector) => { const im = await load(src); const nw = im.naturalWidth || 600, nh = im.naturalHeight || 600, first = analyse(im, nw); if (!first.inkN) throw 0;
    // 裁掉四周留白，印製寬度才是圖案本身的寬度
    const [bx, by, bw, bh] = first.box, c = document.createElement('canvas'), k = Math.min(1, 1600 / (nw * bw)); c.width = Math.max(1, Math.round(nw * bw * k)); c.height = Math.max(1, Math.round(nh * bh * k)); c.getContext('2d').drawImage(im, bx * nw, by * nh, bw * nw, bh * nh, 0, 0, c.width, c.height);
    a = analyse(c, nw * bw); a.bg = a.bg || first.bg; a.vector = vector; if (!a.inkN) throw 0; on = [...a.plates]; name = nm; draw(); };
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { el.querySelectorAll('[data-a]').forEach(q => q.setAttribute('aria-pressed', q === b)); const A = ART[b.dataset.a]; use(svgURI(A.svg), A.name, true); });
  $('.up').onclick = () => $('#pt-file').click();
  $('#pt-file').onchange = async e => { const f = e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f); try { await use(u, f.name, /svg/.test(f.type)); el.querySelectorAll('[data-a]').forEach(q => q.setAttribute('aria-pressed', false)); } catch { $('.res').innerHTML = '<h3 role="alert">這個檔案讀不出圖案</h3><p>請換 PNG、JPG 或 SVG，或先點左邊的示範圖。</p>'; } URL.revokeObjectURL(u); e.target.value = ''; };
  $('#pt-cm').oninput = e => { o.cm = +e.target.value; draw(); };
  $('#pt-qty').oninput = e => { o.qty = Math.max(1, +e.target.value || 1); draw(); };
  $('#pt-mat').onchange = e => { o.poly = e.target.value === 'p'; draw(); };
  el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { o.fabric = b.dataset.f; el.querySelectorAll('[data-f]').forEach(q => q.setAttribute('aria-pressed', q === b)); draw(); });
  window.YPRINT = { pick: i => el.querySelector(`[data-a="${i}"]`)?.click() };
  use(svgURI(ART[0].svg), ART[0].name, true);
}

/* ---------- 3. 標案 ---------- */
const TENDER = `採購標的：短袖運動上衣 12,000 件，分四種尺寸
布料成分：聚酯纖維 90% 以上，重量 150 g/m² 正負 5%
色牢度應符合 CNS 1494，並檢附 TAF 認可實驗室出具之檢驗報告
廠商應於簽約後 10 日內提送樣品 3 件，經確認後始得量產
履約期限：樣品確認後 60 日曆天內完成交貨
產品須為臺灣製造，不得使用大陸地區製品
投標廠商應檢附近五年內同類服裝承攬實績證明
投標廠商應檢附納稅證明及信用證明
預算金額：新臺幣 5,400,000 元，履約保證金為契約價金 5%
驗收時每批抽驗 1%，不合格者應於 15 日內退換
逾期每日按契約價金千分之一計罰違約金`;
const EVI = {
  產地: '官網寫明台灣在地製造，有五股廠。投標時要附正式產地證明。', 廠商實績: '官網列有 2020 年國防部五件式運動服、2022 年國防部防寒夾克。請調出契約與驗收證明。',
  樣品: '指定一位窗口，把送樣日排進行事曆。', 檢驗標準: '先確認布廠有沒有現成報告，沒有就要預留送驗時間。', 資格文件: '每次投標都會用到，建議做成固定資料夾並標到期日。',
  押標金與保證金: '請財務確認金額與繳交方式。', 逾期罰則: '罰款逐日累計，交期要留緩衝。', 驗收: '出貨前先照同樣比例自驗一次。', 布料規格: '請布廠報價時一併回覆規格與允差。', 數量: '確認尺寸配比由誰提供、何時提供。', 交貨期限: '先問清楚從哪一天起算。'
};
const ST = { site: ['said', '官網有紀錄'], doc: ['', '要備文件'], ask: ['', '要問布廠'], cap: ['', '要排產能'], risk: ['miss', '風險'] };
function tender(el) {
  el.innerHTML = `<div class="cols"><div class="pane"><h4><label for="td-in">貼上標案的規格或契約條款</label></h4><textarea id="td-in" style="min-height:420px"></textarea><div class="chips"><button type="button" class="ex">放回範例</button><button type="button" class="cl">清空</button></div><p class="note">範例條款是自編的，不是真實標案。這個示範用規則拆句，文字只留在瀏覽器裡。</p></div><div class="pane" aria-live="polite"><div class="out"></div><div class="acts"><button type="button" class="go">複製備標清單</button></div></div></div>`;
  const ta = el.querySelector('textarea'), out = el.querySelector('.out'); let r;
  const draw = () => {
    r = YP.parseTender(ta.value); const f = r.facts, k = [];
    if (f.qty) k.push([N(f.qty) + ' ' + f.unit, '採購數量']);
    if (f.perDay) k.push([N(f.perDay) + ' ' + f.unit, `平均每${f.work ? '工作' : ''}天要完成，約占官網年產能日均的 ${Math.max(1, Math.round(f.load * 100))}%`]);
    if (f.penalty && f.amount) k.push([N(f.amount * f.penalty) + ' 元', '每逾期一天的罰款']);
    out.innerHTML = r.items.length ? `${k.length ? `<div class="kpis">${k.map(x => `<div><b>${x[0]}</b>${x[1]}</div>`).join('')}</div>` : ''}<h3>拆出 ${r.items.length} 條要處理的事</h3><ul class="clauses">${r.items.map(i => `<li><div class="hd"><span>${i.cat}</span><span class="tag ${ST[i.kind][0]}">${ST[i.kind][1]}</span></div><q>${esc(i.text)}</q><div>${EVI[i.cat]}</div></li>`).join('')}</ul>${r.missing.length ? `<div class="sec"><h4>這份文字沒寫到，要回頭查</h4><p style="margin:0">${r.missing.join('、')}</p></div>` : ''}` : '<h3>還沒有可以拆解的條款</h3><p>貼上規格書裡的幾行字試試看，例如數量、交期或檢驗標準。</p>';
  };
  ta.addEventListener('input', draw);
  el.querySelector('.ex').onclick = () => { ta.value = TENDER; draw(); };
  el.querySelector('.cl').onclick = () => { ta.value = ''; draw(); ta.focus(); };
  el.querySelector('.go').onclick = e => copy(e.currentTarget, r.items.map(i => `[ ] ${i.cat}：${i.text}\n    ${EVI[i.cat]}`).concat(r.missing.length ? '未寫明：' + r.missing.join('、') : []).join('\n'), el);
  ta.value = TENDER; draw();
}
document.querySelectorAll('[data-tool]').forEach(el => ({ brief, print: printTool, tender }[el.dataset.tool])(el));
}
