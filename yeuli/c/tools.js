/* 印花檢查工具。全部在瀏覽器裡計算：不上傳、不送出、不儲存。
   <div data-printcheck></div>。判斷規則在 parse.js 的 YP.judgePrint，這裡只負責量圖與畫面。 */
{
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = n => Math.round(n).toLocaleString('en-US');
const isEn = () => document.documentElement.lang === 'en';
const T = (zh, en) => isEn() ? en : zh;
const ART = window.YART || [];
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const lab = (r, g, b) => { const f = v => (v /= 255) > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92, h = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; r = f(r); g = f(g); b = f(b); const x = h((.4124 * r + .3576 * g + .1805 * b) / .9505), y = h(.2126 * r + .7152 * g + .0722 * b), z = h((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* ---------- 量圖：主色、漸層、最細筆畫、覆蓋率 ---------- */
/* src：圖或畫布；sw × sh：它的像素尺寸；natW：原圖在這個範圍的像素寬（算 dpi 用）；prev：第一次分析的結果（裁切後沿用底色與透明度判斷） */
function analyse(src, sw, sh, natW, prev, lossy) {
  // 不放大：小圖放大只會多出原本沒有的過渡色
  const [W, H] = YP.fitSize(sw, sh, 700, 490000), c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, n = W * H, ink = new Uint8Array(n);
  // 半透明：邊緣反鋸齒以外、成片的半透明像素（透明度和上下左右差不多）。有的話整片都算圖案，並在結果裡提醒
  let clear = 0, vis = 0, semi = 0;
  for (let i = 0; i < n; i++) { const al = d[i * 4 + 3]; if (al < 40) { clear++; continue; } vis++; if (al < 215 && i > W && i < n - W) { const q = i * 4 + 3; if (Math.abs(d[q - 4] - al) < 9 && Math.abs(d[q + 4] - al) < 9 && Math.abs(d[q - W * 4] - al) < 9 && Math.abs(d[q + W * 4] - al) < 9) semi++; } }
  const soft = prev ? prev.soft : vis > 0 && semi / vis > .02, aMin = soft ? 40 : 128;
  const at = i => lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  // 底色只在第一次（未裁切）判斷：四個角同色；或三個角同色、而且邊框七成以上是這個顏色（圖案剛好碰到一個角）。裁切後沿用同一個底色，避免把圖案本身當成底
  let bg = null, bgRGB = null;
  if (prev) { if (prev.bgRef) { bg = prev.bgRef.lab; bgRGB = prev.bgRef.rgb; } }
  else if (clear / n < .02) {
    const ci = [0, W - 1, n - W, n - 1], cs = ci.map(at), solid = ci.map(i => d[i * 4 + 3] > 215);
    for (let t = 0; t < 4 && !bg; t++) {
      if (!solid[t]) continue;
      const same = cs.filter((k, q) => solid[q] && dE(k, cs[t]) < 8).length; if (same < 3) continue;
      let hit = 0, all = 0; const edge = i => { all++; if (d[i * 4 + 3] > 215 && dE(at(i), cs[t]) < 8) hit++; };
      for (let q = 0; q < W; q++) { edge(q); edge(n - W + q); } for (let y = 1; y < H - 1; y++) { edge(y * W); edge(y * W + W - 1); }
      if (same === 4 || hit / all > .7) { bg = cs[t]; bgRGB = [d[ci[t] * 4], d[ci[t] * 4 + 1], d[ci[t] * 4 + 2]]; }
    }
  }
  const L = new Array(n);
  let inkN = 0;
  for (let i = 0; i < n; i++) { if (d[i * 4 + 3] < aMin) continue; L[i] = at(i); if (bg && dE(L[i], bg) < 10) continue; ink[i] = 1; inkN++; }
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
  for (const e of ends) { if (e.k < 0 || inner[e.k] / sums[e.k][0] > .35) continue; for (const a of ends) for (const b of ends) { if (a === e || b === e || a === b) continue; const v = b.m.map((x, j) => x - a.m[j]), w = e.m.map((x, j) => x - a.m[j]), vv = v.reduce((t, x) => t + x * x, 0), u = v.reduce((t, x, j) => t + x * w[j], 0) / (vv || 1); if (u > .06 && u < .94 && Math.hypot(...w.map((x, j) => x - u * v[j])) < (lossy ? 45 : 22)) edgeTone.add(e.k); } }
  // 另一種過渡色：同一群裡混了好幾種邊緣（例如藍白交界和紅白交界的淡色湊成一群），整群的平均色不在任何兩色之間，上面那一關擋不到。
  // 改成逐點看：這一群的像素如果七成以上都夾在兩個不同顏色之間、顏色也介於那兩色，就是邊緣，不是一個顏色。細線壓在單一色塊上（兩側同色）不算
  if (tone < .22) for (const e of ends) {
    if (e.k < 0 || edgeTone.has(e.k) || !sums[e.k][0] || inner[e.k] / sums[e.k][0] > .35) continue;
    let hit = 0; const k = e.k, rgbOf = c => c >= 0 ? mean[c] : bgRGB;
    for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) {
      const i = y * W + q; if (id[i] !== k) continue; let ok = false;
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        let a = k, b = k;
        for (let t = 1; t <= 2 && a === k; t++) { const u = q + dx * t, v = y + dy * t; a = u < 0 || u >= W || v < 0 || v >= H ? -2 : id[u + v * W]; }
        for (let t = 1; t <= 2 && b === k; t++) { const u = q - dx * t, v = y - dy * t; b = u < 0 || u >= W || v < 0 || v >= H ? -2 : id[u + v * W]; }
        if (a === k || b === k || a === b || a === -2 || b === -2) continue; const A = rgbOf(a), B = rgbOf(b); if (!A || !B) continue;
        const p = i * 4, v = B.map((x, j) => x - A[j]), w = [d[p] - A[0], d[p + 1] - A[1], d[p + 2] - A[2]], vv = v.reduce((t, x) => t + x * x, 0), u = v.reduce((t, x, j) => t + x * w[j], 0) / (vv || 1);
        if (u > .04 && u < .96 && Math.hypot(...w.map((x, j) => x - u * v[j])) < (lossy ? 45 : 30)) { ok = true; break; }
      }
      if (ok) hit++;
    }
    if (hit / sums[k][0] >= .7) edgeTone.add(k);
  }
  if (tone < .22 && edgeTone.size && edgeTone.size < ends.filter(e => e.k >= 0).length) {
    // 過渡色的像素各自併回最接近的主色
    const keep = ends.filter(e => e.k >= 0 && !edgeTone.has(e.k)).map(e => e.k);
    for (let i = 0; i < n; i++) if (edgeTone.has(id[i])) { let bk = keep[0], bd = 1e9; for (const k of keep) { const e = dE(L[i], cen[k]); if (e < bd) { bd = e; bk = k; } } sums[id[i]][0]--; sums[bk][0]++; id[i] = bk; }
  }
  // 色版的顏色：平塗圖案取該色裡最常出現的原始色（和設計檔的色碼一致），找不到明顯的最常見色才用平均
  const cnt = new Map(), top = sums.map(() => [0, 0]);
  for (let i = 0; i < n; i++) if (id[i] >= 0) { const p = i * 4, key = id[i] * 16777216 + (d[p] << 16 | d[p + 1] << 8 | d[p + 2]), v = (cnt.get(key) || 0) + 1; cnt.set(key, v); if (v > top[id[i]][0]) top[id[i]] = [v, key % 16777216]; }
  const exact = k => sums[k][0] > 0 && top[k][0] / sums[k][0] > .4, colorOf = k => { const s = sums[k]; if (!s[0]) return [0, 0, 0]; const c = top[k][1]; return exact(k) ? [c >> 16, c >> 8 & 255, c & 255] : mean[k].map(Math.round); };
  const plates = sums.map((s, k) => ({ k, share: s[0] / inkN, rgb: colorOf(k), exact: exact(k) })).filter(p => p.share > .002).sort((a, b) => b.share - a.share);
  // 反鋸齒邊緣的混色像素併進旁邊的主色，分色版才乾淨
  const pure = new Uint8Array(n); for (let i = 0; i < n; i++) if (ink[i] && dE(L[i], cen[id[i]]) < 7) pure[i] = 1;
  if (tone < .22) { const src = id.slice(); for (let y = 2; y < H - 2; y++) for (let q = 2; q < W - 2; q++) { const i = y * W + q; if (!ink[i] || pure[i]) continue; let bk = -1, bd = 1e9; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const j = i + v * W + u; if (pure[j]) { const e = dE(L[i], cen[src[j]]) + (Math.abs(u) + Math.abs(v)) * 2; if (e < bd) { bd = e; bk = src[j]; } } } if (bk >= 0) id[i] = bk; } }
  // 圖案範圍：很淡的像素也算（比一個像素還細的線在這個尺寸下只剩一點點透明度），不然離主圖遠一點的髮絲線會被裁掉
  let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let i = 0; i < n; i++) if (ink[i] || (d[i * 4 + 3] >= 12 && d[i * 4 + 3] < aMin) || (bg && d[i * 4 + 3] >= aMin && L[i] && dE(L[i], bg) >= 5)) { const q = i % W, y = (i - q) / W; x0 = Math.min(x0, q); x1 = Math.max(x1, q); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { W, H, id, plates, cen, tone, natW, soft, aMin, bg: !!bg, bgRef: bg ? { lab: bg, rgb: bgRGB } : null, cover: inkN / n, inkN, box: [x0 / W, y0 / H, (x1 - x0 + 1) / W, (y1 - y0 + 1) / H] };
}

/* 最細筆畫，在高解析度的裁切圖上量（向量檔約 2,100 像素寬；點陣圖用原圖像素，不放大）。
   每個像素沿水平、垂直量同色的連續長度，取較窄的當作那一點的筆畫寬；水平與垂直差不多長時（斜線）改用斜向量到的寬度，45 度的線才不會被量粗四成。
   邊緣的反鋸齒像素用覆蓋率換算成不到一個像素的寬度。
   結果取兩種算法中較細的：(1) 最細的 0.15% 面積；(2) 「像一條線」的細部（沿著走向前後都還是差不多寬）累計長度超過圖寬約 1.2% 的最細寬度。
   (2) 讓大色塊旁的一條髮絲線不會被面積稀釋掉，尖角和圓弧頂端則不會被當成筆畫。
   回傳 { px, W }：筆畫寬（像素）與量測時的圖寬；漸層或照片不量，回傳 null */
function finest(c, a) {
  if (a.tone >= .22) return null;
  const W = c.width, H = c.height, n = W * H, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  // 透明度門檻放低：比一個像素還細的線（反鋸齒後很淡）也要量得到；寬度用覆蓋率算，不受門檻影響
  const cs = a.plates.map(p => a.cen[p.k]), rgbs = a.plates.map(p => p.rgb), bg = a.bgRef && a.bgRef.lab, bgRGB = a.bgRef && a.bgRef.rgb, aMin = Math.min(a.aMin, 48), tab = new Int8Array(262144).fill(-128), id = new Int8Array(n).fill(-1), pure = new Uint8Array(n);
  if (!cs.length) return null;
  for (let i = 0; i < n; i++) {
    const p = i * 4; if (d[p + 3] < aMin) continue;
    const key = (d[p] >> 2) << 12 | (d[p + 1] >> 2) << 6 | d[p + 2] >> 2; let v = tab[key];
    if (v === -128) { const l = lab((d[p] >> 2 << 2) + 2, (d[p + 1] >> 2 << 2) + 2, (d[p + 2] >> 2 << 2) + 2); if (bg && dE(l, bg) < 10) v = -1; else { let bi = 0, bd = 1e9; for (let k = 0; k < cs.length; k++) { const e = dE(l, cs[k]); if (e < bd) { bd = e; bi = k; } } v = bi | (bd < (a.lossy ? 14 : 8) ? 0 : 16); } tab[key] = v; }
    if (v >= 0) { id[i] = v & 15; pure[i] = v < 16 ? 1 : 0; }
  }
  // 很細的線在低解析度的分析圖上沒有一個像素是原色，色碼只能取平均（例如白線變成 #FBFCFD）。這裡畫面夠大，改取最常出現的原始色
  if (!a.lossy) a.plates.forEach((p, k) => {
    if (p.exact) return; const m = new Map(); let tot = 0, bv = 0, bc = 0;
    for (let i = 0; i < n; i++) if (id[i] === k && pure[i] && d[i * 4 + 3] > 250) { const q = i * 4, key = d[q] << 16 | d[q + 1] << 8 | d[q + 2], v = (m.get(key) || 0) + 1; m.set(key, v); tot++; if (v > bv) { bv = v; bc = key; } }
    let second = 0; m.forEach((v, key) => { if (key !== bc && v > second) second = v; }); // 反鋸齒的混色有很多種、各佔一點，原色只有一種
    if (bv >= 12 && (bv / tot > .4 || bv > second * 2.5)) { p.rgb = rgbs[k] = [bc >> 16, bc >> 8 & 255, bc & 255]; p.exact = true; }
  });
  /* 混色像素分兩種：
     夾在兩個不同顏色之間的是邊緣的反鋸齒，併進旁邊的主色；
     兩側是同一個顏色的，是比一個像素還細的線壓在色塊上（或壓在底色上），另外記成 LINE，照樣量寬度 */
  const LINE = 14, src = id.slice(), DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const side = (q, y, dx, dy) => { for (let t = 1; t <= 3; t++) { const u = q + dx * t, v = y + dy * t; if (u < 0 || u >= W || v < 0 || v >= H) return -2; const j = u + v * W; if (src[j] < 0) return -1; if (pure[j]) return src[j]; } return -2; };
  for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) {
    const i = y * W + q; if (src[i] < 0 || pure[i]) continue;
    let line = false, edge = false;
    for (const [dx, dy] of DIRS) { const s1 = side(q, y, dx, dy), s2 = side(q, y, -dx, -dy); if (s1 === -2 || s2 === -2) continue; if (s1 === s2) line = true; else edge = true; }
    // 壓縮過的圖（JPG）邊緣會有一圈雜訊，不能當成線；顏色也要和兩側明顯不同才算
    if (line && !edge) { let s0 = -2; for (const [dx, dy] of DIRS) { s0 = side(q, y, dx, dy); if (s0 !== -2 && s0 === side(q, y, -dx, -dy)) break; } const ref = s0 >= 0 ? cs[s0] : bg; if (!ref || dE(lab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]), ref) >= (a.lossy ? 30 : 18)) { id[i] = LINE; continue; } }
    let bk = -1, bd = 1e9; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const yy = y + v, qq = q + u; if (yy < 0 || yy >= H || qq < 0 || qq >= W) continue; const j = yy * W + qq; if (pure[j]) { const e = Math.abs(u) + Math.abs(v) + (src[j] === src[i] ? 0 : 1.5); if (e < bd) { bd = e; bk = src[j]; } } } if (bk >= 0) id[i] = bk;
  }
  const S2 = Math.SQRT2, ix = new Int32Array(Math.max(W, H));
  // 像素 i 裡，顏色 k 佔多少（0 到 1）。j 是邊界另一側的顏色，-1 代表沒有墨（透明或底色）
  const cov = (i, k, j) => {
    const p = i * 4, B = j >= 0 && j < rgbs.length ? rgbs[j] : j < 0 ? bgRGB : null; let C = rgbs[k];
    if (k === LINE && B) { // 細線的顏色：混色最靠近的主色；如果最靠近的就是底下那一色，改找方向最一致的另一色
      let best = -2; for (let q = 0; q < rgbs.length; q++) { if (q === j) continue; const R = rgbs[q], a0 = R[0] - B[0], a1 = R[1] - B[1], a2 = R[2] - B[2], b0 = d[p] - B[0], b1 = d[p + 1] - B[1], b2 = d[p + 2] - B[2], cs0 = (a0 * b0 + a1 * b1 + a2 * b2) / (Math.hypot(a0, a1, a2) * Math.hypot(b0, b1, b2) || 1); if (cs0 > best) { best = cs0; C = R; } }
      if (best < .5) return 1; // 找不到像樣的顏色（線的顏色不在主色裡）：整格算
    }
    if (!C) return 1; if (!B) return j < 0 ? d[p + 3] / 255 : 1;
    const v0 = C[0] - B[0], v1 = C[1] - B[1], v2 = C[2] - B[2], vv = v0 * v0 + v1 * v1 + v2 * v2; if (vv < 1) return 1;
    return Math.max(0, Math.min(1, ((d[p] - B[0]) * v0 + (d[p + 1] - B[1]) * v1 + (d[p + 2] - B[2]) * v2) / vv)) * (j < 0 ? d[p + 3] / 255 : 1);
  };
  /* key：每個像素屬於哪一類（-1 不算）。回傳每個像素的筆畫寬 wd 與走向 dr（0 直、1 橫、2 與 3 是兩條斜線） */
  const widths = key => {
    const hr = new Float32Array(n).fill(1e9), vr = new Float32Array(n).fill(1e9), d1 = new Float32Array(n).fill(1e9), d2 = new Float32Array(n).fill(1e9), dr = new Uint8Array(n);
    const walk = (x, y, dx, dy, out, wgt) => {
      let m = 0; while (x >= 0 && x < W && y < H) { ix[m++] = y * W + x; x += dx; y += dy; }
      for (let a0 = 0; a0 < m;) {
        const k = key[ix[a0]]; if (k < 0) { a0++; continue; } let b = a0 + 1; while (b < m && key[ix[b]] === k) b++;
        let len = b - a0;
        if (len <= 24) { // 細的才需要算到小數：兩端的像素各自換成覆蓋率，再加上外側那一格沾到的部分
          let c1 = 1, o1 = 0, c2 = 1, o2 = 0;
          if (a0 > 0) { const pi = ix[a0], po = ix[a0 - 1], kk = id[pi], j = id[po]; if (j !== kk) { c1 = cov(pi, kk, j); o1 = kk !== LINE && (j < 0 || j < rgbs.length) ? cov(po, kk, j) : 0; } }
          if (b < m) { const pi = ix[b - 1], po = ix[b], kk = id[pi], j = id[po]; if (j !== kk) { c2 = cov(pi, kk, j); o2 = kk !== LINE && (j < 0 || j < rgbs.length) ? cov(po, kk, j) : 0; } }
          len = (len === 1 ? Math.min(c1, c2) : len - 2 + c1 + c2) + o1 + o2; if (len < .2) len = .2;
        }
        const v = len * wgt; for (let q = a0; q < b; q++) if (v < out[ix[q]]) out[ix[q]] = v; a0 = b;
      }
    };
    for (let y = 0; y < H; y++) walk(0, y, 1, 0, hr, 1);
    for (let q = 0; q < W; q++) walk(q, 0, 0, 1, vr, 1);
    for (let q = 0; q < W; q++) { walk(q, 0, 1, 1, d1, S2); walk(q, 0, -1, 1, d2, S2); }
    for (let y = 1; y < H; y++) { walk(0, y, 1, 1, d1, S2); walk(W - 1, y, -1, 1, d2, S2); }
    for (let i = 0; i < n; i++) {
      if (key[i] < 0) continue;
      let w = hr[i], r = 0; if (vr[i] < w) { w = vr[i]; r = 1; }
      // 斜線：水平與垂直差不多長（比值在 2.5 倍內）才改用斜向的寬度，而且最多修到 1/1.45；細橫線、細直線的端點和方塊的角落不會因此變細
      if (Math.max(hr[i], vr[i]) <= 2.5 * w) { const g = Math.min(d1[i], d2[i]); if (g < w) { r = d1[i] <= d2[i] ? 2 : 3; w = Math.max(g, w / 1.45); } }
      hr[i] = w; dr[i] = r;
    }
    return { wd: hr, dr };
  };
  // 夾在兩個不同顏色之間、只有一兩個像素寬的同色細條，是邊緣的過渡色剛好像某個主色，不是筆畫
  const sliver = (i, w) => {
    if (w > 2.9) return false; const k = id[i], q = i % W, y = (i - q) / W;
    for (const [dx, dy] of DIRS) {
      let a0 = k, b0 = k;
      for (let t = 1; t <= 3 && a0 === k; t++) { const u = q + dx * t, v = y + dy * t; a0 = u < 0 || u >= W || v < 0 || v >= H ? -1 : id[u + v * W]; }
      for (let t = 1; t <= 3 && b0 === k; t++) { const u = q - dx * t, v = y - dy * t; b0 = u < 0 || u >= W || v < 0 || v >= H ? -1 : id[u + v * W]; }
      if (a0 !== k && b0 !== k && a0 !== b0) return true;
    }
    return false;
  };
  // 像不像一條線：沿著走向往前、往後各走約 1.5 倍筆畫寬，都還是同一類、寬度也差不多。尖角、圓弧頂端和線頭都不符合
  const TAN = [[0, 1], [1, 0], [1, -1], [1, 1]];
  const strokeLike = (i, key, wd, dr) => {
    const w = wd[i], r = dr[i], t = Math.max(2, Math.round(r > 1 ? 1.5 * w / S2 : 1.5 * w)), q = i % W, y = (i - q) / W, dx = TAN[r][0] * t, dy = TAN[r][1] * t;
    for (const s of [1, -1]) { const u = q + dx * s, v = y + dy * s; if (u < 0 || u >= W || v < 0 || v >= H) return false; const j = u + v * W; if (key[j] !== key[i] || wd[j] < .55 * w || wd[j] > 1.8 * w) return false; }
    return true;
  };
  const NB = 8 * (W + H) + 8, need = Math.max(16, .012 * Math.max(W, H));
  const pick = (key, ok) => {
    const { wd, dr } = widths(key), area = new Uint32Array(NB), len = new Float64Array(NB); let total = 0, acc = 0, byArea = 1e9, byLen = 1e9;
    for (let i = 0; i < n; i++) if (key[i] >= 0 && ok(i, wd[i])) { const b = Math.min(NB - 1, Math.max(1, Math.round(wd[i] * 4))); area[b]++; total++; if (wd[i] <= 40 && strokeLike(i, key, wd, dr)) len[b] += 1 / Math.max(.5, wd[i]); }
    for (let b = 1; b < NB; b++) { acc += area[b]; if (acc >= Math.max(1, total * .0015)) { byArea = b / 4; break; } }
    acc = 0; for (let b = 1; b < NB; b++) { acc += len[b]; if (acc >= need) { byLen = b / 4; break; } }
    return Math.min(byArea, byLen);
  };
  const mask = new Int8Array(n); for (let i = 0; i < n; i++) mask[i] = id[i] >= 0 ? 0 : -1;
  let lines = 0; for (let i = 0; i < n; i++) if (id[i] === LINE) lines++;
  const all = pick(mask, () => true), per = cs.length > 1 || lines ? pick(id, (i, w) => (pure[i] || id[i] === LINE) && !sliver(i, w)) : 1e9, px = Math.min(all, per);
  return px > 1e8 ? null : { px, W };
}
const plateCanvas = (a, on, colorOf, grow) => { const c = document.createElement('canvas'); c.width = a.W; c.height = a.H; const x = c.getContext('2d'), im = x.createImageData(a.W, a.H), o = im.data; const map = {}; on.forEach(p => map[p.k] = colorOf ? colorOf(p) : p.rgb); for (let i = 0; i < a.id.length; i++) { const r = a.id[i] >= 0 && map[a.id[i]]; if (r) { o[i * 4] = r[0]; o[i * 4 + 1] = r[1]; o[i * 4 + 2] = r[2]; o[i * 4 + 3] = 255; } }
  // 縮圖用：只有細線的色版縮到一百多像素寬會整塊看不見，先把線描粗幾個像素（只影響縮圖，不影響量測與衣服預覽）
  if (grow > 0) { const src = o.slice(), W = a.W, H = a.H; for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) { const p = (y * W + q) * 4; if (!src[p + 3]) continue; for (let v = -grow; v <= grow; v++) for (let u = -grow; u <= grow; u++) { const yy = y + v, qq = q + u; if (yy < 0 || yy >= H || qq < 0 || qq >= W) continue; const t = (yy * W + qq) * 4; if (!src[t + 3]) { o[t] = src[p]; o[t + 1] = src[p + 1]; o[t + 2] = src[p + 2]; o[t + 3] = 255; } } } }
  x.putImageData(im, 0, 0); return c; };
