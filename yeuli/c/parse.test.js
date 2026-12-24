// 在 c/ 資料夾裡執行：node parse.test.js
const a = require('assert'), P = require('./parse.js');
const WHITE = '#ffffff', BLACK = '#1c1c1e', NAVY = '#1b2a4a', RED = '#d8232a', GREY = '#a3a6aa';
const flat = (colors, x) => Object.assign({ colors, whites: 0, photo: false, thinMm: 2, dpi: Infinity, cover: 0.3, hasBg: false }, x);
const st = (j, id) => j.methods.find(m => m.id === id).status;
let j;

// 白色聚酯、2 色、200 件：網版首選，昇華可行
j = P.judgePrint(flat(2), { cm: 28, qty: 200, poly: true, fabric: WHITE });
a.equal(j.best.id, 'screen'); a.equal(j.screens, 2); a.equal(st(j, 'sub'), 'ok');
// 黑色棉、2 色、200 件：網版首選加白墊底，昇華不建議，而且送印前要處理不會提到昇華
j = P.judgePrint(flat(2, { cover: 0.7 }), { cm: 28, qty: 200, poly: false, fabric: BLACK });
a.equal(j.best.id, 'screen'); a.equal(j.screens, 3); a.equal(st(j, 'sub'), 'no');
a.ok(j.prep.every(p => !/昇華/.test(p.zh) && !/sublimation/i.test(p.en)));
a.ok(j.prep.some(p => /白墊底/.test(p.zh)));
// 白色聚酯、滿墨：昇華可行時才會被提到
j = P.judgePrint(flat(2, { cover: 0.7 }), { cm: 28, qty: 200, poly: true, fabric: WHITE });
a.ok(j.prep.some(p => /昇華/.test(p.zh)));
// 漸層：白色聚酯選昇華，黑色棉選直噴。網版不是「做不出來」，而是要用網點、細膩度有限、須打樣；件數夠時列為可行，少量時不建議，都不會是首選
const why = (j, id) => j.methods.find(m => m.id === id).why;
j = P.judgePrint(flat(8, { photo: true }), { cm: 28, qty: 200, poly: true, fabric: WHITE }); a.equal(j.best.id, 'sub'); a.equal(st(j, 'screen'), 'ok');
a.ok(/網點/.test(why(j, 'screen')[0].zh) && /打樣/.test(why(j, 'screen')[0].zh)); a.ok(/halftone/i.test(why(j, 'screen')[0].en) && /sample/i.test(why(j, 'screen')[0].en));
j = P.judgePrint(flat(8, { photo: true }), { cm: 28, qty: 200, poly: false, fabric: BLACK }); a.equal(j.best.id, 'dtg'); a.equal(st(j, 'sub'), 'no'); a.equal(st(j, 'screen'), 'ok');
a.ok(why(j, 'screen').some(w => /白墊底/.test(w.zh)));
j = P.judgePrint(flat(8, { photo: true }), { cm: 28, qty: 12, poly: false, fabric: NAVY }); a.equal(j.best.id, 'dtg'); a.equal(st(j, 'screen'), 'no'); a.ok(/網點/.test(why(j, 'screen')[0].zh));
for (const q of [1, 12, 200, 5000]) for (const f of [WHITE, BLACK, NAVY, RED, GREY]) for (const poly of [true, false]) {
  const r = P.judgePrint(flat(8, { photo: true }), { cm: 28, qty: q, poly, fabric: f });
  why(r, 'screen').forEach(w => { a.ok(!/做不出來/.test(w.zh)); a.ok(!/cannot/i.test(w.en)); });
}

