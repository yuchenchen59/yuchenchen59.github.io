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

/* ===== 第 2 輪：整段自然語句。原則：讀不準就留空並列入「還需要補」，不給錯的值 ===== */
const P2 = t => P.parseSpec(t, now);

/* 老闆的原文 1（英文，以句號切句） */
r = P2('We need 300 hoodies with an embroidered chest logo, sizes XS to XL, heavyweight cotton fleece. Delivery within 45 days after sample approval. Please confirm factory audit status.');
a.equal(r.f.item.key, 'casual'); a.equal(r.f.qty.n, 300, '沒寫 pcs 的 300 hoodies 要讀得到');
a.equal(r.f.fabric.text, 'heavyweight cotton fleece', '每列只顯示相關的那一句'); a.equal(r.f.sizes.text, 'XS–XL');
a.equal(r.f.due.kind, 'dur'); a.equal(r.f.due.days, 45); a.equal(r.f.due.text, 'Delivery within 45 days after sample approval');
a.equal(r.f.due.value, 'within 45 days after sample approval', '帶入表單的交期只能是交期');
a.equal(r.f.audit.text, 'Please confirm factory audit status'); a.ok(r.f.sample.anchor, '只在交期裡提到樣品確認，不另外重複整句');
a.deepEqual(r.f.print.other, ['emb']); a.deepEqual(r.f.print.methods, []); a.equal(r.f.print.text, 'embroidered chest logo');
a.equal(r.steps.print, false, '只做刺繡時印花站不亮'); a.ok(!r.match.some(x => x.k === 'print')); a.ok(r.match.some(x => x.k === 'deco' && x.s === 'ask')); a.ok(r.ask.includes('deco:emb'));
a.deepEqual(r.missing, ['pack']);
for (const k of ['fabric', 'audit']) a.ok(r.f[k].text.length < 40, k + ' 不能塞整段');

/* 老闆的原文 2（中文一整句） */
r = P2('我們是運動品牌，想做訓練用 POLO 衫 5,000 件，吸濕排汗布料，胸口數位昇華全版印花，尺寸 S 到 2XL，2027 年 4 月底前交貨，需要先打樣 2 件確認。');
a.equal(r.f.item.key, 'polo', '「運動品牌」不是品項'); a.equal(r.f.qty.n, 5000, '打樣 2 件不是數量');
a.equal(r.f.due.kind, 'day'); a.equal(r.f.due.date, '2027/4/30', '4 月底 = 4/30'); a.equal(r.f.due.daysLeft, 127); a.equal(r.f.due.value, '2027/4/30');
a.equal(r.f.due.text, '2027 年 4 月底前交貨'); a.equal(r.f.sample.text, '需要先打樣 2 件確認', '同一句有打樣不能蓋掉交期');
a.deepEqual(r.f.print.methods, ['sub']); a.equal(r.f.print.text, '胸口數位昇華全版印花'); a.equal(r.f.fabric.text, '吸濕排汗布料'); a.equal(r.f.sizes.text, 'S–2XL');
a.ok(!r.missing.includes('due')); a.deepEqual(r.missing, ['pack']);

/* 老闆的原文 3：need by / by 日期 */
r = P2('POLO shirts 2,000 pcs, screen print, need by 2027-02-10');
a.equal(r.f.due.date, '2027/2/10'); a.equal(r.f.due.daysLeft, 48); a.equal(r.f.qty.n, 2000); a.equal(r.f.due.text, 'need by 2027-02-10');
r = P2('5,000 polo shirts, sublimation print, by 2027-02-10.'); a.equal(r.f.qty.n, 5000, '5,000 polo shirts'); a.equal(r.f.due.date, '2027/2/10'); a.equal(r.f.item.key, 'polo');
r = P2('Looking for 1,200 running singlets. Need them in hand by March 15, 2027.'); a.equal(r.f.due.date, '2027/3/15'); a.equal(r.f.qty.n, 1200); a.equal(r.f.item.key, 'sport');

/* 老闆的防寒夾克：寫成一行，投標截止日不能當交期；年限從截止日往回算 */
const JACKET = '防寒夾克 3,000 件，投標截止日 2027 年 6 月 30 日，投標廠商應具近五年內同類實績，115 年 12 月 31 日前交貨';
r = P2(JACKET);
a.equal(r.f.due.date, '2026/12/31', '民國 115 年 12 月 31 日 = 2026/12/31，不是投標截止日'); a.equal(r.f.due.daysLeft, 7); a.ok(r.f.due.roc);
a.equal(r.f.bid.date, '2027/6/30'); a.deepEqual(r.base, { kind: 'bid', date: '2027/6/30' }); a.equal(r.cutoff, '2022/6/30');
a.equal(st(r, 'mnd-jacket'), 'out', '照截止日 2027/6/30 算，2022/5 已超過五年'); a.equal(st(r, 'mnd-sport'), 'out');
a.ok(r.f.due.beforeBid, '交期早於投標截止日要提醒'); a.equal(r.f.qty.n, 3000); a.equal(r.f.item.key, 'jacket');
/* 同一份分行寫，結果要一樣 */
let r2 = P2('採購標的：防寒夾克 3,000 件\n投標截止日：2027 年 6 月 30 日\n投標廠商應具近五年內同類實績\n交貨期限：民國 115 年 12 月 31 日前交貨\n逾期每日罰款契約金額千分之一');
a.equal(r2.f.due.date, r.f.due.date); a.equal(r2.cutoff, r.cutoff); a.equal(r2.f.bid.date, r.f.bid.date); a.equal(r2.others, 1);
/* 沒有截止日才用今天 */
r = P2('防寒夾克 3,000 件，投標廠商應具近五年內同類實績，116 年 12 月 31 日前交貨');
a.deepEqual(r.base, { kind: 'today', date: '2026/12/24' }); a.equal(r.cutoff, '2021/12/24'); a.equal(st(r, 'mnd-jacket'), 'in'); a.equal(r.f.due.date, '2027/12/31');
/* 只有投標截止日、沒有交期：交期留空並列入還需要補 */
r = P2('防寒夾克 3,000 件，投標截止日 2027 年 6 月 30 日'); a.equal(r.f.due, undefined); a.ok(r.missing.includes('due')); a.equal(r.f.bid.date, '2027/6/30');
r = P2('Bid deadline: 15 January 2027. Delivery: within 90 days after contract award. Item: cold-weather jackets, 3,000 pcs. Bidders must show references within the past three years.');
a.equal(r.f.bid.date, '2027/1/15'); a.equal(r.f.due.kind, 'dur'); a.equal(r.f.due.days, 90); a.equal(r.f.due.value, 'within 90 days after contract award'); a.equal(r.cutoff, '2024/1/15'); a.equal(st(r, 'mnd-jacket'), 'out');
r = P2('Tender closes 30 June 2027; goods to be delivered by 31 December 2027. 2,500 sets of tracksuits. Supplier must have passed a factory audit within the last 3 years.');
a.equal(r.f.bid.date, '2027/6/30'); a.equal(r.f.due.date, '2027/12/31'); a.equal(r.f.qty.n, 2500); a.equal(r.f.qty.unit, 'set');
a.equal(r.auditYears, 3); a.equal(r.auditCutoff, '2024/6/30'); a.equal(st(r, 'nb'), 'out'); a.equal(st(r, 'asics'), 'out'); a.equal(st(r, 'reebok'), 'in');
/* 開標日、決標後 N 天 */
r = P2('本案採購運動服一批，計上衣 6,000 件、長褲 6,000 件。開標日期：116 年 2 月 5 日。得標廠商應於決標次日起 120 日曆天內交貨。投標廠商須檢附截止投標日前 5 年內曾完成與本案同性質之實績證明。');
a.equal(r.f.bid.date, '2027/2/5'); a.ok(r.f.bid.open); a.equal(r.f.due.kind, 'dur'); a.equal(r.f.due.days, 120, '開標日不是交期，決標後 120 天才是');
a.ok(r.f.qty.unclear, '兩筆數量看不出總數：不猜'); a.ok(r.missing.includes('qty')); a.ok(!r.match.some(x => x.k === 'cap')); a.equal(r.cutoff, '2022/2/5');
/* 近三年內須有驗廠紀錄：驗廠年份也要套年限 */
r = P2('供應商近三年內須有驗廠紀錄'); a.equal(r.auditYears, 3); a.equal(r.auditCutoff, '2023/12/24'); a.equal(st(r, 'nb'), 'out'); a.equal(st(r, 'asics'), 'out'); a.equal(st(r, 'reebok'), 'in');
a.deepEqual(r.match.find(x => x.k === 'audit').inside, ['reebok']);

