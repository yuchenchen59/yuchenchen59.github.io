/* 純函式：把一段中文或英文的需求描述拆成開發單欄位。瀏覽器與 Node 都能跑，測試見 parse.test.js
   原則：讀不準的不猜。日期只說到月份就只記月份；泛稱（衣服、球衣）標成假設或追問；已經讀到的不再追問。 */
(function (root) {
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const EN = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  function cnNum(s) {
    s = String(s).replace(/[,，\s]/g, '');
    let m;
    if (s.toLowerCase() in EN) return EN[s.toLowerCase()];
    if (/^\d+(\.\d+)?$/.test(s)) return +s;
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
  const NUM = '(?:\\d[\\d,]*(?:\\.\\d+)?\\s*[百千萬]?|[一二兩三四五六七八九十百千萬零]+)';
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
    const Y = now.getFullYear(), M = now.getMonth(), c = [];
    const add = (m, o) => c.push(Object.assign({ i: m.index, n: m[0].length }, o));
    const each = (re, f) => { for (const m of t.matchAll(re)) f(m); };
    const ok = (y, mo, d) => mo >= 1 && mo <= 12 && d >= 1 && d <= eom(y, mo - 1).getDate();
    const yr = (ad, roc, rel) => ad ? { y: +ad } : roc ? { y: +roc + 1911, roc: +roc } : rel ? { y: Y + { 今年: 0, 明年: 1, 後年: 2 }[rel] } : null;
    const day = (m, y, mo, d) => {
      mo = cnNum(mo); d = cnNum(d);
      if (y) { if (ok(y.y, mo, d)) add(m, { k: 'day', d: new Date(y.y, mo - 1, d), ex: 1, roc: y.roc }); return; }
      let dt = ok(Y, mo, d) ? new Date(Y, mo - 1, d) : null;
      if (!dt || dt < now) dt = ok(Y + 1, mo, d) ? new Date(Y + 1, mo - 1, d) : null;
      if (dt) add(m, { k: 'day', d: dt });
    };
    const month = (m, y, mo, part) => {
      mo = cnNum(mo); if (!(mo >= 1 && mo <= 12)) return;
      const yy = y ? y.y : mo - 1 < M ? Y + 1 : Y;
      if (part === 'end') add(m, { k: 'day', d: eom(yy, mo - 1), ex: y ? 1 : 0, roc: y && y.roc });
      else add(m, { k: 'month', y: yy, m: mo, part, ex: y ? 1 : 0, roc: y && y.roc });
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
    each(new RegExp('(?:(20\\d\\d)\\s*年|(?:民國\\s*)?(1[0-4]\\d)\\s*年|(今年|明年|後年))?\\s*的?\\s*(?<![\\d\\/.])(' + MD + ')\\s*月\\s*份?\\s*的?\\s*(?:(' + MD + ')\\s*' + after + '|(底|末|初|上旬|中旬|下旬|中))?', 'g'), m => {
      const y = yr(m[1], m[2], m[3]);
      if (m[5]) day(m, y, m[4], m[5]); else month(m, y, m[4], PART[m[6]]);
    });
    // 3/15、12/5（沒有年份就取下一個還沒到的那一天）
    each(/(?<![\d\/.\-$])(\d{1,2})\s*\/\s*(\d{1,2})(?![\d\/]|\s*(?:吋|寸|inch|"|碼|袖|分))/g, m => { const a = +m[1], b = +m[2]; if (a > 12 && b <= 12) day(m, null, b, a); else day(m, null, a, b); });
    // 下個月15號、下個月底、這個月底、下個月
    each(new RegExp('(下下個?月|下個?月|次月|這個?月|本月|當月)\\s*的?\\s*(?:(' + MD + ')\\s*' + after + '|(底|末|初|上旬|中旬|下旬|中))?', 'g'), m => {
      const off = /下下/.test(m[1]) ? 2 : /下|次/.test(m[1]) ? 1 : 0, f = new Date(Y, M + off, 1), y = { y: f.getFullYear() };
      if (m[2]) day(m, y, f.getMonth() + 1, m[2]); else month(m, y, f.getMonth() + 1, PART[m[3]]);
    });
    each(/(?<![\d一二三四五六七八九十個下本這當次份] ?)月底/g, m => add(m, { k: 'day', d: eom(Y, M) }));
    each(/(今年|明年|後年)?\s*(?:年底|年末)|(今年|明年|後年)底/g, m => { const y = yr(0, 0, m[1] || m[2]); add(m, { k: 'day', d: new Date(y ? y.y : Y, 11, 31), ex: y ? 1 : 0 }); });
    each(/(今年|明年|後年)(?:年?初|年?中|上半年|下半年)/g, m => add(m, { k: 'vague', zh: `${m[0]}（需要確切日期）`, en: `${m[0]} (exact date needed)` }));
    // 兩個月後、三週內、10 天後、半年後
    each(new RegExp('(?:(半個月)|(半年)|(' + NUM + ')\\s*個\\s*半\\s*月|(' + NUM + ')\\s*(個月|個?禮拜|個?星期|週|周|天|日|年))\\s*(後|之後|以後|內|之內|以內|左右)?', 'g'), m => {
      if (!m[6] && !/^\s*(?:就|要|交|出貨|拿|到貨|完成|做好)/.test(t.slice(m.index + m[0].length))) return;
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
      if (n > 0) add(m, { k: 'day', d: u === 'month' ? addMonths(now, n) : new Date(+now + n * (u === 'week' ? 7 : 1) * DAY) });
    });
    // 下週五、這週三、星期五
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
    each(/\b(?:ASAP|as soon as possible|urgent(?:ly)?|rush(?: order)?)\b/gi, m => add(m, { k: 'vague', zh: '盡快，還需要確切日期', en: 'As soon as possible (exact date needed)' }));
    each(/(?:農曆年|過年|春節|農曆新年|中秋節?|端午節?|聖誕節?|暑假|寒假|開學|校慶|運動會|尾牙|春酒|年會|比賽|賽事|開幕|展覽|展會|開賽|球季|活動)(?:之前|以前|前|當天)/g, m => add(m, { k: 'vague', zh: `「${m[0]}」，還需要確切日期`, en: 'Before a named event (exact date needed)' }));
    each(/\bbefore\s+(?:chinese new year|lunar new year|cny|christmas|the (?:event|race|season|launch|show|tournament))\b/gi, m => add(m, { k: 'vague', zh: `${m[0]}（需要確切日期）`, en: `${m[0][0].toUpperCase() + m[0].slice(1)} (exact date needed)` }));

    // 重疊的只留最前面、最長的；再挑最像「交貨期限」的那一個
    c.sort((a, b) => a.i - b.i || b.n - a.n);
    const kept = []; let end = -1;
    for (const x of c) if (x.i >= end) { kept.push(x); end = x.i + x.n; }
    let best = null;
    for (const x of kept) {
      const af = t.slice(x.i + x.n, x.i + x.n + 6), bf = t.slice(Math.max(0, x.i - 12), x.i);
      x.s = (x.k === 'vague' ? -5 : 0) + (/^\s*(?:之?前|以前|要|交|出貨|到貨|拿到|完成|截止|以內|內)/.test(af) ? 2 : 0)
        + (/(?:交期|交貨|出貨|到貨|最晚|最慢|最遲|期限|deliver\w*|\bby|before|due|in[- ]hand|ship\w*|deadline|需要|拿到|until|till)\s*(?:是|為|在|:|：|on|by|the)?\s*$/i.test(bf) ? 2 : 0)
        - (/^\s*(?:打樣|看樣|開會|下單|開始|確認|付款)/.test(af) ? 2 : 0);
      if (!best || x.s > best.s) best = x;
    }
    return best;
  }
  // 舊介面：只在讀得到確切日期時回傳 Date
  function dueDate(t, now) { const x = findDue(String(t), now); return x && x.k === 'day' ? x.d : null; }

  /* ---------- 品項 ----------  第五欄：1 = 泛稱（先假設成短袖圓領，並追問） */
  const GARMENTS = [
    [/防寒|羽絨|鋪棉|insulated|padded|puffer|cold[- ]weather|winter jackets?/i, '防寒夾克', 'Insulated jacket', 'jacket'],
    [/連帽(?:外套|夾克)|hooded jackets?/i, '連帽外套', 'Hooded jacket', 'jacket'],
    [/風衣|夾克|外套|jackets?\b|windbreakers?/i, '外套', 'Jacket', 'jacket'],
    [/帽\s*[Tt]|連帽|hood(?:ie|ed)/i, '連帽上衣', 'Hoodie', 'hoodie'],
    [/大學\s*[Tt]|衛衣|sweatshirts?|crew\s?neck sweat/i, '大學 T', 'Crewneck sweatshirt', 'long'],
    [/polo/i, 'POLO 衫', 'Polo shirt', 'polo'],
    [/背心|無袖|singlets?|tank|sleeveless|\bvests?\b/i, '背心', 'Singlet', 'tank'],
    [/車衣|自行車衣|單車衣|cycling (?:jerseys?|tops?|kits?|shirts?)|bike jerseys?/i, '自行車衣', 'Cycling jersey', 'tee'],
    [/長袖|long[- ]sleeved?/i, '長袖上衣', 'Long-sleeve top', 'long'],
    [/短褲|shorts\b/i, '短褲', 'Shorts', 'shorts'],
    [/長褲|運動褲|褲子|棉褲|pants\b|trousers|joggers/i, '長褲', 'Pants', 'pants'],
    [/[Tt]\s*恤|[Tt]-?shirts?\b|棉\s*[Tt]|短\s*[Tt]|\btees?\b|圓領衫/i, 'T 恤', 'T-shirt', 'tee'],
    [/短袖|short[- ]sleeved?/i, '短袖上衣', 'Short-sleeve top', 'tee'],
    [/球衣|排汗衣|排汗衫|運動服|運動上衣|運動衫|團服|班服|系服|隊服|上衣|jerseys?\b|\bshirts?\b|\btops?\b|\bkits?\b/i, '上衣', 'Top', 'tee', 1]
  ];
  const VAGUE_G = /衣服|服裝|成衣|制服|工作服|clothes|clothing|garments?|apparel|uniforms?|workwear|merch(?:andise)?\b/i;

  /* ---------- 顏色 ---------- */
  const C1 = '白黑紅藍黃綠灰橘橙紫';
  const one = ch => `(?<![空明告表坦])(?:純|全|素)?${ch}(?=色|底|款|[${C1}]|\\s*(?:[Tt]\\b|[Tt]\\s*恤|POLO|polo|帽|衫|衣|褲|外套|夾克|背心|短袖|長袖|球衣|上衣)|\\s*[、和與跟及\\/]\\s*[${C1}深淺]|[兩二三四雙]色)|(?<=[${C1}]色?\\s*[、和與跟及\\/]?\\s*)${ch}(?![外])`;
  const COLORS = [
    ['迷彩|\\bcamo(?:uflage)?\\b', '迷彩', 'Camouflage', '#5c6645', 'camo'],
    ['深藍|藏青|丈青|海軍藍|\\bnavy\\b', '深藍', 'Navy', '#1b2a4a'], ['天空藍|淺藍|水藍|light blue|sky blue', '淺藍', 'Light blue', '#8fc1e8'], ['寶藍|royal blue|' + one('藍') + '|\\bblue\\b', '藍', 'Blue', '#1f5fc4'],
    ['軍綠|橄欖綠?|\\bolive\\b|army green', '軍綠', 'Olive', '#5a6240'], ['墨綠|深綠|dark green|forest green|bottle green', '墨綠', 'Dark green', '#1f4d3a'],
    ['螢光黃|neon yellow|fluo(?:rescent)? yellow|hi[- ]?vis', '螢光黃', 'Fluo yellow', '#d9f11e'], ['螢光綠|neon green', '螢光綠', 'Neon green', '#6fe33a'], ['螢光橘|neon orange', '螢光橘', 'Neon orange', '#ff7a1a'],
    ['酒紅|暗紅|burgundy|maroon', '酒紅', 'Burgundy', '#6f1a2c'], ['粉紅|粉色|桃紅|\\bpink\\b', '粉紅', 'Pink', '#f0a3bd'],
    ['鐵灰|深灰|charcoal|dark gr[ae]y', '鐵灰', 'Charcoal', '#4a4d52'], ['麻灰|heather gr[ae]y|gr[ae]y marl', '麻灰', 'Heather grey', '#b9bcc0'],
    ['卡其|米色|米白|駝色|\\bbeige\\b|\\bsand\\b|khaki|\\bcream\\b|off[- ]white', '米', 'Sand', '#d9cbae'], ['咖啡色?|棕色|褐色|\\bbrown\\b', '咖啡', 'Brown', '#6b4a32'],
    ['土耳其藍|湖水綠|藍綠|\\bteal\\b|turquoise', '藍綠', 'Teal', '#17877f'],
    [one('黃') + '|\\byellow\\b', '黃', 'Yellow', '#f3c021'], [one('紅') + '|\\bred\\b', '紅', 'Red', '#d8232a'], [one('橘') + '|' + one('橙') + '|\\borange\\b', '橘', 'Orange', '#ee7320'],
    [one('紫') + '|\\bpurple\\b', '紫', 'Purple', '#69408f'], [one('綠') + '|\\bgreen\\b', '綠', 'Green', '#1d8a4b'], ['淺灰|' + one('灰') + '|\\bgr[ae]y\\b', '灰', 'Grey', '#a3a6aa'],
    [one('黑') + '|\\bblack\\b', '黑', 'Black', '#1c1c1e'], [one('白') + '|\\bwhite\\b', '白', 'White', '#ffffff']
  ];
  const ECOL = '(?:white|black|red|blue|navy|yellow|green|gr[ae]y|orange|purple|pink|gold|silver|neon \\w+|fluo \\w+)';
  const INKW = '字樣?|logo|LOGO|標誌|商標|圖案?|印花|印刷|號碼|背號|姓名|名字|刺繡|繡|線條?|條紋|滾邊|外框|框|墨';
  function findColors(t) {
    // 印花本身的顏色（白字、紅色和白色的 logo、white logo）不算底色
    const zc = `(?:[深淺]?[${C1}粉金銀]色?)`;
    const s = t.replace(new RegExp(`(?:印|繡|配|搭|加)?${zc}(?:\\s*[、和與跟及\\/+]?\\s*${zc})*\\s*的?\\s*(?:${INKW})`, 'g'), m => '_'.repeat(m.length))
      .replace(new RegExp(`\\b${ECOL}(?:\\s*(?:and|&|\\/|,)\\s*${ECOL})*\\s+(?:[a-z-]+\\s+){0,2}(?:logos?|prints?|text|lettering|numbers?|names?|graphics?|artwork|ink|embroidery|stripes?|trim|piping|outline|stitching)\\b`, 'gi'), m => '_'.repeat(m.length));
    const hits = [];
    for (const c of COLORS) for (const m of s.matchAll(new RegExp(c[0], 'gi'))) {
      const bf = s.slice(Math.max(0, m.index - 8), m.index), af = s.slice(m.index + m[0].length, m.index + m[0].length + 8);
      hits.push({ i: m.index, n: m[0].length, c, base: /^色?底/.test(af) || /^\s*(?:base|body|ground)\b/i.test(af) || /底色[是為:：\s]*$/.test(bf) || /(?:base|body) colou?r[\s:is]*$/i.test(bf) });
    }
    hits.sort((a, b) => a.i - b.i || b.n - a.n);
    let end = -1; const kept = hits.filter(h => h.i >= end && ((end = h.i + h.n), 1));
    const pick = kept.some(h => h.base) ? kept.filter(h => h.base) : kept, out = [];
    for (const h of pick) if (!out.some(o => o.zh === h.c[1])) out.push({ zh: h.c[1], en: h.c[2], hex: h.c[3], pattern: h.c[4] });
    return out;
  }

  const FUNCS = [
    ['聚酯|滌綸|寶特瓶紗|\\bpoly(?:ester)?\\b', '聚酯纖維', 'Polyester'], ['純棉|全棉|100%\\s*棉|棉質|精梳棉|棉\\s*[Tt]|\\bcotton\\b', '棉', 'Cotton'], ['尼龍|\\bnylon\\b', '尼龍', 'Nylon'],
    ['萊卡|彈性纖維|spandex|lycra|elastane', '彈性纖維', 'Elastane'], ['網眼|\\bmesh\\b', '網眼布', 'Mesh'], ['珠地|piqu[eé]', '珠地布', 'Piqué'], ['毛圈|french terry', '毛圈布', 'French terry'],
    ['吸濕排汗|排汗|速乾|快乾|moisture[- ]?wicking|quick[- ]?dry|wicking', '吸濕排汗', 'Moisture-wicking'], ['抗\\s*UV|防曬|抗紫外線|UPF|\\bUV\\b', '抗 UV', 'UV protection'], ['涼感|cooling', '涼感', 'Cooling touch'],
    ['防潑水|防水|water[- ]?(?:repellent|resistant|proof)', '防潑水', 'Water-repellent'], ['防風|wind[- ]?(?:proof|resistant)', '防風', 'Windproof'],
    ['內裡刷毛|內刷毛|刷毛|fleece|brushed', '刷毛', 'Fleece'], ['保暖|thermal', '保暖', 'Thermal'], ['彈性|四面彈|stretch', '彈性', 'Stretch'],
    ['抗菌|除臭|anti[- ]?(?:bacterial|microbial|odou?r)', '抗菌除臭', 'Anti-odour'], ['回收|環保|再生|recycled', '回收紗', 'Recycled yarn']
  ];
  const NO_DECO = /(?:不要|不用|不需要?|沒有|無)(?:任何)?(?:印花|印刷|印|logo|圖)|素面|空白|\bno (?:print(?:ing)?|logo|artwork|decoration|branding)|\bblank\b|unprinted|\bplain\b/i;
  const HAS_DECO = /印|logo|標誌|商標|繡|圖案|號碼|背號|姓名|字樣|[白黑紅藍黃綠灰橘紫金銀]色?字|大字|文字|隊名|校徽|隊徽|標語|昇華|網版|直噴|燙|國旗|臂章|徽章|貼布|滿版|全版|print|embroid|artwork|graphic|numbers?\b|sublimat|crest|badge|patch|\bflag|all[- ]?over/i;

  /* ---------- 印花位置：只記客人說的那一面、那一側 ---------- */
  const POS = {
    lchest: ['左胸', 'Left chest'], rchest: ['右胸', 'Right chest'], front: ['胸前', 'Front chest'], frontF: ['正面', 'Front'], back: ['後背', 'Back'], neck: ['後領', 'Back neck'],
    lsleeve: ['左袖', 'Left sleeve'], rsleeve: ['右袖', 'Right sleeve'], sleeve: ['袖子', 'Sleeve'], hem: ['下擺', 'Hem'], lleg: ['左褲管', 'Left leg'], rleg: ['右褲管', 'Right leg'], leg: ['褲管', 'Leg'],
    allF: ['正面滿版', 'All-over, front'], allB: ['背面滿版', 'All-over, back'], all: ['正反面滿版', 'All-over, front and back'], allQ: ['滿版', 'All-over']
  };
  function findPos(t) {
    const blank = m => '_'.repeat(m.length), out = [];
    let s = t.replace(/[長短無]袖|[五七九]分袖|(?:long|short)[- ]sleeved?|sleeveless|胸[寬圍]|背心|袖套|back(?:ground|pack|order)|(?:get|come|go|send|write|call) back/gi, blank);
    const take = (re, f) => { s = s.replace(re, (...a) => { const i = a[a.length - 2], k = f(a); if (!k) return a[0]; [].concat(k).forEach(key => out.push({ i, key })); return blank(a[0]); }); };
    const face = w => !w ? 'allQ' : /正反|前後|雙面|兩面|整件|全身|全件|front and back|both/i.test(w) ? 'all' : /背|後|back/i.test(w) ? 'allB' : 'allF';
    take(/(正反兩?面|前後兩?面|雙面|兩面|整件|全身|全件|正面|前面|前片|前身|背面|後面|背後|後片)?(?:都|的|要|是|做|全部){0,2}(?:滿版|全版|滿印)(?:印花|印刷|昇華|設計|圖案|圖|印)?(?:(?:印|放|做)?在|於)?(正反兩?面|前後兩?面|雙面|兩面|整件|全身|正面|前面|背面|後面|背後)?/g, a => face(a[1] || a[2]));
    take(/\b(?:(front and back|both sides|front|back)\s+)?(?:all[- ]?over|allover|full[- ](?:print|sublimation|coverage)|fully sublimated|edge[- ]to[- ]edge)(?:\s+(?:print(?:ing|ed)?|design|artwork|graphics?|sublimation))?(?:\s+(?:on\s+)?(?:the\s+)?(front and back|both sides|front|back)(?!\s*(?:neck|number|name|logo)))?/gi, a => face(a[1] || a[2]));
    take(/左前?胸|left[- ]chest/gi, () => 'lchest'); take(/右前?胸|right[- ]chest/gi, () => 'rchest');
    take(/後領|後頸|領後|back neck|\bnape\b/gi, () => 'neck');
    take(/左右兩?袖子?|兩邊的?袖子?|雙袖|兩袖|both sleeves|each sleeve|two sleeves/gi, () => ['lsleeve', 'rsleeve']);
    take(/左邊?(?:袖子?|手?臂)|left[- ](?:sleeve|arm)/gi, () => 'lsleeve'); take(/右邊?(?:袖子?|手?臂)|right[- ](?:sleeve|arm)/gi, () => 'rsleeve');
    take(/袖子|袖口|袖上|手臂|臂章|sleeves?|袖/gi, () => 'sleeve');
    take(/front and back|back and front|正反面|前後(?:都|各)/gi, () => ['frontF', 'back']);
    take(/背後|後背|背面|背部|背上|後面|後片|背號|\b(?:on|across|at)\s+(?:the\s+)?(?:upper\s+|lower\s+|centre\s+|center\s+)?back\b|\bback\s+(?:print|number|logo|name|panel|side)/gi, () => 'back');
    take(/正面|前面|前片|\b(?:on|across)\s+(?:the\s+)?front\b|\bfront\s+(?:print|logo|panel|number)/gi, () => 'frontF');
    take(/胸前|胸口|前胸|胸部|胸|(?:centre|center)[- ]chest|\bfront chest|\bchest\b/gi, () => 'front');
    take(/下擺|衣襬|下襬|\bhem\b/gi, () => 'hem');
    take(/左(?:邊)?(?:大?腿|褲管|褲腳)|left[- ](?:leg|thigh)/gi, () => 'lleg'); take(/右(?:邊)?(?:大?腿|褲管|褲腳)|right[- ](?:leg|thigh)/gi, () => 'rleg');
    take(/褲管|褲腳|大腿|\blegs?\b|\bthigh\b/gi, () => 'leg');
    out.sort((a, b) => a.i - b.i);
    let keys = [...new Set(out.map(o => o.key))];
    if (keys.some(k => /^[lr]sleeve/.test(k))) keys = keys.filter(k => k !== 'sleeve');
    if (keys.some(k => /^[lr]leg/.test(k))) keys = keys.filter(k => k !== 'leg');
    if (keys.includes('front')) keys = keys.filter(k => k !== 'frontF');
    if (keys.some(k => /^all(F|B)?$/.test(k))) keys = keys.filter(k => k !== 'allQ');
    return keys.map(key => ({ key, zh: POS[key][0], en: POS[key][1] }));
  }

  function parseBrief(text, now) {
    const raw = String(text || '');
    const t = raw.replace(/[０-９Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/／/g, '/').replace(/＄/g, '$').replace(/％/g, '%').replace(/[～〜]/g, '~').replace(/－/g, '-').replace(/\u3000/g, ' ');
    const r = { raw }, has = re => re.test(t);
    let m;
    now = day0(now || new Date());

    // 品項
    const gs = GARMENTS.filter(x => x[0].test(t)), tops = gs.filter(x => !/shorts|pants/.test(x[3])), g = tops.find(x => !x[4]) || tops[0] || gs[0];
    if (g) r.garment = { zh: g[1], en: g[2], shape: g[3] };
    if (g && g[4]) { r.garment.assumed = true; r.garment.word = (t.match(g[0]) || [''])[0]; }
    if (!g && (m = t.match(VAGUE_G))) r.garmentVague = m[0];
    const more = g ? gs.filter(x => /shorts|pants/.test(x[3]) && !/shorts|pants/.test(g[3])) : [];
    if (more.length) r.garment.more = more.map(x => ({ zh: x[1], en: x[2] }));

    // 顏色（可以不只一個）
    r.colors = findColors(t);
    if (r.colors.length) r.color = r.colors[0];
    if (r.colors.length > 1 && has(/各半|各一半|一半一半|half and half|50\s*\/\s*50|split evenly|equal split/i)) r.colorSplit = true;

    // 數量
    const UNIT = '(件|套|組|打(?![樣版算折包電開])|pcs|pc|pieces|units|sets)';
    const qs = [];
    for (const x of t.matchAll(new RegExp('(' + NUM + ')\\s*(?:到|至|~|-|–|—|to)\\s*(' + NUM + ')\\s*' + UNIT + '(?!式)', 'gi'))) { const a = cnNum(x[1]), b = cnNum(x[2]); if (a > 0 && b > a) qs.push({ i: x.index, e: x.index + x[0].length, n: a, max: b, u: x[3] }); }
    for (const x of t.matchAll(new RegExp('(各)?\\s*(' + NUM + '|\\d+(?:\\.\\d+)?k)\\s*(?:多|來|餘)?\\s*' + UNIT + '(?!式)', 'gi'))) {
      const n = cnNum(x[2]), bf = t.slice(Math.max(0, x.index - 2), x.index), af = t.slice(x.index + x[0].length, x.index + x[0].length + 8);
      if (!(n > 0) || qs.some(q => x.index >= q.i && x.index < q.e)) continue;
      if (/[每單第]$/.test(bf) || (n === 1 && /^\s*(?:\d|大概|大約|約|多少|預算|要價|幾|的)/.test(af))) continue; // 「一件 350 元」是單價，不是數量
      qs.push({ i: x.index, e: x.index + x[0].length, n, u: x[3], each: !!x[1] || /各$/.test(bf) });
    }
    if (!qs.length && (m = t.match(/(\d[\d,]*|\d+(?:\.\d+)?k)\s+(?:[a-z-]+\s+){0,4}(tees|t-?shirts|shirts|jerseys|polos|hoodies|sweatshirts|jackets|singlets|vests|shorts|pants|tops|kits|garments|uniforms)\b/i))) { const n = cnNum(m[1]); if (n > 0) qs.push({ i: m.index, e: m.index + m[1].length, n, u: 'pcs' }); }
    if (!qs.length && (m = t.match(/(?:qty|quantity)[\s:.of]*(\d[\d,]*)/i))) qs.push({ i: m.index, e: m.index + m[0].length, n: cnNum(m[1]), u: 'pcs' });
    if (!qs.length && (m = t.match(/(?:\bx|×)\s*(\d[\d,]*)\b|\b(\d[\d,]*)\s*(?:x\b|×)/i))) qs.push({ i: m.index, e: m.index + m[0].length, n: cnNum(m[1] || m[2]), u: 'pcs' });
    if (qs.length) {
      qs.sort((a, b) => a.i - b.i);
      const q = qs[0], mul = x => x.u === '打' ? 12 : 1, one = q.n * mul(q);
      r.qty = { n: one, unit: /套|組|sets/i.test(q.u) ? '套' : '件', exact: true,
        approx: /(?:大約|大概|約|差不多|預計|about|around|approx\w*\.?|roughly|~|some)\s*$/i.test(t.slice(Math.max(0, q.i - 12), q.i)) || /\d\s*[多來餘]|[百千萬十]\s*[多來餘]/.test(t.slice(q.i, q.e)) || /^\s*(?:左右|上下|以上|or so|\+)/.test(t.slice(q.e, q.e + 6)) };
      if (mul(q) > 1) r.qty.dozen = q.n;
      // 只有單一、確定的數字才帶進詢價單；範圍、分項、「各幾件」但不知道幾色，都要再確認
      if (q.max) { r.qty.max = q.max * mul(q); r.qty.exact = false; }
      else if (qs.length > 1) { r.qty.list = qs.map(x => x.n * mul(x)); r.qty.n = r.qty.list.reduce((a, b) => a + b, 0); r.qty.exact = false; }
      else if (q.each) { r.qty.each = one; if (r.colors.length > 1) r.qty.n = one * r.colors.length; else r.qty.exact = false; }
    } else if ((m = t.match(/(?:幾十|幾百|幾千|十幾|百來|上百|上千|數十|數百|數千|a few (?:dozen|hundred|thousand)|hundreds of|thousands of)\s*(?:件|套|pcs|pieces)?/i))) r.qtyVague = m[0].trim();

    // 布料
    r.funcs = FUNCS.filter(f => new RegExp(f[0], 'i').test(t)).map(f => ({ zh: f[1], en: f[2] }));
    if (r.funcs.some(f => f.zh === '刷毛')) r.funcs = r.funcs.filter(f => f.zh !== '保暖');
    if ((m = t.match(/(\d{2,3})\s*(?:g\/?m²?2?|gsm|克|磅|g\b)/i)) || (m = t.match(/(\d(?:\.\d)?)\s*(?:oz\b|盎司)/i))) r.gsm = m[0].trim();

    // 圖案與印花
    const named = has(/昇華|sublimat/i) ? 'sub' : has(/網版|網印|絹印|screen[- ]?print|silk[- ]?screen/i) ? 'screen' : has(/直噴|\bDTG\b|direct[- ]to[- ]garment/i) ? 'dtg' : has(/熱轉印|燙印|燙畫|heat[- ]?transfer|vinyl/i) ? 'tf' : null;
    if (!has(NO_DECO) && (has(HAS_DECO) || named)) {
      const cm = t.match(new RegExp('(?<![' + C1 + '])(\\d+|[一二兩三四五六七八九十]+)\\s*色(?!的?衣|系|\\s*[Tt]\\s*恤|\\s*[Pp][Oo][Ll][Oo]|各)')) || t.match(new RegExp('\\b(' + ENUM + ')[- ]colou?r\\b(?!s)', 'i')) || t.match(new RegExp('\\b(' + ENUM + ')[- ]?colou?rs?\\s+(?:print|logo|artwork|design|graphic)', 'i'));
      const emb = has(/刺繡|繡|電繡|embroid/i);
      r.deco = {
        pos: findPos(t), colors: has(/單色|一色/) ? 1 : cm ? cnNum(cm[1]) : null, gradient: has(/漸層|照片|寫實|全彩|彩色照|gradient|photo|full[- ]colou?r/i), embroidery: emb,
        mixed: emb && has(/印(?!象)|print|昇華|sublimat/i) && t.replace(/刺繡|電繡|繡[^，,。]{0,6}/g, '').match(/印|print|昇華|sublimat/i) != null,
        personal: has(/號碼|背號|姓名|名字|每件不同|(?:individual|player|different|custom) (?:names?|numbers?)|names? and numbers?/i), named
      };
    } else if (has(NO_DECO)) r.deco = { none: true };

    // 尺寸
    const SZ = '(?:\\d?X{0,3}[SL]|XS|M)';
    if ((m = t.match(new RegExp('(?<![A-Za-z])(' + SZ + '\\s*(?:到|至|~|-|–|—|to)\\s*' + SZ + ')(?![A-Za-z])', 'i')))) { const s = m[1].toUpperCase().split(/\s*(?:到|至|~|-|–|—|TO)\s*/); r.sizes = { zh: s.join(' 到 '), en: s.join(' to ') }; }
    else if ((m = t.match(new RegExp('(?<![A-Za-z])(' + SZ + '(?:\\s*[\\/、,，]\\s*' + SZ + '){2,})(?![A-Za-z])', 'i')))) { const s = m[1].toUpperCase().split(/\s*[\/、,，]\s*/); r.sizes = { zh: s.join('、'), en: s.join(', ') }; }
    else if (has(/軍規尺寸|依軍規/)) r.sizes = { zh: '依軍規尺寸', en: 'Per military size specification' };
    else if (has(/依[^,，。]{0,8}(?:尺寸|尺碼)表?|尺寸表|size chart|spec(?:ified)? sizes/i)) r.sizes = { zh: '依指定尺寸表', en: 'Per the specified size chart' };
    else if (has(/均碼|單一尺寸|[Ff]\s*碼|one size|free size/i)) r.sizes = { zh: '單一尺寸', en: 'One size' };
    else if (has(/兒童|童裝|小朋友|\byouth\b|\bkids?\b/i)) r.sizes = { zh: '含兒童尺寸', en: 'Incl. youth sizes' };
    else if (has(/男女|unisex|men'?s and women'?s/i)) r.sizes = { zh: '男女款', en: "Men's and women's" };

    // 交期
    const d = findDue(t, now);
    if (d && d.k === 'day') { r.due = { prec: 'day', date: fmt(d.d), iso: iso(d.d), days: Math.round((d.d - now) / DAY) }; if (d.d < now) r.due.past = true; if (d.roc) r.due.roc = d.roc; }
    else if (d && d.k === 'month') {
      r.due = { prec: 'month', y: d.y, m: d.m, part: d.part, zh: `${d.y} 年 ${d.m} 月${{ early: '上旬', mid: '中旬', late: '下旬' }[d.part] || ''}`, en: `${{ early: 'Early ', mid: 'Mid-', late: 'Late ' }[d.part] || ''}${MNAME[d.m - 1]} ${d.y}` };
      if (d.y * 12 + d.m - 1 < now.getFullYear() * 12 + now.getMonth()) r.due.past = true; if (d.roc) r.due.roc = d.roc;
    } else if (d) r.due = { prec: 'vague', zh: d.zh, en: d.en };
    if ((m = t.match(new RegExp('分\\s*(' + NUM + ')\\s*(?:批|次)|\\b(' + ENUM + ')\\s+(?:shipments|batches|drops|deliveries)\\b', 'i')))) r.batches = cnNum(m[1] || m[2]);

    // 預算
    const CUR = '(NT\\$?|NTD|TWD|新台幣|台幣|USD|US\\$|美金|美元|\\$)';
    const bud = (n, cur, ctx, kw) => {
      const usd = /USD|US\$|美金|美元|dollars?/i.test(cur), twd = /NT|TWD|台幣|元|塊|萬/i.test(cur);
      if (!(n > 0) || (twd && n < 10) || (r.qty && n === r.qty.n && !cur)) return;
      const per = /每件|每套|單價|一件|單件|一套|per (?:piece|pc|unit|garment|set)|each|a piece|\/\s*(?:pc|piece|件)|unit price/i.test(ctx) ? true : /總預算|總共|總額|總價|全部|\btotal\b|in total|overall|altogether/i.test(ctx) || n >= 20000 ? false : null;
      r.budget = { n, per, cur: usd ? 'USD' : twd || (!cur && /[\u4e00-\u9fff]/.test(kw)) ? 'TWD' : null };
      if (/以內|以内|以下|不超過|上限|最多|\b(?:under|below|max(?:imum)?|up to|within|no more than|at most)\b/i.test(ctx)) r.budget.cap = true;
    };
    if ((m = t.match(new RegExp('(每件|每套|單價|一件|單件|總?預算|目標價|成本)[^\\d一二兩三四五六七八九十$A-Za-z]{0,8}' + CUR + '?\\s*(' + NUM + ')\\s*(元|塊|萬元?|美金|美元|USD|NTD?|TWD)?')))) {
      let n = cnNum(m[3]); const unit = m[4] || ''; if (/^萬/.test(unit)) n *= 10000;
      if (m[2] || unit || /[萬千]/.test(m[3]) || /每件|每套|單價|一件|單件/.test(m[1])) bud(n, (m[2] || '') + unit + (/[萬千]/.test(m[3]) ? '元' : ''), t.slice(Math.max(0, m.index - 6), m.index + m[0].length + 6), m[1]);
    }
    if (!r.budget && (m = t.match(new RegExp('(budget|target(?: price)?|price point|unit price|under|around|below|max(?:imum)?)\\D{0,16}?' + CUR + '?\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(USD|dollars?|TWD|NTD?)?', 'i'))) && (m[2] || m[4])) bud(cnNum(m[3]), (m[2] || '') + (m[4] || ''), t.slice(Math.max(0, m.index - 10), m.index + m[0].length + 16), m[1]);
    if (!r.budget && (m = t.match(new RegExp(CUR + '\\s*(\\d[\\d,]*(?:\\.\\d+)?)', 'i')))) bud(cnNum(m[2]), m[1], t.slice(Math.max(0, m.index - 12), m.index + m[0].length + 16), 'budget');

    // 用途
    const use = [['機關|政府|公家|公部門|標案|招標|國防|軍方|軍用|軍規|警察|消防|government|public sector|\\btender\\b|military|defen[sc]e', '機關採購', 'Government procurement'], ['路跑|馬拉松|\\brun\\b|running|marathon|\\brace\\b', '路跑活動', 'Running event'], ['制服|工作服|uniform|workwear', '企業制服', 'Corporate uniform'], ['學校|校服|班服|系服|學生|\\bschool\\b|students?', '學校團體', 'School'], ['球隊|校隊|系隊|車隊|社團|\\bteam\\b|\\bclub\\b|league', '球隊', 'Team kit'], ['販售|販賣|試賣|上架|銷售|零售|retail|\\bsell\\b|\\bmerch|collection', '品牌販售', 'Retail'], ['品牌|\\bbrand\\b', '品牌訂單', 'Brand order'], ['贈品|禮品|紀念|giveaway|\\bgifts?\\b|promo(?:tional)?', '贈品', 'Promotional'], ['團服|員工旅遊|尾牙|活動|\\bevent\\b|company (?:trip|outing)', '活動團服', 'Event wear']].find(u => new RegExp(u[0], 'i').test(t.replace(/品牌\s*(?:logo|標誌|標籤|商標|名稱?|字樣|色)|brand(?:ed)?\s+(?:logo|name|colou?rs?|mark)/gi, ' ')));
    if (use) r.use = { zh: use[1], en: use[2] };
    r.mit = has(/台灣製|臺灣製|MIT|在地製造|made in taiwan/i);
    r.route = route(r);
    r.category = category(r);
    r.questions = questions(r);
    const got = { garment: r.garment, qty: r.qty, color: r.color, fabric: r.funcs.length || r.gsm, deco: r.deco, sizes: r.sizes, due: r.due && r.due.prec !== 'vague', budget: r.budget, use: r.use };
    r.total = 9; r.done = Object.values(got).filter(Boolean).length;
    return r;
  }

  // 印花方式只在三種裡建議：傳統網版、數位直噴、數位昇華。客人指定了就照客人說的，刺繡另外標示
  const METHOD = { screen: ['傳統網版', 'Screen printing'], dtg: ['數位直噴', 'Direct-to-garment'], sub: ['數位昇華', 'Dye sublimation'] };
  function route(r) {
    const d = r.deco; if (!d || d.none) return null;
    const cotton = r.funcs.some(f => f.zh === '棉'), dark = r.color && lum(r.color.hex) < 0.45;
    const all = d.pos.some(p => /^all/.test(p.key)), q = r.qty ? r.qty.n.toLocaleString('en-US') : '';
    const embZh = '刺繡不在三種印花方式之內，做法由業務另行確認。', embEn = 'Embroidery sits outside our three print methods, so the sales team will confirm how it is handled.';
    if (d.embroidery && !d.mixed && !METHOD[d.named]) return { key: 'emb', zh: '刺繡', en: 'Embroidery', why: '需求指定刺繡。' + embZh, whyEn: 'Embroidery was requested. ' + embEn };
    let o;
    if (d.named === 'tf') o = { key: 'ask', zh: '熱轉印', en: 'Heat transfer', said: true, why: '您指定熱轉印。熱轉印不在三種印花方式之內，做法由業務另行確認。', whyEn: 'You asked for heat transfer. It sits outside our three print methods, so the sales team will confirm how it is handled.' };
    else if (METHOD[d.named]) {
      const k = d.named, warn = k === 'sub' && (cotton || dark);
      o = { key: k, zh: METHOD[k][0], en: METHOD[k][1], said: true,
        why: `您指定${METHOD[k][0]}。` + (k === 'sub' ? (warn ? `昇華的前提是淺色聚酯布料，${dark ? '深色底' : ''}${dark && cotton ? '與' : ''}${cotton ? '棉質布料' : ''}是否可行需由業務確認。` : '昇華的前提是淺色聚酯布料。') : k === 'screen' && dark ? '深色底需要先印一層白色墊底。' : ''),
        whyEn: `You specified ${METHOD[k][1].toLowerCase()}.` + (k === 'sub' ? (warn ? ` Sublimation needs light-coloured polyester, so ${dark ? 'a dark body' : ''}${dark && cotton ? ' and ' : ''}${cotton ? 'cotton fabric' : ''} will need confirming with our sales team.` : ' Sublimation needs light-coloured polyester.') : k === 'screen' && dark ? ' A dark body needs a white underbase first.' : '') };
    }
    else if ((all || d.personal) && !cotton && !dark) o = { key: 'sub', why: (all ? '滿版圖案' : '每件姓名或號碼不同') + '，適合數位昇華。前提是淺色的聚酯布料。', whyEn: (all ? 'All-over artwork' : 'Individual names or numbers') + ' suits sublimation, provided the fabric is light-coloured polyester.' };
    else if (d.gradient || d.personal || (d.colors && d.colors > 6)) o = { key: 'dtg', why: (d.gradient ? '圖案有漸層或照片' : d.personal ? '每件內容不同' : '顏色超過六色') + '，逐色開網版不划算。', whyEn: (d.gradient ? 'Gradients or photographic artwork' : d.personal ? 'Each piece is different' : 'More than six colours') + ' would make separate screens uneconomical.' };
    else if (r.qty && r.qty.n < 50) o = { key: 'dtg', why: `數量 ${q} ${r.qty.unit}，網版的開版費不容易攤平。`, whyEn: `At ${q} pieces, screen set-up costs are hard to spread.` };
    else o = { key: 'screen', why: `${d.colors ? d.colors + ' 色圖案' : '顏色數尚未提供，先以少色標誌估算'}${r.qty ? `、${q} ${r.qty.unit}` : ''}，開版費可以攤平。${dark ? '深色底需要先印一層白色墊底。' : ''}`, whyEn: `${d.colors ? d.colors + '-colour artwork' : 'Colour count not given, so a simple logo is assumed.'}${d.colors ? (r.qty ? ` at ${q} pieces spreads` : ' spreads') : (r.qty ? ` At ${q} pieces,` : ' Screen printing spreads')}${d.colors || !r.qty ? ' screen set-up costs well.' : ' screen set-up costs spread well.'}${dark ? ' A dark body needs a white underbase first.' : ''}` };
    if (!o.zh) { o.zh = METHOD[o.key][0]; o.en = METHOD[o.key][1]; }
    if (d.embroidery) { o.zh += '，另有刺繡'; o.en += ', plus embroidery'; o.why += embZh; o.whyEn += ' ' + embEn; }
    return o;
  }
  // 對應到詢價單的四個產品類別
  function category(r) {
    const g = r.garment; if (!g) return null;
    const f = r.funcs.map(x => x.zh), sporty = f.some(x => /排汗|涼感|UV|彈性|網眼/.test(x)) || (r.use && /路跑|球隊/.test(r.use.zh)) || /球衣|排汗衣|運動服|車衣|jersey|cycling|training/i.test(r.raw);
    if (g.shape === 'polo') return 'polo';
    if (g.shape === 'hoodie' || g.zh === '大學 T') return 'casual';
    if (g.shape === 'jacket') return g.zh === '防寒夾克' ? 'other' : 'sport';
    if (g.shape === 'tee') return sporty ? 'sport' : 'knit';
    if (g.shape === 'long') return sporty ? 'sport' : 'casual';
    return 'sport';
  }
  // 業務接著會問的事：先問讀到但需要確認的，再問完全沒提到的。已經讀到的不問
  function questions(r) {
    const q = [], d = r.deco, due = r.due;
    const add = (c, zh, en) => c && q.push({ zh, en });
    add(due && due.past, due && due.prec === 'day' ? `交期 ${due.date}${due.roc ? `（民國 ${due.roc} 年）` : ''}已經過了，請確認年份。` : `交期${due && due.zh}已經過了，請確認年份。`, due && due.prec === 'day' ? `The date ${due.date} has already passed. Could you confirm the year?` : `${due && due.en} has already passed. Could you confirm the year?`);
    add(due && due.prec === 'month' && !due.past, `${due && due.zh}的哪一天之前要到貨？`, `Which day in ${due && due.en ? due.en.replace(/^(Early|Mid-|Late) ?/, '') : ''} is the latest in-hand date?`);
    add(due && due.prec === 'vague', '請給一個確切的到貨日期。', 'Could you give an exact in-hand date?');
    add(!r.garment, r.garmentVague ? `「${r.garmentVague}」是哪一種？短袖、POLO 衫、外套或褲子。` : '要做哪一種衣服？短袖、POLO 衫、外套或褲子。', 'Which garment: tee, polo, jacket or pants?');
    add(r.garment && r.garment.assumed, '款式是短袖圓領嗎？還是長袖、POLO 領或背心？', 'Is it a short-sleeve crew neck, or long-sleeve, polo collar or sleeveless?');
    add(!r.qty, r.qtyVague ? `「${r.qtyVague}」大約是多少？請給一個數字。` : '大約要做幾件？分幾款、幾個顏色？', 'Roughly how many pieces, across how many styles and colours?');
    add(r.qty && !r.qty.exact, r.qty && r.qty.max ? '數量先以哪一個數字報價？' : r.qty && r.qty.list ? `總數量是 ${r.qty.n.toLocaleString('en-US')} ${r.qty.unit}嗎？` : '一共幾個顏色或款式？總數量是多少？', r.qty && r.qty.max ? 'Which quantity should we quote on first?' : r.qty && r.qty.list ? `Is the total ${r.qty.n.toLocaleString('en-US')} pieces?` : 'How many colours or styles, and what is the total quantity?');
    add(d && !d.none && !d.colors && !d.gradient && r.route && r.route.key === 'screen', '圖案有幾個顏色？有沒有 AI 或 PDF 原始檔？', 'How many colours are in the artwork, and is a vector file (AI or PDF) available?');
    add(d && !d.none && !d.pos.length, '圖案放在哪個位置？大約幾公分寬？', 'Where does the artwork go, and how wide is it in cm?');
    add(d && !d.none && d.pos.some(p => p.key === 'leg'), '褲管的圖案在左邊、右邊，還是兩邊都要？', 'Is the leg artwork on the left, the right or both legs?');
    add(d && !d.none && d.pos.some(p => p.key === 'sleeve'), '袖子的圖案在左袖、右袖，還是兩邊都要？', 'Is the sleeve artwork on the left, the right or both sleeves?');
    add(d && !d.none && d.pos.some(p => p.key === 'allQ'), '滿版是整件都印，還是只有正面？', 'Is the all-over print on the whole garment or the front only?');
    add(!d, '需要印花或標誌嗎？', 'Is any print or logo required?');
    add(!due, '哪一天一定要拿到？是活動日還是上架日？', 'What is the in-hand date, and is it an event or a launch?');
    add(!r.funcs.length && !r.gsm, '布料有沒有要求？例如排汗、純棉或指定磅數。', 'Any fabric requirements: composition, function or weight?');
    const adult = r.use && /機關|制服/.test(r.use.zh); // 機關與制服不問兒童尺寸
    add(!r.sizes, adult ? '尺寸從幾號到幾號？各尺寸的數量怎麼分？' : '尺寸從幾號到幾號？需要兒童尺寸嗎？', adult ? 'What size range is needed, and how is the quantity split by size?' : 'What size range is needed? Any youth sizes?');
    add(!r.color, '底色是什麼？有沒有 Pantone 色號？', 'What is the body colour? Is there a Pantone reference?');
    add(!r.budget, '每件的預算大約多少？', 'What is the target price per piece?');
    add(r.budget && (r.budget.per === null || !r.budget.cur), r.budget && !r.budget.cur ? '預算的幣別是新台幣還是美金？' : '預算是每件的單價，還是整批的總額？', r.budget && !r.budget.cur ? 'Is the budget in TWD or USD?' : 'Is the budget per piece or for the whole order?');
    add(!r.use, '這批是活動用、制服，還是要販售？', 'What is the end use: event, uniform or retail?');
    return q;
  }
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; }

  const api = { cnNum, dueDate, findDue, findPos, findColors, parseBrief, category, lum, fmt, iso };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YP = api;
})(this);
