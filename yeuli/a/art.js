/* 打版場景：紙樣 → 裁片 → 印花 → 車縫 → 成品正反面。全部是手繪 SVG，沒有外部圖檔。
   座標以「成衣座標」為準：原點在領口最高點的中心，1 cm = 5.2 單位。
   示意尺寸：胸寬 54、衣長 72、肩寬 46、袖長 22（cm）。 */
(function () {
  const INK = '#0e1a3d', PAPER = '#f6f2e8', RED = '#e4572e', NAVY = '#16265a', W = '#fff';
  const F = 'M-49 0C-44 30-24 47 0 47 24 47 44 30 49 0L120 23C106 60 110 108 140 120V374H-140V120C-110 108-106 60-120 23Z';
  const B = 'M-49 0C-34 10-16 11 0 11 16 11 34 10 49 0L120 23C112 60 116 106 140 120V374H-140V120C-116 106-112 60-120 23Z';
  const S = 'M-99 52C-72 50-54 30-36 13-22 2-10 0 0 0 10 0 22 2 36 13 54 30 72 50 99 52L88 114H-88Z';
  const R = 'M-120-8H120V8H-120Z';
  // 紙樣用的外框：前片袖襱挖得深、後片袖襱較平（成衣圖沿用上面的 F、B）
  const AF = [[120, 23], [98, 58], [106, 110], [140, 120]], AB = [[120, 23], [117, 56], [126, 98], [140, 120]];
  const arm = (a, m) => `C${m * a[1][0]} ${a[1][1]} ${m * a[2][0]} ${a[2][1]} ${m * a[3][0]} ${a[3][1]}`, armR = (a, m) => `C${m * a[2][0]} ${a[2][1]} ${m * a[1][0]} ${a[1][1]} ${m * a[0][0]} ${a[0][1]}`;
  const PF = `M-49 0C-44 30-24 47 0 47 24 47 44 30 49 0L120 23${arm(AF, 1)}V374H-140V120${armR(AF, -1)}Z`;
  const PB = `M-49 0C-34 10-16 11 0 11 16 11 34 10 49 0L120 23${arm(AB, 1)}V374H-140V120${armR(AB, -1)}Z`;
  const bz = (a, t) => [0, 1].map(i => (1 - t) ** 3 * a[0][i] + 3 * (1 - t) ** 2 * t * a[1][i] + 3 * (1 - t) * t * t * a[2][i] + t ** 3 * a[3][i]);
  const nt = (a, ts) => ts.map(t => { const [x, y] = bz(a, t); return `M${x.toFixed(1)} ${y.toFixed(1)}h7M${(-x).toFixed(1)} ${y.toFixed(1)}h-7`; }).join('');
  const mir = s => s + `<g transform="scale(-1 1)">${s}</g>`;
  const num = (x, y, s) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${s}" class="num" fill="${NAVY}">96</text>`;
  const stripes = mir(`<path d="M140 120V374H106C108 290 120 190 140 120Z" fill="${NAVY}"/><path d="M100 374C102 290 115 188 137 124" fill="none" stroke="${RED}" stroke-width="2.6"/>`);
  const prF = stripes + num(0, 214, 92) + `<g fill="none" stroke="${NAVY}"><rect x="58" y="86" width="46" height="26" stroke-width="1.4" stroke-dasharray="4 3"/><path d="M81 93V105M75 99H87" stroke-width="1"/></g>`;
  const prB = stripes + num(0, 302, 170) + `<g fill="none" stroke="${NAVY}"><rect x="-62" y="100" width="124" height="30" stroke-width="1.4" stroke-dasharray="4 3"/><path d="M-48 115H48" stroke-width=".8"/></g>`;
  const prS = `<path d="M-92.6 88H92.6L91 97H-91Z" fill="${NAVY}"/><path d="M-90.5 100.5H90.5L90 103.5H-90Z" fill="${RED}"/>`;
  const TS = `fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="3.2 2.6" opacity=".75"`;
  const WR = `fill="none" stroke="#aab2c6" stroke-width="1.3" stroke-linecap="round"`;
  const ST = `fill="none" stroke="${RED}" stroke-width="2.8" stroke-dasharray="8 5" stroke-linecap="round"`;
  let uid = 0;

  function scene(svg, compact) {
    const u = 'ya' + (uid++), fs = compact ? 27 : 21;
    const L = compact
      ? { vb: [0, 0, 720, 660], f: [200, 62], b: [524, 62], sa: [156, 520], sb: [376, 520], r: [586, 535], sew: [360, 124, 1.1], ff: [184, 176, .8], fb: [540, 176, .8] }
      : { vb: [0, 0, 1000, 700], f: [262, 70], b: [590, 70], sa: [215, 548], sb: [445, 548], r: [760, 604], sew: [500, 112, 1.28], ff: [262, 132, 1], fb: [738, 132, 1] };
    svg.setAttribute('viewBox', L.vb.join(' '));

    /* 成衣平面圖（正面 f／背面 b） */
    const gar = v => {
      const body = v === 'f' ? F : B;
      const sleeve = `<path d="M112 20Q168 46 213 88L161 163 140 120 120 70Z" fill="${W}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
<path d="M112 20Q168 46 213 88L161 163 140 120 120 70Z" fill="url(#${u}m)"/>
<path d="M199.1 78.2L152.5 145.6 148 136.3 191.7 73.1Z" fill="${NAVY}"/><path d="M203.2 81.1L155 150.7 153.7 148.1 201.1 79.7Z" fill="${RED}"/>
<path d="M208.1 84.6L158 156.8" ${TS}/><path d="M152 66C161 86 159 106 150 122" ${WR}/><path d="M172 72C178 88 176 100 170 112" ${WR}/>
<path class="st" d="M210 86L159.5 160" ${ST}/>`;
      const seamR = v === 'f' ? 'M120 23C106 60 110 108 140 120' : 'M120 23C112 60 116 106 140 120';
      const neck = v === 'f'
        ? `<path d="M-49 0C-47-5-44-8-40-8-20-3 20-3 40-8 44-8 47-5 49 0 44 30 24 47 0 47-24 47-44 30-49 0Z" fill="#dfe3ec" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
<path d="M-49 0C-47-5-44-8-40-8-20-3 20-3 40-8 44-8 47-5 49 0L41 3C25 10-25 10-41 3Z" fill="${NAVY}"/>
<path d="M-44-3C-22 3 22 3 44-3" fill="none" stroke="#fff" stroke-width="8" stroke-dasharray="1 2.6" opacity=".3"/>
<rect x="-9" y="13" width="18" height="11" fill="#fff" stroke="${INK}" stroke-width="1"/>
<path d="M-49 0C-44 30-24 47 0 47 24 47 44 30 49 0L40-5C36 20 20 36 0 36-20 36-36 20-40-5Z" fill="${NAVY}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
<path d="M-44.5-2C-40 25-22 41.5 0 41.5 22 41.5 40 25 44.5-2" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="1 2.6" opacity=".3"/>
<path d="M-54 3C-48 35-27 52 0 52 27 52 48 35 54 3" ${TS}/>
<path class="st" d="M-53 2C-47 34-26 51 0 51 26 51 47 34 53 2" ${ST}/>`
        : `<path d="M-49 0C-47-5-44-8-40-8-20-3 20-3 40-8 44-8 47-5 49 0 34 10 16 11 0 11-16 11-34 10-49 0Z" fill="${NAVY}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
<path d="M-45-3C-22 4 22 4 45-3" fill="none" stroke="#fff" stroke-width="9" stroke-dasharray="1 2.6" opacity=".3"/>
<path d="M-52 4C-34 15-16 16 0 16 16 16 34 15 52 4" ${TS}/>
<path d="M-114 58Q0 72 114 58" fill="none" stroke="${INK}" stroke-width="1.6"/><path d="M-113 63Q0 77 113 63" ${TS}/>
<path class="st" d="M-52 3C-34 14-16 15 0 15 16 15 34 14 52 3" ${ST}/>`;
      return `${mir(sleeve)}
<path d="${body}" fill="${W}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="${body}" fill="url(#${u}m)"/>
${v === 'f' ? prF : prB}
<path d="${body}" fill="url(#${u}s)"/>
<path d="M128 134C120 152 116 174 118 198M118 140C113 154 111 166 112 178M-128 134C-120 152-116 174-118 198M-118 140C-113 154-111 166-112 178M-92 318C-56 330-18 332 34 322M-70 336C-44 343-14 344 14 340" ${WR}/>
<path d="${body}" fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
${mir(`<path d="${seamR.replace(/(-?\d+) (-?\d+)/g, (m, x, y) => (x - 5) + ' ' + (+y + 2))}" ${TS}/><path d="M52 6L115 27" ${TS}/>`)}
<path d="M-104 362H104M-104 366.5H104" ${TS}/><path d="M-138 362H-106M106 362H138M-138 366.5H-106M106 366.5H138" fill="none" stroke="#fff" stroke-width="1" stroke-dasharray="3.2 2.6" opacity=".7"/>
${neck}
${mir(`<path class="st" d="${seamR}" ${ST}/><path class="st" d="M49 0L120 23" ${ST}/><path class="st" d="M140 124V370" ${ST}/>`)}<path class="st" d="M-136 364H136" ${ST}/>`;
    };

    /* 紙樣裁片：外框實線是裁切線（含縫份），內側虛線是車縫線 */
    const sew = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-dasharray="7 4"/>`;
    const notch = d => `<path d="${d}" stroke="${RED}" stroke-width="3" fill="none"/>`;
    const grain = (x, a, b) => `<path d="M${x} ${a}V${b}M${x - 6} ${a + 11}L${x} ${a} ${x + 6} ${a + 11}M${x - 6} ${b - 11}L${x} ${b} ${x + 6} ${b - 11}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
    const lab = (x, y, zh, en, more = '') => `<text x="${x}" y="${y}" text-anchor="middle" class="lb" fill="${INK}" data-zh="${zh}" data-en="${en}" ${more}></text>`;
    const cl = d => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1" stroke-dasharray="16 4 2 4"/>`;
    const J = 'stroke-linejoin="miter" stroke-miterlimit="3"';
    const pc = (k, d, marks, pr, col = W, edge = '#8f9ab5') => `<g class="pc" data-k="${k}"><g class="pp"><path d="${d}" fill="none" stroke="${INK}" stroke-width="15" ${J}/><path d="${d}" fill="${PAPER}" stroke="${PAPER}" stroke-width="12" ${J}/></g>
<g class="fb" opacity="0"><path d="${d}" fill="none" stroke="${edge}" stroke-width="14" ${J}/><path d="${d}" fill="${col}" stroke="${col}" stroke-width="12" ${J}/><path d="${d}" fill="url(#${u}m)"/><g clip-path="url(#${u}c)">${pr || ''}</g></g>
<g class="mk">${marks}</g></g>`;
    const lx = compact ? 62 : 66;
    const pieces =
      pc('b', PB, sew(PB) + cl('M0 11V374') + grain(-72, 150, 320) + notch('M0 11V4M0 374v7' + nt(AB, [.46, .58])) + lab(lx, 205, '後片 ×1', 'BACK ×1'), prB) +
      pc('sa', S, sew(S) + grain(-60, 50, 104) + notch('M0 0v-7M64 38l4.1-5.7M-64 38l-4.1-5.7M-74.5 44.5l-3.2-6.2') + lab(compact ? 24 : 16, compact ? 88 : 84, '袖片 ×2', compact ? 'SLEEVE' : 'SLEEVE ×2'), prS) +
      pc('sb', S, sew(S) + grain(-60, 50, 104) + notch('M0 0v-7M64 38l4.1-5.7M74.5 44.5l3.2-6.2M-64 38l-4.1-5.7'), prS) +
      pc('f', PF, sew(PF) + cl('M0 47V374') + grain(-72, 150, 320) + notch('M0 47V40M0 374v7' + nt(AF, [.52])) + `<g class="cw"><path d="M-134 134H134M-134 127v14M134 127v14" fill="none" stroke="${INK}" stroke-width="1.4"/>${lab(compact ? -64 : -70, 126, '胸寬 54', 'Chest 54', compact ? 'font-size="24.5"' : '')}</g>` + lab(lx, 205, '前片 ×1', 'FRONT ×1'), prF) +
      pc('r', R, sew(R) + cl('M-120 0H120') + notch('M0-8v-7M0 8v7'), '', NAVY, '#fff');

    /* 尺寸標註與規格表（只在紙樣階段出現） */
    const DL = 'fill="none" stroke="#fff" stroke-width="1.4"';
    const wt = (x, y, zh, en, more = '') => `<text x="${x}" y="${y}" fill="#fff" data-zh="${zh}" data-en="${en}" ${more}></text>`;
    const [fx, fy] = L.f, [bx, by] = L.b, [ax, ay] = L.sa, [rx, ry] = L.r;
    const dimV = (x, a, b, zh, en) => `<path d="M${x} ${a}V${b}M${x - 7} ${a}h14M${x - 7} ${b}h14" ${DL}/><path d="M${x + 7} ${a}h14M${x + 7} ${b}h14" ${DL} stroke-dasharray="2 3" opacity=".7"/>` + wt(0, 0, zh, en, `text-anchor="middle" transform="translate(${x - 12} ${(a + b) / 2}) rotate(-90)"`);
    let lay = dimV(fx - 170, fy, fy + 374, '衣長 72', 'Length 72') +
      `<path d="M${bx - 120} ${by - 26}H${bx + 120}M${bx - 120} ${by - 33}v14M${bx + 120} ${by - 33}v14" ${DL}/><path d="M${bx - 120} ${by - 15}V${by + 14}M${bx + 120} ${by - 15}V${by + 14}" ${DL} stroke-dasharray="2 3" opacity=".7"/>` + wt(bx, by - 36, '肩寬 46', 'Shoulder 46', 'text-anchor="middle"') +
      dimV(ax - 122, ay, ay + 114, '袖長 22', 'Sleeve 22') +
      wt(rx, ry + (compact ? 41 : 38), '領口羅紋 ×1', 'NECK RIB ×1', 'text-anchor="middle"');
    if (compact) lay += wt(L.vb[2] - 10, ry + 92, '示意尺寸（cm）', 'Illustrative · cm', 'text-anchor="end" opacity=".85"');
    else {
      const tx = 780, tw = 214, rows = [['裁片', 'Panels', '5'], ['胸寬', 'Chest', '54'], ['衣長', 'Length', '72'], ['肩寬', 'Shoulder', '46'], ['袖長', 'Sleeve', '22']];
      lay += `<g><rect x="${tx}" y="46" width="${tw}" height="216" ${DL}/><path d="M${tx} 82H${tx + tw}" ${DL}/>` + wt(tx + 12, 71, '短袖圓領運動上衣', 'S/S training tee', 'font-weight="700"') +
        rows.map((r, i) => `${i ? `<path d="M${tx} ${82 + i * 30}H${tx + tw}" ${DL} opacity=".45"/>` : ''}` + wt(tx + 12, 103 + i * 30, r[0], r[1]) + `<text x="${tx + tw - 12}" y="${103 + i * 30}" text-anchor="end" fill="#fff" font-weight="700">${r[2]}</text>`).join('') +
        `<path d="M${tx} 232H${tx + tw}" ${DL}/>` + wt(tx + 12, 253, '示意尺寸・單位 cm', 'Illustrative · cm', 'opacity=".85"') + '</g>' +
        `<g transform="translate(${tx + tw / 2} 300) scale(.44)">${gar('f')}</g>` + wt(tx + tw / 2, 494, '成品正面', 'Finished front', 'text-anchor="middle"');
    }

    /* 成品階段的說明線 */
    const co = (x, y, tx, ty, zh, en) => `<path d="M${x} ${y}L${tx} ${ty + (ty < y ? 8 : -fs)}" fill="none" stroke="#fff" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="3.4" fill="#fff"/>` + wt(tx, ty, zh, en, 'text-anchor="middle"');
    const [Fx, Fy, Fs] = L.ff, [Bx, By] = L.fb, capY = Fy + 374 * Fs + (compact ? 58 : 142);
    let fin = wt(Fx, capY, '正面', 'FRONT', `text-anchor="middle" font-weight="700" font-size="${fs + 3}"`) + wt(Bx, capY, '背面', 'BACK', `text-anchor="middle" font-weight="700" font-size="${fs + 3}"`);
    if (!compact) fin += co(Fx - 26, Fy + 30, Fx - 118, 92, '羅紋領口', 'Rib collar') + co(Fx + 81, Fy + 99, Fx + 132, 92, '標誌位置', 'Logo position') +
      co(Fx - 96, Fy + 364, Fx - 118, 578, '下擺雙針車線', 'Twin-needle hem') + co(Fx + 126, Fy + 318, Fx + 132, 578, '側邊印花條紋', 'Printed side stripe') +
      co(Bx - 70, By + 66, Bx - 118, 92, '後過肩拼接線', 'Back yoke seam') + co(Bx + 44, By + 115, Bx + 132, 92, '姓名位置', 'Name position') + co(Bx + 34, By + 262, Bx + 132, 578, '背號印花', 'Printed number');

    svg.innerHTML = `<defs><pattern id="${u}m" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r=".75" fill="${NAVY}" opacity=".13"/></pattern>
<linearGradient id="${u}s"><stop offset="0" stop-color="${NAVY}" stop-opacity=".16"/><stop offset=".2" stop-color="${NAVY}" stop-opacity="0"/><stop offset=".8" stop-color="${NAVY}" stop-opacity="0"/><stop offset="1" stop-color="${NAVY}" stop-opacity=".16"/></linearGradient>
<clipPath id="${u}c"><rect x="-260" y="-60" width="520" height="0"/></clipPath></defs>
<g font-size="${fs}"><g class="lay">${lay}</g><g class="pcs">${pieces}</g><path class="kn" d="M0 ${L.vb[1] + 8}V${L.vb[3] - 8}" stroke="#fff" stroke-width="2.5" opacity="0"/>
<g class="gb" opacity="0">${gar('b')}</g><g class="gf" opacity="0">${gar('f')}</g><g class="fin" opacity="0">${fin}</g></g>`;

    const $ = s => svg.querySelector(s), $$ = s => [...svg.querySelectorAll(s)];
    const P = {}; $$('.pc').forEach(e => P[e.dataset.k] = { g: e, fb: e.querySelector('.fb'), pp: e.querySelector('.pp'), mk: e.querySelector('.mk'), lb: [...e.querySelectorAll('.lb,.cw path')] });
    const [sx, sy, ss] = L.sew;
    // [起點 x, y] → [終點 x, y, 旋轉, 橫向縮放]
    const T = { f: [L.f, [sx, sy, 0, 1]], b: [L.b, [sx, sy, 0, 1]], sa: [L.sa, [sx - 106 * ss, sy + 43 * ss, 55, .5]], sb: [L.sb, [sx + 106 * ss, sy + 43 * ss, -55, .5]], r: [L.r, [sx, sy + 22 * ss, 0, .38]] };
    const half = { f: 146, b: 146, sa: 105, sb: 105, r: 126 };
    const seg = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a))), ez = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, mix = (a, b, t) => a + (b - a) * t;
    const kn = $('.kn'), clip = $(`#${u}c rect`), layG = $('.lay'), gf = $('.gf'), gb = $('.gb'), finG = $('.fin'), pcs = $('.pcs'), sts = $$('.gf .st');
    const x0 = L.vb[0], x1 = L.vb[2];

    const TR = [[.06, .16], [.335, .43], [.57, .66], [.86, .95]];
    function set(p) {
      const cRaw = seg(p, ...TR[0]), pr = ez(seg(p, ...TR[1])), jr = seg(p, ...TR[2]), j = ez(seg(jr, 0, .76)), st = seg(p, .64, .69), fi = ez(seg(p, ...TR[3]));
      layG.style.opacity = 1 - seg(cRaw, 0, .4);
      const kx = mix(x0 - 10, x1 + 10, cRaw);
      kn.setAttribute('transform', `translate(${kx} 0)`); kn.style.opacity = cRaw > 0 && cRaw < 1 ? .9 : 0;
      for (const k in T) {
        const [a, b] = T[k], o = P[k], cut = cRaw >= 1 ? 1 : seg(kx, a[0] - half[k], a[0] + half[k]);
        o.fb.style.opacity = cut; o.lb.forEach(e => e.style.opacity = 1 - seg(pr, 0, .5));
        o.mk.style.opacity = 1 - seg(j, 0, .35);
        const s = mix(1, ss, j);
        o.g.setAttribute('transform', `translate(${mix(a[0], b[0], j)} ${mix(a[1], b[1], j)}) rotate(${b[2] * j}) scale(${mix(1, b[3], j) * s} ${s})`);
      }
      clip.setAttribute('height', 460 * pr);
      // 車縫：裁片先收攏到位，成衣圖再蓋上來；裁片等成衣圖幾乎不透明才淡出，中間不會有兩張圖疊影
      pcs.style.opacity = 1 - seg(jr, .93, 1); pcs.style.visibility = jr >= 1 ? 'hidden' : 'visible';
      gf.style.opacity = seg(jr, .76, .95);
      gf.setAttribute('transform', `translate(${mix(sx, L.ff[0], fi)} ${mix(sy, L.ff[1], fi)}) scale(${mix(ss, L.ff[2], fi)})`);
      gb.style.opacity = seg(fi, .25, .9);
      gb.setAttribute('transform', `translate(${L.fb[0] + (1 - fi) * 50} ${L.fb[1]}) scale(${L.fb[2]})`);
      sts.forEach(e => { e.style.opacity = st * (1 - fi); e.style.strokeDashoffset = -26 * st; });
      finG.style.opacity = seg(fi, .55, 1);
      // 文字：任何捲動位置都有一步的文字。轉場走到一半（圖已經變成下一步的樣子）就換成下一步，前後兩段文字用淡入淡出交疊
      let k = 0;
      TR.forEach(([a, b], i) => { if ((p - a) / (b - a) >= .5) k = i + 1; });
      return k;
    }
    const lang = en => $$('[data-zh]').forEach(e => e.textContent = e.dataset[en ? 'en' : 'zh']);
    $$('.gb .st').forEach(e => e.remove());
    return { set, lang };
  }
  window.YScene = scene;
})();