/* ---- 自己加的：採購會寫的中英文規格 ---- */
/* 1 員工制服：約略數量、只做刺繡、沒寫年份的「明年 3 月中」 */
r = P2('您好，我們公司要做員工制服，POLO衫大概800件左右，左胸繡公司LOGO，顏色深藍，S~3XL，希望明年3月中前可以拿到，請問交期來得及嗎？');
a.equal(r.f.item.key, 'polo'); a.equal(r.f.qty.n, 800); a.ok(r.f.qty.approx); a.deepEqual(r.f.print.other, ['emb']); a.equal(r.steps.print, false); a.equal(r.f.sizes.text, 'S–3XL');
a.equal(r.f.due.kind, 'month'); a.equal(r.f.due.y, 2027); a.equal(r.f.due.mo, 3); a.equal(r.f.due.part, 'mid'); a.equal(r.f.due.value, '明年3月中', '只寫到月中：照原文帶入，不補日期');
/* 2 兩個品項各有數量：相加並列出明細，品項不亂選 */
r = P2("We'd like a quote for 5,000 polo shirts and 2,000 hoodies. Polo: cotton pique 220gsm, embroidered logo. Hoodies: screen print on back. Ship by end of May 2027.");
a.deepEqual(r.f.item.multi, ['polo', 'casual']); a.equal(r.f.qty.n, 7000); a.deepEqual(r.f.qty.parts, [{ key: 'polo', n: 5000 }, { key: 'casual', n: 2000 }]);
a.equal(r.f.due.date, '2027/5/31'); a.deepEqual(r.f.print.methods, ['screen']); a.deepEqual(r.f.print.other, ['emb']); a.equal(r.steps.print, true); a.equal(r.f.fabric.text, 'cotton pique 220gsm');
r = P2('POLO 衫 2,000 件、T 恤 3,000 件，3 月底前交貨'); a.deepEqual(r.f.item.multi, ['polo', 'knit']); a.equal(r.f.qty.n, 5000); a.equal(r.f.due.date, '2027/3/31'); a.ok(r.f.due.assumed); a.equal(r.f.due.value, '3 月底');
r = P2('POLO 衫和 T 恤各 500 件'); a.deepEqual(r.f.item.multi, ['polo', 'knit']); a.equal(r.f.qty, undefined, '「各 500 件」不知道總數');
/* 3 沒有逗號、用空白隔開 */
r = P2('T恤500件 網版印花單色 4/30前交貨');
a.equal(r.f.item.key, 'knit'); a.equal(r.f.qty.n, 500); a.equal(r.f.print.text, '網版印花單色'); a.equal(r.f.due.date, '2027/4/30'); a.ok(r.f.due.assumed, '沒寫年份要標示');
a.equal(r.f.due.text, '4/30前交貨'); a.equal(r.f.due.value, '4/30', '表單只帶日期，不帶整句');
/* 4 日／月順序分不出來：不猜 */
r = P2('Order: 10k tees, DTG print front, due 10/02/2027.');
a.equal(r.f.qty.n, 10000); a.equal(r.f.due.kind, 'amb'); a.deepEqual(r.f.due.amb, ['2027/10/2', '2027/2/10']); a.equal(r.f.due.value, ''); a.ok(r.missing.includes('due'));
r = P2('T-shirts 2,000 pcs, delivery 31/03/2027'); a.equal(r.f.due.date, '2027/3/31', '31 不可能是月份，讀得出來');
/* 5 條列英文：數量沒單位、Print: none、每箱件數、幾週 */
r = P2('Qty 3000. Item: knit T-shirt. Fabric 180gsm combed cotton. Print: none. Packing: 50 pcs per carton. Lead time: 6 weeks from PO.');
a.equal(r.f.qty.n, 3000); a.equal(r.f.item.key, 'knit'); a.ok(r.f.print.none); a.equal(r.steps.print, false); a.equal(r.f.pack.text, '50 pcs per carton');
a.equal(r.f.due.kind, 'dur'); a.equal(r.f.due.n, 6); a.equal(r.f.due.unit, 'week'); a.equal(r.f.due.days, 42); a.equal(r.f.due.value, '6 weeks from PO');
/* 6 中文數字、尺寸清單、報價期限不是交期、季 */
r = P2('需求：圓領衫，數量三千五百件，純棉 20 支，前後網印，尺寸 S/M/L/XL，月底前報價，交期 2027 年第一季。');
a.equal(r.f.qty.n, 3500); a.equal(r.f.sizes.text, 'S / M / L / XL'); a.equal(r.f.due.kind, 'quarter'); a.equal(r.f.due.q, 1); a.equal(r.f.due.date, '2027/3/31'); a.deepEqual(r.f.print.methods, ['screen']);
r = P2('Please quote by Jan 5. Delivery within 45 days.'); a.equal(r.f.due.kind, 'dur'); a.equal(r.f.due.days, 45, '報價期限不是交期');
/* 7 數量範圍、熱轉印、盡快 */
r = P2('我們想訂 300-500 件帽T，熱轉印，盡快交貨');
a.equal(r.f.qty.n, 300); a.equal(r.f.qty.max, 500); a.equal(r.f.item.key, 'casual'); a.deepEqual(r.f.print.other, ['ht']); a.equal(r.steps.print, false); a.equal(r.f.due.kind, 'asap');
/* 8 樣品日期與大貨交期在同一句；付款天數不是交期 */
r = P2('2,000 pcs polo shirts. Samples by 2027-01-15, bulk delivery by 2027-03-31. Payment 30 days after delivery.');
a.equal(r.f.due.date, '2027/3/31', '樣品日期不是交期'); a.equal(r.f.sample.text, 'Samples by 2027-01-15'); a.equal(r.f.qty.n, 2000); a.equal(r.others, 1);
/* 9 五件式、套、簽約後 N 日、投標截止日寫在最後 */
r = P2('五件式運動服 8,000 套，簽約後 150 日內交貨，須為臺灣製造，近五年內須有同類實績，投標截止日 116 年 1 月 20 日');
a.equal(r.f.qty.n, 8000, '「五件式」不是 5 件'); a.equal(r.f.qty.unit, 'set'); a.equal(r.f.due.days, 150); a.equal(r.f.due.value, '簽約後 150 日內交貨'); a.equal(r.f.bid.date, '2027/1/20');
a.equal(r.cutoff, '2022/1/20'); a.equal(st(r, 'mnd-sport'), 'out'); a.equal(st(r, 'mnd-jacket'), 'in'); a.ok(r.records.find(x => x.id === 'mnd-sport').similar);
/* 10 起訂量、每色數量：不是訂購總數，數量留空 */
r = P2('Looking for a supplier for polo shirts, MOQ 300 pcs? We need 1,500 pcs per colour in 3 colours, delivery in April.');
a.equal(r.f.qty, undefined); a.ok(r.missing.includes('qty')); a.equal(r.f.due.kind, 'month'); a.equal(r.f.due.mo, 4); a.equal(r.f.due.y, 2027); a.ok(r.f.due.assumed); a.equal(r.f.due.value, 'April');
r = P2('POLO 衫 500 件，其中 S 號 100 件、M 號 200 件、L 號 200 件，報價有效期至 2027/1/31'); a.equal(r.f.qty.n, 500, '尺寸明細不重複計算'); a.equal(r.f.due, undefined, '報價有效期不是交期');
r = P2('短袖 T 恤 2 萬件，交期 30~45 天，網版 3 色，每箱 100 件，抽驗 13 件'); a.equal(r.f.qty.n, 20000); a.equal(r.f.due.days, 45); a.equal(r.f.due.value, '30~45 天');
/* 11 交貨地點不是交期；句中的「交期：」也算標籤 */
r = P2('品項：POLO 衫\n數量：1,200 件\n交貨地點：台北市大同區萬全街 23 號'); a.equal(r.f.due, undefined); a.ok(r.missing.includes('due')); a.equal(r.f.qty.n, 1200);
r = P2('排汗衫 2000件，數位直噴，交期：農曆年前'); a.equal(r.f.due.kind, 'text'); a.equal(r.f.due.value, '農曆年前'); a.equal(r.f.item.key, 'sport'); a.deepEqual(r.f.print.methods, ['dtg']);
r = P2('Delivery to Taipei warehouse by 2027-03-31, 500+ pcs polo shirts'); a.equal(r.f.due.date, '2027/3/31'); a.equal(r.f.qty.n, 500); a.ok(r.f.qty.min);
/* 12 其他日期寫法 */
r = P2('運動上衣一萬兩千件，預計 115 年 12 月交貨'); a.equal(r.f.qty.n, 12000); a.equal(r.f.due.kind, 'month'); a.equal(r.f.due.y, 2026); a.equal(r.f.due.mo, 12); a.equal(r.f.due.value, '115 年 12 月');
r = P2('需要在 5/20 活動前收到，帽T 150 件'); a.equal(r.f.due.date, '2027/5/20'); a.ok(r.f.due.assumed); a.equal(r.f.qty.n, 150);
r = P2('We need 2,000 units of performance polos, 3 colourways, no later than 15th of March.'); a.equal(r.f.qty.n, 2000); a.equal(r.f.item.key, 'polo'); a.equal(r.f.due.date, '2027/3/15'); a.ok(r.f.due.assumed);
r = P2('班服 35 件，要印班級圖案，下個月底前要'); a.equal(r.f.due.date, '2027/1/31'); a.equal(r.f.item, undefined); a.equal(r.steps.print, true);
r = P2('We need 300 heavyweight cotton hoodies, you may ship in two lots, first lot by 20 Feb 2027.'); a.equal(r.f.qty.n, 300); a.equal(r.f.due.date, '2027/2/20', 'may 是助動詞不是五月');
r = P2('T 恤 1,000 件，交期 116/3/31'); a.equal(r.f.due.date, '2027/3/31');
a.equal(P.findDates('2027 年 4 月底', now)[0].date.getDate(), 30); a.equal(P.findDates('by end of February 2028', now)[0].date.getDate(), 29); a.equal(P.findDates('3 個月', now).length, 0);
a.deepEqual(P.sentences('Fabric approx. 180 gsm. Ship to No. 23 Wanquan St. by May.').length, 2, '縮寫的句點不切句');
/* 13 沒內容的輸入：不亮工序、不列對照 */
r = P2('你好，請問可以做衣服嗎'); a.ok(r.thin); a.equal(r.steps, null); a.equal(r.done, 0); a.deepEqual(r.match, []);
r = P2('asdf qwer'); a.ok(r.thin);
r = P2('我要做T恤'); a.ok(!r.thin); a.equal(r.f.item.key, 'knit'); a.equal(r.done, 1);
/* 14 帶入表單的值都很短，而且就是該欄的內容 */
for (const t of [JACKET, 'T恤500件 網版印花單色 4/30前交貨', 'We need 300 hoodies with an embroidered chest logo, sizes XS to XL, heavyweight cotton fleece. Delivery within 45 days after sample approval. Please confirm factory audit status.']) {
  const d = P2(t).f.due; a.ok(d.value.length <= 40 && !/hoodies|cotton|T恤|網版|夾克|投標/.test(d.value), '交期欄不能混入別的內容：' + d.value);
}

