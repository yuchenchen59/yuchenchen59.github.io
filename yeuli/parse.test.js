// node yeuli/parse.test.js
const a = require('assert'), P = require('./parse.js'), now = new Date(2026, 11, 24);
a.equal(P.cnNum('三百五'), 350); a.equal(P.cnNum('兩千'), 2000); a.equal(P.cnNum('1.5萬'), 15000); a.equal(P.cnNum('十二'), 12); a.equal(P.cnNum('一萬兩千'), 12000);
let r = P.parseBrief('公司路跑要做 300 件吸濕排汗短袖，深藍底，胸口印三色 logo，背後放贊助商，S 到 3XL，兩個月後要穿，每件預算 350 元內。', now);
a.equal(r.qty.n, 300); a.equal(r.garment.shape, 'tee'); a.equal(r.color.zh, '深藍'); a.equal(r.deco.colors, 3);
a.deepEqual(r.deco.pos.map(p => p.zh), ['胸前', '後背']); a.equal(r.sizes, 'S 到 3XL'); a.equal(r.due.date, '2027/2/24'); a.match(r.budget, /350/); a.equal(r.route.zh, '網版印花'); a.equal(r.done, 9);
r = P.parseBrief('想做黑色帽T，白色字印左胸，大概五十件', now);
a.equal(r.garment.shape, 'hoodie'); a.equal(r.color.zh, '黑'); a.equal(r.qty.n, 50); a.deepEqual(r.deco.pos.map(p => p.zh), ['左胸']); a.equal(r.due, undefined);
r = P.parseBrief('白色排汗球衣 24 套，滿版漸層，每件背號姓名不同，3/15 前', now);
a.equal(r.route.zh, '數位昇華'); a.equal(r.due.date, '2027/3/15'); a.equal(r.qty.unit, '套');
r = P.parseBrief('純黑 T 恤 20 件，不要印花', now); a.ok(r.deco.none); a.equal(r.route, null);
r = P.parseBrief('', now); a.equal(r.done, 0); a.ok(r.questions.length > 5);
const T = P.parseTender(`採購標的：短袖運動上衣 12,000 件。
布料成分：聚酯纖維 90% 以上，重量 150 g/m² ± 5%。
色牢度應符合 CNS 1494，並檢附 TAF 認可實驗室出具之檢驗報告。
廠商應於簽約後 10 日內送樣品 3 件供確認。
履約期限：樣品確認後 90 日曆天內完成交貨。
產品須為臺灣製造，不得使用大陸地區製品。
預算金額：新臺幣 5,400,000 元。
逾期每日按契約價金千分之一計罰違約金。`);
a.equal(T.facts.qty, 12000); a.equal(T.facts.days, 90); a.equal(T.facts.amount, 5400000); a.equal(T.facts.penalty, 0.001); a.equal(T.facts.perDay, 134);
a.deepEqual(T.facts.std, ['CNS 1494']); a.ok(T.missing.includes('廠商實績')); a.ok(!T.missing.includes('樣品'));
a.deepEqual(T.items.map(i => i.cat).slice(0, 5), ['數量', '布料規格', '檢驗標準', '樣品', '交貨期限']);
console.log('parse: ok');
