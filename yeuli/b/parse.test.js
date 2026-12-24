// 在 b/ 資料夾內執行：node parse.test.js
const a = require('assert'), P = require('./parse.js'), now = new Date(2026, 11, 24);
const st = (r, id) => r.records.find(x => x.id === id).status;

a.equal(P.cnNum('三百五'), 350); a.equal(P.cnNum('兩千'), 2000); a.equal(P.cnNum('1.5萬'), 15000); a.equal(P.cnNum('十二'), 12); a.equal(P.cnNum('five'), 5);

/* 公部門規格：近五年實績要用今天的日期往回算 */
const GOV = `機關採購規格（範例）
採購標的：短袖運動上衣 12,000 件，分四種尺寸
布料成分：聚酯纖維 90% 以上，重量 150 g/m² 正負 5%
色牢度應符合 CNS 1494，並檢附 TAF 認可實驗室出具之檢驗報告
左胸網版印花單色識別標誌
廠商應於簽約後 10 日內提送樣品 3 件
履約期限：樣品確認後 90 日曆天內完成交貨
產品須為臺灣製造
投標廠商應檢附近五年內同類服裝承攬實績證明
驗收時每批抽驗 1%`;
let r = P.parseSpec(GOV, now);
a.equal(r.kind, 'gov'); a.equal(r.f.item.key, 'sport'); a.equal(r.f.item.text, '短袖運動上衣');
a.equal(r.f.qty.n, 12000); a.equal(r.f.due.days, 90); a.equal(r.f.due.work, false);
a.deepEqual(r.f.print.methods, ['screen']); a.deepEqual(r.f.test.std, ['CNS 1494']); a.ok(r.f.origin.taiwan); a.ok(r.f.sample);
a.equal(r.f.test.text, '色牢度應符合 CNS 1494，並檢附 TAF 認可實驗室出具之檢驗報告'); a.equal(r.f.fabric.text, '聚酯纖維 90% 以上，重量 150 g/m² 正負 5%'); a.equal(r.f.due.text, '樣品確認後 90 日曆天內完成交貨');
a.equal(r.years, 5); a.equal(r.cutoff, '2021/12/24');
a.equal(st(r, 'mnd-sport'), 'out', '2020/6 的案子在 2026/12/24 已超過五年');
a.equal(st(r, 'mnd-jacket'), 'in', '2022/5 仍在五年內');
a.equal(st(r, 'nb'), 'none', '驗廠不是承攬實績，不套年限');
a.ok(r.records.find(x => x.id === 'mnd-sport').similar);
a.deepEqual(r.missing, ['pack']); a.equal(r.done, 6);
a.deepEqual(r.match.map(x => x.k), ['item', 'cap', 'print', 'origin']);
a.ok(Math.abs(r.match[1].share - 12000 / 700000) < 1e-9);
a.deepEqual(r.ask, ['fabric', 'test', 'sample', 'due']);
a.equal(r.others, 1);
a.deepEqual(r.steps, { cut: true, print: true, sew: true, pack: true });

/* 年限邊界：同一份規格換一個「今天」，結果要跟著變 */
a.equal(st(P.parseSpec(GOV, new Date(2025, 5, 15)), 'mnd-sport'), 'edge', '2025/6/15 往回五年落在 2020/6 當月，需確認日期');
a.equal(st(P.parseSpec(GOV, new Date(2025, 4, 31)), 'mnd-sport'), 'in');
a.equal(st(P.parseSpec(GOV, new Date(2025, 6, 1)), 'mnd-sport'), 'out');
a.equal(st(P.parseSpec(GOV, new Date(2027, 5, 1)), 'mnd-jacket'), 'out', '2027/6 起 2022/5 的案子也超過五年');
r = P.parseSpec('投標廠商應具近三年內同類實績', now); a.equal(r.years, 3); a.equal(st(r, 'mnd-jacket'), 'out');
r = P.parseSpec('需提供同類服裝實績證明', now); a.equal(r.years, null); a.equal(st(r, 'mnd-sport'), 'none');
a.equal(P.recordStatus({ y: 2010, m: 0 }, new Date(2010, 5, 1)), 'edge');

