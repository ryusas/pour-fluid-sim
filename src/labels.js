// Beer labels of twelve independent (invented) breweries. Each one has its own company, style and design,
// and only happens to use an animal of the zodiac. Canvas 1024x1024: body label in y 0..740 (centre x 512,
// the part seen from the front is about x 230..800), neck label in x 0..696, y 764..996 (centre x 348).
// [key, zodiac sign, animal, product name]
const BEERS = [
  ['rat',     '子', 'ねずみ',   '大黒子ビール'],
  ['ox',      '丑', 'うし',     '黒丑麦酒'],
  ['tiger',   '寅', 'とら',     '虎寅ドライ'],
  ['hare',    '卯', 'うさぎ',   '月卯麦酒'],
  ['dragon',  '辰', 'たつ',     '龍辰麦酒'],
  ['snake',   '巳', 'へび',     '白巳ラガー'],
  ['horse',   '午', 'うま',     '駿午ビール'],
  ['sheep',   '未', 'ひつじ',   '白未生ビール'],
  ['monkey',  '申', 'さる',     '山申ビール'],
  ['rooster', '酉', 'とり',     '暁酉ピルスナー'],
  ['dog',     '戌', 'いぬ',     '忠戌ラガー'],
  ['boar',    '亥', 'いのしし', '猛亥ビール'],
];
// typefaces embedded at build time (FONTS), with a system fallback
const FACE = { brush:'"LbBrush",serif', mincho:'"LbMincho",serif', dela:'"LbDela",sans-serif', round:'"LbRound",sans-serif',
  pop:'"LbPop",sans-serif', retro:'"LbRetro",serif', antique:'"LbAntique",serif', reggae:'"LbReggae",sans-serif' };
async function loadLabelFonts() {
  if (typeof FONTS === 'undefined') return;
  await Promise.all(Object.entries(FONTS).flatMap(([key, parts]) => parts.map(async b64 => {
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    try { const f = new FontFace(FACE[key].split('"')[1], bin.buffer); await f.load(); document.fonts.add(f); } catch (e) { console.warn('font', key, e); }
  })));
}

// ---- drawing helpers ----
const TAU = Math.PI*2;
function txt(g, s, x, y, size, face, color, o = {}) {
  g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); if (o.skew) g.transform(1, 0, -o.skew, 1, 0, 0);
  g.font = `${o.weight ?? ''} ${size}px ${FACE[face]}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (o.space) g.letterSpacing = o.space + 'px';
  for (const [c, w] of o.strokes ?? []) { g.strokeStyle = c; g.lineWidth = w; g.strokeText(s, 0, 0, o.max); }
  g.fillStyle = color; g.fillText(s, 0, 0, o.max); g.restore();
}
function vtxt(g, s, x, y, size, face, color, o = {}) { [...s].forEach((ch, i) => txt(g, ch, x, y + i*size*(o.lead ?? 1.02), size, face, color, o)); }
function arcTxt(g, s, cx, cy, r, mid, size, face, color, gap = 1.05, under = false) {
  const chs = [...s]; g.save(); g.font = `${size}px ${FACE[face]}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
  const ws = chs.map(c => g.measureText(c).width*gap), total = ws.reduce((a, b) => a + b, 0), dir = under ? -1 : 1;
  let a = mid - dir*total/r/2;
  chs.forEach((c, i) => { a += dir*ws[i]/r/2; g.save(); g.translate(cx + Math.cos(a)*r, cy + Math.sin(a)*r); g.rotate(a + dir*Math.PI/2); g.fillText(c, 0, 0); g.restore(); a += dir*ws[i]/r/2; });
  g.restore();
}
function el(g, x, y, a, b, c, r = 0) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); }
function ring(g, x, y, a, b, c, w) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.stroke(); }
function path(g, d, fill, stroke, w = 6) {
  const p = new Path2D(d); g.lineJoin = 'round'; g.lineCap = 'round';
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(p); }
  if (fill) { g.fillStyle = fill; g.fill(p); }
  return p;
}
function rr(g, x, y, w, h, r, fill, stroke, lw) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function clipped(g, p, fn) { g.save(); g.clip(p); fn(); g.restore(); }
function rays(g, cx, cy, n, r, color) {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) { const a = i/n*TAU; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, a, a + Math.PI/n); g.closePath(); g.fill(); }
}
function rnd(seed) { return () => (seed = (seed*16807) % 2147483647)/2147483647; }
// an ear of barley from (x,y) leaning to (x+dx, y-h)
function ear(g, x, y, dx, h, color, grain = 1) {
  g.strokeStyle = color; g.lineWidth = 4*grain; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx*0.2, y - h*0.6, x + dx, y - h); g.stroke();
  for (let k = 0; k < 7; k++) {
    const t = 0.52 + k*0.072, px = x + dx*(0.4*t*(1-t) + t*t), py = y - h*(1.2*t*(1-t) + t*t);
    for (const s of [-1, 1]) { el(g, px + s*11*grain, py - 4*grain, 7*grain, 17*grain, color, s*0.55); g.beginPath(); g.moveTo(px + s*13*grain, py - 16*grain); g.lineTo(px + s*26*grain, py - 52*grain); g.lineWidth = 1.6*grain; g.stroke(); }
  }
}

