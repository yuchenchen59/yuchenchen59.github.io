/* C 版的純函式：印法判斷與詢價單檢查。瀏覽器與 Node 都能跑，測試見 parse.test.js
   門檻（50 件、0.5 公釐、150 dpi）是一般經驗值，不是任何工廠的規格。 */
(function (root) {
  function lum(hex) { const n = parseInt(String(hex).slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; }
  const NAME = { screen: { zh: '傳統網版', en: 'Screen print' }, dtg: { zh: '數位直噴', en: 'Direct-to-garment' }, sub: { zh: '數位昇華', en: 'Dye sublimation' } };
  const n0 = n => Math.round(n).toLocaleString('en-US');

  /* a：圖檔分析結果 { colors, whites, photo, thinMm, dpi, cover, hasBg }
     o：使用者選的條件 { cm, qty, poly, fabric }
     回傳三種印法的狀態（best / ok / no）與「送印前要處理」。
     規則：送印前要處理只會提到狀態不是 no 的印法，而且全部依目前的布料與底色產生。 */
  function judgePrint(a, o) {
    const dark = lum(o.fabric) < 0.45, white = lum(o.fabric) > 0.92, photo = !!a.photo;
    const whites = a.whites || 0, inks = Math.max(0, a.colors - (white ? whites : 0));
    const screens = inks + (dark ? 1 : 0), thin = !photo && a.thinMm < 0.5;
    const M = {};
    const mk = id => (M[id] = { id, name: NAME[id], score: 0, hard: false, why: [] });
    const say = (m, zh, en) => m.why.push({ zh, en });

    let m = mk('screen'); m.score = 90;
    if (photo) {
      // 網版可以用網點（半色調）做漸層，只是細膩度有限、要另外分色。分數壓在直噴之下，不會成為首選；少量時因製版成本列為不建議
      m.score = o.qty < 50 ? 20 : o.qty >= 300 ? 40 : 36;
      say(m, '漸層要用網點表現，細膩度有限，須打樣確認', 'Gradients have to be built from halftone dots, so fine tonal detail is limited and a sample must be approved');
      if (o.qty < 50) say(m, `只做 ${n0(o.qty)} 件，每件分攤的製版成本高`, `At ${n0(o.qty)} pcs the screen set-up cost per piece is high`);
      else say(m, `版數依分色而定${dark ? '，深色布另加白墊底' : ''}`, `The screen count depends on the separation${dark ? ', plus a white underbase on dark fabric' : ''}`);
    } else {
      say(m, `${inks} 色${dark ? '，深色布加 1 版白墊底' : ''}，共 ${screens} 版`, `${inks} colour${inks === 1 ? '' : 's'}${dark ? ' plus a white underbase for dark fabric' : ''}: ${screens} screen${screens === 1 ? '' : 's'}`);
      if (screens > 6) { m.score -= 25; say(m, '版數偏多，製版與套色的工都會增加', 'A high screen count adds set-up and registration work'); }
      if (o.qty < 50) { m.score -= 35; say(m, `只做 ${n0(o.qty)} 件，每件分攤的製版成本高`, `At ${n0(o.qty)} pcs the screen set-up cost per piece is high`); }
      else { if (o.qty >= 300) m.score += 5; say(m, `${n0(o.qty)} 件足以分攤製版成本`, `${n0(o.qty)} pcs spreads the set-up cost well`); }
      if (thin) { m.score -= 10; say(m, '有不到 0.5 公釐的細線，需要加粗', 'Lines under 0.5 mm need thickening'); }
    }

    m = mk('dtg'); m.score = 68;
    say(m, '不必製版', 'No screens to make');
    if (photo) { m.score += 17; say(m, '漸層與照片可以直接輸出', 'gradients and photos print directly'); }
    if (o.qty < 50) { m.score += 14; say(m, '適合少量與打樣', 'suits short runs and sampling'); }
    if (o.qty > 300) { m.score -= 18; say(m, '件數多時逐件噴印較花時間', 'printing piece by piece is slow on long runs'); }
    if (o.poly) { m.score -= 22; say(m, '聚酯布的發色與牢度要先測試', 'colour and fastness on polyester must be tested first'); }
    else { m.score += 6; say(m, '棉質布料發色穩定', 'cotton takes the ink well'); }
    if (dark) { m.score -= 4; say(m, '深色布要前處理並先噴白墨', 'dark fabric needs pre-treatment and a white ink base'); }

    m = mk('sub'); m.score = 80;
    if (!o.poly) { m.hard = true; say(m, '只適用聚酯纖維，棉布無法昇華', 'Works on polyester only; cotton will not take the dye'); }
    if (dark) { m.hard = true; say(m, '沒有白墨，深色布顯不出顏色', 'There is no white ink, so colours do not show on dark fabric'); }
    if (!m.hard) {
      say(m, `聚酯${white ? '白' : '淺色'}布，顏色數不限`, `${white ? 'White' : 'Light'} polyester; no limit on colours`);
      if (photo) { m.score += 14; say(m, '漸層與滿版都能做', 'gradients and all-over prints are fine'); }
      else if (inks > 4) { m.score += 8; say(m, '色數多也不必加版', 'extra colours add no screens'); }
      if (o.qty < 50) { m.score += 3; say(m, '不必製版', 'no screens to make'); }
      say(m, '染料進入纖維，布面沒有墨層', 'the dye sits inside the fibre, leaving no ink layer');
      if (!white) { m.score -= 10; say(m, '底布的顏色會透出來，成色會偏', 'the fabric colour shows through and shifts the print'); }
    }

    const list = Object.values(M);
    list.forEach(x => { x.status = x.hard || x.score < 35 ? 'no' : 'ok'; if (x.hard) x.score = Math.min(x.score, 8); });
    list.sort((x, y) => (y.status !== 'no') - (x.status !== 'no') || y.score - x.score);
    if (list[0].status === 'no') { const f = list.filter(x => !x.hard).sort((x, y) => y.score - x.score)[0]; f.status = 'ok'; list.splice(list.indexOf(f), 1); list.unshift(f); }
    list[0].status = 'best';
    const best = list[0].id, can = id => M[id].status !== 'no';

    /* 送印前要處理：m 是這一條提到的印法，測試會檢查它們都不是 no */
    const prep = [], add = (zh, en, m) => prep.push({ zh, en, m: m || [] });
    if (!inks) add('圖案是白色，印在白布上看不出來。請換布色或圖案顏色。', 'The artwork is white and will not show on white fabric. Change the fabric or the artwork colour.');
    if (a.dpi < 150) add(`解析度約 ${n0(a.dpi)} dpi，印 ${o.cm} 公分會模糊。請提供向量檔（AI、PDF、SVG），或寬度至少 ${n0(o.cm / 2.54 * 300)} 像素的圖。`, `About ${n0(a.dpi)} dpi at ${o.cm} cm wide will print soft. Send vector artwork (AI, PDF, SVG) or an image at least ${n0(o.cm / 2.54 * 300)} px wide.`);
    else if (a.dpi < 250) add(`解析度約 ${n0(a.dpi)} dpi，可以打樣，細節會偏軟；有向量檔更好。`, `About ${n0(a.dpi)} dpi is enough for a sample, though detail will be soft. Vector artwork is better.`);
    if (thin) {
      const mm = Math.max(0.1, a.thinMm).toFixed(1);
      if (best === 'screen') add(`最細的筆畫約 ${mm} 公釐，網版容易斷線，請加粗到 0.5 公釐以上。`, `The finest stroke is about ${mm} mm and may break up on screen. Thicken it to 0.5 mm or more.`, ['screen']);
      else add(`最細的筆畫約 ${mm} 公釐，印在布上可能斷續，請加粗到 0.5 公釐以上。`, `The finest stroke is about ${mm} mm and may break up on fabric. Thicken it to 0.5 mm or more.`);
    }
    if (best === 'screen') {
      if (dark) add('深色布會先印白墊底再套色，細字與細線請留足寬度。', 'Dark fabric gets a white underbase before the colours, so keep small type and fine lines generous.', ['screen']);
      if (a.cover > 0.55) add(can('sub') ? '大面積滿墨會影響透氣。可以把大色塊改成網點或鏤空線條，或改用數位昇華。' : '大面積滿墨會影響透氣。可以把大色塊改成網點或鏤空線條，減少墨層。', can('sub') ? 'Large solid areas reduce breathability. Break them into halftone or open linework, or switch to dye sublimation.' : 'Large solid areas reduce breathability. Break them into halftone or open linework to reduce the ink layer.', can('sub') ? ['screen', 'sub'] : ['screen']);
      add('每個顏色請標明色號（例如 Pantone），方便調墨與對色。', 'Give a colour reference for each ink, such as Pantone, for mixing and matching.', ['screen']);
    }
    if (best === 'dtg') {
      if (dark) add('深色布會先噴白墨，圖檔請去背，存成透明底。', 'Dark fabric is printed over white ink, so supply the artwork with a transparent background.', ['dtg']);
      if (photo) add('漸層與照片請給原始尺寸的 PNG 或 PSD，避免壓縮過的 JPG。', 'For gradients and photos send a full-size PNG or PSD rather than a compressed JPG.', ['dtg']);
      if (o.poly) add('聚酯布請先打樣確認發色與水洗牢度。', 'On polyester, approve a sample for colour and wash fastness first.', ['dtg']);
    }
    if (best === 'sub') {
      if (whites && !white) add('昇華沒有白墨，圖中的白色會呈現布色。', 'Sublimation has no white ink, so white areas in the artwork will show the fabric colour.', ['sub']);
      if (!white) add('淺色布請先打樣對色，成色會受底布影響。', 'On light-coloured fabric, approve a sample first; the base colour affects the result.', ['sub']);
      if (photo) add('漸層請用 RGB 原檔輸出，並在打樣時確認色差。', 'Supply gradients as original RGB files and check colour on the sample.', ['sub']);
    }
    if (white && whites && inks) add('圖中的白色在白布上不必印，會直接留布色。', 'White areas need no ink on white fabric; the fabric shows through.');
    if (a.hasBg) add('圖檔帶有底色，已先視為透明。如果底色也要印，請在需求說明註明。', 'The file has a background colour, treated here as transparent. Tell us if the background should print too.');
    return { methods: list, best: list[0], prep, screens, inks, dark, white, photo, thin };
  }

  /* 分色版清單。rgbs：圖檔拆出的主色（[r, g, b]）；j：judgePrint 的結果。
     白布上的白色留布色、不製版（kind: 'fabric'）；深色布最前面多一張白墊底（kind: 'base'）。
     count 是實際要製的版數，一定等於 j.screens，畫面上的張數和「共幾版」才會一致 */
  const isWhiteInk = rgb => Math.min(rgb[0], rgb[1], rgb[2]) > 232;
  function plateList(rgbs, j) {
    const list = [];
    if (j.dark) list.push({ kind: 'base' });
    rgbs.forEach((rgb, i) => list.push({ kind: j.white && isWhiteInk(rgb) ? 'fabric' : 'ink', i }));
    return { list, count: list.filter(p => p.kind !== 'fabric').length };
  }

  /* 詢價單檢查。回傳 { ok, errors: { 欄位: 代碼 }, data }。today 可傳入以便測試 */
  const ITEMS = ['sport', 'casual', 'polo', 'knit', 'other'], METHODS = ['', 'screen', 'dtg', 'sub', 'unsure'];
  function validateEnquiry(d, today) {
    const v = k => String(d[k] == null ? '' : d[k]).trim(), e = {};
    if (!v('company')) e.company = 'required';
    if (!v('contact')) e.contact = 'required';
    if (!v('email')) e.email = 'required'; else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email'))) e.email = 'format';
    if (v('phone') && (!/^[\d\s()+\-#]+$/.test(v('phone')) || v('phone').replace(/\D/g, '').length < 7)) e.phone = 'format';
    if (!ITEMS.includes(v('item'))) e.item = 'required';
    const q = v('qty').replace(/[,，\s]/g, '');
    if (!q) e.qty = 'required'; else if (!/^\d+$/.test(q) || +q < 1 || +q > 9999999) e.qty = 'format';
    if (v('due')) {
      const m = v('due').match(/^(\d{4})-(\d{2})-(\d{2})$/), t = today || new Date(), t0 = new Date(t.getFullYear(), t.getMonth(), t.getDate());
      const dt = m && new Date(+m[1], m[2] - 1, +m[3]);
      if (!dt || dt.getMonth() !== m[2] - 1) e.due = 'format'; else if (dt < t0) e.due = 'past';
    }
    if (!METHODS.includes(v('method'))) e.method = 'format';
    if (v('notes').length > 2000) e.notes = 'long';
    const data = {}; ['company', 'contact', 'email', 'phone', 'item', 'due', 'method', 'notes'].forEach(k => data[k] = v(k)); data.qty = e.qty ? v('qty') : +q;
    return { ok: !Object.keys(e).length, errors: e, data };
  }

  const api = { lum, judgePrint, plateList, isWhiteInk, validateEnquiry, NAME, ITEMS, METHODS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YP = api;
})(this);
