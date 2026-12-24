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
      if (o.qty < 50) say(m, `只做 ${n0(o.qty)} 件，每件分攤的製版成本高`, `At ${n0(o.qty)} pc${o.qty === 1 ? '' : 's'} the screen set-up cost per piece is high`);
      else say(m, `版數依分色而定${dark ? '，深色布另加白墊底' : ''}`, `The screen count depends on the separation${dark ? ', plus a white underbase on dark fabric' : ''}`);
    } else {
      say(m, `${inks} 色${dark ? '，深色布加 1 版白墊底' : ''}，共 ${screens} 版`, `${inks} color${inks === 1 ? '' : 's'}${dark ? ' plus a white underbase for dark fabric' : ''}: ${screens} screen${screens === 1 ? '' : 's'}`);
      if (screens > 6) { m.score -= 25; say(m, '版數偏多，製版與套色的工都會增加', 'A high screen count adds set-up and registration work'); }
      if (o.qty < 50) { m.score -= 35; say(m, `只做 ${n0(o.qty)} 件，每件分攤的製版成本高`, `At ${n0(o.qty)} pc${o.qty === 1 ? '' : 's'} the screen set-up cost per piece is high`); }
      else { if (o.qty >= 300) m.score += 5; say(m, `${n0(o.qty)} 件足以分攤製版成本`, `${n0(o.qty)} pcs spreads the set-up cost well`); }
      if (thin) { m.score -= 10; say(m, '有不到 0.5 公釐的細線，需要加粗', 'Lines under 0.5 mm need thickening'); }
    }

    m = mk('dtg'); m.score = 68;
    say(m, '不必製版', 'No screens to make');
    if (photo) { m.score += 17; say(m, '漸層與照片可以直接輸出', 'gradients and photos print directly'); }
    if (o.qty < 50) { m.score += 14; say(m, '適合少量與打樣', 'suits short runs and sampling'); }
    if (o.qty > 300) { m.score -= 18; say(m, '件數多時逐件噴印較花時間', 'printing piece by piece is slow on long runs'); }
    if (o.poly) { m.score -= 22; say(m, '聚酯布的發色與牢度要先測試', 'color and fastness on polyester must be tested first'); }
    else { m.score += 6; say(m, '棉質布料發色穩定', 'cotton takes the ink well'); }
    if (dark) { m.score -= 4; say(m, '深色布要前處理並先噴白墨', 'dark fabric needs pre-treatment and a white ink base'); }

    m = mk('sub'); m.score = 80;
    if (!o.poly) { m.hard = true; say(m, '只適用聚酯纖維，棉布無法昇華', 'Works on polyester only; cotton will not take the dye'); }
    if (dark) { m.hard = true; say(m, '沒有白墨，深色布顯不出顏色', 'There is no white ink, so colors do not show on dark fabric'); }
    if (!m.hard) {
      say(m, `聚酯${white ? '白' : '淺色'}布，顏色數不限`, `${white ? 'White' : 'Light'} polyester; no limit on colors`);
      if (photo) { m.score += 14; say(m, '漸層與滿版都能做', 'gradients and all-over prints are fine'); }
      else if (inks > 4) { m.score += 8; say(m, '色數多也不必加版', 'extra colors add no screens'); }
      if (o.qty < 50) { m.score += 3; say(m, '不必製版', 'no screens to make'); }
      say(m, '染料進入纖維，布面沒有墨層', 'the dye sits inside the fiber, leaving no ink layer');
      if (!white) { m.score -= 10; say(m, '底布的顏色會透出來，成色會偏', 'the fabric color shows through and shifts the print'); }
    }

    const list = Object.values(M);
    list.forEach(x => { x.status = x.hard || x.score < 35 ? 'no' : 'ok'; if (x.hard) x.score = Math.min(x.score, 8); });
    list.sort((x, y) => (y.status !== 'no') - (x.status !== 'no') || y.score - x.score);
    if (list[0].status === 'no') { const f = list.filter(x => !x.hard).sort((x, y) => y.score - x.score)[0]; f.status = 'ok'; list.splice(list.indexOf(f), 1); list.unshift(f); }
    list[0].status = 'best';
    const best = list[0].id, can = id => M[id].status !== 'no';

    /* 送印前要處理：m 是這一條提到的印法，測試會檢查它們都不是 no */
    const prep = [], add = (zh, en, m) => prep.push({ zh, en, m: m || [] });
    if (!inks) add('圖案是白色，印在白布上看不出來。請換布色或圖案顏色。', 'The artwork is white and will not show on white fabric. Change the fabric or the artwork color.');
    if (a.dpi < 150) add(`解析度約 ${n0(a.dpi)} dpi，印 ${o.cm} 公分會模糊。請提供向量檔（AI、PDF、SVG），或寬度至少 ${n0(o.cm / 2.54 * 300)} 像素的圖。`, `About ${n0(a.dpi)} dpi at ${o.cm} cm wide will print soft. Send vector artwork (AI, PDF, SVG) or an image at least ${n0(o.cm / 2.54 * 300)} px wide.`);
    else if (a.dpi < 250) add(`解析度約 ${n0(a.dpi)} dpi，可以打樣，細節會偏軟；有向量檔更好。`, `About ${n0(a.dpi)} dpi is enough for a sample, though detail will be soft. Vector artwork is better.`);
    if (thin) {
      const t = thinText(a.thinMm, a.thinLt);
      if (best === 'screen') add(`最細的筆畫${t.zh}，網版容易斷線，請加粗到 0.5 公釐以上。`, `The finest stroke is ${t.en} and may break up on screen. Thicken it to 0.5 mm or more.`, ['screen']);
      else add(`最細的筆畫${t.zh}，印在布上可能斷續，請加粗到 0.5 公釐以上。`, `The finest stroke is ${t.en} and may break up on fabric. Thicken it to 0.5 mm or more.`);
    }
    if (best === 'screen') {
      if (dark) add('深色布會先印白墊底再套色，細字與細線請留足寬度。', 'Dark fabric gets a white underbase before the colors, so keep small type and fine lines generous.', ['screen']);
      if (a.cover > 0.55) add(can('sub') ? '大面積滿墨會影響透氣。可以把大色塊改成網點或鏤空線條，或改用數位昇華。' : '大面積滿墨會影響透氣。可以把大色塊改成網點或鏤空線條，減少墨層。', can('sub') ? 'Large solid areas reduce breathability. Break them into halftone or open linework, or switch to dye sublimation.' : 'Large solid areas reduce breathability. Break them into halftone or open linework to reduce the ink layer.', can('sub') ? ['screen', 'sub'] : ['screen']);
      add('每個顏色請標明色號（例如 Pantone），方便調墨與對色。', 'Give a color reference for each ink, such as Pantone, for mixing and matching.', ['screen']);
    }
    if (best === 'dtg') {
      if (dark) add('深色布會先噴白墨，圖檔請去背，存成透明底。', 'Dark fabric is printed over white ink, so supply the artwork with a transparent background.', ['dtg']);
      if (photo) add('漸層與照片請給原始尺寸的 PNG 或 PSD，避免壓縮過的 JPG。', 'For gradients and photos send a full-size PNG or PSD rather than a compressed JPG.', ['dtg']);
      if (o.poly) add('聚酯布請先打樣確認發色與水洗牢度。', 'On polyester, approve a sample for color and wash fastness first.', ['dtg']);
    }
    if (best === 'sub') {
      if (whites && !white) add('昇華沒有白墨，圖中的白色會呈現布色。', 'Sublimation has no white ink, so white areas in the artwork will show the fabric color.', ['sub']);
      if (!white) add('淺色布請先打樣對色，成色會受底布影響。', 'On light-colored fabric, approve a sample first; the base color affects the result.', ['sub']);
      if (photo) add('漸層請用 RGB 原檔輸出，並在打樣時確認色差。', 'Supply gradients as original RGB files and check color on the sample.', ['sub']);
    }
    if (white && whites && inks) add('圖中的白色在白布上不必印，會直接留布色。', 'White areas need no ink on white fabric; the fabric shows through.');
    if (a.hasBg) add('圖檔帶有底色，已先視為透明。如果底色也要印，請在需求說明註明。', 'The file has a background color, treated here as transparent. Tell us if the background should print too.');
    if ((a.flags || {}).lossy && !photo) add('這是壓縮過的圖檔（JPG 或 WebP），色塊邊緣會有壓縮雜訊，顏色數與最細筆畫只能參考。有向量檔或 PNG 原檔請改用原檔。', 'This is a compressed image (JPG or WebP). Compression noise along the edges makes the color count and finest stroke indicative only. Use the vector or PNG original if you have one.');
    /* 讀得到但讀不準的地方，一律寫出來請客人確認，不讓數字看起來比實際可靠 */
    const clash = a.clash || [], f = a.flags || {};
    if (clash.length) add(`圖中的 ${clash.join('、')} 和布料顏色幾乎一樣，印上去會看不出來。請換布色，或確認這個顏色要不要印。`, `${clash.join(', ')} in the artwork ${clash.length === 1 ? 'is' : 'are'} almost the same as the fabric color and will not show. Change the fabric color, or tell us whether ${clash.length === 1 ? 'it' : 'they'} should print.`);
    if (f.soft) add('圖案有半透明或柔邊的部分，印在布上顏色會受布色影響，這裡先當成實色計算。請改成實色，或在需求說明註明要保留。', 'Parts of the artwork are semi-transparent or soft-edged. On fabric their color depends on the garment color, and they are counted here as solid. Make them solid, or tell us they must be kept.');
    if (f.external) add('這個 SVG 連結了檔案以外的圖片，這裡讀不到，以上結果不含那一部分。請把圖片內嵌後重新匯出，或另存成 PNG。', 'This SVG links to an image outside the file, which cannot be read here, so the result above leaves it out. Embed the image and export again, or save the artwork as a PNG.');
    else if (f.raster) add('這個 SVG 內嵌了點陣圖，那一部分的解析度這裡量不到。請確認原圖在印製尺寸下有 150 dpi 以上。', 'This SVG contains an embedded bitmap whose resolution cannot be measured here. Check that the original is at least 150 dpi at print size.');
    if (f.text) add('這個 SVG 裡的文字還沒轉成外框，這裡顯示的字型可能和原稿不同，筆畫粗細只能參考。送印前請先建立外框。', 'This SVG contains live text, so the typeface shown here may differ from your original and the stroke reading is only indicative. Convert text to outlines before sending.');
    if (f.cmyk) add('這是 CMYK 的 JPG，螢幕換算出來的顏色可能和原稿不同。色號請以原稿為準。', 'This is a CMYK JPG, and the colors shown here are converted, so they may differ from your original. Please go by the color references in the original file.');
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


  /* ---------- 上傳檔案：類型、SVG 尺寸、件數（純函式，tools.js 只負責把它們接到畫面） ---------- */
  /* 由檔頭判斷類型，不看副檔名。b：Uint8Array。'xml' 代表文字檔，是不是 SVG 交給 svgSize 判斷 */
  function sniff(b) {
    if (!b || !b.length) return 'empty';
    const at = (i, s) => { for (let k = 0; k < s.length; k++) if (b[i + k] !== s.charCodeAt(k)) return false; return true; };
    if (b[0] === 0x89 && at(1, 'PNG')) return 'png';
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
    if (at(0, 'GIF8')) return 'gif';
    if (at(0, 'RIFF') && at(8, 'WEBP')) return 'webp';
    if (at(0, '%PDF')) return 'pdf';
    if (at(0, '%!PS') || (b[0] === 0xc5 && b[1] === 0xd0 && b[2] === 0xd3 && b[3] === 0xc6)) return 'eps';
    if (at(0, '8BPS')) return 'psd';
    if ((at(0, 'II') && b[2] === 42 && b[3] === 0) || (at(0, 'MM') && b[2] === 0 && b[3] === 42)) return 'tiff';
    if (at(4, 'ftyp')) { const brand = String.fromCharCode(b[8], b[9], b[10], b[11]); return /^avi[fs]/.test(brand) ? 'avif' : 'heic'; }
    if (at(0, 'PK')) return 'zip';
    if (b[0] === 0x1f && b[1] === 0x8b) return 'gzip';
    if (at(0, 'BM') && b.length > 26 && b[6] === 0 && b[7] === 0 && b[8] === 0 && b[9] === 0) return 'bmp';
    let i = 0, wide = 0;
    if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) i = 3; else if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) { i = 2; wide = 1; }
    while (i < b.length && (b[i] === 0 && wide || b[i] === 32 || b[i] === 9 || b[i] === 10 || b[i] === 13)) i++;
    return b[i] === 0x3c ? 'xml' : 'other';
  }
  /* 點陣圖的像素尺寸與色彩模式，直接讀檔頭（解碼前就能擋掉過大的圖，也能認出 CMYK 的 JPG）。讀不到回傳 null */
  function imageInfo(b, kind) {
    const u16 = i => b[i] << 8 | b[i + 1], u32 = i => (b[i] * 16777216) + (b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]);
    if (kind === 'png' && b.length > 26) return { w: u32(16), h: u32(20), cmyk: false, gray: b[25] === 0 || b[25] === 4, palette: b[25] === 3, alpha: b[25] === 4 || b[25] === 6 };
    if (kind === 'gif' && b.length > 10) return { w: b[6] | b[7] << 8, h: b[8] | b[9] << 8, cmyk: false };
    if (kind === 'jpg') {
      for (let i = 2; i + 9 < b.length;) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1];
        if (m === 0xff) { i++; continue; }
        if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: u16(i + 7), h: u16(i + 5), cmyk: b[i + 9] === 4, gray: b[i + 9] === 1 };
        if (m === 0xda || m === 0xd9) break;
        i += 2 + u16(i + 2);
      }
    }
    return null;
  }

  /* 檔案有沒有收尾。下載或傳輸中斷的圖，瀏覽器會把讀得到的上半張照樣顯示出來，拿去判讀只會得到錯的結果，所以先擋掉 */
  function complete(b, kind) {
    const n = b.length, has = (s, from) => { for (let i = Math.max(0, from); i + s.length <= n; i++) { let k = 0; while (k < s.length && b[i + k] === s[k]) k++; if (k === s.length) return true; } return false; };
    const le32 = i => b[i] + b[i + 1] * 256 + b[i + 2] * 65536 + b[i + 3] * 16777216;
    if (kind === 'png') return has([0x49, 0x45, 0x4e, 0x44], n - 64);
    if (kind === 'jpg') return has([0xff, 0xd9], n - 4096);
    if (kind === 'gif') return has([0x3b], n - 16);
    if (kind === 'webp') return n >= 12 && le32(4) + 8 <= n + 1;
    if (kind === 'bmp') return n >= 6 && le32(2) <= n;
    return true;
  }

  /* SVG 的長度換成 px（CSS 參考像素，96 dpi）。回傳 { px } 或 { pct }；讀不懂、0 或負數回傳 null */
  const UNIT = { '': 1, px: 1, pt: 96 / 72, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, q: 96 / 101.6, em: 16, rem: 16, ex: 8 };
  function svgLen(v) {
    const m = String(v == null ? '' : v).trim().match(/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)$/i);
    if (!m) return null;
    const n = parseFloat(m[1]), u = m[2].toLowerCase();
    if (!isFinite(n) || n <= 0) return null;
    if (u === '%') return { pct: n };
    return u in UNIT ? { px: n * UNIT[u] } : null;
  }
  /* 找出 SVG 的根標籤（跳過 XML 宣告、註解、DOCTYPE）。回傳 { at, len, name, attrs, raw } 或 null */
  function svgRoot(text) {
    const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE(?:[^\[>]|\[[\s\S]*?\])*>|<((?:[A-Za-z_][\w.-]*:)?svg)(?=[\s>\/])((?:[^>"']|"[^"]*"|'[^']*')*)>|<[A-Za-z_!]/gi;
    const t = String(text == null ? '' : text); let m;
    while ((m = re.exec(t))) {
      if (m[1]) {
        const attrs = {}, ar = /([^\s=\/"']+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g; let q;
        while ((q = ar.exec(m[2]))) attrs[q[1]] = q[2] != null ? q[2] : q[3];
        return { at: m.index, len: m[0].length, name: m[1], attrs, raw: m[2], selfClose: /\/\s*$/.test(m[2]) };
      }
      if (/^<[A-Za-z_!]$/.test(m[0])) return null;
    }
    return null;
  }
  /* SVG 的實際尺寸。規則和瀏覽器一致，只差「沒寫的就從 viewBox 補」：
     width／height 是絕對長度就照用（單位換成 px，只給一邊時另一邊照 viewBox 的比例）；沒寫、寫百分比或讀不懂，就用 viewBox 的寬高。
     沒有 viewBox 又缺寬或高：瀏覽器只會給 300×150 的預設框，量出來一定錯，所以回報 nosize，不猜。
     回傳 { ok, w, h, vb, from, text, raster, external } 或 { ok: false, why: 'notsvg' | 'nosize' } */
  function svgSize(text) {
    const r = svgRoot(text); if (!r) return { ok: false, why: 'notsvg' };
    const A = r.attrs, css = {}; String(A.style || '').split(';').forEach(d => { const k = d.indexOf(':'); if (k > 0) css[d.slice(0, k).trim().toLowerCase()] = d.slice(k + 1).trim(); });
    const W = svgLen(css.width != null ? css.width : A.width), H = svgLen(css.height != null ? css.height : A.height);
    const v = String(A.viewBox || '').trim().split(/[\s,]+/).map(Number), vb = v.length === 4 && v.every(isFinite) && v[2] > 0 && v[3] > 0 ? v : null;
    // viewBox 的寬或高是 0 或負數：照規格這張圖不會畫出任何東西，不拿寬高硬畫
    if (v.length === 4 && v.every(isFinite) && !vb) return { ok: false, why: 'nosize' };
    let w = W && W.px, h = H && H.px, from = 'size';
    if (w && h) from = 'size';
    else if (vb) { if (w) { h = w * vb[3] / vb[2]; from = 'width'; } else if (h) { w = h * vb[2] / vb[3]; from = 'height'; } else { w = vb[2]; h = vb[3]; from = 'viewBox'; } }
    else return { ok: false, why: 'nosize' };
    if (!(w > 0 && h > 0 && isFinite(w) && isFinite(h))) return { ok: false, why: 'nosize' };
    const body = String(text).replace(/<!--[\s\S]*?-->/g, ''), imgs = body.match(/<(?:[\w.-]+:)?image\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi) || [];
    const external = imgs.some(t => { const m = t.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i), u = m ? (m[1] != null ? m[1] : m[2]).trim() : ''; return !!u && !/^data:/i.test(u); });
    return { ok: true, w, h, vb, from, stretch: /^\s*none\b/.test(A.preserveAspectRatio || ''), text: /<(?:[\w.-]+:)?text[\s>]/i.test(body), raster: imgs.length > 0, external };
  }
  /* 把 SVG 改成尺寸明確的版本再交給瀏覽器畫：
     原本的根標籤補上明確的 width／height（px），外面再包一層 <svg>，用外層的 viewBox 取景（box：[x, y, w, h]，單位是原圖的 px）並指定輸出像素 outW × outH。
     這樣不管原檔有沒有寬高、用什麼單位、preserveAspectRatio 是什麼，畫出來的範圍和比例都一樣。s 是 svgSize 的結果 */
  function svgFrame(text, s, box, outW, outH) {
    const t = String(text), r = svgRoot(t); if (!r || !s || !s.ok) return null;
    const f = n => String(+(+n).toFixed(4));
    let raw = r.raw.replace(/\/\s*$/, '').replace(/(^|\s)(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*')/gi, '$1')
      .replace(/(\sstyle\s*=\s*)(?:"([^"]*)"|'([^']*)')/i, (m, a, d1, d2) => a + '"' + String(d1 != null ? d1 : d2).split(';').filter(d => !/^\s*(?:min-|max-)?(?:width|height)\s*:/i.test(d)).join(';').replace(/"/g, "'") + '"');
    raw += ` width="${f(s.w)}" height="${f(s.h)}"`;
    if (!s.vb) raw = raw.replace(/(^|\s)viewBox\s*=\s*(?:"[^"]*"|'[^']*')/i, '$1') + ` viewBox="0 0 ${f(s.w)} ${f(s.h)}"`;
    if (!/(^|\s)x\s*=/.test(raw)) raw += ' x="0"'; else raw = raw.replace(/(^|\s)x\s*=\s*(?:"[^"]*"|'[^']*')/, '$1x="0"');
    if (!/(^|\s)y\s*=/.test(raw)) raw += ' y="0"'; else raw = raw.replace(/(^|\s)y\s*=\s*(?:"[^"]*"|'[^']*')/, '$1y="0"');
    const b = box || [0, 0, s.w, s.h], xl = /xlink:/.test(t) && !/xmlns:xlink\s*=/.test(t) ? ' xmlns:xlink="http://www.w3.org/1999/xlink"' : '';
    const open = `<svg xmlns="http://www.w3.org/2000/svg"${xl} width="${Math.round(outW)}" height="${Math.round(outH)}" viewBox="${b.map(f).join(' ')}" preserveAspectRatio="none">`;
    const inner = `<${r.name}${raw.replace(/\s+$/, '')}${r.selfClose ? '/' : ''}>`, rest = t.slice(r.at + r.len);
    const head = t.slice(0, r.at).replace(/<\?xml[\s\S]*?\?>/i, '');
    if (r.selfClose) return head + open + inner + '</svg>' + rest;
    const close = rest.toLowerCase().lastIndexOf('</' + r.name.toLowerCase());
    if (close < 0) return null;
    const end = rest.indexOf('>', close); if (end < 0) return null;
    return head + open + inner + rest.slice(0, end + 1) + '</svg>' + rest.slice(end + 1);
  }
  /* 分析用的畫布尺寸：寬不超過 maxW，總像素不超過 maxPx，也不把小圖放大（放大只會多出不存在的過渡色） */
  function fitSize(sw, sh, maxW, maxPx) {
    const k = Math.min(1, maxW / sw, Math.sqrt(maxPx / (sw * sh)));
    return [Math.max(1, Math.round(sw * k)), Math.max(1, Math.round(sh * k))];
  }
  /* 件數欄位：回傳 { n, ok }。n 是計算用的件數（1 到 100 萬的整數），ok 表示欄位原本的內容就是這個數 */
  function qtyOf(raw) {
    const s = String(raw == null ? '' : raw).replace(/[,，\s]/g, ''), v = s === '' ? NaN : Number(s), n = Math.min(1e6, Math.max(1, Math.floor(isFinite(v) ? v : 1)));
    return { n, ok: isFinite(v) && v === n };
  }
  /* 最細筆畫的寫法，上方數字和「送印前要處理」共用同一個來源。lt：量到的是量測下限，實際更細 */
  function thinText(mm, lt) {
    // 0.45 到 0.5 之間四捨五入會變成 0.5，看起來像沒有低於門檻，所以這一段多寫一位
    const m = Math.max(0.1, mm), v = m < 0.5 && m >= 0.45 ? (Math.floor(m * 100) / 100).toFixed(2) : m.toFixed(1);
    return { kpi: (lt ? '< ' : '') + v + ' mm', zh: (lt ? '不到 ' : '約 ') + v + ' 公釐', en: (lt ? 'under ' : 'about ') + v + ' mm' };
  }

  const api = { lum, judgePrint, plateList, isWhiteInk, validateEnquiry, NAME, ITEMS, METHODS, sniff, imageInfo, complete, svgLen, svgRoot, svgSize, svgFrame, fitSize, qtyOf, thinText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YP = api;
})(this);
