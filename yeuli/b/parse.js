/* 純函式：把客戶貼上的採購規格拆成欄位，對照公司已公開的工序、能力與實績。
   瀏覽器與 Node 都能跑，測試見 parse.test.js（node parse.test.js）。
   原則：以「子句」為單位判讀；讀不準的欄位寧可留空並列入「還需要補」，不給可能錯的值。 */
(function (root) {
  /* ---------- 通用數字解析 ----------
     parseNum 讀一個「數字寫法」，回傳數值；讀不準一律回傳 NaN，不猜。
     讀得到：1,200／1.5萬／1萬2千／3千5百／2萬5／一萬兩千／三千五／壹萬貳仟／12k／1.2 million／
     2 thousand 5 hundred／five thousand／twelve hundred／half a million。
     所有會讀數字的欄位（數量、樣品件數、預算、天數、年限、表單的數量欄）都走這一支。 */
  const ZDIG = { 零: 0, 〇: 0, 一: 1, 壹: 1, 二: 2, 貳: 2, 兩: 2, 两: 2, 三: 3, 參: 3, 叁: 3, 四: 4, 肆: 4, 五: 5, 伍: 5, 六: 6, 陸: 6, 七: 7, 柒: 7, 八: 8, 捌: 8, 九: 9, 玖: 9 };
  const ZUNIT = { 十: 10, 拾: 10, 百: 100, 佰: 100, 千: 1000, 仟: 1000, 萬: 1e4, 万: 1e4, 億: 1e8 };
  const EWORD = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const EMULT = { thousand: 1e3, k: 1e3, million: 1e6, mil: 1e6, mio: 1e6, mn: 1e6, m: 1e6, billion: 1e9, bn: 1e9 };
  const ZD = Object.keys(ZDIG).join(''), ZU = Object.keys(ZUNIT).join('');
  const half = c => String.fromCharCode(c.charCodeAt(0) - 65248);
  const tidy = n => Math.round(n * 1e6) / 1e6;

  function enNum(s) {
    if (/[a-z]\d/.test(s)) return NaN;                 // 3k5 這種寫法不猜
    s = s.replace(/-/g, ' ').replace(/\band\b/g, ' ');
    if (s.replace(/\d+(?:\.\d+)?|[a-z]+|\s+/g, '')) return NaN;
    const toks = s.match(/\d+(?:\.\d+)?|[a-z]+/g) || [];
    let total = 0, cur = null, lastMult = Infinity, bare = false;
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (/^\d/.test(t)) { if (cur !== null) return NaN; cur = +t; bare = false; }
      else if (t === 'half') { if (cur !== null || toks[i + 1] !== 'a') return NaN; cur = 0.5; i++; bare = false; }
      else if (t === 'a' || t === 'an') { if (cur !== null) return NaN; cur = 1; bare = true; }
      else if (t in EWORD) {
        const v = EWORD[t];
        if (cur === null) cur = v;
        else if (Number.isInteger(cur) && ((cur >= 100 && cur % 100 === 0 && v < 100) || (cur % 10 === 0 && cur % 100 >= 20 && v < 10))) cur += v;
        else return NaN;
        bare = false;
      } else if (t === 'hundred') { if (cur === null || cur >= 100 || cur <= 0) return NaN; cur *= 100; bare = false; }
      else if (t in EMULT) {
        const mult = EMULT[t];
        if (cur === null || mult >= lastMult) return NaN;
        total += cur * mult; cur = null; lastMult = mult; bare = false;
      } else return NaN;
    }
    if (bare) return NaN;                              // 單獨的 a／an 不是數字
    if (cur !== null && cur >= lastMult) return NaN;   // 2 thousand 3000
    return tidy(total + (cur || 0));
  }
  function zhNum(s) {
    const toks = s.match(new RegExp(`\\d+(?:\\.\\d+)?|[${ZD}]+|[${ZU}]`, 'g'));
    if (!toks || toks.join('') !== s) return NaN;
    const isU = t => t in ZUNIT;
    if (!toks.some(isU)) {                             // 沒有「十百千萬」
      if (toks.length !== 1) return NaN;
      const d = toks[0];
      if (d.length === 1) return ZDIG[d];
      if (d.length >= 3 || /[零〇]/.test(d)) return +[...d].map(c => ZDIG[c]).join(''); // 一一六、二〇二七：逐位讀
      return NaN;                                      // 「兩三」「三五」不是一個數字
    }
    let total = 0, sec = 0, part = 0, cur = null, one = false, zero = false, lastU = Infinity, lastBig = Infinity, tail = null;
    for (const t of toks) {
      if (isU(t)) {
        const u = ZUNIT[t];
        if (u < 1e4) {
          let c = cur;
          if (c === null) { if (u === 10 && part === 0) c = 1; else return NaN; } // 「十二」的十；「百」「千」前面沒有數字就是約略說法
          if (u >= lastU || !(c > 0) || c >= 10) return NaN;
          part += c * u; lastU = u;
        } else {
          if (cur !== null && part && !zero && one && lastU >= 100) return NaN;    // 「三千五萬」讀不準
          const c = part + (cur === null ? 0 : cur);
          if (!(c > 0) || u >= lastBig) return NaN;
          if (u === 1e8) { total += (sec + c) * 1e8; sec = 0; } else sec += c * 1e4;
          lastBig = u; part = 0; lastU = Infinity;
        }
        cur = null; tail = u; zero = false;
      } else {
        if (cur !== null) return NaN;
        if (/^\d/.test(t)) { cur = +t; one = t.length === 1; }
        else {
          let d = t;
          if (/^[零〇]/.test(d)) { zero = true; d = d.replace(/^[零〇]+/, ''); if (!d) return NaN; }
          if (d.length !== 1) return NaN;              // 「三五千」讀不準
          cur = ZDIG[d]; one = true;
        }
      }
    }
    if (cur !== null) {
      if (!Number.isInteger(cur)) return NaN;
      if (!zero && one && cur >= 1 && tail >= 100) part += cur * tail / 10;        // 三千五、2萬5、一萬二
      else if (cur < (tail >= 1e4 ? tail : lastU)) part += cur;                    // 二十五、一百零五、1萬200
      else return NaN;
    }
    return tidy(total + sec + part);
  }
  function parseNum(input) {
    let s = String(input == null ? '' : input).replace(/[０-９Ａ-Ｚａ-ｚ]/g, half).replace(/[，]/g, ',').trim().toLowerCase();
    if (!s) return NaN;
    if (s.includes(',')) { if (s.replace(/(?<![\d,])\d{1,3}(?:,\d{3})+(?![\d,])/g, '').includes(',')) return NaN; s = s.replace(/,/g, ''); }
    if (/^\d+(?:\.\d+)?$/.test(s)) return +s;
    if (/^[\d\s.]+$/.test(s)) return NaN;                    // 「12 500」「1.2.3」：不猜
    if (/[a-z]/.test(s)) return enNum(s);
    return zhNum(s.replace(/\s+/g, ''));
  }
  const intNum = s => { const n = parseNum(s); return Number.isInteger(n) ? n : NaN; };
  /* 「兩三千」「一兩百」「三四件」：相鄰的兩個數，當成約略的範圍 */
  function pairNum(s) {
    const m = String(s).replace(/\s+/g, '').match(new RegExp(`^([一二兩两三四五六七八])([二兩两三四五六七八九])([${ZU}]*)$`));
    if (!m || ZDIG[m[2]] !== ZDIG[m[1]] + 1) return null;
    const mult = m[3] ? zhNum('一' + m[3]) : 1;
    return mult > 0 ? { n: ZDIG[m[1]] * mult, max: ZDIG[m[2]] * mult, approx: true } : null;
  }
  /* 範圍：「3-5k」「三到五千」「2~3萬」後面的單位也套用到前面 */
  function rangeNum(a, b) {
    let lo = parseNum(a); const hi = parseNum(b);
    if (!(lo > 0) || !(hi > 0)) return null;
    const m = String(b).replace(/\s+/g, '').match(new RegExp(`^(\\d+(?:\\.\\d+)?|[${ZD}])([${ZU}]+|k|m|thousand|million|hundred)$`, 'i'));
    if (m && (/^\d+(?:\.\d+)?$/.test(String(a).trim()) || new RegExp(`^[${ZD}]$`).test(String(a).trim()))) {
      const mant = parseNum(m[1]);
      if (lo < mant) lo = tidy(lo * hi / mant);
    }
    return lo < hi ? { n: lo, max: hi } : lo === hi ? { n: lo, max: null } : null;
  }
  /* 表單的數量欄：接受同一套寫法，回傳 { n, max } 或 null */
  function parseQty(v) {
    const s = String(v == null ? '' : v).replace(/[０-９Ａ-Ｚａ-ｚ]/g, half).trim().replace(/\s*(?:件|套|pcs?|pieces?|sets?)\s*$/i, '');
    const p = pairNum(s); if (p) return { n: p.n, max: p.max };
    const one = parseNum(s); if (Number.isInteger(one) && one > 0) return { n: one, max: null };
    const m = s.match(/^(.+?)\s*(?:-|–|—|~|～|到|至|\bto\b)\s*(.+)$/i);
    const r = m && rangeNum(m[1], m[2]);
    return r && Number.isInteger(r.n) && (r.max === null || Number.isInteger(r.max)) ? r : null;
  }
  /* 在句子裡找「數字寫法」用的樣式（給 RegExp 用，需加 i 旗標） */
  const AR = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?';
  const EW = Object.keys(EWORD).join('|');
  const N_ZH = `(?:(?:${AR}|[${ZD}]+)\\s?[${ZU}]|[${ZU}])(?:\\s?(?:\\d+(?:\\.\\d+)?|[${ZD}]+)?\\s?[${ZU}])*(?:\\d+(?![\\d,.])|[${ZD}]+)?`;
  const N_EN = `${AR}(?:[km]\\b|\\s?(?:thousand|hundred|million|billion|mil|mio|mn|bn)\\b)(?:[\\s-]+(?:and\\s+)?${AR}\\s?(?:thousand|hundred)\\b)*`;
  const N_WD = `(?:(?:${EW})\\b|an?(?=\\s+(?:hundred|thousand|million)\\b)|half\\s+a(?=\\s+million\\b))(?:[\\s-]+(?:and\\s+)?(?:${EW}|hundred|thousand|million)\\b)*`;
  const NUMX = `(?:${N_ZH}|${N_EN}|${AR}|[${ZD}]+|${N_WD})`;
  const NUMB = `(?:${N_EN}|${AR}|${N_WD})`;                 // 英文句子裡沒寫單位的數量
  const LB = `(?<![\\d.,\\/\\-A-Za-z${ZD}${ZU}])`;          // 數字不能從另一個數字或英文字中間開始
  const numOr = s => { const p = pairNum(s); return p ? p.max : parseNum(s); };

  const DAY = 864e5;
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const fmt = d => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;

  /* 公司已公開的紀錄。m 為 0 代表只知道年份 */
  const CAPACITY = 700000, FOUNDED = 1996;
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
        out.push(line.slice(a, m.index) + (/？/.test(m[0]) ? '？' : /\?/.test(m[0]) ? '?' : '')); a = m.index + m[0].length; // 問句留著問號，後面要分辨「是要求還是在問」
      }
      out.push(line.slice(a));
    }
    return out.map(s => s.trim()).filter(s => s.replace(/[?？]/g, '').length > 1 && !isTitle(s));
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
  /* 中文數字寫的日期（一一六年三月三十一日、十二月底）先換成阿拉伯數字，後面才讀得到 */
  function zhDates(t) {
    const Z = '〇零一二三四五六七八九十';
    return t
      .replace(new RegExp(`(?<![${ZD}${ZU}\\d])([一二][〇零一二三四五六七八九]{2,3}|一百[${Z}]{1,3})\\s*年(?=\\s*(?:[\\d${Z}]{1,3}\\s*月|年?底|第|Q|度|以後|之後|起))`, 'g'), (m, y) => { const n = parseNum(y); return n >= 100 && n <= 2100 ? n + ' 年' : m; })
      .replace(new RegExp(`(?<![${ZD}${ZU}\\d個])(十[一二]?|[一二三四五六七八九])\\s*月(?=\\s*(?:[${Z}]{1,3}\\s*[日號]|底|初|中|上旬|下旬|末|份|前|以前|之前|交|出|到|內|要|需|\\d))`, 'g'), (m, mo) => ' ' + parseNum(mo) + ' 月')
      .replace(/(\d{1,2} ?月)\s*([一二三]?十[一二三四五六七八九]?|[一二三四五六七八九])\s*([日號])/g, (m, a, d, u) => a + ' ' + parseNum(d) + ' ' + u)
      .replace(/ {2,}/g, ' ');
  }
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
    const qtr = (y, q, x) => ({ date: new Date(y, q * 3, 0), prec: 'quarter', y, q, ...x });
    const nextDay = (mo, d) => { const a = day(Y, mo, d); return a && (a.date < now ? day(Y + 1, mo, d, { assumed: true }) : { ...a, assumed: true }); };
    const nextMon = (mo, part) => { const a = mon(Y, mo, part); return a && (a.date < now ? mon(Y + 1, mo, part, { assumed: true }) : { ...a, assumed: true }); };
    const en = k => MON[k.slice(0, 3).toLowerCase()];
    const notMay = m => !/\bmay\b/.test(m[0]); // 小寫的 may 是助動詞，不是五月
    const qn = m => +(m || 0) || ZDIG[m];

    // 完整日期：西元、民國
    run(/(?<![\d\/.\-])(20\d\d)\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?!\d)/g, m => day(+m[1], +m[2], +m[3]));
    run(/(?<!\d)(20\d\d)\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*[日號]?/g, m => day(+m[1], +m[2], +m[3]));
    run(/(?<!\d)(1\d\d)\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*[日號]?/g, m => day(+m[1] + 1911, +m[2], +m[3], { roc: true }));
    run(/(?<![\d\/.\-])(1[01]\d)\s*[\/.]\s*(\d{1,2})\s*[\/.]\s*(\d{1,2})(?![\d\/])/g, m => day(+m[1] + 1911, +m[2], +m[3], { roc: true }));
    run(/(?<![\d\/.\-])(1[01]\d)-(\d{1,2})-(\d{1,2})(?![\d\-])/g, m => day(+m[1] + 1911, +m[2], +m[3], { roc: true }));
    run(/(?<![\d\/.\-])(20\d\d)(0[1-9]|1[0-2])([0-3]\d)(?![\d\/.\-])/g, m => day(+m[1], +m[2], +m[3]));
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
    run(/(?<!\d)(20\d\d)\s*年?\s*(?:Q([1-4])|第\s*([一二三四1-4])\s*季)/gi, m => qtr(+m[1], qn(m[2] || m[3])));
    run(/(?<!\d)(1\d\d)\s*年\s*(?:Q([1-4])|第\s*([一二三四1-4])\s*季)/gi, m => qtr(+m[1] + 1911, qn(m[2] || m[3]), { roc: true }));
    run(/\bQ([1-4])\s*(?:of\s+|\/|-)?\s*(20\d\d)\b/gi, m => qtr(+m[2], +m[1]));
    run(new RegExp('\\b(?:' + EPART + '(?:\\s+of\\s+|\\s*-\\s*|\\s+))?' + MRE + ',?\\s+(?:of\\s+)?(20\\d\\d)\\b', 'gi'), m => mon(+m[3], en(m[2]), m[1]));
    run(/\b(?:the\s+)?end\s+of\s+(20\d\d)\b/gi, m => day(+m[1], 12, 31));
    run(/(?<![\d\/.\-])(20\d\d)\s*[\/\-]\s*(\d{1,2})(?![\d\/\-])/g, m => mon(+m[1], +m[2]));
    // 相對於今天：今年、明年、下個月、年底、月底
    run(/(今年|明年|後年)\s*(?:Q([1-4])|第\s*([一二三四1-4])\s*季)/gi, m => qtr(Y + { 今年: 0, 明年: 1, 後年: 2 }[m[1]], qn(m[2] || m[3])));
    run(new RegExp('(今年|明年|後年)\\s*(?:(\\d{1,2})\\s*月\\s*(?:(\\d{1,2})\\s*[日號]|' + PART + ')?|年?底)', 'g'), m => { const y = Y + { 今年: 0, 明年: 1, 後年: 2 }[m[1]]; return !m[2] ? day(y, 12, 31) : m[3] ? day(y, +m[2], +m[3]) : mon(y, +m[2], m[4]); });
    run(/年底/g, () => day(Y, 12, 31));
    run(new RegExp('(本月|這個月|下下個月|下個月|下月)\\s*(?:(\\d{1,2})\\s*[日號]|' + PART + ')?', 'g'), m => { const d = new Date(Y, now.getMonth() + { 本月: 0, 這個月: 0, 下個月: 1, 下月: 1, 下下個月: 2 }[m[1]], 1); return m[2] ? day(d.getFullYear(), d.getMonth() + 1, +m[2]) : mon(d.getFullYear(), d.getMonth() + 1, m[3]); });
    run(/(?<![個\d年每]\s{0,2})月底/g, () => mon(Y, now.getMonth() + 1, '底'));
    run(/\b(?:year[\s-]end|end\s+of\s+(?:the|this)\s+year)\b/gi, () => day(Y, 12, 31));
    run(/\b(?:(end)\s+of\s+)?next\s+month\b/gi, m => { const d = new Date(Y, now.getMonth() + 1, 1); return mon(d.getFullYear(), d.getMonth() + 1, m[1]); });
    run(/\b(?:end\s+of\s+(?:the|this)\s+month|month[\s-]end)\b/gi, () => mon(Y, now.getMonth() + 1, 'end'));
    run(new RegExp('\\b(?:' + EPART + '(?:\\s+of\\s+|\\s*-\\s*|\\s+))?' + MRE + '\\s+(?:of\\s+)?next\\s+year\\b', 'gi'), m => notMay(m) && mon(Y + 1, en(m[2]), m[1]));
    run(/\bQ([1-4])\s+(?:of\s+)?next\s+year\b/gi, m => qtr(Y + 1, +m[1]));
    // 沒寫年份：取今天之後最近的那一次，並標示 assumed
    run(new RegExp('(?<![\\d年個])(\\d{1,2})\\s*月\\s*(?:(\\d{1,2})\\s*(?:[日號]|(?!\\s*[\\d件批色次週周天個款]))|' + PART + ')?', 'g'), m => m[2] ? nextDay(+m[1], +m[2]) : nextMon(+m[1], m[3]));
    run(new RegExp('\\b' + MRE + '\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?:pcs|pieces|units|%|,?\\d))', 'gi'), m => notMay(m) && nextDay(en(m[1]), +m[2]));
    run(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MRE + '(?![a-z])', 'gi'), m => notMay(m) && nextDay(en(m[2]), +m[1]));
    run(new RegExp('\\b(?:' + EPART + '(?:\\s+of\\s+|\\s*-\\s*|\\s+)|(?:in|by|before|during|until|next)\\s+)' + MRE + '(?![a-z])', 'gi'), m => notMay(m) && nextMon(en(m[2]), m[1]));
    run(/(?<![\d\/.\-])(\d{1,2})\/(\d{1,2})(?![\d\/])(?!\s*(?:袖|分|吋|sleeve|zip|拉鍊|inch))/g, m => nextDay(+m[1], +m[2]));
    run(/\bQ([1-4])\b(?!\s*[\/\-]?\s*\d)/gi, m => { const q = +m[1], a = qtr(Y, q); return a.date < now ? qtr(Y + 1, q, { assumed: true }) : { ...a, assumed: true }; });
    return out.sort((a, b) => a.i - b.i);
  }
  /* 「N 天／週／個月」這種相對期限。「30~45 天」「45-60 days」連範圍一起讀 */
  function findDur(s) {
    let m;
    const ok = (a, b) => { const n = numOr(b), lo = a ? numOr(a) : null; return n > 0 && (lo === null || (lo > 0 && lo < n)) ? { n, lo } : null; };
    const R = `(?:(${NUMX})\\s*(?:-|–|—|~|～|到|至)\\s*)?(${NUMX})`;
    if ((m = s.match(new RegExp(LB + R + '\\s*個?\\s*(日曆天|工作天|工作日|天|週|周|星期|禮拜|個月)', 'i'))) && ok(m[1], m[2]))
      return { ...ok(m[1], m[2]), unit: /月/.test(m[3]) ? 'month' : /週|周|星期|禮拜/.test(m[3]) ? 'week' : 'day', work: /工作/.test(m[3]), raw: m[0] };
    if (((m = s.match(new RegExp(LB + R + '\\s*日(?:內|以內|之內|曆)', 'i'))) || (m = s.match(new RegExp('(?:後|起)\\s*' + R + '\\s*日(?![期前])', 'i')))) && ok(m[1], m[2]))
      return { ...ok(m[1], m[2]), unit: 'day', work: false, raw: m[0].replace(/^(?:後|起)\s*/, '') };
    if ((m = s.match(new RegExp(`(?<![\\d,.A-Za-z])(?:(\\d+|${N_WD})\\s*(?:-|–|to)\\s*)?(\\d+|${N_WD})[\\s-]*(calendar|working|business)?[\\s-]*(day|week|month)s?\\b`, 'i'))) && ok(m[1], m[2]))
      return { ...ok(m[1], m[2]), unit: m[4].toLowerCase(), work: /working|business/i.test(m[3] || ''), raw: m[0] };
    return null;
  }

  /* ---------- 字典 ---------- */
  /* 寬鬆：整段文字提到就算（依序取第一個）。嚴格（NOUN）：一定是品項名稱，用來配對「數量＋品項」。
     other 是不在四類產品與外套之內的品名（圍裙、泳褲、帽子…）：讀得到，但標示由業務確認 */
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
    knit: '針織\\s*T\\s*恤|針織[衫衣]|T\\s*恤|T-?shirts?|tees?(?![a-z])|圓領衫',
    other: '圍裙|泳[褲衣裝]|(?:棒球|鴨舌|漁夫|遮陽|運動|毛)?帽(?!\\s*T)子?|頭巾|(?:運動|船型|長|短)?襪子?|口罩|帆布袋|提袋|束口袋|購物袋|後?背包|毛巾|浴巾|圍巾|手套|袖套|襯衫|西裝(?:外套|褲)?|西褲|牛仔褲|裙子|短裙|長裙|洋裝|連身裙|內衣褲?|內褲|睡衣|雨衣|羽絨(?:衣|服|外套|夾克|背心)?|(?:運動|休閒|球|布)?鞋子?|旗幟|布條|抱枕|圍兜|口水巾'
      + '|aprons?|caps\\b|(?:baseball|trucker|snapback)\\s+caps?|(?:bucket\\s+)?hats?\\b|beanies?|socks|(?:tote|canvas|drawstring|shopping)\\s+bags?|totes\\b|backpacks?|towels?|scarves|scarf|gloves|(?:face\\s+)?masks?\\b|(?:dress|woven|oxford|button[- ]down|button[- ]up)\\s+shirts?|blazers?|jeans|skirts?|dresses\\b|swim(?:wear|suits?|\\s+(?:shorts|trunks))|trunks|underwear|boxers|pyjamas|pajamas|raincoats?|shoes|sneakers|down\\s+jackets?'
  };
  const NOUN_RE = () => new RegExp('(?<![A-Za-z])(?:' + Object.entries(NOUN).map(([k, v]) => `(?<${k}>${v})`).join('|') + ')', 'gi');
  const OTHER_RE = () => new RegExp('(?<![A-Za-z])(?:(?:運動|休閒|sports?|running|training|performance|athletic|casual)\\s*)?(?:' + NOUN.other + ')', 'gi');
  const METHODS = [
    ['screen', /網版|網印|絹印|screen[\s-]?print(?:ing|ed|s)?/i],
    ['dtg', /直噴|\bDTG\b|direct[\s-]to[\s-]garment/i],
    ['sub', /昇華|升華|sublimat\w*/i]
  ];
  const OTHER_DECO = [
    ['emb', /刺繡|電繡|繡花|繡|embroider\w*/i],
    ['ht', /熱轉印|轉印貼|燙印|燙畫|heat[\s-]?transfer(?:\s+print(?:ing|ed|s)?)?/i],
    ['special', /反光|植絨|燙金|矽膠|發泡|夜光|reflective|flock\w*|foil|silicone|puff\s+print|glow/i]
  ];
  const LANDS = 'china|prc|vietnam|bangladesh|indonesia|cambodia|thailand|india|japan|korea|usa|u\\.s\\.a?\\.?|america|italy|portugal|turkey|mexico';
  const UNITS = '件|套|組|條|打|頂|雙|pcs?|pieces?|units?|sets?|pairs?|doz(?:en)?';
  const UNIT = '(' + UNITS + ')';
  const RX = {
    itemLabel: /^(?:品項|品名|採購標的|標的|款式|產品|item|style|product|garment)\s*[:：]/i,
    qtyLabel: /數量|quantity|\bqty\b/i,
    brandWord: /運動品牌|休閒品牌|運動用品|運動會|運動員|運動中心|sports?\s+(?:brand|club|team|company|event)|athletic\s+(?:brand|club)|sportswear\s+(?:brand|company)|running\s+(?:brand|club|event|team)|training\s+(?:camp|centre|center|session)/gi,
    fabric: /聚酯|滌綸|棉|尼龍|彈性纖維|萊卡|天絲|莫代爾|羊毛|毛料|亞麻|棉麻|嫘縈|竹纖維|混紡|刷毛|搖粒絨|毛圈|網眼|魚鱗|涼感|吸濕|防潑水|polyester|cotton|nylon|spandex|elastane|lycra|tencel|modal|\bwool|linen|rayon|viscose|bamboo|\bmesh\b|interlock|\bterry\b|fleece|jersey fabric|piqu[eé]|twill|denim|g\/m|gsm|\boz\b|克重|\d{2,3}\s*(?:g|克)(?![a-z\/])|丹尼|\d\s*支|\bCVC\b|\bT\/C\b|布料|面料|成分|材質|fabric|composition/i,
    deco: /印花|印製|印刷|圖案|識別標誌|print|logo|graphic|artwork/i,
    printWord: /印花|印製|印刷|印圖|印字|印\s*logo|印上|\bprint/i,
    noDeco: /不印花|無印花|不需要?印|不用印|不要印|沒有?要印|免印|素面|素\s*T|無圖|no print(?:ing)?\b|without print|unprinted|\bblank\b|\bplain\s+(?:tees?|t-?shirts?|shirts?|polos?|hoodies?|garments?)|undecorated|no\s+(?:decoration|branding|artwork)/i,
    unsure: /除了|以外|除外|except|unless|maybe|perhaps|possibly|\bmight\b|可能|也許|或許|考慮|評估|還沒決定|尚未決定|未定|待定|\bTBD\b|\bTBC\b|not\s+sure|undecided|不確定|還在想|哪一?種|\bwhich\b/i,
    due: /交貨|交期|出貨|到貨|最晚|最遲|最慢|交付|送達|送到|收到|拿到|履約期限|需求日|趕在|趕得|趕工|來得及|做好|做完|要用|活動|比賽|開幕|上市|開賣|內(?:可以|能|要|需要|需|完成|交|出)|deliver|ex-?factory|ex[\s-]works|in[\s-]hand|\bship|need(?:ed)?\s+(?:it\s+|them\s+|the\s+\w+\s+)?by|required\s+by|\bdue\b|arrive|lead[\s-]?time|turnaround|工期|\bET[AD]\b|deadline|\blaunch|\bevent\b|in[\s-]stores?/i,
    dueSkip: /逾期|罰|遲延|延遲|付款|請款|保固|保證期|驗收|有效期|\bvalid|\blate\b|penalt|delay|liquidated|payment|\bpay\b|invoice|warranty|inspection|acceptance/i,
    past: /曾|已於|已完成|實績|經驗|上次|上回|去年|previously|completed\b|track record|last\s+(?:time|year|season|order)|previous\s+order/i,
    bid: /投標截止|截止投標|截標|開標|等標|決標日|收件截止|報價截止|截止收件|截止報價|(?:bid(?:ding)?|tender|rfq|rfp|quotation|quote|proposal|submission)s?\s+(?:(?:submission|closing|opening)\s+)?(?:deadline|closing(?:\s+(?:date|time))?|closes?|due(?:\s+date)?|opening|submission(?:\s+date)?)|(?:bids?|tenders?|quotes?|quotations?|proposals?)\s+(?:are\s+|is\s+|must\s+be\s+(?:submitted|received)\s+)?(?:due|close)|(?:quotations?|quotes?|bids?|tenders?|proposals?|offers?)\s+(?:must|should|shall|are\s+to|is\s+to|to)\s+be\s+(?:submitted|received|sent|lodged)|closing\s+date|deadline\s+for\s+(?:bids?|tenders?|quotes?|quotations?|submission)/i,
    reply: /報價|回覆|回復|回信|quot(?:e|ation)|\breply|respond|response|\boffer/i,
    dueNot: /交貨地點?|交貨地址|交貨方式|交貨條件|出貨方式|送貨地[點址]?|收貨地[點址]?|delivery\s+(?:address|location|place|point|terms?|method|to\b)|deliver(?:ed)?\s+to\b|ship(?:ping|ped)?\s+(?:address|to\b|method|terms?|marks?)|shipment\s+terms?/gi,
    asap: /盡快|儘快|盡速|越快越好|急件|急單|很急|趕件|\basap\b|as soon as possible|\burgent|\brush\b/i,
    flex: /不急|不趕|沒有?很?急|交期不限|可議|再議|另議|彈性|可配合|配合貴|看你們|no\s+rush|not\s+(?:urgent|in\s+a\s+(?:rush|hurry))|flexible|no\s+(?:fixed\s+|hard\s+|firm\s+|strict\s+|specific\s+|particular\s+)?deadline|whenever|\bTBD\b|\bTBC\b|to\s+be\s+(?:confirmed|determined|advised|discussed)|待定|未定|待確認|另行通知/i,
    by: /(?:\bby|\bbefore|\buntil|no\s+later\s+than|not\s+later\s+than|on\s+or\s+before)\s*$/i,
    byAfter: /^\s*(?:之前|以前|底前|前|為止|就?要(?!求|印|繡|打樣|報價)|需要(?!印|繡|打樣|報價))/,
    earlyPre: /(?:\b(?:not|no|never|cannot)\s+(?:\w+\s+){0,3}(?:before|prior\s+to|earlier\s+than)|n['’]t\s+(?:\w+\s+){0,3}(?:before|prior\s+to|earlier\s+than)|earliest|\bafter|\bfrom|starting(?:\s+from)?|\bsince|不\S{0,2}早於|最早|最快|自|從)\s*$/i,
    earlyPost: /^\s*(?:之後|以後|過後|後(?![天續面])|起(?!訂)|開始|or\s+later|onwards?)/i,
    sample: /樣品|樣衣|確認樣|封樣|打樣|sample|sampling|prototype/i,
    sampleAnchor: /(?:樣品|樣衣|打樣|確認樣|封樣)\s*(?:確認|核可|認可|核准|通過|簽認|簽核)|(?:after|of|from|following|upon)\s+(?:the\s+)?(?:pre-?production\s+|pp\s+|final\s+)?(?:sample|prototype)s?\s*(?:approval|confirmation|sign-?off)|(?:sample|prototype)s?\s+(?:is|are|has been|have been)?\s*(?:approved|confirmed)/i,
    test: /檢驗|試驗|色牢度|test report|\btesting\b|test\s+certificate|fastness|\bTAF\b|laborator|lab\s+test/i,
    origin: new RegExp('臺灣製|台灣製|國內(?:生產|製造|產製)|本國(?:生產|製造)|\\bMIT\\b|made in taiwan|產地|country of origin|\\borigin\\b|大陸地區|made\\s+in\\s+(?:the\\s+)?(?:' + LANDS + ')|(?:中國|大陸|越南|孟加拉|印尼|柬埔寨|泰國|印度|日本|韓國)\\s*(?:製|生產|產)', 'i'),
    taiwan: /臺灣製|台灣製|\bMIT\b|taiwan|臺灣|台灣|國內(?:生產|製造|產製)|本國(?:生產|製造)/i,
    abroad: new RegExp('made\\s+in\\s+(?:the\\s+)?(?:' + LANDS + ')|(?:中國|大陸|越南|孟加拉|印尼|柬埔寨|泰國|印度|日本|韓國)\\s*(?:製|生產|產)|大陸地區|(?:產地|origin)\\s*(?:[:：]|為|是|is)?\\s*(?:中國|大陸|越南|孟加拉|印尼|柬埔寨|泰國|印度|日本|韓國|' + LANDS + ')', 'i'),
    anyOrigin: /不限產地|產地不限|產地不拘|不拘產地|any\s+origin|origin\s*[:：]?\s*any|no\s+origin\s+requirement/i,
    pack: /包裝|吊牌|摺疊|折疊|裝箱|入袋|polybag|packing|packaging|packed|hang\s?tag|carton/i,
    record: /實績|履約經驗|承攬經驗|曾完成|track record|(?:delivery|supply|performance|sales|contract)\s+(?:records?|history)|similar (?:deliver(?:y|ies)|contracts?|orders|supply|supplies|projects|work)|(?:deliver(?:ed|ies)|contracts?|supplied)[^.]{0,40}(?:past|last|previous)\s+(?:the\s+)?\w+\s+years|同類[^，。]{0,6}(?:案|交貨|履約|供貨|採購)|類似(?:案件|採購|標案|品項)|相同或類似|(?:得標|供貨|交貨|履約)(?:紀錄|記錄|證明)|references?\b(?!\s*(?:sample|no\b|number|code|colou?r|image|photo|artwork))|past performance|experience|經驗/i,
    audit: /驗廠|稽核|audit|factory (?:evaluation|assessment)/i,
    split: /first (?:lot|batch|shipment|delivery|drop)|second (?:lot|batch|shipment)|\bbalance\b|remaining|remainder|in (?:two|three|\d+) (?:lots|batches|shipments)|分批|分[兩二三四五\d]\s*批|第[一二三四12345]\s*批|首批|其餘|餘數|尾批/i,
    other: /押標金|保證金|違約金|逾期|罰|驗收|抽驗|納稅|信用證明|付款|payment|penalt|bond|liquidated|acceptance/i,
    gov: /機關|投標|招標|標案|決標|開標|得標|截標|履約|契約|採購法|政府採購|公告|公所|國軍|國防|軍方|\btender|\bbid(?:s|der|ders|ding)?\b|\bRF[PT]\b|\bITT\b|procurement|ministry|government|municipal|public[\s-]sector|contract\s+award|\bmilitary\b|\barmy\b|\bnavy\b|air\s+force|\bpolice\b/i,
    size: /(?<![A-Za-z])((?:\d?X{0,3}[SL]|XS|M)\s*(?:到|至|~|～|-|–|to)\s*(?:\d?X{0,3}L|M))(?![A-Za-z])/g,
    sizeList: /(?<![A-Za-z])((?:\d?X{0,3}[SL]|M)(?:\s*[\/、,，]\s*(?:\d?X{0,3}[SL]|M)){2,})(?![A-Za-z])/,
    sizeLine: /尺寸|尺碼|\bsizes?\b|均碼|one size|free size/i,
    cert: /微笑標章|標章|認證(?!可|之?實驗室)|certif\w*\b(?!\s+(?:of\s+)?(?:origin|analysis))|accredit\w*\b(?!\s+(?:lab|test))|\bGRS\b|OEKO|bluesign|\bBSCI\b|\bWRAP\b|SEDEX|SMETA|SA\s?8000|\bGOTS\b|\bISO\s?(?:9001|14001|45001)\b|\bRCS\b|\bOCS\b|\bHIGG\b/i,
    money: /預算|單價|目標價|價位|budget|target\s+(?:price|cost|fob)|unit\s+(?:price|cost)|price\s+(?:point|target|range)|NT\$|US\$|\$\s?\d|\b(?:USD|NTD|TWD|EUR|GBP|RMB)\b|[€£¥]\s?\d|\d\s*(?:元|塊錢?|美元|美金)(?![a-z])/i,
    ques: /[?？]\s*$|嗎|是否|可否|能否|可不可以|能不能|要不要|需不需要|有沒有|\bwhether\b|\b(?:can|could|do|does|is|are|will|would|should)\s+(?:we|you|i|it|there)\b/i
  };
  /* 否定：前面的「不要／不需要／no／without…」與後面的「…不用／: none／not required」 */
  const NEG_ZH = '(?:不(?:需要?|用|必|要|須|可以?|能|得|做|含|加|收|接受|想|會|准|宜|限)?|原本|原來|原先|本來|無需|無須|毋須|毋需|免除?|勿|別|禁止|禁用|拒絕|避免|取消|拿掉|去掉|省略|沒有?|無|非(?!常))';
  const FILL_ZH = '(?:再|先|另外|另|額外|特別|提供|提送|檢附|附上|附加|附|送|寄|做|作|打|進行|安排|辦理|出具|任何|有|用|使用|加|上|印|含|包含|經過|通過|指定|限定|一定要?|是|為|要求|要|做到|的)';
  const CO_ZH = '(?:[\\u4e00-\\u9fffA-Za-z ]{1,8}(?:、|或是|或者|或|以及|及|和|與|跟|也不要|也不用))';
  const NEG_EN = "(?:\\bno|\\bnot|\\boriginally|\\bformerly|\\bused\\s+to|n['’]?t|\\bcannot|\\bwithout|\\bw\\/o|\\bnever|\\bskip(?:ping)?|\\bomit|\\bwaived?|\\bexclud(?:e|es|ing)|\\bexcept(?:\\s+for)?|\\binstead\\s+of|\\brather\\s+than|\\bother\\s+than|\\bneither|\\bnor)";
  const FILL_EN = '(?:(?:need(?:ed)?|want(?:ed)?|requir(?:e|ed|ing)|use|using|do|add(?:ing)?|includ(?:e|ing)|provid(?:e|ing)|send(?:ing)?|submit(?:ting)?|accept(?:ed|ing)?|allow(?:ed)?|have|having|necessarily|be|to|for|of|made|produced|manufactured|sourced|in|from|any|a|an|the|additional|extra|further|separate|pre-?production|pp|physical|formal|third[- ]party|lab|factory|brand|social|compliance|prior|previous|specific|particular|special)\\s+)';
  const CO_EN = '(?:[\\w-]+(?:\\s+[\\w-]+){0,2}\\s*(?:\\bor\\b|\\bnor\\b|\\/)\\s*)';
  const NEG_PRE = new RegExp(`(?:${NEG_ZH}\\s*${FILL_ZH}{0,3}\\s*${CO_ZH}{0,2}|${NEG_EN}\\s+${FILL_EN}{0,4}${CO_EN}{0,2})$`, 'i');
  const NEG_POST = /^\s*(?:的部分|部分|方面|的話|這部分)?\s*(?:(?:就|都|也|先|暫時|目前|則|是|可以|可)?\s*(?:不用|不需要?|不必|不要|免了?|省略|取消|拿掉)(?:寄|送|做|提供|附|印|繡|打|出)?(?=\s*(?:$|[，,。；;、)）!！?？了喔哦啦囉唷]|\s))|[:：=\-–]\s*(?:無|否|不用|不需要?|不要|免|none|no|n\/?a|not\s+(?:required|needed|necessary|applicable))(?![A-Za-z\u4e00-\u9fff])|\s*(?:(?:is|are|will\s+be|would\s+be)\s+)?not\s+(?:required|needed|necessary|wanted|applicable|allowed|accepted|mandatory)|\s*(?:is|are)n['’]?t\s+(?:required|needed|necessary))/i;
  const DOUBLE_NEG = /(?:不可以?|不能|不得|不會|不是)\s*(?:不|沒有|無|免)[^，。]{0,6}$|\b(?:no|not|never)\b[^.;,]{0,40}\b(?:without|unless)\b[^.;,]{0,20}$|n['’]t\b[^.;,]{0,40}\b(?:without|unless)\b[^.;,]{0,20}$/i;

  /* 數量前後的修飾：約略、下限、上限、總數；以及代表「這不是訂購數量」的字（抽驗、樣品、每箱、各尺寸、起訂量） */
  const MODS = [
    ['total', /(?:一共|總共|共計|合計|總計|總數量?|總量|全部|共|(?:in\s+)?total(?:\s+(?:of|qty|quantity|order))?|altogether|totall?ing|sum\s+of|bulk(?:\s+order)?(?:\s+of)?)\s*$/i],
    ['approx', /(?:大約|大概|約莫|約略|約|差不多|估計|預估|預計|暫定|粗估|將近|接近|近|around|about|approx(?:\.|imately)?|roughly|circa|ca\.|some|nearly|almost|estimated|est\.|~|～|≈)\s*$/i],
    ['upper', /(?:最多|至多|頂多|不超過|不多於|不高於|不大於|上限|未滿|不到|(?<!不)少於|(?<!不)低於|(?<!不)小於|up\s+to|at\s+most|no\s+more\s+than|not\s+more\s+than|not\s+exceeding|(?:a\s+)?maximum\s+of|max\.?|under|below|(?<!no\s|not\s)less\s+than|(?<!no\s|not\s)fewer\s+than|≤|<=|<|＜)\s*$/i],
    ['min', /(?:至少|最少|起碼|不少於|不低於|(?<!不)超過|(?<!不)多於|(?<!不)大於|逾|at\s+least|no\s+(?:less|fewer)\s+than|not\s+less\s+than|(?:a\s+)?minimum\s+of|over|(?<!no\s|not\s)more\s+than|above|upwards?\s+of|≥|>=|>|＞)\s*$/i],
    ['fill', /(?:為|是|有|需要?|要|訂購?|下單|做|買|採購|製作|生產|數量|[:：=]|\bof|\bis|\bare|\bfor|\border(?:ing)?|\bneed|\bwant|\bquote(?:\s+for)?|\bquantity|\bqty\.?)\s*$/i]
  ];
  const APPROX_POST = /^\s*(?:左右|上下|附近|前後|or\s+so|-?ish\b|give\s+or\s+take|more\s+or\s+less|approx|（約）|\(approx)/i;
  const MIN_POST = /^\s*(?:以上|起(?!訂|做)|起跳|or\s+more|and\s+(?:up|above|over)|plus\b|minimum\b|at\s+least)/i;
  const UPPER_POST = /^\s*(?:以內|以下|之內|內(?![含容部裡衣裏袋箱])|or\s+(?:less|fewer)|max(?:imum)?\b|at\s+most)/i;
  const TOTAL_POST = /^\s*(?:in\s+total|total\b|altogether|overall|合計|總計)/i;
  const MULT_POST = /^\s*(?:x|×|\*|＊)\s*(?:\d|[一二兩三四五六七八九十]|two|three|four|five|six)/i;
  const MULT_PRE = /\d\s*(?:色|款|種|個顏色|colou?rs?|styles?|designs?|sizes?)?\s*(?:x|×|\*|＊)\s*$/i;
  const PERIOD_PRE = /(?:每年|年需求量?|年用量|年訂購量?|年度(?:需求量?|用量|採購量?)|每月|月需求量?|月用量|每季|每週|每周|annual(?:ly)?|yearly|per\s+year|monthly|per\s+month|weekly)(?:[^\d，。,.;；]{0,10})$/i;
  const PERIOD_POST = /^\s*(?:\/|per|a|each|every)\s*(?:year|yr|annum|month|mo|week|wk|quarter|season)\b|^\s*(?:annually|yearly|monthly|weekly|per\s+annum|p\.a\.)|^[^,.;，。；]{0,40}?\b(?:per|a|each|every)\s+(?:year|month|week|quarter|season)\b|^\s*(?:\/|每)\s*[年月季週周]|^[^，。；,.;]{0,12}每[年月季週周]/i;
  const periodKey = s => /年|year|yr|annu|p\.a/i.test(s) ? 'year' : /季|quarter|season/i.test(s) ? 'quarter' : /週|周|week|wk/i.test(s) ? 'week' : 'month';
  const SKIP_PRE = /(?:抽樣|抽驗|抽檢|送驗|樣品|樣衣|打樣|確認樣|封樣|每\S{0,3}|[一每]箱|各\S{0,2}|其中|起訂量?|最低訂?購?量?|最小訂?購?量?|MOQ|minimum\s+order(?:\s+(?:quantity|qty))?|min\.?\s+order(?:\s+(?:quantity|qty))?|per\s+[\w-]+|each\s+[\w-]+|(?:pre-?production\s+)?samples?|prototypes?|庫存|現貨|已有|已經有|in\s+stock|備品|贈品|spares?|extra|free)\s*$/i;
  const SIZE_PRE = /(?:(?<![A-Za-z])\d?X{0,3}[SML]\s*號?|[號碼])\s*$/;
  const SKIP_POST = /^\s*(?:per\b|each\b|apiece|\/\s*(?:carton|ctn|box|bag|箱|袋|盒|色|款|碼|colou?r|style|size|design|sku|人|person|team|店|store)|一箱|一袋|一盒|一包|樣品|樣衣|的?樣[品衣]|(?:of\s+)?(?:pre-?production\s+|pp\s+)?samples?\b|prototypes?\b|for\s+(?:sampling|samples?|approval|testing|fit|photo)|起訂|起做|in\s+stock)/i;
  const LOT_PRE = /(?:首批|第[一二三四五12345]\s*批|頭批|尾批|其餘|餘數|餘量|剩餘|剩下|first\s+(?:lot|batch|shipment|delivery|drop)|second\s+(?:lot|batch|shipment)|balance|remaining|remainder|the\s+rest)(?:\s*(?:的|of))?\s*$/i;
  const STOP = /\b(?:days?|weeks?|months?|years?|gsm|oz|colou?rs?|colou?rways?|sizes?|per|each|samples?|cartons?|after|before|within|by|to|and|or|for|in|on|at|from|with|is|are|than|x|usd|ntd?|twd|eur|dollars?|bucks|thousand|hundred|million|k|pcs?|pieces|units|sets|dozen)\b|%|[$€£¥\d]/i;
  const VAGUE = new RegExp(`(?:好幾|幾|數|上|近|破|逾|成)\\s*[${ZU}]+\\s*(?:多|餘)?\\s*(?:件|套|組|條|打|頂|雙)|(?<![${ZD}\\d])[百千萬]\\s*(?:多|餘|來|把)\\s*(?:件|套|組|條|打|頂|雙)|\\b(?:several|a\\s+few|a\\s+couple(?:\\s+of)?|some|many)\\s+(?:hundreds?|thousands?|dozens?)(?:\\s+(?:of\\s+)?(?:pcs|pieces|units))?|\\b(?:hundreds|thousands|dozens|tens\\s+of\\s+thousands)\\s+of\\b|(?:數量|\\bqty\\b|quantity)\\s*[:：]?\\s*(?:待定|未定|再議|另議|不確定|還不確定|TBD|TBC|to\\s+be\\s+(?:confirmed|determined|advised))`, 'gi');
  const Q_RE = () => new RegExp(`${LB}(${NUMX})(?:\\s*(?:${UNITS})?\\s*(-|–|—|~|～|到|至|\\bto\\b|\\band\\b|\\bor\\b|或是|或者|或|和|與|及)\\s*(${NUMX}))?\\s*(多|餘|來|幾)?(\\+)?\\s*(${UNITS})(?![a-z式套樣事])`, 'gi');
  const BARE_RE = () => new RegExp(`(?<![\\d.,\\/\\-A-Za-z$€£¥#])(${NUMB})(?:\\s*(-|–|to)\\s*(${NUMB}))?(\\+)?\\s+(?=[A-Za-z])`, 'gi');
  const LAB_RE = () => new RegExp(`(數量|訂購數?量|訂單量|下單量|總數量?|總量|quantity|\\bqty\\b\\.?|\\bbulk(?:\\s+order)?|\\border\\s+(?:quantity|qty|volume|size)|\\btotal(?:\\s+(?:quantity|qty|order|volume))?|\\bvolume)\\s*(?:[:：=]|約|大約|共|為|是|of|is|around|about|approx\\.?|\\s)*(${NUMX})(?:\\s*(-|–|~|～|到|至|to)\\s*(${NUMX}))?(?![\\d.,]|\\s*(?:[%年月日天色碼款號\\/]|colou?rs?|sizes?|styles?|days?|weeks?|months?|years?|元|usd|ntd?|lots?|batches|shipments?))`, 'gi');
  const NOUN_NUM = new RegExp(`^\\s*(?:[:：x×]|約|大約|about|approx\\.?)?\\s*(${NUMB}|${N_ZH})(?:\\s*(-|–|~|～|到|至|to)\\s*(${NUMB}|${N_ZH}))?(\\+)?(?![\\d.,%\\/\\-:A-Za-z${ZD}${ZU}])(?!\\s*(?:%|色|碼|款|支|年|月|日|號|天|週|周|元|塊|折|倍|g\\b|gsm|oz|colou?rs?|sizes?|styles?|days?|weeks?|months?|lots?|batches|usd|ntd?|x\\b|×|\\d|black|white|gr[ae]y|navy|red|blue|green|yellow|pink|黑|白|灰|紅|藍|綠|黃|粉|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))`, 'i');
  const CUR = [['TWD', /NT\$|NTD|TWD|\bNT\b|新台幣|台幣|元|塊錢?|圓/i], ['USD', /US\$|USD|美元|美金/i], ['EUR', /EUR|€/i], ['GBP', /GBP|£/i], ['RMB', /RMB|人民幣/i], ['JPY', /JPY|¥|日圓|日幣/i], ['$', /\$|dollars?|bucks/i]];

  function parseSpec(text, now) {
    now = day0(now || new Date());
    const t = zhDates(String(text || '').replace(/[０-９Ａ-Ｚａ-ｚ]/g, half).replace(/％/g, '%').replace(/(?<![\d，,])(\d{1,3})，(\d{3})(?![\d，,])/g, '$1,$2'));
    const lines = sentences(t);
    const f = {}, r = { empty: !lines.length, f, today: fmt(now) };
    const zh = s => /[\u4e00-\u9fff]/.test(s);
    /* 子句：s 為所屬句子編號；t 為顯示文字（去掉「標籤：」）；full 連標籤一起，用來判讀 */
    const C = [];
    lines.forEach((l, s) => {
      const lab = (l.match(LABEL) || [])[0] || '', body = l.slice(lab.length);
      spans(body).forEach(([i, j], k) => {
        const raw = body.slice(i, j).trim(), own = k ? (raw.match(LABEL) || [])[0] || '' : lab; // 句中的「交期：」也算標籤
        C.push({ s, k, t: k ? raw.slice(own.length).trim() : raw, full: k ? raw : lab + raw, lab: own, i, j, body });
      });
    });
    const G = re => new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
    const ques = c => RX.ques.test(c.full); // 這個子句是不是在問問題（句尾的問號留在最後一個子句上）
    /* 這一處是不是被否定（不要印花、no embroidery、樣品不用） */
    const negAt = (s, i, end, from) => {
      while (/[A-Za-z]/.test(s[end] || '')) end++;                       // samples、audits：把字讀完再看後面
      const pre = s.slice(Math.max(from || 0, i - 44), i), post = s.slice(end, end + 30);
      if (DOUBLE_NEG.test(pre) || (/非\s*$/.test(pre) && /^[^，。；]{0,10}不可/.test(post))) return false;
      return NEG_PRE.test(pre) || NEG_POST.test(post);
    };
    const allNeg = (c, re) => { if (ques(c)) return false; const ms = [...c.full.matchAll(G(re))]; return ms.length > 0 && ms.every(x => negAt(c.full, x.index, x.index + x[0].length)); };
    const firstAny = (re, ok) => C.find(c => re.test(c.full) && (!ok || ok(c)));
    const first = (re, ok) => C.find(c => re.test(c.full) && !allNeg(c, re) && (!ok || ok(c)));   // 有提到、而且不是否定
    const firstNeg = re => C.find(c => re.test(c.full) && allNeg(c, re));
    const pastC = c => RX.record.test(c.full) || RX.past.test(c.full);
    const QTY_ANY = new RegExp(NUMX + '\\s*' + UNIT, 'i');
    /* 顯示用文字：同一句裡提到這件事的子句（相鄰的併在一起）。句首標籤就是這個欄位時，整句都算 */
    // 四位數沒寫單位：接近今年的（或前面有 in / by / 春夏 這類字）當年份，其餘（2000 polo shirts）是數量
    const yearish = (n, pre) => (n >= now.getFullYear() - 1 && n <= now.getFullYear() + 6) || (n >= 1990 && n <= 2100 && /(?:\b(?:in|by|for|since|from|until|till|of|year|spring|summer|autumn|fall|winter|[SFA]W|SS|jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\.?,?\s*|[\/\-]\s*)$/i.test(pre));
    const show = (c, re) => {
      const same = C.filter(x => x.s === c.s);
      if (same[0].lab && re.test(same[0].lab)) return same[0].body.trim();
      const runs = []; let cur = null;
      same.forEach(x => { if (re.test(x.full)) { if (cur) cur[1] = x.j; else runs.push(cur = [x.i, x.j]); } else cur = null; });
      let out = runs.map(([i, j]) => c.body.slice(i, j).trim()).join(zh(c.body) ? '；' : '; ') || c.t;
      out = out.replace(/^(?:hi|hello|dear \w+)[,!]?\s+/i, '').replace(/^(?:we(?:'d| would| are)?|i(?:'d| would| am)?)?\s*(?:need(?!\s+not\b)|like|want|looking for|require)(?:\s+to\s+(?:order|make|buy|source))?\s+/i, '').replace(/^(?:(?:我們|我|本公司|敝公司)(?:想要|想做|想訂|需要|要做|要訂|預計做|要)|想做|想訂|要做|要訂)\s*/, '');
      // 沒有逗號、用空白隔開的中文（"T恤500件 網版印花單色 4/30前交貨"）：只留提到這件事的那一段
      const parts = out.split(/(?<=[\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff]|\d{1,2}\/\d|\d{2,4}\s*年|\d{1,2}\s*月)/);
      if (parts.length > 1 && (findDates(out, now).length || QTY_ANY.test(out))) { const hit = parts.filter(x => re.test(x)); if (hit.length && hit.length < parts.length) out = hit.join(' '); }
      return lean(focus(out, re), re).replace(/[?？]\s*$/, m => (ques(c) ? m : ''));
    };
    // 沒有標點的句子：把黏在前後的「數量＋品名」「尺寸 S 到 XL」拿掉，只留這一欄講的那幾個字
    const lean = (out, re) => {
      if (re === RX.sizeLine || re === RX.size || re === RX.sample || re === RX.money) return out;
      const NN = '(?:' + Object.values(NOUN).join('|') + ')', QQ = '(?:(?:約|大約|about\\s+|approx\\.?\\s+)?' + NUMX + '\\s*(?:' + UNITS + ')?)';
      const cuts = [
        new RegExp('^(?:' + QQ + '\\s*)?(?<![A-Za-z])' + NN + '\\s*(?:' + QQ + ')?[\\s,，、:：]*', 'i'),
        new RegExp('^' + NUMX + '\\s*(?:' + UNITS + ')[\\s,，、]*', 'i'),
        /^(?:尺寸|尺碼|sizes?)\s*[:：]?\s*[2-5]?X{0,3}[SML]\s*(?:到|至|-|–|~|～|to|through)\s*[2-5]?X{0,3}[SML]\s*/i,
        new RegExp('[\\s,，、]*(?<![A-Za-z])' + NN + '\\s*(?:' + QQ + ')?\\s*$', 'i')
      ];
      let t = out;
      for (const r of cuts) { const u = t.replace(r, '').replace(/^(?:in|of|made\s+of|made\s+from|with|using)\s+(?:an?\s+)?/i, '').trim(); if (u !== t && u.length >= 2 && re.test(u)) t = u; }
      return t;
    };
    /* 沒有標點的長句：切成「一件事一段」，只留提到這個欄位的那幾段（相鄰的接回去） */
    const focus = (out, re) => {
      const en = /^[\x20-\x7e]+$/.test(out);
      if (out.length <= (en ? 56 : 24)) return out; // 有標點的一般子句不動，只處理沒標點的長句
      const a = en ? out.split(/(\s+(?:and|then|plus|but)\s+|\s+(?=(?:delivery|deliver(?:ed)?|ship(?:ment|ped)?|made\s+in|samples?|sizes?|fabric|packing|packed|budget|qty|quantity|lead\s+time|due|need(?:ed)?\s+by|origin|by\s+(?:\d|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|end|early|mid|late))\b))/i)
        : out.split(/(?<=\d\s*(?:件|套|打|組))(?=[^\s，、以左上內的。])|(?=預算|交期|交貨期|尺寸|尺碼|布料|材質|包裝|樣品|打樣|產地|數量|顏色|明年|今年|後年|下個?月|本月|\d{2,4}\s*年|(?<![\d\/年])\d{1,2}\s*月|(?<![\d\/])\d{1,2}\/\d{1,2})/).flatMap((b, i) => (i ? ['', b] : [b]));
      const bits = a.filter((_, i) => i % 2 === 0), seps = a.filter((_, i) => i % 2 === 1);
      if (bits.length < 2) return out;
      const other = en ? /\d|deliver|ship|sample|pack|size|fabric|bulk|qty|quantity|order|made in|print|embroid|budget|\bdue\b|need/i : /\d|交貨|交期|出貨|預算|尺寸|尺碼|布料|材質|包裝|樣品|打樣|產地|數量|顏色|印|繡|明年|今年/;
      const hit = bits.map(b => re.test(b)), keep = bits.map((b, i) => hit[i] || !other.test(b));
      if (!hit.some(Boolean) || keep.every(Boolean)) return out;
      const runs = []; let cur = null;
      bits.forEach((b, i) => { if (!keep[i]) { cur = null; return; } if (cur) { cur.t += seps[i - 1] + b; cur.hit = cur.hit || hit[i]; } else runs.push(cur = { t: b, hit: hit[i] }); });
      return runs.filter(x => x.hit).map(x => x.t.trim()).join(en ? '; ' : '；');
    };
    /* 英文 "300 hoodies with an embroidered chest logo"：只留 with 之後的部分 */
    const afterWith = (s, re) => { const m = s.match(/\bwith\s+(?:an?\s+|the\s+)?(.+)$/i); return m && re.test(m[1]) && !re.test(s.slice(0, m.index)) ? m[1] : s; };
    let m, c;

    /* ---- 數量 ---- */
    const flagsOf = (pre, post) => {
      const fl = {}; let p = pre, x, moved = true;
      if ((x = pre.match(PERIOD_PRE))) { fl.period = periodKey(x[0]); p = pre.slice(0, x.index); }
      else if ((x = post.match(PERIOD_POST))) fl.period = periodKey(x[0]);
      fl.label = /(?:數量|quantity|\bqty\b\.?)\s*(?:[:：=]|約|大約|共|為|是|of|is)*\s*$/i.test(p);
      while (moved) { moved = false; for (const [k, re] of MODS) if (re.test(p)) { if (k !== 'fill') fl[k] = true; p = p.replace(re, ''); moved = true; break; } }
      fl.rest = p;
      if (APPROX_POST.test(post)) fl.approx = true;
      if (MIN_POST.test(post)) fl.min = true;
      if (UPPER_POST.test(post)) fl.upper = true;
      if (TOTAL_POST.test(post)) fl.total = true;
      if (MULT_POST.test(post) || MULT_PRE.test(pre)) fl.mult = true;
      if (LOT_PRE.test(p)) fl.lot = true;
      fl.skip = /[第單同這那]\s*$/.test(p) || SKIP_PRE.test(p) || SIZE_PRE.test(p) || (!fl.period && SKIP_POST.test(post));
      return fl;
    };
    const one = a => { const p = pairNum(a); if (p) return p; if (/^\s*\d{1,3}\.\d{3}\s*$/.test(a)) return null; const n = parseNum(a); return n > 0 ? { n, max: null } : null; }; // 「1.000」可能是歐式千分位也可能是 1，不猜
    const whole = v => v && Number.isInteger(v.n) && v.n >= 1 && (v.max == null || Number.isInteger(v.max)) && (v.max || v.n) <= 5e7; // 「100,200,300 件」這種多半是清單，不是一個數字
    const glued = (pre, a) => { let m;
      if (/^\d{3}$/.test(a.trim()) && (m = pre.match(/(?<![\d\/.\-:年月])\d{1,3}\s$/))) return m[0];
      if ((m = pre.match(/(?:[\w.,]+\s+)?\b(?:thousand|hundred|million)\s+(?:and\s+)?$/i))) return m[0];
      if (/^\d/.test(a) && (m = pre.match(new RegExp(`[\\d${ZD}${ZU}]*[${ZU}]\\s+$`)))) return m[0];
      return '';
    }; // 「12 500 pcs」「2 thousand 500」：可能是同一個數字被拆開
    const quants = []; // { n, max, unit, approx, more, min, upper, total, period, mult, lot, alt, labelled, bad, raw, ci, i, end, key }
    const nounsBy = [];
    C.forEach((cl, ci) => {
      const s = cl.full;
      const nouns = nounsBy[ci] = [...s.matchAll(NOUN_RE())].map(x => ({ i: x.index, end: x.index + x[0].length, key: Object.keys(x.groups).find(k => x.groups[k]), text: x[0], neg: !ques(cl) && negAt(s, x.index, x.index + x[0].length) }));
      if (pastC(cl)) return;
      const skipped = [], got = [], vague = [...s.matchAll(VAGUE)].map(x => ({ i: x.index, end: x.index + x[0].length, raw: x[0] }));
      vague.forEach(v => got.push({ bad: 'vague', raw: v.raw.trim(), ci, i: v.i, end: v.end }));
      const push = (v, o) => {
        if (!v) return got.push({ bad: 'num', raw: (o.glued || '') + o.raw, ci, i: o.i, end: o.end });
        if (o.dz) v = { ...v, n: v.n * 12, max: v.max ? v.max * 12 : null };
        if (!whole(v) || o.glued) return got.push({ bad: 'num', raw: (o.glued || '') + o.raw, ci, i: o.i, end: o.end });
        const fl = o.fl;
        got.push({ n: v.n, max: v.max > v.n ? v.max : null, unit: o.unit, approx: !!(fl.approx || v.approx || o.more), more: !!o.more, min: !!(fl.min || o.plus), upper: !!fl.upper, total: !!(fl.total || o.total), period: fl.period || '', mult: !!fl.mult, lot: !!fl.lot, alt: !!o.alt, labelled: !!(o.labelled || fl.label || RX.qtyLabel.test(cl.lab)), ci, i: o.i, end: o.end, key: o.key, bare: !!o.bare });
      };
      // 有單位：「1萬2千件」「3-5k pcs」「兩百套」「50 打」
      for (const x of s.matchAll(Q_RE())) {
        const at = x.index, end = at + x[0].length;
        if (vague.some(v => at < v.end && end > v.i)) continue;
        const pre = s.slice(Math.max(0, at - 28), at), post = s.slice(end, end + 48), fl = flagsOf(pre, post), unit = x[6];
        if (fl.skip) { skipped.push([at, end]); continue; }                                       // 每色、每箱、樣品件數：沒寫單位的讀法也不能再撿回來
        if (!x[3] && /^(?:一|壹|one|an?)$/i.test(x[1].trim())) continue;                         // 「一件一袋」「one piece」不是訂購數量
        if (/[組條]/.test(unit) && /^\s*(?:圖|顏色|配色|花色|色|線|槓|設計|款式|規格|報價|方案|選項|尺寸|logo)/i.test(post)) continue;
        if (!x[3] && parseNum(x[1]) === 1 && /^\s*(?:約|大約)?\s*(?:NT\$?|\$|USD)?\s*\d[\d,.]*\s*(?:元|塊|圓|NTD?|TWD|USD|dollars?)/i.test(post)) continue; // 「1 件 350 元」是單價
        const o = { raw: x[0].trim(), i: at, end, fl, unit: /套|sets?/i.test(unit) ? 'set' : 'pc', dz: /打|doz/i.test(unit), more: x[4], plus: x[5], glued: glued(pre, x[1]) };
        const orSep = x[2] && /^(?:or|或是|或者|或)$/i.test(x[2]), andSep = x[2] && /^(?:and|和|與|及)$/i.test(x[2]);
        if (x[3] && (orSep || (andSep && !/(?:between|介於|從)\s*$/i.test(fl.rest)))) [x[1], x[3]].forEach(a => push(one(a), { ...o, alt: orSep })); // 「300 or 500 pcs」是兩個數量
        else push(x[3] ? rangeNum(x[1], x[3]) : one(x[1]), o);
      }
      // 英文沒寫單位："300 hoodies"、"5,000 polo shirts"、"five thousand hoodies"、"3-5k tees"
      for (const x of s.matchAll(BARE_RE())) {
        const end = x.index + x[0].length, nx = nouns.find(o => o.i >= end && o.i - end <= 40);
        if (!nx || nx.neg || got.some(g => x.index < g.end && end > g.i) || skipped.some(([i, j]) => x.index < j && end > i)) continue;
        const mid = s.slice(end, nx.i), pre = s.slice(Math.max(0, x.index - 28), x.index), fl = flagsOf(pre, s.slice(nx.end, nx.end + 48));
        if (mid.trim().split(/\s+/).filter(Boolean).length > 4 || STOP.test(mid) || /[,;:()]/.test(mid) || fl.skip || /\b(?:size|style|no\.?|cns|iso|aatcc|astm|jis|page|item|model|art\.?|ref\.?|po)\s*$/i.test(pre)) continue;
        if (!x[3] && /^(?:one|an?)$/i.test(x[1].trim())) continue;
        if (/\dm$/.test(x[1]) || /\dm$/.test(x[3] || '')) continue;                               // 小寫 m 可能是公尺
        const v = x[3] ? rangeNum(x[1], x[3]) : one(x[1]);
        if (!whole(v)) continue;                                                                  // 小數加品名多半不是數量
        if (!x[3] && /^\d{4}$/.test(x[1].trim()) && yearish(v.n, pre)) continue;                    // 年份
        const orm = !x[3] && pre.match(new RegExp('(?<![\\d.,])(' + NUMB + ')\\s+or\\s+$', 'i'));     // "300 or 500 tees" 是兩個數量
        if (orm && whole(one(orm[1]))) push(one(orm[1]), { raw: orm[1], i: x.index - orm[0].length, end: x.index, fl, unit: 'pc', key: nx.key, bare: true, alt: true });
        push(v, { raw: x[0].trim(), i: x.index, end: nx.end, fl, unit: 'pc', plus: x[4], key: nx.key, bare: true, glued: glued(pre, x[1]), alt: !!orm });
      }
      // 品名在前、沒寫單位："polo shirts 5000"、"tees 10k per month"、"T恤 500"
      for (const nx of nouns) {
        if (nx.neg) continue;
        const x = s.slice(nx.end).match(NOUN_NUM);
        if (!x) continue;
        const at = nx.end + x[0].length - x[0].trimStart().length, end = nx.end + x[0].length;
        if (got.some(g => nx.i < g.end && end > g.i) || skipped.some(([i, j]) => at < j && end > i)) continue;
        if (/\dm$/.test(x[1]) || /\dm$/.test(x[3] || '')) continue;
        const v = x[3] ? rangeNum(x[1], x[3]) : one(x[1]), fl = flagsOf(s.slice(Math.max(0, nx.i - 28), nx.i), s.slice(end, end + 48));
        if (!whole(v) || v.n < 10 || fl.skip || (!x[3] && /^\d{4}$/.test(x[1].trim()) && yearish(v.n, ''))) continue;
        if (/約|about|approx/i.test(x[0])) fl.approx = true;
        push(v, { raw: (nx.text + x[0]).trim(), i: at, end, fl, unit: 'pc', plus: x[4], key: nx.key, bare: true });
      }
      // 有「數量／bulk of／total」但沒寫單位："數量：5000"、"Qty: 5,000"、"bulk of 8000"
      for (const x of s.matchAll(LAB_RE())) {
        const at = x.index, end = at + x[0].length;
        if (got.some(g => at < g.end && end > g.i)) continue;
        const v = x[3] ? rangeNum(x[2], x[4]) : one(x[2]), isLab = /數量|訂購|訂單|下單|quantity|qty/i.test(x[1]);
        if (!x[3] && /^\d{4}$/.test(x[2].trim()) && +x[2] >= 1990 && +x[2] <= 2100 && !isLab) continue;
        const fl = flagsOf(s.slice(Math.max(0, at - 28), at), s.slice(end, end + 48));
        if (fl.skip || /(?:最低|最小|起訂|minimum|min\.?)\s*$/i.test(s.slice(Math.max(0, at - 12), at))) continue;
        if (/約|around|about|approx/i.test(x[0])) fl.approx = true;
        push(v, { raw: x[0].trim(), i: at, end, fl, unit: 'pc', labelled: isLab, total: !isLab });
      }
      // 把數量配給同一子句裡的品項名稱。先看這一句是「品項＋數量」還是「數量＋品項」，照同一個方向配
      const good = got.filter(g => !g.bad), pos = nouns.filter(o => !o.neg);
      const post = pos.length && good.length && good[0].i < pos[0].i;
      good.forEach(g => {
        if (g.key) return;
        const clear = o => !good.some(h => h !== g && Math.min(g.i, o.i) < h.i && h.i < Math.max(g.i, o.i)); // 中間沒有夾著別的數量
        const gap = o => o.end <= g.i ? g.i - o.end : o.i >= g.end ? o.i - g.end : 0;
        const side = o => (o.i >= g.end) === post;
        const near = pos.filter(o => gap(o) <= 12 && clear(o)).sort((x, y) => (side(y) - side(x)) || gap(x) - gap(y))[0];
        if (near) g.key = near.key;
      });
      quants.push(...got);
    });

    /* ---- 品項：先看有標籤的那一行，再看「數量＋品項」，最後才看全文 ---- */
    const live = C.map((x, ci) => ({ x, ci })).filter(o => !RX.record.test(o.x.full));
    const posNouns = live.flatMap(o => nounsBy[o.ci].filter(n => !n.neg));
    const others = [...new Set(posNouns.filter(n => n.key === 'other').map(n => n.text.trim()))];
    const paired = quants.filter(q => q.key && !q.bad), keys = [...new Set(paired.map(q => q.key))];
    const itemLine = lines.find(l => RX.itemLabel.test(l));
    /* 寬鬆判讀前，先拿掉品牌字眼、被否定的品名、不在產品線內的品名（運動襪不是運動服） */
    const strip = (s, ns) => { let out = s.replace(RX.brandWord, y => ' '.repeat(y.length)).replace(OTHER_RE(), y => ' '.repeat(y.length)); (ns || []).filter(n => n.neg).forEach(n => { out = out.slice(0, n.i) + ' '.repeat(n.end - n.i) + out.slice(n.end); }); return out; };
    const loose = s => ITEMS.find(x => x[1].test(s));
    const looseAll = () => loose(live.filter(o => !RX.audit.test(o.x.full)).map(o => strip(o.x.full, nounsBy[o.ci])).join('\n'));
    const joinRe = new RegExp('(?<![A-Za-z])(?:' + Object.values(NOUN).join('|') + ')\\s*(?:和|與|及|跟|、|and|&|\\/)\\s*(?=(?:' + Object.values(NOUN).join('|') + '))', 'i');
    const joined = live.some(o => joinRe.test(o.x.full));
    if (itemLine && ((c = loose(strip(itemLine))) || NOUN_RE().test(itemLine))) {
      const txt = itemLine.replace(LABEL, '').replace(new RegExp('[，,]?\\s*' + NUMX + '\\s*' + UNIT + '.*$', 'i'), '').trim();
      f.item = c ? { key: c[0], text: txt } : { key: 'other', text: txt, names: [txt] };
    }
    else if (keys.length > 1) f.item = { multi: keys, text: '' };
    else if (keys.length === 1 && keys[0] !== 'other') f.item = { key: keys[0], text: '' };
    else if ((c = looseAll())) f.item = { key: c[0], text: '' };
    else if (others.length) f.item = { key: 'other', text: '', names: others };
    if (f.item && f.item.key && !itemLine) { // 「POLO 衫和 T 恤」「POLO 衫 500 件，另外要圍裙」：不只一個品項
      const all = [...new Set(posNouns.map(n => n.key))];
      if (all.length > 1 && f.item.key !== 'other') f.item = { multi: [...new Set([f.item.key, ...all])], text: '' };
    }
    if (f.item && f.item.multi && f.item.multi.includes('other')) f.item.names = others;

    /* ---- 數量：讀不準（寫法不明、好幾筆看不出關係、只有上限）就不給數字 ---- */
    {
      const lst = a => a.filter(q => !q.bad).map(q => ({ n: q.n, max: q.max || null, unit: q.unit }));
      const unclear = (why, a, raw) => ({ unclear: true, why, list: lst(a), raw: raw || '' });
      let pool = quants.some(q => q.labelled) ? quants.filter(q => q.labelled || q.total) : quants.slice();
      const bad = pool.find(q => q.bad), ok = pool.filter(q => !q.bad);
      let cand = ok, q = null, parts = null;
      const noLot = cand.filter(x => !RX.split.test(C[x.ci].full)); // 「首批 2,000 件」是其中一批，不是總數
      if (noLot.length && noLot.length < cand.length) cand = noLot;
      const tot = cand.filter(x => x.total);
      const sum = a => a.reduce((s, x) => s + x.n, 0);
      if (bad && !tot.length && !(ok.length === 1 && bad.bad === 'vague')) f.qty = unclear(bad.bad, ok, bad.raw);
      else if (!cand.length) { /* 沒有數量 */ }
      else if (cand.some(x => x.alt)) f.qty = unclear('multi', cand);
      else if (cand.every(x => x.lot)) f.qty = unclear('lot', cand);
      else if (tot.length === 1) {
        const rest = cand.filter(x => x !== tot[0] && x.unit === tot[0].unit && !x.max && !x.lot);
        if (rest.length >= 2 && !tot[0].max && sum(rest) !== tot[0].n) f.qty = unclear('multi', cand);
        else { q = tot[0]; if (rest.length >= 2 && rest.every(x => x.key) && new Set(rest.map(x => x.key)).size === rest.length) parts = rest.map(x => ({ key: x.key, n: x.n })); }
      } else {
        const sameN = cand.every(x => x.n === cand[0].n && x.unit === cand[0].unit && !x.max) && new Set(cand.map(x => C[x.ci].s)).size === cand.length; // 不同句子重複講同一個數字
        if (cand.length === 1 || sameN) q = cand[0];
        else if (cand.every(x => x.key && !x.max && !x.upper) && new Set(cand.map(x => x.key)).size === cand.length) { q = { ...cand[0], n: sum(cand), unit: cand.every(x => x.unit === 'set') ? 'set' : 'pc', approx: cand.some(x => x.approx), min: cand.some(x => x.min), more: false, mult: cand.some(x => x.mult), sumOf: true }; parts = cand.map(x => ({ key: x.key, n: x.n })); }
        else f.qty = unclear('multi', cand); // 好幾筆數量又看不出關係：不猜總數
      }
      if (q && q.mult) f.qty = unclear('mult', [q], q.raw);
      else if (q && f.item && f.item.multi && !parts && !q.total && !q.labelled && !(joinRe.test(C[q.ci].full) && f.item.multi.every(k => nounsBy[q.ci].some(n => !n.neg && n.key === k)))) f.qty = unclear('partial', [q]); // 好幾個品項只有一個數量：看不出是總數還是其中一項
      else if (q) f.qty = { n: q.n, max: q.max || null, unit: q.unit, approx: !!q.approx, min: !!q.min, upper: !!q.upper, more: !!q.more, period: q.period || '', parts };
    }

    if ((c = firstAny(RX.fabric))) {
      // 「300 heavyweight cotton hoodies for our team」這種句子只留布料那幾個字
      let t = show(c, RX.fabric);
      const t2 = t.replace(/^(?:we|i)\s+(?:need|want|require|would like|are looking for)\s+/i, '').replace(/^(?:about|approx\.?|around|roughly)?\s*\d[\d,]*\s*(?:pcs|pieces|units)?\s*(?:of\s+)?/i, '');
      const m = NOUN_RE().exec(t2);
      if (m && m.index > 0 && RX.fabric.test(t2.slice(0, m.index))) t = t2.slice(0, m.index).trim();
      else if (m && /[A-Za-z]/.test(m[0]) && RX.fabric.test(t2.slice(m.index + m[0].length))) { const a = t2.slice(m.index + m[0].length).replace(/^[\s,:-]*(?:in|of|made of|made from|made in|with|using)?\s+/i, '').trim(); if (a && RX.fabric.test(a)) t = a; }
      const cut = t.replace(new RegExp('^.*' + NUMX + '\\s*(?:件|套|組|打|pcs?|pieces)[\\s，,、]+', 'i'), '');
      if (cut && cut !== t && RX.fabric.test(cut)) t = cut;
      f.fabric = { text: t };
    }

    /* ---- 印花：只認公司公開的三種印法，其他加工另外列出；被否定的（不要刺繡）不算 ---- */
    {
      const ment = []; // { key, kind: m 印法 | o 其他加工 | p 印 | a 圖案, neg, ci }
      const blankOut = (s, re) => s.replace(G(re), y => ' '.repeat(y.length));
      let unsureNeg = false;
      live.forEach(({ x: cl, ci }) => {
        let s = cl.full; const q = ques(cl), found = [];
        const scan = (list, kind) => list.forEach(([key, re]) => { for (const y of s.matchAll(G(re))) found.push({ key, kind, ci, i: y.index, end: y.index + y[0].length }); s = blankOut(s, re); });
        scan(METHODS, 'm'); scan(OTHER_DECO, 'o');
        scan([['print', RX.printWord]], 'p'); scan([['art', /圖案|識別標誌|logo|graphic|artwork/i]], 'a');
        found.sort((a, b) => a.i - b.i).forEach((x, k) => {
          const pv = found[k - 1], mid = pv ? cl.full.slice(pv.end, x.i) : '';
          // 「刺繡不用網版要」：夾在兩個作法中間的否定詞，分不出是否定前面還是後面
          if (pv && !q && new RegExp('^\\s*' + NEG_ZH + '\\s*$').test(mid)) { unsureNeg = true; pv.neg = x.neg = false; }
          else x.neg = !q && negAt(cl.full, x.i, x.end, pv && NEG_POST.test(cl.full.slice(pv.end)) ? pv.end + (cl.full.slice(pv.end).match(NEG_POST) || [''])[0].length : 0);
        });
        ment.push(...found);
      });
      const yes = ment.filter(x => !x.neg), no = ment.filter(x => x.neg);
      const uniq = (kind, list) => list.map(x => x[0]).filter(k => yes.some(y => y.kind === kind && y.key === k));
      const methods = uniq('m', METHODS), other = uniq('o', OTHER_DECO);
      const decoRe = new RegExp([RX.deco, ...METHODS.map(y => y[1]), ...OTHER_DECO.map(y => y[1])].map(y => y.source).join('|'), 'i');
      const texts = [], seen = new Set();
      ment.forEach(x => { const cl = C[x.ci]; if (!seen.has(cl.s)) { seen.add(cl.s); texts.push(afterWith(show(cl, decoRe), decoRe)); } });
      if (yes.length) {
        const spec = yes.filter(x => x.kind === 'm' || x.kind === 'o'), cls = [...new Set(yes.map(x => x.ci))].map(ci => C[ci]);
        // 「網版或直噴」是二選一；問句或帶條件的寫法（可以做刺繡嗎、除了…）不替客人決定
        const alt = methods.length + other.length > 1 && spec.some((x, k) => k && spec[k - 1].ci === x.ci && spec[k - 1].key !== x.key && /^\s*(?:或是|或者|或|還是|\/|or\b)\s*$/i.test(C[x.ci].full.slice(spec[k - 1].end, x.i).replace(/印花|印刷|數位|傳統|print(?:ing)?|digital|traditional/gi, '')));
        const unsure = unsureNeg || cls.some(cl => RX.unsure.test(cl.full) || (ques(cl) && spec.some(x => x.ci === C.indexOf(cl))));
        f.print = { methods, other, generic: yes.some(x => x.kind === 'p'), text: texts.join('；'), alt, unsure, excl: [...new Set(no.filter(x => x.kind !== 'p' && x.kind !== 'a').map(x => x.key))].filter(k => !methods.includes(k) && !other.includes(k)) };
      } else if (no.some(x => x.kind === 'p' || x.kind === 'a') || RX.noDeco.test(t)) f.print = { none: true, methods: [], other: [], generic: false, text: texts.join('；') };
      // 只說「不要刺繡」：不代表不印花，也沒說要用哪一種，印花欄留空
      else if (no.length) f.print = { exclOnly: true, methods: [], other: [], generic: false, text: texts.join('；'), excl: [...new Set(no.map(x => x.key))] };
    }

    const sz = [...new Set([...t.matchAll(RX.size)].map(x => x[1].replace(/\s*(?:到|至|~|～|-|–|to)\s*/, '–')))];
    if (sz.length) f.sizes = { text: sz.join(' / ') };
    else if ((m = t.match(RX.sizeList))) f.sizes = { text: m[1].replace(/\s*[\/、,，]\s*/g, ' / ') };
    else if ((c = firstAny(RX.sizeLine))) f.sizes = { text: show(c, RX.sizeLine) };

    /* ---- 日期：投標截止／開標日不是交期 ---- */
    const isGov = RX.gov.test(t);
    const BID = new RegExp(RX.bid.source + '|(?<!交貨|交期|出貨|報名|付款)截止(?:日期?|時間)(?!.{0,4}(?:交貨|出貨))', 'i'); // 單寫「截止日期」也當成投標／報價截止，不當交期
    const EVT = /活動|比賽|開幕|上市|開賣|要用|\bevents?\b|\blaunch\w*|in[\s-]stores?/gi; // 活動日不一定是交期：同一段另有「最晚 5/15 到」就以後者為準
    let bid = null, bidOpen = null, bidBad = null, due = null, evtDue = null, weak = null, dur = null, vague = null, asap = null, flex = null, early = null;
    for (const cl of C) {
      const s = cl.full.replace(RX.dueNot, y => ' '.repeat(y.length)), ds = findDates(s, now); // 「交貨地點」不是交期
      const payLead = /(?:付款|訂金|匯款|收款|payment|deposit)[^，。,.]{0,10}後[^，。]{0,12}(?:交貨|出貨|到貨)|(?:deliver\w*|ship\w*|lead[\s-]?time)[^.,;]{0,40}(?:after|from|upon|of)\s+(?:receipt\s+of\s+)?(?:the\s+)?(?:payment|deposit)/i.test(s); // 「付款後 30 天交貨」是交期，不是付款條件
      const hasDue = RX.due.test(s), skip = (RX.dueSkip.test(s) && !payLead) || RX.past.test(s) || RX.record.test(s);
      const sampleOnly = RX.sample.test(s) && !RX.sampleAnchor.test(s) && !/完成交貨|交貨期|履約期限|大貨|bulk|production\b/i.test(s);
      let clauseDue = false;
      const noBid = x => x.replace(new RegExp(BID.source, 'gi'), y => ' '.repeat(y.length)); // 「投標截止」裡的截止不算交期字眼
      const last = (re, x) => { let p = -1; for (const y of x.matchAll(new RegExp(re.source, 'gi'))) p = y.index; return p; };
      ds.forEach((d, k) => {
        const before = s.slice(k ? ds[k - 1].end : 0, d.i), tail = s.slice(d.end, k + 1 < ds.length ? ds[k + 1].i : s.length), after = k + 1 < ds.length ? tail.slice(0, 16) : tail;
        const bb = last(BID, before), db = last(RX.due, noBid(before));
        let role = '', strong = true;
        if (bb >= 0 || db >= 0) role = bb > db ? 'bid' : 'due';
        else if (BID.test(after)) role = 'bid';
        else if (RX.due.test(noBid(after))) role = 'due';
        else if ((RX.by.test(before) || RX.byAfter.test(after)) && !BID.test(s) && !RX.reply.test(s)) { role = 'due'; strong = false; }
        if (role === 'due' && (skip || (RX.sample.test(before) && !RX.sampleAnchor.test(s) && db < 0) || (sampleOnly && db < 0 && !RX.due.test(after)))) role = '';
        if (role === 'due' && (RX.earlyPre.test(before) || RX.earlyPost.test(tail)) && !/^\s*(?:-|–|—|~|～|到|至|to|until|through)\s*$/i.test(tail)) { role = ''; early = early || cl; } // 「3/15 之後」「not before」是最早日期，不是期限
        if (role === 'bid') {
          const open = /開標|opening/i.test(before + after) && !/截止|截標|closing|closes?|deadline|due/i.test(before + after);
          if (d.prec !== 'day' || d.amb) bidBad = bidBad || { d, cl };
          else if (open ? !bidOpen : !bid) open ? (bidOpen = { d, cl, open }) : (bid = { d, cl });
        }
        if (role === 'due') {
          clauseDue = true; const o = { d, cl, ds, k, s }, seg = noBid(db >= 0 ? before.slice(db) : after), evt = strong && new RegExp(EVT.source, 'i').test(seg) && !RX.due.test(seg.replace(EVT, ' '));
          if (evt) evtDue = evtDue || o; else if (strong && !due) due = o; else if (!strong && !weak) weak = o;
        }
      });
      if (hasDue && !skip && !sampleOnly && !BID.test(s.replace(/(?:決標|開標|得標|簽約|award)\s*(?:日|之日)?\s*(?:後|起|次日)/g, ''))) {
        if (!dur && !clauseDue && !(RX.reply.test(s) && !/交貨|交期|出貨|到貨|deliver|ship|lead[\s-]?time/i.test(s))) { const x = findDur(s); if (x) dur = { x, cl }; }
        if (!vague && /交貨|交期|出貨|到貨|deliver|ship|lead[\s-]?time|履約期限/i.test(cl.lab.replace(RX.dueNot, ''))) vague = cl;
        if (!flex && RX.flex.test(s)) flex = cl;
      }
      if (!skip && !pastC(cl)) { // 「不急／no rush」與「盡快／ASAP」本身就在講交期
        if (!flex && /不急|不趕|沒有?很?急|no\s+rush|not\s+(?:urgent|in\s+a\s+(?:rush|hurry))/i.test(s)) flex = cl;
        if (!asap && (m = s.match(RX.asap)) && !RX.flex.test(s) && !negAt(s, m.index, m.index + m[0].length)) asap = { cl, word: m[0] };
      }
    }
    if (!due && evtDue && weak && weak.d.date < evtDue.d.date) due = weak; // 「5/20 活動，5/10 前」
    if (!due && evtDue && !dur) due = evtDue;
    if (!due && !dur) due = weak;
    bid = bid || bidOpen; // 沒寫投標截止日才用開標日 // 只有「某日之前」、沒有交貨字眼的日期，排在明確的交期之後
    if (bid) f.bid = { date: fmt(bid.d.date), open: !!bid.open, assumed: !!bid.d.assumed, y: bid.d.date.getFullYear(), text: bid.cl.t };
    else if (bidBad) f.bid = { unclear: true, raw: bidBad.d.raw, amb: bidBad.d.amb || null, text: bidBad.cl.t }; // 截止日讀不準：不拿來算年限
    const clean = s => s.replace(/^(?:and|but|then|please)\s+/i, '').replace(/^(?:並且|並|且)\s*/, '').replace(/[?？]\s*$/, '').replace(/(?:可以|可|行|來得及|趕得上|OK|ok|好)?嗎$/, '').trim();
    const mixed = x => QTY_ANY.test(x) || NOUN_RE().test(x) || METHODS.concat(OTHER_DECO).some(y => y[1].test(x)); // 同一子句還講了別的欄位
    if (due) {
      let d = due.d, from = null; const s = due.cl.full.replace(RX.dueNot, y => ' '.repeat(y.length));
      // 「3/10~3/20」「between 1 March and 15 March」：期限是後面那一天
      const link = (a, b) => { const mid = s.slice(a.end, b.i); return /^\s*(?:前|之前)?\s*(?:-|–|—|~|～|到|至|to|until|through)\s*$/i.test(mid) || (/^\s*(?:and|和|與)\s*$/i.test(mid) && /(?:between|介於)\s*$/i.test(s.slice(0, a.i))); };
      const nx = due.ds[due.k + 1], pv = due.ds[due.k - 1];
      if (nx && link(d, nx) && nx.date >= d.date) { from = d; d = nx; } else if (pv && link(pv, d) && pv.date <= d.date) from = pv;
      const left = Math.round((d.date - now) / DAY);
      // 子句混了別的欄位時，只留日期前後那一小段
      let txt = clean(due.cl.t);
      if (mixed(txt)) { const tail = (s.slice(d.end).match(/^\s*(?:之前|以前|底前|前)?\s*(?:要|需|須)?(?:交貨|出貨|到貨|交付|送達|拿到|delivery|delivered|shipment)?/i) || [''])[0], a = from || d, head = (s.slice(0, a.i).match(/(?:交貨期限?|交期|出貨日?|到貨日?|need(?:ed)?\s+(?:it\s+|them\s+)?by|deliver(?:y|ed)?(?:\s+is)?(?:\s+by)?|ship(?:ped|ment)?(?:\s+by)?|due(?:\s+by)?|by|before|between|from)\s*[:：]?\s*$/i) || [''])[0]; txt = (head + s.slice(a.i, d.end) + tail).trim(); }
      const rawOf = x => x.raw.replace(/^(?:in|by|before|during|until|next)\s+/i, '').trim(), rawDate = rawOf(d);
      const sure = x => x.prec === 'day' && !x.assumed && !x.amb;
      f.due = d.amb || (from && from.amb) ? { kind: 'amb', amb: (d.amb || from.amb), raw: (d.amb ? d : from).raw, text: txt, value: '' }
        : { kind: d.prec, date: fmt(d.date), daysLeft: left, past: left < 0, assumed: !!d.assumed, eom: !!d.eom, y: d.date.getFullYear(), mo: d.date.getMonth() + 1, q: d.q || null, part: d.part || '', roc: !!d.roc, raw: rawDate, text: txt,
            from: from && from.prec === 'day' ? fmt(from.date) : null,
            value: from ? (sure(from) && sure(d) ? fmt(from.date) + '–' + fmt(d.date) : s.slice(from.i, d.end).trim()) : sure(d) ? fmt(d.date) : rawDate }; // 沒寫年份或只寫到月：照原文帶入，不替客戶補
      if (bid && sure(d) && d.date < bid.d.date) f.due.beforeBid = true; // 交期比投標截止日還早，請客戶確認
    } else if (dur) {
      const x = dur.x, txt = clean(dur.cl.t), short = txt.replace(/^(?:delivery|lead[\s-]?time|交貨期限?|交期|履約期限)\s*(?:is|為|[:：])?\s*(?=within|in\b|by\b|\d|[一二兩三四五六七八九十])/i, '');
      f.due = { kind: 'dur', days: x.unit === 'day' ? x.n : x.unit === 'week' ? x.n * 7 : null, n: x.n, lo: x.lo, unit: x.unit, work: x.work, text: mixed(txt) ? x.raw : txt, value: mixed(txt) || short.length > 60 ? x.raw : short };
    } else if (vague) f.due = { kind: 'text', text: clean(vague.t), value: clean(vague.t).length <= 60 ? clean(vague.t) : '' };
    else if (flex) { const txt = clean(flex.t), mx = mixed(txt), w = (flex.full.match(RX.flex) || [''])[0]; f.due = { kind: 'text', flex: true, text: mx ? w : txt, value: mx ? w : txt.length <= 60 ? txt : w }; } // 「交期不急」「no rush」：照原文帶入
    else if (asap) f.due = { kind: 'asap', text: clean(asap.cl.t), value: asap.word };
    else if (early) { r.dueUnclear = clean(early.t); r.dueEarly = true; }
    else if ((c = C.find(x => RX.due.test(x.full.replace(RX.dueNot, '')) && !RX.dueSkip.test(x.full) && !RX.past.test(x.full) && !RX.record.test(x.full) && !BID.test(x.full) && !(RX.sample.test(x.full) && !RX.sampleAnchor.test(x.full))))) r.dueUnclear = clean(c.t); // 有交期字眼但讀不出日期

    /* 分批交貨而且寫了好幾個日期：不挑其中一個當交期，列入還需要補 */
    if (f.due && f.due.date && (c = C.find(x => RX.split.test(x.full)))) {
      const sent = C.filter(x => x.s === c.s).map(x => x.t).join(zh(c.t) ? '，' : ', ');
      if (findDates(sent, now).length >= 2) { r.dueUnclear = clean(sent).slice(0, 120); r.dueSplit = true; delete f.due; }
    }

    /* ---- 樣品、預算、檢驗、產地、包裝、驗廠 ---- */
    if ((c = first(RX.sample, x => !RX.sampleAnchor.test(x.full)))) {
      const txt = show(c, RX.sample), SW = '(?:樣品|樣衣|打樣|確認樣|封樣|samples?|prototypes?)';
      const x = c.full.match(new RegExp(SW + '\\s*(?:約|共|需|要|[:：x×])?\\s*(' + NUMX + ')\\s*' + UNIT, 'i')) || c.full.match(new RegExp(LB + '(' + NUMX + ')\\s*(?:件|套|pcs?|pieces?|sets?)?\\s*(?:的|of\\s+)?\\s*(?:pre-?production\\s+|pp\\s+|sales\\s+|size[\\s-]set\\s+|physical\\s+)?' + SW, 'i'));
      const n = x ? intNum(x[1]) : NaN, per = /各|每|each|per\b/i.test(txt);
      f.sample = { text: txt, n: n >= 1 && !per ? n : null };
    }
    else if ((c = firstNeg(RX.sample)) || (c = C.find(x => !ques(x) && /直接(?:生產|做大貨|下大貨|量產)|免樣|go\s+straight\s+to\s+(?:bulk|production)/i.test(x.full)))) f.sample = { none: true, text: c.t };
    else if (firstAny(RX.sampleAnchor)) f.sample = { anchor: true, text: '' }; // 只在交期裡提到「樣品確認後」
    /* 預算：金額用同一套數字解析；讀不出金額就只列原文 */
    if ((c = firstAny(RX.money, x => !RX.dueSkip.test(x.full) && !RX.other.test(x.full)))) {
      const s = c.full, sym = '(?:NT\\$|US\\$|\\$|USD|NTD|TWD|EUR|GBP|RMB|JPY|€|£|¥)', unitW = '(?:元|塊錢?|圓|美元|美金|新台幣|台幣|USD|NTD|TWD|EUR|GBP|RMB|dollars?|bucks)', rg = '(?:\\s*(?:-|–|~|～|到|至|to)\\s*' + sym + '?\\s*(' + NUMX + '))?';
      const x = s.match(new RegExp(sym + '\\s*(' + NUMX + ')' + rg + '(?!\\s*(?:' + UNITS + ')(?![a-z]))', 'i'))
        || s.match(new RegExp(LB + '(' + NUMX + ')' + rg + '\\s*' + unitW + '(?![a-z])', 'i'))
        || s.match(new RegExp('(?:預算|單價|目標價|價位|budget|target\\s+(?:price|cost)|unit\\s+(?:price|cost)|price\\s+point)(?:每件|一件|單件|每套|大約|大概|約|是|為|在|上限|around|about|approx\\.?|is|of|up\\s+to|under|per\\s+(?:piece|pc|unit)|[:：\\s])*(' + NUMX + ')' + rg + '(?![\\d.,]|\\s*(?:' + UNITS + ')(?![a-z]))', 'i'));
      const amt = x ? parseNum(x[1]) : NaN, hi = x && x[2] ? (rangeNum(x[1], x[2]) || {}).max : null, lo = x && x[2] ? (rangeNum(x[1], x[2]) || {}).n : amt;
      const fine = v => v > 0 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6;
      const cur = (CUR.find(y => y[1].test(s)) || [''])[0];
      f.budget = { text: show(c, RX.money), amount: fine(lo) && (!x[2] || fine(hi)) ? lo : null, max: x && x[2] && fine(hi) ? hi : null, cur,
        per: /每件|一件|單件|單價|\/\s*件|per\s+(?:piece|pc|unit|garment|tee|shirt|polo|hoodie)|\/\s*(?:pcs?|piece|unit)\b|\beach\b|apiece|unit\s+(?:price|cost)/i.test(s) ? 'unit' : /每套|\/\s*套|per\s+set/i.test(s) ? 'set' : /總預算|總價|總金額|總共|total|overall/i.test(s) ? 'total' : '',
        upper: /以內|以下|之內|不超過|最多|上限|內(?![含容])|under|below|max|up\s+to|within|no\s+more\s+than|less\s+than|not\s+exceed/i.test(s), approx: /約|大概|左右|上下|around|about|approx|roughly|~/i.test(s) };
    }
    const std = [...new Set((t.match(/(?:CNS|ISO|AATCC|ASTM|JIS)\s*[A-Z]?\s*\d+(?:[-–]\w+)?/gi) || []).map(s => s.replace(/\s+/g, ' ').toUpperCase()))].filter(s => !/^ISO (?:9001|14001|45001)/.test(s)); // 管理系統認證不是檢驗標準
    if ((c = first(RX.test)) || std.length) f.test = { std, text: c ? show(c, RX.test) : std.join(', ') };
    else if ((c = firstNeg(RX.test))) f.test = { none: true, std: [], text: c.t };
    if (RX.anyOrigin.test(t)) { c = C.find(x => RX.anyOrigin.test(x.full)); f.origin = { any: true, taiwan: false, text: c ? c.t : '' }; }
    else if ((c = firstAny(RX.origin))) {
      const tw = [...c.full.matchAll(G(RX.taiwan))], twYes = tw.some(x => ques(c) || !negAt(c.full, x.index, x.index + x[0].length));
      const ab = [...c.full.matchAll(G(RX.abroad))], abYes = ab.some(x => ques(c) || !negAt(c.full, x.index, x.index + x[0].length));
      // 台灣製、或「不得為大陸地區製品」：對得上；指定其他產地：請業務確認；「不一定要台灣製」：沒有限制
      const okToo = !ques(c) && /is\s+(?:also\s+)?(?:fine|ok(?:ay)?|acceptable)|acceptable|也可以?|亦可|都可以?|皆可|也行|無妨/i.test(c.full); // 「越南製也可以」是不限制，不是指定
      f.origin = { taiwan: twYes && !abYes && !okToo, abroad: abYes && !okToo, any: okToo || (!twYes && !abYes && tw.length > 0), notAbroad: !abYes && ab.length > 0, text: show(c, RX.origin) };
    }
    if ((c = firstAny(RX.pack))) f.pack = { text: show(c, RX.pack) };
    if ((c = first(RX.cert))) f.cert = { text: show(c, RX.cert) }; // 公司沒有公開認證標章：一律由業務確認
    /* 年限：近 N 年、N 個月內、某年以後 */
    const windowOf = s => {
      let x;
      for (const re of [new RegExp('(?:近|最近|過去)\\s*(' + NUMX + ')\\s*(年|個月)', 'i'), new RegExp(LB + '(' + NUMX + ')\\s*(年|個月)(?:內|以內|之內)', 'i'), new RegExp('(?:past|last|previous|within|recent)\\s+(?:the\\s+)?(?:past\\s+|last\\s+)?(\\d+|' + N_WD + ')\\s+(years?|months?)', 'i')])
        if ((x = s.match(re)) && numOr(x[1]) > 0) return isFinite(parseNum(x[1])) ? { n: numOr(x[1]), unit: /月|month/i.test(x[2]) ? 'month' : 'year' } : null; // 「近兩三年」不猜
      if (/半年內|近半年|past\s+six\s+months|last\s+half\s+year/i.test(s)) return { n: 6, unit: 'month' };
      if (/(?:past|last|previous)\s+decade|近十年/i.test(s)) return { n: 10, unit: 'year' };
      return null;
    };
    const sinceOf = s => {
      let x;
      if ((x = s.match(/(?:民國\s*)?(?<!\d)(20\d\d|1\d\d)\s*年\s*(?:(\d{1,2})\s*月\s*(?:(\d{1,2})\s*[日號])?)?\s*(?:以後|之後|以來|起|迄今|至今)/))) { const y = +x[1] < 1911 ? +x[1] + 1911 : +x[1]; return new Date(y, x[2] ? x[2] - 1 : 0, x[3] ? +x[3] : 1); }
      if ((x = s.match(/\b(?:since|after|from)\s+(?:\w+\s+){0,2}?(20\d\d)\b/i))) { const d = findDates(s, now).find(o => o.raw.includes(x[1]) && o.prec === 'day'); return d ? d.date : new Date(+x[1], 0, 1); }
      return null;
    };
    const fuzzyWin = s => /(?:近|最近|過去|以內|年內|個月內|past|last|recent|within|since|以後|之後|迄今|至今)/i.test(s) && /年|月|year|month|decade/i.test(s);
    if ((c = first(RX.audit))) { const w = windowOf(c.full); f.audit = { text: c.t.replace(/[?？]\s*$/, ''), years: w && w.unit === 'year' ? w.n : null, win: w }; }

    /* ---- 實績要求與年限：有投標截止日就從截止日往回算，沒有才用今天 ---- */
    if ((c = first(RX.record))) {
      const w = windowOf(c.full), since = w ? null : sinceOf(c.full);
      const my = c.full.match(new RegExp('(' + NUMX + ')\\s*年(?:以上|\\+)', 'i')) || c.full.match(new RegExp('(?:at\\s+least|minimum(?:\\s+of)?|over|more\\s+than)\\s+(\\d+|' + N_WD + ')\\s+years', 'i')) || c.full.match(new RegExp('(\\d+|' + N_WD + ')\\s*\\+?\\s*years?[\'’]?\\s+(?:of\\s+)?(?:\\w+\\s+)?experience', 'i'));
      const minYears = !w && my && numOr(my[1]) > 0 ? numOr(my[1]) : null;
      f.record = { years: w && w.unit === 'year' ? w.n : null, win: w, since: since ? fmt(since) : null, minYears, unclear: !w && !since && !minYears && fuzzyWin(c.full), text: c.t.replace(/[?？]\s*$/, ''), audits: RX.audit.test(c.full) };
    }
    const base = bid ? bid.d.date : now;
    const back = w => { if (!w) return null; const d = new Date(base); if (w.unit === 'month') d.setMonth(d.getMonth() - w.n); else d.setFullYear(d.getFullYear() - w.n); return d; };
    const rWin = f.record && f.record.win, cutoff = f.record && f.record.since ? new Date(f.record.since) : back(rWin);
    const aWin = (f.audit && f.audit.win) || (f.record && f.record.audits && rWin) || null, aCut = back(aWin);
    r.base = { kind: bid ? 'bid' : 'today', date: fmt(base) };
    r.years = f.record ? f.record.years : null; r.win = rWin || null; r.cutoff = cutoff ? fmt(cutoff) : null;
    r.auditYears = aWin && aWin.unit === 'year' ? aWin.n : null; r.auditWin = aWin; r.auditCutoff = aCut ? fmt(aCut) : null;
    r.founded = FOUNDED; r.age = now.getFullYear() - FOUNDED;
    r.records = RECORDS.map(x => ({
      id: x.id, type: x.type, y: x.y, m: x.m,
      status: x.type === 'delivery' ? recordStatus(x, cutoff) : recordStatus(x, aCut),
      similar: !!(f.item && x.item && (x.item === f.item.key || (f.item.multi || []).includes(x.item)))
    }));

    r.kind = isGov ? 'gov' : 'brand';
    r.others = C.filter(x => RX.other.test(x.full)).length;

    /* ---- 對照：只列有公開依據的項目 ---- */
    const main = ['sport', 'casual', 'polo', 'knit'], pr = f.print;
    const printOn = !!(pr && !pr.none && !pr.exclOnly && (pr.methods.length || pr.generic || pr.other.includes('special') || !pr.other.length));
    const offLine = !!(f.item && f.item.key === 'other'); // 不在產品線內的品名：工序不亮，品項由業務確認
    const match = [];
    if (f.item) match.push(f.item.multi ? { k: 'item', s: f.item.multi.every(k => main.includes(k)) ? 'ok' : f.item.multi.includes('other') ? 'ask' : 'ref', keys: f.item.multi, names: f.item.names || [] } : offLine ? { k: 'item', s: 'ask', key: 'other', names: f.item.names || [] } : { k: 'item', s: main.includes(f.item.key) ? 'ok' : 'ref', key: f.item.key });
    const qOk = f.qty && !f.qty.unclear, per = qOk ? { year: 1, quarter: 4, month: 12, week: 52 }[f.qty.period] || 1 : 1, top = qOk ? (f.qty.max || f.qty.n) * per : 0;
    if (qOk && !(offLine && top <= CAPACITY)) match.push({ k: 'cap', s: top <= CAPACITY ? 'ok' : 'ask', share: top / CAPACITY, top });
    if (printOn && !offLine) match.push({ k: 'print', s: 'ok', methods: pr.methods });
    if (pr && !pr.none && pr.other.length) match.push({ k: 'deco', s: 'ask', other: pr.other });
    if (f.origin && f.origin.abroad) match.push({ k: 'origin', s: 'ask' });
    else if (f.origin && (f.origin.taiwan || f.origin.notAbroad)) match.push({ k: 'origin', s: 'ok' });
    if (f.pack && !offLine) match.push({ k: 'pack', s: 'ok' });
    if (f.audit) match.push({ k: 'audit', s: 'ok', years: r.auditYears, win: aWin, inside: r.records.filter(x => x.type === 'audit' && x.status !== 'out').map(x => x.id), out: r.records.filter(x => x.type === 'audit' && x.status === 'out').map(x => x.id) });
    r.match = match;
    /* 需要業務確認後回覆：規格有要求，但公司沒有公開對應資料 */
    const ask = [];
    if (offLine || (f.item && f.item.multi && f.item.multi.includes('other'))) ask.push('item');
    if (pr && !pr.none && pr.other.length) ask.push('deco:' + pr.other.join(','));
    if (f.fabric) ask.push('fabric');
    if (f.test && !f.test.none) ask.push('test');
    if (f.sample && !f.sample.none) ask.push('sample');
    if (f.due && f.due.kind !== 'amb') ask.push('due');
    if (qOk && top > CAPACITY) ask.push('cap');
    if (f.budget) ask.push('price');
    if (f.origin && f.origin.abroad) ask.push('origin');
    if (f.cert) ask.push('cert');
    r.ask = ask;
    r.thin = !r.empty && !Object.keys(f).length; // 有字，但沒有任何讀得出來的規格
    r.steps = r.empty || r.thin ? null : offLine ? { cut: false, print: false, sew: false, pack: false } : { cut: true, print: printOn, sew: true, pack: true };
    r.offLine = offLine;

    const need = ['item', 'qty', 'fabric', 'print', 'sizes', 'due', 'pack'];
    r.missing = need.filter(k => !f[k] || (k === 'due' && f.due.kind === 'amb') || (k === 'qty' && (f.qty.unclear || f.qty.upper)) || (k === 'print' && (f.print.alt || f.print.unsure || f.print.exclOnly)));
    r.total = need.length; r.done = r.total - r.missing.length;
    return r;
  }

  /* 帶入詢價單的四個欄位：只帶讀得準的值；讀不準的回傳空字串，表單留空 */
  function formValues(r, en) {
    const f = r.f || {}, p = f.print, d = f.due, q = f.qty;
    const iso = x => { const [y, m, dd] = x.split('/'); return `${y}-${m.padStart(2, '0')}-${dd.padStart(2, '0')}`; };
    return {
      item: !f.item || f.item.multi ? '' : f.item.key === 'jacket' ? 'other' : f.item.key,
      qty: !q || q.unclear || q.upper ? '' : q.max ? `${q.n}-${q.max}` : String(q.n),
      due: !d || d.kind === 'amb' ? '' : d.kind === 'day' && !d.assumed && d.from ? (en ? `${iso(d.from)} to ${iso(d.date)}` : `${d.from}–${d.date}`) : d.kind === 'day' && !d.assumed ? (en ? iso(d.date) : d.date) : d.kind === 'asap' ? (en ? 'As soon as possible' : '盡快') : d.value || '',
      print: !p || p.alt || p.unsure || p.exclOnly ? '' : p.none ? 'none' : p.methods.length + (p.other.length ? 1 : 0) > 1 ? 'mix' : p.methods[0] || (p.other.length ? 'other' : '')
    };
  }

  const api = { formValues, parseNum, parseQty, pairNum, rangeNum, cnNum: parseNum, parseSpec, recordStatus, fmt, findDates, findDur, sentences, RECORDS, CAPACITY };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YP = api;
})(this);
