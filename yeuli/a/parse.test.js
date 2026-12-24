// node parse.test.js（在 a/ 資料夾裡執行）
const a = require('assert'), P = require('./parse.js'), now = new Date(2026, 11, 24);
a.equal(P.cnNum('三百五'), 350); a.equal(P.cnNum('兩千'), 2000); a.equal(P.cnNum('1.5萬'), 15000); a.equal(P.cnNum('十二'), 12); a.equal(P.cnNum('一萬兩千'), 12000); a.equal(P.cnNum('three'), 3);

// 中文：完整的一段需求
let r = P.parseBrief('公司路跑要做 300 件吸濕排汗短袖，深藍底，胸口印三色 logo，背後放贊助商，S 到 3XL，兩個月後要穿，每件預算 350 元內。', now);
a.equal(r.qty.n, 300); a.equal(r.garment.shape, 'tee'); a.equal(r.color.zh, '深藍'); a.equal(r.deco.colors, 3);
a.deepEqual(r.deco.pos.map(p => p.zh), ['胸前', '後背']); a.equal(r.sizes.zh, 'S 到 3XL'); a.equal(r.sizes.en, 'S to 3XL');
a.equal(r.due.date, '2027/2/24'); a.equal(r.due.iso, '2027-02-24'); a.deepEqual(r.budget, { n: 350, per: true });
a.equal(r.route.key, 'screen'); a.equal(r.route.zh, '傳統網版'); a.match(r.route.why, /白色墊底/); a.match(r.route.whyEn, /underbase/); a.equal(r.done, 9); a.equal(r.category, 'sport');

// 印花顏色不能被當成底色；沒講交期就要列入追問
r = P.parseBrief('想做黑色帽T，白色字印左胸，大概五十件', now);
a.equal(r.garment.shape, 'hoodie'); a.equal(r.color.zh, '黑'); a.equal(r.qty.n, 50); a.deepEqual(r.deco.pos.map(p => p.zh), ['左胸']); a.equal(r.due, undefined); a.equal(r.category, 'casual');
a.ok(r.questions.some(q => /哪一天/.test(q.zh)));

// 昇華的前提是淺色聚酯；黑色棉布不能建議昇華
r = P.parseBrief('白色排汗球衣 24 套，滿版漸層，每件背號姓名不同，3/15 前', now);
a.equal(r.route.key, 'sub'); a.equal(r.due.date, '2027/3/15'); a.equal(r.qty.unit, '套'); a.equal(r.category, 'sport');
r = P.parseBrief('我是插畫家，想做黑色純棉 T 恤，圖是漸層的老虎，印在胸口，先做 40 件試賣。', now);
a.equal(r.route.key, 'dtg'); a.equal(r.category, 'knit'); a.equal(r.use.zh, '品牌販售');
r = P.parseBrief('純黑 T 恤 20 件，不要印花', now); a.ok(r.deco.none); a.equal(r.route, null);

// 刺繡不在三種印花方式內，說明裡不能出現提案者口吻
r = P.parseBrief('白色 POLO 衫 200 件，左胸刺繡公司標誌，制服用', now);
a.equal(r.route.key, 'emb'); a.equal(r.category, 'polo'); a.doesNotMatch(r.route.why, /官網/); a.equal(r.use.zh, '企業制服');
r = P.parseBrief('防寒夾克 500 件，軍綠色', now); a.equal(r.category, 'other'); a.equal(r.color.zh, '軍綠');
r = P.parseBrief('', now); a.equal(r.done, 0); a.ok(r.questions.length > 5); a.equal(r.category, null);

// 英文
r = P.parseBrief('We need 300 navy moisture-wicking tees for a company run, with a white two-colour logo on the left chest and sponsors on the back. Sizes S to 3XL, in-hand in 8 weeks.', now);
a.equal(r.qty.n, 300); a.equal(r.garment.shape, 'tee'); a.equal(r.color.en, 'Navy'); a.equal(r.deco.colors, 2);
a.deepEqual(r.deco.pos.map(p => p.en), ['Left chest', 'Back']); a.equal(r.sizes.en, 'S to 3XL'); a.equal(r.due.days, 56); a.equal(r.use.en, 'Running event'); a.equal(r.route.key, 'screen'); a.equal(r.category, 'sport');
r = P.parseBrief('120 black cotton hoodies, embroidered logo on the chest, budget around NT$600 each', now);
a.equal(r.qty.n, 120); a.equal(r.garment.shape, 'hoodie'); a.equal(r.color.en, 'Black'); a.equal(r.route.key, 'emb'); a.deepEqual(r.budget, { n: 600, per: true }); a.equal(r.category, 'casual');
r = P.parseBrief('Polo shirts for staff uniforms, about 80 pcs, grey, no print', now);
a.equal(r.category, 'polo'); a.equal(r.qty.n, 80); a.ok(r.qty.approx); a.ok(r.deco.none); a.equal(r.color.en, 'Grey'); a.equal(r.use.en, 'Corporate uniform');
console.log('parse: ok');
