// node parse.test.js（在 a/ 資料夾裡執行）。基準日一律是 2026/12/24（星期四）
const a = require('assert'), P = require('./parse.js'), now = new Date(2026, 11, 24);
const B = s => P.parseBrief(s, now), pos = r => r.deco.pos.map(p => p.zh), posEn = r => r.deco.pos.map(p => p.en), cols = r => r.colors.map(c => c.zh);
const asked = (r, re) => r.questions.some(q => re.test(q.zh));
a.equal(P.cnNum('三百五'), 350); a.equal(P.cnNum('兩千'), 2000); a.equal(P.cnNum('1.5萬'), 15000); a.equal(P.cnNum('十二'), 12); a.equal(P.cnNum('一萬兩千'), 12000); a.equal(P.cnNum('three'), 3); a.equal(P.cnNum('一千二百'), 1200); a.equal(P.cnNum('2k'), 2000);

// 中文：完整的一段需求
let r = B('公司路跑要做 300 件吸濕排汗短袖，深藍底，胸口印三色 logo，背後放贊助商，S 到 3XL，兩個月後要穿，每件預算 350 元內。');
a.equal(r.qty.n, 300); a.equal(r.garment.shape, 'tee'); a.equal(r.garment.zh, '短袖上衣'); a.ok(!r.garment.assumed); a.equal(r.color.zh, '深藍'); a.deepEqual(cols(r), ['深藍']); a.equal(r.deco.colors, 3);
a.deepEqual(pos(r), ['胸前', '後背']); a.equal(r.sizes.zh, 'S 到 3XL'); a.equal(r.sizes.en, 'S to 3XL');
a.equal(r.due.date, '2027/2/24'); a.equal(r.due.iso, '2027-02-24'); a.deepEqual(r.budget, { n: 350, per: true, cur: 'TWD' });
a.equal(r.route.key, 'screen'); a.equal(r.route.zh, '傳統網版'); a.match(r.route.why, /白色墊底/); a.match(r.route.whyEn, /underbase/); a.equal(r.done, 9); a.equal(r.category, 'sport'); a.equal(r.questions.length, 0);

// 印花顏色不能被當成底色；沒講交期就要列入追問
r = B('想做黑色帽T，白色字印左胸，大概五十件');
a.equal(r.garment.shape, 'hoodie'); a.deepEqual(cols(r), ['黑']); a.equal(r.qty.n, 50); a.ok(r.qty.approx); a.deepEqual(pos(r), ['左胸']); a.equal(r.due, undefined); a.equal(r.category, 'casual');
a.ok(asked(r, /哪一天/));

// 昇華的前提是淺色聚酯；黑色棉布不能建議昇華
r = B('白色排汗球衣 24 套，滿版漸層，每件背號姓名不同，3/15 前');
a.equal(r.route.key, 'sub'); a.equal(r.due.date, '2027/3/15'); a.equal(r.qty.unit, '套'); a.equal(r.category, 'sport'); a.ok(r.garment.assumed);
r = B('我是插畫家，想做黑色純棉 T 恤，圖是漸層的老虎，印在胸口，先做 40 件試賣。');
a.equal(r.route.key, 'dtg'); a.equal(r.category, 'knit'); a.equal(r.use.zh, '品牌販售'); a.equal(r.garment.zh, 'T 恤');
r = B('純黑 T 恤 20 件，不要印花'); a.ok(r.deco.none); a.equal(r.route, null); a.equal(r.color.zh, '黑');

// 刺繡不在三種印花方式內，說明裡不能出現提案者口吻
r = B('白色 POLO 衫 200 件，左胸刺繡公司標誌，制服用');
a.equal(r.route.key, 'emb'); a.equal(r.category, 'polo'); a.doesNotMatch(r.route.why, /官網/); a.equal(r.use.zh, '企業制服');
r = B('防寒夾克 500 件，軍綠色'); a.equal(r.category, 'other'); a.equal(r.color.zh, '軍綠');
r = B(''); a.equal(r.done, 0); a.ok(r.questions.length > 5); a.equal(r.category, null);