// 分色版清單：張數一定等於「共幾版」
// 老闆實測的那一組：白色聚酯、5,000 件、藍白紅三色標誌。白色留布色不製版，2 色共 2 版，清單上要製的也是 2 張
const LOGO = [[0, 90, 170], [255, 255, 255], [230, 29, 40]], nWhite = r => r.filter(P.isWhiteInk).length;
j = P.judgePrint(flat(3, { whites: nWhite(LOGO) }), { cm: 28, qty: 5000, poly: true, fabric: WHITE });
let pl = P.plateList(LOGO, j);
a.equal(j.best.id, 'screen'); a.equal(j.screens, 2); a.equal(pl.count, 2); a.ok(/2 色，共 2 版/.test(why(j, 'screen')[0].zh));
a.deepEqual(pl.list.map(p => p.kind), ['ink', 'fabric', 'ink']);
// 同一張圖印在黑布：白色要印，另加白墊底，3 色共 4 版，清單第一張是白墊底
j = P.judgePrint(flat(3, { whites: nWhite(LOGO) }), { cm: 28, qty: 5000, poly: true, fabric: BLACK }); pl = P.plateList(LOGO, j);
a.equal(j.screens, 4); a.equal(pl.count, 4); a.deepEqual(pl.list.map(p => p.kind), ['base', 'ink', 'ink', 'ink']);
// 灰布：不墊白，白色照印
j = P.judgePrint(flat(3, { whites: nWhite(LOGO) }), { cm: 28, qty: 5000, poly: true, fabric: GREY }); pl = P.plateList(LOGO, j);
a.equal(j.screens, 3); a.equal(pl.count, 3); a.deepEqual(pl.list.map(p => p.kind), ['ink', 'ink', 'ink']);
const SETS = [[[246, 246, 242]], [[246, 246, 242], [240, 69, 42]], LOGO, [[16, 166, 148]], [[27, 42, 74], [16, 166, 148], [217, 249, 59], [246, 246, 242], [245, 196, 0], [240, 69, 42], [141, 148, 154]], [[255, 255, 255], [250, 250, 250], [10, 10, 10]]];
for (const rgbs of SETS) for (const f of [WHITE, BLACK, NAVY, RED, GREY]) {
  const r = P.judgePrint(flat(rgbs.length, { whites: nWhite(rgbs) }), { cm: 28, qty: 200, poly: true, fabric: f }), l = P.plateList(rgbs, r);
  a.equal(l.count, r.screens, 'plate tiles to make must equal the screen count');
  a.equal(l.list.filter(p => p.kind === 'fabric').length, f === WHITE ? nWhite(rgbs) : 0);
  a.equal(l.list.filter(p => p.kind === 'base').length, r.dark ? 1 : 0);
  a.equal(l.list.filter(p => p.kind !== 'base').length, rgbs.length, 'every colour in the artwork is listed once');
}
// 少量：棉布 20 件選直噴
j = P.judgePrint(flat(3), { cm: 20, qty: 20, poly: false, fabric: WHITE }); a.equal(j.best.id, 'dtg');
// 多色（7 色）黑色棉：版數偏多
j = P.judgePrint(flat(7), { cm: 28, qty: 500, poly: false, fabric: BLACK }); a.equal(j.screens, 8); a.ok(j.methods.find(m => m.id === 'screen').why.some(w => /版數偏多/.test(w.zh)));
// 白布上的白色不算一版
j = P.judgePrint(flat(3, { whites: 1 }), { cm: 28, qty: 200, poly: false, fabric: WHITE }); a.equal(j.screens, 2); a.ok(j.prep.some(p => /留布色/.test(p.zh)));
// 細線與低解析度
j = P.judgePrint(flat(1, { thinMm: 0.2, dpi: 90 }), { cm: 30, qty: 300, poly: false, fabric: NAVY });
a.ok(j.prep.some(p => /0\.2 公釐/.test(p.zh))); a.ok(j.prep.some(p => /90 dpi/.test(p.zh)));

// 全組合掃過一遍：一定有首選；送印前要處理提到的印法都不是「不建議」；文字裡也不會出現被判為不建議的印法名稱
const KEY = { screen: [/網版/, /screen/i], dtg: [/直噴|噴白墨/, /direct-to-garment|DTG/i], sub: [/昇華/, /sublimation/i] };
let n = 0;
for (const fabric of [WHITE, BLACK, NAVY, RED, GREY]) for (const poly of [true, false]) for (const qty of [1, 20, 49, 50, 200, 300, 301, 5000])
  for (const colors of [1, 2, 4, 6, 7, 9]) for (const photo of [false, true]) for (const thinMm of [0.2, 2]) for (const dpi of [80, 200, Infinity]) for (const cover of [0.2, 0.8]) for (const whites of [0, 1]) {
    const r = P.judgePrint({ colors, whites: Math.min(whites, colors), photo, thinMm, dpi, cover, hasBg: false }, { cm: 28, qty, poly, fabric });
    a.equal(r.methods.filter(m => m.status === 'best').length, 1); a.equal(r.methods[0].status, 'best'); a.equal(r.methods.length, 3);
    r.methods.forEach(m => a.ok(m.why.length, 'every method explains itself'));
    const no = r.methods.filter(m => m.status === 'no').map(m => m.id);
    for (const p of r.prep) { for (const id of p.m) a.ok(!no.includes(id), `prep mentions rejected ${id}: ${p.zh}`); for (const id of no) { a.ok(!KEY[id][0].test(p.zh), `zh prep names rejected ${id}: ${p.zh}`); a.ok(!KEY[id][1].test(p.en), `en prep names rejected ${id}: ${p.en}`); } }
    if (!poly || P.lum(fabric) < 0.45) a.equal(r.methods.find(m => m.id === 'sub').status, 'no');
    if (photo) { const s = r.methods.find(m => m.id === 'screen'); a.notEqual(s.status, 'best'); a.equal(s.status, qty < 50 ? 'no' : 'ok'); a.ok(/網點/.test(s.why[0].zh)); }
    n++;
  }

