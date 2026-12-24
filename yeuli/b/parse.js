/* 純函式：把客戶貼上的採購規格拆成欄位，對照公司已公開的工序、能力與實績。
   瀏覽器與 Node 都能跑，測試見 parse.test.js（node parse.test.js） */
(function (root) {
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const EN_N = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  function cnNum(s) {
    s = String(s).replace(/[,，\s]/g, '');
    let m;
    if (/^\d+(\.\d+)?$/.test(s)) return +s;
    if (s.toLowerCase() in EN_N) return EN_N[s.toLowerCase()];
    if ((m = s.match(/^(\d+(?:\.\d+)?)([百千萬])$/))) return Math.round(m[1] * { 百: 100, 千: 1000, 萬: 10000 }[m[2]]);
    if ((m = s.match(/^(\d+)萬(\d+)$/))) return m[1] * 10000 + +m[2];
    let total = 0, sec = 0, n = 0, last = 1;
    for (const c of s) {
      if (c in CN) n = CN[c];
      else if ('十百千'.includes(c)) { const u = { 十: 10, 百: 100, 千: 1000 }[c]; sec += (n || (u === 10 ? 1 : 0)) * u; n = 0; last = u; }
      else if (c === '萬') { total += (sec + n) * 10000; sec = 0; n = 0; last = 10000; }
      else return NaN;
    }
    if (n && last >= 100 && !/零/.test(s)) n = n * last / 10; // 三百五 = 350
    return total + sec + n;
  }
  const NUM = '(?:\\d[\\d,]*(?:\\.\\d+)?\\s*[百千萬]?|[一二兩三四五六七八九十百千萬零]+)';
  const DAY = 864e5;
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const fmt = d => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;

  /* 公司已公開的紀錄。m 為 0 代表只知道年份 */
  const CAPACITY = 700000;
  const RECORDS = [
    { id: 'nb', type: 'audit', y: 2010, m: 0 },
    { id: 'asics', type: 'audit', y: 2013, m: 12 },
    { id: 'mnd-sport', type: 'delivery', y: 2020, m: 6, item: 'sport' },
    { id: 'mnd-jacket', type: 'delivery', y: 2022, m: 5, item: 'jacket' },
    { id: 'reebok', type: 'audit', y: 2026, m: 8 }
  ];
  /* 以 cutoff（今天往回推 N 年）判斷紀錄是否仍在年限內。
     紀錄只有年月，整個月都早於 cutoff 才算超過；月份跨在 cutoff 上則標示需確認 */
  function recordStatus(rec, cutoff) {
    if (!cutoff) return 'none';
    const start = new Date(rec.y, rec.m ? rec.m - 1 : 0, 1), end = new Date(rec.y, rec.m ? rec.m : 12, 0);
    return end < cutoff ? 'out' : start >= cutoff ? 'in' : 'edge';
  }

  const ITEMS = [
    ['jacket', /防寒|夾克|外套|風衣|jacket|outerwear|windbreaker/i],
    ['polo', /polo/i],
    ['sport', /運動|排汗|機能|球衣|路跑|訓練服|sport|athletic|running|training|performance|jersey|activewear/i],
    ['casual', /休閒|大學\s*T|帽\s*T|衛衣|連帽|sweatshirt|hoodie|casual/i],
    ['knit', /針織|T\s*恤|T-?shirt|\btee\b|圓領衫|knit/i]
  ];
  const METHODS = [
    ['screen', /網版|網印|絹印|screen[\s-]?print/i],
    ['dtg', /直噴|\bDTG\b|direct[\s-]to[\s-]garment/i],
    ['sub', /昇華|sublimat/i]
  ];
  const OTHER_DECO = [
    ['emb', /刺繡|電繡|繡花|embroider/i],
    ['ht', /熱轉印|燙印|heat[\s-]?transfer/i]
  ];
  const RX = {
    itemLabel: /^(?:品項|品名|採購標的|標的|款式|產品|item|style|product|garment)\s*[:：]/i,
    qtyLabel: /數量|quantity|\bqty\b/i,
    qtySkip: /抽樣|抽驗|送驗|樣品|樣衣|實績|每箱|每袋|每盒|per carton|per box|per bag|sample|報告/i,
    fabric: /聚酯|棉|尼龍|彈性纖維|萊卡|polyester|cotton|nylon|spandex|elastane|g\/m|gsm|克重|丹尼|布料|成分|fabric|composition/i,
    deco: /印花|印製|印刷|圖案|識別標誌|print|logo|graphic|artwork/i,
    noDeco: /不印花|無印花|不需印|no print|unprinted|blank/i,
    due: /交貨|交期|出貨|到貨|履約期限|deliver|ex-factory|in[\s-]hand|ship/i,
    dueSkip: /逾期|罰|late|penalt/i,
    sample: /樣品|樣衣|確認樣|封樣|打樣|sample|prototype/i,
    test: /檢驗|試驗|色牢度|test report|fastness|\bTAF\b|laborator/i,
    origin: /臺灣製|台灣製|\bMIT\b|made in taiwan|產地|country of origin|大陸地區/i,
    taiwan: /臺灣製|台灣製|\bMIT\b|taiwan/i,
    pack: /包裝|吊牌|摺疊|折疊|裝箱|入袋|polybag|packing|packaging|hang\s?tag|carton/i,
    record: /實績|履約經驗|承攬經驗|曾完成|track record|references?\b|past performance|experience/i,
    audit: /驗廠|稽核|audit|factory (?:evaluation|assessment)/i,
    other: /押標金|保證金|違約金|逾期|罰|驗收|抽驗|納稅|信用證明|付款|payment|penalt|bond|liquidated|acceptance/i,
    gov: /機關|投標|標案|決標|履約|契約|採購法|tender|bidder|procurement|國防/i,
    size: /(?<![A-Za-z])((?:\d?X{0,3}[SL]|XS|M)\s*(?:到|至|~|～|-|–|to)\s*(?:\d?X{0,3}L|M))(?![A-Za-z])/,
    sizeLine: /尺寸|尺碼|\bsizes?\b/i
  };
  const strip = l => l.replace(/^[^:：]{1,14}[:：]\s*/, '').trim();

  function parseSpec(text, now) {
    now = day0(now || new Date());
    const t = String(text || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
    const lines = t.split(/[\n。；;]+/).map(s => s.trim().replace(/^[（(]?[一二三四五六七八九十\d]+[)）、.．]\s*(?=\D)/, '')).filter(s => s.length > 1 && !/（範例）|\(sample\)\s*$/i.test(s)); // 範例的標題列不是規格內容
    const f = {}, r = { empty: !lines.length, f, today: fmt(now) };
    const first = re => lines.find(l => re.test(l));
    // 一行裡用逗號串了好幾件事時，以子句為單位判讀（數字裡的千分位逗號不切）
    const spans = l => { const out = []; let a = 0; for (const x of l.matchAll(/，|,(?!\d)/g)) { out.push([a, x.index]); a = x.index + 1; } out.push([a, l.length]); return out.filter(([i, j]) => l.slice(i, j).trim().length > 1); };
    const clauses = lines.flatMap(l => spans(l).map(([i, j]) => l.slice(i, j).trim()));
    // 顯示用文字：有「標籤：」的整行照用；沒有標籤就只取提到這件事的子句
    const pick = (l, re) => { if (/^[^:：，,]{1,14}[:：]/.test(l)) return strip(l); const hit = spans(l).filter(([i, j]) => re.test(l.slice(i, j))); return hit.length ? l.slice(hit[0][0], hit[hit.length - 1][1]).trim() : l; };
    let m, l;

    // 品項：先看有標籤的那一行，沒有再看全文
    const itemLine = first(RX.itemLabel), src = itemLine || t;
    const it = ITEMS.find(x => x[1].test(src));
    if (it) f.item = { key: it[0], text: itemLine ? strip(itemLine).replace(/[，,]?\s*(?:\d[\d,]*|[一二兩三四五六七八九十百千萬]+)\s*(?:件|套|組|條|pcs|pieces|units|sets).*$/i, '').trim() : '' };

    // 數量：排除抽驗、樣品、每箱件數
    const qtyRe = new RegExp('(' + NUM + ')\\s*(件|套|組|條|pcs|pieces|units|sets)(?![a-z])', 'i');
    const qtyLines = clauses.filter(x => !RX.qtySkip.test(x));
    for (const cand of [qtyLines.filter(x => RX.qtyLabel.test(x) || RX.itemLabel.test(x)), qtyLines]) {
      if (f.qty) break;
      for (const x of cand) {
        if ((m = x.match(qtyRe)) && cnNum(m[1]) >= 1) { f.qty = { n: cnNum(m[1]), unit: /套|sets/i.test(m[2]) ? 'set' : 'pc' }; break; }
        if (RX.qtyLabel.test(x) && (m = x.match(/(\d[\d,]*)/)) && cnNum(m[1]) >= 1) { f.qty = { n: cnNum(m[1]), unit: 'pc' }; break; }
      }
    }

    if ((l = first(RX.fabric))) f.fabric = { text: pick(l, RX.fabric) };

    // 印花：只認公司公開的三種印法，其他加工另外列出
    if (RX.noDeco.test(t)) f.print = { none: true, methods: [], other: [] };
    else {
      const methods = METHODS.filter(x => x[1].test(t)).map(x => x[0]), other = OTHER_DECO.filter(x => x[1].test(t)).map(x => x[0]);
      const decoRe = new RegExp([RX.deco, ...METHODS.map(y => y[1]), ...OTHER_DECO.map(y => y[1])].map(y => y.source).join('|'), 'i');
      const dl = lines.filter(x => decoRe.test(x));
      if (methods.length || other.length || dl.length) f.print = { methods, other, text: dl.map(x => pick(x, decoRe)).join('；') };
    }

    if ((m = t.match(RX.size))) f.sizes = { text: m[1].replace(/\s*(?:到|至|~|～|-|–|to)\s*/, '–') };
    else if ((l = first(RX.sizeLine))) f.sizes = { text: (strip(l).split(/[，,]/).find(c => RX.sizeLine.test(c)) || strip(l)).trim() };

    // 交期：絕對日期（西元或民國）或「某事之後 N 天」
    const dls = lines.filter(x => RX.due.test(x) && !RX.dueSkip.test(x));
    for (const x of dls) {
      let d = null;
      if ((m = x.match(/(20\d\d)\s*[\/\-.年]\s*(\d{1,2})\s*[\/\-.月]\s*(\d{1,2})/))) d = new Date(+m[1], m[2] - 1, +m[3]);
      else if ((m = x.match(/(?:民國)?\s*(1\d\d)\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/))) d = new Date(+m[1] + 1911, m[2] - 1, +m[3]);
      if (d) { const left = Math.round((d - now) / DAY); f.due = { date: fmt(d), daysLeft: left, past: left < 0, text: pick(x, RX.due) }; break; }
      if (RX.sample.test(x) && !/完成交貨|交貨期|履約期限|deliver(?:y|ed)? within/i.test(x)) continue; // 送樣期限不是交期
      if ((m = x.match(new RegExp('(' + NUM + ')\\s*個?(日曆天|工作天|天|日)(?!期)'))) || (m = x.match(/(\d+)\s*(calendar|working|business)?\s*days/i))) {
        const hit = m[0]; f.due = { days: cnNum(m[1]), work: /工作天|working|business/i.test(m[2] || ''), text: pick(x, { test: c => c.includes(hit) || RX.due.test(c) }) }; break;
      }
      if (!f.due) f.due = { text: pick(x, RX.due) };
    }

    if ((l = first(RX.sample))) f.sample = { text: pick(l, RX.sample) };
    const std = [...new Set((t.match(/(?:CNS|ISO|AATCC|ASTM|JIS)\s*[A-Z]?\s*\d+(?:[-–]\w+)?/gi) || []).map(s => s.replace(/\s+/g, ' ').toUpperCase()))];
    if ((l = first(RX.test)) || std.length) f.test = { std, text: l ? pick(l, RX.test) : std.join(', ') };
    if ((l = first(RX.origin))) f.origin = { taiwan: RX.taiwan.test(l), text: pick(l, RX.origin) };
    if ((l = first(RX.pack))) f.pack = { text: pick(l, RX.pack) };
    if ((l = clauses.find(x => RX.audit.test(x) && !RX.record.test(x)))) f.audit = { text: strip(l) };

    // 實績要求與年限
    if ((l = clauses.find(x => RX.record.test(x)))) {
      let years = null;
      if ((m = l.match(new RegExp('(?:近|最近|過去)\\s*(' + NUM + ')\\s*年'))) || (m = l.match(new RegExp('(' + NUM + ')\\s*年(?:內|以內|之內)'))) || (m = l.match(/(?:past|last|previous|within)\s+(?:the\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+years?/i))) years = cnNum(m[1]);
      f.record = { years: years > 0 ? years : null, text: strip(l), audits: RX.audit.test(l) };
    }
    let cutoff = null;
    if (f.record && f.record.years) { cutoff = new Date(now); cutoff.setFullYear(cutoff.getFullYear() - f.record.years); }
    r.years = f.record ? f.record.years : null;
    r.cutoff = cutoff ? fmt(cutoff) : null;
    r.records = RECORDS.map(x => ({
      id: x.id, type: x.type, y: x.y, m: x.m,
      status: x.type === 'delivery' || (f.record && f.record.audits) ? recordStatus(x, cutoff) : 'none',
      similar: !!(f.item && x.item === f.item.key)
    }));

    r.kind = RX.gov.test(t) ? 'gov' : 'brand';
    r.others = lines.filter(x => RX.other.test(x)).length;

    // 對照：只列有公開依據的項目
    const match = [];
    if (f.item) match.push({ k: 'item', s: ['sport', 'casual', 'polo', 'knit'].includes(f.item.key) ? 'ok' : 'ref', key: f.item.key });
    if (f.qty) match.push({ k: 'cap', s: f.qty.n <= CAPACITY ? 'ok' : 'ask', share: f.qty.n / CAPACITY });
    if (f.print && !f.print.none && (f.print.methods.length || !f.print.other.length)) match.push({ k: 'print', s: 'ok', methods: f.print.methods });
    if (f.origin && f.origin.taiwan) match.push({ k: 'origin', s: 'ok' });
    if (f.pack) match.push({ k: 'pack', s: 'ok' });
    if (f.audit) match.push({ k: 'audit', s: 'ok' });
    r.match = match;
    // 需要業務確認後回覆：規格有要求，但公司沒有公開對應資料
    const ask = [];
    if (f.print && f.print.other.length) ask.push('deco:' + f.print.other.join(','));
    if (f.fabric) ask.push('fabric');
    if (f.test) ask.push('test');
    if (f.sample) ask.push('sample');
    if (f.due) ask.push('due');
    if (f.qty && f.qty.n > CAPACITY) ask.push('cap');
    r.ask = ask;
    r.steps = r.empty ? null : { cut: true, print: !!(f.print && !f.print.none), sew: true, pack: true };

    const need = ['item', 'qty', 'fabric', 'print', 'sizes', 'due', 'pack'];
    r.missing = need.filter(k => !f[k]);
    r.total = need.length; r.done = r.total - r.missing.length;
    return r;
  }

  const api = { cnNum, parseSpec, recordStatus, fmt, RECORDS, CAPACITY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YP = api;
})(this);
