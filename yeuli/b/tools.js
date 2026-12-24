/* 規格對照工具（B 版）。全部在瀏覽器內計算：不上傳、不送出、不儲存。
   <div id="spec"></div> 由這支程式填入；判讀邏輯在 parse.js（YP.parseSpec）。
   語言跟著 <html lang>，頁面切換語言時會發出 yl:lang 事件。 */
{
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const N = n => Math.round(n).toLocaleString('en-US');
const isEn = () => document.documentElement.lang === 'en';
const L = (zh, en) => isEn() ? en : zh;

const EX = [
  { zh: '品牌採購規格', en: 'Brand sourcing spec',
    tzh: `品牌採購規格（範例）
品項：男款短袖機能運動上衣，圓領
數量：8,000 件，3 色，尺寸 S 到 2XL
布料：100% 聚酯纖維，吸濕排汗，140 g/m²
印花：前胸數位昇華，左袖網版印 LOGO
包裝：單件摺疊入袋，貼條碼貼紙，每箱 50 件
交期：2027/4/30 前出貨
產地：須為台灣製造
供應商須通過品牌驗廠`,
    ten: `Brand sourcing spec (sample)
Style: Men's short-sleeve performance running tee, crew neck
Quantity: 8,000 pcs, 3 colourways, sizes S to 2XL
Fabric: 100% polyester, moisture-wicking, 140 gsm
Decoration: sublimation print on front, screen-printed logo on left sleeve
Packing: individually folded and polybagged, barcode sticker, 50 pcs per carton
Delivery: ex-factory by 2027-04-30
Country of origin: Made in Taiwan
Supplier must have passed a brand factory audit` },
  { zh: '公部門採購規格', en: 'Public tender spec',
    tzh: `機關採購規格（範例）
採購標的：短袖運動上衣 12,000 件
布料成分：聚酯纖維 90% 以上，重量 150 g/m² 正負 5%
色牢度應符合 CNS 1494，並檢附 TAF 認可實驗室出具之檢驗報告
左胸網版印花單色識別標誌
廠商應於簽約後 10 日內提送樣品 3 件
履約期限：樣品確認後 90 日曆天內完成交貨
產品須為臺灣製造
投標廠商應檢附近五年內同類服裝承攬實績證明`,
    ten: `Public tender spec (sample)
Item: short-sleeve sports top, 12,000 pcs
Fabric: at least 90% polyester, 150 gsm ±5%
Colour fastness to CNS 1494, with a test report from a TAF-accredited laboratory
One-colour screen-printed emblem on left chest
Three pre-production samples within 10 days of contract signing
Delivery within 90 calendar days of sample approval
Goods must be made in Taiwan
Bidders must provide references for similar garments completed within the past five years` }
];

const CAT = { sport: ['運動服', 'Sportswear'], casual: ['休閒服', 'Casual wear'], polo: ['POLO 衫', 'Polo shirts'], knit: ['針織 T 恤', 'Knit T-shirts'], jacket: ['外套／夾克', 'Jackets and outerwear'] };
const METHOD = { screen: ['傳統網版', 'screen printing'], dtg: ['數位直噴', 'direct-to-garment'], sub: ['數位昇華', 'dye sublimation'], emb: ['刺繡', 'embroidery'], ht: ['熱轉印', 'heat transfer'], special: ['特殊印花素材', 'special print materials'] };
const STEP = [['cut', '裁剪', 'Cutting'], ['print', '印花', 'Printing'], ['sew', '車縫', 'Sewing'], ['pack', '整燙包裝', 'Pressing & packing']];
const NEED = { item: ['品項', 'Garment type'], qty: ['數量', 'Quantity'], fabric: ['布料成分與克重', 'Fabric composition and weight'], print: ['印花方式與位置', 'Print method and placement'], sizes: ['尺寸範圍與配比', 'Size range and ratio'], due: ['希望交期', 'Target delivery date'], pack: ['包裝方式', 'Packing method'] };
const ASK = { fabric: ['布料規格', 'fabric specification'], test: ['檢驗標準與報告', 'test standards and reports'], sample: ['樣品', 'samples'], due: ['交期', 'delivery schedule'], cap: ['產能排程', 'capacity planning'], emb: ['刺繡', 'embroidery'], ht: ['熱轉印', 'heat transfer'], special: ['特殊印花素材', 'special print materials'] };
const REC = {
  nb: ['New Balance 驗廠通過', 'New Balance factory audit passed', 'New Balance'],
  asics: ['ASICS 驗廠通過，指定為台灣製造供應商', 'ASICS factory audit passed; designated Made-in-Taiwan supplier', 'ASICS'],
  'mnd-sport': ['國防部五件式運動服，完成交貨', 'Ministry of National Defense five-piece sportswear set, delivered'],
  'mnd-jacket': ['國防部防寒夾克，得標並完成交貨', 'Ministry of National Defense cold-weather jacket, awarded and delivered'],
  reebok: ['Reebok 驗廠通過，指定為台灣製造供應商', 'Reebok factory audit passed; designated Made-in-Taiwan supplier', 'Reebok']
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const W = a => a[isEn() ? 1 : 0];
const list = a => a.join(L('、', ', '));
const and = a => isEn() ? (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '') : a.join('、');
const when = x => x.m ? `${x.y}/${x.m}` : String(x.y);
/* 日期：中文 2027/4/30，英文 30 Apr 2027（避免日月順序的誤會） */
const D = s => { const [y, m, d] = s.split('/').map(Number); return isEn() ? `${d} ${MON[m - 1]} ${y}` : s; };
const ISO = s => { const [y, m, d] = s.split('/'); return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`; };
/* 不該被拆成兩行的詞：品名、帶單位的數字 */
const nb = h => h.replace(/針織 T 恤|POLO 衫|台灣製造供應商|台灣製造|完成交貨|五件式運動服|防寒夾克|驗廠通過|New Balance|Made in Taiwan|Knit T-shirts|Polo shirts|T 恤|\d[\d,.]*\s?(?:萬件|件|套|天|年|%|pcs|sets|days)(?![A-Za-z])|近 \d+ 年|\d{4}\/\d{1,2}\/\d{1,2}|\d{1,2} [A-Z][a-z]{2} \d{4}/g, m => `<span class="nb">${m}</span>`);

function view(r) {
  const f = r.f, rows = [];
  const unit = q => isEn() ? (q.unit === 'set' ? 'sets' : 'pcs') : (q.unit === 'set' ? '套' : '件');
  const methods = p => p.none ? L('不印花', 'No print') : (list([...p.methods, ...p.other].map(k => W(METHOD[k]))) || L('有圖案或標誌，未指定作法', 'Artwork required, method not specified'));
  const qty = q => q.unclear ? list(q.list.map(x => `${N(x.n)} ${unit(x)}`)) : `${q.approx ? L('約 ', 'approx. ') : ''}${N(q.n)}${q.max ? '–' + N(q.max) : ''} ${unit(q)}${q.min ? L('以上', ' or more') : ''}`;
  const left = d => d.past ? L('（日期已過，請確認）', ' (date has passed, please check)') : L(`（距今 ${d.daysLeft} 天）`, ` (${d.daysLeft} days from today)`);
  const part = d => ({ early: L('上旬', 'early '), mid: L('中', 'mid-'), late: L('下旬', 'late '), '': '' }[d.part || '']);
  const due = d => d.kind === 'day' ? D(d.date) + left(d)
    : d.kind === 'month' ? L(`${d.y} 年 ${d.mo} 月${part(d)}`, `${part(d)}${MONTH[d.mo - 1]} ${d.y}`) + (d.past ? left(d) : L(`（到月底還有 ${d.daysLeft} 天）`, ` (${d.daysLeft} days to month end)`))
    : d.kind === 'quarter' ? L(`${d.y} 年第 ${d.q} 季`, `Q${d.q} ${d.y}`) + (d.past ? left(d) : L(`（到季末 ${D(d.date)} 還有 ${d.daysLeft} 天）`, ` (${d.daysLeft} days to quarter end, ${D(d.date)})`))
    : d.kind === 'amb' ? L(`「${d.raw}」有兩種讀法`, `“${d.raw}” can be read two ways`)
    : d.kind === 'asap' ? L('盡快', 'As soon as possible') : d.text;
  const dueNote = d => [
    d.kind === 'amb' && L(`可能是 ${D(d.amb[0])}，也可能是 ${D(d.amb[1])}。我們不猜，請改用「2027-02-10」這種年-月-日的寫法，或在詢價單直接填寫。`, `It could be ${D(d.amb[0])} or ${D(d.amb[1])}. We will not guess: please write it year-month-day, e.g. 2027-02-10, or enter it in the enquiry form.`),
    d.assumed && L(`原文沒寫年份，暫以 ${d.y} 年計，請確認。`, `No year is given; we read it as ${d.y}. Please confirm.`),
    d.beforeBid && L(`這個日期早於投標截止日 ${D(f.bid.date)}，請確認。`, `This date is earlier than the bid deadline (${D(f.bid.date)}). Please check.`)
  ].filter(Boolean).join(' ');
  const add = (k, zh, en, v, sub, note) => v && rows.push({ k, label: L(zh, en), v, sub: sub && sub !== v ? sub : '', note: note || '' });
  add('item', '品項', 'Garment', f.item && (f.item.multi ? list(f.item.multi.map(k => W(CAT[k]))) : W(CAT[f.item.key])), f.item && f.item.text, f.item && f.item.multi && L('讀到不只一個品項，詢價單的品項請自行選擇。', 'More than one garment type found; please choose the type in the enquiry form yourself.'));
  add('qty', '數量', 'Quantity', f.qty && qty(f.qty), f.qty && f.qty.parts && f.qty.parts.map(x => `${W(CAT[x.key])} ${N(x.n)}`).join(' + '),
    f.qty && (f.qty.unclear ? L(`讀到 ${f.qty.list.length} 筆數量，看不出總數，請在詢價單填寫。`, `${f.qty.list.length} quantities found and the total is unclear. Please enter it in the enquiry form.`) : f.qty.max ? L('數量是一個範圍，產能以上限估算。', 'A range was given; capacity is estimated on the upper figure.') : ''));
  add('fabric', '布料', 'Fabric', f.fabric && f.fabric.text);
  add('print', '印花', 'Decoration', f.print && methods(f.print), f.print && f.print.text);
  add('sizes', '尺寸', 'Sizes', f.sizes && f.sizes.text);
  add('due', '交期', 'Delivery', f.due && due(f.due), f.due && ['day', 'month', 'quarter', 'asap'].includes(f.due.kind) && f.due.text, f.due && dueNote(f.due));
  if (!f.due && r.dueUnclear) add('due', '交期', 'Delivery', r.dueSplit ? L('分批交貨，有好幾個日期', 'Split delivery with several dates') : L('提到交期，但沒有可判讀的日期或天數', 'Delivery is mentioned, but no readable date or lead time'), r.dueUnclear, r.dueSplit ? L('我們不挑其中一個當交期，請在詢價單寫明各批的數量與日期。', 'We do not pick one of them as the delivery date. Please give each lot and its date in the enquiry form.') : L('請在詢價單填寫希望交期。', 'Please enter your target date in the enquiry form.'));
  add('bid', f.bid && f.bid.open ? '開標日' : '投標截止日', f.bid && f.bid.open ? 'Bid opening' : 'Bid deadline', f.bid && D(f.bid.date), '', f.bid && (r.years || r.auditYears ? L('不當作交期。實績年限從這一天往回算。', 'Not treated as the delivery date. Reference periods are counted back from this day.') : L('不當作交期。', 'Not treated as the delivery date.')));
  add('pack', '包裝', 'Packing', f.pack && f.pack.text);
  add('sample', '樣品', 'Samples', f.sample && (f.sample.anchor ? L('交期自樣品確認後起算', 'Lead time runs from sample approval') : f.sample.text));
  add('test', '檢驗', 'Testing', f.test && (f.test.std.length ? f.test.std.join(', ') : f.test.text), f.test && f.test.std.length ? f.test.text : '');
  add('origin', '產地', 'Origin', f.origin && f.origin.text);
  add('record', '實績要求', 'References', f.record && f.record.text);
  add('audit', '驗廠要求', 'Audit', f.audit && f.audit.text);

  const three = L('（傳統網版、數位直噴、數位昇華）', ' (screen printing, direct-to-garment, dye sublimation)');
  const match = r.match.map(m => {
    if (m.k === 'item') {
      const jacket = L('外套與夾克不在四類主要產品內。我們在 2022 年 5 月完成國防部防寒夾克的交貨。', 'Jackets sit outside our four main product lines. We delivered a cold-weather jacket order for the Ministry of National Defense in May 2022.');
      if (m.keys) { const main = m.keys.filter(k => k !== 'jacket').map(k => W(CAT[k])); return [L('產品類別', 'Product line'), (main.length ? L(`${and(main)}都在我們的四類產品之內。`, `${and(main)} are among our four product lines.`) : '') + (m.s === 'ok' ? '' : L('', ' ') + jacket)]; }
      return m.s === 'ok'
        ? [L('產品類別', 'Product line'), L(`${W(CAT[m.key])}是我們的四類產品之一（運動服、休閒服、POLO 衫、針織 T 恤）。`, `${W(CAT[m.key])} is one of our four product lines: sportswear, casual wear, polo shirts and knit T-shirts.`)]
        : [L('產品類別', 'Product line'), jacket];
    }
    if (m.k === 'cap') {
      const p = m.share * 100, pct = p < 0.1 ? L('不到年產能的 0.1%', 'under 0.1%') : L('約為年產能的 ', 'about ') + (p < 10 ? p.toFixed(1) : Math.round(p)) + '%', q = f.qty, top = q.max || q.n;
      return m.s === 'ok'
        ? [L('產能', 'Capacity'), L(`年產能 70 萬件以上。這批${q.max ? '最多 ' : q.parts ? '共 ' : ' '}${N(top)} ${unit(q)}${pct}。`, `Annual capacity exceeds 700,000 pieces. This order of ${q.max ? 'up to ' : ''}${N(top)} ${unit(q)}${q.parts ? ' in total' : ''} is ${pct} of a year's output.`)]
        : [L('產能', 'Capacity'), L('數量超過年產能 70 萬件，分批與排程需由業務評估。', 'The quantity exceeds our annual capacity of 700,000 pieces; our sales team will review phasing and scheduling.'), 'ask'];
    }
    if (m.k === 'print') return [L('印花工序', 'Printing'), m.methods.length
      ? L(`規格指定的${list(m.methods.map(k => W(METHOD[k])))}，在我們提供的三種印法之內${three}。`, `The specified ${and(m.methods.map(k => W(METHOD[k])))} ${m.methods.length > 1 ? 'are' : 'is'} among the three methods we offer${three}.`)
      : L('我們提供傳統網版、數位直噴、數位昇華三種印法。規格沒有指定印法，可在詢價時一併確認。', 'We offer screen printing, direct-to-garment and dye sublimation. The spec does not name a method; we can confirm it with your enquiry.')];
    if (m.k === 'deco') {
      const o = m.other.filter(k => k !== 'special').map(k => W(METHOD[k]));
      return [L('其他加工', 'Other decoration'), (o.length ? L(`${list(o)}不在我們公開的三種印法之內${three}，能否承接由業務確認後回覆。`, `${and(o).replace(/^./, c => c.toUpperCase())} ${o.length > 1 ? 'are' : 'is'} outside the three print methods we list${three}. Our sales team will confirm whether we can take it on.`) : '')
        + (m.other.includes('special') ? L('印花工序也使用各式印花素材，規格指定的特殊素材由業務確認後回覆。', `${o.length ? ' ' : ''}Our print floor also works with a range of print materials; our sales team will confirm the special material you specify.`) : ''), 'ask'];
    }
    if (m.k === 'origin') return [L('產地', 'Origin'), L('100% 台灣製造。1996 年成立於台北，2005 年設立五股廠。', '100% made in Taiwan. Founded in Taipei in 1996; Wugu factory opened in 2005.')];
    if (m.k === 'pack') return [L('整燙包裝', 'Pressing & packing'), L('整燙後依客戶指定方式包裝。', 'Garments are pressed, then packed to the customer\'s specification.')];
    if (m.years) {
      const nm = id => { const x = r.records.find(y => y.id === id); return `${REC[id][2]}${L('（', ' (')}${x.m ? L(`${x.y} 年 ${x.m} 月`, `${MON[x.m - 1]} ${x.y}`) : x.y}${L('）', ')')}`; };
      return m.inside.length
        ? [L('驗廠', 'Factory audits'), L(`近 ${m.years} 年內通過的品牌驗廠：${list(m.inside.map(nm))}。`, `Brand audits passed in the past ${m.years} years: ${and(m.inside.map(nm))}.`) + (m.out.length ? L(`${list(m.out.map(nm))}已超過年限。`, ` ${and(m.out.map(nm))} ${m.out.length > 1 ? 'fall' : 'falls'} outside that period.`) : '')]
        : [L('驗廠', 'Factory audits'), L(`近 ${m.years} 年內沒有新的品牌驗廠紀錄。歷年紀錄：${list(m.out.map(nm))}。`, `No brand audit falls within the past ${m.years} years. Earlier audits: ${and(m.out.map(nm))}.`), 'ask'];
    }
    return [L('驗廠', 'Factory audits'), L('已通過 New Balance（2010）、ASICS（2013）、Reebok（2026）三家品牌驗廠。', 'Audited and approved by New Balance (2010), ASICS (2013) and Reebok (2026).')];
  });
  const ask = r.ask.flatMap(a => a.startsWith('deco:') ? a.slice(5).split(',') : [a]).map(k => W(ASK[k]));

  const order = r.kind === 'gov' ? ['delivery', 'audit'] : ['audit', 'delivery'];
  const recs = r.records.slice().sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || b.y - a.y).map(x => {
    const n = x.type === 'delivery' ? r.years : r.auditYears;
    return { ...x, when: when(x), title: W(REC[x.id]), kind: x.type === 'delivery' ? L('交貨實績', 'Delivery') : L('驗廠紀錄', 'Audit'),
      tag: { in: L('在年限內', 'Within period'), out: L(`超過 ${n} 年，不適用`, `Older than ${n} years, not applicable`), edge: L('接近年限，請確認日期', 'Near the cut-off, please confirm the date'), none: '' }[x.status] };
  });
  /* 年限的基準日：規格有投標截止日就用截止日，沒有才用今天。畫面要寫明 */
  const bidName = f.bid && f.bid.open ? L('開標日', 'the bid opening date') : L('投標截止日', 'the bid deadline');
  const from = r.base.kind === 'bid' ? L(`以${bidName} ${D(r.base.date)} 往回算`, `Counting back from ${bidName} (${D(r.base.date)})`) : L(`規格沒有寫投標截止日，以今天 ${D(r.today)} 往回算`, `No bid deadline is given, so we count back from today (${D(r.today)})`);
  const refs = [];
  if (r.years) refs.push(L(`規格要求近 ${r.years} 年內的實績。${from}，須為 ${D(r.cutoff)} 之後完成的案件。`, `The spec asks for references from the past ${r.years} years. ${from}, work must be dated after ${D(r.cutoff)}.`));
  else if (f.record) refs.push(L('規格要求實績證明，沒有寫年限。', 'The spec asks for references and sets no time limit.'));
  if (r.auditYears) refs.push(r.years && r.auditYears === r.years ? L('驗廠紀錄用同一個年限。', 'Factory audits are held to the same period.') : L(`規格要求近 ${r.auditYears} 年內的驗廠紀錄。${from}，須為 ${D(r.auditCutoff)} 之後通過。`, `The spec asks for a factory audit within the past ${r.auditYears} years. ${from}, the audit must be dated after ${D(r.auditCutoff)}.`));
  if (!refs.length) refs.push(L('規格沒有寫實績要求，以下紀錄供參考。', 'The spec sets no reference requirement. Our record is listed for information.'));
  return { rows, match, ask, recs, ref: refs.join(L('', ' ')), missing: r.missing.map(k => W(NEED[k])) };
}

