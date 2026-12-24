/* 純函式：把自然語言需求與標案文字拆成欄位。瀏覽器與 Node 都能跑，測試見 parse.test.js */
(function (root) {
  const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  function cnNum(s) {
    s = String(s).replace(/[,，\s]/g, '');
    let m;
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
  const DAY = 864e5;
  const day0 = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const fmt = d => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;

  function dueDate(t, now) {
    now = day0(now || new Date());
    let m;
    if ((m = t.match(/(20\d\d)[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})/))) return new Date(+m[1], m[2] - 1, +m[3]);
    if ((m = t.match(/(?:^|[^\d])(\d{1,2})[\/月](\d{1,2})日?/)) && +m[1] >= 1 && +m[1] <= 12 && +m[2] <= 31) {
      const d = new Date(now.getFullYear(), m[1] - 1, +m[2]);
      return d < now ? new Date(now.getFullYear() + 1, m[1] - 1, +m[2]) : d;
    }
    if ((m = t.match(new RegExp('(' + NUM + ')\\s*個?半?月(?:後|內|之內|以內)')))) { const d = new Date(now); d.setMonth(d.getMonth() + cnNum(m[1])); return d; }
    if ((m = t.match(new RegExp('(' + NUM + ')\\s*(?:週|周|星期|weeks?)', 'i')))) return new Date(+now + cnNum(m[1]) * 7 * DAY);
    if ((m = t.match(new RegExp('(' + NUM + ')\\s*(?:天|日)(?:後|內|之內|以內)')))) return new Date(+now + cnNum(m[1]) * DAY);
    if (/下個月底/.test(t)) return new Date(now.getFullYear(), now.getMonth() + 2, 0);
    if (/下個月/.test(t)) return new Date(now.getFullYear(), now.getMonth() + 2, 0);
    if (/年底/.test(t)) return new Date(now.getFullYear(), 11, 31);
    return null;
  }

  const GARMENTS = [
    [/防寒|羽絨|鋪棉/, '防寒夾克', 'Insulated jacket', 'jacket'],
    [/風衣|夾克|外套|jacket/i, '運動外套', 'Track jacket', 'jacket'],
    [/帽\s*[Tt]|連帽|hoodie/i, '連帽上衣', 'Hoodie', 'hoodie'],
    [/大學\s*[Tt]|衛衣|sweatshirt/i, '大學 T', 'Crewneck sweatshirt', 'long'],
    [/polo/i, 'POLO 衫', 'Polo shirt', 'polo'],
    [/背心|無袖|singlet|tank/i, '運動背心', 'Singlet', 'tank'],
    [/長袖/, '長袖上衣', 'Long-sleeve top', 'long'],
    [/短褲|shorts/i, '運動短褲', 'Shorts', 'shorts'],
    [/長褲|運動褲|pants/i, '運動長褲', 'Track pants', 'pants'],
    [/[Tt]\s*恤|[Tt]-?shirt|短袖|棉[Tt]|tee\b|球衣|排汗衣|運動服|團服|上衣|衣服/i, '短袖圓領上衣', 'Short-sleeve crew tee', 'tee']
  ];
  const COLORS = [['深藍|藏青|丈青|navy', '深藍', 'Navy', '#1b2a4a'], ['天空藍|淺藍|水藍', '淺藍', 'Light blue', '#8fc1e8'], ['寶藍|藍', '藍', 'Blue', '#1f5fc4'], ['軍綠|橄欖', '軍綠', 'Olive', '#5a6240'], ['螢光黃', '螢光黃', 'Fluo yellow', '#d9f11e'], ['黃', '黃', 'Yellow', '#f3c021'], ['酒紅', '酒紅', 'Burgundy', '#6f1a2c'], ['粉', '粉紅', 'Pink', '#f0a3bd'], ['紅', '紅', 'Red', '#d8232a'], ['橘|橙', '橘', 'Orange', '#ee7320'], ['紫', '紫', 'Purple', '#69408f'], ['綠', '綠', 'Green', '#1d8a4b'], ['深灰|鐵灰', '鐵灰', 'Charcoal', '#4a4d52'], ['灰', '灰', 'Grey', '#a3a6aa'], ['卡其|米', '米', 'Sand', '#d9cbae'], ['黑', '黑', 'Black', '#1c1c1e'], ['白', '白', 'White', '#ffffff']];
  const FUNCS = [['吸濕排汗|排汗|速乾|快乾', '吸濕排汗', 'Moisture-wicking'], ['抗\\s*UV|防曬|UPF', '抗 UV', 'UV protection'], ['涼感', '涼感', 'Cooling touch'], ['防潑水|防水', '防潑水', 'Water-repellent'], ['刷毛|保暖|防寒', '保暖', 'Thermal'], ['彈性|四面彈', '彈性', 'Stretch'], ['抗菌|除臭', '抗菌除臭', 'Anti-odour'], ['回收|環保|再生', '回收紗', 'Recycled yarn'], ['純棉|全棉|100%\\s*棉|棉質|棉\\s*[Tt]', '棉', 'Cotton']];

  function parseBrief(text, now) {
    const t = String(text || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
    const r = { raw: t }, has = re => re.test(t);
    let m;
    const g = GARMENTS.find(x => x[0].test(t));
    if (g) r.garment = { zh: g[1], en: g[2], shape: g[3] };
    if ((m = t.match(new RegExp('(' + NUM + ')\\s*(?:多|來)?\\s*(件|套|pcs|pieces)', 'i')))) { const n = cnNum(m[1]); if (n > 0) r.qty = { n, unit: /套/.test(m[2]) ? '套' : '件', approx: /大約|約|左右|多/.test(t.slice(Math.max(0, m.index - 3), m.index + m[0].length + 3)) }; }
    // 底色：優先抓「黑底」「黑色的衣服」這類說法，最後才取第一個顏色
    const noPrint = t.replace(/[^，。,、\s]*?(?:字|logo|LOGO|圖案|印花)/g, s => s.replace(/[白黑紅藍黃綠灰橘紫粉](?=色?(?:字|logo|LOGO|圖|印))/g, ''));
    for (const src of [(t.match(/([\u4e00-\u9fff]{1,3})底/) || [])[1], noPrint]) {
      if (!src || r.color) continue;
      let best = null;
      for (const c of COLORS) { const k = src.search(new RegExp(c[0], 'i')); if (k >= 0 && (!best || k < best.k)) best = { k, c }; }
      if (best) r.color = { zh: best.c[1], en: best.c[2], hex: best.c[3] };
    }
    r.funcs = FUNCS.filter(f => new RegExp(f[0], 'i').test(t)).map(f => ({ zh: f[1], en: f[2] }));
    if ((m = t.match(/(\d{2,3})\s*(?:g\/?m²?2?|gsm|克|磅|g\b)/i))) r.gsm = m[0].trim();
    // 裝飾
    if (!has(/(?:不要|不用|不需要?|沒有)(?:任何)?(?:印花|印|logo|圖)/i) && has(/印|logo|繡|圖案|號碼|姓名|字樣|昇華|燙/i)) {
      const pos = [['左胸', '左胸', 'Left chest'], ['右胸', '右胸', 'Right chest'], ['(?<![左右])胸', '胸前', 'Front chest'], ['背後|後背|背面|背號', '後背', 'Back'], ['袖', '袖子', 'Sleeve'], ['滿版|全版', '滿版', 'All-over']].filter(p => new RegExp(p[0]).test(t.replace(/[長短無]袖/g, ''))).map(p => ({ zh: p[1], en: p[2] }));
      const cm = t.match(new RegExp('(' + '\\d+|[一二兩三四五六七八九十]+' + ')\\s*色(?!的?衣)'));
      r.deco = { pos, colors: cm ? cnNum(cm[1]) : null, gradient: has(/漸層|照片|寫實|全彩|彩色照/), embroidery: has(/刺繡|繡|電繡/), personal: has(/號碼|背號|姓名|每件不同/), named: (t.match(/昇華|網版|網印|數位直噴|直噴|熱轉印|刺繡|電繡/) || [])[0] };
    } else if (has(/(?:不要|不用|不需要?|沒有)(?:任何)?(?:印花|印|logo|圖)/i)) r.deco = { none: true };
    if ((m = t.match(/((?:\d?X{0,3}[SL]|XS|M)\s*(?:到|至|~|～|-|–)\s*(?:\d?X{0,3}[SL]|M))/i))) r.sizes = m[1].toUpperCase().replace(/\s*(到|至|~|～|-|–)\s*/, ' 到 ');
    else if (has(/兒童|童裝|小朋友/)) r.sizes = '含兒童尺寸';
    else if (has(/男女/)) r.sizes = '男女款';
    const d = dueDate(t, now);
    if (d) r.due = { date: fmt(d), days: Math.round((d - day0(now || new Date())) / DAY) };
    if ((m = t.match(new RegExp('(?:每件|單價|一件|預算)[^\\d一二兩三四五六七八九]{0,8}(' + NUM + ')\\s*(元|塊|萬)?')))) { const n = cnNum(m[1]); if (n >= 50 && !(r.qty && n === r.qty.n)) r.budget = `${n.toLocaleString()} 元（${/每件|單價|一件/.test(m[0]) ? '每件' : '依原文，請確認是總額或單價'}）`; }
    const use = [['路跑|馬拉松', '路跑活動', 'Running event'], ['制服|工作服', '企業制服', 'Corporate uniform'], ['球隊|校隊|系隊|社團', '球隊', 'Team kit'], ['品牌|販售|上架|銷售', '品牌販售', 'Retail'], ['團服|員工旅遊|尾牙|活動', '活動團服', 'Event wear']].find(u => new RegExp(u[0]).test(t));
    if (use) r.use = { zh: use[1], en: use[2] };
    r.mit = has(/台灣製|臺灣製|MIT|在地製造/);
    r.route = route(r);
    r.questions = questions(r);
    const keys = ['garment', 'qty', 'color', 'fabric', 'deco', 'sizes', 'due', 'budget', 'use'];
    r.done = keys.filter(k => k === 'fabric' ? r.funcs.length || r.gsm : r[k]).length; r.total = keys.length;
    return r;
  }

  // 印製方式只用官網列出的三種：網版、數位直噴、數位昇華。繡花另外提醒確認
  function route(r) {
    const d = r.deco; if (!d || d.none) return null;
    const cotton = r.funcs.some(f => f.zh === '棉'), dark = r.color && lum(r.color.hex) < 0.45;
    const all = d.pos.some(p => p.zh === '滿版');
    if (d.embroidery) return { zh: '刺繡', en: 'Embroidery', why: '原文指定刺繡。官網的工序沒有列出刺繡，要先確認是否由廠內處理。' };
    if ((all || d.personal) && !cotton && !dark) return { zh: '數位昇華', en: 'Dye sublimation', why: (all ? '滿版圖' : '每件姓名或號碼不同') + '適合昇華。前提是聚酯布、淺底色。' };
    if (d.gradient || d.personal || (d.colors && d.colors > 6)) return { zh: '數位直噴', en: 'Direct-to-garment', why: (d.gradient ? '有漸層或照片' : d.personal ? '每件內容不同' : '顏色超過六色') + '，開網版不划算。' };
    if (r.qty && r.qty.n < 50) return { zh: '數位直噴', en: 'Direct-to-garment', why: '數量少，網版的開版費攤不掉。' };
    return { zh: '網版印花', en: 'Screen print', why: `${d.colors ? d.colors + ' 色' : '顏色數未提供，先假設是少色的標誌'}${r.qty ? `、${r.qty.n.toLocaleString()} ${r.qty.unit}` : ''}，開版費可以攤平。${dark ? '深色底要多印一層白墊底。' : ''}` };
  }
  function questions(r) {
    const q = [];
    const add = (c, zh, en) => c && q.push({ zh, en });
    add(!r.garment, '要做哪一種衣服？短袖、POLO、外套或褲子。', 'Which garment: tee, polo, jacket or pants?');
    add(!r.qty, '大約要做幾件？分幾款、幾色？', 'Approximate quantity, and how many styles or colours?');
    add(r.deco && !r.deco.none && !r.deco.colors && !r.deco.gradient, '圖案是幾個顏色？有沒有 AI 或 PDF 原檔？', 'How many print colours? Is vector artwork available?');
    add(r.deco && !r.deco.none && !r.deco.pos.length, '圖案放在哪裡？大約幾公分寬？', 'Print position and width in cm?');
    add(!r.deco, '需要印花或繡標誌嗎？', 'Any print or embroidery?');
    add(!r.due, '哪一天一定要拿到？是活動日還是上架日？', 'In-hand date?');
    add(!r.funcs.length && !r.gsm, '布料有沒有要求？例如排汗、純棉或指定磅數。', 'Fabric requirements: composition, function or weight?');
    add(!r.sizes, '尺寸範圍從幾號到幾號？有兒童款嗎？', 'Size range? Any youth sizes?');
    add(!r.color, '底色是什麼？有沒有 Pantone 色號？', 'Body colour? Pantone reference?');
    add(!r.budget, '每件的預算大約多少？', 'Target price per piece?');
    add(!r.use, '這批是活動用、制服，還是要販售？', 'End use: event, uniform or retail?');
    return q;
  }
  function lum(hex) { const n = parseInt(hex.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; }

  /* 標案：逐句分類，抓數字，換算日產量與逾期罰款 */
  const CAT = [
    ['數量', /(\d[\d,]*|[一二三四五六七八九十百千萬]+)\s*(件|套|組|條)(?!.*(抽樣|抽驗|送驗))/, 'cap'],
    ['交貨期限', /(日曆天|工作天|履約期限|交貨期|完成交貨|(天|日)內.*(交貨|交付))/, 'cap'],
    ['樣品', /(樣品|樣衣|確認樣|封樣)/, 'doc'],
    ['檢驗標準', /(CNS|ISO|AATCC|ASTM|JIS|檢驗報告|試驗報告|色牢度|全國認證基金會|TAF)/i, 'doc'],
    ['布料規格', /(聚酯|棉|尼龍|彈性纖維|公克|g\/m|丹尼|克重|成分)/, 'ask'],
    ['產地', /(臺灣製|台灣製|產地|大陸地區|MIT)/, 'site'],
    ['廠商實績', /(實績|履約經驗|承攬經驗|曾完成)/, 'site'],
    ['資格文件', /(納稅|完稅|登記證明|信用證明|無退票|公會|證明文件)/, 'doc'],
    ['押標金與保證金', /(押標金|履約保證金|保固保證金|保證金)/, 'doc'],
    ['逾期罰則', /(逾期|違約金|罰款)/, 'risk'],
    ['驗收', /(驗收|抽驗|抽樣|不合格|退換)/, 'risk']
  ];
  function parseTender(text) {
    const t = String(text || '');
    const lines = t.split(/[\n。；;]+/).map(s => s.trim().replace(/^[（(]?[一二三四五六七八九十\d]+[)）、.．]\s*(?=\D)/, '')).filter(s => s.length > 3);
    const items = [], used = new Set();
    for (const l of lines) {
      const scored = CAT.map(c => ({ c, k: l.search(c[1]) })).filter(x => x.k >= 0);
      if (!scored.length) continue;
      const pr = ['逾期罰則', '樣品', '押標金與保證金', '廠商實績', '資格文件', '產地', '檢驗標準', '驗收', '布料規格', '交貨期限', '數量'];
      scored.sort((a, b) => pr.indexOf(a.c[0]) - pr.indexOf(b.c[0]));
      if (/履約期限|完成交貨|交貨期/.test(l) && !/逾期/.test(l)) scored.sort((a, b) => (b.c[0] === '交貨期限') - (a.c[0] === '交貨期限'));
      items.push({ cat: scored[0].c[0], kind: scored[0].c[2], text: l });
      scored.forEach(s => used.add(s.c[0]));
    }
    const out = { items, facts: {} }, f = out.facts;
    let m;
    const pool = lines.filter(l => !/抽樣|抽驗|送驗|樣品|樣衣|實績/.test(l)).join('\n');
    if ((m = pool.match(new RegExp('(' + NUM + ')\\s*(件|套|組|條)')))) { f.qty = cnNum(m[1]); f.unit = m[2]; }
    const dl = lines.find(l => /(交貨|交付|履約)/.test(l) && /天|日/.test(l) && !/逾期|送樣|提送|樣品\s*\d/.test(l));
    if (dl && (m = dl.match(new RegExp('(' + NUM + ')\\s*(?:個)?(日曆天|工作天|天|日)(?!期)')))) { f.days = cnNum(m[1]); f.work = m[2] === '工作天'; }
    if ((m = t.match(new RegExp('(?:預算金額|契約價金|總價|決標金額|採購金額)[^\\d]{0,12}(\\d[\\d,]*)\\s*(萬)?元')))) f.amount = cnNum(m[1]) * (m[2] ? 10000 : 1);
    if ((m = t.match(/(千分之([一二三四五\d.]+)|([\d.]+)\s*‰|([\d.]+)\s*%\s*(?:計|計算|之違約金))/)) && /逾期|違約/.test(t)) { const v = m[2] ? cnNum(m[2]) / 1000 : m[3] ? m[3] / 1000 : m[4] / 100; if (v > 0 && v < 0.05) f.penalty = v; }
    f.std = [...new Set((t.match(/(?:CNS|ISO|AATCC|ASTM|JIS)\s*[A-Z]?\s*[\d]+(?:[-–]\w+)?/gi) || []).map(s => s.replace(/\s+/g, ' ')))];
    if (f.qty && f.days) { f.perDay = Math.ceil(f.qty / f.days); f.load = f.perDay / (700000 / 365); }
    out.missing = CAT.map(c => c[0]).filter(c => !used.has(c));
    return out;
  }

  const api = { cnNum, dueDate, parseBrief, parseTender, lum, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YP = api;
})(this);
