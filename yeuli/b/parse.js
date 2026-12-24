/* 純函式：把客戶貼上的採購規格拆成欄位，對照公司已公開的工序、能力與實績。
   瀏覽器與 Node 都能跑，測試見 parse.test.js（node parse.test.js）。
   原則：以「子句」為單位判讀；讀不準的欄位寧可留空並列入「還需要補」，不給可能錯的值。 */
(function (root) {
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const EN_N = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  function cnNum(s) {
    s = String(s).replace(/[,，\s]/g, '');
    let m;
    if (/^\d+(\.\d+)?$/.test(s)) return +s;
    if (s.toLowerCase() in EN_N) return EN_N[s.toLowerCase()];
    if ((m = s.match(/^(\d+(?:\.\d+)?)k$/i))) return Math.round(m[1] * 1000);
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
  const NUM = '(?:\\d[\\d,]*(?:\\.\\d+)?\\s*(?:[百千萬]|[kK]\\b)?|[一二兩三四五六七八九十百千萬零]+)';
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
  /* 以 cutoff（基準日往回推 N 年）判斷紀錄是否仍在年限內。
     紀錄只有年月，整個月都早於 cutoff 才算超過；月份跨在 cutoff 上則標示需確認 */
  function recordStatus(rec, cutoff) {
    if (!cutoff) return 'none';
    const start = new Date(rec.y, rec.m ? rec.m - 1 : 0, 1), end = new Date(rec.y, rec.m ? rec.m : 12, 0);
    return end < cutoff ? 'out' : start >= cutoff ? 'in' : 'edge';
  }

  /* ---------- 切句 ---------- */
  const ABBR = /\b(?:no|approx|e\.g|i\.e|vs|incl|excl|ca|est|min|max|qty)$/i; // 這些縮寫後面的句點不是句尾
  const isTitle = s => /（範例）|\(sample\)\s*$/i.test(s);                      // 範例的標題列不是規格內容
  function sentences(t) {
    const out = [];
    for (let line of String(t).split(/\n+/)) {
      line = line.trim().replace(/^[-–—•*·●■□▪◆]+\s*/, '').replace(/^[（(]?[一二三四五六七八九十\d]{1,2}[)）、.．]\s*(?=\D)/, '');
      const re = /[。；;！？!?]+|\.(?=\s|$)/g; let a = 0, m;
      while ((m = re.exec(line))) {
        if (m[0] === '.' && (ABBR.test(line.slice(0, m.index)) || (/\b(?:St|Rd|Ave|Co|Ltd|Inc)$/.test(line.slice(0, m.index)) && /^\s+[a-z\d]/.test(line.slice(m.index + 1))))) continue;
        out.push(line.slice(a, m.index)); a = m.index + m[0].length;
      }
      out.push(line.slice(a));
    }
    return out.map(s => s.trim()).filter(s => s.length > 1 && !isTitle(s));
  }
  /* 一句裡用逗號串了好幾件事時，以子句為單位判讀。千分位逗號與 "March 31, 2027" 的逗號不切 */
  function spans(l) {
    const out = []; let a = 0;
    for (const x of l.matchAll(/，|,(?!\d)/g)) {
      if (x[0] === ',' && /[A-Za-z]{3,9}\.?\s+\d{1,2}(?:st|nd|rd|th)?$/.test(l.slice(0, x.index)) && /^\s*20\d\d\b/.test(l.slice(x.index + 1))) continue;
      out.push([a, x.index]); a = x.index + 1;
    }
    out.push([a, l.length]);
    return out.filter(([i, j]) => l.slice(i, j).trim().length > 1);
  }
  const LABEL = /^([^:：，,\d]{1,24})[:：]\s*/;

  /* ---------- 日期 ---------- */
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const MRE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
  const PART = '(月底|底|末|初|上旬|中旬|下旬|中)';
  const EPART = '(end|late|mid|middle|early|beginning|start)';
  const partKey = p => !p ? '' : /底|末|end/i.test(p) ? 'end' : /初|上旬|early|beginning|start/i.test(p) ? 'early' : /下旬|late/i.test(p) ? 'late' : 'mid';
  /* 找出字串裡所有日期。回傳 { i, end, raw, date, prec: day|month|quarter, part, assumed（原文沒寫年份）, amb（日月順序有兩種讀法）} */
  function findDates(s, now) {
    now = day0(now || new Date());
    const out = [], Y = now.getFullYear();
    const free = (i, j) => !out.some(o => i < o.end && j > o.i);
    const put = (m, o) => { if (o && free(m.index, m.index + m[0].length)) out.push({ i: m.index, end: m.index + m[0].length, raw: m[0], ...o }); };
    const run = (re, fn) => { for (const m of s.matchAll(re)) put(m, fn(m)); };
    const day = (y, mo, d, x) => (mo >= 1 && mo <= 12 && d >= 1 && d <= new Date(y, mo, 0).getDate()) ? { date: new Date(y, mo - 1, d), prec: 'day', ...x } : null;
    const mon = (y, mo, part, x) => { if (!(mo >= 1 && mo <= 12)) return null; const k = partKey(part), end = new Date(y, mo, 0); return k === 'end' ? { date: end, prec: 'day', eom: true, ...x } : { date: end, prec: 'month', y, mo, part: k, ...x }; };
    const nextDay = (mo, d) => { const a = day(Y, mo, d); return a && (a.date < now ? day(Y + 1, mo, d, { assumed: true }) : { ...a, assumed: true }); };
    const nextMon = (mo, part) => { const a = mon(Y, mo, part); return a && (a.date < now ? mon(Y + 1, mo, part, { assumed: true }) : { ...a, assumed: true }); };
    const en = k => MON[k.slice(0, 3).toLowerCase()];
    const notMay = m => !/\bmay\b/.test(m[0]); // 小寫的 may 是助動詞，不是五月

    // 完整日期：西元、民國
    run(/(?<![\d\/.\-])(20\d\d)\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?!\d)/g, m => day(+m[1], +m[2], +m[3]));
    run(/(?<!\d)(20\d\d)\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*[日號]?/g, m => day(+m[1], +m[2], +m[3]));
    run(/(?<!\d)(1\d\d)\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*[日號]?/g, m => day(+m[1] + 1911, +m[2], +m[3], { roc: true }));
    run(/(?<![\d\/.\-])(1[01]\d)\s*[\/.]\s*(\d{1,2})\s*[\/.]\s*(\d{1,2})(?![\d\/])/g, m => day(+m[1] + 1911, +m[2], +m[3], { roc: true }));
    run(new RegExp('\\b' + MRE + '\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d\\d)\\b', 'gi'), m => day(+m[3], en(m[1]), +m[2]));
    run(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MRE + ',?\\s+(20\\d\\d)\\b', 'gi'), m => day(+m[3], en(m[2]), +m[1]));
    // 日／月／年 或 月／日／年：分得出來才算，分不出來標示 amb
    run(/(?<![\d\/.\-])(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(20\d\d)(?!\d)/g, m => {
      const a = +m[1], b = +m[2], y = +m[3];
      if (a > 12) return day(y, b, a); if (b > 12 || a === b) return day(y, a, b);
      const x = day(y, a, b), z = day(y, b, a); return x && z ? { date: x.date, prec: 'day', amb: [fmt(x.date), fmt(z.date)] } : null;
    });
    // 年＋月（可帶「底、初、中旬」）、年底、季
    run(new RegExp('(?<!\\d)(20\\d\\d)\\s*年\\s*(\\d{1,2})\\s*月\\s*' + PART + '?', 'g'), m => mon(+m[1], +m[2], m[3]));
    run(new RegExp('(?<!\\d)(1\\d\\d)\\s*年\\s*(\\d{1,2})\\s*月\\s*' + PART + '?', 'g'), m => mon(+m[1] + 1911, +m[2], m[3], { roc: true }));
    run(/(?<!\d)(20\d\d)\s*年\s*年?底/g, m => day(+m[1], 12, 31));
    run(/(?<!\d)(1\d\d)\s*年\s*年?底/g, m => day(+m[1] + 1911, 12, 31, { roc: true }));
    run(/(?<!\d)(20\d\d)\s*年?\s*(?:Q([1-4])|第\s*([一二三四1-4])\s*季)/gi, m => { const q = +(m[2] || CN[m[3]] || m[3]); return { date: new Date(+m[1], q * 3, 0), prec: 'quarter', y: +m[1], q }; });
    run(/\bQ([1-4])\s*(?:of\s+|\/|-)?\s*(20\d\d)\b/gi, m => ({ date: new Date(+m[2], m[1] * 3, 0), prec: 'quarter', y: +m[2], q: +m[1] }));
    run(new RegExp('\\b(?:' + EPART + '(?:\\s+of\\s+|\\s*-\\s*|\\s+))?' + MRE + ',?\\s+(?:of\\s+)?(20\\d\\d)\\b', 'gi'), m => mon(+m[3], en(m[2]), m[1]));
    run(/\b(?:the\s+)?end\s+of\s+(20\d\d)\b/gi, m => day(+m[1], 12, 31));
    run(/(?<![\d\/.\-])(20\d\d)\s*[\/\-]\s*(\d{1,2})(?![\d\/\-])/g, m => mon(+m[1], +m[2]));
    // 相對於今天：今年、明年、下個月、年底
    run(new RegExp('(今年|明年|後年)\\s*(?:(\\d{1,2})\\s*月\\s*(?:(\\d{1,2})\\s*[日號]|' + PART + ')?|年?底)', 'g'), m => { const y = Y + { 今年: 0, 明年: 1, 後年: 2 }[m[1]]; return !m[2] ? day(y, 12, 31) : m[3] ? day(y, +m[2], +m[3]) : mon(y, +m[2], m[4]); });
    run(/年底/g, () => day(Y, 12, 31));
    run(new RegExp('(本月|這個月|下下個月|下個月|下月)\\s*(?:(\\d{1,2})\\s*[日號]|' + PART + ')?', 'g'), m => { const d = new Date(Y, now.getMonth() + { 本月: 0, 這個月: 0, 下個月: 1, 下月: 1, 下下個月: 2 }[m[1]], 1); return m[2] ? day(d.getFullYear(), d.getMonth() + 1, +m[2]) : mon(d.getFullYear(), d.getMonth() + 1, m[3]); });
    run(/\b(?:year[\s-]end|end\s+of\s+(?:the|this)\s+year)\b/gi, () => day(Y, 12, 31));
    run(/\b(?:(end)\s+of\s+)?next\s+month\b/gi, m => { const d = new Date(Y, now.getMonth() + 1, 1); return mon(d.getFullYear(), d.getMonth() + 1, m[1]); });
    // 沒寫年份：取今天之後最近的那一次，並標示 assumed
    run(new RegExp('(?<![\\d年個])(\\d{1,2})\\s*月\\s*(?:(\\d{1,2})\\s*(?:[日號]|(?!\\s*[\\d件批色次週周天個款]))|' + PART + ')?', 'g'), m => m[2] ? nextDay(+m[1], +m[2]) : nextMon(+m[1], m[3]));
    run(new RegExp('\\b' + MRE + '\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?:pcs|pieces|units|%|,?\\d))', 'gi'), m => notMay(m) && nextDay(en(m[1]), +m[2]));
    run(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MRE + '(?![a-z])', 'gi'), m => notMay(m) && nextDay(en(m[2]), +m[1]));
    run(new RegExp('\\b(?:' + EPART + '(?:\\s+of\\s+|\\s*-\\s*|\\s+)|(?:in|by|before|during|until)\\s+)' + MRE + '(?![a-z])', 'gi'), m => notMay(m) && nextMon(en(m[2]), m[1]));
    run(/(?<![\d\/.\-])(\d{1,2})\/(\d{1,2})(?![\d\/])(?!\s*(?:袖|分|吋|sleeve|zip|拉鍊|inch))/g, m => nextDay(+m[1], +m[2]));
    return out.sort((a, b) => a.i - b.i);
  }
  /* 「N 天／週／個月」這種相對期限 */
  function findDur(s) {
    let m;
    if ((m = s.match(new RegExp('(' + NUM + ')\\s*個?\\s*(日曆天|工作天|工作日|天|週|周|星期|禮拜|個月)'))) && cnNum(m[1]) > 0)
      return { n: cnNum(m[1]), unit: /月/.test(m[2]) ? 'month' : /週|周|星期|禮拜/.test(m[2]) ? 'week' : 'day', work: /工作/.test(m[2]), raw: m[0] };
    if (((m = s.match(new RegExp('(' + NUM + ')\\s*日(?:內|以內|之內|曆)'))) || (m = s.match(new RegExp('(?:後|起)\\s*(' + NUM + ')\\s*日')))) && cnNum(m[1]) > 0)
      return { n: cnNum(m[1]), unit: 'day', work: false, raw: m[0] };
    if ((m = s.match(/(?<![\d,.])\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)[\s-]*(calendar|working|business)?[\s-]*(day|week|month)s?\b/i)))
      return { n: cnNum(m[1]), unit: m[3].toLowerCase(), work: /working|business/i.test(m[2] || ''), raw: m[0] };
    return null;
  }

  /* ---------- 字典 ---------- */
  /* 寬鬆：整段文字提到就算（依序取第一個）。嚴格（NOUN）：一定是品項名稱，用來配對「數量＋品項」 */
  const ITEMS = [
    ['jacket', /防寒|夾克|(?<!連帽)外套|風衣|jacket|outerwear|windbreaker/i],
    ['polo', /polo/i],
    ['sport', /運動|排汗|機能|球衣|路跑|訓練服|sport|athletic|running|training|performance|(?<!cotton |single |interlock )jerseys?(?! fabric| knit| tee| t-?shirt| polo)|activewear|tracksuit/i],
    ['casual', /休閒|大學\s*T|帽\s*T|衛衣|連帽|sweatshirt|hoodie|casual|crewneck/i],
    ['knit', /針織|T\s*恤|T-?shirt|\btees?\b|圓領衫|knit/i]
  ];
  const NOUN = {
    jacket: '防寒夾克|夾克|(?<!連帽)外套|風衣|jackets?|windbreakers?|outerwear',
    polo: 'polo\\s*衫|polo(?:\\s+shirts?)?|polos',
    sport: '運動(?:上衣|服裝?|衫|褲|套裝|短褲|長褲|背心)|排汗\\s*(?:衫|衣|上衣|T\\s*恤)|機能(?:上衣|衣|服)|球衣|路跑[衫衣]|訓練[服衣]|(?<!cotton |single |interlock )jerseys?(?! fabric| knit| tee| t-?shirt| polo)|(?:sports?|running|training|performance|athletic)\\s+(?:tops?|shirts?|tees?|t-?shirts?|singlets?|shorts|wear)|activewear|sportswear|tracksuits?',
    casual: '大學\\s*T|帽\\s*T|衛衣|連帽(?:衫|上衣|外套)|休閒(?:服|上衣|衫)|sweatshirts?|hoodies?|crewnecks?',
    knit: '針織\\s*T\\s*恤|針織[衫衣]|T\\s*恤|T-?shirts?|tees?(?![a-z])|圓領衫'
  };
  const NOUN_RE = () => new RegExp('(?<![A-Za-z])(?:' + Object.entries(NOUN).map(([k, v]) => `(?<${k}>${v})`).join('|') + ')', 'gi');
  const METHODS = [
    ['screen', /網版|網印|絹印|screen[\s-]?print/i],
    ['dtg', /直噴|\bDTG\b|direct[\s-]to[\s-]garment/i],
    ['sub', /昇華|升華|sublimat/i]
  ];
  const OTHER_DECO = [
    ['emb', /繡|embroider/i],
    ['ht', /熱轉印|轉印貼|燙印|燙畫|heat[\s-]?transfer(?:\s+print(?:ing|ed|s)?)?/i],
    ['special', /反光|植絨|燙金|矽膠|發泡|夜光|reflective|flock|foil|silicone|puff\s+print|glow/i]
  ];
  const UNIT = '(件|套|組|條|打|pcs?|pieces?|units?|sets?|doz(?:en)?)';
  const RX = {
    itemLabel: /^(?:品項|品名|採購標的|標的|款式|產品|item|style|product|garment)\s*[:：]/i,
    qtyLabel: /數量|quantity|\bqty\b/i,
    brandWord: /運動品牌|休閒品牌|運動用品|運動會|運動員|運動中心|sports?\s+(?:brand|club|team|company|event)|athletic\s+(?:brand|club)|sportswear\s+(?:brand|company)/gi,
    fabric: /聚酯|棉|尼龍|彈性纖維|萊卡|polyester|cotton|nylon|spandex|elastane|fleece|jersey fabric|piqu[eé]|g\/m|gsm|克重|丹尼|布料|面料|成分|fabric|composition/i,
    deco: /印花|印製|印刷|圖案|識別標誌|print|logo|graphic|artwork/i,
    printWord: /印花|印製|印刷|印圖|印字|印\s*logo|印上|\bprint/i,
    noDeco: /不印花|無印花|不需要?印|不用印|不要印|免印|素面|no print(?:ing)?\b|without print|unprinted|\bblank\b|(?:print(?:ing)?|decoration|印花|印刷)\s*[:：]\s*(?:none|no\b|n\/a|無|不需要?|不用|不要)/i,
    due: /交貨|交期|出貨|到貨|交付|送達|送到|收到|拿到|履約期限|需求日|deliver|ex-?factory|ex[\s-]works|in[\s-]hand|\bship|need(?:ed)?\s+(?:it\s+|them\s+|the\s+\w+\s+)?by|required\s+by|\bdue\b|arrive|lead[\s-]?time|turnaround|工期|\bET[AD]\b|deadline/i,
    dueSkip: /逾期|罰|遲延|延遲|付款|請款|保固|保證期|驗收|有效期|\bvalid|\blate\b|penalt|delay|liquidated|payment|\bpay\b|invoice|warranty|inspection|acceptance/i,
    past: /曾|已於|已完成|實績|經驗|previously|completed\b|track record/i,
    bid: /投標截止|截止投標|截標|開標|等標|決標日|收件截止|報價截止|截止收件|截止報價|(?:bid(?:ding)?|tender|rfq|rfp|quotation|quote|proposal|submission)s?\s+(?:deadline|closing|closes?|due|opening|submission)|(?:bids?|tenders?|quotes?|quotations?|proposals?)\s+(?:are\s+|is\s+)?(?:due|close)|closing\s+date|deadline\s+for\s+(?:bids?|tenders?|quotes?|quotations?|submission)/i,
    reply: /報價|回覆|回復|回信|quot(?:e|ation)|\breply|respond|response|\boffer/i,
    dueNot: /交貨地點?|交貨地址|交貨方式|交貨條件|出貨方式|送貨地[點址]?|收貨地[點址]?|delivery\s+(?:address|location|place|point|terms?|method|to\b)|deliver(?:ed)?\s+to\b|ship(?:ping|ped)?\s+(?:address|to\b|method|terms?|marks?)|shipment\s+terms?/gi,
    asap: /盡快|儘快|盡速|越快越好|急件|急單|\basap\b|as soon as possible|\burgent|\brush\b/i,
    by: /(?:\bby|\bbefore|\buntil|no\s+later\s+than|not\s+later\s+than|on\s+or\s+before)\s*$/i,
    byAfter: /^\s*(?:之前|以前|底前|前|為止)/,
    sample: /樣品|樣衣|確認樣|封樣|打樣|sample|prototype/i,
    sampleAnchor: /(?:樣品|樣衣|打樣|確認樣|封樣)\s*(?:確認|核可|認可|核准|通過|簽認|簽核)|(?:after|of|from|following|upon)\s+(?:the\s+)?(?:pre-?production\s+|pp\s+|final\s+)?(?:sample|prototype)s?\s*(?:approval|confirmation|sign-?off)|(?:sample|prototype)s?\s+(?:is|are|has been|have been)?\s*(?:approved|confirmed)/i,
    test: /檢驗|試驗|色牢度|test report|fastness|\bTAF\b|laborator/i,
    origin: /臺灣製|台灣製|\bMIT\b|made in taiwan|產地|country of origin|大陸地區/i,
    taiwan: /臺灣製|台灣製|\bMIT\b|taiwan/i,
    pack: /包裝|吊牌|摺疊|折疊|裝箱|入袋|polybag|packing|packaging|packed|hang\s?tag|carton/i,
    record: /實績|履約經驗|承攬經驗|曾完成|track record|similar (?:deliver(?:y|ies)|contracts?|orders|supply|supplies|projects|work)|(?:deliver(?:ed|ies)|contracts?|supplied)[^.]{0,40}(?:past|last|previous)\s+(?:the\s+)?\w+\s+years|同類[^，。]{0,6}(?:案|交貨|履約|供貨|採購)|類似(?:案件|採購|標案|品項)|相同或類似|(?:得標|供貨|交貨|履約)(?:紀錄|記錄|證明)|references?\b(?!\s*(?:sample|no\b|number|code|colou?r|image|photo|artwork))|past performance|experience/i,
    audit: /驗廠|稽核|audit|factory (?:evaluation|assessment)/i,
    split: /first (?:lot|batch|shipment|delivery|drop)|second (?:lot|batch|shipment)|\bbalance\b|remaining|remainder|in (?:two|three|\d+) (?:lots|batches|shipments)|分批|分[兩二三四五\d]\s*批|第[一二三四12345]\s*批|首批|其餘|餘數|尾批/i,
    other: /押標金|保證金|違約金|逾期|罰|驗收|抽驗|納稅|信用證明|付款|payment|penalt|bond|liquidated|acceptance/i,
    gov: /機關|投標|標案|決標|履約|契約|採購法|tender|bidder|procurement|國防/i,
    size: /(?<![A-Za-z])((?:\d?X{0,3}[SL]|XS|M)\s*(?:到|至|~|～|-|–|to)\s*(?:\d?X{0,3}L|M))(?![A-Za-z])/,
    sizeList: /(?<![A-Za-z])((?:\d?X{0,3}[SL]|M)(?:\s*[\/、,，]\s*(?:\d?X{0,3}[SL]|M)){2,})(?![A-Za-z])/,
    sizeLine: /尺寸|尺碼|\bsizes?\b|均碼|one size|free size/i,
    years: [new RegExp('(?:近|最近|過去)\\s*(' + NUM + ')\\s*年'), new RegExp('(' + NUM + ')\\s*年(?:內|以內|之內)'), /(?:past|last|previous|within)\s+(?:the\s+)?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+years?/i]
  };
  /* 數量前後出現這些字，代表那不是訂購數量（抽驗、樣品、每箱、各尺寸、起訂量） */
  const QTY_PRE = /(?:抽樣|抽驗|送驗|樣品|樣衣|打樣|確認樣|每[箱袋盒包色款批]|[一每]箱|各[色款]?|每個?尺寸|每|其中|起訂量?|最低訂?購?量?|MOQ|minimum(?:\s+order)?(?:\s+quantity)?(?:\s+of)?|per\s+\w+|each\s+\w+|samples?(?:\s+of)?|庫存)\s*(?:約|共|為|是|[:：])?\s*$/i;
  const SIZE_PRE = /(?:(?<![A-Za-z])\d?X{0,3}[SML]\s*號?|[號碼])\s*(?:約|共|為|是|[:：])?\s*$/;
  const QTY_POST = /^\s*(?:per\b|each\b|\/\s*(?:carton|box|bag|箱|袋)|一箱|一袋|樣品|樣衣|(?:pre-?production\s+)?samples?\b|prototypes?\b)/i;
  const STOP = /\b(?:days?|weeks?|months?|years?|gsm|oz|colou?rs?|colou?rways?|sizes?|per|each|samples?|cartons?|after|before|within|by|to|and|or|for|in|on|at|from|with|is|are|than|x)\b|%/i;

  function parseSpec(text, now) {
    now = day0(now || new Date());
    const t = String(text || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
    const lines = sentences(t);
    const f = {}, r = { empty: !lines.length, f, today: fmt(now) };
    /* 子句：s 為所屬句子編號；t 為顯示文字（去掉「標籤：」）；full 連標籤一起，用來判讀 */
    const C = [];
    lines.forEach((l, s) => {
      const lab = (l.match(LABEL) || [])[0] || '', body = l.slice(lab.length);
      spans(body).forEach(([i, j], k) => {
        const raw = body.slice(i, j).trim(), own = k ? (raw.match(LABEL) || [])[0] || '' : lab; // 句中的「交期：」也算標籤
        C.push({ s, k, t: k ? raw.slice(own.length).trim() : raw, full: k ? raw : lab + raw, lab: own, i, j, body });
      });
    });
    const first = (re, ok) => C.find(c => re.test(c.full) && (!ok || ok(c)));
    /* 顯示用文字：同一句裡提到這件事的子句（相鄰的併在一起）。句首標籤就是這個欄位時，整句都算 */
    const show = (c, re) => {
      const same = C.filter(x => x.s === c.s);
      if (same[0].lab && re.test(same[0].lab)) return same[0].body.trim();
      const runs = []; let cur = null;
      same.forEach(x => { if (re.test(x.full)) { if (cur) cur[1] = x.j; else runs.push(cur = [x.i, x.j]); } else cur = null; });
      let out = runs.map(([i, j]) => c.body.slice(i, j).trim()).join(/[\u4e00-\u9fff]/.test(c.body) ? '；' : '; ') || c.t;
      out = out.replace(/^(?:hi|hello|dear \w+)[,!]?\s+/i, '').replace(/^(?:we(?:'d| would| are)?|i(?:'d| would| am)?)?\s*(?:need|like|want|looking for|require)(?:\s+to\s+(?:order|make|buy|source))?\s+/i, '').replace(/^(?:(?:我們|我|本公司|敝公司)(?:想要|想做|想訂|需要|要做|要訂|預計做|要)|想做|想訂|要做|要訂)\s*/, '');
      // 沒有逗號、用空白隔開的中文（"T恤500件 網版印花單色 4/30前交貨"）：只留提到這件事的那一段
      const parts = out.split(/(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff]|\d{1,2}\/\d|\d{2,4}\s*年|\d{1,2}\s*月)/);
      if (parts.length > 1 && (findDates(out, now).length || new RegExp(NUM + '\\s*' + UNIT, 'i').test(out))) { const hit = parts.filter(x => re.test(x)); if (hit.length && hit.length < parts.length) out = hit.join(' '); }
      return out;
    };
    /* 英文 "300 hoodies with an embroidered chest logo"：只留 with 之後的部分 */
    const afterWith = (s, re) => { const m = s.match(/\bwith\s+(?:an?\s+|the\s+)?(.+)$/i); return m && re.test(m[1]) && !re.test(s.slice(0, m.index)) ? m[1] : s; };
    let m, c;

    /* ---- 數量與品項 ---- */
    const quants = []; // { n, max, unit, approx, min, ci, i, end, key }
    const qRe = new RegExp('(約|大約|大概|around\\s+|about\\s+|approx(?:\\.|imately)?\\s+|~\\s*)?(?<![\\d.,\\/\\-])(' + NUM + ')(?:\\s*(?:-|–|~|～|到|至|to)\\s*(' + NUM + '))?(\\+)?\\s*' + UNIT + '(?![a-z式套組樣])\\s*(以上|起|or more|\\+)?', 'gi');
    C.forEach((cl, ci) => {
      if (RX.record.test(cl.full) || RX.past.test(cl.full)) return;
      const s = cl.full, nouns = [...s.matchAll(NOUN_RE())].map(x => ({ i: x.index, end: x.index + x[0].length, key: Object.keys(x.groups).find(k => x.groups[k]) }));
      const got = [];
      for (const x of s.matchAll(qRe)) {
        const at = x.index + (x[1] || '').length, pre = s.slice(Math.max(0, x.index - 14), x.index), post = s.slice(x.index + x[0].length, x.index + x[0].length + 22);
        if (/[每第單同這那]$/.test(pre) || QTY_PRE.test(pre) || SIZE_PRE.test(pre) || QTY_POST.test(post)) continue;
        let n = cnNum(x[2]), max = x[3] ? cnNum(x[3]) : null; if (!(n >= 1)) continue;
        const dz = /打|doz/i.test(x[5]); if (dz) { n *= 12; if (max) max *= 12; }
        got.push({ n, max: max > n ? max : null, unit: /套|sets?/i.test(x[5]) ? 'set' : 'pc', dozen: dz, approx: !!x[1], min: !!(x[4] || x[6]) || /(?:至少|最少|at least|minimum of)\s*$/i.test(pre), ci, i: at, end: x.index + x[0].length, labelled: RX.qtyLabel.test(cl.lab) });
      }
      // 英文沒寫單位："300 hoodies"、"5,000 polo shirts"、"300 heavyweight cotton hoodies"
      for (const x of s.matchAll(/(?<![\d.,\/\-A-Za-z])((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*[kK]?)(?:\s*(?:-|–|to)\s*(\d{1,3}(?:,\d{3})+|\d+))?\s+(?=[A-Za-z])/g)) {
        const end = x.index + x[0].length, nx = nouns.find(o => o.i >= end && o.i - end <= 40);
        if (!nx || got.some(g => x.index < g.end && end > g.i)) continue;
        const mid = s.slice(end, nx.i), pre = s.slice(Math.max(0, x.index - 14), x.index);
        if (mid.trim().split(/\s+/).filter(Boolean).length > 4 || STOP.test(mid) || /[,;:()]/.test(mid) || QTY_PRE.test(pre) || /\b(?:size|style|no\.?|cns|iso|aatcc|astm|jis)\s*$/i.test(pre)) continue;
        const n = cnNum(x[1]), max = x[2] ? cnNum(x[2]) : null; if (!(n >= 1) || (n >= 1990 && n <= 2100 && !/,/.test(x[1]))) continue;
        got.push({ n, max: max > n ? max : null, unit: 'pc', approx: /(?:around|about|approx\.?|approximately|~)\s*$/i.test(pre), min: /(?:at least|minimum of)\s*$/i.test(pre), ci, i: x.index, end: nx.end, key: nx.key, bare: true });
      }
      // 有「數量」標籤但沒寫單位："數量：5000"、"Qty: 5,000"
      if (!got.length && RX.qtyLabel.test(cl.full) && (m = s.match(/(?:數量|quantity|\bqty\b)\.?\s*(?:[:：]|約|共|為|of|is)?\s*(\d[\d,]*(?:\.\d+)?\s*[kK萬千]?)(?!\s*[\d%年月日天色碼])/i)) && cnNum(m[1]) >= 1)
        got.push({ n: cnNum(m[1]), unit: 'pc', ci, i: m.index, end: m.index + m[0].length, labelled: true });
      // 把數量配給同一子句裡的品項名稱。先看這一句是「品項＋數量」還是「數量＋品項」，照同一個方向配
      const post = nouns.length && got.length && got[0].i < nouns[0].i;
      got.forEach(g => {
        if (!g.key) {
          const clear = o => !got.some(h => h !== g && Math.min(g.i, o.i) < h.i && h.i < Math.max(g.i, o.i)); // 中間沒有夾著別的數量
          const gap = o => o.end <= g.i ? g.i - o.end : o.i >= g.end ? o.i - g.end : 0;
          const side = o => (o.i >= g.end) === post;
          const near = nouns.filter(o => gap(o) <= 12 && clear(o)).sort((x, y) => (side(y) - side(x)) || gap(x) - gap(y))[0];
          if (near) g.key = near.key;
        }
        quants.push(g);
      });
    });
    const paired = quants.filter(q => q.key), keys = [...new Set(paired.map(q => q.key))];
    // 品項：先看有標籤的那一行，再看「數量＋品項」，最後才看全文
    const itemLine = lines.find(l => RX.itemLabel.test(l));
    const loose = s => ITEMS.find(x => x[1].test(s.replace(RX.brandWord, '')));
    const joined = C.filter(x => !RX.record.test(x.full)).map(x => [...x.full.matchAll(new RegExp('(?<![A-Za-z])(?:' + Object.values(NOUN).join('|') + ')\\s*(?:和|與|及|跟|、|and|&|\\/)\\s*(?=(?:' + Object.values(NOUN).join('|') + '))', 'gi'))].length).some(Boolean);
    if (itemLine && (c = loose(itemLine))) f.item = { key: c[0], text: itemLine.replace(LABEL, '').replace(new RegExp('[，,]?\\s*' + NUM + '\\s*' + UNIT + '.*$', 'i'), '').trim() };
    else if (keys.length > 1) f.item = { multi: keys, text: '' };
    else if (keys.length === 1) f.item = { key: keys[0], text: '' };
    else if ((c = loose(C.filter(x => !RX.record.test(x.full) && !RX.audit.test(x.full)).map(x => x.full).join('\n')))) f.item = { key: c[0], text: '' };
    if (f.item && f.item.key && joined && !itemLine) { // 「POLO 衫和 T 恤」：不只一個品項
      const all = [...new Set(C.filter(x => !RX.record.test(x.full)).flatMap(x => [...x.full.matchAll(NOUN_RE())].map(y => Object.keys(y.groups).find(k => y.groups[k]))))];
      if (all.length > 1) f.item = { multi: all, text: '' };
    }
    // 數量：有標籤的優先；多個品項各有數量時相加；其餘取第一個
    let cand = quants.some(q => q.labelled) ? quants.filter(q => q.labelled) : quants;
    const whole = cand.filter(q => !RX.split.test(C[q.ci].full)); // 「首批 2,000 件」是其中一批，不是總數
    if (whole.length && whole.length < cand.length) cand = whole;
    const sameN = cand.every(q => q.n === cand[0].n && q.unit === cand[0].unit && !q.max) && new Set(cand.map(q => C[q.ci].s)).size === cand.length; // 不同句子重複講同一個數字
    if (cand.length === 1 || (cand.length > 1 && sameN)) f.qty = cand[0];
    else if (cand.length > 1 && cand.every(q => q.key && !q.max) && new Set(cand.map(q => q.key)).size === cand.length) f.qty = { n: cand.reduce((a, q) => a + q.n, 0), unit: cand.every(q => q.unit === 'set') ? 'set' : 'pc', parts: cand.map(q => ({ key: q.key, n: q.n })) };
    else if (cand.length > 1) f.qty = { unclear: true, list: cand.map(q => ({ n: q.n, unit: q.unit })) }; // 好幾筆數量又看不出關係：不猜總數
    if (f.qty && !f.qty.unclear) f.qty = { n: f.qty.n, max: f.qty.max || null, unit: f.qty.unit, approx: !!f.qty.approx, min: !!f.qty.min, parts: f.qty.parts || null };

    if ((c = first(RX.fabric))) {
      // 「300 heavyweight cotton hoodies for our team」這種句子只留布料那幾個字
      let t = show(c, RX.fabric);
      const t2 = t.replace(/^(?:we|i)\s+(?:need|want|require|would like|are looking for)\s+/i, '').replace(/^(?:about|approx\.?|around|roughly)?\s*\d[\d,]*\s*(?:pcs|pieces|units)?\s*(?:of\s+)?/i, '');
      const m = NOUN_RE().exec(t2);
      if (m && m.index > 0 && RX.fabric.test(t2.slice(0, m.index))) t = t2.slice(0, m.index).trim();
      else if (m && /[A-Za-z]/.test(m[0]) && RX.fabric.test(t2.slice(m.index + m[0].length))) { const a = t2.slice(m.index + m[0].length).replace(/^[\s,:-]*(?:in|of|made of|made from|made in|with|using)?\s+/i, '').trim(); if (a && RX.fabric.test(a)) t = a; }
      const cut = t.replace(/^.*\d[\d,]*\s*(?:件|套|組|打|pcs?|pieces)[\s，,、]+/i, '');
      if (cut && cut !== t && RX.fabric.test(cut)) t = cut;
      f.fabric = { text: t };
    }

    /* ---- 印花：只認公司公開的三種印法，其他加工另外列出 ---- */
    if (RX.noDeco.test(t)) f.print = { none: true, methods: [], other: [], generic: false };
    else {
      const body = C.filter(x => !RX.record.test(x.full)).map(x => x.full).join('\n');
      const methods = METHODS.filter(x => x[1].test(body)).map(x => x[0]), other = OTHER_DECO.filter(x => x[1].test(body)).map(x => x[0]);
      const decoRe = new RegExp([RX.deco, ...METHODS.map(y => y[1]), ...OTHER_DECO.map(y => y[1])].map(y => y.source).join('|'), 'i');
      const dc = C.filter(x => decoRe.test(x.full) && !RX.record.test(x.full));
      if (methods.length || other.length || dc.length) {
        const seen = new Set(), texts = [];
        dc.forEach(x => { if (!seen.has(x.s)) { seen.add(x.s); texts.push(afterWith(show(x, decoRe), decoRe)); } });
        // 拿掉刺繡、熱轉印這些字之後，還有「印」的字眼才算要印花
        const generic = dc.some(x => RX.printWord.test(OTHER_DECO.concat(METHODS).reduce((s, y) => s.replace(new RegExp(y[1].source, 'gi'), ' '), x.full)));
        f.print = { methods, other, generic, text: texts.join('；') };
      }
    }

    if ((m = t.match(RX.size))) f.sizes = { text: m[1].replace(/\s*(?:到|至|~|～|-|–|to)\s*/, '–') };
    else if ((m = t.match(RX.sizeList))) f.sizes = { text: m[1].replace(/\s*[\/、,，]\s*/g, ' / ') };
    else if ((c = first(RX.sizeLine))) f.sizes = { text: c.t };

    /* ---- 日期：投標截止／開標日不是交期 ---- */
    let bid = null, bidOpen = null, due = null, weak = null, dur = null, vague = null, asap = null;
    for (const cl of C) {
      const s = cl.full.replace(RX.dueNot, y => ' '.repeat(y.length)), ds = findDates(s, now); // 「交貨地點」不是交期
      const hasDue = RX.due.test(s), skip = RX.dueSkip.test(s) || RX.past.test(s) || RX.record.test(s);
      const sampleOnly = RX.sample.test(s) && !RX.sampleAnchor.test(s) && !/完成交貨|交貨期|履約期限|大貨|bulk|production\b/i.test(s);
      let clauseDue = false;
      const noBid = x => x.replace(new RegExp(RX.bid.source, 'gi'), y => ' '.repeat(y.length)); // 「投標截止」裡的截止不算交期字眼
      const last = (re, x) => { let p = -1; for (const y of x.matchAll(new RegExp(re.source, 'gi'))) p = y.index; return p; };
      ds.forEach((d, k) => {
        const before = s.slice(k ? ds[k - 1].end : 0, d.i), tail = s.slice(d.end, k + 1 < ds.length ? ds[k + 1].i : s.length), after = k + 1 < ds.length ? tail.slice(0, 16) : tail;
        const bb = last(RX.bid, before), db = last(RX.due, noBid(before));
        let role = '', strong = true;
        if (bb >= 0 || db >= 0) role = bb > db ? 'bid' : 'due';
        else if (RX.bid.test(after)) role = 'bid';
        else if (RX.due.test(noBid(after))) role = 'due';
        else if ((RX.by.test(before) || RX.byAfter.test(after)) && !RX.bid.test(s) && !RX.reply.test(s)) { role = 'due'; strong = false; }
        if (role === 'due' && (skip || (RX.sample.test(before) && !RX.sampleAnchor.test(s) && db < 0) || (sampleOnly && db < 0 && !RX.due.test(after)))) role = '';
        if (role === 'bid' && d.prec === 'day' && !d.amb) { const open = /開標|opening/i.test(before + after) && !/截止|截標|closing|closes?|deadline|due/i.test(before + after); if (open ? !bidOpen : !bid) open ? (bidOpen = { d, cl, open }) : (bid = { d, cl }); }
        if (role === 'due') { clauseDue = true; if (strong && !due) due = { d, cl }; else if (!strong && !weak) weak = { d, cl }; }
      });
      if (hasDue && !skip && !sampleOnly && !RX.bid.test(s.replace(/(?:決標|開標|得標|簽約|award)\s*(?:日|之日)?\s*(?:後|起|次日)/g, ''))) {
        if (!dur && !clauseDue) { const x = findDur(s); if (x) dur = { x, cl }; }
        if (!vague && /交貨|交期|出貨|到貨|deliver|ship|lead[\s-]?time|履約期限/i.test(cl.lab.replace(RX.dueNot, ''))) vague = cl;
        if (!asap && (m = s.match(RX.asap))) asap = { cl, word: m[0] };
      }
    }
    if (!due && !dur) due = weak;
    bid = bid || bidOpen; // 沒寫投標截止日才用開標日 // 只有「某日之前」、沒有交貨字眼的日期，排在明確的交期之後
    if (bid) f.bid = { date: fmt(bid.d.date), open: !!bid.open, text: bid.cl.t };
    const clean = s => s.replace(/^(?:and|but|then|please)\s+/i, '').replace(/^(?:並且|並|且)\s*/, '').trim();
    const mixed = x => new RegExp(NUM + '\\s*' + UNIT, 'i').test(x) || NOUN_RE().test(x) || METHODS.concat(OTHER_DECO).some(y => y[1].test(x)); // 同一子句還講了別的欄位
    if (due) {
      const d = due.d, left = Math.round((d.date - now) / DAY), s = due.cl.full;
      // 子句混了別的欄位時，只留日期前後那一小段
      let txt = clean(due.cl.t);
      if (mixed(txt)) { const tail = (s.slice(d.end).match(/^\s*(?:之前|以前|底前|前)?\s*(?:要|需|須)?(?:交貨|出貨|到貨|交付|送達|拿到|delivery|delivered|shipment)?/i) || [''])[0], head = (s.slice(0, d.i).match(/(?:交貨期限?|交期|出貨日?|到貨日?|need(?:ed)?\s+(?:it\s+|them\s+)?by|deliver(?:y|ed)?(?:\s+is)?(?:\s+by)?|ship(?:ped|ment)?(?:\s+by)?|due(?:\s+by)?|by|before)\s*[:：]?\s*$/i) || [''])[0]; txt = (head + d.raw + tail).trim(); }
      const rawDate = d.raw.replace(/^(?:in|by|before|during|until)\s+/i, '').trim();
      f.due = d.amb ? { kind: 'amb', amb: d.amb, raw: d.raw, text: txt, value: '' }
        : { kind: d.prec, date: fmt(d.date), daysLeft: left, past: left < 0, assumed: !!d.assumed, eom: !!d.eom, y: d.date.getFullYear(), mo: d.date.getMonth() + 1, q: d.q || null, part: d.part || '', roc: !!d.roc, raw: rawDate, text: txt,
            value: d.prec === 'day' && !d.assumed ? fmt(d.date) : rawDate }; // 沒寫年份或只寫到月：照原文帶入，不替客戶補
      if (bid && d.prec === 'day' && !d.assumed && !d.amb && d.date < bid.d.date) f.due.beforeBid = true; // 交期比投標截止日還早，請客戶確認
    } else if (dur) {
      const x = dur.x, txt = clean(dur.cl.t), short = txt.replace(/^(?:delivery|lead[\s-]?time|交貨期限?|交期|履約期限)\s*(?:is|為|[:：])?\s*(?=within|in\b|by\b|\d|[一二兩三四五六七八九十])/i, '');
      f.due = { kind: 'dur', days: x.unit === 'day' ? x.n : x.unit === 'week' ? x.n * 7 : null, n: x.n, unit: x.unit, work: x.work, text: mixed(txt) ? x.raw : txt, value: mixed(txt) || short.length > 60 ? x.raw : short };
    } else if (vague) f.due = { kind: 'text', text: clean(vague.t), value: clean(vague.t).length <= 60 ? clean(vague.t) : '' };
    else if (asap) f.due = { kind: 'asap', text: clean(asap.cl.t), value: asap.word };
    else if ((c = C.find(x => RX.due.test(x.full.replace(RX.dueNot, '')) && !RX.dueSkip.test(x.full) && !RX.past.test(x.full) && !RX.record.test(x.full) && !RX.bid.test(x.full) && !(RX.sample.test(x.full) && !RX.sampleAnchor.test(x.full))))) r.dueUnclear = clean(c.t); // 有交期字眼但讀不出日期

    /* 分批交貨而且寫了好幾個日期：不挑其中一個當交期，列入還需要補 */
    if (f.due && f.due.date && (c = C.find(x => RX.split.test(x.full)))) {
      const sent = C.filter(x => x.s === c.s).map(x => x.t).join(/[\u4e00-\u9fff]/.test(c.t) ? '，' : ', ');
      if (findDates(sent, now).length >= 2) { r.dueUnclear = clean(sent).slice(0, 120); r.dueSplit = true; delete f.due; }
    }

    /* ---- 樣品、檢驗、產地、包裝、驗廠 ---- */
    if ((c = first(RX.sample, x => !RX.sampleAnchor.test(x.full)))) f.sample = { text: show(c, RX.sample) };
    else if (first(RX.sampleAnchor)) f.sample = { anchor: true, text: '' }; // 只在交期裡提到「樣品確認後」
    const std = [...new Set((t.match(/(?:CNS|ISO|AATCC|ASTM|JIS)\s*[A-Z]?\s*\d+(?:[-–]\w+)?/gi) || []).map(s => s.replace(/\s+/g, ' ').toUpperCase()))];
    if ((c = first(RX.test)) || std.length) f.test = { std, text: c ? show(c, RX.test) : std.join(', ') };
    if ((c = first(RX.origin))) f.origin = { taiwan: RX.taiwan.test(c.full), text: show(c, RX.origin) };
    if ((c = first(RX.pack))) f.pack = { text: show(c, RX.pack) };
    const yearsIn = s => { for (const re of RX.years) { const x = s.match(re); if (x && cnNum(x[1]) > 0) return cnNum(x[1]); } return null; };
    if ((c = first(RX.audit))) f.audit = { text: c.t, years: yearsIn(c.full) };

    /* ---- 實績要求與年限：有投標截止日就從截止日往回算，沒有才用今天 ---- */
    if ((c = first(RX.record))) f.record = { years: yearsIn(c.full), text: c.t, audits: RX.audit.test(c.full) };
    const base = bid ? bid.d.date : now, back = n => { if (!n) return null; const d = new Date(base); d.setFullYear(d.getFullYear() - n); return d; };
    const cutoff = back(f.record && f.record.years), aYears = f.audit && f.audit.years || (f.record && f.record.audits && f.record.years) || null, aCut = back(aYears);
    r.base = { kind: bid ? 'bid' : 'today', date: fmt(base) };
    r.years = f.record ? f.record.years : null; r.cutoff = cutoff ? fmt(cutoff) : null;
    r.auditYears = aYears; r.auditCutoff = aCut ? fmt(aCut) : null;
    r.records = RECORDS.map(x => ({
      id: x.id, type: x.type, y: x.y, m: x.m,
      status: x.type === 'delivery' ? recordStatus(x, cutoff) : recordStatus(x, aCut),
      similar: !!(f.item && x.item && (x.item === f.item.key || (f.item.multi || []).includes(x.item)))
    }));

    r.kind = RX.gov.test(t) ? 'gov' : 'brand';
    r.others = C.filter(x => RX.other.test(x.full)).length;

    /* ---- 對照：只列有公開依據的項目 ---- */
    const main = ['sport', 'casual', 'polo', 'knit'], pr = f.print;
    const printOn = !!(pr && !pr.none && (pr.methods.length || pr.generic || pr.other.includes('special') || !pr.other.length));
    const match = [];
    if (f.item) match.push(f.item.multi ? { k: 'item', s: f.item.multi.every(k => main.includes(k)) ? 'ok' : 'ref', keys: f.item.multi } : { k: 'item', s: main.includes(f.item.key) ? 'ok' : 'ref', key: f.item.key });
    if (f.qty && !f.qty.unclear) { const top = f.qty.max || f.qty.n; match.push({ k: 'cap', s: top <= CAPACITY ? 'ok' : 'ask', share: top / CAPACITY }); }
    if (printOn) match.push({ k: 'print', s: 'ok', methods: pr.methods });
    if (pr && !pr.none && pr.other.length) match.push({ k: 'deco', s: 'ask', other: pr.other });
    if (f.origin && f.origin.taiwan) match.push({ k: 'origin', s: 'ok' });
    if (f.pack) match.push({ k: 'pack', s: 'ok' });
    if (f.audit) match.push({ k: 'audit', s: 'ok', years: aYears, inside: r.records.filter(x => x.type === 'audit' && x.status !== 'out').map(x => x.id), out: r.records.filter(x => x.type === 'audit' && x.status === 'out').map(x => x.id) });
    r.match = match;
    /* 需要業務確認後回覆：規格有要求，但公司沒有公開對應資料 */
    const ask = [];
    if (pr && !pr.none && pr.other.length) ask.push('deco:' + pr.other.join(','));
    if (f.fabric) ask.push('fabric');
    if (f.test) ask.push('test');
    if (f.sample) ask.push('sample');
    if (f.due && f.due.kind !== 'amb') ask.push('due');
    if (f.qty && !f.qty.unclear && (f.qty.max || f.qty.n) > CAPACITY) ask.push('cap');
    r.ask = ask;
    r.thin = !r.empty && !Object.keys(f).length; // 有字，但沒有任何讀得出來的規格
    r.steps = r.empty || r.thin ? null : { cut: true, print: printOn, sew: true, pack: true };

    const need = ['item', 'qty', 'fabric', 'print', 'sizes', 'due', 'pack'];
    r.missing = need.filter(k => !f[k] || (k === 'due' && f.due.kind === 'amb') || (k === 'qty' && f.qty.unclear));
    r.total = need.length; r.done = r.total - r.missing.length;
    return r;
  }

  const api = { cnNum, parseSpec, recordStatus, fmt, findDates, findDur, sentences, RECORDS, CAPACITY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YP = api;
})(this);