/* 第 2 輪補：布料列只留布料；英文「similar deliveries within the last 5 years」算實績年限 */
{
  let r = P.parseSpec('We need 300 heavyweight cotton hoodies for our team.', now);
  a.equal(r.f.fabric.text, 'heavyweight cotton');
  r = P.parseSpec('500 pcs polo shirts in cotton pique, delivery by 2027-03-01', now);
  a.equal(r.f.fabric.text, 'cotton pique');
  r = P.parseSpec('Winter jackets, qty 3000. Bid deadline: June 30, 2027. Bidders must show similar deliveries within the last 5 years. Delivery by 31 December 2027. Factory audit within the last 3 years required.', now);
  a.equal(r.f.due.date, '2027/12/31');
  a.equal(r.f.bid.date, '2027/6/30');
  a.equal(r.years, 5);
  a.equal(r.cutoff, '2022/6/30');
  a.equal(r.auditYears, 3);
  a.equal(r.records.find(x => x.id === 'mnd-jacket').status, 'out');
  a.equal(r.records.find(x => x.id === 'reebok').status, 'in');
}

/* 第 2 輪補：分批交貨寫了好幾個日期，不挑一個當交期；只有一個最後期限時照常讀 */
{
  let r = P.parseSpec('Hoodies 2,000 pcs, first lot by 20 Feb 2027, balance by April 2027', now);
  a.ok(!r.f.due, '分批的日期不能挑一個當交期'); a.ok(r.dueSplit); a.ok(r.missing.includes('due')); a.equal(r.f.qty.n, 2000);
  r = P.parseSpec('運動服 6,000 件，首批 2,000 件 2027/3/1 前交貨，其餘 4 月底前交清', now);
  a.ok(!r.f.due); a.ok(r.dueSplit); a.equal(r.f.qty.n, 6000, '首批件數不是總數');
  r = P.parseSpec('POLO 衫 3,000 件，可分批交貨，2027/5/1 前全部交完', now);
  a.equal(r.f.due.date, '2027/5/1'); a.ok(!r.dueSplit);
  r = P.parseSpec('T-shirts 800 pcs. Delivery by 2027-03-01. Balance payment within 30 days.', now);
  a.equal(r.f.due.date, '2027/3/1'); a.ok(!r.dueSplit);
}