const LABELS = {
  // the print on the old milk bottle: red lettering baked straight on to the glass
  milk(g) {
    const ink = '#b3271e';
    ring(g, 512, 370, 372, 350, ink, 16);
    arcTxt(g, 'みどりの丘牧場', 512, 370, 292, -Math.PI/2, 70, 'retro', ink, 1.12);
    txt(g, '牛乳', 512, 372, 250, 'mincho', ink, {weight:'800', space:20});
    arcTxt(g, '要冷蔵　１８０ｍＬ', 512, 370, 292, Math.PI/2, 56, 'retro', ink, 1.12, true);
  },

  // ---- 子: a long-established Kansai maker, cheerful Showa lager ----
  rat(g) {
    const red = '#c4241c', gold = '#d9a21b', dgold = '#8d6408', cream = '#fbefc9', ink = '#3a1d10';
    rr(g, 196, 24, 632, 700, 46, cream, red, 18); rr(g, 218, 46, 588, 656, 30, null, gold, 7);
    const win = new Path2D(); win.roundRect(230, 180, 564, 340, 20);
    clipped(g, win, () => { g.fillStyle = '#fbe28a'; g.fillRect(230, 180, 564, 340); rays(g, 512, 400, 24, 420, '#f6c945'); });
    rr(g, 230, 58, 564, 112, 18, red);
    txt(g, '大黒子ビール', 512, 118, 96, 'reggae', '#fff6d8', {max:530, strokes:[[dgold, 9]]});
    // three straw bales
    for (const [x, y] of [[424, 468], [600, 468], [512, 404]]) {
      rr(g, x-88, y-38, 176, 76, 30, gold, ink, 6);
      g.strokeStyle = dgold; g.lineWidth = 3;
      for (let k = -30; k <= 30; k += 10) { g.beginPath(); g.moveTo(x-70, y+k); g.lineTo(x+70, y+k*0.86); g.stroke(); }
      for (const s of [-44, 44]) rr(g, x+s-7, y-40, 14, 80, 5, '#a8740c', ink, 3);
      el(g, x-86, y, 14, 34, '#eac25a'); ring(g, x-86, y, 14, 34, ink, 4); el(g, x+86, y, 14, 34, '#eac25a'); ring(g, x+86, y, 14, 34, ink, 4);
    }
    // the white rat on top, side view
    path(g, 'M588 356 C 660 372 676 296 634 286 C 606 280 606 306 626 308', null, ink, 15);
    path(g, 'M588 356 C 660 372 676 296 634 286 C 606 280 606 306 626 308', null, '#eda5a0', 8);
    path(g, 'M404 318 C 424 292 438 262 468 252 C 520 232 590 262 598 318 C 604 348 586 366 556 368 L 470 368 C 448 366 436 348 434 334 C 420 332 408 328 404 318 Z', '#fffdf6', ink, 7);
    el(g, 480, 250, 28, 30, '#fffdf6'); ring(g, 480, 250, 28, 30, ink, 6); el(g, 481, 251, 15, 18, '#eda5a0');
    el(g, 448, 296, 8, 9, red); el(g, 451, 293, 3, 3, '#fff'); el(g, 405, 318, 9, 8, '#e27d7d');
    for (const [a, b] of [[378, 306], [372, 326], [382, 344]]) path(g, `M418 322 L ${a} ${b}`, null, ink, 2.5);
    path(g, 'M462 340 q -20 14 -8 28 M 476 366 h 22 M 548 368 q 6 -40 40 -40', null, ink, 5);
    // uchide no kozuchi
    g.save(); g.translate(694, 268); g.rotate(0.55);
    rr(g, -10, 0, 20, 104, 9, '#b5451f', ink, 5); rr(g, -54, -42, 108, 66, 22, gold, ink, 6);
    for (const s of [-54, 54]) { el(g, s, -9, 13, 36, '#f0cf62'); ring(g, s, -9, 13, 36, ink, 5); }
    el(g, 0, -9, 19, 19, red); txt(g, '宝', 0, -8, 24, 'retro', cream); g.restore();
    for (const [x, y, r] of [[292, 262, 24], [268, 340, 17], [748, 404, 20], [322, 214, 13]]) { el(g, x, y, r, r*1.15, '#f3c63c'); ring(g, x, y, r, r*1.15, dgold, 4); txt(g, '福', x, y, r*1.1, 'retro', dgold); }
    rr(g, 230, 532, 564, 84, 14, red);
    txt(g, 'クラシックラガー', 512, 576, 58, 'retro', cream, {weight:'700', max:520});
    txt(g, 'だいこくねビール', 512, 646, 36, 'retro', ink, {weight:'700', space:6});
    txt(g, '― 商売繁盛 ―　大黒子麦酒醸造　大阪', 512, 688, 25, 'retro', ink, {max:540});
    // neck
    rr(g, 150, 776, 396, 208, 104, red, gold, 12);
    el(g, 348, 842, 40, 40, '#f3c63c'); txt(g, '子', 348, 844, 56, 'reggae', red);
    txt(g, '大黒子', 348, 928, 60, 'reggae', cream);
  },

  // ---- 丑: a Hokkaido pioneer maker, black label and copper engraving ----
  ox(g) {
    const black = '#14100c', gold = '#c9a04a', bone = '#e6d5ac';
    el(g, 512, 368, 344, 356, black); ring(g, 512, 368, 326, 338, gold, 10); ring(g, 512, 368, 308, 320, gold, 3);
    arcTxt(g, 'KUROUSHI  SCHWARZ  BIER', 512, 368, 276, -Math.PI/2, 36, 'antique', gold, 1.12);
    ring(g, 512, 282, 164, 150, gold, 4);
    const field = new Path2D(); field.ellipse(512, 282, 156, 142, 0, 0, TAU);
    clipped(g, field, () => {
      g.fillStyle = bone; g.fillRect(350, 130, 330, 300);
      g.strokeStyle = '#8b7448'; g.lineWidth = 2;
      for (let y = 140; y < 340; y += 9) { g.beginPath(); g.moveTo(350, y); g.lineTo(680, y); g.stroke(); }
      // meadow
      path(g, 'M340 392 Q 440 366 520 384 T 690 378 L 690 440 L 340 440 Z', '#4a3b22');
      for (let x = 356; x < 670; x += 12) path(g, `M${x} 396 l 5 -20 l 3 19`, null, '#2a1f10', 2.5);
      // head in profile, looking left, with the neck and shoulder
      const head = path(g, 'M412 318 C 398 312 394 292 404 280 L 432 244 C 442 222 456 206 476 196 C 488 184 508 180 524 186 C 540 176 560 178 572 190 C 612 196 650 224 690 250 L 690 440 L 548 440 C 540 392 526 362 500 340 C 480 336 468 328 456 318 C 444 332 420 332 412 318 Z', black);
      clipped(g, head, () => {
        g.strokeStyle = bone; g.lineCap = 'round';
        const r = rnd(7);
        for (let i = 0; i < 620; i++) {
          const x = 395 + r()*290, y = 185 + r()*250, neck = x > 520, a = neck ? 0.9 + (y-300)*0.003 : -0.85;
          const lit = Math.max(0, 1 - Math.hypot(x-470, y-225)/150) + (neck ? Math.max(0, 1 - Math.abs(y - (x*0.55 - 70))/40) : 0);
          if (r() > 0.18 + lit) continue;
          g.lineWidth = 0.8 + lit*1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a)*15, y + Math.sin(a)*15); g.stroke();
        }
      });
      // ear, horns, eye, muzzle
      path(g, 'M548 204 C 572 190 604 196 616 212 C 596 228 566 228 546 218 Z', black, bone, 3);
      path(g, 'M560 208 q 20 -6 40 4', null, bone, 3);
      path(g, 'M520 188 C 520 154 494 140 462 144 C 488 156 494 170 496 194 Z', '#f4ead0', black, 5);
      path(g, 'M540 186 C 552 154 582 146 604 156 C 580 160 566 172 562 192 Z', '#cdb98a', black, 5);
      el(g, 478, 232, 11, 8, bone, -0.2); el(g, 476, 233, 5, 6, black); path(g, 'M462 224 q 16 -12 34 -2 M 466 244 q 14 6 28 -4', null, bone, 3);
      path(g, 'M404 296 C 410 272 444 268 456 290 C 458 312 436 326 418 322 C 408 318 402 308 404 296 Z', '#8a7550', bone, 3);
      el(g, 420, 290, 6, 10, black, 0.6); path(g, 'M412 312 q 22 6 40 -8', null, black, 4);
      ring(g, 428, 324, 17, 19, gold, 6);
    });
    rr(g, 214, 436, 596, 138, 8, black, gold, 6); rr(g, 226, 448, 572, 114, 4, null, gold, 2);
    txt(g, '黒丑麦酒', 512, 508, 112, 'antique', gold, {max:540, strokes:[['#5d4412', 8]]});
    txt(g, '濃色ラガー', 512, 604, 38, 'antique', bone, {space:14});
    txt(g, '北海道開拓麦酒醸造所', 512, 644, 28, 'antique', gold, {space:4});
    txt(g, '明治廿二年創業', 512, 678, 20, 'antique', gold, {space:4});
    // neck
    g.fillStyle = black; g.fillRect(0, 800, 696, 150); g.fillStyle = gold; g.fillRect(0, 808, 696, 7); g.fillRect(0, 935, 696, 7);
    txt(g, '黒丑', 348, 877, 82, 'antique', gold, {space:10});
  },

  // ---- 寅: a young challenger of the 1980s, metallic and sharp ----
  tiger(g) {
    const g1 = g.createLinearGradient(170, 0, 854, 0);
    for (const [t, c] of [[0, '#7d848b'], [0.18, '#dfe4e8'], [0.3, '#aeb5bc'], [0.52, '#f6f8f9'], [0.7, '#b4bbc1'], [0.85, '#e4e8eb'], [1, '#848b92']]) g1.addColorStop(t, c);
    g.fillStyle = g1; g.fillRect(150, 30, 724, 690);
    const r = rnd(3); for (let i = 0; i < 700; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(40,50,60,0.10)'; g.fillRect(150 + r()*600, 30 + r()*690, 40 + r()*120, 1.5); }
    g.fillStyle = '#0c0c0f'; g.fillRect(150, 30, 724, 16); g.fillRect(150, 704, 724, 16);
    path(g, 'M150 500 L 874 330 L 874 372 L 150 556 Z', '#d0121b');
    txt(g, '寅', 512, 222, 370, 'brush', '#101014', {strokes:[['rgba(255,255,255,0.85)', 14]]});
    // tiger at full stretch, silhouette
    g.save(); g.translate(512, 455); g.scale(1.08, 1.08); g.translate(-512, -455);
    const body = path(g, 'M262 470 C 280 438 310 440 336 446 C 372 414 424 406 472 420 C 520 428 560 420 598 406 C 606 388 620 380 632 384 L 640 366 L 656 384 C 672 380 684 372 692 372 L 690 394 C 710 402 722 418 720 434 L 704 446 C 694 460 676 462 660 456 C 648 468 632 472 620 474 C 660 484 704 488 748 476 C 764 470 778 480 772 492 C 730 522 668 520 600 500 C 560 506 520 500 484 492 C 448 500 420 500 396 494 C 382 524 350 540 300 540 C 278 540 270 522 290 518 C 326 512 348 500 356 478 C 340 478 326 482 312 492 C 290 508 250 522 232 512 C 222 500 236 492 248 492 C 276 488 300 474 318 462 C 296 462 280 470 272 488 C 262 492 256 482 262 470 Z', '#101014', '#fff', 8);
    path(g, 'M322 452 C 270 456 232 430 226 392 C 222 366 246 356 258 372', null, '#fff', 30);
    path(g, 'M322 452 C 270 456 232 430 226 392 C 222 366 246 356 258 372', null, '#101014', 19);
    clipped(g, body, () => { for (const [x, y, d] of [[372, 410, 1], [406, 408, 1], [442, 414, 1], [482, 420, -1], [522, 422, -1], [560, 414, -1], [346, 440, 1]])
      path(g, `M${x-8} ${y-22} q ${30*d} 40 ${2} 84 q ${-2} -44 ${-24} -76 Z`, '#e8862a');
      for (const [x, y, a] of [[300,524,0.3],[330,516,0.2],[714,490,-0.4],[744,480,-0.5],[286,478,1.2],[680,500,-0.2]]) el(g, x, y, 5, 24, '#e8862a', a); });
    for (const [x, y] of [[238,366],[228,398],[248,434],[286,450]]) el(g, x, y, 11, 5, '#e8862a', 0.5);
    path(g, 'M660 404 l 22 6 l -18 6 Z', '#ffd21e'); path(g, 'M706 436 l -26 4 l 8 12 M 640 424 q 12 14 4 30 M 664 440 l -6 16', null, '#e8ecef', 3);
    g.restore();
    for (const [y, x0, x1] of [[428, 172, 214], [552, 172, 250], [576, 200, 290]]) path(g, `M${x0} ${y} L ${x1} ${y}`, null, '#101014', 7);
    txt(g, '虎寅ドライ', 512, 612, 106, 'dela', '#101014', {skew:0.18, max:540, strokes:[['#fff', 14]]});
    txt(g, 'TORATORA  DRY', 512, 676, 38, 'dela', '#c0101a', {skew:0.18, space:5});
    rr(g, 236, 66, 112, 112, 4, '#d0121b'); vtxt(g, '辛口', 292, 98, 48, 'brush', '#fff');
    txt(g, '強炭酸', 748, 90, 34, 'dela', '#101014', {skew:0.18}); txt(g, 'ALC.5.5%', 748, 130, 24, 'dela', '#101014', {skew:0.18});
    // neck
    g.fillStyle = '#0c0c0f'; g.fillRect(0, 788, 696, 176); path(g, 'M0 964 L 696 900 L 696 930 L 0 990 Z', '#d0121b');
    txt(g, 'DRY', 348, 852, 92, 'dela', g1, {skew:0.2, space:8});
    txt(g, '虎寅', 348, 926, 58, 'brush', '#fff', {space:16});
  },

  // ---- 卯: a Fushimi brewery, a round label of a moonlit night ----
  hare(g) {
    const night = '#17244d', moon = '#fbf1c4', gold = '#d6ad4a';
    el(g, 512, 374, 350, 350, night); ring(g, 512, 374, 336, 336, gold, 9); ring(g, 512, 374, 321, 321, gold, 2);
    const disc = new Path2D(); disc.arc(512, 374, 318, 0, TAU);
    clipped(g, disc, () => {
      const sky = g.createRadialGradient(470, 280, 60, 470, 280, 470); sky.addColorStop(0, '#3a4d8c'); sky.addColorStop(1, night);
      g.fillStyle = sky; g.fillRect(150, 30, 724, 690);
      const halo = g.createRadialGradient(440, 290, 150, 440, 290, 250); halo.addColorStop(0, 'rgba(251,241,196,0.45)'); halo.addColorStop(1, 'rgba(251,241,196,0)');
      g.fillStyle = halo; g.fillRect(150, 30, 724, 690);
      el(g, 440, 290, 172, 172, moon);
      for (const [x, y, a, b] of [[396, 236, 34, 24], [486, 340, 46, 30], [380, 330, 18, 16], [470, 220, 16, 12]]) el(g, x, y, a, b, 'rgba(214,182,110,0.28)');
      const r = rnd(11); for (let i = 0; i < 60; i++) { const x = 200 + r()*620, y = 70 + r()*430; if (Math.hypot(x-440, y-290) > 200) el(g, x, y, 1 + r()*2.4, 1 + r()*2.4, moon); }
      for (const [x, h, dx] of [[236, 190, -30], [272, 240, 6], [314, 170, 36], [356, 126, 22], [620, 140, -30], [668, 210, -18], [716, 252, 10], [762, 196, 36], [800, 150, 30]]) ear(g, x, 650, dx, h, gold);
    });
    // leaping white rabbit, seen from the side
    const fur = '#ffffff', shade = '#c5cbe0';
    g.save(); g.translate(440, 312); g.rotate(-0.2);
    path(g, 'M20 -38 C 34 -92 74 -138 112 -140 C 104 -100 80 -62 48 -34 Z', shade, night, 5);
    path(g, 'M-124 6 C -136 -42 -78 -72 -30 -58 C 0 -60 20 -52 32 -46 C 52 -66 92 -64 108 -38 C 128 -26 130 -4 114 8 C 96 20 74 16 62 10 C 66 24 90 34 112 42 C 122 48 116 62 102 58 C 72 52 40 42 26 30 C -4 38 -36 40 -58 34 C -72 54 -108 76 -146 78 C -164 78 -164 62 -150 58 C -126 52 -112 40 -104 30 C -116 24 -122 16 -124 6 Z', fur, night, 5);
    path(g, 'M46 -54 C 40 -112 56 -164 92 -184 C 100 -140 90 -90 72 -56 Z', fur, night, 5);
    path(g, 'M58 -76 C 58 -112 68 -142 84 -160 C 86 -130 80 -102 70 -78 Z', '#f0b3b8');
    el(g, -134, -8, 24, 22, fur); ring(g, -134, -8, 24, 22, night, 4);
    el(g, 94, -30, 7, 8, '#c2313a'); el(g, 96, -33, 2.5, 2.5, '#fff'); el(g, 122, -10, 6, 5, '#e58d94');
    path(g, 'M-92 -20 C -52 -34 -30 4 -58 32', null, shade, 5);
    g.restore();
    // name, written downwards
    rr(g, 636, 132, 112, 392, 8, '#f8f1dc', gold, 6);
    vtxt(g, '月卯麦酒', 692, 188, 90, 'mincho', night, {weight:'800'});
    arcTxt(g, '淡麗ピルスナー', 512, 374, 286, -Math.PI/2 - 0.22, 32, 'mincho', moon, 1.2);
    txt(g, '京・伏見　名水仕込', 512, 624, 34, 'mincho', moon, {weight:'700', space:4, strokes:[[night, 9]]});
    txt(g, 'TSUKIUSAGI BEER', 512, 668, 23, 'mincho', gold, {weight:'700', space:4, strokes:[[night, 7]]});
    // neck: only a crescent
    el(g, 348, 878, 82, 82, night); ring(g, 348, 878, 76, 76, gold, 5);
    el(g, 340, 878, 52, 52, moon); el(g, 366, 862, 48, 48, night);
  },

  // ---- 辰: the old market leader, dignified ----
  dragon(g) {
    const cream = '#f5ecd2', gold = '#a97d1f', green = '#1f5a46', red = '#a8201a', ink = '#1c1408';
    el(g, 512, 370, 356, 346, gold); el(g, 512, 370, 342, 332, cream); ring(g, 512, 370, 326, 316, red, 5); ring(g, 512, 370, 316, 306, gold, 2);
    arcTxt(g, 'RYUSHIN  LAGER  BEER', 512, 370, 282, -Math.PI/2, 34, 'mincho', red, 1.15);
    const cloud = (x, y, s) => { const p = `M${x-60*s} ${y} c ${-6*s} ${-30*s} ${34*s} ${-38*s} ${40*s} ${-16*s} c ${2*s} ${-36*s} ${62*s} ${-34*s} ${52*s} ${4*s} c ${30*s} ${-14*s} ${48*s} ${28*s} ${14*s} ${32*s} l ${-90*s} 0 c ${-12*s} 0 ${-18*s} ${-10*s} ${-16*s} ${-20*s} Z`; path(g, p, '#e7d9b0', gold, 5); };
    cloud(292, 262, 1); cloud(744, 392, 0.9);
    g.save(); g.translate(512, 342); g.scale(0.84, 0.84); g.translate(-540, -300);
    // sinuous body
    const spine = 'M742 236 C 742 170 640 158 612 222 C 584 290 660 366 578 404 C 500 440 476 330 398 326 C 318 322 292 404 352 424 C 396 436 420 400 398 384';
    const taper = (w, color, extra) => { const P = new Path2D(spine); g.lineCap = 'round'; g.strokeStyle = color; g.lineWidth = w; g.stroke(P); extra?.(); };
    taper(66, ink); taper(54, green);
    g.save(); g.setLineDash([3, 17]); g.lineCap = 'butt'; g.strokeStyle = '#c9a33e'; g.lineWidth = 44; g.stroke(new Path2D(spine)); g.setLineDash([]); g.restore();
    taper(22, green); g.save(); g.setLineDash([10, 9]); g.lineCap = 'butt'; g.strokeStyle = '#e6d08a'; g.lineWidth = 12; g.stroke(new Path2D(spine)); g.restore();
    // back fins
    for (const [x, y, a] of [[712, 172, 0.5], [660, 160, -0.1], [604, 218, -1.3], [618, 286, -1.9], [624, 372, 2.3], [548, 424, 3.3], [492, 388, 4.0], [444, 334, 0.3], [356, 330, -0.6], [318, 384, -1.9]]) {
      g.save(); g.translate(x, y); g.rotate(a); path(g, 'M-17 -24 Q -2 -48 6 -62 Q 8 -40 20 -24 Z', red, ink, 3); g.restore(); }
    // claws
    for (const [x, y, a] of [[648, 340, -0.4], [520, 452, 0.5], [420, 290, 3.4]]) { g.save(); g.translate(x, y); g.rotate(a);
      path(g, 'M-34 -18 Q -4 -6 10 4', null, ink, 22); path(g, 'M-34 -18 Q -4 -6 10 4', null, green, 14);
      for (const [dx, dy] of [[30, -14], [34, 8], [20, 28]]) path(g, `M8 4 Q ${dx-4} ${dy-4} ${dx} ${dy} q 2 8 -2 14`, null, ink, 6); g.restore(); }
    // head, facing left
    path(g, 'M736 232 C 772 222 790 250 816 232 C 800 268 776 268 764 264 C 782 282 796 290 814 288 C 788 316 752 302 736 286 Z', red, ink, 4);
    path(g, 'M760 222 C 776 186 804 178 822 148 M 784 190 l 30 6 M 742 206 C 744 180 760 164 758 138', null, ink, 13);
    path(g, 'M760 222 C 776 186 804 178 822 148 M 784 190 l 30 6 M 742 206 C 744 180 760 164 758 138', null, '#d9b554', 7);
    path(g, 'M756 228 C 752 206 724 196 704 206 C 692 196 672 200 668 214 C 648 216 626 226 624 244 C 630 256 644 254 656 250 L 700 254 L 652 270 C 644 282 656 294 672 290 C 700 296 732 288 748 274 C 762 262 762 242 756 228 Z', green, ink, 6);
    path(g, 'M656 252 l 46 4 l -48 14 Z', red, ink, 3);
    for (const x of [662, 676, 690]) path(g, `M${x-5} 251 l 5 13 l 5 -12 Z`, '#fff');
    el(g, 706, 224, 14, 12, '#fff'); el(g, 702, 225, 6, 8, ink); path(g, 'M686 214 q 22 -20 46 -2', null, ink, 8);
    el(g, 634, 236, 7, 6, ink);
    path(g, 'M634 248 C 590 258 566 224 584 196 M 648 232 C 624 196 646 164 676 166', null, gold, 6);
    el(g, 306, 340, 30, 30, '#e8c25a'); ring(g, 306, 340, 30, 30, gold, 5); el(g, 296, 330, 9, 9, '#fff8d8'); g.restore();
    txt(g, '龍辰', 512, 540, 164, 'mincho', ink, {weight:'800', space:22, strokes:[[cream, 18]]});
    txt(g, '麦　酒', 512, 642, 44, 'mincho', red, {weight:'800', space:10});
    // neck
    el(g, 348, 878, 190, 100, gold); el(g, 348, 878, 180, 90, cream); ring(g, 348, 878, 166, 76, red, 4);
    txt(g, '龍辰', 348, 866, 80, 'mincho', ink, {weight:'800', space:12});
    txt(g, 'PREMIUM', 348, 928, 26, 'mincho', red, {weight:'800', space:8});
  },

  // ---- 巳: a sake house's beer, washi paper and red cords ----
  snake(g) {
    const paper = '#f4f1e8', red = '#bd2a22', ink = '#232323', indigo = '#2c3a58';
    const r = rnd(19);
    g.fillStyle = paper; g.beginPath(); g.moveTo(232, 22);
    for (let x = 232; x <= 792; x += 16) g.lineTo(x, 22 + r()*9); for (let y = 22; y <= 718; y += 16) g.lineTo(792 + r()*9, y);
    for (let x = 792; x >= 232; x -= 16) g.lineTo(x, 718 + r()*9); for (let y = 718; y >= 22; y -= 16) g.lineTo(232 - r()*9, y); g.closePath(); g.fill();
    for (let i = 0; i < 520; i++) { const x = 240 + r()*544, y = 36 + r()*670, a = r()*TAU; path(g, `M${x} ${y} q ${Math.cos(a)*9} ${Math.sin(a)*4} ${Math.cos(a)*22} ${Math.sin(a)*16}`, null, r() < 0.5 ? 'rgba(150,130,100,0.22)' : 'rgba(255,255,255,0.8)', 1.4); }
    el(g, 450, 262, 188, 188, indigo);
    // coiled white snake
    const coil = (d, w) => { path(g, d, null, '#7d8494', w + 9); path(g, d, null, '#fdfcf8', w);
      g.save(); g.setLineDash([2, 15]); g.lineCap = 'round'; g.strokeStyle = '#c3c8d2'; g.lineWidth = w*0.62; g.stroke(new Path2D(d)); g.restore(); };
    coil('M324 348 C 300 404 420 424 500 418 C 600 410 610 356 548 340', 30);
    coil('M548 340 C 470 318 344 330 350 372 C 356 408 540 400 562 350', 38);
    coil('M562 350 C 594 288 500 268 432 280 C 356 292 340 328 394 342 C 440 354 520 342 520 306', 44);
    coil('M520 306 C 528 250 420 250 418 196 C 416 148 450 128 486 132', 44);
    path(g, 'M476 108 C 508 98 548 112 568 134 C 574 144 566 154 552 156 C 530 168 496 166 476 156 C 466 142 464 120 476 108 Z', '#fdfcf8', '#7d8494', 5);
    el(g, 524, 126, 9, 9, red); el(g, 525, 126, 3, 7, ink); el(g, 560, 140, 3, 2.5, '#7d8494');
    path(g, 'M556 154 q 20 14 34 12 M 584 166 l 18 -5 M 584 166 l 12 14', null, red, 5);
    // brush name
    vtxt(g, '白巳', 706, 140, 134, 'brush', ink);
    rr(g, 678, 376, 56, 56, 6, red); txt(g, '蔵', 706, 405, 40, 'brush', paper);
    vtxt(g, '低温長期熟成', 268, 92, 27, 'mincho', ink, {weight:'700', lead:1.1});
    // mizuhiki
    for (let k = -2; k <= 2; k++) path(g, `M224 ${508+k*9} C 360 ${508+k*9} 430 ${502+k*5} 512 ${508+k*2} C 594 ${514+k*5} 660 ${508+k*9} 800 ${508+k*9}`, null, k % 2 ? '#d8b25a' : red, 5);
    for (const s of [-1, 1]) { path(g, `M512 508 C ${512+s*40} 462 ${512+s*96} 470 ${512+s*78} 500 C ${512+s*66} 520 ${512+s*30} 512 512 508`, null, red, 7);
      path(g, `M512 508 q ${s*20} 34 ${s*58} 50`, null, red, 7); }
    el(g, 512, 508, 15, 15, red);
    txt(g, 'ラガー', 512, 612, 72, 'brush', ink, {space:20});
    txt(g, 'しろみ　SHIROMI LAGER', 512, 668, 25, 'mincho', ink, {weight:'700', space:3});
    txt(g, '信州　白巳酒造 麦酒部', 512, 702, 22, 'mincho', indigo, {weight:'700'});
    // neck: a washi band tied with cord
    g.fillStyle = paper; g.fillRect(0, 806, 696, 140);
    for (let k = -1; k <= 1; k++) { g.fillStyle = k ? '#d8b25a' : red; g.fillRect(0, 872 + k*13, 696, 7); }
    rr(g, 296, 796, 104, 160, 8, paper, red, 6); txt(g, '巳', 348, 878, 80, 'brush', ink);
  },

  // ---- 午: a post-war workers' brand, blue and white, sporty ----
  horse(g) {
    const blue = '#0f55a8', sky = '#7ec3ee', chestnut = '#9c4f22', mane = '#3b1d0c';
    const shape = path(g, 'M230 36 L 836 36 L 794 710 L 188 710 Z', '#ffffff');
    clipped(g, shape, () => {
      g.fillStyle = blue; g.fillRect(150, 36, 724, 128);
      const s = g.createLinearGradient(0, 164, 0, 470); s.addColorStop(0, sky); s.addColorStop(1, '#eaf7ff'); g.fillStyle = s; g.fillRect(150, 172, 724, 300);
      path(g, 'M150 440 Q 330 396 500 436 T 874 420 L 874 476 L 150 476 Z', '#8cc152'); path(g, 'M150 462 Q 400 440 600 464 T 874 456 L 874 488 L 150 488 Z', '#5d9c3a');
      for (const [y, x, w] of [[216, 196, 130], [246, 230, 76], [372, 190, 90], [330, 724, 96]]) rr(g, x, y, w, 9, 5, '#fff');
      g.fillStyle = blue; g.fillRect(150, 488, 724, 230);
      path(g, 'M150 488 L 874 488 L 874 504 L 150 528 Z', '#fff'); path(g, 'M150 540 L 874 514 L 874 524 L 150 552 Z', '#e8352d');
    });
    path(g, 'M230 36 L 836 36 L 794 710 L 188 710 Z', null, blue, 10);
    txt(g, 'SHUNME  BEER', 522, 100, 60, 'dela', '#fff', {skew:0.22, max:520});
    // galloping chestnut, facing right
    g.save(); g.translate(0, 20);
    const limb = (d, w) => { path(g, d, null, '#5a2c12', w + 6); path(g, d, null, chestnut, w); };
    const hoof = (x, y, a) => el(g, x, y, 13, 10, mane, a);
    limb('M440 352 Q 396 392 354 396', 20); hoof(348, 397, 0.3); limb('M592 356 Q 636 376 644 418', 16); hoof(646, 424, 1.2);
    path(g, 'M392 298 C 340 270 300 286 250 262 C 278 298 262 300 228 302 C 278 326 300 316 284 340 C 330 332 360 326 396 324 Z', mane);
    path(g, 'M386 316 C 380 282 418 268 452 280 C 490 292 530 292 566 274 C 590 236 622 206 652 196 L 660 170 L 676 196 C 696 204 714 232 742 262 C 750 276 738 290 724 286 C 704 282 690 266 672 254 C 650 268 640 300 628 332 C 612 364 576 374 540 366 C 500 374 458 372 430 362 C 402 358 388 340 386 316 Z', chestnut, '#5a2c12', 6);
    limb('M416 342 Q 420 394 374 424 Q 352 434 328 430', 24); hoof(321, 429, 0.4);
    limb('M596 340 Q 660 352 678 330 Q 700 316 726 340', 20); hoof(731, 346, 0.8);
    path(g, 'M654 184 C 622 188 590 206 566 248 C 548 240 536 250 520 268 C 560 262 570 276 590 260 C 600 236 626 214 656 200 Z', mane);
    path(g, 'M662 184 q 14 8 14 28 q -18 -2 -22 -14 Z', mane);
    el(g, 690, 226, 6, 7, '#1a0c04'); el(g, 692, 224, 2, 2, '#fff'); el(g, 732, 272, 5, 4, mane); path(g, 'M688 208 C 706 226 720 242 734 262', null, '#fff', 7);
    path(g, 'M430 310 C 470 332 530 336 576 318', null, 'rgba(255,200,150,0.55)', 9); g.restore();
    txt(g, '駿午', 512, 624, 166, 'dela', '#fff', {skew:0.22, space:14, strokes:[['#08336a', 16]]});
    txt(g, '一日の終わりに駆け抜ける一杯', 500, 186, 30, 'dela', blue, {skew:0.22, max:470, strokes:[['#fff', 8]]});
    rr(g, 668, 424, 124, 52, 26, '#e8352d'); txt(g, 'ALC.6.5%', 730, 451, 27, 'dela', '#fff');
    // neck
    path(g, 'M0 792 L 696 792 L 696 980 L 0 980 Z', blue); path(g, 'M0 962 L 696 932 L 696 948 L 0 978 Z', '#fff');
    txt(g, '駿午', 348, 852, 96, 'dela', '#fff', {skew:0.22}); txt(g, 'SINCE 1949', 348, 918, 24, 'dela', '#bfe2ff', {space:4});
  },

  // ---- 未: a young maker, soft pastel and rounded letters ----
  sheep(g) {
    const cream = '#fff6dc', brown = '#7a5a46', pink = '#f2a7a0', mint = '#bfe3c6', blue = '#cfe8f5';
    rr(g, 214, 34, 596, 688, 150, cream, '#f0d9a8', 10);
    const win = new Path2D(); win.roundRect(256, 78, 512, 384, 120);
    clipped(g, win, () => {
      g.fillStyle = blue; g.fillRect(256, 78, 512, 384);
      for (const [x, y, s] of [[330, 150, 1], [690, 190, 0.8], [640, 112, 0.5]]) for (const [dx, dy, rad] of [[-30, 8, 22], [0, 0, 32], [32, 8, 24]]) el(g, x + dx*s, y + dy*s, rad*s, rad*s, '#fff');
      el(g, 380, 520, 290, 140, mint); el(g, 690, 530, 240, 130, '#a9d8b4');
      for (const [x, y] of [[304, 412], [360, 436], [668, 430], [722, 404]]) { for (let k = 0; k < 5; k++) el(g, x + Math.cos(k*1.256)*9, y + Math.sin(k*1.256)*9, 7, 7, '#fff'); el(g, x, y, 6, 6, '#f6c64f'); }
    });
    // fluffy sheep, facing front
    for (const x of [462, 540]) rr(g, x, 356, 24, 62, 12, brown);
    const puffs = [[420, 300, 52], [446, 244, 54], [504, 218, 58], [568, 234, 54], [608, 288, 52], [590, 346, 54], [530, 366, 56], [466, 362, 54], [426, 340, 44], [512, 296, 90]];
    for (const [x, y, rad] of puffs) el(g, x, y, rad + 7, rad + 7, brown);
    for (const [x, y, rad] of puffs) el(g, x, y, rad, rad, '#fffdf8');
    for (const s of [-1, 1]) { el(g, 512 + s*78, 280, 36, 18, '#f3d9c2', s*0.45); ring(g, 512 + s*78, 280, 0.1, 0.1, brown, 1); el(g, 512 + s*80, 282, 22, 9, pink, s*0.45); }
    rr(g, 448, 244, 128, 124, 60, '#f8e2cc', brown, 6);
    for (const [x, y, rad] of [[482, 240, 26], [514, 228, 30], [546, 240, 26]]) { el(g, x, y, rad, rad, '#fffdf8'); }
    path(g, 'M456 244 c -4 -22 24 -34 36 -16 c 4 -26 42 -26 44 -2 c 18 -14 40 2 32 22', null, brown, 5);
    for (const s of [-1, 1]) { path(g, `M${512+s*20} 298 q ${s*12} -15 ${s*26} 0`, null, brown, 7); el(g, 512 + s*42, 322, 15, 10, pink); }
    el(g, 512, 320, 8, 6, brown); path(g, 'M498 336 q 7 11 14 0 q 7 11 14 0', null, brown, 5);
    txt(g, '白未', 512, 530, 150, 'round', brown, {weight:'800', space:18});
    rr(g, 344, 604, 336, 60, 30, pink); txt(g, '生ビール', 512, 636, 44, 'round', '#fff', {weight:'800', space:10});
    txt(g, 'しろひつじ　・　麦芽100%', 512, 690, 27, 'round', brown, {weight:'800'});
    // neck: a small round tag
    el(g, 348, 878, 92, 92, pink); ring(g, 348, 878, 80, 80, '#fff', 5);
    txt(g, '未', 348, 866, 74, 'round', '#fff', {weight:'800'}); txt(g, 'なま', 348, 930, 30, 'round', '#fff', {weight:'800'});
  },

  // ---- 申: a hot-spring country favourite, folk-craft print ----
  monkey(g) {
    const paper = '#ead9b0', indigo = '#24365a', verm = '#c4452a', ink = '#2b1b10', fur = '#8d6a4e', face = '#e8755c';
    path(g, 'M226 40 Q 512 22 800 46 Q 822 370 796 710 Q 510 728 228 706 Q 206 380 226 40 Z', paper, indigo, 16);
    for (let x = 262; x < 770; x += 42) for (const y of [68, 686]) path(g, `M${x} ${y-12} l 12 12 l -12 12 l -12 -12 Z`, indigo);
    const win = new Path2D(); win.rect(246, 96, 532, 424);
    clipped(g, win, () => {
      g.fillStyle = '#f4e8c8'; g.fillRect(246, 96, 532, 424); el(g, 690, 170, 44, 44, verm);
      path(g, 'M230 360 L 380 180 L 470 290 L 590 150 L 800 370 L 800 540 L 230 540 Z', '#5d7358', ink, 4);
      path(g, 'M230 420 Q 330 320 440 392 T 800 370 L 800 540 L 230 540 Z', '#8a9a5e', ink, 4);
      const r = rnd(5);
      for (let i = 0; i < 46; i++) { const left = i < 26, x = (left ? 250 : 652) + r()*(left ? 130 : 124), y = 104 + r()*(left ? 150 : 250)*(left ? 1 : 0.5) + (left ? 0 : 170);
        g.save(); g.translate(x, y); g.rotate(r()*TAU); const s = 0.7 + r()*0.7; g.scale(s, s);
        path(g, 'M0 -18 L 4 -6 L 16 -10 L 9 1 L 18 9 L 4 7 L 0 18 L -4 7 L -18 9 L -9 1 L -16 -10 L -4 -6 Z', r() < 0.6 ? verm : '#e0922c'); g.restore(); }
    });
    // hot spring and the macaque soaking in it
    path(g, 'M300 420 C 300 362 340 322 382 320 C 420 310 466 310 500 330 C 540 362 552 400 552 440 L 300 448 Z', fur, ink, 7);
    el(g, 366, 232, 30, 32, fur); ring(g, 366, 232, 30, 32, ink, 6); el(g, 366, 232, 14, 17, face);
    el(g, 508, 232, 30, 32, fur); ring(g, 508, 232, 30, 32, ink, 6); el(g, 508, 232, 14, 17, face);
    el(g, 437, 250, 82, 84, fur); ring(g, 437, 250, 82, 84, ink, 7);
    path(g, 'M437 210 C 414 186 376 204 382 244 C 372 274 390 316 437 318 C 484 316 502 274 492 244 C 498 204 460 186 437 210 Z', face, ink, 4);
    for (const s of [-1, 1]) { path(g, `M${437+s*40} 242 q ${-s*16} -14 ${-s*30} 0`, null, ink, 6); el(g, 437 + s*36, 274, 14, 9, '#d4503e'); }
    el(g, 429, 262, 4, 6, ink); el(g, 445, 262, 4, 6, ink); path(g, 'M410 284 Q 437 310 466 282', null, ink, 6);
    rr(g, 388, 160, 98, 30, 10, '#fdfaf0', ink, 4); path(g, 'M400 168 h 74', null, indigo, 4);
    // arm holding the sake cup
    path(g, 'M492 380 Q 556 408 586 350', null, ink, 42); path(g, 'M492 380 Q 556 408 586 350', null, fur, 30);
    path(g, 'M548 314 Q 594 360 642 312 Z', verm, ink, 5); el(g, 595, 312, 47, 10, '#e9c35a'); path(g, 'M584 352 h 22 l 4 12 h -30 Z', verm, ink, 4);
    el(g, 586, 348, 17, 14, face);
    path(g, 'M246 446 Q 300 424 360 440 T 500 438 T 640 436 T 778 444 L 778 520 L 246 520 Z', '#a9d3d8', ink, 4);
    for (const [x, y, w] of [[290, 470, 60], [420, 462, 90], [560, 484, 70], [680, 466, 56]]) path(g, `M${x} ${y} q ${w/4} -10 ${w/2} 0 t ${w/2} 0`, null, '#fff', 5);
    for (const [x, y, rad] of [[262, 508, 36], [330, 520, 28], [720, 516, 38], [660, 528, 24], [778, 500, 30]]) el(g, x, y, rad*1.3, rad*0.7, '#77726a');
    for (const x of [590, 660, 716]) path(g, `M${x} 420 q -26 -30 0 -56 q 24 -26 2 -54`, null, 'rgba(255,255,255,0.85)', 9);
    path(g, 'M246 96 h 532 v 424 h -532 Z', null, indigo, 7);
    txt(g, '山申ビール', 512, 586, 100, 'brush', ink, {max:530});
    txt(g, '湧水仕込ラガー　湯の里の味', 512, 650, 32, 'retro', indigo, {weight:'700', max:520});
    rr(g, 704, 112, 62, 130, 8, verm); vtxt(g, '湯元', 735, 146, 44, 'brush', paper);
    // neck
    path(g, 'M0 800 Q 348 788 696 800 L 696 950 Q 348 962 0 950 Z', verm);
    for (let x = 16; x < 696; x += 44) for (const y of [816, 934]) el(g, x, y, 7, 7, paper);
    txt(g, '山申', 348, 877, 90, 'brush', paper, {space:14});
  },

  // ---- 酉: a Kyushu maker, dawn and a proud cock ----
  rooster(g) {
    const navy = '#14224a', sun = '#ffb52e', orange = '#ef6a1f', red = '#d3261c', white = '#fffaf0';
    const shield = 'M222 40 L 802 40 L 802 430 C 802 592 668 674 512 728 C 356 674 222 592 222 430 Z';
    const p = path(g, shield, navy);
    clipped(g, p, () => {
      const s = g.createLinearGradient(0, 40, 0, 500); s.addColorStop(0, '#e8481c'); s.addColorStop(1, sun); g.fillStyle = s; g.fillRect(200, 40, 640, 440);
      rays(g, 512, 470, 18, 620, 'rgba(255,226,140,0.45)'); el(g, 512, 470, 214, 214, '#ffd65a');
      path(g, 'M200 470 Q 300 424 390 462 Q 450 446 512 462 Q 640 420 840 468 L 840 760 L 200 760 Z', navy);
    });
    path(g, shield, null, white, 15); path(g, shield, null, navy, 5);
    // the rooster, crowing, facing right
    const out = '#3a1408';
    for (const [d, c] of [['M434 332 C 340 342 270 290 262 206 C 300 262 350 280 440 292 Z', '#10365c'], ['M448 300 C 380 280 330 220 342 140 C 372 204 414 232 476 262 Z', '#12503f'],
      ['M430 362 C 356 394 292 372 260 318 C 312 344 366 338 436 330 Z', '#12503f'], ['M462 282 C 428 232 418 180 446 122 C 452 184 480 220 508 250 Z', '#10365c']]) path(g, d, c, out, 4);
    for (const x of [498, 546]) { path(g, `M${x} 396 L ${x-6} 444`, null, out, 17); path(g, `M${x} 396 L ${x-6} 444`, null, sun, 10);
      path(g, `M${x-6} 444 l -24 14 M ${x-6} 444 l 6 18 M ${x-6} 444 l 28 12 M ${x-6} 432 l -20 -6`, null, out, 9); }
    path(g, 'M420 320 C 420 288 460 268 500 268 C 530 262 540 230 548 200 C 556 168 590 154 612 168 C 632 182 628 206 620 222 C 640 260 636 330 604 368 C 570 404 500 408 460 384 C 436 370 420 344 420 320 Z', white, out, 7);
    path(g, 'M548 210 C 540 250 510 272 500 280 C 540 290 540 300 532 322 C 560 310 566 320 562 342 C 590 320 616 300 624 262 C 620 240 612 222 620 208 C 596 224 566 222 548 210 Z', '#f08a24', out, 4);
    path(g, 'M456 318 C 500 300 560 320 566 350 C 540 380 480 378 456 318 Z', '#e8dcc0', out, 4);
    path(g, 'M476 338 q 36 8 72 6 M 488 356 q 30 6 56 2', null, out, 4);
    path(g, 'M560 168 C 536 150 548 124 570 138 C 568 108 598 104 598 130 C 614 106 640 124 624 144 C 642 140 646 164 620 172 C 606 160 584 158 560 168 Z', red, out, 5);
    path(g, 'M622 188 L 682 172 L 632 202 Z', sun, out, 5); path(g, 'M624 204 L 668 214 L 626 218 Z', sun, out, 5);
    path(g, 'M618 218 c 22 10 20 50 0 48 c -16 -2 -10 -34 0 -48 Z', red, out, 4);
    el(g, 598, 186, 9, 9, sun); el(g, 600, 186, 5, 5, out);
    txt(g, '暁酉', 512, 532, 142, 'antique', white, {space:20, strokes:[[red, 18], [navy, 5]]});
    txt(g, 'ピルスナー', 512, 632, 46, 'antique', sun, {space:12});
    txt(g, '明日への活力', 512, 92, 36, 'antique', white, {space:10, strokes:[[navy, 8]]});
    // neck
    path(g, 'M160 776 L 536 776 L 536 930 Q 440 966 348 988 Q 256 966 160 930 Z', navy, sun, 7);
    el(g, 348, 868, 56, 56, orange); txt(g, '酉', 348, 871, 76, 'antique', white);
    txt(g, 'HOPPY', 348, 952, 26, 'antique', sun, {space:5});
  },

  // ---- 戌: a railway group's house brand, honest and nostalgic ----
  dog(g) {
    const brick = '#a8462f', mortar = '#e3cdb4', cream = '#f6ead0', brown = '#4a2c1c', tan = '#d18a44';
    rr(g, 218, 36, 588, 684, 26, cream, brown, 10);
    const win = new Path2D(); win.roundRect(240, 58, 544, 430, 14);
    clipped(g, win, () => {
      g.fillStyle = mortar; g.fillRect(240, 58, 544, 430);
      const r = rnd(23);
      for (let row = 0; row < 14; row++) for (let col = -1; col < 8; col++) { g.fillStyle = ['#a8462f', '#9c3f2a', '#b35238', '#96402e'][(r()*4)|0]; g.fillRect(240 + col*80 + (row % 2)*40, 58 + row*31, 74, 26); }
      const lamp = g.createRadialGradient(314, 172, 8, 314, 172, 130); lamp.addColorStop(0, 'rgba(255,222,140,0.95)'); lamp.addColorStop(1, 'rgba(255,222,140,0)');
      g.fillStyle = lamp; g.fillRect(240, 58, 260, 250);
      g.fillStyle = '#8d8478'; g.fillRect(240, 436, 544, 52); for (let x = 250; x < 790; x += 62) path(g, `M${x} 436 l -14 52`, null, '#6d655c', 4);
    });
    // gas lamp
    g.fillStyle = '#22201e'; g.fillRect(306, 214, 16, 240); rr(g, 290, 440, 48, 22, 6, '#22201e');
    path(g, 'M286 142 L 342 142 L 330 208 L 298 208 Z', '#ffe7a0', '#22201e', 8); path(g, 'M278 142 L 314 108 L 350 142 Z M 314 142 V 208', '#22201e', '#22201e', 6);
    // shiba sitting, three-quarter view
    const line = '#5a3214', white = '#fdf6e6';
    path(g, 'M606 424 C 680 430 706 360 668 332 C 638 312 604 338 622 362 C 634 376 654 366 648 352', null, line, 46);
    path(g, 'M606 424 C 680 430 706 360 668 332 C 638 312 604 338 622 362 C 634 376 654 366 648 352', null, tan, 34);
    path(g, 'M458 270 C 452 320 436 380 446 452 L 628 456 C 656 400 624 320 566 270 Z', tan, line, 7);
    path(g, 'M474 280 C 464 330 468 380 492 418 C 520 440 552 420 556 380 C 560 340 546 300 540 276 Z', white);
    for (const x of [470, 524]) { rr(g, x, 362, 36, 100, 18, white, line, 6); path(g, `M${x+12} 446 v 14 M ${x+24} 446 v 14`, null, line, 3); }
    path(g, 'M574 456 C 556 420 576 372 614 368', null, line, 6); rr(g, 566, 434, 66, 28, 14, white, line, 6);
    path(g, 'M428 172 L 430 92 L 488 138 Z', tan, line, 7); path(g, 'M592 172 L 590 92 L 532 138 Z', tan, line, 7);
    path(g, 'M442 150 L 443 116 L 466 136 Z M 578 150 L 577 116 L 554 136 Z', '#8a4a20');
    path(g, 'M510 124 C 564 124 604 160 602 208 C 620 232 598 262 570 270 C 550 290 470 290 450 270 C 422 262 400 232 418 208 C 416 160 456 124 510 124 Z', tan, line, 7);
    path(g, 'M424 220 C 444 204 476 208 490 224 C 498 214 522 214 530 224 C 544 208 576 204 596 220 C 602 244 580 264 560 266 C 540 286 480 286 460 266 C 440 264 418 244 424 220 Z', white);
    el(g, 470, 166, 14, 10, white, -0.2); el(g, 550, 166, 14, 10, white, 0.2);
    for (const s of [-1, 1]) { el(g, 510 + s*40, 196, 9, 11, '#24140a'); el(g, 512 + s*40, 192, 3, 3, '#fff'); path(g, `M${510+s*58} 182 q ${-s*18} -12 ${-s*34} -2`, null, line, 6); }
    el(g, 510, 232, 18, 12, '#24140a'); path(g, 'M510 242 v 12 M 488 254 q 11 12 22 0 q 11 12 22 0', null, '#24140a', 5);
    path(g, 'M452 272 Q 510 300 568 272', null, '#b3261e', 18); el(g, 512, 300, 14, 14, '#e2b33c'); ring(g, 512, 300, 14, 14, line, 4);
    path(g, 'M240 58 h 544 v 430 h -544 Z', null, brown, 6);
    txt(g, '忠戌ラガー', 512, 562, 104, 'retro', brick, {weight:'700', max:524, strokes:[[brown, 8]]});
    g.fillStyle = brown; g.fillRect(262, 626, 500, 4);
    txt(g, '変わらないうまさ', 512, 662, 38, 'retro', brown, {weight:'700', space:8});
    txt(g, 'CHUKEN LAGER　東都興業', 512, 700, 23, 'retro', brick, {weight:'700', space:2});
    // neck
    rr(g, 0, 808, 696, 140, 0, brick); g.strokeStyle = mortar; g.lineWidth = 3;
    for (let y = 836; y < 948; y += 28) { path(g, `M0 ${y} H 696`, null, 'rgba(227,205,180,0.5)', 3); }
    rr(g, 214, 822, 268, 112, 14, cream, brown, 6); txt(g, '忠戌', 348, 880, 80, 'retro', brown, {weight:'700', space:8});
  },

  // ---- 亥: a stubborn old maker, strong and heavy ----
  boar(g) {
    const green = '#0f3b2a', gold = '#d3ab3f', cream = '#efe0b4', hide = '#6b4a30', dark = '#2a1a10';
    const oct = 'M318 30 L 706 30 L 822 150 L 822 600 L 706 724 L 318 724 L 202 600 L 202 150 Z';
    path(g, oct, green, gold, 18);
    path(g, 'M330 58 L 694 58 L 794 162 L 794 588 L 694 696 L 330 696 L 230 588 L 230 162 Z', null, gold, 4);
    txt(g, '猪突猛進', 512, 108, 54, 'reggae', gold, {space:14});
    el(g, 512, 304, 172, 160, gold); ring(g, 512, 304, 158, 146, green, 5);
    const disc = new Path2D(); disc.ellipse(512, 304, 154, 142, 0, 0, TAU);
    clipped(g, disc, () => {
      rays(g, 560, 290, 28, 300, '#e7c766');
      // boar head in profile, charging to the left
      const head = path(g, 'M362 356 C 352 338 362 318 380 318 C 410 306 432 280 452 256 C 470 228 492 214 512 212 C 510 184 528 160 556 150 C 554 176 566 194 578 204 C 610 208 650 232 700 250 L 700 470 L 540 470 C 530 420 512 396 488 386 C 452 392 420 388 398 376 C 380 378 366 370 362 356 Z', hide, dark, 7);
      clipped(g, head, () => { const r = rnd(31); for (let i = 0; i < 330; i++) { const x = 380 + r()*300, y = 190 + r()*260; path(g, `M${x} ${y} l ${16 + r()*14} ${6 + (y - 290)*0.09}`, null, r() < 0.7 ? dark : '#a87f55', 2.6); } });
      for (let i = 0; i < 11; i++) { const x = 566 + i*14, y = 204 + i*4.6; path(g, `M${x-10} ${y+6} L ${x+22} ${y-34 + i} L ${x+12} ${y+8} Z`, dark); }
      path(g, 'M534 196 C 532 180 540 170 550 164 C 550 180 556 192 562 200 Z', '#b9765c');
      path(g, 'M362 356 C 352 338 362 318 380 318 C 394 330 396 362 384 372 C 374 374 366 368 362 356 Z', '#c58b78', dark, 5);
      el(g, 372, 338, 4, 8, dark, 0.3); el(g, 374, 358, 4, 6, dark, -0.2);
      path(g, 'M386 368 C 420 364 450 368 486 352', null, dark, 7);
      path(g, 'M404 374 C 378 364 376 330 396 304 C 396 332 410 348 432 362 Z', '#fffaea', dark, 5);
      path(g, 'M448 368 C 436 350 440 330 456 316 C 456 336 466 348 476 356 Z', '#fffaea', dark, 4);
      path(g, 'M462 262 L 522 254 M 466 270 q 18 -14 40 -4', null, dark, 9); el(g, 486, 272, 10, 7, '#ffd34a'); el(g, 484, 273, 4, 6, dark);
    });
    txt(g, '猛亥', 512, 546, 176, 'reggae', cream, {space:18, strokes:[['#06180f', 18]]});
    rr(g, 318, 630, 388, 46, 6, gold); txt(g, '濃醇ラガー　ALC.7.5%', 512, 655, 30, 'reggae', green, {max:364});
    // neck
    path(g, 'M124 790 L 572 790 L 602 878 L 572 966 L 124 966 L 94 878 Z', green, gold, 9);
    txt(g, '猛亥', 348, 866, 86, 'reggae', gold, {space:10}); txt(g, '辛口にあらず', 348, 938, 28, 'reggae', cream);
  },
};

function drawLabel(g, kind) { g.save(); (LABELS[kind] ?? LABELS.sheep)(g); g.restore(); }