// 英文
r = B('We need 300 navy moisture-wicking tees for a company run, with a white two-colour logo on the left chest and sponsors on the back. Sizes S to 3XL, in-hand in 8 weeks.');
a.equal(r.qty.n, 300); a.equal(r.garment.shape, 'tee'); a.equal(r.color.en, 'Navy'); a.deepEqual(cols(r), ['深藍']); a.equal(r.deco.colors, 2);
a.deepEqual(posEn(r), ['Left chest', 'Back']); a.equal(r.sizes.en, 'S to 3XL'); a.equal(r.due.days, 56); a.equal(r.use.en, 'Running event'); a.equal(r.route.key, 'screen'); a.equal(r.category, 'sport');
r = B('120 black cotton hoodies, embroidered logo on the chest, budget around NT$600 each');
a.equal(r.qty.n, 120); a.equal(r.garment.shape, 'hoodie'); a.equal(r.color.en, 'Black'); a.equal(r.route.key, 'emb'); a.deepEqual(r.budget, { n: 600, per: true, cur: 'TWD' }); a.equal(r.category, 'casual');
r = B('Polo shirts for staff uniforms, about 80 pcs, grey, no print');
a.equal(r.category, 'polo'); a.equal(r.qty.n, 80); a.ok(r.qty.approx); a.ok(r.deco.none); a.equal(r.color.en, 'Grey'); a.equal(r.use.en, 'Corporate uniform');

