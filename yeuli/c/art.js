/* 原創印花示範圖。全部用線段組成的運動塊體字與幾何圖形，沒有外部字型，所以可以直接當成圖檔送進分析。
   window.YART：印花檢查的示範圖（600×600）。window.YHERO：第一屏網版台的圖（800×520，三個色版）。 */
{
// 4×6 格的塊體字。每個字是一到兩條折線，用粗線加斜切轉角畫出球衣號碼的樣子
const GL = {
  0: ['0,0 4,0 4,6 0,6 z'], 1: ['0.5,1.4 2,0 2,6'], 2: ['0,0 4,0 4,3 0,3 0,6 4,6'], 3: ['0,0 4,0 4,6 0,6', '1.2,3 4,3'], 4: ['0,0 0,3.5 4,3.5', '4,0 4,6'],
  5: ['4,0 0,0 0,3 4,3 4,6 0,6'], 6: ['4,0 0,0 0,6 4,6 4,3 0,3'], 7: ['0,0 4,0 1.4,6'], 8: ['0,0 4,0 4,6 0,6 z', '0,3 4,3'], 9: ['0,6 4,6 4,0 0,0 0,3 4,3'],
  A: ['0,6 0,1.7 2,0 4,1.7 4,6', '0,3.8 4,3.8'], E: ['4,0 0,0 0,6 4,6', '0,3 3,3'], I: ['0,0 0,6'], L: ['0,0 0,6 4,6'], N: ['0,6 0,0 4,6 4,0'], P: ['0,6 0,0 4,0 4,3 0,3'],
  S: ['4,0 0,0 0,3 4,3 4,6 0,6'], T: ['0,0 4,0', '2,0 2,6'], U: ['0,0 0,6 4,6 4,0'], W: ['0,0 0,6 2,3 4,6 4,0'], Y: ['0,0 2,3 4,0', '2,3 2,6'], '-': ['0.6,3 3.4,3'], ' ': []
};
const ADV = { I: 0, 1: 2, ' ': 1.6 };
// 回傳 { d, w }：從 (x, y) 開始、字高 h 的路徑
function word(s, x, y, h, gap = 1.5) {
  const u = h / 6; let d = '', cx = x;
  for (const c of String(s)) {
    for (const pl of GL[c] || []) { const z = / z$/.test(pl); d += pl.replace(' z', '').split(' ').map((p, i) => { const [a, b] = p.split(','); return (i ? 'L' : 'M') + (cx + a * u).toFixed(1) + ' ' + (y + b * u).toFixed(1); }).join('') + (z ? 'Z' : ''); }
    cx += ((c in ADV ? ADV[c] : 4) + gap) * u;
  }
  return { d, w: cx - gap * u - x };
}
const centred = (s, cx, y, h, gap) => word(s, cx - word(s, 0, 0, h, gap).w / 2, y, h, gap);
const stroke = (d, w, extra = '') => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linejoin="bevel" ${extra}/>`;
const skew = (cx, cy, deg, inner) => `<g transform="translate(${cx} ${cy}) skewX(${deg}) translate(${-cx} ${-cy})">${inner}</g>`;
const INK = { white: '#f6f6f2', teal: '#10a694', lime: '#d9f93b', red: '#f0452a', yellow: '#f5c400', navy: '#1b2a4a', grey: '#8d949a' };

/* ---------- 印花檢查的示範圖 ---------- */
const n23 = centred('23', 300, 96, 330, 1.5).d, tpe = centred('TAIPEI', 300, 498, 40, 1.9).d;
const yl = centred('YEULI', 300, 190, 150, 1.25), sub1 = centred('TAIPEI - TAIWAN', 300, 408, 34, 1.9).d, sub2 = centred('1996', 300, 96, 44, 2.2).d;
const chev = (x, t) => `<path d="M${x} 110h${t}l170 190-170 190h${-t}l170-190z"/>`;
const band = (i, c) => `<path fill="${c}" d="M${-95 + i * 70} 620L${205 + i * 70} -20h${i === 6 ? 400 : 70}L${(i === 6 ? 305 : -25) + i * 70} 620z"/>`;
const shield = '<clipPath id="sh"><path d="M70 60H530V330C530 450 420 520 300 560 180 520 70 450 70 330Z"/></clipPath>';
window.YART = [
  { id: 'number', name: { zh: '胸號', en: 'Number' }, layers: [[INK.white, skew(300, 260, -8, stroke(n23, 92)) + stroke(tpe, 9)], [INK.red, skew(300, 260, -8, stroke(n23, 62))]] },
  { id: 'wordmark', name: { zh: '字標細線', en: 'Wordmark' }, layers: [[INK.teal, stroke(yl.d, 40) + stroke(sub1, 6.5) + stroke(sub2, 8) + `<path d="M60 118H196M404 118H540M60 372H540M60 464H540" fill="none" stroke="currentColor" stroke-width="0.9"/>`]] },
  { id: 'chevron', name: { zh: '三色斜紋', en: 'Chevrons' }, layers: [[INK.red, `<g fill="currentColor">${chev(40, 92)}</g>`], [INK.yellow, `<g fill="currentColor">${chev(182, 92)}</g>`], [INK.white, `<g fill="currentColor">${chev(324, 92)}</g>`]] },
  { id: 'block', name: { zh: '七色拼接', en: '7-colour block' }, flat: `<defs>${shield}</defs><g clip-path="url(#sh)"><rect width="600" height="600" fill="${INK.navy}"/>${[INK.navy, INK.teal, INK.lime, INK.white, INK.yellow, INK.red, INK.grey].map((c, i) => band(i, c)).join('')}</g>` },
  { id: 'gradient', name: { zh: '漸層', en: 'Gradient' }, gradient: true, flat: `<defs>${shield}<linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b3f6b"/><stop offset=".45" stop-color="#10a694"/><stop offset="1" stop-color="#d9f93b"/></linearGradient><linearGradient id="g2" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#f0452a"/><stop offset="1" stop-color="#f5c400" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#sh)"><rect width="600" height="600" fill="url(#g1)"/><path d="M-40 520L360 60h170L130 620z" fill="url(#g2)"/><path d="M-40 300L180 60h70L-40 400z" fill="#fff" fill-opacity=".28"/></g>` }
];
window.YART.forEach(a => a.svg = a.flat || a.layers.map(l => `<g color="${l[0]}">${l[1]}</g>`).join(''));