// 詢價單檢查
const today = new Date(2026, 11, 24), ok = { company: '測試股份有限公司', contact: '王小明', email: 'buyer@example.com', phone: '', item: 'sport', qty: '1,200', due: '2027-03-01', method: 'screen', notes: '' };
let v = P.validateEnquiry(ok, today); a.ok(v.ok); a.equal(v.data.qty, 1200);
v = P.validateEnquiry({}, today); a.deepEqual(Object.keys(v.errors).sort(), ['company', 'contact', 'email', 'item', 'qty']);
a.equal(P.validateEnquiry({ ...ok, email: 'buyer@example' }, today).errors.email, 'format');
a.equal(P.validateEnquiry({ ...ok, qty: '0' }, today).errors.qty, 'format');
a.equal(P.validateEnquiry({ ...ok, qty: '三百' }, today).errors.qty, 'format');
a.equal(P.validateEnquiry({ ...ok, due: '2026-12-01' }, today).errors.due, 'past');
a.equal(P.validateEnquiry({ ...ok, due: '2026-12-24' }, today).errors.due, undefined);
a.equal(P.validateEnquiry({ ...ok, phone: '12ab' }, today).errors.phone, 'format');
a.equal(P.validateEnquiry({ ...ok, phone: '02-2555-0000' }, today).errors.phone, undefined);
a.ok(P.validateEnquiry({ ...ok, due: '', method: '', phone: '' }, today).ok);
// ───── 第 3 輪：SVG 尺寸解析（純函式）─────
// 長度單位換成 px；0、負數、讀不懂的一律 null，百分比另外標記
const near = (x, y, e = 1e-6) => a.ok(Math.abs(x - y) <= e, `${x} ≠ ${y}`);
a.equal(P.svgLen('1200').px, 1200); a.equal(P.svgLen(' 600px ').px, 600); a.equal(P.svgLen('1in').px, 96); a.equal(P.svgLen('72pt').px, 96); a.equal(P.svgLen('6pc').px, 96);
near(P.svgLen('25.4mm').px, 96); near(P.svgLen('2.54cm').px, 96); near(P.svgLen('101.6Q').px, 96); a.equal(P.svgLen('2em').px, 32); a.equal(P.svgLen('.5in').px, 48); a.equal(P.svgLen('1e2').px, 100);
a.deepEqual(P.svgLen('100%'), { pct: 100 });
for (const bad of ['', null, undefined, 'auto', '0', '-5', '0mm', 'abc', '12 34', '10vw', 'NaNpx', '1,200']) a.equal(P.svgLen(bad), null, `svgLen(${bad})`);

// 根標籤：跳過 XML 宣告、註解、DOCTYPE（含 Illustrator 的 ENTITY 區塊），認得 svg: 前綴，不是 SVG 回 null
a.equal(P.svgRoot('<svg viewBox="0 0 1 1"/>').selfClose, true);
a.equal(P.svgRoot('<?xml version="1.0"?>\n<!-- <svg width="9"> -->\n<svg width=\'10\' height="20">x</svg>').attrs.width, '10');
a.equal(P.svgRoot('<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x.dtd" [\n<!ENTITY ns_svg "http://www.w3.org/2000/svg">\n]>\n<svg viewBox="0 0 5 5"></svg>').attrs.viewBox, '0 0 5 5');
a.equal(P.svgRoot('<!DOCTYPE svg [\n<!ENTITY ns "http://www.w3.org/2000/svg">\n<!ENTITY tpl "<svg width=\'1\' height=\'1\'>">\n]>\n<svg viewBox="0 0 9 9"></svg>').attrs.viewBox, '0 0 9 9');
a.equal(P.svgRoot('<svg:svg xmlns:svg="http://www.w3.org/2000/svg" viewBox="0 0 5 5"></svg:svg>').name, 'svg:svg');
a.equal(P.svgRoot('<svg data-note="a > b" viewBox="0 0 7 7"></svg>').attrs.viewBox, '0 0 7 7');
for (const bad of ['', null, 'hello', '<html><body><svg viewBox="0 0 1 1"/></body></html>', '<svgx width="1"/>', '{"svg":1}', '<!-- only a comment -->']) a.equal(P.svgRoot(bad), null, `svgRoot(${bad})`);

