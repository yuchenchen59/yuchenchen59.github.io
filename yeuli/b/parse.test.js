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

console.log('parse: ok');