const thumbGrow = (a, p) => p.share < .04 ? Math.round(a.W / 216) : 0;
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
  if (!art) return;
  x.drawImage(art, ax, ay, aw, h);
  // 尺寸線
  const y = Math.min(ay + h + 24, 548); x.strokeStyle = x.fillStyle = `rgba(${lineC},.86)`; x.lineWidth = 2.5;
  x.beginPath(); x.moveTo(W / 2 - w / 2, y); x.lineTo(W / 2 + w / 2, y); x.moveTo(W / 2 - w / 2, y - 8); x.lineTo(W / 2 - w / 2, y + 8); x.moveTo(W / 2 + w / 2, y - 8); x.lineTo(W / 2 + w / 2, y + 8); x.stroke();
  x.font = '500 31px "IBM Plex Mono",ui-monospace,monospace'; x.textAlign = 'center'; x.textBaseline = 'top'; x.fillText(cm + ' cm', W / 2, y + 12);
}

const FAB = [['#ffffff', '白', 'White'], ['#1c1c1e', '黑', 'Black'], ['#1b2a4a', '深藍', 'Navy'], ['#d8232a', '紅', 'Red'], ['#a3a6aa', '灰', 'Gray']];
const STATUS = { best: ['首選', 'Best fit'], ok: ['可行', 'Workable'], no: ['不建議', 'Not advised'] };
const lc = s => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;