/* ================= 第 3 輪：數字解析與對抗式自測 =================
   鐵則：要嘛讀對，要嘛列入「還需要補」且表單留空；不能出現看似肯定的錯值。 */
{
  const R = t => P.parseSpec(t, now), FV = (t, en) => P.formValues(R(t), en);
  /* --- 共用的數字解析 parseNum --- */
  [['1萬2千', 12000], ['2萬5千', 25000], ['3千5百', 3500], ['1 萬 2 千', 12000], ['一萬兩千', 12000], ['三千五百', 3500], ['兩百', 200], ['12k', 12000], ['1.5萬', 15000], ['5 千', 5000],
    ['1.2 million', 1200000], ['0.5 million', 500000], ['2 million', 2000000], ['2.5k', 2500], ['3K', 3000], ['1,200', 1200], ['12,000', 12000], ['１２，０００', 12000], ['70萬', 700000], ['一百二十萬', 1200000],
    ['三千五', 3500], ['2萬5', 25000], ['一萬二', 12000], ['兩千', 2000], ['十二', 12], ['二十', 20], ['一百零五', 105], ['一千零五十', 1050], ['壹萬貳仟', 12000], ['參佰', 300], ['1億', 100000000], ['3 千 5 百', 3500],
    ['five thousand', 5000], ['twelve hundred', 1200], ['two hundred and fifty', 250], ['three thousand five hundred', 3500], ['1.2m', 1200000], ['5 thousand', 5000], ['3 hundred', 300], ['ten', 10], ['a thousand', 1000]
  ].forEach(([s, n]) => a.equal(P.parseNum(s), n, 'parseNum ' + s));
  ['', 'abc', '3k5', '12 500', '1,5k', '1.200,5', '12,50', '三五千', '3千5萬', '萬', '千', '1.2.3', '5 百 3 千', 'k', '1,2345'].forEach(s => a.ok(Number.isNaN(P.parseNum(s)), 'parseNum 應讀不出：' + s));
  [['1.5萬', 15000], ['0.5 million', 500000], ['2.5k', 2500], ['1.2 million', 1200000]].forEach(([s, n]) => a.ok(Number.isInteger(P.parseNum(s)) && P.parseNum(s) === n, s));

  /* --- 數量：讀得對，表單帶同一個整數 --- */
  const qty = (t, n, max) => { const r = R(t), q = r.f.qty; a.ok(q && !q.unclear, t + ' → 應讀到數量'); a.equal(q.n, n, t); a.equal(q.max || null, max || null, t); a.ok(Number.isInteger(q.n) && (!q.max || Number.isInteger(q.max)), t + ' → 不可以是小數'); a.equal(P.formValues(r).qty, q.upper ? '' : max ? `${n}-${max}` : String(n), t); return r; };
  /* 數量：讀不準，列入還需要補，表單留空 */
  const noQty = t => { const r = R(t); a.ok(!r.f.qty || r.f.qty.unclear || r.f.qty.upper, t + ' → 不該有確定的數量'); a.ok(r.missing.includes('qty'), t + ' → 要列入還需要補'); a.equal(P.formValues(r).qty, '', t + ' → 表單要留空'); return r; };
  // 老闆指定的過關句
  qty('POLO 衫 1萬2千件', 12000); qty('POLO 衫 2萬5千件', 25000); qty('T恤 3千5百件', 3500); qty('T恤 1 萬 2 千件', 12000);
  qty('T恤 一萬兩千件', 12000); qty('T恤 三千五百件', 3500); qty('T恤 兩百件', 200); qty('12k tees', 12000); qty('T恤 12k', 12000); qty('T恤 1.5萬件', 15000); qty('T恤 5 千件', 5000);
  qty('3-5k tees', 3000, 5000); qty('3k-5k tees', 3000, 5000); qty('T恤 3-5k', 3000, 5000); qty('T恤 3k-5k 件', 3000, 5000);
  let r = qty('Please quote 1.2 million pieces of basic tees per year.', 1200000);
  a.equal(r.f.qty.period, 'year'); a.ok(r.ask.includes('cap'), '超過 70 萬件要由業務確認產能'); a.equal(r.match.find(m => m.k === 'cap').s, 'ask');
  r = qty('0.5 million tees', 500000); a.ok(!r.ask.includes('cap')); a.equal(r.match.find(m => m.k === 'cap').s, 'ok');
  r = qty('2 million pcs tees', 2000000); a.ok(r.ask.includes('cap'));
  r = qty('1.2 million tees', 1200000); a.ok(r.ask.includes('cap'));
  r = qty('T恤 120 萬件', 1200000); a.ok(r.ask.includes('cap'));
  r = qty('T恤 70 萬件', 700000); a.ok(!r.ask.includes('cap'), '剛好 70 萬件不算超過');
  r = qty('tees 10k per month', 10000); a.equal(r.f.qty.period, 'month'); a.equal(r.match.find(m => m.k === 'cap').top, 120000);
  r = qty('T恤 每月 8 萬件', 80000); a.equal(r.f.qty.period, 'month'); a.ok(r.ask.includes('cap'), '每月 8 萬件一年 96 萬件，超過年產能');
  // 其他寫法
  qty('T恤 3千件', 3000); qty('T恤 2 萬件', 20000); qty('T恤 三千五件', 3500); qty('T恤 2萬5件', 25000); qty('five thousand hoodies', 5000); qty('twelve hundred polo shirts', 1200);
  qty('2000 polo shirts', 2000); qty('2,000 polo shirts', 2000); qty('polo shirts: 5000', 5000); qty('Qty 3k polo shirts', 3000); qty('Quantity: 12,000 pcs of tees', 12000); qty('數量：一萬五千件 T恤', 15000);
  qty('T恤 300~500 件', 300, 500); qty('T恤 300 到 500 件', 300, 500); qty('300-500 tees', 300, 500); qty('tees, between 300 and 500 pcs', 300, 500); qty('T恤 兩三千件', 2000, 3000); qty('T恤 3 千到 5 千件', 3000, 5000);
  r = qty('POLO 衫大概 180 件左右', 180); a.ok(r.f.qty.approx, '「大概…左右」要標約');
  ['T恤 約 500 件', 'T恤 500 件左右', 'T恤 近 500 件', 'about 500 tees', 'approx. 500 tees', 'roughly 500 tees', 'around 500 pcs of tees', 'T恤 500 件上下'].forEach(t => a.ok(qty(t, 500).f.qty.approx, t + ' → 約'));
  r = qty('T恤 一千多件', 1000); a.ok(r.f.qty.approx && r.f.qty.more);
  r = qty('T恤 至少 500 件', 500); a.ok(r.f.qty.min); r = qty('at least 500 tees', 500); a.ok(r.f.qty.min); r = qty('T恤 500 件以上', 500); a.ok(r.f.qty.min); r = qty('500+ tees', 500); a.ok(r.f.qty.min);
  qty('Need 50 sample jerseys by Jan 20 and bulk of 8000 by April 2027', 8000); qty('T恤 500 件，先打樣 3 件', 500); qty('T恤 500 件，每箱 50 件', 500); qty('T恤 500 件，MOQ 300', 500);
  // 讀不準：不猜，列入還需要補
  ['T恤幾百件', 'T恤 上千件', 'T恤 數千件', 'several hundred hoodies', 'a few thousand tees', 'hundreds of tees', 'T恤數量未定', 'tees, quantity TBD',
    'T恤 12 500 件', 'tees 12 000 pcs', 'T恤 1.200 件', 'T恤 100,200,300 件', '2 thousand 500 pcs tees', 'T恤 3千 500 件', 'T恤 1,5k', 'T恤 3k5 件',
    'T恤 300 或 500 件', '300 or 500 tees', 'T恤 3 色 x 500 件', 'T恤每色 200 件', '首批 2000 件 T恤，後續再追加', 'POLO 衫 500 件，另外帽T也要', 'T恤 1.5 件', '2027 polo shirts'
  ].forEach(noQty);
  // 上限不是數量：顯示但不帶入
  ['T恤 不超過 5,000 件', 'T恤 最多 5000 件', 'up to 5,000 tees', 'no more than 5000 tees', 'T恤 5000 件以內'].forEach(t => { const r = noQty(t); a.ok(r.f.qty.upper, t); a.equal(r.f.qty.n, 5000, t); });
  // 表單數量欄：同一套解析
  [['3000', 3000], ['3,000', 3000], ['1萬2千', 12000], ['12k', 12000], ['一萬兩千', 12000], ['500 件', 500], ['1.5萬', 15000], ['1.2 million', 1200000]].forEach(([s, n]) => a.deepEqual(P.parseQty(s), { n, max: null }, 'parseQty ' + s));
  [['300-500', 300, 500], ['3-5k', 3000, 5000], ['3k-5k', 3000, 5000], ['300~500 件', 300, 500]].forEach(([s, n, max]) => a.deepEqual(P.parseQty(s), { n, max }, 'parseQty ' + s));
  ['', '0', 'abc', '很多', '3k5', '12 500', '1.5', '500-300', '-5', '12,50', '約 500'].forEach(s => a.equal(P.parseQty(s), null, 'parseQty 應拒絕：' + s));

  /* --- 預算、樣品件數：同一套數字解析 --- */
  const bud = (t, amount, o = {}) => { const b = R(t).f.budget; a.ok(b, t + ' → 預算'); a.equal(b.amount, amount, t); Object.entries(o).forEach(([k, v]) => a.equal(b[k] || null, v, t + ' ' + k)); a.ok(R(t).ask.includes('price'), t + ' → 價格由業務確認'); };
  bud('T恤 500 件，預算 15 萬', 150000); bud('T恤 500 件，預算十二萬', 120000); bud('T恤 500 件，預算 1.5 萬', 15000); bud('T恤 500 件，預算 10-15 萬元', 100000, { max: 150000, cur: 'TWD' });
  bud('T恤 500 件，預算每件 200 元以內', 200, { per: 'unit', upper: true, cur: 'TWD' }); bud('T恤 500 件，單價不超過 NT$180', 180, { per: 'unit', upper: true });
  bud('500 tees, budget USD 3,000', 3000, { cur: 'USD' }); bud('500 tees, budget around 5k USD', 5000, { cur: 'USD', approx: true }); bud('500 tees, target price $4.50 per piece', 4.5, { per: 'unit' }); bud('500 tees, budget under $5/pc', 5, { per: 'unit', upper: true });
  bud('我們是大學系學會，想做系服 POLO 衫大概 180 件左右，預算每件 350 以內。', 350, { per: 'unit', upper: true });
  r = R('T恤 500 件，預算有限'); a.ok(r.f.budget && r.f.budget.amount == null, '沒寫金額就只列原文'); a.equal(r.f.qty.n, 500);
  ['T恤 500 件，預算 15 萬', '500 tees, budget USD 3,000', 'T恤 500 件，預算每件 200 元以內', '$5 tees 2000 pcs'].forEach(t => a.ok([500, 2000].includes(R(t).f.qty.n), t + ' → 金額不能被當成數量'));
  const smp = (t, n) => { const s = R(t).f.sample; a.ok(s && !s.none, t + ' → 樣品'); a.equal(s.n || null, n, t); };
  smp('T恤 500 件，先打樣 3 件', 3); smp('T恤 500 件，樣品兩件', 2); smp('tees 500 pcs, 2 pcs of PP samples required before bulk', 2); smp('Need 50 sample jerseys by Jan 20 and bulk of 8000 by April 2027', 50);
  smp('T恤 500 件，需要先打樣確認', null); smp('500 tees, each colour 2 samples', null); smp('tees 500 pcs, pre-production sample needed', null); smp('T恤 500 件，要先看樣衣', null);
  ['T恤 500 件，不需要樣品', 'T恤 500 件，不用打樣', 'T恤 500 件，免樣品', 'tees 500 pcs, no samples needed', 'tees 500 pcs, samples not required', 'tees 500 pcs, we do not need a sample', 'T恤 500 件，直接做大貨', 'tees 500 pcs, go straight to bulk'].forEach(t => { const r = R(t); a.ok(r.f.sample && r.f.sample.none, t + ' → 不需要樣品'); a.ok(!r.ask.includes('sample'), t); a.equal(r.f.qty.n, 500, t); });

  /* --- 品項 --- */
  const item = (t, key) => { const r = R(t); a.ok(r.f.item && !r.f.item.multi, t + ' → 品項'); a.equal(r.f.item.key, key, t); a.equal(P.formValues(r).item, key === 'jacket' ? 'other' : key, t); return r; };
  item('POLO 衫 500 件', 'polo'); item('polo shirts 500 pcs', 'polo'); item('機能運動上衣 800 件', 'sport'); item('500 running jerseys', 'sport'); item('帽T 300 件', 'casual'); item('300 hoodies', 'casual'); item('圓領 T 恤 500 件', 'knit'); item('500 tees', 'knit'); item('防寒夾克 3000 件', 'jacket'); item('3000 winter jackets', 'jacket');
  // 不在產品線內的品名：工序不亮，品項由業務確認，表單選「其他」
  ['想訂 30 件圍裙，要繡店名，兩週內可以嗎？', '泳褲 1000 件', 'nylon swim shorts 1000 pcs', '棒球帽 200 頂', '500 aprons', '襪子 1000 雙', 'tote bags 300 pcs', '襯衫 200 件'].forEach(t => {
    const r = item(t, 'other'); a.ok(r.offLine, t); a.deepEqual(r.steps, { cut: false, print: false, sew: false, pack: false }, t + ' → 四站都不亮'); a.ok(r.ask.includes('item'), t + ' → 品項由業務確認'); a.equal(r.match.find(m => m.k === 'item').s, 'ask', t); a.ok(r.f.item.names.length, t + ' → 列出原文品名');
  });
  a.equal(R('想訂 30 件圍裙，要繡店名，兩週內可以嗎？').f.qty.n, 30); a.equal(R('nylon swim shorts 1000 pcs').f.fabric.text, 'nylon', '布料列不能把品名帶進去');
  // 否定與多品項：不替客人選
  r = R('不要 POLO 衫，要 T 恤 500 件'); a.equal(r.f.item.key, 'knit'); r = R('500 tees, not polo shirts'); a.equal(r.f.item.key, 'knit');
  ['POLO 衫 500 件、T恤 300 件', '500 polo shirts and 300 tees', 'POLO 衫 500 件，另外帽T也要', '圍裙 30 件、T恤 50 件'].forEach(t => { const r = R(t); a.ok(r.f.item.multi, t + ' → 多品項'); a.equal(P.formValues(r).item, '', t + ' → 表單品項留空'); });
  ['制服 500 件', '班服 40 件', '500 uniforms', '衣服 500 件'].forEach(t => { const r = R(t); a.ok(!r.f.item, t + ' → 品項讀不出'); a.ok(r.missing.includes('item'), t); a.equal(P.formValues(r).item, '', t); });

  /* --- 布料 --- */
  [['T恤 500 件，尺寸 S-XL，純棉', '純棉'], ['500 tees, sizes S through XXL, 100% cotton 180gsm', '100% cotton 180gsm'], ['帽T 300 件，磅數 10 盎司，刷毛', '刷毛'], ['hoodies 300 pcs 320gsm fleece', '320gsm fleece'],
    ['運動衫 1000 件，吸濕排汗布', '吸濕排汗布'], ['jerseys 1000 pcs, moisture-wicking recycled polyester', 'moisture-wicking recycled polyester'], ['T恤 500 件，65% 棉 35% 聚酯', '65% 棉 35% 聚酯'], ['nylon swim shorts 1000 pcs', 'nylon'],
    ['T恤500件尺寸S到XL純棉', '純棉'], ['300 heavyweight cotton hoodies for our team', 'heavyweight cotton'], ['T恤 500 件，不要聚酯纖維，要純棉', '不要聚酯纖維，要純棉'], ['tees 500 pcs, no polyester, cotton only', 'no polyester, cotton only'], ['T恤 500 件，棉或聚酯都可以', '棉或聚酯都可以']
  ].forEach(([t, v]) => { const r = R(t); a.ok(r.f.fabric, t + ' → 布料'); a.equal(r.f.fabric.text, v, t); a.ok(r.ask.includes('fabric'), t + ' → 布料規格由業務確認'); });
  ['T恤 500 件', '500 tees, screen print', 'T恤 500 件，網版印花'].forEach(t => a.ok(R(t).missing.includes('fabric'), t));

  /* --- 印花或加工 --- */
  const pr = (t, methods, other, form) => { const r = R(t), p = r.f.print; a.ok(p && !p.none, t + ' → 印花'); a.deepEqual(p.methods, methods, t); a.deepEqual(p.other, other, t); a.equal(P.formValues(r).print, form, t + ' → 表單印花'); return r; };
  pr('T恤 500 件，網版印花', ['screen'], [], 'screen'); pr('500 tees, screen print front', ['screen'], [], 'screen'); pr('T恤 500 件，數位直噴', ['dtg'], [], 'dtg'); pr('500 tees, DTG print', ['dtg'], [], 'dtg'); pr('運動衫 500 件，滿版昇華', ['sub'], [], 'sub'); pr('500 jerseys, sublimation', ['sub'], [], 'sub');
  pr('T恤 500 件，左胸繡 logo', [], ['emb'], 'other'); pr('500 polo shirts, embroidered logo', [], ['emb'], 'other'); pr('T恤 500 件，前面網印後面刺繡', ['screen'], ['emb'], 'mix'); pr('tees 500 pcs, not only screen print but also embroidery', ['screen'], ['emb'], 'mix');
  // 否定：被否定的作法不算
  pr('T恤 500 件，不需要刺繡，網版印刷就好', ['screen'], [], 'screen'); pr('polo shirts 500 pcs, no embroidery, screen print only', ['screen'], [], 'screen'); pr('T恤 500 件，原本網版，改數位直噴', ['dtg'], [], 'dtg'); pr('T恤 500 件，不要熱轉印，要網版', ['screen'], [], 'screen');
  pr('T恤 500 件，滿版昇華，不能用熱轉印', ['sub'], [], 'sub'); pr('Embroidery not required. Tees 500 pcs, DTG print.', ['dtg'], [], 'dtg'); pr('tees 500 pcs, instead of embroidery, use heat transfer', [], ['ht'], 'other'); pr('tees 300 pcs, embroidery: no, screen print: yes', ['screen'], [], 'screen');
  ['T恤 500 件，不要印花', 'T恤 500 件，不印花', 'tees 500 pcs without print', 'hoodies 300 pcs, no print or embroidery', 'T恤 500 件，素面', 'plain tees 500 pcs, no logo', 'T恤 500 件，印花：無', 'T恤 500 件，不要 logo'].forEach(t => { const r = R(t); a.ok(r.f.print && r.f.print.none, t + ' → 不印花'); a.equal(r.steps.print, false, t + ' → 印花站不亮'); a.equal(P.formValues(r).print, 'none', t); });
  // 只說不要某一種：不代表不印花，表單留空
  ['T恤 500 件，不要刺繡', 'tees 500 pcs, no embroidery', 'nylon swim shorts 1000 pcs, no embroidery'].forEach(t => { const r = R(t); a.ok(r.f.print && r.f.print.exclOnly && !r.f.print.none, t + ' → 只排除刺繡'); a.ok(r.missing.includes('print'), t); a.equal(P.formValues(r).print, '', t + ' → 不能填「不印花」'); a.equal(r.steps && r.steps.print, false, t); });
  // 二選一、問句、分不清否定對象：列出來但不替客人選，表單留空
  ['T恤 500 件，網版或數位直噴', 'T恤 500 件，網版或數位直噴都可以', 'tees 500 pcs, screen print or DTG', 'T恤 500 件，刺繡不用網版要', 'T恤 500 件，刺繡不用 網版要', 'T恤 500 件，可以做刺繡嗎？', 'T恤 500 件，除了刺繡以外都可以', 'T恤 500 件，印花方式未定'].forEach(t => {
    const r = R(t), p = r.f.print; a.ok(p && (p.alt || p.unsure), t + ' → 讀不準要標示'); a.ok(r.missing.includes('print'), t + ' → 列入還需要補'); a.equal(P.formValues(r).print, '', t + ' → 表單印花留空');
  });

  /* --- 尺寸 --- */
  [['T恤 500 件，尺寸 S-XL，純棉', 'S–XL'], ['T恤 500 件，S 到 2XL，各尺寸平均', 'S–2XL'], ['T恤 500 件，尺碼 XS～3XL', 'XS–3XL'], ['500 tees in S/M/L/XL, cotton', 'S / M / L / XL'], ['T恤 500 件，男女款都要，M 到 XL', 'M–XL'], ['T恤500件尺寸S到XL純棉', 'S–XL'],
    ['Looking for 2,400 performance tees, sizes 2XS-3XL', '2XS–3XL'], ['T恤 500 件 均碼', '均碼']
  ].forEach(([t, v]) => { const r = R(t); a.ok(r.f.sizes, t + ' → 尺寸'); a.equal(r.f.sizes.text, v, t); a.equal(r.f.qty.n, t.includes('2,400') ? 2400 : 500, t + ' → 尺寸不能影響數量'); });
  a.ok(/S through XXL/.test(R('500 tees, sizes S through XXL, 100% cotton 180gsm').f.sizes.text));
  ['T恤 500 件，尺寸還沒決定', 'polo shirts 800 pcs, size chart attached, sizes TBD'].forEach(t => a.ok(R(t).f.sizes, t + ' → 照原文列出'));
  ['T恤 500 件', 'T恤 500 件，童裝 110-150', '500 tees, XL fabric width'].forEach(t => { const r = R(t); a.equal(r.f.qty.n, 500, t); if (!r.f.sizes) a.ok(r.missing.includes('sizes'), t); });

  /* --- 交期 --- */
  const due = (t, date, o = {}) => { const r = R(t), d = r.f.due; a.ok(d, t + ' → 交期'); a.equal(d.date, date, t); Object.entries(o).forEach(([k, v]) => a.equal(d[k] || null, v, t + ' ' + k)); a.ok(!r.f.bid, t + ' → 不是投標截止日'); return r; };
  due('T恤 500 件，116 年 3 月 31 日前交貨', '2027/3/31', { roc: true }); due('T恤 500 件，民國一一六年三月三十一日前交貨', '2027/3/31', { roc: true }); due('T恤 500 件，116.3.31 交貨', '2027/3/31'); due('T恤 500 件，116-03-31 交貨', '2027/3/31');
  due('T恤 500 件，20270331 前交貨', '2027/3/31'); due('T恤 500 件，2027.3.31 前交', '2027/3/31'); due('tees 500 pcs by March 15, 2027', '2027/3/15'); due('tees 500 pcs, need by 2027-02-10', '2027/2/10');
  due('T恤 500 件，116 年底前完成交貨', '2027/12/31'); due('T恤 500 件，今年底前交', '2026/12/31'); due('T恤 500 件，月底前交貨', '2026/12/31'); due('tees 500 pcs, need by end of the month', '2026/12/31');
  due('T恤 500 件，三月底前交貨', '2027/3/31', { assumed: true }); due('T恤 500 件，明年三月中交貨', '2027/3/31', { kind: 'month' }); due('tees 500 pcs by March next year', '2027/3/31', { kind: 'month' }); due('T恤 500 件，116 年第一季交貨', '2027/3/31', { kind: 'quarter' }); due('T恤 500 件，明年 Q2 交貨', '2027/6/30', { kind: 'quarter' });
  // 沒寫年份：暫定年份並標示，表單只帶原文不帶推算的日期
  ['T恤 500 件，3/31 前交貨', 'T恤 500 件，三月底前交貨', 'tees 500 pcs, ASAP but no later than 3/31'].forEach(t => { const r = R(t); a.ok(r.f.due.assumed, t); a.ok(!/2027/.test(P.formValues(r).due), t + ' → 表單不帶推算的年份'); });
  // 期間：兩端都讀，以最後一天為準
  r = due('tees 500 pcs, delivery between 1 March 2027 and 15 March 2027', '2027/3/15'); a.equal(r.f.due.from, '2027/3/1'); a.equal(P.formValues(r).due, '2027/3/1–2027/3/15'); a.equal(P.formValues(r, true).due, '2027-03-01 to 2027-03-15');
  r = due('tees 500 pcs, delivery window 2027-03-01 to 2027-03-15', '2027/3/15'); a.equal(r.f.due.from, '2027/3/1');
  r = due('T恤 500 件，3/10~3/20 交貨', '2027/3/20'); a.equal(r.f.due.from, '2027/3/10'); a.equal(P.formValues(r).due, '3/10~3/20');
  // 天數與範圍
  const dur = (t, days, lo) => { const d = R(t).f.due; a.ok(d && d.kind === 'dur', t + ' → 天數'); if (days) a.equal(d.days, days, t); a.equal(d.lo || null, lo || null, t); };
  dur('T恤 500 件，交期 45-60 天', 60, 45); dur('tees 500 pcs, lead time 45-60 days after PO', 60, 45); dur('T恤 500 件，下訂後 3 到 4 週出貨', 28, 3); dur('T恤 500 件，付款後 30 天交貨', 30); dur('tees 500 pcs, delivery 30 days after receipt of deposit', 30); dur('想訂 30 件圍裙，兩週內可以嗎？', 14); dur('T恤 500 件，交期三個月'); dur('T恤 500 件，兩三週內交貨', 21);
  a.equal(R('T-shirts 800 pcs. Delivery by 2027-03-01. Balance payment within 30 days.').f.due.date, '2027/3/1', '付款天數不是交期');
  // 不急、盡快
  ['T恤 500 件，交期不急', 'tees 500 pcs, no rush on delivery', 'tees 500 pcs, delivery is not urgent', 'T恤 500 件，交期再議'].forEach(t => { const d = R(t).f.due; a.ok(d && d.flex && !d.date, t + ' → 不能讀成盡快或某個日期'); });
  ['T恤 500 件，很急，下週就要', 'T恤 500 件，盡快交貨', 'tees 500 pcs, ASAP'].forEach(t => a.equal(R(t).f.due.kind, 'asap', t));
  // 只寫最早日期、讀不出的日期：不當交期
  const noDue = t => { const r = R(t); a.ok(!r.f.due || r.f.due.kind === 'amb', t + ' → 不該有確定的交期'); a.ok(r.missing.includes('due'), t + ' → 列入還需要補'); a.equal(P.formValues(r).due, '', t + ' → 表單交期留空'); return r; };
  ['T恤 500 件，3/31 之後交貨', 'T恤 500 件，不要早於 3/15 交貨', 'tees 500 pcs, do not ship before 2027-03-01', 'tees 500 pcs, ship after March 15'].forEach(t => { const r = noDue(t); a.ok(r.dueEarly && r.dueUnclear, t + ' → 標示只有最早日期'); });
  ['T恤 500 件，過年前要拿到', 'tees 500 pcs, ETA 2027-13-45', 'T恤 500 件，2/30 前交貨', 'T恤 500 件 一個半月內交', 'T恤 500 件，交貨日期 5/6/2027', 'T恤 500 件'].forEach(noDue);
  a.deepEqual(R('T恤 500 件，交貨日期 5/6/2027').f.due.amb, ['2027/5/6', '2027/6/5']);
  // 樣品日期、報價回覆日不能當交期
  a.equal(R('T恤 500 件，樣品 1/15 前，大貨 3/31 前').f.due.raw, '3/31'); a.equal(R('T恤 500 件，報價請於 1/10 前回覆，交貨 3/31').f.due.raw, '3/31'); a.equal(R('Need 50 sample jerseys by Jan 20 and bulk of 8000 by April 2027').f.due.raw, 'April 2027');

  /* --- 檢驗 --- */
  ['T恤 500 件，色牢度符合 CNS 1494', 'tees 500 pcs, colour fastness to ISO 105-C06', 'T恤 500 件，需附 SGS 檢驗報告', 'tees 500 pcs, test report from a TAF-accredited lab', 'T恤 500 件，AATCC 61 水洗測試', 'T恤 500 件，縮水率 3% 以內，附檢驗報告', 'tees 500 pcs, lab test report required', 'T恤 500 件，須通過甲醛檢驗'
  ].forEach(t => { const r = R(t); a.ok(r.f.test && !r.f.test.none, t + ' → 檢驗'); a.ok(r.ask.includes('test'), t + ' → 檢驗由業務確認'); a.equal(r.f.qty.n, 500, t + ' → 標準編號不能當數量'); });
  ['T恤 500 件，免檢驗', 'T恤 500 件，不需要檢驗報告', 'tees 500 pcs, no test report needed', 'tees 500 pcs, testing not required'].forEach(t => { const r = R(t); a.ok(r.f.test && r.f.test.none, t + ' → 不需檢驗'); a.ok(!r.ask.includes('test'), t); });
  a.ok(!R('T恤 500 件，要 ISO 9001 認證').f.test || !R('T恤 500 件，要 ISO 9001 認證').f.test.std.length, 'ISO 9001 是認證不是檢驗標準');

  /* --- 產地、認證 --- */
  ['T恤 500 件，須為台灣製造', 'T恤 500 件，產品須為臺灣製造', 'tees 500 pcs, made in Taiwan', 'tees 500 pcs, country of origin: Taiwan', 'T恤 500 件，MIT', 'T恤 500 件，不可大陸製', 'tees 500 pcs, must not be made in China', 'T恤 500 件，限國內生產'
  ].forEach(t => { const r = R(t), o = r.f.origin; a.ok(o && (o.taiwan || o.notAbroad) && !o.abroad && !o.any, t + ' → 台灣製造'); a.equal((r.match.find(m => m.k === "origin") || {}).s, "ok", t); });
  ['T恤 500 件，越南製造', 'tees 500 pcs, made in Vietnam', 'T恤 500 件，需在中國生產'].forEach(t => { const r = R(t); a.ok(r.f.origin && r.f.origin.abroad, t + ' → 指定其他產地'); a.equal(r.match.find(m => m.k === 'origin').s, 'ask', t); a.ok(r.ask.includes('origin'), t); });
  ['T恤 500 件，產地不限', 'T恤 500 件，越南製也可以', 'tees 500 pcs, made in Vietnam is fine', 'tees 500 pcs, need not be made in Taiwan', 'T恤 500 件，不一定要台灣製'].forEach(t => { const r = R(t); a.ok(r.f.origin && r.f.origin.any && !r.f.origin.taiwan, t + ' → 產地不限，不能讀成須台灣製造'); a.ok(!r.match.find(m => m.k === 'origin'), t); });
  ['T恤 500 件，要 MIT 微笑標章', 'tees 500 pcs, OEKO-TEX certified fabric', 'T恤 500 件，要 ISO 9001 認證', 'tees 500 pcs, GOTS certified'].forEach(t => { const r = R(t); a.ok(r.f.cert, t + ' → 認證'); a.ok(r.ask.includes('cert'), t + ' → 公司沒有公開認證，一律由業務確認'); a.equal(r.f.qty.n, 500, t); });

  /* --- 截止日（投標、報價）：不當交期，年限從這天往回算 --- */
  const bid = (t, date) => { const r = R(t); a.ok(r.f.bid && !r.f.bid.unclear, t + ' → 截止日'); a.equal(r.f.bid.date, date, t); a.ok(!r.f.due || r.f.due.date !== date, t + ' → 截止日不能當交期'); return r; };
  bid('防寒夾克 3000 件，截止日期 116 年 1 月 15 日，近五年實績', '2027/1/15'); bid('夾克 3000 件，報價截止 2027/1/15，交貨 2027/6/30', '2027/1/15'); bid('夾克 3000 件，截標時間 116/1/15 下午 5 時，履約期限 116/6/30', '2027/1/15'); bid('本案採購冬季運動外套 4,500 件，開標日期 116 年 2 月 3 日，決標後 120 日曆天內交貨', '2027/2/3');
  bid('Winter jackets 3000 pcs. Bids due by January 15, 2027. Delivery by June 30, 2027.', '2027/1/15'); bid('Winter jackets 3000 pcs. RFQ deadline 2027-01-15. Delivery 2027-06-30.', '2027/1/15'); bid('Winter jackets 3000 pcs. Quotation must be submitted by 15 Jan 2027. Delivery by 30 Jun 2027.', '2027/1/15');
  r = bid('Tender notice: supply of 3,000 winter jackets. Bid submission deadline 15 Jan 2027. Bidders must have delivery records within the past 5 years. Made in Taiwan required.', '2027/1/15');
  a.equal(r.kind, 'gov', '英文標案要判成公部門'); a.ok(!r.f.due); a.equal(r.cutoff, '2022/1/15'); a.equal(r.base.kind, 'bid'); a.equal(r.f.qty.n, 3000);
  r = bid('Invitation to bid: 2000 polo shirts for city government staff, bid closing date 2027-02-01, vendor must show track record in the last 3 years', '2027/2/1'); a.equal(r.kind, 'gov'); a.equal(r.f.qty.n, 2000); a.equal(r.cutoff, '2024/2/1');
  a.equal(R('Government procurement: uniforms 5000 sets, tender closes 20 Jan 2027, past performance required within 5 years').kind, 'gov'); a.equal(R('RFQ: 800 polo shirts, embroidery logo, delivery by March 2027').kind, 'brand', 'RFQ 品牌也會用，不算公部門');
  r = bid('夾克 3000 件，報價截止 1/15，交貨 6/30', '2027/1/15'); a.ok(r.f.bid.assumed, '沒寫年份要標示');
  // 截止日讀不準：不猜，年限先用今天
  ['防寒夾克 3000 件，投標截止 10/02/2027，近五年實績，116 年 12 月 31 日前交貨', '防寒夾克 3000 件，投標截止 2027 年 6 月，近五年實績'].forEach(t => { const r = R(t); a.ok(r.f.bid && r.f.bid.unclear && !r.f.bid.date, t + ' → 截止日讀不準'); a.equal(r.base.kind, 'today', t); a.equal(r.cutoff, '2021/12/24', t); });
  a.equal(R('防寒夾克 3000 件，投標截止 10/02/2027，近五年實績，116 年 12 月 31 日前交貨').f.due.date, '2027/12/31');

  /* --- 實績年限 --- */
  const rec = (t, cutoff) => { const r = R(t); a.ok(r.f.record, t + ' → 實績要求'); a.equal(r.cutoff, cutoff, t); return r; };
  rec('夾克 3000 件，近 5 年內實績', '2021/12/24'); rec('夾克 3000 件，最近三年同類實績', '2023/12/24'); rec('夾克 3000 件，五年內曾完成同類採購', '2021/12/24'); rec('夾克 3000 件，近十年內實績', '2016/12/24');
  rec('jackets 3000 pcs, deliveries in the past five years', '2021/12/24'); rec('jackets 3000 pcs, track record over the past decade', '2016/12/24'); rec('jackets 3000 pcs, similar contracts within the last 24 months', '2024/12/24'); rec('夾克 3000 件，近 18 個月內交貨紀錄', '2025/6/24');
  rec('夾克 3000 件，2022 年以後的交貨實績', '2022/1/1'); rec('夾克 3000 件，民國 110 年 1 月 1 日以後之履約實績', '2021/1/1'); rec('jackets 3000 pcs, references since 2022', '2022/1/1');
  r = rec('夾克 3000 件，近 5 年內實績', '2021/12/24'); a.equal(st(r, 'mnd-jacket'), 'in'); a.equal(st(r, 'mnd-sport'), 'out');
  r = rec('夾克 3000 件，近 18 個月內交貨紀錄', '2025/6/24'); a.equal(st(r, 'mnd-jacket'), 'out'); a.equal(r.win.unit, 'month');
  // 年資不是年限；讀不出的年限不猜
  r = R('夾克 3000 件，須有五年以上製衣經驗'); a.equal(r.f.record.minYears, 5); a.equal(r.cutoff, null); a.equal(r.founded, 1996); a.equal(r.age, 30);
  r = R('jackets 3000 pcs, at least 10 years of experience'); a.equal(r.f.record.minYears, 10); a.equal(r.cutoff, null);
  ['夾克 3000 件，近年實績', '夾克 3000 件，近兩三年實績'].forEach(t => { const r = R(t); a.ok(r.f.record.unclear, t + ' → 年限讀不準'); a.equal(r.cutoff, null, t); a.ok(r.records.every(x => x.status !== 'out'), t + ' → 不能把實績標成超過年限'); });
  ['夾克 3000 件，不需實績', 'jackets 3000 pcs, no references required'].forEach(t => a.ok(!R(t).f.record, t + ' → 沒有實績要求'));
  r = R('夾克 3000 件，一年內驗廠報告'); a.equal(r.auditCutoff, '2025/12/24'); a.equal(st(r, 'reebok'), 'in'); a.equal(st(r, 'nb'), 'out');
  r = R('jackets 3000 pcs, factory audit within the past 12 months'); a.equal(r.auditWin.unit, 'month'); a.equal(st(r, 'reebok'), 'in'); a.equal(st(r, 'asics'), 'out');

  /* --- 沒有標點的長句：每一欄只留那一欄的字 --- */
  r = R('T恤500件左胸繡logo明年3月10日前要拿到預算每件350以內');
  a.equal(r.f.item.key, 'knit'); a.equal(r.f.qty.n, 500); a.deepEqual(r.f.print.other, ['emb']); a.equal(r.f.print.text, '左胸繡logo'); a.equal(r.f.due.date, '2027/3/10'); a.equal(r.f.budget.amount, 350); a.equal(r.f.budget.text, '預算每件350以內');
  r = R('we need 500 tees screen print front delivery before march 15 2027 made in taiwan samples first');
  a.equal(r.f.qty.n, 500); a.deepEqual(r.f.print.methods, ['screen']); a.equal(r.f.print.text, 'screen print front'); a.equal(r.f.due.date, '2027/3/15'); a.equal(r.f.due.text, 'before march 15 2027'); a.ok(r.f.origin.taiwan); a.equal(r.f.origin.text, 'made in taiwan'); a.equal(r.f.sample.text, 'samples first');
  r = R('Need 50 sample jerseys by Jan 20 and bulk of 8000 by April 2027');
  a.equal(r.f.sample.text, 'sample jerseys', '樣品列不能是整句'); a.equal(r.f.sample.n, 50); a.equal(r.f.qty.n, 8000); a.equal(r.f.due.text, 'by April 2027');
  r = R('需要50件樣品1月20日前到大貨8000件4月底前交尺寸S到XL純棉');
  a.equal(r.f.qty.n, 8000); a.equal(r.f.sample.n, 50); a.equal(r.f.sizes.text, 'S–XL'); a.equal(r.f.fabric.text, '純棉'); a.equal(r.f.due.raw, '4月底');
  r = R('500 hoodies embroidered logo on left chest and back neck delivery by 2027-03-01 packed individually');
  a.equal(r.f.qty.n, 500); a.equal(r.f.print.text, 'embroidered logo on left chest and back neck'); a.equal(r.f.due.date, '2027/3/1'); a.equal(r.f.pack.text, 'packed individually');

  /* --- 老闆上一輪的十句：關鍵值 --- */
  r = R("Hi, we are a running brand from Melbourne. Looking for 2,400 performance tees in recycled polyester, sublimation all-over print, sizes 2XS-3XL. We'd like goods ex-factory by end of May 2027. Do you hold a current Reebok or ASICS audit?");
  a.equal(r.f.qty.n, 2400); a.equal(r.f.fabric.text, 'recycled polyester'); a.deepEqual(r.f.print.methods, ['sub']); a.equal(r.f.sizes.text, '2XS–3XL'); a.equal(r.f.due.date, '2027/5/31');
  r = R('我們是大學系學會，想做系服 POLO 衫大概 180 件左右，左胸繡 logo、背後網版印大圖，尺寸 S~3XL，希望明年 3 月 10 日校慶前拿到，預算每件 350 以內。');
  a.equal(r.f.item.key, 'polo'); a.equal(r.f.qty.n, 180); a.ok(r.f.qty.approx); a.deepEqual(r.f.print.methods, ['screen']); a.deepEqual(r.f.print.other, ['emb']); a.equal(r.f.due.date, '2027/3/10'); a.deepEqual(P.formValues(r), { item: 'polo', qty: '180', due: '2027/3/10', print: 'mix' });
  r = R('Qty: 1,200 pcs polo + 800 pcs tee. Fabric 100% cotton pique 220gsm. Screen print 2 colours front. Ship date: 03/15/2027. MOQ per colour 300.');
  a.equal(r.f.qty.n, 2000); a.deepEqual(r.f.item.multi, ['polo', 'knit']); a.equal(r.f.due.date, '2027/3/15');
  r = R('T恤 500件 黑白兩色 數位直噴 下個月要'); a.equal(r.f.qty.n, 500); a.deepEqual(r.f.print.methods, ['dtg']); a.equal(r.f.due.kind, 'month');
  r = R('12/31 前要 2000 件運動服'); a.equal(r.f.qty.n, 2000); a.equal(r.f.due.date, '2026/12/31');
  r = R('運動服上衣 3,000 件及運動褲 3,000 件，共 3,000 套，民國 116 年 5 月 31 日前交貨。'); a.equal(r.f.qty.n, 3000); a.equal(r.f.qty.unit, 'set'); a.equal(r.f.due.date, '2027/5/31');

  /* --- 帶入表單的總檢查：帶進去的數量一定是表單讀得懂的整數，而且和工具讀到的一樣 --- */
  ['POLO 衫 1萬2千件', '3-5k tees', 'Please quote 1.2 million pieces of basic tees per year.', 'T恤 兩三千件', 'T恤 一千多件', 'T恤幾百件', 'T恤 12 500 件', 'T恤 不超過 5,000 件', 'T恤 300 或 500 件', '五千件 T恤', 'twelve hundred polo shirts', 'T恤 1.5萬件'].forEach(t => {
    const r = R(t), v = P.formValues(r).qty, q = r.f.qty;
    if (!v) return a.ok(r.missing.includes('qty'), t + ' → 表單留空時一定列在還需要補');
    const back = P.parseQty(v); a.ok(back && /^\d+(-\d+)?$/.test(v), t + ' → 帶入的值是整數'); a.equal(back.n, q.n, t); a.equal(back.max || null, q.max || null, t);
  });
}
{
  /* --- 第 3 輪補充：自測第二批找到的錯讀 --- */
  const R = t => P.parseSpec(t, now);
  // 每色／每款的件數不是總數（有沒有寫「件」都一樣）
  ['T恤 500件/色，共4色', 'T恤 500 件 x 3 款', '3 款 T恤，每款 500 件', '500 tees per design, 4 designs', 'tees: 500 each in black and white', 'T恤 M 200 件 L 300 件'].forEach(t => { const r = R(t); a.ok(!r.f.qty || r.f.qty.unclear, t + ' → 不能把每色件數當總數'); a.ok(r.missing.includes('qty'), t); a.equal(P.formValues(r).qty, '', t); });
  a.equal(R('T恤共 3 款各 500 件，合計 1500 件').f.qty.n, 1500); a.equal(R('T恤 500 打').f.qty.n, 6000); a.equal(R('tees 50 dozen').f.qty.n, 600); a.equal(R('T恤 一千兩百五十件').f.qty.n, 1250); a.equal(R('T恤 １２，０００ 件').f.qty.n, 12000);
  a.ok(R('T恤 12,00 件').missing.includes('qty'), '千分位寫錯不猜');
  // 活動日不是交期：另有「最晚／need by」的日期時以後者為準
  [['T恤 500 件，5 月 20 日活動要穿，最晚 5/15 到', '2027/5/15'], ['T恤 500 件，活動 5/20，5/15 前要收到', '2027/5/15'], ['tees 500 pcs, event on May 20th 2027, need them by May 15th 2027', '2027/5/15'], ['T恤 500 件，5/20 活動，5/10 前', '2027/5/10'], ['T恤 500 件，活動日 5/20', '2027/5/20'], ['T恤 500 件，3/10 比賽前要拿到', '2027/3/10']
  ].forEach(([t, d]) => a.equal(R(t).f.due.date, d, t));
  let r = R('T恤 500 件，活動 5/20，下單後 30 天交貨'); a.equal(r.f.due.kind, 'dur'); a.equal(r.f.due.days, 30);
  // 2000 是數量不是年份；2026–2032 沒寫單位時不猜
  a.equal(R('2000 polo shirts').f.qty.n, 2000); a.equal(R('1999 tees by March 2027').f.qty.n, 1999); a.ok(R('2027 polo shirts').missing.includes('qty')); a.equal(R('polo shirts for 2027 season 3000 pcs').f.qty.n, 3000);
  // 只有國內生產字樣也算台灣製造；testing not required
  a.ok(R('T恤 500 件，限國內生產').f.origin.taiwan); a.ok(R('tees 500 pcs, testing not required').f.test.none);
  // 產地相關但不是產地要求的句子，不能讀成「須台灣製造」以外的錯值
  r = R('tees 500 pcs, ship to Taiwan'); a.ok(!r.f.origin || !r.f.origin.abroad); r = R('T恤 500 件，寄到台北'); a.ok(!r.f.origin);
  r = R('T恤 500 件，台灣或越南製皆可'); a.ok(r.f.origin.any && !r.f.origin.taiwan && !r.f.origin.abroad);
  r = R('T恤 500 件，非台灣製不可'); a.ok(r.f.origin.taiwan);
  // 預算裡的數字不影響數量
  r = R('T恤 500 件，單價 150，總價 75000'); a.equal(r.f.qty.n, 500); a.equal(r.f.budget.amount, 150);
  r = R('T恤 500 件，預算 5 萬到 8 萬之間'); a.equal(r.f.budget.amount, 50000); a.equal(r.f.budget.max, 80000); a.equal(r.f.qty.n, 500);
}
{
  /* --- 第 3 輪補充：英文數量與日期第三批 --- */
  const R = t => P.parseSpec(t, now), blank = t => { const r = R(t); a.ok(!r.f.qty || r.f.qty.unclear, t + ' → 不該有確定的數量'); a.ok(r.missing.includes('qty'), t); a.equal(P.formValues(r).qty, '', t); };
  // 歐式千分位、顏色分配、空格千分位：不猜
  ['1.000 tees', 'T恤 1.000 件', 'tees 2.500 pcs', "tees 1'000 pcs", '1 000 tees', 'hoodies: 300 black, 200 grey', '帽T 300 黑 200 灰', 'a dozen hoodies', 'tees 500/month', 'qty: tbc, tees'].forEach(blank);
  [['1000pcs tees', 1000], ['tees x 1000', 1000], ['tees (1,000 pcs)', 1000], ['half a million tees', 500000], ['two dozen hoodies', 24], ['100 dozen tees', 1200], ['order of 3,000 units of polo shirts split across 3 colours', 3000], ['T恤 500 件（含備品 10 件）', 500], ['T恤 500 件，另加 5% 備品', 500], ['polo 1,200 + tee 800', 2000], ['We need about 1.5k hoodies and maybe 500 more later', 1500]
  ].forEach(([t, n]) => { const r = R(t); a.ok(r.f.qty && !r.f.qty.unclear, t); a.equal(r.f.qty.n, n, t); a.equal(P.formValues(r).qty, String(n), t); });
  let r = R('10K-15K tees annually'); a.equal(r.f.qty.n, 10000); a.equal(r.f.qty.max, 15000); a.equal(r.f.qty.period, 'year');
  r = R('5000 tees a year for 3 years'); a.equal(r.f.qty.n, 5000); a.equal(r.f.qty.period, 'year');
  ['tees, less than 1000 pcs', 'tees, under 500 pcs', 'tees, 500 pcs max', 'T恤 500 件以下', 'T恤 少於 1000 件', 'T恤 未滿 300 件', 'T恤 上限 2000 件'].forEach(t => { const r = R(t); a.ok(r.f.qty.upper, t + ' → 上限'); a.equal(P.formValues(r).qty, '', t + ' → 上限不帶入'); a.ok(r.missing.includes('qty'), t); });
  r = R('tees, quantity 2k minimum'); a.equal(r.f.qty.n, 2000); a.ok(r.f.qty.min);
  // 日期
  a.deepEqual(R('tees 500 pcs delivered by 3/4/2027').f.due.amb, ['2027/3/4', '2027/4/3']); a.equal(P.formValues(R('tees 500 pcs delivered by 3/4/2027')).due, '');
  a.equal(R('tees 500 pcs delivered by 13/4/2027').f.due.date, '2027/4/13'); a.equal(R('tees 500 pcs, due 2027-4-1').f.due.date, '2027/4/1');
  r = R('tees 500 pcs, delivery early April 2027'); a.equal(r.f.due.kind, 'month'); a.equal(r.f.due.part, 'early'); a.equal(P.formValues(r).due, 'early April 2027');
  r = R('tees 500 pcs, mid-March delivery'); a.ok(r.f.due.assumed); a.equal(P.formValues(r).due, 'mid-March');
  // 讀不出來的相對日期：交期留空、列入還需要補，不亂給日期
  ['tees 500 pcs, delivery wk 12', 'tees 500 pcs, spring 2027 delivery', 'tees 500 pcs, by Easter', 'tees 500 pcs, by CNY', 'tees 500 pcs, before Chinese New Year 2027', 'tees 500 pcs, by tomorrow', 'tees 500 pcs, by Friday', 'tees 500 pcs by the 15th', 'tees 500 pcs, need them yesterday', 'tees 500 pcs, FW27 collection', 'T恤 500 件，下單後 30 個工作天', 'tees 500 pcs, in 10 working days'
  ].forEach(t => { const r = R(t); a.ok(!r.f.due, t + ' → 不該有交期'); a.ok(r.missing.includes('due'), t); a.equal(P.formValues(r).due, '', t); a.equal(r.f.qty.n, 500, t); });
}
{
  /* --- 第 3 輪補充：內建範例與認證 --- */
  const R = t => P.parseSpec(t, now);
  // 實驗室的認可不是對工廠的認證要求
  ['Colour fastness to CNS 1494, with a test report from a TAF-accredited laboratory', '色牢度應符合 CNS 1494，並檢附 TAF 認可實驗室出具之檢驗報告', 'tees 500 pcs, test report from an accredited lab', 'T恤 500 件，需經 TAF 認證實驗室檢驗'].forEach(t => { const r = R(t); a.ok(r.f.test, t); a.ok(!r.f.cert, t + ' → 不是認證要求'); a.ok(!r.ask.includes('cert'), t); });
  ['tees 500 pcs, factory must be BSCI accredited', 'tees 500 pcs, GOTS certified', 'tees 500 pcs, OEKO-TEX certified fabric'].forEach(t => a.ok(R(t).f.cert, t));
  // 有標點的子句照原文顯示，不裁掉前半句
  a.equal(R(GOV).f.sample.text, '廠商應於簽約後 10 日內提送樣品 3 件'); a.equal(R(GOV).f.sample.n, 3);
  // 不在產品線內的品項：不列產能比例（避免看起來像已經確認能做）
  let r = R('想訂 30 件圍裙，要繡店名，兩週內可以嗎？'); a.ok(!r.match.find(m => m.k === 'cap')); a.deepEqual(P.formValues(r), { item: 'other', qty: '30', due: '兩週內', print: 'other' });
}

console.log('parse: ok');