/* ===== 第 1 輪老闆實測的原句（round1-a.md 必改 1、2），一句都不能錯 ===== */
// 「下個月15號要」原本得到 2027/1/31；「正面滿版」不能把背面也算進去
r = B('一千二百件黑色純棉T恤，正面滿版印花，六色，下個月15號要');
a.equal(r.due.date, '2027/1/15'); a.equal(r.due.iso, '2027-01-15'); a.equal(r.due.prec, 'day'); a.ok(!asked(r, /哪一天|交期|到貨/));
a.equal(r.qty.n, 1200); a.equal(r.garment.zh, 'T 恤'); a.deepEqual(cols(r), ['黑']); a.equal(r.deco.colors, 6);
a.deepEqual(r.deco.pos.map(p => p.key), ['allF']); a.deepEqual(pos(r), ['正面滿版']); a.equal(r.route.key, 'screen'); a.ok(!asked(r, /幾個顏色/));
a.equal(P.dueDate('下個月15號要', now).getDate(), 15);
// 兩色各半、左胸刺繡加右袖印花、明年 4 月底
r = B('日本運動品牌要做 5000 件 POLO 衫，白色和黑色各半，左胸刺繡 logo，右袖印國旗，尺寸 XS 到 2XL，明年 4 月底前交貨，每件預算 250 元以內');
a.equal(r.due.date, '2027/4/30'); a.ok(!asked(r, /哪一天|交期|到貨/)); a.deepEqual(cols(r), ['白', '黑']); a.ok(r.colorSplit);
a.deepEqual(r.deco.pos.map(p => p.key), ['lchest', 'rsleeve']); a.deepEqual(pos(r), ['左胸', '右袖']); a.ok(r.deco.embroidery); a.ok(r.deco.mixed); a.equal(r.route.key, 'screen'); a.match(r.route.zh, /刺繡/);
a.equal(r.sizes.zh, 'XS 到 2XL'); a.deepEqual(r.budget, { n: 250, per: true, cur: 'TWD', cap: true }); a.equal(r.use.zh, '品牌訂單'); a.equal(r.qty.n, 5000); a.equal(r.done, 8); a.equal(r.category, 'polo');
// 英文採購寫法：by May 31、USD 單價、polyester、cycling jerseys（不能變成 crew tee）
r = B('We need 2,000 sublimated cycling jerseys, full print front and back, white base polyester, sizes S-XXL, delivery by May 31, budget USD 8 per piece');
a.equal(r.garment.en, 'Cycling jersey'); a.ok(!r.garment.assumed); a.equal(r.qty.n, 2000); a.deepEqual(cols(r), ['白']); a.deepEqual(r.funcs.map(f => f.en), ['Polyester']);
a.deepEqual(r.deco.pos.map(p => p.key), ['all']); a.equal(r.route.key, 'sub'); a.ok(r.route.said); a.equal(r.sizes.en, 'S to XXL');
a.equal(r.due.date, '2027/5/31'); a.deepEqual(r.budget, { n: 8, per: true, cur: 'USD' }); a.equal(r.done, 8); a.equal(r.category, 'sport'); a.ok(!asked(r, /哪一天|預算|布料/));
r = B('We need 2,000 sublimated cycling jerseys, full print front and back, sizes S-XXL, delivery by end of May, budget USD 8 per piece');
a.equal(r.due.date, '2027/5/31'); a.equal(r.budget.cur, 'USD'); a.equal(r.garment.zh, '自行車衣');
// 軍規式輸入：民國 115 年就是西元 2026 年，2026/6/30 相對於基準日已經過了，要讀出來並請客人確認年份，不能改成別的日期
for (const s of ['機關採購防寒夾克 12000 件，迷彩，內裡刷毛，左臂繡國旗，依軍規尺寸，115 年 6 月 30 日前分三批交貨', '機關採購防寒夾克 12000 件，迷彩，內裡刷毛，左臂繡國旗，115 年 6 月 30 日前分三批交貨']) {
  r = B(s);
  a.equal(r.garment.zh, '防寒夾克'); a.equal(r.qty.n, 12000); a.deepEqual(cols(r), ['迷彩']); a.equal(r.color.pattern, 'camo'); a.deepEqual(r.funcs.map(f => f.zh), ['刷毛']);
  a.deepEqual(pos(r), ['左袖']); a.ok(r.deco.embroidery); a.equal(r.route.key, 'emb'); a.equal(r.use.zh, '機關採購'); a.equal(r.batches, 3);
  a.equal(r.due.date, '2026/6/30'); a.equal(r.due.roc, 115); a.ok(r.due.past); a.ok(asked(r, /已經過了/)); a.ok(!asked(r, /哪一天一定要/)); a.ok(r.done >= 7); a.equal(r.category, 'other');
}
a.equal(B('機關採購防寒夾克 12000 件，迷彩，內裡刷毛，左臂繡國旗，依軍規尺寸，115 年 6 月 30 日前分三批交貨').sizes.zh, '依軍規尺寸');
r = B('機關採購防寒夾克 12000 件，116 年 6 月 30 日前分三批交貨'); a.equal(r.due.date, '2027/6/30'); a.ok(!r.due.past); a.equal(r.due.roc, 116);
// 泛稱不能標成「您提到的短袖圓領上衣」
r = B('想做衣服'); a.equal(r.garment, undefined); a.equal(r.garmentVague, '衣服'); a.equal(r.done, 0); a.ok(asked(r, /「衣服」是哪一種/));
r = B('想做球衣 30 件'); a.ok(r.garment.assumed); a.ok(asked(r, /款式是短袖圓領嗎/));
r = B('200 jerseys'); a.ok(r.garment.assumed); r = B('300 shirts with our logo'); a.ok(r.garment.assumed);
// 老闆列的每一種交期寫法
const due = s => B(s).due;
a.equal(due('下個月15號要').date, '2027/1/15'); a.equal(due('明年 4 月底前交貨').date, '2027/4/30'); a.equal(due('4月底').date, '2027/4/30'); a.equal(due('6 月 30 日前').date, '2027/6/30');
a.equal(due('115 年 6 月 30 日前').date, '2026/6/30'); a.ok(due('115 年 6 月 30 日前').past);
r = B('T 恤 100 件，明年3月'); a.equal(r.due.prec, 'month'); a.equal(r.due.zh, '2027 年 3 月'); a.equal(r.due.en, 'March 2027'); a.equal(r.due.date, undefined); a.ok(asked(r, /2027 年 3 月的哪一天/)); a.ok(!asked(r, /哪一天一定要/));
// 顏色與位置
a.deepEqual(cols(B('白色和黑色各半')), ['白', '黑']); a.deepEqual(cols(B('迷彩外套')), ['迷彩']);
a.deepEqual(B('T 恤右袖印國旗').deco.pos.map(p => p.key), ['rsleeve']); a.deepEqual(B('T 恤左袖印國旗').deco.pos.map(p => p.key), ['lsleeve']);
r = B('白色排汗衫，滿版加胸前、後背都要印'); a.deepEqual(r.deco.pos.map(p => p.key), ['allQ', 'front', 'back']); a.ok(asked(r, /滿版是整件都印/));
a.deepEqual(B('黑色帽T 40 件，背面滿版直噴').deco.pos.map(p => p.key), ['allB']);