// 老闆第 2 輪的四張 SVG（原文照抄）：有沒有 width／height，解析出來的尺寸必須一樣
const AI = '<path d="M100 100h1000v400h-1000z" fill="none" stroke="#c8102e" stroke-width="6"/><path d="M180 180h200v240h-200zM460 180h200v240h-200z" fill="#003da5"/><circle cx="920" cy="300" r="120" fill="#ffb81c"/><path d="M180 460h840" stroke="#003da5" stroke-width="2"/><path d="M800 300h240" stroke="#c8102e" stroke-width="3"/></svg>';
const AI_FIXED = '<svg id="Layer_1" xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600">' + AI, AI_RESP = '<svg id="Layer_1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 600">' + AI;
const CR = '<rect width="400" height="300" fill="#0b6b4f"/><circle cx="200" cy="150" r="100" fill="#ffffff"/><path d="M130 150h140" stroke="#e0b020" stroke-width="1"/><text x="200" y="140" font-size="40" text-anchor="middle" fill="#0b6b4f" font-family="sans-serif">YL</text></svg>';
const CREST_WH = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">' + CR, CREST = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">' + CR;
const LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect x="40" y="40" width="720" height="320" rx="30" fill="#0b6b4f"/><circle cx="400" cy="200" r="120" fill="#ffffff"/><rect x="340" y="180" width="120" height="40" fill="#e0b020"/></svg>';
const dim = t => { const s = P.svgSize(t); return s.ok ? [s.w, s.h] : s.why; };
a.deepEqual(dim(AI_FIXED), [1200, 600]); a.deepEqual(dim(AI_RESP), [1200, 600]); a.equal(P.svgSize(AI_FIXED).from, 'size'); a.equal(P.svgSize(AI_RESP).from, 'viewBox');
a.deepEqual(dim(CREST_WH), [400, 300]); a.deepEqual(dim(CREST), [400, 300]); a.deepEqual(dim(LOGO_SVG), [800, 400]);
a.equal(P.svgSize(CREST).text, true); a.equal(P.svgSize(LOGO_SVG).text, false); a.equal(P.svgSize(LOGO_SVG).raster, false);
// 交給瀏覽器畫的版本：兩個檔只差根標籤原本有沒有寬高，改寫後根標籤都帶同樣的 width／height／viewBox，外框也一樣
const fA = P.svgFrame(AI_FIXED, P.svgSize(AI_FIXED), null, 700, 350), fB = P.svgFrame(AI_RESP, P.svgSize(AI_RESP), null, 700, 350);
a.ok(fA.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="700" height="350" viewBox="0 0 1200 600" preserveAspectRatio="none"><svg '));
a.ok(fB.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="700" height="350" viewBox="0 0 1200 600" preserveAspectRatio="none"><svg '));
const inner = f => { const r = P.svgRoot(f.slice(f.indexOf('<svg', 1))); return [r.attrs.width, r.attrs.height, r.attrs.viewBox, r.attrs.x, r.attrs.y]; };
a.deepEqual(inner(fA), ['1200', '600', '0 0 1200 600', '0', '0']); a.deepEqual(inner(fB), inner(fA));
a.deepEqual(inner(P.svgFrame(CREST, P.svgSize(CREST), null, 400, 300)), inner(P.svgFrame(CREST_WH, P.svgSize(CREST_WH), null, 400, 300)));
a.ok(fA.endsWith('</svg></svg>') && fB.endsWith('</svg></svg>')); a.equal((fA.match(/<svg/g) || []).length, 2);
// 取景框（裁到圖案範圍）寫在外層 viewBox，輸出像素四捨五入
a.ok(P.svgFrame(LOGO_SVG, P.svgSize(LOGO_SVG), [40, 40, 720, 320], 2100.4, 933.3).startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="2100" height="933" viewBox="40 40 720 320" preserveAspectRatio="none">'));

// 其他寫法：單位、只給一邊、百分比、style、沒有 viewBox、負的原點
const body = '<rect width="10" height="10"/></svg>';
near(dim(`<svg width="100mm" height="50mm" viewBox="0 0 1000 500">${body}`)[0], 100 * 96 / 25.4); near(dim(`<svg width="100mm" height="50mm" viewBox="0 0 1000 500">${body}`)[1], 50 * 96 / 25.4);
a.deepEqual(dim(`<svg width="720pt" height="360pt">${body}`), [960, 480]); a.equal(P.svgSize(`<svg width="720pt" height="360pt">${body}`).vb, null);
a.deepEqual(dim(`<svg width="100%" height="100%" viewBox="0 0 1000 500">${body}`), [1000, 500]);
a.deepEqual(dim(`<svg width="500" viewBox="0 0 1000 500">${body}`), [500, 250]); a.equal(P.svgSize(`<svg width="500" viewBox="0 0 1000 500">${body}`).from, 'width');
a.deepEqual(dim(`<svg height="100" viewBox="0 0 1000 500">${body}`), [200, 100]);
a.deepEqual(dim(`<svg style="width: 300px; height:150px" viewBox="0 0 1000 500">${body}`), [300, 150]);
a.deepEqual(dim(`<svg width="1" height="1" style="width:300px;height:150px" viewBox="0 0 1000 500">${body}`), [300, 150]);
a.deepEqual(dim(`<svg viewBox="-500,-250,1000,500">${body}`), [1000, 500]); a.deepEqual(P.svgSize(`<svg viewBox="-500,-250,1000,500">${body}`).vb, [-500, -250, 1000, 500]);
a.equal(P.svgSize(`<svg width="1200" height="300" viewBox="0 0 1000 500" preserveAspectRatio="none">${body}`).stretch, true); a.equal(P.svgSize(AI_FIXED).stretch, false);
a.deepEqual(dim(`<?xml version="1.0" encoding="utf-8"?>\n<!-- Generator: Adobe Illustrator 27.0 -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [\n<!ENTITY ns_extend "http://ns.adobe.com/Extensibility/1.0/">\n]>\n<svg version="1.1" id="Layer_1" x="0px" y="0px" viewBox="0 0 1000 500" style="enable-background:new 0 0 1000 500;" xml:space="preserve">${body}`), [1000, 500]);
// 讀不出尺寸就說讀不出，不拿瀏覽器的 300×150 預設框去猜
for (const t of [`<svg>${body}`, `<svg width="1200">${body}`, `<svg height="50mm">${body}`, `<svg width="100%" height="100%">${body}`, `<svg width="0" height="0">${body}`, `<svg viewBox="0 0 0 500">${body}`, `<svg viewBox="0 0 1000">${body}`, `<svg viewBox="a b c d" width="auto">${body}`, `<svg width="-10" height="20">${body}`])
  a.deepEqual(P.svgSize(t), { ok: false, why: 'nosize' }, t);
for (const t of ['', 'not an svg', '<html><svg viewBox="0 0 1 1"/></html>', '%PDF-1.7']) a.deepEqual(P.svgSize(t), { ok: false, why: 'notsvg' }, t);
// viewBox 寫不成四個數（瀏覽器會忽略它）但寬高齊全：照寬高，改寫時換成一個正確的 viewBox，不留兩個
let sz = P.svgSize(`<svg viewBox="0 0 640" width="640" height="480">${body}`); a.deepEqual([sz.w, sz.h, sz.vb], [640, 480, null]);
let fr = P.svgFrame(`<svg viewBox="0 0 640" width="640" height="480">${body}`, sz, null, 64, 48);
a.equal((fr.match(/viewBox=/g) || []).length, 2); a.ok(!/viewBox="0 0 640"/.test(fr)); a.deepEqual(inner(fr), ['640', '480', '0 0 640 480', '0', '0']);
// viewBox 的寬高是 0 或負數：照規格不會畫出東西，就算寬高齊全也回報讀不出尺寸
for (const t of [`<svg viewBox="0 0 0 0" width="640" height="480">${body}`, `<svg viewBox="0 0 -100 50" width="640" height="480">${body}`]) a.deepEqual(P.svgSize(t), { ok: false, why: 'nosize' }, t);
// 內嵌與外連圖片、文字（註解裡的不算）
sz = P.svgSize(`<svg viewBox="0 0 10 10"><image href="data:image/png;base64,AAAA" width="5" height="5"/></svg>`); a.deepEqual([sz.raster, sz.external], [true, false]);
sz = P.svgSize(`<svg viewBox="0 0 10 10"><image xlink:href="photo.jpg" width="5" height="5"/></svg>`); a.deepEqual([sz.raster, sz.external], [true, true]);
sz = P.svgSize(`<svg viewBox="0 0 10 10"><!-- <image href="x.png"/> <text>hi</text> --><rect width="1" height="1"/></svg>`); a.deepEqual([sz.raster, sz.external, sz.text], [false, false, false]);
// 改寫：去掉 XML 宣告、補 xlink 命名空間、自我結尾的根標籤、沒有結尾標籤就放棄
fr = P.svgFrame(`<?xml version="1.0"?><svg width="10mm" style="height:5mm;fill:red" x="30" viewBox="0 0 100 50"><image xlink:href="a.png"/></svg>`, P.svgSize(`<svg width="10mm" style="height:5mm;fill:red" viewBox="0 0 100 50"></svg>`), null, 100, 50);
a.ok(!/<\?xml/.test(fr)); a.ok(/xmlns:xlink=/.test(fr)); a.ok(!/height:5mm/.test(fr) && /fill:red/.test(fr)); a.ok(/ x="0"/.test(fr) && !/x="30"/.test(fr)); a.equal((fr.match(/ width="/g) || []).length, 2);
a.ok(P.svgFrame('<svg viewBox="0 0 4 2"/>', P.svgSize('<svg viewBox="0 0 4 2"/>'), null, 4, 2).endsWith('/></svg>'));
a.equal(P.svgFrame('<svg viewBox="0 0 4 2"><rect/>', P.svgSize('<svg viewBox="0 0 4 2"><rect/>'), null, 4, 2), null);
a.equal(P.svgFrame('nope', { ok: false, why: 'notsvg' }, null, 4, 2), null);

// ───── 檔案類型看檔頭，不看副檔名 ─────
const B = (...x) => Uint8Array.from(x.flatMap(v => typeof v === 'string' ? [...v].map(c => c.charCodeAt(0)) : [v]));
a.equal(P.sniff(B(0x89, 'PNG\r\n', 0x1a, '\n')), 'png'); a.equal(P.sniff(B(0xff, 0xd8, 0xff, 0xe0)), 'jpg'); a.equal(P.sniff(B('GIF89a')), 'gif'); a.equal(P.sniff(B('RIFF', 0, 0, 0, 0, 'WEBPVP8 ')), 'webp');
a.equal(P.sniff(B('%PDF-1.7')), 'pdf'); a.equal(P.sniff(B('%!PS-Adobe-3.0 EPSF-3.0')), 'eps'); a.equal(P.sniff(B('8BPS', 0, 1)), 'psd'); a.equal(P.sniff(B('II', 42, 0)), 'tiff'); a.equal(P.sniff(B('MM', 0, 42)), 'tiff');
a.equal(P.sniff(B(0, 0, 0, 0x18, 'ftypheic')), 'heic'); a.equal(P.sniff(B(0, 0, 0, 0x1c, 'ftypavif')), 'avif'); a.equal(P.sniff(B('PK', 3, 4)), 'zip'); a.equal(P.sniff(B(0x1f, 0x8b, 8)), 'gzip');
a.equal(P.sniff(B('<svg xmlns="x"/>')), 'xml'); a.equal(P.sniff(B(0xef, 0xbb, 0xbf, '\n  <?xml version="1.0"?>')), 'xml'); a.equal(P.sniff(B(0xff, 0xfe, '<', 0, 's', 0)), 'xml');
a.equal(P.sniff(B('hello, this is a text file')), 'other'); a.equal(P.sniff(new Uint8Array(0)), 'empty'); a.equal(P.sniff(null), 'empty'); a.equal(P.sniff(B('BM plain text that starts with BM')), 'other');
// 檔頭裡的像素尺寸與色彩模式
const png = (w, h, ct) => B(0x89, 'PNG\r\n', 0x1a, '\n', 0, 0, 0, 13, 'IHDR', w >>> 24, w >> 16 & 255, w >> 8 & 255, w & 255, h >>> 24, h >> 16 & 255, h >> 8 & 255, h & 255, 8, ct, 0, 0, 0, 1, 2, 3, 4);
a.deepEqual(P.imageInfo(png(12000, 9000, 6), 'png'), { w: 12000, h: 9000, cmyk: false, gray: false, palette: false, alpha: true });
a.equal(P.imageInfo(png(5, 5, 3), 'png').palette, true); a.equal(P.imageInfo(png(5, 5, 0), 'png').gray, true);
const jpg = n => B(0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc2, 0, 17, 8, 0x02, 0x58, 0x03, 0x20, n, 1, 0x11, 0, 0, 0, 0, 0, 0xff, 0xd9);
a.deepEqual(P.imageInfo(jpg(4), 'jpg'), { w: 800, h: 600, cmyk: true, gray: false }); a.equal(P.imageInfo(jpg(3), 'jpg').cmyk, false); a.equal(P.imageInfo(jpg(1), 'jpg').gray, true);
a.deepEqual(P.imageInfo(B('GIF89a', 0x20, 0x03, 0x58, 0x02, 0, 0, 0), 'gif'), { w: 800, h: 600, cmyk: false });
a.equal(P.imageInfo(B(0xff, 0xd8, 0xff), 'jpg'), null); a.equal(P.imageInfo(B('RIFF'), 'webp'), null);
// 傳到一半的檔：沒有收尾就不判讀
const pngOk = B(0x89, 'PNG\r\n', 0x1a, '\n', 'data', 0, 0, 0, 0, 'IEND', 0xae, 0x42, 0x60, 0x82);
a.equal(P.complete(pngOk, 'png'), true); a.equal(P.complete(pngOk.slice(0, 12), 'png'), false);
a.equal(P.complete(jpg(3), 'jpg'), true); a.equal(P.complete(jpg(3).slice(0, -2), 'jpg'), false);
a.equal(P.complete(B('GIF89a', 1, 2, 3, 0x3b), 'gif'), true); a.equal(P.complete(B('GIF89a', 1, 2, 3), 'gif'), false);
a.equal(P.complete(B('RIFF', 12, 0, 0, 0, 'WEBP', 1, 2, 3, 4, 5, 6, 7, 8), 'webp'), true); a.equal(P.complete(B('RIFF', 200, 0, 0, 0, 'WEBP', 1, 2), 'webp'), false);
a.equal(P.complete(B('BM', 20, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10), 'bmp'), true); a.equal(P.complete(B('BM', 99, 0, 0, 0, 0, 0, 0, 0), 'bmp'), false);

// 分析用畫布：只縮不放，寬與總像素都有上限
a.deepEqual(P.fitSize(1200, 600, 700, 490000), [700, 350]); a.deepEqual(P.fitSize(180, 90, 700, 490000), [180, 90]); a.deepEqual(P.fitSize(400, 300, 700, 490000), [400, 300]);
{ const [w, h] = P.fitSize(1000, 4000, 700, 490000); a.ok(w * h <= 490000 * 1.01 && w <= 700); near(h / w, 4, 0.02); }
{ const [w, h] = P.fitSize(8000, 6000, 2100, 3.2e6); a.ok(w <= 2100 && w * h <= 3.2e6 * 1.01); near(w / h, 4 / 3, 0.01); }
a.deepEqual(P.fitSize(5000, 1, 700, 490000), [700, 1]);

// 件數欄位：0、負數、空白、小數、過大、亂打，都給 1 到 100 萬的整數，並標示「不是原本填的」
a.deepEqual(P.qtyOf('300'), { n: 300, ok: true }); a.deepEqual(P.qtyOf('1,200'), { n: 1200, ok: true }); a.deepEqual(P.qtyOf(' 50 '), { n: 50, ok: true }); a.deepEqual(P.qtyOf(1000000), { n: 1000000, ok: true });
a.deepEqual(P.qtyOf('0'), { n: 1, ok: false }); a.deepEqual(P.qtyOf('-5'), { n: 1, ok: false }); a.deepEqual(P.qtyOf(''), { n: 1, ok: false }); a.deepEqual(P.qtyOf(null), { n: 1, ok: false }); a.deepEqual(P.qtyOf('   '), { n: 1, ok: false });
a.deepEqual(P.qtyOf('12.5'), { n: 12, ok: false }); a.deepEqual(P.qtyOf('9999999'), { n: 1000000, ok: false }); a.deepEqual(P.qtyOf('abc'), { n: 1, ok: false }); a.deepEqual(P.qtyOf('1e3'), { n: 1000, ok: true }); a.deepEqual(P.qtyOf('Infinity'), { n: 1, ok: false });
for (const raw of ['0', '-1', '', 'x', '0.2', '1e99', '-0', 'NaN']) { const q = P.qtyOf(raw); a.ok(Number.isInteger(q.n) && q.n >= 1 && q.n <= 1e6); a.ok(P.judgePrint(flat(2), { cm: 28, qty: q.n, poly: false, fabric: BLACK }).best); }

// 最細筆畫：上方數字和「送印前要處理」同一個來源，說法不會一邊「<」一邊「約」
a.deepEqual(P.thinText(0.3, false), { kpi: '0.3 mm', zh: '約 0.3 公釐', en: 'about 0.3 mm' });
a.deepEqual(P.thinText(0.3, true), { kpi: '< 0.3 mm', zh: '不到 0.3 公釐', en: 'under 0.3 mm' });
a.equal(P.thinText(0.46, false).kpi, '0.46 mm'); a.equal(P.thinText(0.499, false).kpi, '0.49 mm'); a.equal(P.thinText(0.5, false).kpi, '0.5 mm'); a.equal(P.thinText(0.557, false).kpi, '0.6 mm'); a.equal(P.thinText(0.02, true).kpi, '< 0.1 mm');
for (const mm of [0.05, 0.2, 0.39, 0.44, 0.45, 0.47, 0.499]) for (const lt of [false, true]) for (const fabric of [WHITE, BLACK]) for (const qty of [10, 300]) {
  const r = P.judgePrint(flat(2, { thinMm: mm, thinLt: lt }), { cm: 28, qty, poly: false, fabric }), t = P.thinText(mm, lt), p = r.prep.filter(x => /最細的筆畫/.test(x.zh));
  a.equal(r.thin, true); a.equal(p.length, 1); a.ok(p[0].zh.includes(t.zh) && p[0].en.includes(t.en));
  a.ok(lt ? /不到/.test(p[0].zh) && !/約/.test(p[0].zh) && /under/.test(p[0].en) : /約/.test(p[0].zh) && !/不到/.test(p[0].zh) && /about/.test(p[0].en));
  a.ok(parseFloat(t.kpi.replace('< ', '')) < 0.5, `${mm} is flagged as thin, so the number shown must be below the 0.5 mm threshold: ${t.kpi}`);
}
// 老闆那張三色圖印 28 公分：筆畫 2 單位、圖案含筆畫寬 1006 單位，實際 0.557 公釐，不低於門檻，不該警告；縮到 24 公分才會
a.equal(P.judgePrint(flat(3, { thinMm: 2 / 1006 * 280 }), { cm: 28, qty: 300, poly: false, fabric: BLACK }).thin, false);
a.equal(P.judgePrint(flat(3, { thinMm: 2 / 1006 * 240 }), { cm: 24, qty: 300, poly: false, fabric: BLACK }).thin, true);

// 讀得到但讀不準的地方：一律寫進「送印前要處理」
const has = (r, re) => r.prep.some(p => re.test(p.zh)), hasEn = (r, re) => r.prep.some(p => re.test(p.en));
j = P.judgePrint(flat(2, { clash: ['#1C1C1E'] }), { cm: 28, qty: 200, poly: false, fabric: BLACK }); a.ok(has(j, /#1C1C1E 和布料顏色幾乎一樣/)); a.ok(hasEn(j, /#1C1C1E in the artwork is almost the same/));
j = P.judgePrint(flat(3, { clash: ['#111111', '#1A1A1A'] }), { cm: 28, qty: 200, poly: false, fabric: BLACK }); a.ok(has(j, /#111111、#1A1A1A/)); a.ok(hasEn(j, /#111111, #1A1A1A in the artwork are almost/));
a.ok(!has(P.judgePrint(flat(2), { cm: 28, qty: 200, poly: false, fabric: BLACK }), /幾乎一樣|半透明|連結了|內嵌了點陣圖|轉成外框|CMYK|壓縮過/));
const FLAG = { soft: /半透明或柔邊/, external: /連結了檔案以外的圖片/, raster: /內嵌了點陣圖/, text: /還沒轉成外框/, cmyk: /CMYK 的 JPG/, lossy: /壓縮過的圖檔/ };
for (const k of Object.keys(FLAG)) for (const fabric of [WHITE, BLACK, RED]) for (const qty of [5, 500]) for (const poly of [true, false])
  a.ok(has(P.judgePrint(flat(3, { flags: { [k]: true } }), { cm: 28, qty, poly, fabric }), FLAG[k]), `flag ${k} must always reach the customer`);
j = P.judgePrint(flat(3, { flags: { external: true, raster: true } }), { cm: 28, qty: 200, poly: false, fabric: BLACK }); a.ok(has(j, FLAG.external) && !has(j, FLAG.raster));
// 照片本來就是連續調，不提壓縮雜訊（那一條講的是色塊圖的顏色數）
a.ok(!has(P.judgePrint(flat(8, { photo: true, flags: { lossy: true } }), { cm: 28, qty: 200, poly: false, fabric: BLACK }), FLAG.lossy));
// 加了旗標以後，「送印前要處理」仍然不會提到被判為不建議的印法
for (const fabric of [WHITE, BLACK, NAVY]) for (const poly of [true, false]) for (const qty of [1, 60, 5000]) for (const photo of [false, true]) {
  const r = P.judgePrint(flat(photo ? 8 : 3, { photo, thinMm: 0.2, thinLt: true, hasBg: true, clash: ['#000000'], flags: { soft: true, external: true, raster: true, text: true, cmyk: true, lossy: true } }), { cm: 28, qty, poly, fabric });
  const no = r.methods.filter(m => m.status === 'no').map(m => m.id);
  for (const p of r.prep) for (const id of no) { a.ok(!KEY[id][0].test(p.zh), `zh prep names rejected ${id}: ${p.zh}`); a.ok(!KEY[id][1].test(p.en), `en prep names rejected ${id}: ${p.en}`); }
}
// 件數是 1 的時候英文不寫 1 pcs
a.ok(!/\b1 pcs\b/.test(JSON.stringify(P.judgePrint(flat(3), { cm: 28, qty: 1, poly: true, fabric: BLACK }))));
// 英文統一美式拼法
for (const fabric of [WHITE, BLACK, GREY]) for (const poly of [true, false]) for (const photo of [false, true]) for (const qty of [1, 200, 5000]) {
  const r = P.judgePrint(flat(photo ? 8 : 3, { photo, thinMm: 0.2, cover: 0.8, whites: 1, hasBg: true, dpi: 100, clash: ['#000000'], flags: { soft: true, raster: true, text: true, cmyk: true, lossy: true } }), { cm: 28, qty, poly, fabric });
  const en = [...r.prep.map(p => p.en), ...r.methods.flatMap(m => m.why.map(w => w.en))].join(' ');
  a.ok(!/colour|fibre|enquir|\bgrey\b|centre|metre/i.test(en), en.match(/\S*(colour|fibre|enquir|grey|centre|metre)\S*/i));
}

console.log(`parse: ok（${n} 種印花組合沒有互相矛盾的建議）`);