function printCheck(el) {
  // o.want 是客人拉的寬度；o.cm 是實際採用的寬度（直幅圖案會依衣身長度縮窄）
  const o = { cm: 28, want: 28, qty: 200, poly: true, fabric: '#1c1c1e' }, st = { art: 0, name: '', file: '', a: null, on: [], err: '', busy: '', cmMin: 6, cmMax: 38, qbad: false, seq: 0 };
  const $ = s => el.querySelector(s);
  const input = () => {
    const j = st.a, photo = j.tone > .22 || j.plates.length >= 10, fl = lab(...[1, 3, 5].map(k => parseInt(o.fabric.slice(k, k + 2), 16))), whiteFab = YP.lum(o.fabric) > .92;
    // 和布料幾乎同色的墨色（白布上的白色另外處理：留布色）
    const clash = photo ? [] : j.plates.filter(p => !(whiteFab && YP.isWhiteInk(p.rgb)) && dE(lab(...p.rgb), fl) < 12).map(p => hexOf(p).toUpperCase());
    return { colors: j.plates.length, whites: j.plates.filter(p => YP.isWhiteInk(p.rgb)).length, photo, thinMm: j.thin ? Math.max(1, j.thin.px) / j.thin.W * o.cm * 10 : 99, thinLt: !!j.thin && j.thin.px < 1 && j.vector, dpi: j.vector ? Infinity : j.natW / (o.cm / 2.54), cover: j.cover * (1 - (whiteFab ? j.plates.filter(p => YP.isWhiteInk(p.rgb)).reduce((t, p) => t + p.share, 0) : 0)), hasBg: j.bg, clash, flags: j.flags || {} };
  };
  const artName = () => st.file || T(ART[st.art].name.zh, ART[st.art].name.en);
  // 預覽：平塗圖案用分色版疊出來（可以開關色版）；漸層與照片直接放原圖
  const isPhoto = a => a.tone > .22 || a.plates.length >= 10;
  const paint = () => st.err || !st.a ? tee($('.pc-tee'), o.fabric, null, 0, 1) : tee($('.pc-tee'), o.fabric, isPhoto(st.a) && st.a.view ? st.a.view : plateCanvas(st.a, st.on), o.cm, st.a.H / st.a.W);
  // 直幅圖案：印製高度以衣身長度（約 60 公分）為限，寬度上限跟著縮，預覽、尺寸線與所有換算才會一致
  const range = () => { const r = st.a ? st.a.H / st.a.W : 1; st.cmMax = Math.max(1, Math.min(38, Math.floor(60 / r))); st.cmMin = Math.min(6, st.cmMax); o.cm = Math.max(st.cmMin, Math.min(st.cmMax, o.want)); const el = $('#pc-cm'); if (el) { el.min = st.cmMin; el.max = st.cmMax; el.value = o.cm; el.disabled = st.cmMin === st.cmMax; } const nt = $('.pc-cmnote'); if (nt) { nt.hidden = st.cmMax >= 38; nt.textContent = T(`直幅圖案：印製高度以衣身長度約 60 公分為限，所以寬度最多 ${st.cmMax} 公分。`, `Tall artwork: print height is limited to the body length, about 60 cm, so the width tops out at ${st.cmMax} cm.`); } };
  const qnote = () => { const nt = $('.pc-qnote'); if (!nt) return; nt.hidden = !st.qbad; nt.textContent = T(`件數請填 1 到 1,000,000 的整數；目前以 ${N(o.qty)} 件計算。`, `Enter a whole number from 1 to 1,000,000. Calculated for ${N(o.qty)} pc${o.qty === 1 ? '' : 's'} for now.`); };

  function build() {
    el.innerHTML = `<div class="pc-in"><div class="pc-ctl"><div class="pc-stick">
<h3 class="pc-step"><b>1</b>${T('選一張示範圖，或上傳自己的圖', 'Pick a sample or upload your artwork')}</h3>
<div class="pc-arts" role="group" aria-label="${T('示範圖', 'Sample artwork')}">${ART.map((a, i) => `<button type="button" data-a="${i}" aria-pressed="${!st.file && st.art === i}"><svg viewBox="0 0 600 600" aria-hidden="true">${a.svg.replace(/id="(\w+)"/g, `id="$1t${i}"`).replace(/url\(#(\w+)\)/g, `url(#$1t${i})`)}</svg><span>${T(a.name.zh, a.name.en)}</span></button>`).join('')}</div>
<div class="pc-up"><button type="button" class="btn line pc-upbtn"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 14V3M5.5 7.5L10 3l4.5 4.5M3 17h14" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>${T('上傳圖檔', 'Upload a file')}</button><span class="pc-hint">${T('PNG、JPG、SVG。圖片只在瀏覽器內分析，不會上傳。', 'PNG, JPG or SVG. Analyzed in your browser; nothing is uploaded.')}</span><input type="file" id="pc-file" accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg" hidden></div>
<div class="pc-view"><canvas class="pc-tee" role="img" aria-label="${T('圖案印在上衣胸前的預覽', 'Preview of the artwork on the chest of a tee')}"></canvas><span class="pc-cap"></span></div>
<h3 class="pc-step"><b>2</b>${T('印製條件', 'Print conditions')}</h3>
<label class="pc-f" for="pc-cm"><span>${T('印製寬度', 'Print width')} <output class="pc-cmv"></output></span><input type="range" id="pc-cm" min="${st.cmMin}" max="${st.cmMax}" value="${o.cm}"></label><p class="pc-fnote pc-cmnote" hidden></p>
<div class="pc-two"><label class="pc-f" for="pc-qty"><span>${T('件數', 'Quantity')}</span><input type="number" id="pc-qty" min="1" max="1000000" value="${o.qty}" inputmode="numeric"></label>
<label class="pc-f" for="pc-mat"><span>${T('布料', 'Fabric')}</span><select id="pc-mat"><option value="p"${o.poly ? ' selected' : ''}>${T('聚酯纖維（排汗布）', 'Polyester')}</option><option value="c"${o.poly ? '' : ' selected'}>${T('棉或棉混紡', 'Cotton or cotton blend')}</option></select></label></div><p class="pc-fnote pc-qnote" role="status" hidden></p>
<div class="pc-f"><span id="pc-fl">${T('布料顏色', 'Fabric color')}</span><div class="pc-fab" role="group" aria-labelledby="pc-fl">${FAB.map(f => `<button type="button" data-f="${f[0]}" aria-pressed="${f[0] === o.fabric}"><i style="background:${f[0]}"></i>${T(f[1], f[2])}</button>`).join('')}</div></div>
</div></div>
<div class="pc-basis"><h3>${T('判讀依據', 'How the reading is made')}<small>${T('一般經驗值', 'general rules of thumb')}</small></h3>
<dl><div><dt>50 ${T('件', 'pcs')}</dt><dd>${T('少於 50 件，網版每件分攤的製版成本偏高。', 'Below 50 pieces, the screen set-up cost per piece runs high.')}</dd></div>
<div><dt>0.5 mm</dt><dd>${T('筆畫細於 0.5 公釐，印在布上容易斷。', 'Strokes finer than 0.5 mm can break up on fabric.')}</dd></div>
<div><dt>150 dpi</dt><dd>${T('低於 150 dpi，印出來會模糊。', 'Below 150 dpi the print turns soft.')}</dd></div></dl></div>
</div><div class="pc-out" aria-live="polite"></div>`;
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => pick(+b.dataset.a));
    $('.pc-upbtn').onclick = () => $('#pc-file').click();
    $('#pc-file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) open(f); };
    $('#pc-cm').oninput = e => { o.want = +e.target.value; range(); draw(); };
    // 件數：打字時先照可用的數字算，並提示；離開欄位時把欄位改成實際採用的數字，畫面上不會出現「欄位寫 0、結果寫 1 件」
    // 離開欄位時結果已經照這個數字算過，不重畫：否則改完件數直接按「帶入詢價單」，按鈕會在按下的瞬間被換掉，第一下沒反應
    const qty = fix => e => { const q = YP.qtyOf(e.target.value), was = o.qty; o.qty = q.n; if (!q.ok) st.qbad = true; else if (!fix) st.qbad = false; if (fix) e.target.value = q.n; qnote(); if (!fix || was !== q.n) draw(); };
    $('#pc-qty').oninput = qty(false); $('#pc-qty').onchange = qty(true);
    range(); qnote();
    $('#pc-mat').onchange = e => { o.poly = e.target.value === 'p'; draw(); };
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { o.fabric = b.dataset.f; marks(); draw(); });
  }
  const marks = () => { el.querySelectorAll('[data-a]').forEach(b => b.setAttribute('aria-pressed', !st.file && +b.dataset.a === st.art)); el.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === o.fabric)); };

  /* 最細筆畫怎麼寫，上方數字和帶入詢價單的文字共用。
     點陣圖一個像素印出來超過 0.25 公釐時量不到 0.5 公釐的門檻，標成粗估；
     壓縮過的圖（JPG、有損 WebP）細線會被壓縮糊掉：量到偏細就照實警告，沒量到細線不代表沒有，所以不給數字，也不把數字帶進詢價單 */
  function stroke(j, i) {
    const a = st.a;
    if (j.photo || !a.thin) return { kpi: ['—', T('漸層圖不量筆畫', 'not measured for gradients')], zh: '', en: '' };
    if (a.lossy && !j.thin) return { kpi: ['—', T('壓縮圖檔量不準細線，請用原檔確認', 'fine lines cannot be measured on a compressed file')], zh: '；最細筆畫未量（壓縮圖檔量不準）', en: '; finest stroke not measured (compressed file)' };
    // 外部連結的圖片沒讀到：圖案範圍少了一塊，換算出來的公釐數不可靠
    if (i.flags.external && !j.thin) return { kpi: ['—', T('少了外部圖片，量不準', 'not measured: linked image missing')], zh: '；最細筆畫未量（少了外部連結的圖片）', en: '; finest stroke not measured (linked image missing)' };
    const t = YP.thinText(i.thinMm, i.thinLt), rough = !a.vector && (a.lossy || o.cm * 10 / a.thin.W > .25);
    if (!rough) return { kpi: [t.kpi, T(`最細筆畫，印 ${o.cm} 公分寬時`, `finest stroke at ${o.cm} cm wide`)], zh: `；最細筆畫${t.zh}`, en: `; finest stroke ${t.en}` };
    return { kpi: [(isEn() ? '~' : '約 ') + t.kpi, a.lossy ? T('最細筆畫；壓縮圖檔，只能粗估', 'finest stroke; rough on a compressed file') : T('最細筆畫；解析度低，只能粗估', 'finest stroke; rough at this resolution')], zh: `；最細筆畫${t.zh}（${a.lossy ? '壓縮圖檔' : '解析度低'}，粗估）`, en: `; finest stroke ${t.en} (rough: ${a.lossy ? 'compressed file' : 'low resolution'})` };
  }
  function summary(j, i) {
    const fab = FAB.find(f => f[0] === o.fabric), zh = [], en = [];
    zh.push(`印花檢查：${artName()}`, `條件：印製寬度 ${o.cm} 公分，${N(o.qty)} 件，${o.poly ? '聚酯纖維' : '棉或棉混紡'}，${fab[1]}色布`);
    en.push(`Print check: ${artName()}`, `Conditions: ${o.cm} cm wide, ${N(o.qty)} pc${o.qty === 1 ? '' : 's'}, ${o.poly ? 'polyester' : 'cotton or cotton blend'}, ${fab[2].toLowerCase()} fabric`);
    zh.push(`圖檔：${j.photo ? '全彩或漸層' : `${j.inks} 色${j.dark ? '，另加 1 版白墊底' : ''}`}；${i.dpi === Infinity ? (i.flags.raster ? '向量檔，內嵌點陣圖' : '向量檔') : `約 ${N(i.dpi)} dpi`}${stroke(j, i).zh}`);
    en.push(`Artwork: ${j.photo ? 'full color or gradient' : `${j.inks} color${j.inks === 1 ? '' : 's'}${j.dark ? ' plus a white underbase' : ''}`}; ${i.dpi === Infinity ? (i.flags.raster ? 'vector with an embedded bitmap' : 'vector') : `about ${N(i.dpi)} dpi`}${stroke(j, i).en}`);
    zh.push(`初步建議印法：${j.best.name.zh}（${j.best.why.map(w => w.zh).join('；')}）`);
    en.push(`Suggested method: ${j.best.name.en} (${j.best.why.map((w, k) => k ? lc(w.en) : w.en).join('; ')})`);
    j.prep.forEach(p => { zh.push('送印前：' + p.zh); en.push('Before printing: ' + p.en); });
    return isEn() ? en.join('\n') : zh.join('\n');
  }

  let draw = function () {
    const out = $('.pc-out'); $('.pc-cmv').textContent = o.cm + ' cm';
    if (st.busy) { $('.pc-cap').textContent = st.busy; tee($('.pc-tee'), o.fabric, null, 0, 1); out.innerHTML = `<p class="pc-busy" role="status">${T('正在讀取 ', 'Reading ')}${esc(st.busy)}…</p>`; return; }
    if (st.err || !st.a) {
      const why = WHY[st.err] || WHY.decode;
      $('.pc-cap').textContent = st.file ? st.file + T('（讀不出）', ' (not readable)') : '';
      out.innerHTML = `<div class="pc-err" role="alert"><h3>${T('這個檔案讀不出圖案', 'We could not read artwork from this file')}</h3>${st.file ? `<p class="pc-errf">${esc(st.file)}</p>` : ''}<p>${T(...why)}</p><p>${T('請換成 PNG、JPG 或 SVG，或先點一張示範圖。沒有結果時不會帶入詢價單。', 'Try a PNG, JPG or SVG, or pick one of the samples. Nothing is added to the inquiry without a result.')}</p></div>`;
      paint(); el.classList.add('no-basis'); return;
    }
    const a = st.a, i = input(), j = YP.judgePrint(i, o), pl = YP.plateList(a.plates.map(p => p.rgb), j);
    $('.pc-cap').textContent = artName();
    const k1 = j.photo ? [T('全彩', 'Full color'), T('偵測到漸層或連續色調', 'Gradient or continuous tone detected')] : [T(`${j.inks} 色`, `${j.inks} color${j.inks === 1 ? '' : 's'}`), j.dark ? T('深色布另加 1 版白墊底', 'plus a white underbase on dark fabric') : j.white && i.whites && j.inks ? T('白色部分留布色', 'white areas left unprinted') : T('平塗主色', 'solid spot colors')];
    const k2 = i.dpi === Infinity ? (i.flags.external ? [T('向量', 'Vector'), T('外部連結的圖片沒有讀到', 'linked image was not read')] : i.flags.raster ? [T('向量＋點陣', 'Vector + bitmap'), T('內嵌點陣圖的解析度量不到', 'embedded bitmap resolution not measured')] : [T('向量', 'Vector'), T('放大不會模糊', 'scales without blur')]) : [N(i.dpi) + ' dpi', T(`印 ${o.cm} 公分寬時`, `at ${o.cm} cm wide`)];
    const k3 = stroke(j, i).kpi;
    out.innerHTML = `<div class="pc-kpis">${[[T('顏色', 'Colors'), k1], [T('解析度', 'Resolution'), k2], [T('細節', 'Detail'), k3]].map(([h, k]) => `<div><span>${h}</span><b>${k[0]}</b><small>${k[1]}</small></div>`).join('')}</div>
<h3 class="pc-h">${T('三種印法比較', 'The three methods compared')}<small>${T('依目前的布料、底色與件數', 'for the fabric, color and quantity selected')}</small></h3>
<ol class="pc-methods">${j.methods.map(m => `<li class="${m.status}"><div class="pc-mh"><b>${T(m.name.zh, m.name.en)}</b><span class="pc-tag">${T(...STATUS[m.status])}</span></div><div class="pc-bar" aria-hidden="true"><i style="width:${Math.max(3, Math.min(100, m.score))}%"></i></div><p>${esc(isEn() ? m.why.map((w, k) => k ? lc(w.en) : w.en).join('; ') + '.' : m.why.map(w => w.zh).join('；') + '。')}</p></li>`).join('')}</ol>
${j.photo ? `<h3 class="pc-h">${T('分色版', 'Color separations')}</h3><p class="pc-sep">${T('漸層或照片不拆成平塗色版：數位印法直接全彩輸出，傳統網版則要另做網點分色，版數依分色而定。', 'Gradients and photos are not split into flat spot plates. The digital methods print them in full color; screen print needs a halftone separation, which sets the screen count.')}</p>` : `<h3 class="pc-h">${T('分色版', 'Color separations')}<small>${pl.count ? T(`傳統網版共 ${pl.count} 版${pl.list.length > pl.count ? '（白色留布色，不計）' : ''}，`, `${pl.count} screen${pl.count === 1 ? '' : 's'} for screen print${pl.list.length > pl.count ? ' (white is left as fabric and not counted)' : ''}; `) : ''}${T('點色版可以開關', 'tap a plate to switch it on or off')}</small></h3><div class="pc-plates">${pl.list.map(q => { const p = a.plates[q.i]; return q.kind === 'base' ? `<div class="pc-plate base" data-base><span></span><i style="background:#f6f6f2"></i><em>${T('白墊底', 'Underbase')}</em><small>${T('最先印，墊在各色下面', 'printed first, under every color')}</small></div>` : q.kind === 'fabric' ? `<div class="pc-plate leave" data-skip="${q.i}"><span></span><i style="background:${hexOf(p)}"></i><em>${hexOf(p).toUpperCase()}</em><small>${T('留布色，不製版', 'fabric shows, no screen')}</small></div>` : `<button type="button" class="pc-plate" data-p="${q.i}" aria-pressed="${st.on.includes(p)}" aria-label="${T('色版', 'Plate')} ${hexOf(p)}"><span></span><i style="background:${hexOf(p)}"></i><em>${hexOf(p).toUpperCase()}</em><small>${Math.max(1, Math.min(a.plates.length > 1 ? 99 : 100, Math.round(p.share * 100)))}%</small></button>`; }).join('')}</div>`}
<h3 class="pc-h">${T('送印前要處理', 'Before printing')}<small>${T('依首選印法：', 'for the best-fit method: ')}${T(j.best.name.zh, j.best.name.en)}</small></h3>
${j.prep.length ? `<ul class="pc-prep">${j.prep.map(p => `<li>${esc(T(p.zh, p.en))}</li>`).join('')}</ul>` : `<p class="pc-clear">${T('沒有發現需要修改的地方，可以進打樣。', 'Nothing needs changing. The artwork is ready for sampling.')}</p>`}
<div class="pc-acts"><button type="button" class="btn spot pc-send">${T('帶入詢價單', 'Add to inquiry')}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5.5L15.5 10 11 14.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button><button type="button" class="btn line pc-copy">${T('複製檢查結果', 'Copy the result')}</button></div>
<p class="pc-note">${T('結果為自動初步判讀<span class="th">，採用一般經驗值（50 件、0.5 公釐、150 dpi）</span>，實際以打樣與業務確認為準。', 'This is an automatic first reading<span class="th"> based on general rules of thumb (50 pcs, 0.5 mm, 150 dpi)</span>. Sampling and our sales team have the final word.')}</p>`;
    el.querySelectorAll('[data-p]').forEach(b => { const p = a.plates[b.dataset.p]; b.firstElementChild.append(plateCanvas(a, [p], () => [16, 20, 19], thumbGrow(a, p))); b.onclick = () => { st.on = st.on.includes(p) ? st.on.filter(q => q !== p) : [...st.on, p]; b.setAttribute('aria-pressed', st.on.includes(p)); paint(); }; });
    el.querySelectorAll('[data-skip]').forEach(b => b.firstElementChild.append(plateCanvas(a, [a.plates[b.dataset.skip]], () => [16, 20, 19], thumbGrow(a, a.plates[b.dataset.skip]))));
    el.querySelectorAll('[data-base]').forEach(b => b.firstElementChild.append(plateCanvas(a, a.plates, () => [246, 246, 242])));
    $('.pc-send').onclick = () => document.dispatchEvent(new CustomEvent('yl:enquiry', { detail: { method: j.best.id, qty: o.qty, note: summary(j, i), file: st.file || '', source: T('印花檢查', 'print check') } }));
    $('.pc-copy').onclick = async e => { const b = e.currentTarget, old = b.textContent, text = summary(j, i); try { await navigator.clipboard.writeText(text); b.textContent = T('已複製', 'Copied'); } catch { let t = el.querySelector('.pc-copybox'); if (!t) { t = document.createElement('textarea'); t.className = 'pc-copybox'; t.setAttribute('aria-label', T('請手動複製', 'Copy manually')); b.parentElement.after(t); } t.value = text; t.focus(); t.select(); b.textContent = T('請手動複製下方文字', 'Copy the text below'); } setTimeout(() => b.textContent = old, 2200); };
    paint(); fit();
  }
  const drawn = draw; let nDraw = 0; draw = () => { drawn(); el.dataset.n = ++nDraw; };
  // 兩欄等高：結果比左欄長得多時，左欄底部放「判讀依據」；差不多長時收起來（門檻改寫在結果最後一行），剩下的差距由預覽區吸收
  function fit() {
    el.classList.add('no-basis', 'measure');
    const gap = $('.pc-out').offsetHeight - $('.pc-in').offsetHeight, two = getComputedStyle(el).gridTemplateColumns.split(' ').length > 1;
    el.classList.remove('measure'); el.classList.toggle('no-basis', !two || gap < 110);
  }
  addEventListener('resize', () => st.a && !st.err && fit());
  /* 讀不出來的原因。標題固定是「這個檔案讀不出圖案」，這裡補一句為什麼 */
  const WHY = {
    type: ['這不是瀏覽器讀得到的圖檔格式（PDF、AI、PSD、TIFF、EPS、HEIC 都不行）。', 'This is not an image format a browser can read (PDF, AI, PSD, TIFF, EPS and HEIC are not supported).'],
    notsvg: ['檔案是文字檔，但裡面找不到 SVG 圖形。', 'The file is text, but no SVG drawing was found in it.'],
    nosize: ['這個 SVG 沒有 viewBox，寬高也不完整，量不出圖案的範圍，硬算會得到錯的數字。請從繪圖軟體重新匯出 SVG。', 'This SVG has no viewBox and no complete width and height, so the artwork area cannot be measured and any figure would be wrong. Please export the SVG again from your design software.'],
    render: ['SVG 的內容無法顯示，檔案可能不完整。', 'The SVG could not be drawn. The file may be incomplete.'],
    decode: ['圖檔無法解碼，可能已損壞，或是瀏覽器不支援的編碼。', 'The image could not be decoded. It may be damaged, or saved in an encoding browsers do not support.'],
    cmyk: ['這是 CMYK 的 JPG，瀏覽器無法解碼。請另存成 RGB 的 JPG 或 PNG。', 'This is a CMYK JPG that the browser cannot decode. Save it as an RGB JPG or PNG.'],
    zero: ['檔案是空的（0 位元組）。', 'The file is empty (0 bytes).'],
    cut: ['檔案不完整，可能是下載或傳輸中斷，只讀得到一部分，所以不判讀。請重新匯出或重新下載。', 'The file is incomplete, probably from an interrupted download or transfer. Only part of it can be read, so no reading is given. Please export or download it again.'],
    empty: ['檔案裡沒有找到圖案：整張是透明的，或只有單一顏色。', 'No artwork was found in the file: it is fully transparent or a single flat color.'],
    small: ['圖檔太小（不到 16 像素），沒辦法判讀。', 'The image is too small to read (under 16 px).'],
    big: ['圖檔太大（超過 40 MB 或 1 億像素），瀏覽器處理不了。請先縮小再試。', 'The file is too large for the browser (over 40 MB or 100 megapixels). Please reduce it and try again.'],
    shape: ['圖案的長寬比超過 40:1，預覽與換算都不可靠。請裁成單一圖案再試。', 'The artwork is more than 40 times longer than it is wide (or the reverse), so the preview and figures would not be reliable. Crop it to a single graphic and try again.']
  };
  const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // 圖案在畫布裡的實際範圍（像素）。第一次找範圍用的是小圖，這裡在高解析度上再收一次邊，印製寬度才是圖案本身的寬度
  const tight = (c, first) => {
    const W = c.width, H = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, bg = first.bgRef && first.bgRef.rgb;
    const ink = i => { const p = i * 4; return d[p + 3] >= Math.min(first.aMin, 48) && !(bg && Math.abs(d[p] - bg[0]) + Math.abs(d[p + 1] - bg[1]) + Math.abs(d[p + 2] - bg[2]) < 36 && dE(lab(d[p], d[p + 1], d[p + 2]), first.bgRef.lab) < 10); };
    let x0 = W, x1 = -1, y0 = H, y1 = -1;
    for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) if (ink(y * W + q)) { if (q < x0) x0 = q; if (q > x1) x1 = q; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  };
  const blobImg = async (parts, type) => { const u = URL.createObjectURL(new Blob(parts, { type })); try { const im = await load(u); if (im.decode) await im.decode().catch(() => {}); return im; } finally { setTimeout(() => URL.revokeObjectURL(u), 4000); } };
  const fail = why => { throw { why }; };
  // 裁掉四周留白後的範圍太細長就不判讀
  const shapeOk = (w, h) => w >= 1 && h >= 1 && Math.max(w / h, h / w) <= 40;
  /* 向量檔。svg 是 SVG 文字；s 是 YP.svgSize 的結果（尺寸一律由它決定，不用瀏覽器回報的 naturalWidth）
     先畫一張小圖找出圖案範圍與底色，再用同一個範圍當 viewBox 重畫成高解析度，分色與量筆畫都用這張 */
  async function useSvg(svg, s) {
    const draw = async (box, w, h) => { const t = YP.svgFrame(svg, s, box, w, h); if (!t) fail('render'); let im; try { im = await blobImg([t], 'image/svg+xml'); } catch { fail('render'); } const c = canvasOf(w, h); c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, w, h); return c; };
    if (!shapeOk(s.w, s.h) && Math.max(s.w / s.h, s.h / s.w) > 400) fail('shape');
    const [w0, h0] = YP.fitSize(s.w * 1e4, s.h * 1e4, 1000, 1e6), c0 = await draw(null, w0, h0), first = analyse(c0, w0, h0, w0); if (!first.inkN) fail('empty');
    // 範圍往外留一個分析像素，避免把邊緣切掉半個像素
    const px = 1 / first.W, py = 1 / first.H, bx = Math.max(0, first.box[0] - px), by = Math.max(0, first.box[1] - py), bw = Math.min(1 - bx, first.box[2] + 2 * px), bh = Math.min(1 - by, first.box[3] + 2 * py);
    if (!shapeOk(bw * s.w, bh * s.h)) fail('shape');
    let box = [bx * s.w, by * s.h, bw * s.w, bh * s.h], [w1, h1] = YP.fitSize(box[2] * 1e4, box[3] * 1e4, 2100, 3.2e6), c1 = await draw(box, w1, h1);
    const t = tight(c1, first); if (!t) fail('empty');
    if (t[2] < w1 - 1 || t[3] < h1 - 1) { // 收邊後重畫一次，圖案剛好佔滿畫布
      const ux = box[2] / w1, uy = box[3] / h1; box = [box[0] + t[0] * ux, box[1] + t[1] * uy, t[2] * ux, t[3] * uy];
      if (!shapeOk(box[2], box[3])) fail('shape');
      [w1, h1] = YP.fitSize(box[2] * 1e4, box[3] * 1e4, 2100, 3.2e6); c1 = await draw(box, w1, h1);
    }
    return { first, crop: c1, natW: Infinity };
  }
  /* 點陣圖。裁掉四周留白，印製寬度才是圖案本身的寬度；裁切圖不放大，最多縮到 2,100 像素寬 */
  function useImg(im, nw, nh) {
    const first = analyse(im, nw, nh, nw); if (!first.inkN) fail('empty');
    // 第一次的範圍是在縮小的圖上找的：往外放一格，在原圖像素上再收一次邊
    const px = 1 / first.W, py = 1 / first.H, fx = Math.max(0, first.box[0] - px), fy = Math.max(0, first.box[1] - py);
    let sx = Math.floor(fx * nw), sy = Math.floor(fy * nh), cw = Math.min(nw - sx, Math.ceil((first.box[2] + 2 * px) * nw)), ch = Math.min(nh - sy, Math.ceil((first.box[3] + 2 * py) * nh));
    const cut = () => { const [w1, h1] = YP.fitSize(cw, ch, 2100, 3.2e6), c1 = canvasOf(w1, h1); c1.getContext('2d', { willReadFrequently: true }).drawImage(im, sx, sy, cw, ch, 0, 0, w1, h1); return c1; };
    let c1 = cut(); const t = tight(c1, first); if (!t) fail('empty');
    if (t[2] < c1.width - 1 || t[3] < c1.height - 1) { const ux = cw / c1.width, uy = ch / c1.height; sx += Math.floor(t[0] * ux); sy += Math.floor(t[1] * uy); cw = Math.max(1, Math.ceil(t[2] * ux)); ch = Math.max(1, Math.ceil(t[3] * uy)); c1 = cut(); }
    if (!shapeOk(cw, ch)) fail('shape'); if (cw < 8 || ch < 8) fail('small');
    return { first, crop: c1, natW: cw };
  }
  function finish(r, vector, flags) {
    const a = analyse(r.crop, r.crop.width, r.crop.height, r.natW, r.first, !!flags.lossy); if (!a.inkN) fail('empty');
    a.vector = vector; a.lossy = !!flags.lossy; a.thin = finest(r.crop, a); a.flags = Object.assign({ soft: a.soft }, flags);
    // 照片與漸層的預覽直接用原圖；被視為底色的地方一樣挖掉，和文字說明一致
    if (isPhoto(a)) { a.view = canvasOf(a.W, a.H); const vx = a.view.getContext('2d'); vx.drawImage(r.crop, 0, 0, a.W, a.H); const im = vx.getImageData(0, 0, a.W, a.H); for (let i = 0; i < a.id.length; i++) if (a.id[i] < 0) im.data[i * 4 + 3] = 0; vx.putImageData(im, 0, 0); }
    st.a = a; st.on = [...a.plates];
  }
  /* 上傳的檔案：先看檔頭決定怎麼讀，讀不出來就丟出原因，絕不退回用瀏覽器猜的尺寸 */
  async function read(f) {
    if (f.size > 40e6) fail('big');
    const b = new Uint8Array(await f.arrayBuffer()), kind = YP.sniff(b);
    if (kind === 'empty') fail('zero');
    if (kind === 'xml') {
      const enc = b[0] === 0xff && b[1] === 0xfe ? 'utf-16le' : b[0] === 0xfe && b[1] === 0xff ? 'utf-16be' : 'utf-8', svg = new TextDecoder(enc).decode(b), s = YP.svgSize(svg);
      if (!s.ok) fail(s.why);
      try { finish(await useSvg(svg, s), true, { text: s.text, raster: s.raster && !s.external, external: s.external }); } catch (e) { fail(e && e.why || 'render'); }
    } else if (['png', 'jpg', 'gif', 'webp', 'bmp', 'avif'].includes(kind)) {
      const info = YP.imageInfo(b, kind) || {};
      if (info.w * info.h > 1e8) fail('big');
      if (!YP.complete(b, kind)) fail('cut');
      // MIME 照檔頭給，不看副檔名（PNG 存成 .svg 也讀得到）
      let im; try { im = await blobImg([b], 'image/' + (kind === 'jpg' ? 'jpeg' : kind)); } catch { fail(info.cmyk ? 'cmyk' : 'decode'); }
      const nw = im.naturalWidth, nh = im.naturalHeight; if (!nw || !nh) fail('decode'); if (nw < 16 || nh < 16) fail('small'); if (nw * nh > 1e8) fail('big');
      finish(useImg(im, nw, nh), false, { cmyk: !!info.cmyk, lossy: kind === 'jpg' || kind === 'webp' && !(b[12] === 0x56 && b[15] === 0x4c) });
    } else fail('type');
  }
  async function open(f) {
    const my = ++st.seq; st.busy = f.name; st.file = f.name; marks(); draw();
    await new Promise(r => setTimeout(r, 30));
    let err = '';
    try { await read(f); } catch (e) { err = e && e.why || 'decode'; }
    if (my !== st.seq) return;
    st.busy = ''; st.err = err; if (err) st.a = null; range(); marks(); draw();
  }
  async function pick(i) {
    const my = ++st.seq; st.busy = ''; st.art = i; st.file = ''; let err = '';
    try { const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">${ART[i].svg}</svg>`; finish(await useSvg(svg, YP.svgSize(svg)), true, {}); } catch (e) { err = e && e.why || 'decode'; }
    if (my !== st.seq) return;
    st.err = err; if (err) st.a = null; range(); marks(); draw();
  }
  document.addEventListener('yl:lang', () => { build(); draw(); });
  build(); pick(0);
  // 字型載入後重畫一次預覽，尺寸線的數字才會用對字型
  document.fonts && document.fonts.ready.then(paint);
}
document.querySelectorAll('[data-printcheck]').forEach(printCheck);
}