/* 品牌規格 */
r = P.parseSpec(`品牌採購規格（範例）
品項：男款短袖機能運動上衣，圓領
數量：8,000 件，3 色，尺寸 S 到 2XL
布料：100% 聚酯纖維，吸濕排汗，140 g/m²
印花：前胸數位昇華，左袖網版印 LOGO
包裝：單件摺疊入袋，貼條碼貼紙，每箱 50 件
交期：2027/4/30 前出貨
產地：須為台灣製造
供應商須通過品牌驗廠`, now);
a.equal(r.kind, 'brand'); a.equal(r.f.item.key, 'sport'); a.equal(r.f.qty.n, 8000); a.equal(r.f.sizes.text, 'S–2XL');
a.deepEqual(r.f.print.methods, ['screen', 'sub']); a.equal(r.f.due.date, '2027/4/30'); a.equal(r.f.due.daysLeft, 127); a.ok(r.f.pack); a.ok(r.f.audit);
a.deepEqual(r.missing, []); a.equal(r.cutoff, null); a.ok(r.records.every(x => x.status === 'none'));
a.deepEqual(r.match.map(x => x.k), ['item', 'cap', 'print', 'origin', 'pack', 'audit']);

/* 英文規格 */
r = P.parseSpec(`Public tender spec (sample)
Item: short-sleeve sports top, 12,000 pcs
Fabric: at least 90% polyester, 150 gsm ±5%
Colour fastness to CNS 1494, with a test report from a TAF-accredited laboratory
One-colour screen-printed emblem on left chest
Three pre-production samples within 10 days of contract signing
Delivery within 90 calendar days of sample approval
Goods must be made in Taiwan
Bidders must provide references for similar garments completed within the past five years`, now);
a.equal(r.kind, 'gov'); a.equal(r.f.item.key, 'sport'); a.equal(r.f.qty.n, 12000); a.equal(r.f.due.days, 90); a.equal(r.years, 5);
a.equal(r.f.sample.text, 'Three pre-production samples within 10 days of contract signing', '標題列的 (sample) 不能被當成樣品要求');
a.equal(st(r, 'mnd-sport'), 'out'); a.equal(st(r, 'mnd-jacket'), 'in'); a.ok(r.f.origin.taiwan); a.deepEqual(r.f.print.methods, ['screen']);
r = P.parseSpec(`Style: Men's polo shirt
Quantity: 2,500 pcs, sizes S to 2XL
Decoration: embroidered logo on left chest
Delivery: ex-factory by 2027-03-31`, now);
a.equal(r.f.item.key, 'polo'); a.equal(r.f.qty.n, 2500); a.equal(r.f.sizes.text, 'S–2XL'); a.equal(r.f.due.date, '2027/3/31');
a.deepEqual(r.f.print.other, ['emb']); a.ok(!r.match.some(x => x.k === 'print'), '刺繡不在公開的三種印法內，不能列為有對應'); a.ok(r.ask.includes('deco:emb'));

/* 其他情況 */
r = P.parseSpec('防寒夾克 3,000 件，民國 116 年 3 月 31 日前交貨，不印花', now);
a.equal(r.f.item.key, 'jacket'); a.equal(r.match[0].s, 'ref'); a.equal(r.f.due.date, '2027/3/31'); a.ok(r.f.print.none); a.equal(r.steps.print, false);
a.ok(r.records.find(x => x.id === 'mnd-jacket').similar);
/* 整份規格寫成一行、用逗號串起來 */
r = P.parseSpec('防寒夾克 3,000 件，民國 116 年 3 月 31 日前交貨，須為臺灣製造，投標廠商應具近三年內同類實績', now);
a.equal(r.f.qty.n, 3000, '同一行有「實績」不能讓數量被略過'); a.equal(r.f.due.date, '2027/3/31'); a.equal(r.f.due.daysLeft, 97);
a.equal(r.f.origin.text, '須為臺灣製造'); a.equal(r.f.record.text, '投標廠商應具近三年內同類實績'); a.equal(r.years, 3);
a.equal(st(r, 'mnd-jacket'), 'out'); a.equal(st(r, 'mnd-sport'), 'out'); a.deepEqual(r.missing, ['fabric', 'print', 'sizes', 'pack']);
r = P.parseSpec('Polo shirts, 2,500 pcs, screen print on left chest, made in Taiwan, delivery within 60 days of PO', now);
a.equal(r.f.item.key, 'polo'); a.equal(r.f.qty.n, 2500); a.equal(r.f.due.days, 60); a.equal(r.f.origin.text, 'made in Taiwan'); a.equal(r.f.print.text, 'screen print on left chest');
r = P.parseSpec('POLO 衫 80 萬件', now); a.equal(r.f.qty.n, 800000); a.equal(r.match.find(x => x.k === 'cap').s, 'ask'); a.ok(r.ask.includes('cap'));
r = P.parseSpec('圓領 T 恤 500 件，2026/1/5 交貨', now); a.equal(r.f.item.key, 'knit'); a.ok(r.f.due.past);
r = P.parseSpec('每箱 50 件，抽驗 3 件', now); a.equal(r.f.qty, undefined);
r = P.parseSpec('', now); a.ok(r.empty); a.equal(r.done, 0); a.equal(r.missing.length, 7); a.equal(r.steps, null);
console.log('parse: ok');