/* ===== 採購常見的其他寫法 ===== */
// 1 民國年、斜線與西元
a.equal(due('民國116年3月15日前要交').date, '2027/3/15'); a.equal(due('116/3/15 交貨').date, '2027/3/15'); a.equal(due('2027-03-15 出貨').date, '2027/3/15'); a.equal(due('三月十五號要').date, '2027/3/15');
// 2 月底、下個月、年底
a.equal(due('下個月底前').date, '2027/1/31'); a.equal(due('月底前要拿到').date, '2026/12/31'); a.equal(due('年底前').date, '2026/12/31'); a.equal(due('明年底').date, '2027/12/31');
r = B('polo 衫 80 件，下個月要'); a.equal(r.due.prec, 'month'); a.equal(r.due.zh, '2027 年 1 月'); a.ok(asked(r, /2027 年 1 月的哪一天/));
a.equal(due('3月中要').zh, '2027 年 3 月中旬'); a.equal(due('五月初').en, 'Early May 2027');
// 3 幾天、幾週、幾個月後
a.equal(due('兩週內要').date, '2027/1/7'); a.equal(due('10 天後要').date, '2027/1/3'); a.equal(due('三個月內交貨').date, '2027/3/24'); a.equal(due('半年後').date, '2027/6/24'); a.equal(due('下週五前要').date, '2027/1/1');
// 4 兩個日期時取交貨那一個；打樣的「打」不是一打
r = B('3/1 打樣，3/20 前交貨'); a.equal(r.due.date, '2027/3/20'); a.equal(r.qty, undefined);
a.equal(due('活動是 5/20，希望 5/10 前拿到').date, '2027/5/10');
// 5 讀不準的不猜：只給說法就標還缺並追問
r = B('帽T 60 件，過年前要'); a.equal(r.due.prec, 'vague'); a.equal(r.due.date, undefined); a.ok(asked(r, /確切的到貨日期/)); a.equal(r.done, 2);
a.equal(due('越快越好').prec, 'vague'); a.equal(due('due 3/4/2027').prec, 'vague'); a.equal(due('by next Friday').prec, 'vague'); a.equal(due('Q2 2027 delivery').prec, 'vague');
a.equal(due('今年 3 月 5 日前').date, '2026/3/5'); a.ok(due('今年 3 月 5 日前').past);
// 6 英文日期：end of May、by 31 May、月份、週數
a.equal(due('Need 500 pcs by 31 May').date, '2027/5/31'); a.equal(due('delivery end of June 2027').date, '2027/6/30'); a.equal(due('due 5/31/2027').date, '2027/5/31'); a.equal(due('ship by March 15, 2027').date, '2027/3/15');
a.equal(due('ship by mid-March').en, 'Mid-March 2027'); a.equal(due('in-hand by March 2027').prec, 'month'); a.equal(due('end of next month').date, '2027/1/31'); a.equal(due('by Friday').date, '2026/12/25');
r = B('we may need 300 tees in 6 weeks'); a.equal(r.due.days, 42); a.equal(r.qty.n, 300); // 助動詞 may 不是五月
a.equal(B('we may need 300 tees').due, undefined);
// 7 USD 與台幣單價、總預算、幣別不明
a.deepEqual(B('一件 350 元以內，300 件').budget, { n: 350, per: true, cur: 'TWD', cap: true }); a.equal(B('一件 350 元以內，300 件').qty.n, 300);
a.deepEqual(B('預算 30 萬，做 1000 件外套').budget, { n: 300000, per: false, cur: 'TWD' });
a.equal(B('預算有限，300 件短袖').budget, undefined);
r = B('1k black hoodies with white logo on left sleeve, heat transfer, total budget US$12,000');
a.deepEqual(r.budget, { n: 12000, per: false, cur: 'USD' }); a.equal(r.qty.n, 1000); a.deepEqual(cols(r), ['黑']); a.deepEqual(posEn(r), ['Left sleeve']); a.equal(r.route.key, 'ask');
r = B('500 shirts, navy and white, 2-colour print on front and back, under $10 each');
a.equal(r.budget.n, 10); a.equal(r.budget.cur, null); a.ok(asked(r, /幣別/)); a.deepEqual(cols(r), ['深藍', '白']); a.equal(r.deco.colors, 2); a.deepEqual(posEn(r), ['Front', 'Back']);
r = B('NT$180 以內，1000 件贈品 T 恤，單色 logo 印胸口'); a.equal(r.budget.n, 180); a.equal(r.budget.cur, 'TWD'); a.equal(r.deco.colors, 1); a.equal(r.use.zh, '贈品');
// 8 多色、各幾件、分項、範圍
r = B('黑白兩色各 100 件帽T，左胸印白色 logo'); a.deepEqual(cols(r), ['黑', '白']); a.equal(r.qty.n, 200); a.equal(r.qty.each, 100); a.ok(r.qty.exact); a.equal(r.deco.colors, null);
r = B('紅、白、藍三色 polo 衫各 200 件'); a.deepEqual(cols(r), ['紅', '白', '藍']); a.equal(r.qty.n, 600); a.equal(r.deco, undefined);
r = B('男生 30 件、女生 20 件排汗衫，胸前印校徽'); a.equal(r.qty.n, 50); a.deepEqual(r.qty.list, [30, 20]); a.ok(!r.qty.exact); a.equal(r.route.key, 'screen');
r = B('300 到 500 件 T 恤'); a.equal(r.qty.n, 300); a.equal(r.qty.max, 500); a.ok(!r.qty.exact); a.ok(asked(r, /哪一個數字/));
r = B('幾百件團服，背後印字'); a.equal(r.qty, undefined); a.equal(r.qtyVague, '幾百件'); a.ok(asked(r, /「幾百件」/));
r = B('一件大概多少錢？想做 50 件棉T'); a.equal(r.qty.n, 50); a.equal(r.budget, undefined);
a.equal(B('50 打白 T').qty.n, 600); a.equal(B('國防部五件式運動服').qty, undefined);
// 9 左右袖、兩邊袖子、袖子沒說哪一邊、後領、褲管
r = B('長袖排汗衫 80 件，螢光黃，背後大字，胸前小 logo，兩邊袖子都要印'); a.deepEqual(r.deco.pos.map(p => p.key), ['back', 'front', 'lsleeve', 'rsleeve']); a.equal(r.garment.shape, 'long'); a.deepEqual(cols(r), ['螢光黃']);
r = B('T 恤 100 件，袖子印 logo'); a.deepEqual(r.deco.pos.map(p => p.key), ['sleeve']); a.ok(asked(r, /左袖、右袖/));
r = B('Camo jackets x 300, embroidered flag patch on right arm, delivery by 15 March 2027'); a.deepEqual(posEn(r), ['Right sleeve']); a.equal(r.qty.n, 300); a.equal(r.color.en, 'Camouflage'); a.equal(r.due.date, '2027/3/15');
a.deepEqual(pos(B('連帽外套 300 件，丈青色，後領印尺寸標')), ['後領']); a.equal(B('連帽外套 300 件，丈青色，後領印尺寸標').garment.zh, '連帽外套');
a.deepEqual(pos(B('深藍色運動短褲 500 件，左腿印 logo')), ['左褲管']);
// 10 滿版：英文、指定昇華但布料不合
r = B('40 white polyester tees, all-over print on the front, numbers on the back'); a.deepEqual(r.deco.pos.map(p => p.key), ['allF', 'back']); a.equal(r.route.key, 'sub');
r = B('黑色純棉 T 恤 100 件，滿版昇華'); a.equal(r.route.key, 'sub'); a.ok(r.route.said); a.match(r.route.why, /深色底與棉質布料是否可行需由業務確認/);
// 11 其他：抗紫外線的「紫」、空白的「白」、明白的「白」不是顏色；長袖短袖不是袖子印花
r = B('抗紫外線外套 200 件，淺灰色，右胸繡 logo，左袖印國旗'); a.deepEqual(cols(r), ['灰']); a.deepEqual(pos(r), ['右胸', '左袖']); a.deepEqual(r.funcs.map(f => f.zh), ['抗 UV']);
r = B('空白 T 恤 100 件'); a.deepEqual(cols(r), []); a.ok(r.deco.none);
r = B('我明白了，長袖 T 恤 50 件，胸口印 logo'); a.deepEqual(cols(r), []); a.deepEqual(pos(r), ['胸前']);
r = B('球衣 24 套，含短褲，滿版昇華，每件背號不同'); a.ok(r.garment.assumed); a.equal(r.garment.more[0].zh, '短褲'); a.equal(r.qty.unit, '套');
r = B('麻灰大學T 120件 320g 胸前網版單色'); a.equal(r.color.zh, '麻灰'); a.equal(r.gsm, '320g'); a.equal(r.route.key, 'screen'); a.ok(r.route.said); a.equal(r.deco.colors, 1);
r = B('車隊車衣 40 件，昇華，M/L/XL/2XL'); a.equal(r.sizes.zh, 'M、L、XL、2XL'); a.equal(r.garment.zh, '自行車衣');
r = B('制服 60 件'); a.equal(r.garment, undefined); a.equal(r.garmentVague, '制服'); a.equal(r.use.zh, '企業制服');
r = B('白底紅字球衣 15 件，背號'); a.deepEqual(cols(r), ['白']); a.ok(r.deco.personal); a.deepEqual(pos(r), ['後背']);
// 用途：只說「品牌」是品牌訂單，不推成販售；「品牌 logo」不算用途
a.equal(B('我們品牌要做 300 件帽 T').use.zh, '品牌訂單'); a.equal(B('300 件 T 恤，胸口印品牌 logo').use, undefined);
a.equal(B('300 tees with our brand logo on the chest').use, undefined); a.equal(B('We are a streetwear brand, 300 tees to sell online').use.en, 'Retail');
a.equal(B('budget under USD 6 per piece, 500 polo shirts').budget.cap, true); a.equal(B('每件預算 200 元，500 件 POLO 衫').budget.cap, undefined);
r = B('機關採購防寒夾克 12000 件，迷彩，內裡刷毛，左臂繡國旗，116 年 6 月 30 日前分三批交貨'); a.equal(r.due.date, '2027/6/30'); a.ok(!r.due.past); a.ok(!asked(r, /兒童/)); a.ok(asked(r, /尺寸從幾號/));
console.log('parse: ok');
