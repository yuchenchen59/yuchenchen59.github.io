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
// 漸層：白色聚酯選昇華，黑色棉選直噴，網版都不建議
j = P.judgePrint(flat(8, { photo: true }), { cm: 28, qty: 200, poly: true, fabric: WHITE }); a.equal(j.best.id, 'sub'); a.equal(st(j, 'screen'), 'no');
j = P.judgePrint(flat(8, { photo: true }), { cm: 28, qty: 200, poly: false, fabric: BLACK }); a.equal(j.best.id, 'dtg'); a.equal(st(j, 'sub'), 'no'); a.equal(st(j, 'screen'), 'no');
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
    if (photo) a.equal(r.methods.find(m => m.id === 'screen').status, 'no');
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
console.log(`parse: ok（${n} 種印花組合沒有互相矛盾的建議）`);