function summary(r, v, raw) {
  const out = [L('【規格對照結果】', '[Spec check result]')];
  v.rows.forEach(x => out.push(`${x.label}${L('：', ': ')}${x.v}${x.sub ? L(`（${x.sub}）`, ` (${x.sub})`) : ''}`));
  if (v.ask.length) out.push(L('請業務確認：', 'To be confirmed by sales: ') + list(v.ask));
  const ok = v.recs.filter(x => x.status === 'in' || (x.status === 'none' && (x.similar || (r.f.audit && x.type === 'audit'))));
  if (ok.length) out.push(L('相關實績：', 'Relevant record: ') + ok.map(x => `${x.when} ${x.title}`).join(L('；', '; ')));
  if (v.missing.length) out.push(L('尚未提供：', 'Not yet provided: ') + list(v.missing));
  const src = raw.trim();
  if (src) out.push('', L('【原始規格】', '[Original spec]'), src.length > 1500 ? src.slice(0, 1500) + '…' : src);
  return out.join('\n');
}

function init(el) {
  el.innerHTML = `<div class="sc-in">
    <label class="sc-lab" for="sc-ta"></label>
    <textarea id="sc-ta" spellcheck="false"></textarea>
    <div class="sc-ex"><span class="sc-exl"></span><div class="sc-chips">${EX.map((e, i) => `<button type="button" data-i="${i}"></button>`).join('')}<button type="button" class="sc-clear"></button></div></div>
    <p class="sc-flag" hidden></p>
  </div>
  <div class="sc-out" aria-live="polite"></div>`;
  const ta = el.querySelector('textarea'), out = el.querySelector('.sc-out'), flag = el.querySelector('.sc-flag');
  let cur = 1, last = null, lastView = null, timer, openRead = false;
  const wide = matchMedia('(min-width:761px)'); // 手機先收合「讀到的需求」，把對照結果往上提
  const text = i => isEn() ? EX[i].ten : EX[i].tzh;
  const chrome = () => {
    el.querySelector('.sc-lab').textContent = L('貼上採購規格或需求文字', 'Paste your purchasing spec or requirements');
    ta.placeholder = L('例：品項、數量、布料、印花、交期、檢驗、產地要求……中文或英文都可以。', 'For example: garment, quantity, fabric, print, delivery, testing, origin. English or Chinese.');
    el.querySelector('.sc-exl').textContent = L('一鍵填入範例', 'Load a sample');
    el.querySelectorAll('[data-i]').forEach(b => { b.textContent = W([EX[b.dataset.i].zh, EX[b.dataset.i].en]); b.setAttribute('aria-pressed', String(cur === +b.dataset.i)); });
    el.querySelector('.sc-clear').textContent = L('清空', 'Clear');
    flag.hidden = cur < 0;
    flag.textContent = L('目前是範例文字，不是真實採購案。換成你的規格，右側會跟著更新。', 'This is sample text, not a real purchase. Replace it with your own spec and the result updates as you type.');
  };
  const draw = () => {
    const r = last = YP.parseSpec(ta.value), v = lastView = view(r);
    if (r.empty) {
      out.innerHTML = `<div class="sc-empty"><h3>${L('還沒有可以對照的內容', 'Nothing to check yet')}</h3><p>${L('貼上規格書裡的幾行字，例如品項、數量、交期、印花與產地要求。我們會整理成四個部分：讀到的需求、對應的工序與能力、相關實績、還需要補的資料。', 'Paste a few lines from your spec, such as garment, quantity, delivery, print and origin. You will get four parts: what we read, the matching processes and capabilities, relevant track record, and what is still missing.')}</p></div>`;
      return;
    }
    if (r.thin) { // 有字，但沒有任何讀得出來的規格：不亮工序、不列實績，直接說要貼什麼
      out.innerHTML = `<div class="sc-empty"><h3>${L('這段文字裡還讀不到規格', 'We could not find a spec in this text')}</h3><p>${L('規格對照至少需要一項具體資料：品項、數量、布料、印花、尺寸、交期或包裝。可以照這樣寫：', 'The spec check needs at least one concrete detail: garment, quantity, fabric, print, sizes, delivery or packing. For example:')}</p><p class="sc-eg">${L('POLO 衫 2,000 件，左胸網版印花，尺寸 S 到 2XL，2027/3/31 前交貨', '2,000 polo shirts, screen print on left chest, sizes S to 2XL, delivery by 2027-03-31')}</p><p>${L('只是想先問問題，也可以直接寫進詢價單。', 'If you only have a question for now, you can put it straight into the enquiry form.')}</p><div class="sc-acts"><button type="button" class="btn sc-eg-go">${L('填入這個寫法', 'Use this example')}</button><button type="button" class="btn line sc-raw">${L('把這段話帶到詢價單', 'Take this text to the enquiry form')}</button></div></div>`;
      out.querySelector('.sc-eg-go').onclick = () => { ta.value = out.querySelector('.sc-eg').textContent; cur = -1; chrome(); draw(); ta.focus(); };
      out.querySelector('.sc-raw').onclick = () => window.YForm && window.YForm.fill({ message: ta.value.trim() }, true);
      return;
    }
    const kind = r.kind === 'gov' ? L('公部門採購規格', 'Public-sector spec') : L('品牌或企業採購規格', 'Brand or corporate spec');
    out.innerHTML = `
    <header class="sc-top"><div><p class="sc-kind">${L('判讀類型', 'Read as')}<b>${kind}</b></p><h3>${L(`報價需要的 ${r.total} 項資料，讀到 <em>${r.done}</em> 項`, `<em>${r.done}</em> of ${r.total} items needed for a quote`)}</h3></div><div class="sc-meter" role="img" aria-label="${r.done}/${r.total}">${Array.from({ length: r.total }, (_, i) => `<i${i < r.done ? ' class="on"' : ''}></i>`).join('')}</div></header>
    <details class="sc-sec"${wide.matches || openRead || v.rows.some(x => x.note) ? ' open' : ''}><summary><h4><b>1</b>${L('我們讀到的需求', 'What we read')}</h4><small>${L(`${v.rows.length} 項`, `${v.rows.length} items`)}</small></summary><dl class="sc-dl">${v.rows.map(x => `<div${x.note ? ' class="warn"' : ''}><dt>${esc(x.label)}</dt><dd>${nb(esc(x.v))}${x.sub ? `<small>${esc(x.sub)}</small>` : ''}${x.note ? `<em>${nb(esc(x.note))}</em>` : ''}</dd></div>`).join('')}</dl></details>
    <section class="sc-sec"><h4><b>2</b>${L('對應的工序與能力', 'Matching processes and capabilities')}</h4>
      <ol class="sc-steps">${STEP.map((s, i) => `<li class="${r.steps[s[0]] ? 'on' : ''}"><span>${String(i + 1).padStart(2, '0')}</span>${L(s[1], s[2])}${r.steps[s[0]] ? '' : `<small>${r.f.print && !r.f.print.none && r.f.print.other.length ? L('規格指定其他加工', 'Other decoration specified') : L('規格未要求', 'Not required')}</small>`}</li>`).join('')}</ol>
      <ul class="sc-match">${v.match.map(m => `<li${m[2] ? ' class="ask"' : ''}><b>${esc(m[0])}</b><span>${nb(esc(m[1]))}</span></li>`).join('')}</ul>
      ${v.ask.length ? `<p class="sc-ask"><b>${L('由業務確認後回覆', 'Our sales team will confirm')}</b>${v.ask.map(a => `<span>${esc(a)}</span>`).join('')}</p>` : ''}
      ${r.others ? `<p class="sc-more">${L(`另有 ${r.others} 條驗收、付款或合約條款，會在報價時逐條回覆。`, `${r.others} further clause(s) on acceptance, payment or contract terms will be answered line by line in the quotation.`)}</p>` : ''}
    </section>
    <section class="sc-sec"><h4><b>3</b>${L('相關實績', 'Relevant track record')}</h4><p class="sc-ref">${nb(esc(v.ref))}</p>
      <ul class="sc-rec">${v.recs.map(x => `<li class="${x.status}"><time>${x.when}</time><div><span class="sc-type">${x.kind}</span><p>${nb(esc(x.title))}</p></div><div class="sc-pills">${x.similar ? `<span class="pill sim">${L('同類品項', 'Similar garment')}</span>` : ''}${x.tag ? `<span class="pill ${x.status}">${esc(x.tag)}</span>` : ''}</div></li>`).join('')}</ul>
    </section>
    <section class="sc-sec"><h4><b>4</b>${L('還需要補的資料', 'Still needed')}</h4>${v.missing.length ? `<ul class="sc-miss">${v.missing.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p class="sc-more">${L('沒讀到或讀不準的項目不會帶入詢價單，表單上會留空。可以先帶入，缺的部分在表單補上。', 'Anything we could not read with confidence is left blank in the enquiry form. You can carry the rest in now and fill the gaps there.')}</p>` : `<p class="sc-full">${L('報價需要的 7 項資料都有了，可以直接帶入詢價單。', 'All seven items needed for a quote are here. Carry it straight into the enquiry form.')}</p>`}</section>
    <div class="sc-acts"><button type="button" class="btn sc-go">${L('帶入詢價單', 'Carry into enquiry form')}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h13M11 5l5 5-5 5"/></svg></button><button type="button" class="btn line sc-copy">${L('複製整理結果', 'Copy summary')}</button></div>
    <p class="sc-note">${L('結果為自動初步判讀，實際以業務確認為準。文字只在你的瀏覽器內處理，不會上傳。', 'This is an automated first reading; our sales team will confirm the details. Your text is processed in your browser only and is never uploaded.')}</p>`;
    out.querySelector('details').addEventListener('toggle', e => openRead = e.target.open);
    out.querySelector('.sc-go').onclick = carry;
    out.querySelector('.sc-copy').onclick = e => copy(e.currentTarget);
  };
  const carry = () => {
    const f = last.f, p = f.print, d = f.due, q = f.qty;
    window.YForm && window.YForm.fill({ // 每一欄只帶該欄的值；讀不準的留空
      item: !f.item || f.item.multi ? '' : f.item.key === 'jacket' ? 'other' : f.item.key,
      qty: !q || q.unclear ? '' : q.max ? `${q.n}-${q.max}` : String(q.n),
      due: !d ? '' : d.kind === 'day' && !d.assumed ? (isEn() ? ISO(d.date) : d.date) : d.kind === 'asap' ? L('盡快', 'As soon as possible') : d.value || '',
      print: !p ? '' : p.none ? 'none' : p.methods.length + (p.other.length ? 1 : 0) > 1 ? 'mix' : p.methods[0] || (p.other.length ? 'other' : ''),
      message: summary(last, lastView, ta.value)
    }, true);
  };
  const copy = async btn => {
    const old = btn.textContent, t = summary(last, lastView, '');
    try { await navigator.clipboard.writeText(t); btn.textContent = L('已複製', 'Copied'); }
    catch { let b = el.querySelector('.sc-copybox'); if (!b) { b = document.createElement('textarea'); b.className = 'sc-copybox'; b.readOnly = true; btn.parentElement.after(b); } b.setAttribute('aria-label', L('請手動複製', 'Copy manually')); b.value = t; b.focus(); b.select(); btn.textContent = L('請手動複製下方文字', 'Copy the text below'); }
    setTimeout(() => btn.textContent = old, 2200);
  };
  ta.addEventListener('input', () => { cur = -1; chrome(); clearTimeout(timer); timer = setTimeout(draw, 120); });
  el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { cur = +b.dataset.i; ta.value = text(cur); chrome(); draw(); });
  el.querySelector('.sc-clear').onclick = () => { cur = -1; ta.value = ''; chrome(); draw(); ta.focus(); };
  document.addEventListener('yl:lang', () => { if (cur >= 0) ta.value = text(cur); chrome(); draw(); });
  ta.value = text(cur); chrome(); draw();
}
const el = document.getElementById('spec');
if (el) init(el);
}