/* ---------- 第一屏：平放在台板上的深色運動上衣，胸前三個色版 ---------- */
const n96 = centred('96', 400, 152, 204, 2.25).d, num = w => skew(400, 255, -9, stroke(n96, w));
const tag = centred('TAIPEI - 1996', 400, 398, 20, 2).d;
const bands = '<path d="M172 216H652L644 262H164ZM160 276H640L638 288H158Z" fill="currentColor"/>', rules = '<path d="M178 408H278M522 408H630" fill="none" stroke="currentColor" stroke-width="5"/>';
window.YHERO = {
  defs: `<pattern id="hk" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r=".8" fill="#fff" opacity=".055"/><circle cx="3.7" cy="3.7" r=".9" fill="#000" opacity=".3"/></pattern>
<linearGradient id="hs" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".2" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>
<path id="hb" d="M314 22Q400 100 486 22L690 62 800 110V262L672 216 664 520H136L128 216 0 262V110L110 62Z"/>
<mask id="hm" maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="520"><rect width="800" height="520" fill="#fff"/><g color="#000">${num(92)}</g></mask>`,
  garment: `<rect width="800" height="520" fill="#d5d2c8"/><path d="M400 0V520M0 150H800" stroke="#101413" stroke-opacity=".16" stroke-dasharray="3 7"/>
<path d="M314 0H486V26Q400 100 314 26Z" fill="#111415"/><rect x="384" y="6" width="32" height="20" rx="2" fill="#e9e7df"/><path d="M391 13H409M391 19H403" stroke="#101413" stroke-opacity=".5" stroke-width="1.6"/>
<use href="#hb" fill="#1d2123"/><use href="#hb" fill="url(#hk)"/>
<path d="M128 216L136 520H664L672 216Z" fill="url(#hs)"/>
<path d="M110 62Q134 140 128 216M690 62Q666 140 672 216" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.5" stroke-dasharray="5 4"/><path d="M103 66Q126 142 120 220M697 66Q674 142 680 220" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="5"/>
<path d="M309 24Q400 108 491 24" fill="none" stroke="#2a2f31" stroke-width="15"/><path d="M303 28Q400 118 497 28" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.4" stroke-dasharray="4 4"/><path d="M316 21Q400 97 484 21" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="2"/>`,
  layers: [
    { ink: INK.white, name: { zh: '白墊底', en: 'Underbase' }, svg: `${num(64)}<g mask="url(#hm)">${bands}</g>${rules}${stroke(tag, 4.6)}` },
    { ink: INK.teal, name: { zh: '青綠', en: 'Teal' }, svg: `<g mask="url(#hm)">${bands}</g>${rules}` },
    { ink: INK.lime, name: { zh: '螢光黃', en: 'Hi-vis' }, svg: num(44) }
  ]
};
}
