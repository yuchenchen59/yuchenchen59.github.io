/* 純函式：把一段中文或英文的需求描述拆成開發單欄位。瀏覽器與 Node 都能跑，測試見 parse.test.js */
(function (root) {
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  const EN = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  function cnNum(s) {
    s = String(s).replace(/[,，\s]/g, '');
    let m;
    if (s.toLowerCase() in EN) return EN[s.toLowerCase()];
    if (/^\d+(\.\d+)?$/.test(s)) return +s;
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
  const ENUM = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)';
  const DAY = 864e5;
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const fmt = d => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addMonths = (now, n) => { const d = new Date(now); d.setMonth(d.getMonth() + n); return d; };

  function dueDate(t, now) {
    now = day0(now || new Date());
    let m;
    if ((m = t.match(/(20\d\d)[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})/))) return new Date(+m[1], m[2] - 1, +m[3]);
    if ((m = t.match(/(?:^|[^\d])(\d{1,2})[\/月](\d{1,2})日?/)) && +m[1] >= 1 && +m[1] <= 12 && +m[2] <= 31) {
      const d = new Date(now.getFullYear(), m[1] - 1, +m[2]);
      return d < now ? new Date(now.getFullYear() + 1, m[1] - 1, +m[2]) : d;
    }
    if ((m = t.match(new RegExp('(' + NUM + ')\\s*個?半?月(?:後|內|之內|以內)')))) return addMonths(now, cnNum(m[1]));
    if ((m = t.match(new RegExp('(' + ENUM + ')\\s*months?', 'i')))) return addMonths(now, cnNum(m[1]));
    if ((m = t.match(new RegExp('(' + NUM + '|' + ENUM + ')\\s*(?:週|周|星期|weeks?)', 'i')))) return new Date(+now + cnNum(m[1]) * 7 * DAY);
    if ((m = t.match(new RegExp('(' + NUM + ')\\s*(?:天|日)(?:後|內|之內|以內)')))) return new Date(+now + cnNum(m[1]) * DAY);
    if ((m = t.match(new RegExp('(?:in|within)\\s*(' + ENUM + ')\\s*days?', 'i')))) return new Date(+now + cnNum(m[1]) * DAY);
    if (/下個月/.test(t) || /next month/i.test(t)) return new Date(now.getFullYear(), now.getMonth() + 2, 0);
    if (/年底/.test(t) || /end of (?:the )?year|year[- ]end/i.test(t)) return new Date(now.getFullYear(), 11, 31);
    return null;
  }

  const GARMENTS = [
    [/防寒|羽絨|鋪棉|insulated|padded|puffer/i, '防寒夾克', 'Insulated jacket', 'jacket'],
    [/風衣|夾克|外套|jackets?\b|windbreaker/i, '運動外套', 'Track jacket', 'jacket'],
    [/帽\s*[Tt]|連帽|hood(?:ie|ed)/i, '連帽上衣', 'Hoodie', 'hoodie'],
    [/大學\s*[Tt]|衛衣|sweatshirt|crew\s?neck sweat/i, '大學 T', 'Crewneck sweatshirt', 'long'],
    [/polo/i, 'POLO 衫', 'Polo shirt', 'polo'],
    [/背心|無袖|singlet|tank|sleeveless/i, '運動背心', 'Singlet', 'tank'],
    [/長袖|long[- ]sleeve/i, '長袖上衣', 'Long-sleeve top', 'long'],
    [/短褲|shorts\b/i, '運動短褲', 'Shorts', 'shorts'],
    [/長褲|運動褲|pants\b|trousers|joggers/i, '運動長褲', 'Track pants', 'pants'],
    [/[Tt]\s*恤|[Tt]-?shirts?|短袖|棉[Tt]|\btees?\b|球衣|排汗衣|運動服|團服|上衣|衣服|jerseys?\b|\bshirts?\b|\btops?\b/i, '短袖圓領上衣', 'Short-sleeve crew tee', 'tee']
  ];
  const COLORS = [['深藍|藏青|丈青|\\bnavy\\b', '深藍', 'Navy', '#1b2a4a'], ['天空藍|淺藍|水藍|light blue|sky blue', '淺藍', 'Light blue', '#8fc1e8'], ['寶藍|藍|\\bblue\\b', '藍', 'Blue', '#1f5fc4'], ['軍綠|橄欖|\\bolive\\b|army green', '軍綠', 'Olive', '#5a6240'], ['螢光黃|neon yellow|fluo', '螢光黃', 'Fluo yellow', '#d9f11e'], ['黃|\\byellow\\b', '黃', 'Yellow', '#f3c021'], ['酒紅|burgundy|maroon', '酒紅', 'Burgundy', '#6f1a2c'], ['粉|\\bpink\\b', '粉紅', 'Pink', '#f0a3bd'], ['紅|\\bred\\b', '紅', 'Red', '#d8232a'], ['橘|橙|\\borange\\b', '橘', 'Orange', '#ee7320'], ['紫|\\bpurple\\b', '紫', 'Purple', '#69408f'], ['綠|\\bgreen\\b', '綠', 'Green', '#1d8a4b'], ['深灰|鐵灰|charcoal|dark gr[ae]y', '鐵灰', 'Charcoal', '#4a4d52'], ['灰|\\bgr[ae]y\\b', '灰', 'Grey', '#a3a6aa'], ['卡其|米|beige|\\bsand\\b|khaki', '米', 'Sand', '#d9cbae'], ['黑|\\bblack\\b', '黑', 'Black', '#1c1c1e'], ['白|\\bwhite\\b', '白', 'White', '#ffffff']];
  const FUNCS = [['吸濕排汗|排汗|速乾|快乾|moisture[- ]?wicking|quick[- ]?dry|wicking', '吸濕排汗', 'Moisture-wicking'], ['抗\\s*UV|防曬|UPF|\\bUV\\b', '抗 UV', 'UV protection'], ['涼感|cooling', '涼感', 'Cooling touch'], ['防潑水|防水|water[- ]?(?:repellent|resistant|proof)', '防潑水', 'Water-repellent'], ['刷毛|保暖|防寒|fleece|thermal|brushed', '保暖', 'Thermal'], ['彈性|四面彈|stretch', '彈性', 'Stretch'], ['抗菌|除臭|anti[- ]?(?:bacterial|microbial|odou?r)', '抗菌除臭', 'Anti-odour'], ['回收|環保|再生|recycled', '回收紗', 'Recycled yarn'], ['純棉|全棉|100%\\s*棉|棉質|棉\\s*[Tt]|\\bcotton\\b', '棉', 'Cotton']];
  const NO_DECO = /(?:不要|不用|不需要?|沒有)(?:任何)?(?:印花|印|logo|圖)|\bno (?:print|logo|artwork|decoration)|\bblank\b|unprinted/i;
  const INK_COL = '(?:white|black|red|blue|navy|yellow|green|gr[ae]y|orange|purple|pink)';

  function parseBrief(text, now) {
    const t = String(text || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
    const r = { raw: t }, has = re => re.test(t);
    let m;
    const g = GARMENTS.find(x => x[0].test(t));
    if (g) r.garment = { zh: g[1], en: g[2], shape: g[3] };
    if ((m = t.match(new RegExp('(' + NUM + ')\\s*(?:多|來)?\\s*(件|套|pcs|pieces|units|sets)', 'i'))) || (m = t.match(new RegExp('(\\d[\\d,]*)\\s+(?:[a-z-]+\\s+){0,4}(tees|t-?shirts|shirts|jerseys|polos|hoodies|sweatshirts|jackets|singlets|shorts|pants|tops)\\b', 'i')))) {
      const n = cnNum(m[1]);
      if (n > 0) r.qty = { n, unit: /套|sets/i.test(m[2]) ? '套' : '件', approx: /大約|約|左右|多|about|around|approx|roughly|~/i.test(t.slice(Math.max(0, m.index - 12), m.index + m[0].length + 3)) };
    }
    // 底色：優先抓「黑底」「黑色的衣服」這類說法，最後才取第一個出現的顏色。印花本身的顏色（白字、white logo）不算
    const noPrint = t.replace(/[^，。,、\s]*?(?:字|logo|LOGO|圖案|印花)/g, s => s.replace(/[白黑紅藍黃綠灰橘紫粉](?=色?(?:字|logo|LOGO|圖|印))/g, ''))
      .replace(new RegExp('\\b' + INK_COL + '\\s+(?=(?:[a-z-]+\\s+)?(?:logo|print|text|lettering|numbers?|names?|graphic|artwork|ink)\\b)', 'gi'), '');
    for (const src of [(t.match(/([\u4e00-\u9fff]{1,3})底/) || [])[1], noPrint]) {
      if (!src || r.color) continue;
      let best = null;
      for (const c of COLORS) { const k = src.search(new RegExp(c[0], 'i')); if (k >= 0 && (!best || k < best.k)) best = { k, c }; }
      if (best) r.color = { zh: best.c[1], en: best.c[2], hex: best.c[3] };
    }
    r.funcs = FUNCS.filter(f => new RegExp(f[0], 'i').test(t)).map(f => ({ zh: f[1], en: f[2] }));
    if ((m = t.match(/(\d{2,3})\s*(?:g\/?m²?2?|gsm|克|磅|g\b)/i))) r.gsm = m[0].trim();
    // 圖案與印花
    if (!has(NO_DECO) && has(/印|logo|繡|圖案|號碼|姓名|字樣|昇華|燙|print|embroid|artwork|graphic|numbers?\b|sublimat/i)) {
      const body = t.replace(/[長短無]袖/g, '').replace(/(?:long|short)[- ]sleeved?|sleeveless/gi, '');
      const pos = [['左胸|left chest', '左胸', 'Left chest'], ['右胸|right chest', '右胸', 'Right chest'], ['(?<![左右])胸|(?<!left |right )\\bchest|\\bfront\\b', '胸前', 'Front chest'], ['背後|後背|背面|背號|\\bback\\b', '後背', 'Back'], ['袖|sleeve', '袖子', 'Sleeve'], ['滿版|全版|all[- ]?over|full[- ]print', '滿版', 'All-over']].filter(p => new RegExp(p[0], 'i').test(body)).map(p => ({ zh: p[1], en: p[2] }));
      const cm = t.match(/(\d+|[一二兩三四五六七八九十]+)\s*色(?!的?衣)/) || t.match(new RegExp('(' + ENUM + ')[- ]colou?rs?\\b', 'i'));
      r.deco = { pos, colors: cm ? cnNum(cm[1]) : null, gradient: has(/漸層|照片|寫實|全彩|彩色照|gradient|photo|full[- ]colou?r/i), embroidery: has(/刺繡|繡|電繡|embroid/i), personal: has(/號碼|背號|姓名|每件不同|(?:individual|player|different) (?:names?|numbers?)|names? and numbers?/i), named: (t.match(/昇華|網版|網印|數位直噴|直噴|熱轉印|刺繡|電繡/) || [])[0] };
    } else if (has(NO_DECO)) r.deco = { none: true };
    if ((m = t.match(/(?<![A-Za-z])((?:\d?X{0,3}[SL]|XS|M)\s*(?:到|至|~|～|-|–|to)\s*(?:\d?X{0,3}[SL]|M))(?![A-Za-z])/i))) r.sizes = { zh: m[1].toUpperCase().replace(/\s*(到|至|~|～|-|–|TO)\s*/, ' 到 '), en: m[1].toUpperCase().replace(/\s*(到|至|~|～|-|–|TO)\s*/, ' to ') };
    else if (has(/兒童|童裝|小朋友|\byouth\b|\bkids?\b/i)) r.sizes = { zh: '含兒童尺寸', en: 'Incl. youth sizes' };
    else if (has(/男女|unisex|men'?s and women'?s/i)) r.sizes = { zh: '男女款', en: "Men's and women's" };
    const d = dueDate(t, now);
    if (d) r.due = { date: fmt(d), iso: iso(d), days: Math.round((d - day0(now || new Date())) / DAY) };
    if ((m = t.match(new RegExp('(每件|單價|一件|預算)[^\\d一二兩三四五六七八九]{0,8}(' + NUM + ')\\s*(元|塊|萬)?')))) { const n = cnNum(m[2]); if (n >= 50 && !(r.qty && n === r.qty.n)) r.budget = { n, per: /每件|單價|一件/.test(t.slice(Math.max(0, m.index - 4), m.index + m[0].length)) }; }
    else if ((m = t.match(/(?:budget|target(?: price)?|under|around)\D{0,14}(?:NT\$|TWD|NTD)\s*(\d[\d,]*)/i))) { const n = cnNum(m[1]); if (n >= 50) r.budget = { n, per: /each|per (?:piece|pc|unit)|a piece|\/\s*pc/i.test(t.slice(m.index, m.index + m[0].length + 14)) }; }
    const use = [['路跑|馬拉松|\\brun\\b|running|marathon|\\brace\\b', '路跑活動', 'Running event'], ['制服|工作服|uniform|workwear', '企業制服', 'Corporate uniform'], ['球隊|校隊|系隊|社團|\\bteam\\b|\\bclub\\b|league', '球隊', 'Team kit'], ['品牌|販售|販賣|試賣|上架|銷售|retail|\\bsell\\b|\\bmerch|collection', '品牌販售', 'Retail'], ['團服|員工旅遊|尾牙|活動|\\bevent\\b|company (?:trip|outing)', '活動團服', 'Event wear']].find(u => new RegExp(u[0], 'i').test(t));
    if (use) r.use = { zh: use[1], en: use[2] };
    r.mit = has(/台灣製|臺灣製|MIT|在地製造|made in taiwan/i);
    r.route = route(r);
    r.category = category(r);
    r.questions = questions(r);
    const keys = ['garment', 'qty', 'color', 'fabric', 'deco', 'sizes', 'due', 'budget', 'use'];
    r.done = keys.filter(k => k === 'fabric' ? r.funcs.length || r.gsm : r[k]).length; r.total = keys.length;
    return r;
  }

  // 印花方式只在三種裡建議：傳統網版、數位直噴、數位昇華。刺繡另外標示，由業務確認
  function route(r) {
    const d = r.deco; if (!d || d.none) return null;
    const cotton = r.funcs.some(f => f.zh === '棉'), dark = r.color && lum(r.color.hex) < 0.45;
    const all = d.pos.some(p => p.zh === '滿版'), q = r.qty ? r.qty.n.toLocaleString('en-US') : '';
    if (d.embroidery) return { key: 'emb', zh: '刺繡', en: 'Embroidery', why: '需求指定刺繡。刺繡不在三種印花方式之內，做法由業務另行確認。', whyEn: 'Embroidery was requested. It sits outside our three print methods, so the sales team will confirm how it is handled.' };
    if ((all || d.personal) && !cotton && !dark) return { key: 'sub', zh: '數位昇華', en: 'Dye sublimation', why: (all ? '滿版圖案' : '每件姓名或號碼不同') + '，適合數位昇華。前提是淺色的聚酯布料。', whyEn: (all ? 'All-over artwork' : 'Individual names or numbers') + ' suits sublimation, provided the fabric is light-coloured polyester.' };
    if (d.gradient || d.personal || (d.colors && d.colors > 6)) return { key: 'dtg', zh: '數位直噴', en: 'Direct-to-garment', why: (d.gradient ? '圖案有漸層或照片' : d.personal ? '每件內容不同' : '顏色超過六色') + '，逐色開網版不划算。', whyEn: (d.gradient ? 'Gradients or photographic artwork' : d.personal ? 'Each piece is different' : 'More than six colours') + ' would make separate screens uneconomical.' };
    if (r.qty && r.qty.n < 50) return { key: 'dtg', zh: '數位直噴', en: 'Direct-to-garment', why: `數量 ${q} ${r.qty.unit}，網版的開版費不容易攤平。`, whyEn: `At ${q} pieces, screen set-up costs are hard to spread.` };
    return { key: 'screen', zh: '傳統網版', en: 'Screen printing', why: `${d.colors ? d.colors + ' 色圖案' : '顏色數尚未提供，先以少色標誌估算'}${r.qty ? `、${q} ${r.qty.unit}` : ''}，開版費可以攤平。${dark ? '深色底需要先印一層白色墊底。' : ''}`, whyEn: `${d.colors ? d.colors + '-colour artwork' : 'Colour count not given, so a simple logo is assumed.'}${d.colors ? (r.qty ? ` at ${q} pieces spreads` : ' spreads') : (r.qty ? ` At ${q} pieces,` : ' Screen printing spreads')}${d.colors || !r.qty ? ' screen set-up costs well.' : ' screen set-up costs spread well.'}${dark ? ' A dark body needs a white underbase first.' : ''}` };
  }
  // 對應到詢價單的四個產品類別
  function category(r) {
    const g = r.garment; if (!g) return null;
    const f = r.funcs.map(x => x.zh), sporty = f.some(x => /排汗|涼感|UV|彈性/.test(x)) || (r.use && /路跑|球隊/.test(r.use.zh)) || /球衣|排汗衣|運動服|jersey/i.test(r.raw);
    if (g.shape === 'polo') return 'polo';
    if (g.shape === 'hoodie' || g.zh === '大學 T') return 'casual';
    if (g.zh === '防寒夾克') return 'other';
    if (g.shape === 'tee') return sporty ? 'sport' : 'knit';
    if (g.shape === 'long') return sporty ? 'sport' : 'casual';
    return 'sport';
  }
  function questions(r) {
    const q = [];
    const add = (c, zh, en) => c && q.push({ zh, en });
    add(!r.garment, '要做哪一種衣服？短袖、POLO 衫、外套或褲子。', 'Which garment: tee, polo, jacket or pants?');
    add(!r.qty, '大約要做幾件？分幾款、幾個顏色？', 'Roughly how many pieces, across how many styles and colours?');
    add(r.deco && !r.deco.none && !r.deco.colors && !r.deco.gradient, '圖案有幾個顏色？有沒有 AI 或 PDF 原始檔？', 'How many colours are in the artwork, and is a vector file (AI or PDF) available?');
    add(r.deco && !r.deco.none && !r.deco.pos.length, '圖案放在哪個位置？大約幾公分寬？', 'Where does the artwork go, and how wide is it in cm?');
    add(!r.deco, '需要印花或標誌嗎？', 'Is any print or logo required?');
    add(!r.due, '哪一天一定要拿到？是活動日還是上架日？', 'What is the in-hand date, and is it an event or a launch?');
    add(!r.funcs.length && !r.gsm, '布料有沒有要求？例如排汗、純棉或指定磅數。', 'Any fabric requirements: composition, function or weight?');
    add(!r.sizes, '尺寸從幾號到幾號？需要兒童尺寸嗎？', 'What size range is needed? Any youth sizes?');
    add(!r.color, '底色是什麼？有沒有 Pantone 色號？', 'What is the body colour? Is there a Pantone reference?');
    add(!r.budget, '每件的預算大約多少？', 'What is the target price per piece?');
    add(!r.use, '這批是活動用、制服，還是要販售？', 'What is the end use: event, uniform or retail?');
    return q;
  }
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; }

  const api = { cnNum, dueDate, parseBrief, category, lum, fmt, iso };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YP = api;
})(this);
