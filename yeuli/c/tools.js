/* 印花檢查工具。全部在瀏覽器裡計算：不上傳、不送出、不儲存。
   <div data-printcheck></div>。判斷規則在 parse.js 的 YP.judgePrint，這裡只負責量圖與畫面。 */
{
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = n => Math.round(n).toLocaleString('en-US');
const isEn = () => document.documentElement.lang === 'en';
const T = (zh, en) => isEn() ? en : zh;
const ART = window.YART || [];
const svgURI = inner => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">${inner}</svg>`);
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const lab = (r, g, b) => { const f = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, h = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; r = f(r); g = f(g); b = f(b); const x = h((.4124 * r + .3576 * g + .1805 * b) / .9505), y = h(.2126 * r + .7152 * g + .0722 * b), z = h((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* ---------- 量圖：主色、漸層、最細筆畫、覆蓋率 ---------- */
function analyse(img, natW, bgIn) {
  const W = 700, H = Math.max(1, Math.round(W * img.height / img.width)), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, n = W * H, ink = new Uint8Array(n);
  let clear = 0; for (let i = 0; i < n; i++) if (d[i * 4 + 3] < 40) clear++;
  const at = i => lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  // 底色只在第一次（未裁切）判斷：四個角同色才算。裁切後沿用同一個底色，避免把圖案本身當成底
  let bg = null, bgRGB = null;
  if (bgIn !== undefined) { if (bgIn) { bg = bgIn.lab; bgRGB = bgIn.rgb; } }
  else if (clear / n < .02) { const cs = [0, W - 1, n - W, n - 1].map(at); if (cs.every(k => dE(k, cs[0]) < 8)) { bg = cs[0]; bgRGB = [d[0], d[1], d[2]]; } }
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
  const ends = mean.map((m, k) => m && { k, m }).filter(Boolean); if (bg) ends.push({ k: -1, m: bgRGB });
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
  return { W, H, id, plates, tone, thinPx: thin, natW, bg: !!bg, bgRef: bg ? { lab: bg, rgb: bgRGB } : null, cover: inkN / n, inkN, box: [x0 / W, y0 / H, (x1 - x0 + 1) / W, (y1 - y0 + 1) / H] };
}
const plateCanvas = (a, on, colorOf) => { const c = document.createElement('canvas'); c.width = a.W; c.height = a.H; const x = c.getContext('2d'), im = x.createImageData(a.W, a.H), o = im.data; const map = {}; on.forEach(p => map[p.k] = colorOf ? colorOf(p) : p.rgb); for (let i = 0; i < a.id.length; i++) { const r = a.id[i] >= 0 && map[a.id[i]]; if (r) { o[i * 4] = r[0]; o[i * 4 + 1] = r[1]; o[i * 4 + 2] = r[2]; o[i * 4 + 3] = 255; } } x.putImageData(im, 0, 0); return c; };
const hexOf = p => '#' + p.rgb.map(v => v.toString(16).padStart(2, '0')).join('');

/* ---------- 預覽：一件平放的短袖上衣，胸前放圖並標出印製寬度 ---------- */
const TEE = 'M74 34C86 48 114 48 126 34L150 44 188 84 164 106 148 92 148 204 52 204 52 92 36 106 12 84 50 44Z';
function tee(cv, fabric, art, cm, artH) {
  const W = cv.width = 720, H = cv.height = 600, x = cv.getContext('2d'), dk = YP.lum(fabric) < .45, lineC = dk ? '255,255,255' : '16,20,19';
  x.clearRect(0, 0, W, H);
  x.save(); x.translate(60, -6); x.scale(3, 2.86);
  const p = new Path2D(TEE);
  x.shadowColor = 'rgba(16,20,19,.28)'; x.shadowBlur = 26; x.shadowOffsetY = 12; x.fillStyle = fabric; x.fill(p); x.shadowColor = 'transparent';
  x.save(); x.clip(p);
  const g = x.createLinearGradient(52, 0, 148, 0); g.addColorStop(0, 'rgba(0,0,0,.16)'); g.addColorStop(.22, 'rgba(0,0,0,0)'); g.addColorStop(.78, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.16)'); x.fillStyle = g; x.fillRect(52, 40, 96, 170);
  x.fillStyle = 'rgba(0,0,0,.12)'; x.fill(new Path2D('M12 84L36 106 52 92 50 60ZM188 84L164 106 148 92 150 60Z'));
  x.restore();
  x.lineWidth = .7; x.strokeStyle = `rgba(${lineC},${dk ? .22 : .2})`; x.stroke(p);
  x.lineWidth = 4.2; x.strokeStyle = dk ? 'rgba(255,255,255,.1)' : 'rgba(16,20,19,.09)'; x.stroke(new Path2D('M72.5 35.5C85 52 115 52 127.5 35.5'));
  x.lineWidth = .6; x.strokeStyle = `rgba(${lineC},.3)`; x.setLineDash([2, 1.6]);
  x.stroke(new Path2D('M70 37C83 57 117 57 130 37M16.5 80L40.5 102M183.5 80L159.5 102M52 198H148M51 56Q55 76 52 92M149 56Q145 76 148 92'));
  x.setLineDash([]); x.restore();
  const s = 288 / 52, w = cm * s, h = Math.min(w * artH, 372), aw = h / artH, ax = W / 2 - aw / 2, ay = 158;
  if (art) x.drawImage(art, ax, ay, aw, h);
  // 尺寸線
  const y = Math.min(ay + h + 24, 548); x.strokeStyle = x.fillStyle = `rgba(${lineC},.86)`; x.lineWidth = 2.5;
  x.beginPath(); x.moveTo(W / 2 - w / 2, y); x.lineTo(W / 2 + w / 2, y); x.moveTo(W / 2 - w / 2, y - 8); x.lineTo(W / 2 - w / 2, y + 8); x.moveTo(W / 2 + w / 2, y - 8); x.lineTo(W / 2 + w / 2, y + 8); x.stroke();
  x.font = '500 31px "IBM Plex Mono",ui-monospace,monospace'; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillText(cm + ' cm', W / 2, y + 12);
}

const FAB = [['#ffffff', '白', 'White'], ['#1c1c1e', '黑', 'Black'], ['#1b2a4a', '深藍', 'Navy'], ['#d8232a', '紅', 'Red'], ['#a3a6aa', '灰', 'Grey']];
const STATUS = { best: ['首選', 'Best fit'], ok: ['可行', 'Workable'], no: ['不建議', 'Not advised'] };
const lc = s => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;

function printCheck(el) {
  const o = { cm: 28, qty: 200, poly: true, fabric: '#1c1c1e' }, st = { art: 0, name: '', file: '', a: null, on: [], err: false };
  const $ = s => el.querySelector(s);
  const input = () => { const j = st.a, mm = j.thinPx / j.W * o.cm * 10, photo = j.tone > .22 || j.plates.length >= 10; return { colors: j.plates.length, whites: j.plates.filter(p => YP.isWhiteInk(p.rgb)).length, photo, thinMm: mm, dpi: j.vector ? Infinity : j.natW / (o.cm / 2.54), cover: j.cover, hasBg: j.bg }; };
  const artName = () => st.file || T(ART[st.art].name.zh, ART[st.art].name.en);
  const paint = () => st.a && tee($('.pc-tee'), o.fabric, plateCanvas(st.a, st.on), o.cm, st.a.H / st.a.W);

  function build() {
    el.innerHTML = `<div class="pc-in"><div class="pc-ctl"><div class="pc-stick">
<h3 class="pc-step"><b>1</b>${T('選一張示範圖，或上傳自己的圖', 'Pick a sample or upload your artwork')}</h3>
<div class="pc-arts" role="group" aria-label="${T('示範圖', 'Sample artwork')}">${ART.map((a, i) => `<button type="button" data-a="${i}" aria-pressed="${!st.file && st.art === i}"><svg viewBox="0 0 600 600" aria-hidden="true">${a.svg.replace(/id="(\w+)"/g, `id="$1t${i}"`).replace(/url\(#(\w+)\)/g, `url(#$1t${i})`)}</svg><span>${T(a.name.zh, a.name.en)}</span></button>`).join('')}</div>
<div class="pc-up"><button type="button" class="btn line pc-upbtn"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 14V3M5.5 7.5L10 3l4.5 4.5M3 17h14" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>${T('上傳圖檔', 'Upload a file')}</button><span class="pc-hint">${T('PNG、JPG、SVG。圖片只在瀏覽器內分析，不會上傳。', 'PNG, JPG or SVG. Analysed in your browser; nothing is uploaded.')}</span><input type="file" id="pc-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden></div>
<div class="pc-view"><canvas class="pc-tee" role="img" aria-label="${T('圖案印在上衣胸前的預覽', 'Preview of the artwork on the chest of a tee')}"></canvas><span class="pc-cap"></span></div>
<h3 class="pc-step"><b>2</b>${T('印製條件', 'Print conditions')}</h3>
<label class="pc-f" for="pc-cm"><span>${T('印製寬度', 'Print width')} <output class="pc-cmv"></output></span><input type="range" id="pc-cm" min="6" max="38" value="${o.cm}"></label>
<div class="pc-two"><label class="pc-f" for="pc-qty"><span>${T('件數', 'Quantity')}</span><input type="number" id="pc-qty" min="1" max="1000000" value="${o.qty}" inputmode="numeric"></label>
<label class="pc-f" for="pc-mat"><span>${T('布料', 'Fabric')}</span><select id="pc-mat"><option value="p"${o.poly ? ' selected' : ''}>${T('聚酯纖維（排汗布）', 'Polyester')}</option><option value="c"${o.poly ? '' : ' selected'}>${T('棉或棉混紡', 'Cotton or cotton blend')}</option></select></label></div>
<div class="pc-f"><span id="pc-fl">${T('布料顏色', 'Fabric colour')}</span><div class="pc-fab" role="group" aria-labelledby="pc-fl">${FAB.map(f => `<button type="button" data-f="${f[0]}" aria-pressed="${f[0] === o.fabric}"><i style="background:${f[0]}"></i>${T(f[1], f[2])}</button>`).join('')}</div></div>
</div></div>
<div class="pc-basis"><h3>${T('判讀依據', 'How the reading is made')}<small>${T('一般經驗值', 'general rules of thumb')}</small></h3>
<dl><div><dt>50 ${T('件', 'pcs')}</dt><dd>${T('少於 50 件，網版每件分攤的製版成本偏高。', 'Below 50 pieces, the screen set-up cost per piece runs high.')}</dd></div>
<div><dt>0.5 mm</dt><dd>${T('筆畫細於 0.5 公釐，印在布上容易斷。', 'Strokes finer than 0.5 mm can break up on fabric.')}</dd></div>
<div><dt>150 dpi</dt><dd>${T('低於 150 dpi，印出來會模糊。', 'Below 150 dpi the print turns soft.')}</dd></div></dl></div>
</div><div class="pc-out" aria-live="polite"></div>`;
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => pick(+b.dataset.a));
    $('.pc-upbtn').onclick = () => $('#pc-file').click();
    $('#pc-file').onchange = async e => { const f = e.target.files[0]; if (!f) return; const u = URL.createObjectURL(f); try { await use(u, /svg/.test(f.type)); st.file = f.name; st.err = false; } catch { st.err = true; } URL.revokeObjectURL(u); e.target.value = ''; marks(); draw(); };
    $('#pc-cm').oninput = e => { o.cm = +e.target.value; draw(); };
    $('#pc-qty').oninput = e => { o.qty = Math.min(1e6, Math.max(1, Math.floor(+e.target.value) || 1)); draw(); };
    $('#pc-mat').onchange = e => { o.poly = e.target.value === 'p'; draw(); };
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { o.fabric = b.dataset.f; marks(); draw(); });
  }
  const marks = () => { el.querySelectorAll('[data-a]').forEach(b => b.setAttribute('aria-pressed', !st.file && +b.dataset.a === st.art)); el.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === o.fabric)); };

  function summary(j, i) {
    const fab = FAB.find(f => f[0] === o.fabric), zh = [], en = [];
    zh.push(`印花檢查：${artName()}`, `條件：印製寬度 ${o.cm} 公分，${N(o.qty)} 件，${o.poly ? '聚酯纖維' : '棉或棉混紡'}，${fab[1]}色布`);
    en.push(`Print check: ${artName()}`, `Conditions: ${o.cm} cm wide, ${N(o.qty)} pcs, ${o.poly ? 'polyester' : 'cotton or cotton blend'}, ${fab[2].toLowerCase()} fabric`);
    zh.push(`圖檔：${j.photo ? '全彩或漸層' : `${j.inks} 色${j.dark ? '，另加 1 版白墊底' : ''}`}；${i.dpi === Infinity ? '向量檔' : `約 ${N(i.dpi)} dpi`}`);
    en.push(`Artwork: ${j.photo ? 'full colour or gradient' : `${j.inks} colour${j.inks === 1 ? '' : 's'}${j.dark ? ' plus a white underbase' : ''}`}; ${i.dpi === Infinity ? 'vector' : `about ${N(i.dpi)} dpi`}`);
    zh.push(`初步建議印法：${j.best.name.zh}（${j.best.why.map(w => w.zh).join('；')}）`);
    en.push(`Suggested method: ${j.best.name.en} (${j.best.why.map((w, k) => k ? lc(w.en) : w.en).join('; ')})`);
    j.prep.forEach(p => { zh.push('送印前：' + p.zh); en.push('Before printing: ' + p.en); });
    return isEn() ? en.join('\n') : zh.join('\n');
  }

  function draw() {
    const out = $('.pc-out'); $('.pc-cmv').textContent = o.cm + ' cm';
    if (st.err || !st.a) { out.innerHTML = `<div class="pc-err" role="alert"><h3>${T('這個檔案讀不出圖案', 'We could not read artwork from this file')}</h3><p>${T('請換成 PNG、JPG 或 SVG，或先點一張示範圖。', 'Try a PNG, JPG or SVG, or pick one of the samples.')}</p></div>`; return; }
    const a = st.a, i = input(), j = YP.judgePrint(i, o), pl = YP.plateList(a.plates.map(p => p.rgb), j);
    $('.pc-cap').textContent = artName();
    const k1 = j.photo ? [T('全彩', 'Full colour'), T('偵測到漸層或連續色調', 'Gradient or continuous tone detected')] : [T(`${j.inks} 色`, `${j.inks} colour${j.inks === 1 ? '' : 's'}`), j.dark ? T('深色布另加 1 版白墊底', 'plus a white underbase on dark fabric') : j.white && i.whites && j.inks ? T('白色部分留布色', 'white areas left unprinted') : T('平塗主色', 'solid spot colours')];
    const k2 = i.dpi === Infinity ? [T('向量', 'Vector'), T('放大不會模糊', 'scales without blur')] : [N(i.dpi) + ' dpi', T(`印 ${o.cm} 公分寬時`, `at ${o.cm} cm wide`)];
    const k3 = j.photo ? ['—', T('漸層圖不量筆畫', 'not measured for gradients')] : [(a.thinPx < 2 ? '< ' : '') + Math.max(.1, i.thinMm).toFixed(1) + ' mm', T('最細筆畫', 'finest stroke')];
    out.innerHTML = `<div class="pc-kpis">${[[T('顏色', 'Colours'), k1], [T('解析度', 'Resolution'), k2], [T('細節', 'Detail'), k3]].map(([h, k]) => `<div><span>${h}</span><b>${k[0]}</b><small>${k[1]}</small></div>`).join('')}</div>
<h3 class="pc-h">${T('三種印法比較', 'The three methods compared')}<small>${T('依目前的布料、底色與件數', 'for the fabric, colour and quantity selected')}</small></h3>
<ol class="pc-methods">${j.methods.map(m => `<li class="${m.status}"><div class="pc-mh"><b>${T(m.name.zh, m.name.en)}</b><span class="pc-tag">${T(...STATUS[m.status])}</span></div><div class="pc-bar" aria-hidden="true"><i style="width:${Math.max(3, Math.min(100, m.score))}%"></i></div><p>${esc(isEn() ? m.why.map((w, k) => k ? lc(w.en) : w.en).join('; ') + '.' : m.why.map(w => w.zh).join('；') + '。')}</p></li>`).join('')}</ol>
${j.photo ? `<h3 class="pc-h">${T('分色版', 'Colour separations')}</h3><p class="pc-sep">${T('漸層或照片不拆成平塗色版：數位印法直接全彩輸出，傳統網版則要另做網點分色，版數依分色而定。', 'Gradients and photos are not split into flat spot plates. The digital methods print them in full colour; screen print needs a halftone separation, which sets the screen count.')}</p>` : `<h3 class="pc-h">${T('分色版', 'Colour separations')}<small>${pl.count ? T(`傳統網版共 ${pl.count} 版${pl.list.length > pl.count ? '（白色留布色，不計）' : ''}，`, `${pl.count} screen${pl.count === 1 ? '' : 's'} for screen print${pl.list.length > pl.count ? ' (white is left as fabric and not counted)' : ''}; `) : ''}${T('點色版可以開關', 'tap a plate to switch it on or off')}</small></h3><div class="pc-plates">${pl.list.map(q => { const p = a.plates[q.i]; return q.kind === 'base' ? `<div class="pc-plate base" data-base><span></span><i style="background:#f6f6f2"></i><em>${T('白墊底', 'Underbase')}</em><small>${T('最先印，墊在各色下面', 'printed first, under every colour')}</small></div>` : q.kind === 'fabric' ? `<div class="pc-plate leave" data-skip="${q.i}"><span></span><i style="background:${hexOf(p)}"></i><em>${hexOf(p).toUpperCase()}</em><small>${T('留布色，不製版', 'fabric shows, no screen')}</small></div>` : `<button type="button" class="pc-plate" data-p="${q.i}" aria-pressed="${st.on.includes(p)}" aria-label="${T('色版', 'Plate')} ${hexOf(p)}"><span></span><i style="background:${hexOf(p)}"></i><em>${hexOf(p).toUpperCase()}</em><small>${Math.max(1, Math.round(p.share * 100))}%</small></button>`; }).join('')}</div>`}
<h3 class="pc-h">${T('送印前要處理', 'Before printing')}<small>${T('依首選印法：', 'for the best-fit method: ')}${T(j.best.name.zh, j.best.name.en)}</small></h3>
${j.prep.length ? `<ul class="pc-prep">${j.prep.map(p => `<li>${esc(T(p.zh, p.en))}</li>`).join('')}</ul>` : `<p class="pc-clear">${T('沒有發現需要修改的地方，可以進打樣。', 'Nothing needs changing. The artwork is ready for sampling.')}</p>`}
<div class="pc-acts"><button type="button" class="btn spot pc-send">${T('帶入詢價單', 'Add to enquiry')}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5.5L15.5 10 11 14.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button><button type="button" class="btn line pc-copy">${T('複製檢查結果', 'Copy the result')}</button></div>
<p class="pc-note">${T('結果為自動初步判讀<span class="th">，採用一般經驗值（50 件、0.5 公釐、150 dpi）</span>，實際以打樣與業務確認為準。', 'This is an automatic first reading<span class="th"> based on general rules of thumb (50 pcs, 0.5 mm, 150 dpi)</span>. Sampling and our sales team have the final word.')}</p>`;
    el.querySelectorAll('[data-p]').forEach(b => { const p = a.plates[b.dataset.p]; b.firstElementChild.append(plateCanvas(a, [p], () => [16, 20, 19])); b.onclick = () => { st.on = st.on.includes(p) ? st.on.filter(q => q !== p) : [...st.on, p]; b.setAttribute('aria-pressed', st.on.includes(p)); paint(); }; });
    el.querySelectorAll('[data-skip]').forEach(b => b.firstElementChild.append(plateCanvas(a, [a.plates[b.dataset.skip]], () => [16, 20, 19])));
    el.querySelectorAll('[data-base]').forEach(b => b.firstElementChild.append(plateCanvas(a, a.plates, () => [246, 246, 242])));
    $('.pc-send').onclick = () => document.dispatchEvent(new CustomEvent('yl:enquiry', { detail: { method: j.best.id, qty: o.qty, note: summary(j, i), file: st.file || '', source: T('印花檢查', 'print check') } }));
    $('.pc-copy').onclick = async e => { const b = e.currentTarget, old = b.textContent, text = summary(j, i); try { await navigator.clipboard.writeText(text); b.textContent = T('已複製', 'Copied'); } catch { let t = el.querySelector('.pc-copybox'); if (!t) { t = document.createElement('textarea'); t.className = 'pc-copybox'; t.setAttribute('aria-label', T('請手動複製', 'Copy manually')); b.parentElement.after(t); } t.value = text; t.focus(); t.select(); b.textContent = T('請手動複製下方文字', 'Copy the text below'); } setTimeout(() => b.textContent = old, 2200); };
    paint(); fit();
  }
  // 兩欄等高：結果比左欄長得多時，左欄底部放「判讀依據」；差不多長時收起來（門檻改寫在結果最後一行），剩下的差距由預覽區吸收
  function fit() {
    el.classList.add('no-basis', 'measure');
    const gap = $('.pc-out').offsetHeight - $('.pc-in').offsetHeight, two = getComputedStyle(el).gridTemplateColumns.split(' ').length > 1;
    el.classList.remove('measure'); el.classList.toggle('no-basis', !two || gap < 110);
  }
  addEventListener('resize', () => st.a && !st.err && fit());
  async function use(src, vector) {
    const im = await load(src), nw = im.naturalWidth || 600, nh = im.naturalHeight || 600, first = analyse(im, nw); if (!first.inkN) throw 0;
    // 裁掉四周留白，印製寬度才是圖案本身的寬度
    const [bx, by, bw, bh] = first.box, c = document.createElement('canvas'), k = Math.min(1, 1600 / (nw * bw)); c.width = Math.max(1, Math.round(nw * bw * k)); c.height = Math.max(1, Math.round(nh * bh * k)); c.getContext('2d').drawImage(im, bx * nw, by * nh, bw * nw, bh * nh, 0, 0, c.width, c.height);
    const a = analyse(c, nw * bw, first.bgRef); if (!a.inkN) throw 0; a.vector = vector; st.a = a; st.on = [...a.plates];
  }
  async function pick(i) { st.art = i; st.file = ''; st.err = false; try { await use(svgURI(ART[i].svg), true); } catch { st.err = true; } marks(); draw(); }
  document.addEventListener('yl:lang', () => { build(); draw(); });
  build(); pick(0);
  // 字型載入後重畫一次預覽，尺寸線的數字才會用對字型
  document.fonts && document.fonts.ready.then(paint);
}
document.querySelectorAll('[data-printcheck]').forEach(printCheck);
}
