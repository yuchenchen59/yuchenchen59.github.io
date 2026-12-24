/* 純函式：把一段中文或英文的需求描述拆成開發單欄位。瀏覽器與 Node 都能跑，測試見 parse.test.js
   原則：要嘛讀對，要嘛標成還缺並追問，不給看似肯定的錯誤值。
   1. 先找出否定與不確定的說法（不要、不印、不是、no、not、without、maybe…）和它們的作用範圍，遮掉之後才讀各欄位。
   2. 日期只說到月份就只記月份；泛稱（衣服、球衣）標成假設；兩個選項還沒決定就列入追問。
   3. 已經讀到的不再追問。 */
(function (root) {
  /* ---------- 數字：300、三百五、1萬2千、3千5百、1.2 萬、12k、two thousand ---------- */
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const EW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const EMUL = { thousand: 1e3, k: 1e3, million: 1e6, mil: 1e6, mn: 1e6 };
  function enNum(s) {
    const tk = String(s).toLowerCase().replace(/,/g, '').split(/[\s-]+/).filter(x => x && x !== 'and');
    let total = 0, cur = 0, seen = false;
    for (const w of tk) {
      if (/^\d+(\.\d+)?$/.test(w)) cur += +w;
      else if (w in EW) cur += EW[w];
      else if (w === 'hundred') cur = (cur || 1) * 100;
      else if (w === 'dozen') cur = (cur || 1) * 12;
      else if (w in EMUL) { total += (cur || 1) * EMUL[w]; cur = 0; }
      else return NaN;
      seen = true;
    }
    return seen ? Math.round((total + cur) * 100) / 100 : NaN;
  }
  function cnNum(s) {
    s = String(s).replace(/[,，\s]/g, '');
    let m;
    if (!s) return NaN;
    if (/^\d+(\.\d+)?$/.test(s)) return +s;
    if ((m = s.match(/^(\d+(?:\.\d+)?)(k|thousand|million|mil|mn|hundred|dozen)$/i))) return Math.round(m[1] * ({ hundred: 100, dozen: 12 }[m[2].toLowerCase()] || EMUL[m[2].toLowerCase()]));
    if (/^[a-z-]+$/i.test(s)) return enNum(s.replace(/([a-z])(?=hundred|thousand|million|dozen)/gi, '$1 '));
    const tk = s.match(/\d+(?:\.\d+)?|./g);
    let total = 0, sec = 0, n = null, last = 1, zero = false;
    for (const c of tk) {
      if (/^\d/.test(c)) { if (n !== null) return NaN; n = +c; }
      else if (c === '零' || c === '〇') { if (n !== null) return NaN; zero = true; }
      else if (c in CN) { if (n !== null) return NaN; n = CN[c]; } // 「兩三百」這種連寫是範圍，不在這裡猜
      else if ('十百千'.includes(c)) {
        const u = { 十: 10, 百: 100, 千: 1000 }[c];
        if (n === null) { if (u !== 10) return NaN; n = 1; }
        sec += n * u; n = null; last = u;
      }
      else if (c === '萬' || c === '億') { const u = c === '萬' ? 1e4 : 1e8; if (n === null && !sec) return NaN; total += (sec + (n || 0)) * u; sec = 0; n = null; last = u; }
      else return NaN;
    }
    if (n !== null) { if (last >= 100 && !zero && Number.isInteger(n) && n > 0 && n < 10) n = n * last / 10; sec += n; } // 三百五 = 350、1萬2 = 12000
    return Math.round(total + sec);
  }
  const ZD = '一二兩三四五六七八九十百千萬零〇';
  const NUM = '(?:\\d[\\d,]*(?:\\.\\d+)?(?:\\s?[kK](?![a-zA-Z])|\\s?[百千萬億](?:(?![一1]\\s?[件套個])[\\d' + ZD + '])*)?|[' + ZD + ']+(?:\\d+[百千]?)?)';
  const EWORD = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|dozen';
  // 英文數字：two thousand five hundred、a dozen、1.2 million、12 thousand
  const WNUM = '(?:(?:an?|\\d[\\d,]*(?:\\.\\d+)?)\\s+)?(?:' + EWORD + ')(?:(?:\\s+and\\s+|[\\s-]+)(?:' + EWORD + '))*';
  const ENUM = '(?:\\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
  const MD = '(?:\\d{1,2}|[一二三四五六七八九十]{1,3})';
  const MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  const MNAME = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monIdx = s => 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(s.slice(0, 3).toLowerCase()) / 3 + 1;
  const DAY = 864e5;
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const fmt = d => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const eom = (y, m) => new Date(y, m + 1, 0); // m 從 0 起算，可以超過 11
  const addMonths = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth() + n, 1); return new Date(x.getFullYear(), x.getMonth(), Math.min(d.getDate(), eom(x.getFullYear(), x.getMonth()).getDate())); };
  const after = '(?:[日號号]|(?=\\s*(?:之?前|以前|交|要|出貨|到貨|左右|截止|[,，。、;；)）]|$)))';

  /* ---------- 交期 ----------
     回傳 { k:'day', d, ex（有寫年份）, roc } ｜ { k:'month', y, m, part } ｜ { k:'vague', zh, en } ｜ null */
  function findDue(t, now) {
    now = day0(now || new Date());
    const Y = now.getFullYear(), M = now.getMonth(), c = [], cjk = /[\u4e00-\u9fff]/.test(t);
    const add = (m, o) => c.push(Object.assign({ i: m.index, n: m[0].length }, o));
    const each = (re, f) => { for (const m of t.matchAll(re)) f(m); };
    const ok = (y, mo, d) => mo >= 1 && mo <= 12 && d >= 1 && d <= eom(y, mo - 1).getDate();
    const yr = (ad, roc, rel) => ad ? { y: +ad } : roc ? { y: +roc + 1911, roc: +roc } : rel ? { y: Y + { 今年: 0, 明年: 1, 後年: 2 }[rel] } : null;
    const day = (m, y, mo, d) => {
      mo = cnNum(mo); d = cnNum(d);
      if (y) { if (ok(y.y, mo, d)) add(m, { k: 'day', d: new Date(y.y, mo - 1, d), ex: 1, roc: y.roc }); return; }
      let dt = ok(Y, mo, d) ? new Date(Y, mo - 1, d) : null, rolled;
      // 沒寫年份、今年的這一天剛過不久：先以明年計，但要請客人確認
      if (!dt || dt < now) { if (dt && now - dt <= 62 * DAY) rolled = `${mo}/${d}`; dt = ok(Y + 1, mo, d) ? new Date(Y + 1, mo - 1, d) : null; }
      if (dt) add(m, { k: 'day', d: dt, rolled });
    };
    const month = (m, y, mo, part) => {
      mo = cnNum(mo); if (!(mo >= 1 && mo <= 12)) return;
      const yy = y ? y.y : mo - 1 < M ? Y + 1 : Y, rolled = !y && mo - 1 < M && M - (mo - 1) <= 2 ? `${mo} 月` : undefined;
      if (part === 'end') add(m, { k: 'day', d: eom(yy, mo - 1), ex: y ? 1 : 0, roc: y && y.roc, rolled });
      else add(m, { k: 'month', y: yy, m: mo, part, ex: y ? 1 : 0, roc: y && y.roc, rolled });
    };
    const PART = { 底: 'end', 末: 'end', 初: 'early', 上旬: 'early', 中: 'mid', 中旬: 'mid', 下旬: 'late' };
    const EPART = { end: 'end', close: 'end', beginning: 'early', start: 'early', early: 'early', middle: 'mid', mid: 'mid', late: 'late' };

    // 2027/3/15、2027-03-15、116.3.15（民國）
    each(/(?<![\d\/.\-])(?:(20\d\d)|(?:民國\s*)?(1[0-4]\d))\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?![\d\/])/g, m => day(m, yr(m[1], m[2]), m[3], m[4]));
    // 5/31/2027 或 31/5/2027：兩個數字都不超過 12 時分不出月日，不猜
    each(/(?<![\d\/])(\d{1,2})\/(\d{1,2})\/(20\d\d)(?!\d)/g, m => {
      const a = +m[1], b = +m[2];
      if (a > 12 && b <= 12) day(m, { y: +m[3] }, b, a); else if (b > 12 || a === b) day(m, { y: +m[3] }, a, b);
      else add(m, { k: 'vague', zh: `${m[0]}（月、日的順序待確認）`, en: `${m[0]} (day/month order to confirm)` });
    });
    // 明年 4 月底、6 月 30 日、115 年 6 月 30 日、三月十五號、明年3月
    each(new RegExp('(?:(20\\d\\d)\\s*年|(?:民國\\s*)?(1[0-4]\\d)\\s*年|(今年|明年|後年))?\\s*的?\\s*(?<![\\d.])(' + MD + ')\\s*月\\s*份?\\s*的?\\s*(?:(' + MD + ')\\s*' + after + '|(底|末|初|上旬|中旬|下旬|中))?', 'g'), m => {
      const y = yr(m[1], m[2], m[3]);
      if (m[5]) day(m, y, m[4], m[5]); else month(m, y, m[4], PART[m[6]]);
    });
    // 3/15、12/5（沒有年份就取下一個還沒到的那一天）
    each(/(?<![\d\/.\-$])(\d{1,2})\s*\/\s*(\d{1,2})(?![\d\/]|\s*(?:吋|寸|inch|"|碼|袖|分))/g, m => {
      const a = +m[1], b = +m[2];
      if (a > 12 && b <= 12) day(m, null, b, a);
      else if (!cjk && a <= 12 && b <= 12 && a !== b) add(m, { k: 'vague', zh: `${m[0]}（月、日的順序待確認）`, en: `${m[0]} (day/month order to confirm)` }); // 英文的 3/4 可能是三月四日，也可能是四月三日
      else day(m, null, a, b);
    });
    // 下個月15號、下個月底、這個月底、下個月
    each(new RegExp('(下下個?月|下個?月|次月|這個?月|本月|當月)\\s*的?\\s*(?:(' + MD + ')\\s*' + after + '|(底|末|初|上旬|中旬|下旬|中))?', 'g'), m => {
      const off = /下下/.test(m[1]) ? 2 : /下|次/.test(m[1]) ? 1 : 0, f = new Date(Y, M + off, 1), y = { y: f.getFullYear() };
      if (m[2]) day(m, y, f.getMonth() + 1, m[2]); else month(m, y, f.getMonth() + 1, PART[m[3]]);
    });
    each(/(?<![\d一二三四五六七八九十個下本這當次份] ?)月底/g, m => add(m, { k: 'day', d: eom(Y, M) }));
    each(/(?:(20\d\d)|(?:民國\s*)?(1[0-4]\d))\s*年\s*年?[底末]|(今年|明年|後年)?\s*(?:年底|年末)|(今年|明年|後年)底/g, m => { const y = yr(m[1], m[2], m[3] || m[4]); add(m, { k: 'day', d: new Date(y ? y.y : Y, 11, 31), ex: y ? 1 : 0, roc: y && y.roc }); });
    each(/明天|明日|後天|大後天/g, m => add(m, { k: 'day', d: new Date(+now + ({ 明天: 1, 明日: 1, 後天: 2, 大後天: 3 }[m[0]]) * DAY) }));
    each(/\btomorrow\b/gi, m => add(m, { k: 'day', d: new Date(+now + DAY) }));
    each(/(今年|明年|後年)(?:年?初|年?中|上半年|下半年)/g, m => add(m, { k: 'vague', zh: `${m[0]}（需要確切日期）`, en: `${m[0]} (exact date needed)` }));
    // 兩個月後、三週內、10 天後、半年後
    each(new RegExp('(?:(半個月)|(半年)|(' + NUM + ')\\s*個\\s*半\\s*月|(' + NUM + ')\\s*(個月|個?禮拜|個?星期|週|周|天|日|年))\\s*(後|之後|以後|內|之內|以內|左右)?', 'g'), m => {
      if (!m[6] && !/^\s*(?:就|要|交|出貨|拿|到貨|完成|做好)/.test(t.slice(m.index + m[0].length))) return;
      // 「下單後 30 天」是從下單起算，不是從今天
      if (/(?:下單|下訂|訂單確認|確認|付訂|付款|打樣|簽約|收到訂金|樣品確認)之?後\s*$/.test(t.slice(Math.max(0, m.index - 8), m.index))) return add(m, { k: 'vague', zh: `下單後 ${m[0].trim()}（從下單起算，還需要確切日期）`, en: 'Counted from order confirmation (exact date needed)' });
      const n = cnNum(m[3] || m[4] || 0), u = m[5] || '';
      let d;
      if (m[1]) d = new Date(+now + 15 * DAY); else if (m[2]) d = addMonths(now, 6);
      else if (m[3]) d = new Date(+addMonths(now, n) + 15 * DAY);
      else if (!(n > 0) || n > (u === '年' ? 3 : u === '個月' ? 36 : /[天日]/.test(u) ? 400 : 60)) return;
      else if (u === '個月') d = addMonths(now, n); else if (u === '年') d = addMonths(now, 12 * n);
      else d = new Date(+now + n * (/[天日]/.test(u) ? 1 : 7) * DAY);
      add(m, { k: 'day', d });
    });
    each(new RegExp('\\b(?:in|within)\\s+(?:about\\s+|around\\s+|the next\\s+)?(' + ENUM + ')\\s*(day|week|month)s?\\b|\\b(' + ENUM + ')\\s*(day|week|month)s?\\s+(?:from (?:now|today)|later|lead[- ]?time|turnaround)\\b', 'gi'), m => {
      const n = cnNum(m[1] || m[3]), u = (m[2] || m[4]).toLowerCase();
      if (/lead|turnaround/i.test(m[0]) || /^\s*(?:after|from|of)\s+(?:the\s+)?(?:order|po\b|approval|deposit|sample|confirmation|payment|sign)/i.test(t.slice(m.index + m[0].length))) return add(m, { k: 'vague', zh: `${m[0]}（從下單起算，還需要確切日期）`, en: `${m[0][0].toUpperCase() + m[0].slice(1)}, counted from order (exact date needed)` });
      if (n > 0) add(m, { k: 'day', d: u === 'month' ? addMonths(now, n) : new Date(+now + n * (u === 'week' ? 7 : 1) * DAY) });
    });
    // 下週五、這週三、星期五
    each(/(?:下下|下|這|本)個?(?:週|周|星期|禮拜)(?![一二三四五六日天])/g, m => add(m, { k: 'vague', zh: `${m[0]}（需要確切日期）`, en: 'Week only (exact date needed)' }));
    each(/\b(?:(?:end|start|beginning|middle) of )?(?:next|this) week\b/gi, m => add(m, { k: 'vague', zh: `${m[0]}（需要確切日期）`, en: `${m[0][0].toUpperCase() + m[0].slice(1)} (exact date needed)` }));
    each(/(下下|下|這|本)?個?(?:週|周|星期|禮拜)([一二三四五六日天])/g, m => {
      const wd = '一二三四五六日天'.indexOf(m[2]) + 1, w = wd > 7 ? 7 : wd, today = now.getDay() || 7;
      let d = new Date(+now + (w - today + 7 * (m[1] === '下下' ? 2 : m[1] === '下' ? 1 : 0)) * DAY);
      if (!m[1] && d < now) d = new Date(+d + 7 * DAY);
      add(m, { k: 'day', d, ex: 1 });
    });
    each(/\b(next|this|by|on|before)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thur?s?|fri|sat)\b/gi, m => {
      if (/next/i.test(m[1])) return add(m, { k: 'vague', zh: `${m[0]}（需要確切日期）`, en: `${m[0]} (exact date needed)` });
      const w = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(m[2].slice(0, 3).toLowerCase());
      add(m, { k: 'day', d: new Date(+now + ((w - now.getDay() + 7) % 7) * DAY) });
    });
    // May 31、end of May、mid-June、by May、31 May 2027
    each(new RegExp('\\b(?:(?:the\\s+)?(end|close|beginning|start|middle)\\s+of\\s+|(early|mid|late)[- ]?\\s*)?(' + MON + ')\\b\\.?(?:\\s+(\\d{1,2})(?:st|nd|rd|th)?(?![\\d:]|\\s*(?:pcs|pieces|units|sets|k\\b|x\\b)))?(?:,?\\s*(20\\d\\d))?', 'gi'), m => {
      const y = m[5] ? { y: +m[5] } : null, mo = monIdx(m[3]), part = EPART[(m[1] || m[2] || '').toLowerCase()];
      if (m[4] && !part) return day(m, y, mo, m[4]);
      if (m[4]) return; // "end of May 31" 之類不合理的寫法
      if (!part && !y && !/\b(?:in|by|before|for|during|until|till|of|delivery|delivered|due|ship(?:ped|ping)?)\s+(?:the\s+)?$/i.test(t.slice(Math.max(0, m.index - 14), m.index))) return;
      if (/^may$/.test(m[3]) && !part && !y && !/\b(?:in|by|before|until|till|during)\s+$/i.test(t.slice(Math.max(0, m.index - 8), m.index))) return; // 助動詞 may
      month(m, y, mo, part);
    });
    each(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(' + MON + ')\\b\\.?(?:,?\\s*(20\\d\\d))?', 'gi'), m => {
      if (m[2] === 'may' && !m[3] && !/\b(?:by|on|before|until|till|the)\s+$/i.test(t.slice(Math.max(0, m.index - 8), m.index))) return;
      day(m, m[3] ? { y: +m[3] } : null, monIdx(m[2]), m[1]);
    });
    each(/\b(?:(?:the\s+)?(end|beginning|start|middle)\s+of\s+)?(next|this)\s+month\b/gi, m => { const f = new Date(Y, M + (/next/i.test(m[2]) ? 1 : 0), 1); month(m, { y: f.getFullYear() }, f.getMonth() + 1, EPART[(m[1] || '').toLowerCase()]); });
    each(/\bend\s+of\s+(?:the\s+)?month\b|\bmonth[- ]end\b/gi, m => add(m, { k: 'day', d: eom(Y, M) }));
    each(/\b(?:end\s+of\s+(?:the\s+|this\s+)?(next\s+)?year|year[- ]end|EOY)\b/gi, m => add(m, { k: 'day', d: new Date(Y + (m[1] ? 1 : 0), 11, 31) }));
    each(/\bQ([1-4])\b(?:\s*(20\d\d))?/g, m => add(m, { k: 'vague', zh: `${m[0]}（需要確切日期）`, en: `${m[0]} (exact date needed)` }));
    // 只有說法、沒有日期
    each(/(?:盡快|儘快|越快越好|愈快愈好|急件|很急|趕件)/g, m => add(m, { k: 'vague', zh: `「${m[0]}」，還需要確切日期`, en: 'As soon as possible (exact date needed)' }));
    each(/不急|不趕|不用趕|沒有很急|慢慢來|\b(?:no (?:rush|hurry)|not (?:urgent|in a (?:rush|hurry))|whenever (?:is )?(?:convenient|you can|possible)|no (?:fixed |hard )?deadline)\b/gi, m => add(m, { k: 'vague', zh: '不趕時間，還需要確切日期', en: 'No rush (exact date needed)' }));
    each(/(?<!no |not )\b(?:ASAP|as soon as possible|urgent(?:ly)?|rush(?: order)?)\b/gi, m => add(m, { k: 'vague', zh: '盡快，還需要確切日期', en: 'As soon as possible (exact date needed)' }));
    each(/(?:農曆年|過年|春節|農曆新年|中秋節?|端午節?|聖誕節?|暑假|寒假|開學|校慶|運動會|尾牙|春酒|年會|比賽|賽事|開幕|展覽|展會|開賽|球季|活動)(?:之前|以前|前|當天|之後|以後|過後|後)/g, m => add(m, { k: 'vague', zh: `「${m[0]}」，還需要確切日期`, en: 'Around a named event (exact date needed)' }));
    each(/(?<![今明後去前每半\d一二兩三四五六七八九十曆])年(?:前|後)(?![\u4e00-\u9fff]{0,1}[年月])/g, m => add(m, { k: 'vague', zh: `「${m[0]}」，還需要確切日期`, en: 'Around the Lunar New Year (exact date needed)' }));
    each(/\b(?:before|after|by|for|in time for)\s+(?:chinese new year|lunar new year|cny|christmas|xmas|easter|thanksgiving|the (?:event|race|season|launch|show|tournament|holidays?))\b/gi, m => add(m, { k: 'vague', zh: `${m[0]}（需要確切日期）`, en: `${m[0][0].toUpperCase() + m[0].slice(1)} (exact date needed)` }));

    // 重疊的只留最前面、最長的；再挑最像「交貨期限」的那一個
    c.sort((a, b) => a.i - b.i || b.n - a.n);
    const kept = []; let end = -1;
    for (const x of c) if (x.i >= end) { kept.push(x); end = x.i + x.n; }
    kept.forEach((x, k) => { const y = kept[k + 1]; if (y && x.k === 'day' && y.k === 'day' && y.d > x.d && /^\s*(?:到|至|~|-|–|—|to|and|或)\s*$/i.test(t.slice(x.i + x.n, y.i))) { x.to = y.d; y.skip = 1; } });
    let best = null;
    for (const x of kept) {
      if (x.skip) continue;
      const af = t.slice(x.i + x.n, x.i + x.n + 6), bf = t.slice(Math.max(0, x.i - 12), x.i);
      // 投標或報價的截止日、實績與驗廠的年限，都不是交貨日
      const sent = t.slice(Math.max(0, x.i - 48), x.i).split(/[.。；;!?！？\n]\s/).pop();
      if (/(?:投標|截標|開標|領標|報價截止|收件截止|\bbids?\b|\btenders?\b|\bRF[QP]\b|\bquot(?:e|ation)s?\b|\bproposals?\b|\bsubmi\w+)[^，,]*$/i.test(sent) && !/(?:交貨|交期|出貨|到貨|deliver\w*|ship\w*|in[- ]hand)[^，,]*$/i.test(sent)) continue;
      if (/^\s*(?:內|以內|以後|以來|之後|起)?\s*[之的]?\s*[\u4e00-\u9fff]{0,4}(?:實績|紀錄|記錄|經驗|驗廠|報告|證明|案例)/.test(t.slice(x.i + x.n, x.i + x.n + 14)) || /(?:近|最近|過去|\bpast|\blast|\bsince|\bprevious)\s*$/i.test(bf)) continue;
      x.s = (x.k === 'vague' ? -5 : 0) + (/^\s*(?:之?前|以前|要|交|出貨|到貨|拿到|完成|截止|以內|內)/.test(af) ? 2 : 0)
        + (/(?:交期|交貨|出貨|到貨|最晚|最慢|最遲|期限|deliver\w*|\bby|before|due|in[- ]hand|ship\w*|deadline|需要|拿到|until|till)\s*(?:是|為|在|:|：|on|by|the)?\s*$/i.test(bf) ? 2 : 0)
        - (/^\s*(?:打樣|看樣|開會|下單|開始|確認|付款)/.test(af) ? 2 : 0);
      if (!best || x.s > best.s) best = x;
    }
    return best;
  }
  // 舊介面：只在讀得到確切日期時回傳 Date
  function dueDate(t, now) { const x = findDue(String(t), now); return x && x.k === 'day' ? x.d : null; }

  /* ---------- 否定與不確定 ----------
     negate(t) 找出否定詞（不要、不用、不印、不是、沒有、no、not、without、don't…）與不確定的說法（可能、還沒決定、maybe、TBD…），
     算出各自的作用範圍：往後到這一句結束，遇到「要、改、用、只、但、but、just、please…」這類轉折就停；
     「背面不印」「刺繡不要」「back: none」這種寫在後面的，往前只作用在緊鄰的那個詞。
     回傳 pos（範圍內的字換成佔位符，之後所有欄位只讀 pos，所以同一句裡另外寫的肯定說法會被採用）、
     neg（只留下被否定的字，用來列出「已排除」）、spans（每一段否定的原文）。 */
  const X = '\u0001', HARD = '，,。；;！!？?\n()（）【】[]「」:：\u0002';
  const ZPOS = '左右兩?袖子?|兩邊的?袖子?|雙袖|兩袖|[左右]邊?(?:袖子?|手?臂|前?胸口?|大?腿|褲管|褲腳)|袖子|袖口|手臂|正反兩?面|前後兩?面|雙面|兩面|正面|前面|前片|前身|背面|背後|後背|後面|後片|背部|背上|胸前|胸口|前胸|後領|後頸|下擺|衣襬|褲管|褲腳|帽子上?|口袋|領口|肩膀?|側邊';
  const EPOS = '(?:(?:left|right|both|upper|lower|centre|center|front|back)\\s+)?(?:chest|sleeves?|arms?|back|front|hem|neck|nape|legs?|thighs?|hood|pocket|shoulders?|reverse|rear)(?:\\s+(?:side|panel))?';
  const ZKW = '(?:數位)?熱?[昇升][華华](?:轉印)?|網[版板]印?刷?|網印|絹[印版]|絲印|(?:數位)?直噴|熱?轉印|燙印|燙畫|刺繡|電繡|繡花|印花|印刷|印字|logo|標誌|商標|圖案|號碼|背號|姓名|名字|滿版|全版|[深淺]?[白黑紅藍黃綠灰橘橙紫粉金銀]色?|迷彩|卡其色?|顏色|底色|布料|純棉|全棉|棉質|聚酯纖維?|尼龍|排汗|刷毛|彈性|polo\\s*[衫領]?|帽\\s*[Tt]|[Tt]\\s*恤|長袖|短袖|背心|外套|夾克|拉鍊|領子|羅紋|內裡|兒童尺寸|童裝|尺寸|交期|預算|數量';
  const EKW = 'sublimat\\w*|screen[- ]?print\\w*|dtg|embroider\\w*|heat[- ]?transfer|print(?:ing)?|logos?|pockets?|hoods?|zip(?:per)?s?|collars?|lining|' + EPOS;
  const ZAUX = '(?:再|有|用|使用|採用|印|做|加|放|繡|選|是|要|上|在|於|任何|那種|這種|出現)*';
  const ZN = '(?:並不是|而不是|不是|並非|而非|不要|不用|不需要|不必|不想要|不想|不可以|不能|不可|不准|不得|不希望|不喜歡|不考慮|不接受|不適合|不包含|不包括|不含|不帶|不附|不加|不放(?!心)|不印|不繡|不做|不選|不走|不採用?|不使用|沒有|沒(?=要|打算|想|印|繡|用|做|加|放)|無需|無須|無(?=印|圖|字樣|logo|刺繡|繡|任何)|別(?=印|用|做|加|放|繡|選|太)|免(?=印|繡|燙)|請勿|勿(?=印|用|做|加|放|繡)|避免|排除|禁止|拿掉|去掉|取消|省略|移除|刪掉)' + ZAUX;
  const ZU = '(?:不一定|不確定|不太確定|不知道|不曉得|不清楚|還沒決定|還沒確定|還沒想好|還在考慮|還在想|尚未決定|尚未確定|可能|或許|也許|說不定|(?<!不)考慮)(?:會|要|是|用|做|印|有|是否)*';
  const EN_ = "\\b(?:(?:do|does|did|is|are|was|were|will|would|should|could|can|must|has|have)(?:n['’]?t|\\s+not)|cannot|can['’]?t|won['’]?t|not|no|without|w\\/o|never|neither|nor|minus|excluding|except(?:\\s+for)?|skip(?:ping)?|omit(?:ting)?|avoid(?:ing)?|instead\\s+of|rather\\s+than|other\\s+than|anything\\s+but|nothing|none|remov(?:e|ing))\\b";
  const EU = "\\b(?:maybe|perhaps|possibly|might|not\\s+(?:too\\s+|so\\s+|really\\s+|yet\\s+)?(?:sure|certain)|unsure|undecided|haven['’]?t\\s+decided|still\\s+deciding|considering|thinking\\s+(?:about|of)|don['’]?t\\s+know)\\b(?:\\s+(?:if|about|whether|yet|on|between))?";
  const SWZ = new RegExp('而是|但是?|可是|然後|另外|其他|其餘|剩下|改|換|只|請|就好|即可|還是?要|(?<![需主重只還也都不必想])要(?![求緊點是麼不])|(?<![費使專軍適採套夠通食備共公信作沒有不日常實應運引])用(?![途料量品於來])|(?<![還或但可就像總都也若如算凡於倒正而不])是', 'y');
  const SWE = new RegExp("\\b(?:but|just|only|instead|rather|however|though|although|use|using|go(?:ing)?\\s+with|prefer|we|i|i['’]d|please|and\\s+(?:a|an|the|our|one|we|with|then|also|\\d)|so|because|since|unless|then|thanks?|delivery|deliver|due|qty|quantity|budget|sizes?)\\b", 'iy');
  function negate(t) {
    const n = t.length, kind = new Uint8Array(n), spans = [];
    let w = t;
    const hide = re => { w = w.replace(re, m => '\u0002'.repeat(m.length)); };
    // 不是否定的「不」：上限、期限、正反問句、慣用語
    hide(/不(?:要|能|可以?|得|會|應)?(?:超過|晚於|遲於|早於|高於|低於|少於|多於|大於|小於|超出|逾|拖過)|不到(?=\s*[\d一二兩三四五六七八九十百千萬])/g);
    hide(/要不要|用不用|能不能|可不可以?|是不是|有沒有|會不會|好不好|需不需要|行不行|印不印|做不做|對不對|差不多|不好意思|不然|不過|不錯|不少|不同|不含稅|不但|不只|不僅|不論|不管|不如|不得不|沒問題|沒關係|沒錯|無論|無所謂|無法|非常|特別|分別|個別|類別|性別|級別|識別|別的|別人|免費|以免|免運|難免|不急|不趕|不限|不拘|不織布|不鏽鋼|不對稱|不規則/g);
    hide(/\b(?:no|not)\s+(?:later|more|less|fewer|earlier|sooner)\s+than\b|\bnot\s+(?:to\s+)?exceed\w*|\bnot\s+only\b|\bno\s+(?:problem|rush|worries|idea|matter|doubt|limit|minimum|max\w*|hurry)\b|\bno\.\s*\d|\bif\s+not\b|\bwhy\s+not\b|\b(?:whether\s+)?or\s+not\b|\bnot\s+(?:bad|until|including\s+tax)\b|\bnon[- ]?(?:stop|woven)\b/gi);
    const mark = (s, e, k) => { s = Math.max(0, s); e = Math.min(n, e); if (e <= s) return; for (let i = s; i < e; i++) if (!kind[i]) kind[i] = k; if (k === 1) spans.push(t.slice(s, e)); };
    const all = (re, f) => { for (const m of w.matchAll(re)) f(m, m.index, m.index + m[0].length); };
    // 除了 X 以外都可以
    all(/除了([^，,。；;\n\u0002]{1,12}?)(?:以外|之外|外)?[，,\s]*(?:都|其他|其餘|皆|全部|通通|任何|什麼)/g, (m, i) => mark(i, i + 2 + m[1].length, 1));
    // 位置在前、否定在後：背面不印、袖子跟後面都不用、背面：無
    const zrun = k => '(?:(?:' + k + ')(?:的?(?:部分|部份|那面|那邊|這面|位置|地方|上面?))?\\s*(?:[、和與跟及或\\/]|以及|還有)?\\s*)+';
    const ZFILL = '(?:[\\s:：\\-—=→]|都|也|則|就|先|可以|可|暫時|一律|全部|通通|完全|什麼|請|是|保持|維持|的話|還)*';
    all(new RegExp(zrun(ZPOS) + ZFILL + '(?:不用印|不要印|不需要印|不必印|不能印|不可印|不印|別印|免印|不用繡|不要繡|不繡|不要放|不用放|不放|不用做|不要做|不做|不加|不用|不要|不需要|不必|留白|空白|淨空|素面|素的|素色|全素|沒有|無|×|✕|none|n\\/a)(?:任何|東西|圖案|圖|印花|印刷|印|刺繡|電繡|繡花|繡|logo|字樣?|內容|了|喔|哦|啦|囉|唷|好了|就好|即可|沒關係)*(?=\\s*(?:$|[，,。；;！!？?\\n()（）、\\u0002]|但|只|其他|其餘|而|要|請|然後|另外|\\s|[正背前後左右胸袖]))', 'gi'), (m, i, e) => {
      const bf = w.slice(Math.max(0, i - 6), i);
      // 「只印正面不印袖子」的正面是前一個動詞的受詞，不是被否定的對象
      if (/(?:只|僅|單|就)(?:要|有)?(?:印|放|繡|做)在?\s*$/.test(bf) || /(?:^|[，,。；;\s、])(?:印|放|繡)在?\s*$/.test(bf)) return;
      mark(i, e, 1);
    });
    // 其他關鍵字在前、否定或不確定在後：刺繡不要、昇華不行、顏色未定
    all(new RegExp(zrun(ZPOS + '|' + ZKW) + ZFILL + '(?:((?:的?(?:效果|品質|質感|感覺|結果))?(?:不好|不佳|不理想|不滿意|不喜歡|很差|太差|有問題|會裂|會掉色?|會龜裂|太貴|太厚|太悶|太熱|不透氣|不耐洗)|不用|不要|不需要|不必|不行|不可以|不可|不考慮|不接受|不適合|拿掉|去掉|取消|省略|移除|免)|(不一定|不確定|未定|待定|還沒決定|還沒確定|還沒想好|再說|再決定|再確認|再看看|再討論))(?:了|喔|哦|啦|囉|唷|好了)*(?=\\s*(?:$|[，,。；;！!？?\\n()（）、\\u0002]|\\s))', 'gi'), (m, i, e) => mark(i, e, m[1] ? 1 : 2));
    // 英文：back: no print、plain back、sublimation not needed、colour TBC
    const erun = EPOS + '(?:\\s*(?:and|or|&|\\/|,)\\s*' + EPOS + ')*';
    all(new RegExp('\\b' + erun + '(?:\\s+(?:is|are|stays?|remains?|to be|should be|will be|left|kept))*\\s*[:\\-–—]?\\s*(?:blank|plain|empty|clean|unprinted|none|n\\/a|nothing|no print(?:ing)?|no logos?|no artwork|not printed|without (?:any )?(?:print(?:ing)?|logos?|artwork|branding|decoration))\\b', 'gi'), (m, i, e) => mark(i, e, 1));
    all(new RegExp('\\b(?:blank|plain|unprinted|clean|empty|bare)\\s+' + erun + '\\b', 'gi'), (m, i, e) => mark(i, e, 1));
    all(new RegExp("\\b(?:" + EKW + ")(?:\\s+(?:is|are|was))?\\s*(?:\\bnot|n['’]t)\\s+(?:needed|required|necessary|wanted|an option|ok(?:ay)?|possible|acceptable|allowed|preferred)\\b", 'gi'), (m, i, e) => mark(i, e, 1));
    all(/\bnon[- ]?[a-z]+/gi, (m, i, e) => /^non[- ]?(?:stop|woven|slip)/i.test(m[0]) || mark(i, e, 1)); // non-cotton 只否定接著的那個字
    all(/\b(?:(?!pcs|pieces|units|sets|tees|polos|hoodies|shirts|jackets)[a-z-]+\s+)?(?!pcs\b|pieces\b|units\b|sets\b)[a-z-]+\s*[(:\-–—]?\s*(?:tbd|tbc|to be (?:confirmed|decided|determined|advised)|not (?:yet )?(?:confirmed|decided|finali[sz]ed|final)|undecided)\b/gi, (m, i, e) => mark(i, e, 2));
    // 自問自答：「鋪棉？不要」「padded? no」
    all(/[\u4e00-\u9fff]{1,6}\s*[？?]\s*(?:不要|不用|不需要|不必|沒有|免了?)(?![\u4e00-\u9fff]{2})/g, (m, i, e) => mark(i, e, 1));
    all(/\b[a-z-]+(?:\s+[a-z-]+)?\s*\?\s*(?:no|nope|nah|not needed|not required)\b/gi, (m, i, e) => mark(i, e, 1));
    all(/[\u4e00-\u9fff]{1,6}\s*[？?]\s*(?:不確定|不一定|還沒決定|還沒確定|還在想|再說|再看看)/g, (m, i, e) => mark(i, e, 2));
    all(/\b[a-z-]+(?:\s+[a-z-]+)?\s*\?\s*(?:not sure|unsure|maybe|tbd|tbc|undecided|not decided|don['’]?t know)\b/gi, (m, i, e) => mark(i, e, 2));
    // 往後作用的否定詞與不確定
    const at = (re, j) => { re.lastIndex = j; return re.test(w); }, slashSep = (t.match(/\//g) || []).length >= 3;
    const fwd = (i, zh, unsure) => {
      let j = i, has = false;
      for (const lim = Math.min(n, i + (zh ? 24 : 80)); j < lim; j++) {
        const c = w[j];
        if (HARD.includes(c) || (c === '.' && !/\d/.test(w[j + 1] || ''))) break;
        if (/\d/.test(c) && (has || unsure)) break;
        if (has && /[x×*]/.test(c) && /^\s*\d/.test(w.slice(j + 1))) break;
        if ('–—|•·'.includes(c) || (c === '-' && /\s/.test(w[j - 1] || '') && /\s/.test(w[j + 1] || '')) || (c === '/' && slashSep)) break;
        // 中文常用空白代替逗號：前一個字是中文、後面不是「跟、或」這類連接詞，就當成一句結束
        if (/\s/.test(c)) { if (has && zh && /[^\x00-\x7f]/.test(w[j - 1]) && !/[和與跟及或、]/.test(w[j - 1]) && !/^\s*(?:[和與跟及或、\/&]|or\b|and\b)/i.test(w.slice(j))) break; continue; }
        if (has && at(zh ? SWZ : SWE, j)) break;
        if (c === '的' && has && !/^[的\s]*(?:$|[，,。；;！!？?\n])/.test(w.slice(j + 1))) break;
        has = true;
        // 中文沒有標點一路寫下去時（不要昇華logo印左胸用網版）：否定到做法的名稱為止，後面是另一件事
        if (zh && /(?:[昇升]華|網[版板]|網印|絲印|直噴|刺繡|電繡|轉印|燙印|燙金|植絨)$/.test(w.slice(i, j + 1)) && !/^\s*(?:$|[，,。；;！!？?\n、]|的|了|印刷|印花|轉印|加工|方式|效果|還是|或者|以及|[和與跟及或也都])/.test(w.slice(j + 1))) { j++; break; }
      }
      while (j > i && /\s/.test(w[j - 1])) j--;
      return j;
    };
    const run = (src, zh, k) => all(new RegExp(src, 'gi'), (m, i, e) => { if (!kind[i]) mark(i, fwd(e, zh, k === 2), k); });
    // 正反問句「要不要連帽？」：問的那件事還沒決定，不當成客人要的（「能不能做…」是客氣的請求，不算）
    for (const m of t.matchAll(/要不要|需不需要|用不用|印不印/g)) { const e = m.index + m[0].length; if (!kind[e]) mark(e, fwd(e, true, true), 2); }
    run(ZU, true, 2); run(EU, false, 2); run(ZN, true, 1); run(EN_, false, 1);
    let pos = '', neg = '', unsure = '';
    for (let i = 0; i < n; i++) { pos += kind[i] ? X : t[i]; neg += kind[i] === 1 ? t[i] : ' '; unsure += kind[i] === 2 ? t[i] : ' '; }
    return { pos, neg, unsure, spans };
  }
  // 「不要印花」「no print」這種沒有指定位置或做法的否定，才算整件不印
  const NEGW = new RegExp(ZN + '|' + EN_, 'gi');
  const plainNo = s => /印|logo|標誌|商標|圖|print|artwork|branding|decoration|graphic/i.test(s) && !s.replace(NEGW, '').replace(/印花|印刷|印字|印|logo|標誌|商標|圖案|圖|字樣|花|任何|東西|的|print(?:ing|ed|s)?|logos?|artwork|branding|decoration|graphics?|any|at all|needed|required|necessary|please|on it|on them|whatsoever|for now|right now|yet|at this stage|currently|目前|暫時|現在|先|[\s了喔哦啦囉唷]/gi, '').length;

  /* ---------- 品項 ----------  旗標：1 = 泛稱（先假設成短袖圓領，並追問）；'long'、'short' = 只說了袖長 */
  const GARMENTS = [
    ['防寒(?:夾克|外套|大衣|衣)?|insulated(?: jackets?)?|cold[- ]weather(?: jackets?)?|winter jackets?|\\bparkas?\\b', '防寒夾克', 'Insulated jacket', 'jacket'],
    ['羽絨(?:外套|衣|夾克)?|down jackets?|puffer(?: jackets?)?', '羽絨外套', 'Down jacket', 'jacket'],
    ['連帽(?:外套|夾克)|hooded jackets?|zip[- ]?(?:up )?hood(?:ie|y)s?', '連帽外套', 'Hooded jacket', 'jacket'],
    ['運動套裝|tracksuits?', '運動套裝', 'Tracksuit', 'jacket'],
    ['風衣|夾克|外套|衝鋒衣|jackets?\\b|windbreakers?|\\bbombers?\\b|softshells?', '外套', 'Jacket', 'jacket'],
    ['帽\\s*[Tt踢]|連帽(?:衫|上衣|[Tt]\\s*恤?)?|hood(?:ie|y)s?\\b|hoodies|hooded(?: sweatshirts?| tops?)?', '連帽上衣', 'Hoodie', 'hoodie'],
    ['大學\\s*[Tt踢]|衛衣|sweatshirts?|crew\\s?neck sweats?|\\bpullovers?\\b|\\bjumpers?\\b', '大學 T', 'Crewneck sweatshirt', 'long'],
    ['polo\\s*[衫杉]?|保羅衫', 'POLO 衫', 'Polo shirt', 'polo'],
    ['背心|無袖(?:上衣|[Tt]\\s*恤?)?|吊嘎|singlets?|tank(?: tops?)?\\b|sleeveless(?: tops?| tees?)?|\\bvests?\\b|\\bgilets?\\b', '背心', 'Singlet', 'tank'],
    ['車衣|自行車衣|單車衣|cycling (?:jerseys?|tops?|kits?|shirts?)|bike jerseys?', '自行車衣', 'Cycling jersey', 'tee'],
    ['短褲|球褲|shorts\\b', '短褲', 'Shorts', 'shorts'],
    ['長褲|運動褲|褲子|棉褲|束口褲|緊身褲|內搭褲|pants\\b|trousers|joggers|leggings|\\btights\\b', '長褲', 'Pants', 'pants'],
    ['長袖\\s*[Tt](?:\\s*恤)?|長\\s*[Tt](?:\\s*恤)?|long[- ]sleeved? (?:t-?shirts?|tees?)', '長袖 T 恤', 'Long-sleeve T-shirt', 'long', 0, 1],
    ['[Tt]\\s*恤|[Tt][- ]?shirts?\\b|棉\\s*[Tt]|短\\s*[Tt]|素\\s*[Tt]|圓領\\s*[Tt]|圓領衫|[Vv]\\s*領\\s*[Tt]?|\\btees?\\b|(?<=[\\u4e00-\\u9fff]\\s?)[Tt](?![A-Za-z恤\\-])', 'T 恤', 'T-shirt', 'tee'],
    ['長袖|long[- ]sleeved?', '長袖上衣', 'Long-sleeve top', 'long', 'long'],
    ['短袖|short[- ]sleeved?', '短袖上衣', 'Short-sleeve top', 'tee', 'short'],
    ['球衣|排汗衣|排汗衫|運動服|運動上衣|運動衫|機能衣|紀念衫|活動衫|文化衫|團服|班服|系服|隊服|上衣|jerseys?\\b|\\bshirts?\\b|\\btops?\\b|\\bkits?\\b', '上衣', 'Top', 'tee', 1]
  ];
  const VAGUE_G = /衣服|服裝|成衣|制服|工作服|clothes|clothing|garments?|apparel|uniforms?|workwear|merch(?:andise)?\b/i;
  const isBottom = x => /shorts|pants/.test(x.shape);
  function findGarments(t) {
    const hits = [];
    GARMENTS.forEach((g, p) => { for (const m of t.matchAll(new RegExp(g[0], 'gi'))) hits.push({ i: m.index, e: m.index + m[0].length, p, zh: g[1], en: g[2], shape: g[3], flag: g[4], knit: g[5], word: m[0] }); });
    hits.sort((a, b) => a.p - b.p || a.i - b.i);
    const kept = [];
    for (const h of hits) if (!kept.some(k => h.i < k.e && h.e > k.i)) kept.push(h);
    kept.sort((a, b) => a.i - b.i);
    const uniq = kept.filter((h, k) => kept.findIndex(x => x.zh === h.zh) === k);
    const named = uniq.filter(h => !h.flag), mod = uniq.find(h => typeof h.flag === 'string'), gen = uniq.find(h => h.flag === 1);
    const main = named.find(h => !isBottom(h)) || mod || gen || named[0];
    if (!main) return null;
    const g = { zh: main.zh, en: main.en, shape: main.shape };
    if (main.flag === 1) { g.assumed = true; g.word = main.word; }
    const lsl = uniq.find(h => h.flag === 'long');
    if (main.knit) g.knit = true;
    if (!main.flag && lsl && main.zh === 'T 恤') { g.zh = '長袖 T 恤'; g.en = 'Long-sleeve T-shirt'; g.shape = 'long'; g.knit = true; }
    if (!main.flag && lsl && main.shape === 'polo') { g.zh = '長袖 POLO 衫'; g.en = 'Long-sleeve polo shirt'; g.sleeve = 'long'; }
    const more = named.filter(h => h !== main);
    if (more.length) {
      g.more = more.map(h => ({ zh: h.zh, en: h.en }));
      // 「T 恤或 POLO 衫」是還沒決定，不是兩種都要
      const o = more.find(h => !isBottom(h) && !isBottom(main) && /^[\s\u0001]*(?:或者?是?|還是|\/|or|vs\.?)[\s\u0001]*$/i.test(h.i > main.i ? t.slice(main.e, h.i) : t.slice(h.e, main.i)));
      if (o) g.or = true;
    }
    return g;
  }

  /* ---------- 顏色：顯示客人自己寫的字（卡其就是卡其），色票只是示意 ---------- */
  const C1 = '白黑紅藍黃綠灰橘橙紫';
  const ZM = '(?:深|淺|亮|暗|淡|嫩|粉|螢光|薄荷|芥末|霧霾|莫蘭迪|牛仔|丹寧|海軍|天空|寶|水|湖水|土耳其|孔雀|檸檬|鵝|草|蘋果|橄欖|軍|墨|酒|棗|磚|正|大|桃|鐵|麻|炭|象牙|奶|乳|本|漂|香檳|玫瑰|靛|蒂芬妮|寶石|森林|石墨|太空|煙|水泥|珊瑚|蜜桃|櫻花|薰衣草|葡萄|芋頭|抹茶|冰|霓虹)*';
  const EM = '(?:(?:light|dark|deep|bright|pale|pastel|dusty|hot|baby|mint|lime|ice|steel|slate|powder|electric|cobalt|sky|royal|forest|army|wine|burnt|mustard|lemon|emerald|sage|neon|fluo(?:rescent)?)\\s+)?';
  const one = ch => `(?<![空明告表坦])(?:純|全|素)?${ZM}${ch}(?=色|底|款|[${C1}]|\\s*的?\\s*(?:[Tt]\\b|[Tt]\\s*恤|POLO|polo|Polo|帽|衫|衣|褲|外套|夾克|背心|短袖|長袖|球衣|上衣|大學|連帽|運動|排汗|機能|純棉|棉質)|\\s*[、和與跟及或\\/]\\s*[${C1}深淺]|[兩二三四雙]色|的(?=\\s*(?:$|[，,。、；;\\s])))|(?<=[${C1}]色?\\s*[、和與跟及或\\/]?\\s*)${ch}(?![外])|(?<=^|[，,；;、\\s\\/])${ch}(?=\\s*(?:$|[，,；;、\\/。]))`;
  const COLORS = [
    ['迷彩|\\bcamo(?:uflage)?\\b', '迷彩', 'Camouflage', '#5c6645', 'camo'],
    ['深藍|藏青|丈青|海軍藍|navy(?: blue)?\\b|dark blue|midnight blue', '深藍', 'Navy', '#1b2a4a'], ['天空藍|淺藍|水藍|light blue|sky blue|baby blue', '淺藍', 'Light blue', '#8fc1e8'], ['寶藍|royal blue|' + one('藍') + '|' + EM + '\\bblue\\b', '藍', 'Blue', '#1f5fc4'],
    ['軍綠|橄欖綠?|\\bolive(?: green| drab)?\\b|army green', '軍綠', 'Olive', '#5a6240'], ['墨綠|深綠|dark green|forest green|bottle green', '墨綠', 'Dark green', '#1f4d3a'],
    ['螢光黃|neon yellow|fluo(?:rescent)? yellow|hi[- ]?vis(?: yellow)?', '螢光黃', 'Fluo yellow', '#d9f11e'], ['螢光綠|neon green|lime(?: green)?\\b', '螢光綠', 'Neon green', '#6fe33a'], ['螢光橘|neon orange|fluo(?:rescent)? orange', '螢光橘', 'Neon orange', '#ff7a1a'],
    ['酒紅|暗紅|棗紅|burgundy|maroon|wine red', '酒紅', 'Burgundy', '#6f1a2c'], ['粉紅|粉色|桃紅|' + EM + '\\bpink\\b', '粉紅', 'Pink', '#f0a3bd'],
    ['鐵灰|深灰|炭灰|charcoal(?: gr[ae]y)?|dark gr[ae]y', '鐵灰', 'Charcoal', '#4a4d52'], ['麻灰|heather(?:ed)? gr[ae]y|gr[ae]y (?:marl|melange)', '麻灰', 'Heather grey', '#b9bcc0'],
    ['卡其|\\bkhaki\\b', '卡其', 'Khaki', '#c8b78e'], ['米白|米色|象牙白|奶白|乳白|本白|\\bbeige\\b|\\bcream\\b|off[- ]?white|\\becru\\b|\\bivory\\b', '米白', 'Off-white', '#ece4d0'], ['駝色|杏色|奶茶色|\\bsand\\b|\\btan\\b|\\bcamel\\b|\\btaupe\\b', '駝色', 'Sand', '#d9cbae'],
    ['咖啡色?|棕色|褐色|' + EM + '\\bbrown\\b', '咖啡', 'Brown', '#6b4a32'],
    ['土耳其藍|湖水綠|藍綠|\\bteal\\b|turquoise', '藍綠', 'Teal', '#17877f'],
    ['金色|\\bgold\\b', '金', 'Gold', '#c9a646'], ['銀色|\\bsilver\\b', '銀', 'Silver', '#c4c7cc'],
    [one('黃') + '|' + EM + '\\byellow\\b', '黃', 'Yellow', '#f3c021'], [one('紅') + '|' + EM + '\\bred\\b', '紅', 'Red', '#d8232a'], [one('橘') + '|' + one('橙') + '|' + EM + '\\borange\\b', '橘', 'Orange', '#ee7320'],
    [one('紫') + '|' + EM + '\\bpurple\\b', '紫', 'Purple', '#69408f'], [one('綠') + '|' + EM + '\\bgreen\\b', '綠', 'Green', '#1d8a4b'], ['淺灰|' + one('灰') + '|' + EM + '\\bgr[ae]y\\b', '灰', 'Grey', '#a3a6aa'],
    [one('黑') + '|(?:jet )?\\bblack\\b', '黑', 'Black', '#1c1c1e'], [one('白') + '|\\bwhite\\b', '白', 'White', '#ffffff']
  ];
  const ECOL = '(?:(?:off[- ])?white|black|red|(?:royal |sky |light |dark |navy )?blue|navy|yellow|(?:forest |olive |dark |lime )?green|(?:heather |dark |light )?gr[ae]y|orange|purple|pink|gold|silver|cream|beige|ivory|khaki|maroon|burgundy|teal|brown|charcoal|neon \\w+|fluo \\w+)';
  const INKW = '字樣?|logo|LOGO|標誌|商標|圖案?|印花|印刷|號碼|背號|姓名|名字|刺繡|繡|線條?|條紋|滾邊|外框|框|墨';
  const EINK = 'logos?|prints?|text|lettering|numbers?|names?|graphics?|artwork|ink|embroidery|stripes?|trim|piping|outline|stitching';
  function findColors(t) {
    // 印花本身的顏色（白字、紅色和白色的 logo、logo 印白色、white logo、printed in white）不算底色
    const zc = `(?:[深淺]?[${C1}粉金銀]色?)`, zcs = `${zc}(?:\\s*[、和與跟及\\/+]?\\s*${zc})*`, ecs = `${ECOL}(?:\\s*(?:and|&|\\/|,)\\s*${ECOL})*`, blank = m => '_'.repeat(m.length);
    const s = t.replace(new RegExp(`(?:印|繡|配|搭|加)?${zcs}\\s*的?\\s*(?:${INKW})`, 'g'), blank)
      .replace(new RegExp(`(?:${INKW})\\s*(?:是|用|要|為|做|印成?|繡成?)?\\s*${zcs}(?![${C1}])(?![兩二三四雙]色)(?!\\s*(?:的)?\\s*(?:[Tt]|衣|衫|帽|外套|褲|布|底|款|polo|POLO))`, 'g'), blank)
      .replace(new RegExp(`(?:印|繡)(?:成|上)?${zcs}(?!\\s*(?:的)?\\s*(?:[Tt]|衣|衫|帽|外套|褲|布|底|款))`, 'g'), blank)
      .replace(new RegExp(`\\b${ecs}\\s+(?:[a-z-]+\\s+){0,2}(?:${EINK})\\b`, 'gi'), blank)
      .replace(new RegExp(`\\b(?:${EINK}|printed|embroidered|stitched)\\s+(?:is\\s+|are\\s+|in\\s+|to be\\s+)?${ecs}\\b(?!\\s+(?:tees?|t-?shirts?|shirts?|polos?|hood|jackets?|base|body|fabric))`, 'gi'), blank);
    const hits = [];
    for (const c of COLORS) for (const m of s.matchAll(new RegExp(c[0], 'gi'))) {
      const bf = s.slice(Math.max(0, m.index - 8), m.index), af = s.slice(m.index + m[0].length, m.index + m[0].length + 8);
      hits.push({ i: m.index, n: m[0].length, c, w: m[0], base: /^色?底/.test(af) || /^\s*(?:base|body|ground)\b/i.test(af) || /底色[是為:：\s]*$/.test(bf) || /(?:base|body) colou?r[\s:is]*$/i.test(bf) });
    }
    hits.sort((a, b) => a.i - b.i || b.n - a.n);
    let end = -1; const kept = hits.filter(h => h.i >= end && ((end = h.i + h.n), 1));
    const pick = kept.some(h => h.base) ? kept.filter(h => h.base) : kept, out = [];
    for (const h of pick) {
      const zhW = /[\u4e00-\u9fff]/.test(h.w), w0 = h.w.replace(/^(?:純|全|素)/, '').replace(/^(?:jet )/i, ''), w = zhW ? w0.replace(new RegExp('(?<=[' + C1 + '粉])色$'), '') : w0;
      const o = { zh: zhW ? w : h.c[1], en: zhW || /^camo$/i.test(w) ? h.c[2] : w[0].toUpperCase() + w.slice(1).toLowerCase(), hex: h.c[3], pattern: h.c[4], i: h.i, e: h.i + h.n };
      if (!out.some(x => x.zh === o.zh)) out.push(o);
    }
    // 「黑色或深藍」是還沒決定
    out.or = out.length > 1 && out.some((o, k) => k && /^[\s色\u0001]*(?:或者?是?|還是|or)[\s\u0001]*$/i.test(s.slice(out[k - 1].e, o.i)));
    return out;
  }

  const FUNCS = [
    ['聚酯|滌綸|寶特瓶紗|\\bpoly(?:ester)?\\b', '聚酯纖維', 'Polyester'], ['純棉|全棉|100%\\s*棉|棉質|精梳棉|棉\\s*[Tt]|\\bcotton\\b', '棉', 'Cotton'], ['尼龍|\\bnylon\\b', '尼龍', 'Nylon'],
    ['萊卡|彈性纖維|spandex|lycra|elastane', '彈性纖維', 'Elastane'], ['混紡|\\bCVC\\b|\\bT\\/?C\\b|\\bblend(?:ed)?\\b', '混紡', 'Blend'], ['網眼|\\bmesh\\b', '網眼布', 'Mesh'], ['珠地|piqu[eé]', '珠地布', 'Piqué'], ['毛圈|french terry', '毛圈布', 'French terry'],
    ['吸濕排汗|排汗|速乾|快乾|moisture[- ]?wicking|quick[- ]?dry|wicking|dri[- ]?fit|dry[- ]?fit', '吸濕排汗', 'Moisture-wicking'], ['抗\\s*UV|防曬|抗紫外線|UPF|\\bUV\\b', '抗 UV', 'UV protection'], ['涼感|cooling', '涼感', 'Cooling touch'],
    ['防潑水|防水|water[- ]?(?:repellent|resistant|proof)', '防潑水', 'Water-repellent'], ['防風|wind[- ]?(?:proof|resistant)', '防風', 'Windproof'],
    ['內裡刷毛|內刷毛|刷毛|fleece|brushed', '刷毛', 'Fleece'], ['鋪棉|夾棉|舖棉|\\bpadded\\b|\\bpadding\\b|quilted', '鋪棉', 'Padded'], ['保暖|thermal', '保暖', 'Thermal'], ['彈性|四面彈|stretch', '彈性', 'Stretch'],
    ['抗菌|除臭|anti[- ]?(?:bacterial|microbial|odou?r)', '抗菌除臭', 'Anti-odour'], ['回收|環保|再生|recycled', '回收紗', 'Recycled yarn'], ['重磅|厚磅|heavy[- ]?weight', '重磅', 'Heavyweight'], ['輕量|薄款|light[- ]?weight', '輕量', 'Lightweight']
  ];
  const NONE_W = /素面|空白|淨面|\bblank\b|unprinted|\bplain\b/i;
  const HAS_DECO = /印|logo|標誌|商標|繡|圖案|號碼|背號|姓名|字樣|[白黑紅藍黃綠灰橘紫金銀]色?字|大字|文字|隊名|校徽|隊徽|標語|昇華|升華|網版|直噴|燙|國旗|臂章|徽章|貼布|滿版|全版|print|embroid|artwork|graphic|numbers?\b|sublimat|crest|badge|patch|\bflag|all[- ]?over|\bAOP\b/i;

  /* ---------- 印花方式：客人說的做法（可能不只一種） ---------- */
  const METHODS = [
    ['sub', '(?:數位)?熱?[昇升][華华](?:轉印|印刷|印花)?|sublimat\\w*|dye[- ]?sub\\b', '數位昇華', 'Dye sublimation'],
    ['screen', '網[版板](?:印刷?)?|網印|絹[印版]刷?|絲印|絲網印?刷?|孔版|screen[- ]?print\\w*|silk[- ]?screen\\w*|\\bscreen(?:ed|ing)\\b|\\bscreen(?=\\s*(?:,|or\\b|\\/|vs\\b))|(?<=\\b(?:or|vs\\.?)\\s|\\/\\s?)screen\\b(?!\\s*(?:shot|size))|plastisol', '傳統網版', 'Screen printing'],
    ['dtg', '(?:數位)?直噴|\\bDTG\\b|direct[- ]to[- ]garment', '數位直噴', 'Direct-to-garment'],
    ['tf', '(?:數位)?熱?轉印|燙印|燙畫|熱燙|燙圖|刻字膜?|heat[- ]?(?:transfer|press(?:ed|ing)?)s?|\\bvinyl\\b|\\bHTV\\b|\\bDTF\\b|direct[- ]to[- ]film|transfer print\\w*', '熱轉印', 'Heat transfer'],
    ['flock', '植絨|\\bflock\\w*', '植絨', 'Flock print'], ['foil', '燙金|燙銀|\\bfoil\\b', '燙金', 'Foil print'], ['refl', '反光(?:印刷?|燙|logo|圖|字)|reflective (?:print\\w*|logos?|ink|transfer)', '反光印刷', 'Reflective print'], ['puff', '發泡|puff print\\w*', '發泡印', 'Puff print']
  ];
  function findMethods(s) {
    const out = [];
    for (const [key, src, zh, en] of METHODS) s = s.replace(new RegExp(src, 'gi'), (m, i) => { out.push({ key, zh, en, i, e: i + m.length }); return '_'.repeat(m.length); });
    out.sort((a, b) => a.i - b.i);
    const list = out.filter((o, k) => out.findIndex(x => x.key === o.key) === k);
    return { list, or: list.length > 1 && list.some((o, k) => k && /^[\s的\u0001]*(?:或者?是?|還是|\/|or|vs\.?|(?:如果)?(?:不行|不能|沒辦法|不適合)(?:的話)?[，,\s]*就?(?:改|用|換)?|[,;]?\s*(?:otherwise|if not(?: possible)?,?(?: then)?))[\s\u0001]*$/i.test(s.slice(list[k - 1].e, o.i))), digital: /數位印[刷花]|digital(?:ly)?[- ]print\w*/i.test(s) };
  }

  /* ---------- 印花位置：只記客人說的那一面、那一側 ---------- */
  const POS = {
    lchest: ['左胸', 'Left chest'], rchest: ['右胸', 'Right chest'], front: ['胸前', 'Front chest'], frontF: ['正面', 'Front'], back: ['後背', 'Back'], neck: ['後領', 'Back neck'],
    lsleeve: ['左袖', 'Left sleeve'], rsleeve: ['右袖', 'Right sleeve'], sleeve: ['袖子', 'Sleeve'], hem: ['下擺', 'Hem'], lleg: ['左褲管', 'Left leg'], rleg: ['右褲管', 'Right leg'], leg: ['褲管', 'Leg'],
    hood: ['帽子', 'Hood'], pocket: ['口袋', 'Pocket'], shoulder: ['肩膀', 'Shoulder'], collar: ['領口', 'Collar'],
    allF: ['正面滿版', 'All-over, front'], allB: ['背面滿版', 'All-over, back'], all: ['正反面滿版', 'All-over, front and back'], allQ: ['滿版', 'All-over']
  };
  function findPos(t, loose) { // loose：讀被否定的片段時，單獨的 back、front 也算位置
    const blank = m => '_'.repeat(m.length), out = [];
    let s = t.replace(/[長短無]袖|[五七九]分袖|(?:long|short)[- ]sleeved?|sleeveless|胸[寬圍]|背心|袖套|後背包|背包|帽\s*[Tt踢]|連帽|帽子(?=\s*\d)|back(?:ground|pack|order)|(?:get|come|go|send|write|call|report|feed) ?back|back to (?:you|us|me)|後面(?=再|會|才|補|陸續|追加|慢慢|有空)|前面(?=說|提|講)/gi, blank);
    const take = (re, f) => { s = s.replace(re, (...a) => { const i = a[a.length - 2], k = f(a); if (!k) return a[0]; [].concat(k).forEach(key => out.push({ i, key })); return blank(a[0]); }); };
    const face = w => !w ? 'allQ' : /正反|前後|雙面|兩面|整件|全身|全件|front (?:and|&) back|both|f\s*[&\/]\s*b/i.test(w) ? 'all' : /背|後|back/i.test(w) ? 'allB' : 'allF';
    take(/(正反兩?面?|前後兩?面?|雙面|兩面|整件|全身|全件|正面|前面|前片|前身|背面|後面|背後|後片)?(?:都|的|要|是|做|全部){0,2}(?:滿版|全版|滿印)(?:印花|印刷|昇華|設計|圖案|圖|印)?(?:(?:印|放|做)?在|於)?(正反兩?面|前後兩?面|雙面|兩面|整件|全身|正面|前面|背面|後面|背後)?/g, a => face(a[1] || a[2]));
    take(/\b(?:(front (?:and|&) back|both sides|front|back)\s+)?(?:all[- ]?over|allover|\bAOP\b|full[- ](?:print|sublimation|coverage)|fully sublimated|edge[- ]to[- ]edge)(?:\s+(?:print(?:ing|ed)?|design|artwork|graphics?|sublimation))?(?:,?\s+(?:[a-z-]+\s+){0,2}?(?:on\s+)?(?:the\s+)?(front (?:and|&) back|both sides|front|back)(?!\s*(?:neck|number|name|logo|sponsor|text|print)))?/gi, a => face(a[1] || a[2]));
    take(/左邊?前?胸口?|left[- ](?:chest|breast)|\bLC\b/gi, () => 'lchest'); take(/右邊?前?胸口?|right[- ](?:chest|breast)/gi, () => 'rchest');
    take(/後領|後頸|領後|頸後|(?:領口|衣領|領子)後[面方]?|back (?:of (?:the )?)?neck|\bnape\b/gi, () => 'neck');
    take(/左右兩?袖子?|兩邊的?袖子?|雙袖|兩袖|both sleeves|each sleeve|two sleeves/gi, () => ['lsleeve', 'rsleeve']);
    take(/左邊?(?:袖子?|手?臂)|left[- ](?:sleeve|arm)/gi, () => 'lsleeve'); take(/右邊?(?:袖子?|手?臂)|right[- ](?:sleeve|arm)/gi, () => 'rsleeve');
    take(/袖子|袖口|袖上|手臂|臂章|sleeves?|\bcuffs?\b|袖/gi, () => 'sleeve');
    take(/front (?:and|&) back|back (?:and|&) front|\bF\s*[&\/]\s*B\b|正反面|前胸後背|前後(?:都|各|兩面)|前後(?=\s*(?:印|有|要|放|的?(?:logo|圖|字)))|雙面|兩面(?!都?可)/gi, () => ['frontF', 'back']);
    take(/背後|後背|背面|背部|背上|後面|後片|背號|\b(?:on|across|at)\s+(?:the\s+)?(?:upper\s+|lower\s+|centre\s+|center\s+)?(?:back|rear|reverse)\b|\bback\s+(?:print|number|logo|name|panel|side)|\b(?:logos?|prints?|numbers?|names?|text|graphics?|artwork|design|sponsors?)\s+(?:on\s+)?back\b|\bback\s*[:：]|\b(?:\d\s?c|\d[- ]colou?rs?)\s+(?:on\s+)?(?:the\s+)?back\b/gi, () => 'back');
    take(/正面|前面|前片|\b(?:on|across)\s+(?:the\s+)?front\b|\bfront\s+(?:print|logo|panel|number)|\b(?:logos?|prints?|numbers?|names?|text|graphics?|artwork|design)\s+(?:on\s+)?front\b|\bfront\s*[:：]|\bfront\s+(?=\d[- ]?c(?:olou?rs?)?\b|(?:one|two|three|four|single)[- ]colou?r|screen|print|logo|embroid)|\b(?:\d\s?c|\d[- ]colou?rs?|print(?:ed|ing)?)\s+(?:on\s+)?(?:the\s+)?front\b/gi, () => 'frontF');
    take(/胸前|胸口|前胸|胸部|胸|(?:centre|center)[- ](?:chest|front)|\bfront chest|\bchest\b/gi, () => 'front');
    if (loose) { take(/\b(?:back|rear|reverse)\b/gi, () => 'back'); take(/\bfront\b/gi, () => 'frontF'); }
    take(/下擺|衣襬|下襬|\bhem\b/gi, () => 'hem');
    take(/左(?:邊)?(?:大?腿|褲管|褲腳)|left[- ](?:leg|thigh)/gi, () => 'lleg'); take(/右(?:邊)?(?:大?腿|褲管|褲腳)|right[- ](?:leg|thigh)/gi, () => 'rleg');
    take(/褲管|褲腳|大腿|\blegs?\b|\bthigh\b/gi, () => 'leg');
    take(/帽子上?|帽沿|\b(?:on\s+(?:the\s+)?)hood\b/gi, () => 'hood'); take(/口袋|\bpocket\b/gi, () => 'pocket'); take(/肩膀?|\bshoulders?\b/gi, () => 'shoulder'); take(/領口|領子|衣領|\bcollar\b/gi, () => 'collar');
    out.sort((a, b) => a.i - b.i);
    let keys = [...new Set(out.map(o => o.key))];
    if (keys.some(k => /^[lr]sleeve/.test(k))) keys = keys.filter(k => k !== 'sleeve');
    if (keys.some(k => /^[lr]leg/.test(k))) keys = keys.filter(k => k !== 'leg');
    if (keys.includes('front')) keys = keys.filter(k => k !== 'frontF');
    if (keys.some(k => /^all(F|B)?$/.test(k))) keys = keys.filter(k => k !== 'allQ');
    return keys.map(key => ({ key, zh: POS[key][0], en: POS[key][1] }));
  }

  /* ---------- 數量 ---------- */
  const GN = 'tee[\'’]?s|t-?shirts|shirts|jerseys|polo[\'’]?s|hoodies|sweatshirts|jackets|singlets|vests|shorts|pants|tops|kits|garments|uniforms|tracksuits|windbreakers|pullovers|joggers|leggings|tanks';
  const QSTOP = 'gsm|g|oz|colou?rs?|colou?red|weeks?|days?|months?|years?|usd|dollars?|ntd|twd|cm|mm|inch(?:es)?|sizes?|styles?|designs?|locations?|positions?|shipments|batches|drops|sided?|way|ply|percent|x|k|km|miles?|run|race|walk|ride|we|i|you|they|need|want|is|are|will|would|should|can|please|then|and|or|for|with|in|on|by|at|from|per|to|each';
  function findQty(t, colors, styles) {
    const U = '(件|套|組|打(?![樣版算折包電開擊造磨])|個(?![月人位顏色禮星半口字圖地工版尺款邊面大小])|條(?=\\s*(?:短褲|長褲|褲|運動)|[\\s，,。、]|$)|pcs\\b\\.?|pc\\b|pieces?\\b|units?\\b|sets?\\b|dozens?\\b|doz\\b)';
    t = t.replace(/(\d+)\s?k(\d)(?![\d萬千百])/gi, (m, a, b) => String(a * 1000 + b * 100)); // 3k5 就是 3500
    const qs = [], taken = i => qs.some(q => i >= q.i && i < q.e), num = s => { const v = /^\d{1,3}\.\d{3}$/.test(s.trim()) ? +s.replace('.', '') : cnNum(s); return v > 0 && Number.isInteger(v) ? v : 0; };
    const SIZEBF = /(?:sizes?|尺[寸碼]|[號碼])\s*[:：]?\s*$/i;
    const scale = (a, b) => { const p = Math.pow(10, Math.floor(Math.log10(b))); return a < 10 && b >= 100 && b % p === 0 && a < b / p ? a * p : a; };
    // 每個候選都看前後文：單價的「一件」、樣品、每箱幾件、其中幾件，都不是訂購數量
    const add = (i, e, n, u, o = {}) => {
      if (!(n > 0) || taken(i)) return;
      const bf = t.slice(Math.max(0, i - 18), i), af = t.slice(e, e + 14);
      if (/[每單第]\s*$/.test(bf)) return;
      if (/(?:樣品|樣衣|打樣|試作|試做|samples?)\s*(?:先|做|要|寄|來|x|:|：)?\s*$/i.test(bf) || /^\s*的?(?:樣品|樣衣|樣(?![式子])|試作|試做|打樣|samples?)/i.test(af)) return;
      if (/(?:每箱|一箱|每包|一包|每袋|每盒|per\s+(?:carton|box|bag|pack|bundle))\s*$/i.test(bf)) return;
      if (/(?:其中|當中|裡面有?|of\s+which|including)\s*$/i.test(bf)) return;
      if (/^\s*(?:of\s+)?(?:[a-z-]+\s+){0,2}samples?\b/i.test(af)) return;
      // 「上次訂 300 件，這次要 500 件」：以前的數量不是這次要訂的
      if (/(?:上次|上回|上一次|去年|前年|之前|以前|原本|本來|原來|last (?:time|year|order|season)|previous(?:ly)?|used to (?:order|do|make))\s*(?:是|有|也是|訂了?|做了?|下了?|買了?|we (?:ordered|did|made)|ordered|did|made|was|were)?\s*$/i.test(bf)) return;
      if (n === 1 && /^[套組]$/.test(u) && /[一]\s*[套組]$/.test(t.slice(i, e))) return; // 「外套跟長褲一套」是成套，不是訂一套
      if (n === 1 && !o.max && (new RegExp('(?:預算|單價|價格|價錢|成本|報價|費用|' + CUNIT + '|[\\d' + ZD + '])\\s*$', 'i').test(bf) || /^\s*(?:[\d$一二兩三四五六七八九十百千萬]|NT|USD|US\$|大概|大約|約|多少|預算|要價|幾|的|不超過|不要超過|不能超過|不到|以內|最多|上限|抓|控制|也可以|可以嗎)/i.test(af))) return;
      const q = Object.assign({ i, e, n, u }, o);
      q.each = !!o.each || /(?:各|每色|每款|每種|每人|每個人|一人|每個?尺寸|每個?顏色|each)\s*$/i.test(bf) || /^\s*(?:each\b|per\s+(?:colou?r|style|size|design|person)|\/\s*(?:色|款|人|colou?r|style|size))/i.test(af);
      q.approx = !!o.more || /(?:大約|大概|約|差不多|預計|預估|估計|可能|應該|about|around|approx\w*\.?|roughly|~|some|circa)\s*$/i.test(bf) || /^\s*(?:左右|上下|or so|-?ish)/i.test(af);
      q.min = !!o.plus || /(?:至少|最少|起碼|不少於|最低|不只|at least|minimum(?: of)?|min\.?)\s*(?:要|做|訂|需要)?\s*$/i.test(bf) || /^\s*(?:以上|起跳?|\+|or more|and up|minimum)/i.test(af);
      q.cap = /(?:最多|頂多|不超過|不要超過|不到|上限|up to|at most|maximum(?: of)?|max\.?|under|below|fewer than|less than|no more than)\s*(?:做|訂)?\s*$/i.test(bf) || /^\s*(?:以內|以下|內|or (?:less|fewer))/i.test(af);
      qs.push(q);
    };
    const each = (re, f) => { for (const x of t.matchAll(re)) f(x, x.index, x.index + x[0].length); };
    // S:10 M:20 L:30、XS x 10, S x 20、100 S, 200 M：尺寸分項，加總才是數量
    const SZQ = '(?:\\d?X{1,3}[SL]|XS|[SML])';
    let bd = [...t.matchAll(new RegExp('(?<![A-Za-z])' + SZQ + '\\s*(?:[號碼]\\s*[:：x×*]?|[:：x×*(（])\\s*(\\d{1,5})(?!\\d)', 'gi'))];
    if (bd.length < 2) bd = [...t.matchAll(new RegExp('(?<![\\d.$\\/])(\\d{1,5})\\s*(?:[x×*]\\s*|件\\s*)?' + SZQ + '(?![A-Za-z\\d])(?=\\s*(?:$|[，,、;；.。\\/+&]|and\\b|跟|和))', 'g'))];
    if (bd.length > 1) bd.forEach(x => add(x.index, x.index + x[0].length, +x[1], '件', { bd: 1 }));
    // 最少 500、最多 800：是一個範圍
    each(new RegExp('(?:最少|至少|min(?:imum)?\\.?(?:\\s+of)?)\\s*(' + NUM + ')\\s*(?:件|pcs)?\\s*[，,、;\\/~-]?\\s*(?:and\\s+)?(?:最多|頂多|max(?:imum)?\\.?(?:\\s+of)?)\\s*(' + NUM + ')', 'gi'), (x, i, e) => { const a = num(x[1]), b = num(x[2]); if (b > a) add(i, e, a, 'pcs', { max: b }); });
    // 兩三百件、七八十件：是一個範圍
    each(new RegExp('([一二兩三四五六七八九])([二三四五六七八九])([十百千萬])\\s*(?:多|來|幾)?\\s*' + U, 'g'), (x, i, e) => { const u = { 十: 10, 百: 100, 千: 1e3, 萬: 1e4 }[x[3]], a = CN[x[1]] * u, b = CN[x[2]] * u; if (b > a) add(i, e, a, x[4], { max: b }); });
    // 300 到 500 件、三到五百件、between 300 and 500 tees、300-500 tees
    each(new RegExp('(' + NUM + ')\\s*(?:到|至|~|-|–|—|to)\\s*(' + NUM + ')\\s*' + U + '(?!式)', 'gi'), (x, i, e) => { const b = num(x[2]), a = scale(num(x[1]), b); if (a > 0 && b > a && !/[百千萬]一$/.test(x[2]) && !SIZEBF.test(t.slice(Math.max(0, i - 10), i))) add(i, e, a, x[3], { max: b }); });
    each(new RegExp('\\bbetween\\s+(\\d[\\d,]*\\s?k?)\\s+and\\s+(\\d[\\d,]*\\s?k?)\\b', 'gi'), (x, i, e) => { const a = num(x[1]), b = num(x[2]); if (!/^\s*(?:usd|dollars|ntd|twd|\$)/i.test(t.slice(e, e + 9)) && !/[$]\s*$/.test(t.slice(0, i)) && b > a && b >= 10) add(i, e, a, 'pcs', { max: b }); });
    each(new RegExp('(?<![\\d.$\\/])(\\d[\\d,]*\\s?k?)\\s*(?:-|–|—|to)\\s*(\\d[\\d,]*\\s?k?)\\s+(?!(?:' + QSTOP + ')\\b)(?:[a-z\'’-]+\\s+){0,3}?(?:' + GN + ')\\b', 'gi'), (x, i, e) => { const a = num(x[1]), b = num(x[2]); if (b > a && !SIZEBF.test(t.slice(Math.max(0, i - 10), i))) add(i, e, a, 'pcs', { max: b }); else if (SIZEBF.test(t.slice(Math.max(0, i - 10), i))) qs.push({ i, e, skip: 1 }); });
    // 300 件至 500 件：前後都帶單位的範圍；500 件或 1000 件：二選一
    each(new RegExp('(' + NUM + ')\\s*' + U + '\\s*(到|至|~|-|–|—|或者?是?|還是|or)\\s*(' + NUM + ')\\s*' + U, 'gi'), (x, i, e) => { const a = num(x[1]), b = num(x[4]); if (a > 0 && b > a) add(i, e, a, x[5], /或|還是|or/i.test(x[3]) ? { max: b, alt: 1 } : { max: b }); });
    // 300 件、三百五十件、1萬2千件、12k pcs、300 多件、500 件以上
    each(new RegExp('(' + NUM + ')\\s*(多|來|餘|幾)?\\s*' + U + '(?!式)(\\s*\\+)?', 'gi'), (x, i, e) => x[2] === '幾' || (/[百千萬]一$/.test(x[1]) && /^[件套]$/.test(x[3])) || add(i, e, num(x[1]), x[3], { more: x[2], plus: x[4] })); // 「三百一件」是一件三百，不是 310 件
    each(/(?<![\d.$\/])(\d[\d,]*)\s+(?:each\b(?!\s*(?:piece|pc|unit))|(?=per\s+(?:colou?r|style|design|size)\b))/gi, (x, i) => /budget|price|cost|[$€£¥]|usd|ntd|twd|eur|gbp|jpy|rmb|cny|hkd|dollars?|under|below|\bat\s*$|@\s*$/i.test(t.slice(Math.max(0, i - 16), i)) || add(i, i + x[0].length, num(x[1]), 'pcs', { each: 1 }));
    // two thousand pieces、five hundred navy tees、a dozen polos
    each(new RegExp('\\b(' + WNUM + ')\\s+(?:(pcs|pieces?|units?|sets?)\\b|(?!(?:' + QSTOP + ')\\b)(?:[a-z\'’-]+\\s+){0,3}?(?:' + GN + ')\\b)', 'gi'), (x, i, e) => { const n = enNum(x[1]); if (n > 1 && Number.isInteger(n) && !/\b(?:few|several|couple(?:\s+of)?|some|many)\s+$/i.test(t.slice(Math.max(0, i - 12), i))) add(i, e, n, x[2] || 'pcs'); });
    // 300 navy tees、2k hoodies、500+ polos（數字後面接的是單位、時間、顏色數就不算）
    each(new RegExp('(?<![\\d.$#\\/:-])(\\d[\\d,]*(?:\\.\\d+)?\\s?k?)(\\+)?(?:-?ish)?\\s+(?!(?:' + QSTOP + ')\\b)(?:(?!(?:' + QSTOP + ')\\b)[a-z\'’-]+\\s+){0,4}?(?:' + GN + ')\\b', 'gi'), (x, i, e) => {
      if (new RegExp('(?:' + MON + ')\\.?\\s*$|(?:sizes?|no\\.?|#|pantone|pms)\\s*$', 'i').test(t.slice(Math.max(0, i - 12), i)) || /^20[23]\d$/.test(x[1])) return;
      add(i, i + x[1].length, num(x[1]), 'pcs', { plus: x[2] });
    });
    // 男 30 女 20、500 men's and 300 women's
    each(new RegExp('(?:男生?|女生?|男款|女款|男版|女版|大人|小孩|兒童|成人)\\s*的?\\s*(' + NUM + ')(?!\\s*(?:[%歲人號碼折色款]|個?月|公分|cm))', 'g'), (x, i, e) => add(e - x[1].length, e, num(x[1]), '件'));
    each(/(?<![\d.$\/])(\d[\d,]*)\s+(?:men['’]?s|women['’]?s|mens|womens|ladies|kids|youth|adults?|boys|girls|male|female)\b/gi, (x, i) => add(i, i + x[1].length, num(x[1]), 'pcs'));
    let m; const none = () => !qs.some(q => !q.skip);
    if (none() && (m = t.match(new RegExp('(?:數量|訂購量|訂量|需求量|總量|件數|(?<=^|[，,、；;\\s])量|qty|quantity|order of)[\\s:：.是為約of]*(' + NUM + ')(?!\\s*(?:色|款|種|元|塊|%|天|週|個月))', 'i')))) add(m.index, m.index + m[0].length, num(m[1]), 'pcs');
    if (none() && (m = t.match(/(?:\bx|×)\s*(\d[\d,]*)\b|\b(\d[\d,]*)\s*(?:x\b|×)/i))) add(m.index, m.index + m[0].length, num(m[1] || m[2]), 'pcs');
    // 「T恤 500」「tees 600」：品項後面直接接一個數字
    if (none() && (m = t.match(/(?:[Tt]\s*恤|(?<=[\u4e00-\u9fff]\s?)[Tt]|衫|衣|外套|夾克|背心|褲)\s*[x×*:：]?\s*(\d{2,6})(?!\s*(?:[\d\/年月日號天週周色個元塊萬%gG磅克支]|oz|gsm|cm|k\b))(?=\s*(?:$|[，,。、；;]|\s))/))) add(m.index + m[0].length - m[1].length, m.index + m[0].length, num(m[1]), '件');
    if (none() && (m = t.match(new RegExp('\\b(?:' + GN + ')\\s*[x×*:]?\\s*(\\d{2,6})(?=\\s*(?:$|[,.;]))', 'i')))) add(m.index + m[0].length - m[1].length, m.index + m[0].length, num(m[1]), 'pcs');
    for (let k = qs.length - 1; k >= 0; k--) if (qs[k].skip) qs.splice(k, 1);
    if (!qs.length) return null;
    // 尺寸分項和另外寫的總數對得上就用總數；對不上就留總數並請客人確認
    const parts = qs.filter(q => q.bd), rest = qs.filter(q => !q.bd); let mismatch = false;
    if (parts.length && rest.length) { const sum = parts.reduce((a, q) => a + q.n, 0); mismatch = !(rest.length === 1 && rest[0].n === sum && !rest[0].max); qs.splice(0, qs.length, ...rest); }
    qs.sort((a, b) => a.i - b.i);
    // 「原本 300 件，改成 500 件」只留後面那個；另外有數量時，單獨的「1 件」不算
    for (let k = qs.length - 1; k > 0; k--) if (/改成|改為|改做|改訂|更正|修正|應該是|change[d]?\s+to|make\s+(?:it|that)|actually|correction|rather|→|->|=>/i.test(t.slice(qs[k - 1].e, qs[k].i))) { qs.splice(0, k); break; }
    const real = qs.filter(q => q.n > 1 || q.max); if (real.length && real.length < qs.length) qs.splice(0, qs.length, ...real);
    // 「帽T 50 件…最少 50 件」：後面重講一次同一個數字，不是另外再加
    for (let k = qs.length - 1; k > 0; k--) { const a = qs[k - 1], b = qs[k]; if (!a.bd && !b.bd && a.n === b.n && !a.max && !b.max && (b.min || b.cap || b.approx || a.min || a.cap)) { a.min = a.min || b.min; a.cap = a.cap || b.cap; a.approx = a.approx || b.approx; qs.splice(k, 1); } }
    const mul = x => /^(?:打|doz)/i.test(x.u) ? 12 : 1;
    // 「共 800 件」「800 pcs in total」：客人自己講了總數就用總數；分項加起來對不上時請客人確認
    const ti = qs.findIndex(x => !x.max && (/(?:共|總共|一共|合計|總計|共計|總數量?|總量|total(?: of)?|in all|altogether)[\s:：是為約]*$/i.test(t.slice(Math.max(0, x.i - 10), x.i)) || /^\s*(?:in total|total\b|altogether|in all)/i.test(t.slice(x.e, x.e + 12))));
    if (ti >= 0 && qs.length > 1) {
      const T = qs[ti], others = qs.filter((x, k) => k !== ti), k = colors.length > 1 ? colors.length : 0;
      const sum = others.reduce((a, x) => a + x.n * mul(x) * (x.each && k ? k : 1), 0), sets = /套|組|sets?/i.test(T.u) && others.every(x => x.n === T.n);
      if (!(sum === T.n * mul(T) || sets || others.some(x => x.each && !k))) mismatch = true;
      T.each = false; qs.splice(0, qs.length, T);
    }
    const q = qs[0], one = q.n * mul(q);
    const r = { n: one, unit: /套|組|sets?/i.test(q.u) ? '套' : '件', exact: true, approx: q.approx };
    if (mul(q) > 1) r.dozen = q.n;
    // 只有單一、確定的數字才帶進詢價單；範圍、分項、上限、「各幾件」但不知道幾色，都要再確認
    if (q.max) { r.max = q.max * mul(q); r.exact = false; if (q.alt) r.alt = true; }
    else if (qs.length > 1) { r.list = qs.map(x => x.n * mul(x)); r.n = r.list.reduce((a, b) => a + b, 0); r.exact = false; }
    else if (q.each) {
      r.each = one;
      const cnt = '(' + NUM + ')\\s*(?:個|種)?\\s*(?:顏色|色|款式?|種|colou?rs?|colou?rways?|styles?|designs?)';
      const cm = t.slice(Math.max(0, q.i - 16), q.i).match(new RegExp(cnt + '[\\s，,、的]*(?:各|每[色款種]?|each)?\\s*$', 'i')) || t.slice(q.e, q.e + 32).match(new RegExp('^[\\s，,、xX×*]*(?:each\\s*|per\\s+\\w+\\s*)?[，,、xX×*\\s]*(?:共|總共|in|across|x)?\\s*' + cnt, 'i'));
      const k = colors.length > 1 ? colors.length : cm ? cnNum(cm[1]) : styles > 1 ? styles : 0;
      if (k > 1) { r.n = one * k; r.groups = k; } else r.exact = false;
    }
    else if (q.cap) { r.cap = true; r.exact = false; }
    else if (q.min) r.min = true;
    if (mismatch) r.exact = false;
    // 「500 件，另外多 50 件備品」：總數要再確認
    if (/\+\s*\d+\s*(?:pcs\s*|pieces\s*)?(?:spares?|extras?|more)\b|(?:另外?|外加|再加|多|加)\s*\d+\s*件?\s*(?:的)?(?:備品|備用|預備)|備品\s*\d+/i.test(t)) { r.approx = true; r.exact = false; r.spare = true; }
    return r;
  }

  /* ---------- 預算 ---------- */
  const CURS = 'NT\\$|NTD|NT|TWD|新台幣|新臺幣|台幣|臺幣|USD|US\\$|美金|美元|JPY|日幣|日圓|日元|RMB|CNY|人民幣|EUR|歐元|HKD|港幣|GBP|英鎊|[$¥€£]';
  const CUNIT = '元|塊美金|塊錢?|圓|美金|美元|USD|NTD|NT|TWD|dollars?|bucks|日圓|日幣|日元|円|yen|JPY|人民幣|RMB|歐元|EUR|euros?|港幣|HKD|英鎊|GBP';
  const curOf = s => /USD|US\$|美金|美元|dollars?|bucks/i.test(s) ? 'USD' : /JPY|日幣|日圓|日元|円|yen|¥/i.test(s) ? 'JPY' : /RMB|CNY|人民幣/i.test(s) ? 'CNY' : /EUR|歐元|euro|€/i.test(s) ? 'EUR' : /HKD|港幣/i.test(s) ? 'HKD' : /GBP|英鎊|£/i.test(s) ? 'GBP' : /NT|TWD|台幣|臺幣|元|塊|圓/i.test(s) ? 'TWD' : null;
  function findBudget(t, qty, raw) {
    if (/預算(?:不是問題|沒有上限|無上限|不限|沒有限制|不設限)|沒有預算(?:上限|限制)|(?:no|without)(?:\s+(?:fixed|set|real))?\s+budget\s+(?:limit|cap|ceiling|constraints?)|budget\s+is\s+(?:not\s+an?\s+(?:issue|problem|concern)|flexible|open)|money\s+is\s+no\s+object/i.test(raw || t)) return { open: true };
    const AMT = '(?:(?<![A-Za-z])(' + CURS + ')\\s*)?(' + NUM + '(?:\\s*(?:million|mil|mn|thousand))?)(?:\\s*(?:到|至|~|-|–|—|to)\\s*(?:' + CURS + ')?\\s*(' + NUM + '))?\\s*(' + CUNIT + ')?';
    const NOTU = '(?![\\d' + ZD + '])(?![.,]\\d)(?!\\s*(?:件|套|個|色|處|面|克|g\\b|gsm|磅|oz|公分|cm|張|碼|號|種|款|天|週|周|個?月|年|%|位置|口袋|人|批|次|pcs|pieces|units|[SMLX]{1,3}\\b|[\\/:月日號]))';
    const PERZ = '每\\s*件|一\\s*件|1\\s*件|單\\s*件|每\\s*套|一\\s*套|每\\s*個|單價|均價|每\\s*pcs?';
    const PERE = '\\/\\s*(?:件|套|pcs?|pieces?|units?|ea)|(?:per|a|an|each|every)\\s*(?:piece|pc|pcs|unit|garment|shirt|tee|t-shirt|jersey|hoodie|polo|jacket|item|set)\\b|\\beach\\b|\\bapiece\\b|\\/\\s*ea\\b';
    const mk = (m, g, per, kw) => { // g = 幣別那一組的位置
      const cur0 = (m[g] || '') + ' ' + (m[g + 3] || ''), ctx = t.slice(Math.max(0, m.index - 14), m.index + m[0].length + 16), cur = curOf(cur0 + ' ' + (t.slice(m.index + m[0].length, m.index + m[0].length + 5).match(/^\s*(?:美金|美元|USD|日圓|日幣)/) || [''])[0]);
      let n = cnNum(m[g + 1].replace(/\s+/g, '')), hi = m[g + 2] ? cnNum(m[g + 2]) : 0;
      if (!(n > 0)) return null;
      if (hi && hi < n && n >= 100 && hi < 10) hi = 0;
      if (/運費|訂金|定金|稅金?|樣品費|打樣費|開版費|版費|shipping|freight|deposit|sample fee|set-?up/i.test(t.slice(Math.max(0, m.index - 8), m.index + 2))) return null;
      const c = cur || (/[\u4e00-\u9fff]/.test(kw || '') ? 'TWD' : null);
      if ((c === 'TWD' || !c) && n < 10 && !m[g]) return null;
      if (qty && n === qty.n && !cur0.trim()) return null;
      if (per == null) per = new RegExp(PERZ + '|' + PERE + '|unit (?:price|cost)|per piece', 'i').test(ctx) ? true : /總預算|總共|總額|總價|全部|整批|\btotal\b|in total|overall|altogether|whole order/i.test(ctx) || n >= (c === 'TWD' || !c ? 20000 : c === 'JPY' ? 100000 : 1000) ? false : null;
      const b = { n, per, cur: c };
      if (hi > n) b.max = hi;
      if (/以內|以内|以下|不超過|不要超過|不能超過|不高於|上限|最多|控制在|壓在|\b(?:under|below|max(?:imum)?|up to|within|no more than|at most|not (?:to )?exceed\w*|less than)\b/i.test(ctx)) b.cap = true;
      return b;
    };
    let m, b;
    // 一件 350、每件預算 350 元內、一件不超過 350、單價抓 180
    if ((m = t.match(new RegExp('(' + PERZ + ')[^\\d' + ZD + '$¥€£，,。；;？?！!\\n]{0,10}?' + AMT + NOTU, 'i'))) && (b = mk(m, 2, true, m[1]))) return b;
    // 350 元一件、250/件、$8 each、USD 8 per piece
    if ((m = t.match(new RegExp(AMT + '\\s*(?:(一\\s*件|一\\s*套)|(每\\s*件|每\\s*套|' + PERE + '))', 'i'))) && ((m[5] && !/十\s*$/.test(m[2])) || m[1] || m[4] || (m[6] && /^\s*\//.test(m[6])) || /預算|價|budget|price|cost|under|below|max|元|塊|\$/i.test(t.slice(Math.max(0, m.index - 16), m.index))) && (b = mk(m, 1, true, m[5] || m[6]))) return b;
    // 預算 30 萬、budget USD 5,000、目標價 200
    if ((m = t.match(new RegExp('(總預算|預算|經費|目標價|成本|價格|價位|價錢|報價)[^\\d' + ZD + '$¥€£。；;\\n]{0,10}?' + AMT + NOTU))) && (b = mk(m, 2, null, m[1]))) return b;
    if ((m = t.match(new RegExp('(budget(?:ed)?|target(?: price| cost| fob)?|price point|unit price|unit cost|under|around|below|max(?:imum)?)\\b\\D{0,16}?' + AMT + NOTU, 'i'))) && (m[2] || m[5]) && (b = mk(m, 2, null, m[1]))) return b;
    // 有幣別的金額：NT$180、USD 6.5、350 元
    if ((m = t.match(new RegExp('(?:(?<![A-Za-z])(' + CURS + ')\\s*)(' + NUM + ')(?:\\s*(?:到|至|~|-|–|—|to)\\s*(?:' + CURS + ')?\\s*(' + NUM + '))?()' + NOTU, 'i'))) && (b = mk(m, 1, null, 'x'))) return b;
    if ((m = t.match(new RegExp('()(' + NUM + ')(?:\\s*(?:到|至|~|-|–|—|to)\\s*(' + NUM + '))?\\s*(元|塊錢?|美金|美元|USD|NTD|TWD|dollars?|bucks|日圓|日幣|円|yen|人民幣|歐元|euros?|港幣|英鎊)', 'i'))) && (b = mk(m, 1, null, 'x'))) return b;
    // 只有上限、沒有幣別：不超過 350、300 以內
    if ((m = t.match(new RegExp('(?:不超過|不要超過|不能超過|不高於|控制在|壓在)\\s*()(' + NUM + ')()()' + NOTU))) && (b = mk(m, 1, null, '上限'))) return b;
    if ((m = t.match(new RegExp('()(?<![\\d' + ZD + '\\/.])(' + NUM + ')()()\\s*(?:以內|以下)')))) { b = mk(m, 1, null, '上限'); if (b) return b; }
    return null;
  }

  /* ---------- 尺寸 ---------- */
  function findSizes(t) {
    const SZ = '(?:\\d?X{0,3}[SL]|XS|M)', up = s => s.toUpperCase(); let m;
    const rg = [...t.matchAll(new RegExp('(?<![A-Za-z])(' + SZ + ')\\s*[號碼]?\\s*(?:到|至|~|-|–|—|to)\\s*(' + SZ + ')(?![A-Za-z])', 'gi'))];
    if (rg.length) return { zh: rg.map(m => up(m[1]) + ' 到 ' + up(m[2])).join('；'), en: rg.map(m => up(m[1]) + ' to ' + up(m[2])).join('; ') };
    if ((m = t.match(new RegExp('(?<![A-Za-z])(' + SZ + '(?:\\s*[\\/、,，]\\s*' + SZ + '){2,})(?![A-Za-z])', 'i'))) || (m = t.match(new RegExp('(?<![A-Za-z])(' + SZ + '(?:\\s+' + SZ + '){2,})(?![A-Za-z])')))) { const s = up(m[1]).split(/\s*[\/、,，]\s*|\s+/); return { zh: s.join('、'), en: s.join(', ') }; }
    const bd = [...t.matchAll(new RegExp('(?<![A-Za-z])(' + SZ + ')\\s*(?:[號碼]\\s*\\d|[號碼]?\\s*(?:[:：x×*(（]\\s*\\d|\\d+\\s*件))', 'gi'))].map(x => up(x[1]));
    if (bd.length > 1) return { zh: bd.join('、'), en: bd.join(', ') };
    if ((m = t.match(new RegExp('(?:尺寸|尺碼|\\bsizes?\\b)[^A-Za-z\\d]{0,6}(' + SZ + ')\\s*(?:和|跟|與|及|and|&|\\/|、)\\s*(' + SZ + ')(?![A-Za-z])', 'i'))) || (m = t.match(new RegExp('(?<![A-Za-z])(' + SZ + ')\\s*[號碼]?\\s*(?:和|跟|與|及|and|&|\\/|、)\\s*(' + SZ + ')\\s*(?:sizes?\\b|[號碼]|兩個尺寸)', 'i')))) return { zh: up(m[1]) + '、' + up(m[2]), en: up(m[1]) + ', ' + up(m[2]) };
    if ((m = t.match(/(?:尺寸|尺碼|sizes?)[\s:：]*(\d{2,3})\s*(?:到|至|~|-|–|—|to)\s*(\d{2,3})(?!\s*(?:件|pcs))/i))) return { zh: `${m[1]} 到 ${m[2]}`, en: `${m[1]} to ${m[2]}` };
    if ((m = t.match(new RegExp('(?:尺寸|尺碼|\\bsizes?\\b)[\\s:：是為只要做全部都]{0,5}(' + SZ + ')\\s*[號碼]?(?=\\s*(?:$|[，,。.;；、]|only\\b|就好|而已|即可))|(?<![A-Za-z])(' + SZ + ')\\s*[號碼](?![A-Za-z\\d])', 'i')))) { const s = up(m[1] || m[2]); return { zh: `${s}（單一尺寸）`, en: `${s} only` }; }
    if (/軍規尺寸|依軍規/.test(t)) return { zh: '依軍規尺寸', en: 'Per military size specification' };
    if (/依[^,，。]{0,8}(?:尺寸|尺碼)表?|尺寸表|size chart|spec(?:ified)? sizes/i.test(t)) return { zh: '依指定尺寸表', en: 'Per the specified size chart' };
    if (/均碼|單一尺寸|[Ff]\s*碼|one size|free size/i.test(t)) return { zh: '單一尺寸', en: 'One size' };
    if (/兒童|童裝|小朋友|\byouth\b|\bkids?\b/i.test(t)) return { zh: '含兒童尺寸', en: 'Incl. youth sizes' };
    if (/男女|unisex|men'?s and women'?s/i.test(t)) return { zh: '男女款', en: "Men's and women's" };
    return null;
  }

  const USES = [
    ['機關|政府|公家|公部門|標案|招標|投標|競標|開標|國防|軍方|軍用|軍規|警察|消防|government|public sector|\\btenders?\\b|\\bbid(?:ding)?\\b|military|defen[sc]e', '機關採購', 'Government procurement'],
    ['路跑|馬拉松|(?:fun|company|charity|road|trail|park|city|colou?r|\\d+\\s?k(?:m)?)\\s+run\\b|running (?:event|club|team|group|festival)|\\brunners?\\b|marathon|\\brace\\b', '路跑活動', 'Running event'],
    ['制服|工作服|uniforms?|workwear|\\bstaff\\b', '企業制服', 'Corporate uniform'],
    ['學校|校服|班服|系服|學生|畢業|\\bschool\\b|students?|university|college|campus|graduation', '學校團體', 'School'],
    ['球隊|校隊|系隊|車隊|啦啦隊|(?:sports?|football|soccer|basketball|baseball|volleyball|cycling|rugby|cricket|hockey|esports?|dragon boat|swim(?:ming)?|track)\\s+team|team (?:kit|jerseys?|uniforms?|wear)|\\bclub\\b|league|\\bsquad\\b', '球隊', 'Team kit'],
    ['販售|販賣|試賣|上架|銷售|零售|開賣|電商|網拍|周邊|週邊|要賣|來賣|賣的|retail|resale|\\bsell(?:ing)?\\b|\\bmerch|collection|online (?:store|shop)', '品牌販售', 'Retail'],
    ['品牌|代工|\\bOEM\\b|\\bODM\\b|private label|\\bbrand\\b', '品牌訂單', 'Brand order'],
    ['贈品|禮品|紀念(?![衫服Tt])|giveaways?|\\bgifts?\\b|promo(?:tional)?|souvenirs?', '贈品', 'Promotional'],
    ['團服|員工旅遊|尾牙|活動|社團|迎新|紀念[衫服Tt]|營隊|運動會|志工|進香|競選|選舉|造勢|\\bevents?\\b|company (?:trip|outing)|volunteers?|festival|conference', '活動團服', 'Event wear']
  ];
  const METHOD = { screen: ['傳統網版', 'Screen printing'], dtg: ['數位直噴', 'Direct-to-garment'], sub: ['數位昇華', 'Dye sublimation'] };

  function parseBrief(text, now) {
    const raw = String(text || '');
    const t0 = raw.replace(/[０-９Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/／/g, '/').replace(/＄/g, '$').replace(/％/g, '%').replace(/[～〜]/g, '~').replace(/－/g, '-').replace(/\u3000/g, ' ');
    const N = negate(t0), t = N.pos, r = { raw }, has = re => re.test(t);
    let m;
    now = day0(now || new Date());

    // 品項
    const g = findGarments(t);
    if (g) r.garment = g; else if ((m = t.match(VAGUE_G))) r.garmentVague = m[0];

    // 顏色（可以不只一個）
    const cs = findColors(t);
    // 「藍色還是深藍還沒決定」：還沒決定的顏色也列出來，但標成未定，不當成客人已經選好
    const ucs = findColors(N.unsure); ucs.forEach(c => cs.some(x => x.zh === c.zh) || cs.push(c)); if (ucs.length) cs.or = true;
    r.colors = cs.map(c => ({ zh: c.zh, en: c.en, hex: c.hex, pattern: c.pattern }));
    if (r.colors.length) r.color = r.colors[0];
    if (cs.or) r.colorOr = true;
    if (r.colors.length > 1 && has(/各半|各一半|一半一半|half and half|50\s*\/\s*50|split evenly|equal split/i)) r.colorSplit = true;
    if ((m = t.match(/(?:pantone|pms|潘通)\s*#?\s*(\d{2,4}(?:-\d{4})?(?:\s?[A-Z]{1,3}\b)?)/i))) r.pantone = m[1].toUpperCase().replace(/\s+/g, ' ');

    // 數量
    const q = findQty(t, r.colors, g && g.more && !g.or ? 1 + g.more.length : 1);
    if (q) r.qty = q;
    else if ((m = t.match(/(?:[一二兩三四五六七八九]?十幾|幾十|幾百|幾千|百來|上百|上千|近百|近千|破百|破千|上萬|近萬|數十|數百|數千|(?:a )?few (?:dozen|hundred|thousand)|(?:a )?couple (?:of )?(?:dozen|hundred|thousand)|several (?:dozen|hundred|thousand)|hundreds of|thousands of)\s*(?:件|套|pcs|pieces)?/i))) r.qtyVague = m[0].trim();
    else if ((m = t.match(/\d+\s*(?:個)?人(?![民員工])|\d+\s+(?:people|staff|employees|students|members|runners|players)\b/i))) r.qtyVague = m[0].trim();

    // 布料
    r.funcs = FUNCS.filter(f => new RegExp(f[0], 'i').test(t)).map(f => ({ zh: f[1], en: f[2] }));
    if (r.funcs.some(f => f.zh === '刷毛')) r.funcs = r.funcs.filter(f => f.zh !== '保暖');
    if ((m = t.match(/(\d{2,3})\s*(?:g\/?m²?2?|gsm|克|磅|g\b)/i)) || (m = t.match(/(\d{1,2}(?:\.\d)?)\s*(?:oz\b|盎司|磅)/i))) r.gsm = m[0].trim();

    // 圖案與印花：先看沒被否定的部分有沒有提到印花，再看被否定的是哪些
    const ms = findMethods(t), xm = findMethods(N.neg), um = findMethods(N.unsure), pos = findPos(t);
    const partOnly = s => !/印|繡|圖|字|標|logo|print|embroid|stitch|graphic|artwork|design|text|sublimat|transfer/i.test(s);
    let xpos = [], posEmb = false;
    N.spans.forEach(s => {
      let ps = findPos(s, true); if (!ps.length) return;
      if (partOnly(s)) ps = ps.filter(p => !/^(?:pocket|hood|collar|shoulder)$/.test(p.key)); // 「不要口袋」是款式，不是印花位置
      ps.forEach(p => xpos.some(x => x.key === p.key) || xpos.push(p));
      if (!ps.length || plainNo(s) || !/在|於|\b(?:on|at|across|to)\b|(?:不要|不用|不需要|不必|不)(?:刺繡|電繡|繡)/i.test(s)) return;
      // 否定的是那個位置：同一句裡的做法不算被排除，視為客人要用的做法
      findMethods(s).list.forEach(x => { xm.list = xm.list.filter(y => y.key !== x.key); if (!ms.list.some(y => y.key === x.key)) ms.list.push(x); });
      if (/刺繡|繡|電繡|embroid/i.test(s)) posEmb = true;
    });
    // 同一種做法又說要又說不要：判斷不了，不當成指定，列入追問
    const clash = ms.list.filter(x => xm.list.some(y => y.key === x.key));
    if (clash.length) ms.list = ms.list.filter(x => !clash.includes(x));
    const sure = has(HAS_DECO) || ms.list.length || pos.length || clash.length;
    const emb = posEmb || has(/刺繡|繡|電繡|embroid|\bstitched\b/i), xemb = !emb && /刺繡|繡|電繡|embroid/i.test(N.neg);
    const notM = xm.list.filter(x => !ms.list.some(y => y.key === x.key) && !clash.some(y => y.key === x.key)).map(x => ({ key: x.key, zh: x.zh, en: x.en }));
    if (xemb) notM.push({ key: 'emb', zh: '刺繡', en: 'Embroidery' });
    const excl = xpos.filter(x => !pos.some(p => p.key === x.key || (/^all|^front$|^frontF$/.test(p.key) && /^front/.test(x.key) && p.key !== 'allB') || (/^all$|^allB$/.test(p.key) && x.key === 'back')));
    const anyNo = N.spans.some(plainNo) || has(NONE_W);
    // 「還沒決定要網版還是直噴」：做法還沒定，但確實要印
    if (!ms.list.length && um.list.length && (sure || !anyNo)) { ms.list = um.list; ms.or = true; }
    if (sure || (!anyNo && (ms.list.length || HAS_DECO.test(N.unsure) || notM.some(x => /^(?:screen|dtg|sub|tf)$/.test(x.key))))) {
      const cm = t.match(new RegExp('(?<![' + C1 + '])(\\d+|[一二兩三四五六七八九十]+)\\s*色(?!的?衣|系|\\s*[Tt]\\s*恤|\\s*[Pp][Oo][Ll][Oo]|各)')) || t.match(new RegExp('\\b(' + ENUM + ')[- ]colou?r\\b(?!s)', 'i')) || t.match(new RegExp('\\b(' + ENUM + ')[- ]?colou?rs?\\s+(?:print|logo|artwork|design|graphic)', 'i')) || t.match(/\b(\d)\s?c\b(?!\s*°)/i) || t.match(new RegExp('\\b(' + ENUM + ')[- ]?colou?rs?\\s+(?:on\\s+)?(?:the\\s+)?(?:front|back|chest|sleeves?|left|right)\\b|(?:print\\w*|screen\\w*|logo|artwork)\\s+(?:in\\s+|with\\s+)?(' + ENUM + ')\\s+colou?rs?\\b', 'i'));
      r.deco = {
        pos, colors: has(/單色|一色|single[- ]colou?r|mono(?:chrome)?\b/i) ? 1 : has(/雙色/) ? 2 : cm ? (n => (n >= 1 ? n : null))(cnNum(String(cm[1] || cm[2]).replace(/^an?$/i, '1'))) : null, gradient: has(/漸層|漸變|照片|寫實|全彩|彩色照|gradient|photo|full[- ]colou?r|\bCMYK\b/i), embroidery: emb,
        mixed: emb && has(/印(?!象)|print|昇華|sublimat/i) && t.replace(/刺繡|電繡|繡[^，,。]{0,6}/g, '').match(/印|print|昇華|sublimat/i) != null,
        personal: has(/號碼|背號|姓名|名字|每件不同|(?:individual|player|different|custom) (?:names?|numbers?)|names? and numbers?/i),
        personalEmb: has(/繡[^，,。；;]{0,6}(?:號碼|背號|姓名|名字)|(?:號碼|背號|姓名|名字)[^，,。；;]{0,4}繡|embroider\w*\s+(?:[a-z]+\s+){0,2}(?:names?|numbers?|initials)|(?:names?|numbers?|initials)\s+(?:[a-z]+\s+){0,2}embroider/i),
        embOr: emb && (has(/(?:印刷?|網[版板]|網印|絲印|直噴|昇華|轉印|print\w*)\s*的?\s*(?:或者?是?|還是|\/|or)\s*(?:用|是)?\s*(?:刺繡|電繡|繡|embroid)|(?:刺繡|電繡|繡|embroid\w*)\s*的?\s*(?:或者?是?|還是|\/|or)\s*(?:用|是)?\s*(?:印|網[版板]|網印|絲印|直噴|昇華|轉印|(?:screen[- ]?)?print)/i) || HAS_DECO.test(N.unsure) && /刺繡|電繡|繡|embroid/i.test(N.unsure)),
        named: ms.list.length ? ms.list[0].key : null, methods: ms.list.map(x => ({ key: x.key, zh: x.zh, en: x.en })), methodOr: ms.or, digital: ms.digital && !ms.list.some(x => x.key === 'dtg' || x.key === 'sub')
      };
      if (excl.length) r.deco.excl = excl;
      if (notM.length) r.deco.notMethods = notM;
      if (clash.length) r.deco.clash = clash.map(x => ({ key: x.key, zh: x.zh, en: x.en }));
    } else if (anyNo) r.deco = { none: true };
    else if (excl.length) r.deco = { pos: [], excl, onlyExcl: true, methods: [], colors: null }; // 只說了哪裡不印，其他位置沒提

    // 尺寸
    const sz = findSizes(t); if (sz) r.sizes = sz;

    // 交期
    const d = findDue(t, now);
    if (d && d.k === 'day') {
      r.due = { prec: 'day', date: fmt(d.d), iso: iso(d.d), days: Math.round((d.d - now) / DAY) };
      if (d.d < now) r.due.past = true; if (d.roc) r.due.roc = d.roc; if (d.rolled) r.due.rolled = d.rolled; if (d.to) r.due.to = fmt(d.to);
      // 「2/20 活動，要提前一週到」：讀到的是活動日，不是交貨日
      if (/提前|提早|(?:之?前)\s*[一二兩三四五六七八九十\d]+\s*(?:天|週|周|個?禮拜|個?星期)|(?<![月\/\d年])[一二兩三四五六七八九十\d]+\s*(?:天|週|周|個?禮拜|個?星期)\s*前(?=\s*(?:到|交|收|拿|送|出|要|給|$|[，,。]))|\b(?:an?|one|two|three|\d+)\s+(?:weeks?|days?)\s+(?:before|prior|earlier|ahead|in advance)\b/i.test(t))
        r.due = { prec: 'vague', zh: `${r.due.date} 之前要提前到貨，確切到貨日待確認`, en: `Needed ahead of ${r.due.date} (exact delivery date to confirm)` };
    } else if (d && d.k === 'month') {
      r.due = { prec: 'month', y: d.y, m: d.m, part: d.part, zh: `${d.y} 年 ${d.m} 月${{ early: '上旬', mid: '中旬', late: '下旬' }[d.part] || ''}`, en: `${{ early: 'Early ', mid: 'Mid-', late: 'Late ' }[d.part] || ''}${MNAME[d.m - 1]} ${d.y}` };
      if (d.y * 12 + d.m - 1 < now.getFullYear() * 12 + now.getMonth()) r.due.past = true; if (d.roc) r.due.roc = d.roc; if (d.rolled) r.due.rolled = d.rolled;
    } else if (d) r.due = { prec: 'vague', zh: d.zh, en: d.en };
    if ((m = t.match(new RegExp('分\\s*(' + NUM + ')\\s*(?:批|次)|\\b(' + ENUM + ')\\s+(?:shipments|batches|drops|deliveries)\\b', 'i')))) r.batches = cnNum(m[1] || m[2]);

    // 預算
    const b = findBudget(t, r.qty, t0); if (b) r.budget = b;

    // 用途
    const ut = t.replace(/品牌\s*(?:logo|標誌|標籤|商標|名稱?|字樣|色)|brand(?:ed)?\s+(?:logo|name|colou?rs?|mark)|production run|sample run|first run|test run|trial run/gi, ' ');
    const use = USES.find(u => new RegExp(u[0], 'i').test(ut));
    if (use) r.use = { zh: use[1], en: use[2] };
    r.mit = has(/台灣製|臺灣製|MIT|在地製造|made in taiwan/i);
    r.route = route(r);
    r.category = category(r);
    r.questions = questions(r);
    const got = { garment: r.garment && !r.garment.or, qty: r.qty, color: (r.color && !r.colorOr) || r.pantone, fabric: r.funcs.length || r.gsm, deco: r.deco && !r.deco.onlyExcl, sizes: r.sizes, due: r.due && r.due.prec !== 'vague', budget: r.budget, use: r.use };
    r.total = 9; r.done = Object.values(got).filter(Boolean).length;
    return r;
  }

  // 印花方式只在三種裡建議：傳統網版、數位直噴、數位昇華。客人指定了就照客人說的；客人排除的不建議；刺繡與其他做法另外標示
  function route(r) {
    const d = r.deco; if (!d || d.none || d.onlyExcl) return null;
    const cotton = r.funcs.some(f => f.zh === '棉'), dark = r.color && lum(r.color.hex) < 0.45;
    const all = d.pos.some(p => /^all/.test(p.key)), q = r.qty ? r.qty.n.toLocaleString('en-US') : '';
    const embZh = '刺繡不在三種印花方式之內，做法由業務另行確認。', embEn = 'Embroidery sits outside our three print methods, so the sales team will confirm how it is handled.';
    const ex = d.notMethods || [], exZh = ex.length ? `已排除：${ex.map(x => x.zh).join('、')}。` : '', exEn = ex.length ? ` Ruled out: ${ex.map(x => x.en.toLowerCase()).join(', ')}.` : '';
    const ms = d.methods || [];
    const pers = d.personal && !d.personalEmb; // 名字、號碼是用繡的，就不影響印法建議
    if (d.embOr) return { key: 'ask', undecided: true, zh: (ms.length ? ms.map(x => x.zh).join(' 或 ') : '印刷') + ' 或 刺繡（尚未決定）', en: (ms.length ? ms.map(x => x.en).join(' or ') : 'Print') + ' or embroidery (not decided)', why: '您提到印刷和刺繡都可以，還沒有決定用哪一種。' + exZh, whyEn: 'You mentioned both print and embroidery and have not settled on one yet.' + exEn };
    if (d.embroidery && !d.mixed && !ms.length) return { key: 'emb', zh: '刺繡', en: 'Embroidery', why: '需求指定刺繡。' + embZh + exZh, whyEn: 'Embroidery was requested. ' + embEn + exEn };
    let o;
    if (ms.length && d.methodOr) o = { key: 'ask', undecided: true, zh: ms.map(x => x.zh).join(' 或 ') + '（尚未決定）', en: ms.map(x => x.en).join(' or ') + ' (not decided)', why: ms.length > 1 ? '您提到不只一種做法，還沒有決定用哪一種。' : `您提到${ms[0].zh}，但還沒有決定。`, whyEn: ms.length > 1 ? 'You mentioned more than one method and have not settled on one yet.' : `You mentioned ${ms[0].en.toLowerCase()} but have not settled on it yet.` };
    else if (ms.length > 1) o = { key: 'ask', said: true, zh: ms.map(x => x.zh).join('、'), en: ms.map(x => x.en).join(', '), why: '您指定了不只一種做法，各用在哪個位置由業務確認。', whyEn: 'You specified more than one method; the sales team will confirm which goes where.' };
    else if (ms.length && !METHOD[ms[0].key]) o = { key: 'ask', zh: ms[0].zh, en: ms[0].en, said: true, why: `您指定${ms[0].zh}。${ms[0].zh}不在三種印花方式之內，做法由業務另行確認。`, whyEn: `You asked for ${ms[0].en.toLowerCase()}. It sits outside our three print methods, so the sales team will confirm how it is handled.` };
    else if (ms.length) {
      const k = ms[0].key, warn = k === 'sub' && (cotton || dark);
      o = { key: k, zh: METHOD[k][0], en: METHOD[k][1], said: true,
        why: `您指定${METHOD[k][0]}。` + (k === 'sub' ? (warn ? `昇華的前提是淺色聚酯布料，${dark ? '深色底' : ''}${dark && cotton ? '與' : ''}${cotton ? '棉質布料' : ''}是否可行需由業務確認。` : '昇華的前提是淺色聚酯布料。') : k === 'screen' && dark ? '深色底需要先印一層白色墊底。' : ''),
        whyEn: `You specified ${METHOD[k][1].toLowerCase()}.` + (k === 'sub' ? (warn ? ` Sublimation needs light-coloured polyester, so ${dark ? 'a dark body' : ''}${dark && cotton ? ' and ' : ''}${cotton ? 'cotton fabric' : ''} will need confirming with our sales team.` : ' Sublimation needs light-coloured polyester.') : k === 'screen' && dark ? ' A dark body needs a white underbase first.' : '') };
    }
    else if (d.digital) o = { key: 'ask', undecided: true, zh: '數位印刷（直噴或昇華待確認）', en: 'Digital print (direct-to-garment or sublimation to confirm)', why: '您提到數位印刷，還需要確認是直噴還是昇華。', whyEn: 'You mentioned digital printing; we still need to confirm whether that means direct-to-garment or sublimation.' };
    else if ((all || pers) && !cotton && !dark) o = { key: 'sub', why: (all ? '滿版圖案' : '每件姓名或號碼不同') + '，適合數位昇華。前提是淺色的聚酯布料。', whyEn: (all ? 'All-over artwork' : 'Individual names or numbers') + ' suits sublimation, provided the fabric is light-coloured polyester.' };
    else if (d.gradient || pers || (d.colors && d.colors > 6)) o = { key: 'dtg', why: (d.gradient ? '圖案有漸層或照片' : pers ? '每件內容不同' : '顏色超過六色') + '，逐色開網版不划算。', whyEn: (d.gradient ? 'Gradients or photographic artwork' : pers ? 'Each piece is different' : 'More than six colours') + ' would make separate screens uneconomical.' };
    else if (r.qty && r.qty.n < 50) o = { key: 'dtg', why: `數量 ${q} ${r.qty.unit}，網版的開版費不容易攤平。`, whyEn: `At ${q} pieces, screen set-up costs are hard to spread.` };
    else o = { key: 'screen', why: `${d.colors ? d.colors + ' 色圖案' : '顏色數尚未提供，先以少色標誌估算'}${r.qty ? `、${q} ${r.qty.unit}` : ''}，開版費可以攤平。${dark ? '深色底需要先印一層白色墊底。' : ''}`, whyEn: `${d.colors ? d.colors + '-colour artwork' : 'Colour count not given, so a simple logo is assumed.'}${d.colors ? (r.qty ? ` at ${q} pieces spreads` : ' spreads') : (r.qty ? ` At ${q} pieces,` : ' Screen printing spreads')}${d.colors || !r.qty ? ' screen set-up costs well.' : ' screen set-up costs spread well.'}${dark ? ' A dark body needs a white underbase first.' : ''}` };
    // 系統原本要建議的做法如果被客人排除，就不建議，交給業務
    if (!o.said && !o.undecided && [...ex, ...(d.clash || [])].some(x => x.key === o.key)) o = { key: 'ask', zh: '由業務建議', en: 'To be advised', why: '其餘做法由業務依圖案、布料與數量建議。', whyEn: 'Our sales team will advise on the remaining options from your artwork, fabric and quantity.' };
    if (!o.zh) { o.zh = METHOD[o.key][0]; o.en = METHOD[o.key][1]; }
    if (d.embroidery) { o.zh += '，另有刺繡'; o.en += ', plus embroidery'; o.why += embZh; o.whyEn += ' ' + embEn; }
    o.why += exZh; o.whyEn += exEn;
    return o;
  }
  // 對應到詢價單的四個產品類別
  function category(r) {
    const g = r.garment; if (!g || g.or) return null; // 品項還沒決定就不替客人選分類
    const f = r.funcs.map(x => x.zh), sporty = f.some(x => /排汗|涼感|UV|彈性|網眼/.test(x)) || (r.use && /路跑|球隊/.test(r.use.zh)) || /球衣|排汗衣|運動服|車衣|jersey|cycling|training/i.test(r.raw);
    if (g.shape === 'polo') return 'polo';
    if (g.shape === 'hoodie' || g.zh === '大學 T') return 'casual';
    if (g.shape === 'jacket') return /防寒|羽絨/.test(g.zh) ? 'other' : 'sport';
    if (g.shape === 'tee' || g.knit) return sporty ? 'sport' : 'knit';
    if (g.shape === 'long') return sporty ? 'sport' : 'casual';
    return 'sport';
  }
  // 業務接著會問的事：先問讀到但需要確認的，再問完全沒提到的。已經讀到的不問
  function questions(r) {
    const q = [], d = r.deco, due = r.due, g = r.garment, has = d && !d.none, nn = n => n.toLocaleString('en-US');
    const add = (c, zh, en) => c && q.push({ zh, en });
    add(due && due.past, due && due.prec === 'day' ? `交期 ${due.date}${due.roc ? `（民國 ${due.roc} 年）` : ''}已經過了，請確認年份。` : `交期${due && due.zh}已經過了，請確認年份。`, due && due.prec === 'day' ? `The date ${due.date} has already passed. Could you confirm the year?` : `${due && due.en} has already passed. Could you confirm the year?`);
    add(due && due.rolled && !due.past, `今年的 ${due && due.rolled} 已經過了，交期是明年的 ${due && (due.date || due.zh)} 嗎？`, `${due && due.rolled} has already passed this year. Do you mean ${due && (due.date || due.en)}?`);
    add(due && due.prec === 'month' && !due.past && !due.rolled, `${due && due.zh}的哪一天之前要到貨？`, `Which day in ${due && due.en ? due.en.replace(/^(Early|Mid-|Late) ?/, '') : ''} is the latest in-hand date?`);
    add(due && due.prec === 'vague', '請給一個確切的到貨日期。', 'Could you give an exact in-hand date?');
    add(!g, r.garmentVague ? `「${r.garmentVague}」是哪一種？短袖、POLO 衫、外套或褲子。` : '要做哪一種衣服？短袖、POLO 衫、外套或褲子。', 'Which garment: tee, polo, jacket or pants?');
    add(g && g.or, g && g.more ? `要做${g.zh}還是${g.more.map(x => x.zh).join('、')}？` : '', g && g.more ? `Which is it: ${g.en.toLowerCase()} or ${g.more.map(x => x.en.toLowerCase()).join(', ')}?` : '');
    add(g && g.assumed, '款式是短袖圓領嗎？還是長袖、POLO 領或背心？', 'Is it a short-sleeve crew neck, or long-sleeve, polo collar or sleeveless?');
    add(!r.qty, r.qtyVague ? `「${r.qtyVague}」大約是幾件？請給一個數字。` : '大約要做幾件？分幾款、幾個顏色？', r.qtyVague ? `Roughly how many pieces is "${r.qtyVague}"? One number, please.` : 'Roughly how many pieces, across how many styles and colours?');
    add(r.qty && !r.qty.exact, r.qty && (r.qty.max || r.qty.cap) ? '數量先以哪一個數字報價？' : r.qty && r.qty.list ? `總數量是 ${nn(r.qty.n)} ${r.qty.unit}嗎？` : '一共幾個顏色或款式？總數量是多少？', r.qty && (r.qty.max || r.qty.cap) ? 'Which quantity should we quote on first?' : r.qty && r.qty.list ? `Is the total ${nn(r.qty.n)} pieces?` : 'How many colours or styles, and what is the total quantity?');
    add(r.colorOr, r.colors.length > 1 ? `底色要${r.colors.map(c => c.zh).join('還是')}？` : `底色確定是${r.colors[0] ? r.colors[0].zh : ''}嗎？`, r.colors.length > 1 ? `Which body colour: ${r.colors.map(c => c.en.toLowerCase()).join(' or ')}?` : `Is the body colour definitely ${r.colors[0] ? r.colors[0].en.toLowerCase() : ''}?`);
    const mz = d && d.methods ? d.methods.map(x => x.zh) : [], me = d && d.methods ? d.methods.map(x => x.en.toLowerCase()) : [];
    add(has && d.clash, `您同時提到要與不要「${d && d.clash ? d.clash.map(x => x.zh).join('、') : ''}」，請確認要不要用。`, `Your brief both asks for and rules out ${d && d.clash ? d.clash.map(x => x.en.toLowerCase()).join(', ') : ''}. Could you confirm?`);
    add(has && r.route && r.route.undecided, d && d.embOr ? `要用${mz.length ? mz.join('、') : '印的'}還是刺繡？` : d && d.digital ? '數位印刷是指直噴還是昇華？' : mz.length > 1 ? `印法要用${mz.join('還是')}？` : `印法確定要用${mz[0]}嗎？`, d && d.embOr ? `Which do you prefer: ${me.length ? me.join(', ') : 'print'} or embroidery?` : d && d.digital ? 'By digital print, do you mean direct-to-garment or sublimation?' : me.length > 1 ? `Which method: ${me.join(' or ')}?` : `Is ${me[0]} confirmed as the method?`);
    add(has && !d.colors && !d.gradient && r.route && r.route.key === 'screen', '圖案有幾個顏色？有沒有 AI 或 PDF 原始檔？', 'How many colours are in the artwork, and is a vector file (AI or PDF) available?');
    add(has && !d.pos.length, d && d.onlyExcl ? '其他位置要印嗎？印在哪裡、大約幾公分寬？' : '圖案放在哪個位置？大約幾公分寬？', d && d.onlyExcl ? 'Is anything printed elsewhere? Where, and how wide in cm?' : 'Where does the artwork go, and how wide is it in cm?');
    add(has && d.pos.some(p => p.key === 'leg'), '褲管的圖案在左邊、右邊，還是兩邊都要？', 'Is the leg artwork on the left, the right or both legs?');
    add(has && d.pos.some(p => p.key === 'sleeve'), '袖子的圖案在左袖、右袖，還是兩邊都要？', 'Is the sleeve artwork on the left, the right or both sleeves?');
    add(has && d.pos.some(p => p.key === 'allQ'), '滿版是整件都印，還是只有正面？', 'Is the all-over print on the whole garment or the front only?');
    add(!d, '需要印花或標誌嗎？', 'Is any print or logo required?');
    add(!due, '哪一天一定要拿到？是活動日還是上架日？', 'What is the in-hand date, and is it an event or a launch?');
    add(!r.funcs.length && !r.gsm, '布料有沒有要求？例如排汗、純棉或指定磅數。', 'Any fabric requirements: composition, function or weight?');
    const adult = r.use && /機關|制服/.test(r.use.zh); // 機關與制服不問兒童尺寸
    add(!r.sizes, adult ? '尺寸從幾號到幾號？各尺寸的數量怎麼分？' : '尺寸從幾號到幾號？需要兒童尺寸嗎？', adult ? 'What size range is needed, and how is the quantity split by size?' : 'What size range is needed? Any youth sizes?');
    add(!r.color && !r.pantone, '底色是什麼？有沒有 Pantone 色號？', 'What is the body colour? Is there a Pantone reference?');
    add(!r.budget, '每件的預算大約多少？', 'What is the target price per piece?');
    add(r.budget && !r.budget.open && (r.budget.per === null || !r.budget.cur), r.budget && !r.budget.cur ? '預算的幣別是新台幣還是美金？' : '預算是每件的單價，還是整批的總額？', r.budget && !r.budget.cur ? 'Is the budget in TWD or USD?' : 'Is the budget per piece or for the whole order?');
    add(!r.use, '這批是活動用、制服，還是要販售？', 'What is the end use: event, uniform or retail?');
    return q;
  }
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; }

  const api = { cnNum, enNum, negate, dueDate, findDue, findPos, findColors, findQty, findBudget, parseBrief, category, lum, fmt, iso };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YP = api;
})(this);
