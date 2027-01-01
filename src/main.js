'use strict';
const $ = s => document.querySelector(s);
const NSEC = 20000, MAXSUB = 96, MAXSEG = 600;
// ---- UI language: Japanese by default, English from the switch; the choice is kept on this machine ----
// Names of liquids, bottles, glasses and environments live here too, so the data tables hold only physics.
const STRINGS = {
  ja: {
    title: 'Pour — 流体シミュレーター', toggle: '⚙ パラメータ', autoPour: '▶ 自動で注ぐ', overflow: '溢れるまで注ぐ', hold: '長押しで注ぐ',
    pause: '一時停止', resume: '再開', reset: '最初から (R)', langSwitch: 'English',
    info1: '<b>ボトルをドラッグ</b>：持って移動（Shiftで前後）', info2: '<b>ボトル上でホイール／右ドラッグ</b>：傾ける',
    info3: '<b>Space長押し</b>：注ぐ（離すと戻る）　<b>W/S</b> 傾き　<b>A/D</b> 向き', info4: '<b>背景ドラッグ</b>：視点回転　<b>右ドラッグ</b>：平行移動　<b>ホイール</b>：ズーム',
    stats: '粒子 <span id="count">–</span>・<span id="fps">–</span> fps・実時間比 ×<span id="ratio">–</span>', still: '（静止）',
    errTitle: '表示できません', errHint: 'Chrome / Edge の最新版（またはWebGPUを有効にしたSafari・Firefox）で開いてください。',
    errNoGpu: 'このブラウザはWebGPUに対応していません。', errNoAdapter: 'WebGPUアダプタを取得できませんでした。',
    errHintNoAdapter: 'この端末のブラウザではWebGPUが制限されている可能性があります。別のブラウザか、PCで開いてください。',
    errLost: 'GPUデバイスが失われました: ', errLostTail: '（品質を下げて再読み込みしてください）',
    autoWith: '自動（%）', 'q.lite': '軽量', 'q.low': '標準', 'q.mid': '高精細', 'q.high': '最高精細',
    'qo.lite': '軽量（内蔵GPU・スマホ向け）', 'qo.low': '標準', 'qo.mid': '高精細（ゲーミングGPU向け）', 'qo.high': '最高精細（高性能GPU向け）',
    'sec.liquid': '液体', 'sec.vessel': '器（変更すると注ぎ直し）', 'sec.foam': '泡・炭酸', 'sec.look': '見た目',
    'sec.env': '環境・テーブル・照明', 'sec.scene': 'シーン（変更すると注ぎ直し）', 'sec.time': '時間',
    liquid: '種類', bottle: 'ボトル', glass: 'グラス', dew: '瓶の結露の量', none: 'なし', nu: '粘度', tension: '表面張力',
    friction: '壁・机の粘着', stiffness: '非圧縮性', neck: '注ぎの勢い', foam: '泡立ちやすさ', carbon: '炭酸', foamLife: '気泡の寿命',
    head: '泡の層の量', headLife: '泡の層の持ち', bsize: '気泡の大きさ', albedo: '液の色', turb: 'にごり', ior: '屈折率', metal: '金属光沢',
    beerLabel: 'ビールのラベル', bottleTint: 'ボトルの色', env: '環境', table: 'テーブル', exposure: '明るさ', lightPower: '直射光の強さ',
    lightAngle: '光の向き', lightElev: '光の高さ', caustic: '集光模様', dof: '背景ボケ', bloom: '光のにじみ', quality: '解像度',
    fill: 'ボトルの量', glassR: 'グラスの太さ', glassH: 'グラスの高さ', speed: '再生速度', gravity: '重力',
    'liquid.water': '水', 'liquid.sake': '日本酒', 'liquid.soap': '石鹸水', 'liquid.beer': 'ビール', 'liquid.cola': 'コーラ',
    'liquid.wine': '赤ワイン', 'liquid.juice': 'オレンジジュース', 'liquid.milk': '牛乳', 'liquid.oil': 'オリーブオイル',
    'liquid.honey': 'はちみつ', 'liquid.choco': '溶けたチョコ', 'liquid.mercury': '水銀（金属光沢）',
    'bottle.plain': 'スタンダード瓶', 'bottle.decanter': 'デキャンタ', 'bottle.beer': 'ビール小瓶', 'bottle.cola': 'コーラ瓶',
    'bottle.juice': 'ジュース瓶', 'bottle.milk': '牛乳瓶', 'bottle.tokkuri': '冷酒の徳利',
    'glass.tumbler': 'タンブラー', 'glass.pilsner': 'ビールグラス', 'glass.wine': 'ワイングラス', 'glass.masu': '枡＋冷酒グラス',
    'env.day': '昼の窓辺', 'env.sunset': '夕暮れ', 'env.bar': '夜のバー', 'env.studio': '白い撮影スタジオ',
    'table.0': 'オーク', 'table.1': 'ウォールナット', 'table.2': '白い大理石', 'table.3': '黒い御影石', 'table.4': '麻のクロス', 'table.5': 'ステンレス',
    'tint.clear': '透明', 'tint.green': '緑', 'tint.brown': '茶', 'tint.amber': 'ビール瓶の茶', 'tint.soda': '淡い緑', 'tint.blue': '青',
  },
  en: {
    title: 'Pour — Fluid Simulator', toggle: '⚙ Parameters', autoPour: '▶ Auto pour', overflow: 'Pour until it overflows', hold: 'Hold to pour',
    pause: 'Pause', resume: 'Resume', reset: 'Restart (R)', langSwitch: '日本語',
    info1: '<b>Drag the bottle</b>: move it (Shift for depth)', info2: '<b>Wheel or right-drag on the bottle</b>: tilt',
    info3: '<b>Hold Space</b>: pour (release to return)　<b>W/S</b> tilt　<b>A/D</b> turn', info4: '<b>Drag the background</b>: orbit　<b>Right-drag</b>: pan　<b>Wheel</b>: zoom',
    stats: 'Particles <span id="count">–</span> · <span id="fps">–</span> fps · real-time ×<span id="ratio">–</span>', still: ' (still)',
    errTitle: 'Cannot display this page', errHint: 'Please open it in the latest Chrome or Edge (or Safari / Firefox with WebGPU enabled).',
    errNoGpu: 'This browser does not support WebGPU.', errNoAdapter: 'Could not get a WebGPU adapter.',
    errHintNoAdapter: 'WebGPU may be restricted in this browser on your device. Please try another browser or open this page on a PC.',
    errLost: 'The GPU device was lost: ', errLostTail: ' (lower the resolution and reload)',
    autoWith: 'Auto (%)', 'q.lite': 'Light', 'q.low': 'Standard', 'q.mid': 'High', 'q.high': 'Highest',
    'qo.lite': 'Light (integrated GPU, phones)', 'qo.low': 'Standard', 'qo.mid': 'High (gaming GPU)', 'qo.high': 'Highest (high-end GPU)',
    'sec.liquid': 'Liquid', 'sec.vessel': 'Vessels (changing restarts the pour)', 'sec.foam': 'Foam & carbonation', 'sec.look': 'Look',
    'sec.env': 'Environment, table & light', 'sec.scene': 'Scene (changing restarts the pour)', 'sec.time': 'Time',
    liquid: 'Type', bottle: 'Bottle', glass: 'Glass', dew: 'Bottle condensation', none: 'None', nu: 'Viscosity', tension: 'Surface tension',
    friction: 'Stickiness to walls', stiffness: 'Incompressibility', neck: 'Pour speed', foam: 'Foaminess', carbon: 'Carbonation', foamLife: 'Bubble lifetime',
    head: 'Foam head amount', headLife: 'Foam head lifetime', bsize: 'Bubble size', albedo: 'Liquid color', turb: 'Cloudiness', ior: 'Refractive index', metal: 'Metallic sheen',
    beerLabel: 'Beer label', bottleTint: 'Bottle color', env: 'Environment', table: 'Table', exposure: 'Exposure', lightPower: 'Direct light',
    lightAngle: 'Light direction', lightElev: 'Light height', caustic: 'Caustics', dof: 'Background blur', bloom: 'Glow', quality: 'Resolution',
    fill: 'Bottle fill', glassR: 'Glass width', glassH: 'Glass height', speed: 'Playback speed', gravity: 'Gravity',
    'liquid.water': 'Water', 'liquid.sake': 'Sake', 'liquid.soap': 'Soapy water', 'liquid.beer': 'Beer', 'liquid.cola': 'Cola',
    'liquid.wine': 'Red wine', 'liquid.juice': 'Orange juice', 'liquid.milk': 'Milk', 'liquid.oil': 'Olive oil',
    'liquid.honey': 'Honey', 'liquid.choco': 'Melted chocolate', 'liquid.mercury': 'Mercury (metallic)',
    'bottle.plain': 'Standard bottle', 'bottle.decanter': 'Decanter', 'bottle.beer': 'Beer bottle', 'bottle.cola': 'Cola bottle',
    'bottle.juice': 'Juice bottle', 'bottle.milk': 'Milk bottle', 'bottle.tokkuri': 'Sake flask (tokkuri)',
    'glass.tumbler': 'Tumbler', 'glass.pilsner': 'Pilsner glass', 'glass.wine': 'Wine glass', 'glass.masu': 'Masu box & sake glass',
    'env.day': 'Daylight window', 'env.sunset': 'Sunset', 'env.bar': 'Night bar', 'env.studio': 'White studio',
    'table.0': 'Oak', 'table.1': 'Walnut', 'table.2': 'White marble', 'table.3': 'Black granite', 'table.4': 'Linen cloth', 'table.5': 'Stainless steel',
    'tint.clear': 'Clear', 'tint.green': 'Green', 'tint.brown': 'Brown', 'tint.amber': 'Beer brown', 'tint.soda': 'Pale green', 'tint.blue': 'Blue',
    'z.rat': 'Rat', 'z.ox': 'Ox', 'z.tiger': 'Tiger', 'z.hare': 'Rabbit', 'z.dragon': 'Dragon', 'z.snake': 'Snake', 'z.horse': 'Horse',
    'z.sheep': 'Sheep', 'z.monkey': 'Monkey', 'z.rooster': 'Rooster', 'z.dog': 'Dog', 'z.boar': 'Boar',
  },
};
let LANG = (() => { try { return localStorage.getItem('pour-lang') === 'en' ? 'en' : 'ja'; } catch (e) { return 'ja'; } })();
const tr = key => STRINGS[LANG][key] ?? STRINGS.ja[key] ?? key;

// ---- liquids ----  nu: kinematic viscosity (m^2/s)
const LIQUIDS = {
  water:  {nu:1e-6,  tension:0.6, friction:0.01, foam:0.1, carbon:0,  foamLife:0.1, bubbleLife:0.3, head:0, headLife:5, absorb:[9,3.5,2.2],    turb:0,   albedo:'#bcd8e0', bmax:0.005, metal:0, foamColor:'#f4f8fa', ior:1.333},
  sake:   {bottle:'tokkuri', vessel:'masu', fill:0.98, nu:1e-6, tension:0.6, friction:0.01, foam:0.07, carbon:0.06, foamLife:0.1, bubbleLife:0.3, head:0, headLife:5, absorb:[1.3,1.7,4.5], turb:0, albedo:'#ece6c8', bmax:0.0014, metal:0, foamColor:'#fbfaf2', ior:1.34},
  soap:   {nu:1.5e-6,tension:0.45, friction:0.02, foam:2.0, carbon:0,   foamLife:9,   bubbleLife:4,   head:0, headLife:5, absorb:[7,3.5,2.5],    turb:25,  albedo:'#cfe0e6', bmax:0.0095, metal:0, foamColor:'#f7fafc', ior:1.335},
  beer:   {bottle:'beer', vessel:'pilsner', dew:1, nu:2e-6,  tension:0.6, friction:0.02, foam:5.0, carbon:3.0, foamLife:14,  bubbleLife:1.5, head:1.0, headLife:240, absorb:[3,13,95],      turb:2,   albedo:'#e8b425', bmax:0.0095, metal:0, foamColor:'#fff3d6', ior:1.345},
  cola:   {bottle:'cola', dew:1, nu:1e-6, tension:0.6, friction:0.01, foam:0.45, carbon:1.4, foamLife:0.45, bubbleLife:1.2, head:0, headLife:5, absorb:[70,190,330],   turb:3,   albedo:'#3a1206', bmax:0.0028, metal:0, foamColor:'#d9b48c', ior:1.34},
  wine:   {bottle:'decanter', vessel:'wine', nu:1e-6, tension:0.6, friction:0.01, foam:0.08, carbon:0,   foamLife:0.3, bubbleLife:1.0, head:0, headLife:5, absorb:[25,230,180],   turb:2,   albedo:'#4a0412', bmax:0.002, metal:0, foamColor:'#d98a9a', ior:1.345},
  juice:  {bottle:'juice', dew:1, nu:1e-6, tension:0.6, friction:0.01, foam:0.08, carbon:0, foamLife:0.4, bubbleLife:1.2, head:0, headLife:5, absorb:[2,25,140], turb:380, albedo:'#f28f06', bmax:0.002, metal:0, foamColor:'#ffd58a', ior:1.35},
  milk:   {bottle:'milk', nu:3e-6,  tension:0.8, friction:0.03, foam:0.25, carbon:0,  foamLife:1.5, bubbleLife:1.2, head:0.15, headLife:45, absorb:[0.5,1,3],     turb:900, albedo:'#e9e5da', bmax:0.002, metal:0, foamColor:'#fffdf6', ior:1.35},
  oil:    {nu:2e-4, tension:0.8, friction:0.08, foam:0, carbon:0, foamLife:0.8, bubbleLife:1.0, head:0, headLife:5, absorb:[5,9,110],    turb:4,   albedo:'#a7a31a', bmax:0.0007, metal:0, foamColor:'#e6e08a', ior:1.47},
  honey:  {nu:4e-3,  tension:1.2, friction:0.45, foam:0,   carbon:0,   foamLife:4,   bubbleLife:4,   head:0, headLife:5, absorb:[6,40,240],     turb:14,  albedo:'#c97d04', bmax:0.002, metal:0, foamColor:'#ffd27a', ior:1.49},
  choco:  {nu:1.5e-3, tension:1.0, friction:0.4, foam:0, carbon:0,  foamLife:2,   bubbleLife:2,   head:0, headLife:5, absorb:[60,120,200],   turb:2000,albedo:'#43200d', bmax:0.002, metal:0, foamColor:'#8a5a3a', ior:1.47},
  mercury:{nu:3e-5, tension:1.0, friction:0.0, foam:0, carbon:0, foamLife:0.3, bubbleLife:0.3, head:0, headLife:5, absorb:[900,900,900],  turb:3000,albedo:'#d8dade', bmax:0.001, metal:1, foamColor:'#cccccc', ior:1.6},
};
const ENVS = {
  day:    {sky0:[0.11,0.095,0.085,0], sky1:[0.36,0.37,0.39], win:[2.6,2.75,3.0], box:[1.9,1.75,1.55], ceil:[1.4,1.4,1.4], sun:[1.0,0.93,0.83], power:1.4, el:0.82},
  sunset: {sky0:[0.08,0.045,0.035,0], sky1:[0.25,0.17,0.20], win:[3.6,1.5,0.55], box:[0.9,0.55,0.7], ceil:[0.45,0.3,0.25], sun:[1.0,0.52,0.20], power:1.7, el:0.52},
  bar:    {sky0:[0.014,0.010,0.009,1.6], sky1:[0.035,0.028,0.030], win:[0.22,0.32,0.55], box:[1.6,0.8,0.3], ceil:[2.2,1.5,0.8], sun:[1.0,0.72,0.42], power:2.2, el:0.95},
  studio: {sky0:[0.55,0.55,0.55,0], sky1:[0.8,0.81,0.83], win:[1.9,1.9,1.9], box:[2.2,2.2,2.2], ceil:[1.6,1.6,1.6], sun:[1.0,0.98,0.95], power:0.85, el:0.95},
};
const TABLES = ['0','1','2','3','4','5'];
const BOTTLE_TINTS = {clear:[0.012,0.006,0.008], green:[0.45,0.06,0.32], brown:[0.12,0.42,0.95], blue:[0.6,0.22,0.05], crystal:[0.004,0.0025,0.0025], milkglass:[0.018,0.008,0.012], reishu:[0.07,0.014,0.01], amber:[1.15,2.1,3.4], soda:[0.11,0.025,0.075]};
// lite is for integrated GPUs: a coarser grid, longer sub-steps, fewer pixels and no costly optics
const QUALITY = {lite:{dx:0.0065, c:2.4, cfl:0.32}, low:{dx:0.0045, c:2.6}, mid:{dx:0.0036, c:2.6}, high:{dx:0.0029, c:2.6, cfl:0.26}};

const P = Object.assign({liquid:'water', quality:'low', fill:0.85, speed:1, neck:0.45, gravity:9.81, stiffness:1,
  bottleTint:'clear', glassR:1, glassH:1, exposure:1.0, lightAngle:0.6, lightElev:0.82, lightPower:1.0, env:'day', table:'0', caustic:1.0, dof:0.5, bloom:0.6, bsize:1.0, vessel:'tumbler', bottle:'plain', dew:0, label:'sheep'}, structuredClone(LIQUIDS.water));
P.liquid = 'water';

const hex = h => [1,3,5].map(i => Math.pow(parseInt(h.slice(i,i+2),16)/255, 2.2));

// ---- foam head: a volume of foam in the glass, fed by what pours in ----
// pending: foam still to be created; n: foam particles alive or dead; cells: liquid particles seeded
const foam = {masu:0, pending:0, level:0, mark:0, thick:0, busy:false, n:0, inGlass:0, top:0, cur:0};
// the poured thread: the particles that left the mouth, travelling as one strand
const strm = {nodes:[], batch:1, consumed:false, copied:0, local:[0,0,0], last:-9, q:0, into:0, hit:[0,0], hitSpeed:0, count:0};
// how thick the liquid behaves, 0 (watery) .. 1 (honey)
const thickness01 = () => clamp(Math.log10(P.nu/1e-5)/Math.log10(4e-3/1e-5), 0, 1);
const flowParams = () => { const s = thickness01(); return {dragB:10 + 100*Math.pow(s,1.6), dragG:0.25 + 1.25*Math.min(1, s*8) + 40*s*s, stick:s*s*(3-2*s), streamK:40*s*s*s}; };
const thick = () => thickness01() > 0.45;   // only such a liquid draws out into a thread
const HEAD_UNIT = 1.2, LITE_HEAD = 0.95;   // foam generated per 1.0 on the head slider
const lite = () => P.quality === 'lite';
let qualityChoice = 'auto', autoQuality = 'low';
const headOn = () => P.head >= 0.5 && P.vessel !== 'masu';   // only a drink with a real head grows the foam fluid
// radius of the glass wall at height y (the profile widens upwards from point 2 on)
const wallRad = y => { const g = glassPts(); let r = g[1][0];
  for (let i=1;i<g.length-1;i++) { const [r0,y0] = g[i], [r1,y1] = g[i+1]; if (y >= y0) r = r0 + (r1-r0)*clamp((y-y0)/Math.max(1e-5, y1-y0),0,1); }
  return r; };
const innerRad = y => wallRad(y) - 0.0011;
let MAXFOAM = 11000;   // sized per quality so that a full head always fits
const foamVol = () => (0.65*dx)**3;   // volume carried by one foam particle
function resetFoam() {
  Object.assign(foam, {masu:0, pending:0, level:0, mark:0, thick:0, n:0, inGlass:0, top:0, cur:0});
  Object.assign(strm, {nodes:[], batch:1, consumed:false, copied:0, last:-9, q:0, into:0, count:0});
  bubs.length = 0;
}
const toWorld = l => { const B = basis(bottle.tilt, bottle.yaw); return [0,1,2].map(a => bottle.pos[a] + B.x[a]*l[0] + B.y[a]*l[1] + B.z[a]*l[2]); };
// one batch of particles has left the mouth: it becomes a node of the thread
function readStream(u, batch, when) {
  const i = new Int32Array(u.buffer, u.byteOffset, u.length), n = u[68];
  const dtq = Math.max(1/90, when - (strm.qTime ?? when - 1/60)); strm.qTime = when;
  const V = n*(dx/2)**3;
  strm.q += (V/dtq - strm.q)*Math.min(1, dtq/(0.08 + 0.45*thickness01()));
  if (!n) return;
  const local = [i[72]/n/1e5, i[73]/n/1e5, i[74]/n/1e5];
  strm.local = simTime - strm.last > 0.2 ? local : strm.local.map((a,c) => a + (local[c]-a)*0.25);
  // where this part of the stream will land
  let lp = toWorld(strm.local), lv = [i[69]/n/1000, i[70]/n/1000, i[71]/n/1000];
  { const stop = Math.max(foam.level + foam.thick*0.7, glassFloor()+0.004);
    for (let k=0;k<120 && lp[1] > stop;k++) { lv[1] -= P.gravity/120; lp = add(lp, mul(lv, 1/120)); }
    strm.land = [lp[0], lp[2]]; strm.landT = simTime; }
  if (!thick()) {
    const p = lp, v = lv;
    if (Math.hypot(p[0],p[2]) < innerRad(p[1])) { strm.into = 0.2; strm.hit = [p[0],p[2]]; strm.hitSpeed = Math.hypot(...v); }
    strm.last = simTime; return;
  }
  const node = {id:batch, p:toWorld(strm.local), v:[i[69]/n/1000, i[70]/n/1000, i[71]/n/1000], V, t:when, dead:false, link:false};
  const prev = strm.nodes[strm.nodes.length-1];
  node.link = !!prev && when - prev.t < 1.5 && Math.hypot(...sub(prev.p, node.p)) < 0.3;
  strm.nodes.push(node); strm.last = simTime;
}
function releaseNode(a) {
  a.dead = true;
  device.queue.writeBuffer(buf.rel, a.id*32, new Float32Array([...a.p, 1, ...a.v, 0]));
}
function stepStream(dt) {
  if (dt <= 0) return;
  const g = P.gravity, drag = Math.exp(-dt*flowParams().streamK), rim = glassTop(), N = strm.nodes;
  const pull = Math.min(0.45, dt*(2 + 16*thickness01()));
  strm.into -= dt;
  if (N[0]) N[0].link = false;
  // neighbours share their speed: a strand resists being torn apart
  for (let i=1;i<N.length-1;i++) { const a=N[i-1], b=N[i], c=N[i+1];
    if (!a.dead && !b.dead && !c.dead && b.link && c.link) b.v = b.v.map((v,k) => v + ((a.v[k]+c.v[k])/2 - v)*pull); }
  for (const a of N) {
    if (a.dead) continue;
    a.v[1] -= g*dt; a.v = mul(a.v, drag);
    const p = add(a.p, mul(a.v, dt)), rr = Math.hypot(p[0],p[2]), R = innerRad(p[1]);
    let hit = p[1] < 0.0015 || simTime - a.t > 14;
    if (p[1] < rim && rr < R + 0.004) {
      if (rr < R) {
        const surf = Math.max(foam.level + foam.thick*0.7, glassFloor() + 0.003);
        if (p[1] < surf) { hit = true; p[1] = surf; strm.into = 0.2; strm.hit = [p[0], p[2]]; strm.hitSpeed = Math.hypot(...a.v); }
        else if (rr > R - 0.0022) hit = true;
      } else hit = true;
    }
    // a strand that was already inside cannot pass through the wall: it lands on the inner face and runs down it
    if (hit && a.p[1] < rim && Math.hypot(a.p[0],a.p[2]) < innerRad(a.p[1])) {
      const lim = innerRad(p[1]) - 0.0035, r2 = Math.hypot(p[0],p[2]);
      if (r2 > lim) { const nx = p[0]/r2, nz = p[2]/r2, vr = Math.max(0, a.v[0]*nx + a.v[2]*nz);
        p[0] = nx*lim; p[2] = nz*lim; a.v = [a.v[0]-nx*vr, a.v[1], a.v[2]-nz*vr]; }
    }
    a.p = p; a.p[1] = Math.max(a.p[1], 0.001);
    if (hit) releaseNode(a);
  }
  // a delivered node is kept only while the strand above it still reaches down to it
  for (let i=N.length-1;i>=0;i--) { const next = N[i+1]; if (N[i].dead && (!next || next.dead || !next.link)) N.splice(i,1); }
  if (strm.test) Object.assign(strm, strm.test); // test hook only
}
// radii follow the volume each stretch carries: the further it is drawn out, the thinner
function writeStream() {
  const N = strm.nodes, data = new Float32Array(MAXSEG*8); let n = 0;
  if (N[0]) N[0].link = false; // nothing above the first node to hang from
  const seg = (p,rp,q,rq) => { if (n < MAXSEG) data.set([...p, rp, ...q, rq], n++*8); };
  const rad = N.map((a,i) => {
    const up = N[i+1]?.link ? Math.hypot(...sub(N[i+1].p, a.p)) : 0, down = a.link ? Math.hypot(...sub(a.p, N[i-1].p)) : 0;
    const L = (up && down) ? (up+down)/2 : Math.max(up, down, 0.006);
    return clamp(Math.sqrt(a.V/(Math.PI*Math.max(L, 0.0025))), 0.0013, 0.0056);
  });
  for (let it=0;it<8;it++) for (let i=1;i<N.length-1;i++) if (N[i].link && N[i+1].link) rad[i] = (rad[i-1] + 2*rad[i] + rad[i+1])/4;
  for (let i=0;i<N.length;i++) {
    const a = N[i];
    // the leading end of a strand gathers into a drop
    if (!a.dead && !a.link) { const bead = Math.max(rad[i], Math.min(0.0034, Math.cbrt(a.V*0.24))); seg(a.p, bead, add(a.p, [0,1e-5,0]), bead); }
    const b = N[i+1];
    if (!b || !b.link || b.dead || Math.hypot(...sub(a.p,b.p)) > 0.3) continue;
    const p0 = a.link ? N[i-1].p : a.p, p3 = N[i+2]?.link ? N[i+2].p : b.p;
    const cr = t => [0,1,2].map(k => 0.5*(2*a.p[k] + (b.p[k]-p0[k])*t + (2*p0[k]-5*a.p[k]+4*b.p[k]-p3[k])*t*t + (3*a.p[k]-p0[k]-3*b.p[k]+p3[k])*t*t*t));
    let prev = a.p, pr = rad[i];
    for (let s=1;s<=3;s++) { const t=s/3, q = cr(t), qr = rad[i] + (rad[i+1]-rad[i])*t; seg(prev, pr, q, qr); prev = q; pr = qr; }
  }
  // still flowing: the strand is rooted at the lip
  const top = N[N.length-1];
  if (top && !top.dead && simTime - strm.last < 1.2 && bottle.tilt > 0.5) {
    // the strand does not stick out of the lump at the lip: the lump is drawn out into it
    const lip = toWorld(strm.local), r0 = rad[N.length-1];
    const into = add(lip, mul(norm(sub(lip, top.p)), 0.003));   // starts inside the lump
    const span = Math.max(1e-4, Math.hypot(...sub(top.p, into))), dir = mul(sub(top.p, into), 1/span);
    const R0 = Math.max(r0, 0.0062), reach = Math.min(0.024, span);
    const at = u => add(into, mul(dir, u)), wide = u => r0 + (R0 - r0)*Math.pow(Math.max(0, 1 - u/reach), 2.2);
    for (let k=0;k<8;k++) { const u0 = reach*k/8, u1 = reach*(k+1)/8; seg(at(u0), wide(u0), at(u1), wide(u1)); }
    if (span > reach) seg(at(reach), r0, top.p, r0);
  }
  strm.count = n;
  if (n) device.queue.writeBuffer(buf.strm, 0, data, 0, n*8);
}
// liquid level from the height histogram: the thin falling stream never fills a whole cross-section
function readLevel(u) {
  const BIN = 0.0025, pv = (dx/2)**3;
  const need = k => Math.PI*innerRad((k+0.5)*BIN)**2*BIN/pv;
  const floor = glassFloor(), k0 = Math.floor((floor + 0.004)/BIN);
  let k = k0, level = 0;
  while (k < k0+4 && u[4+k] <= 0.45*need(k)) k++;   // a rounded bottom leaves the lowest layers thin
  const first = k;
  while (k < 62 && u[4+k] > 0.45*need(k)) k++;
  if (k > first) level = k*BIN + BIN*clamp(u[4+k]/need(k), 0, 1);
  else level = floor + 0.003 + BIN*clamp(u[4+k0]/need(k0), 0, 1);
  // lite, under a head: the coarse grid lets beer and foam interleave, so the layer test jumps about.
  // The beer surface is taken from how much beer there is instead.
  if (lite() && headOn()) {
    let left = u[1]*pv*1.06, y = floor;
    while (left > 0 && y < glassTop()) { const a = Math.PI*innerRad(y + 0.001)**2; left -= a*0.002; y += 0.002; }
    level = y + left/(Math.PI*innerRad(y)**2);
  }
  if (u[1] < 200) level = 0;
  // level of the pool in the masu: the highest layer that is filled right across (drops in flight do not count)
  foam.masu = 0;
  if (masuMode()) {
    const full = masuArea()*BIN/pv;
    let m = 3; while (m < 62 && u[76+m] > 0.5*full) m++;
    foam.masu = Math.max(MASU.f, m*BIN + BIN*clamp(u[76+m]/full, 0, 1));
  }
  return {level, n:u[1]};
}
function updateFoam(r, u) {
  foam.level += (r.level - foam.level)*0.15;
  const dn = r.n - foam.mark;
  if (dn > 0) {
    // the higher the pour, the harder the stream hits and the more it foams
    const speed = Math.sqrt(2*P.gravity*Math.max(0.01, bottle.pos[1]-foam.level));
    if (headOn() && idle < 3 && foam.level < glassTop()-0.007) foam.pending += dn*(dx/2)**3*P.head*HEAD_UNIT*(lite() ? LITE_HEAD : 1)*(0.33 + 0.04*Math.min(speed,1.9));
    foam.mark = r.n;
  } else if (dn < -0.03*foam.mark - 100) foam.mark = r.n;
  foam.inGlass = u[2];
  let k = 63; while (k > 0 && u[76+k] < 8) k--;
  foam.top = u[2] > 40 ? (k+0.7)*0.0025 : 0;
}
function stepFoam(dt) {
  foam.thick += ((foam.top > foam.level ? foam.top - foam.level : 0) - foam.thick)*Math.min(1, dt*6);
  if (!headOn()) { foam.pending = 0; return; }
  // carbonation reaching the surface does not burst: it joins the head
  const area = Math.PI*innerRad(foam.level)**2;
  if (foam.level > glassFloor()+0.01 && foam.level < glassTop()-0.007 && foam.inGlass*foamVol() < 0.36*area*foam.level) foam.pending += P.carbon*1.3e-7*dt;
}
// create foam particles at the interface between beer and head; pressure lifts the head from below
function spawnFoam(dt) {
  if (foam.level < glassFloor()+0.006) return;
  const pv = foamVol(), k = Math.min(Math.floor(foam.pending/pv), Math.ceil(dt*5000));
  if (k <= 0) return;
  foam.pending -= k*pv;
  const data = new Float32Array(k*20), R = innerRad(foam.level) - 0.004;
  for (let i=0;i<k;i++) {
    const a = Math.random()*6.283, r = Math.sqrt(Math.random())*R;
    const w = [Math.cos(a)*r, Math.min(foam.level + 0.003 + Math.random()*0.006, glassTop()+0.004), Math.sin(a)*r];
    data.set([(w[0]-origin[0])/dx, (w[1]-origin[1])/dx, (w[2]-origin[2])/dx, 8, 0,0,0,1, 0,0,0,0, 0,0,0,1, 0,0,0,1], i*20);
  }
  // foam slots form a ring behind the liquid: when it is full the oldest foam is recycled, so a head can always regrow
  const base = count - foam.n, first = Math.min(k, MAXFOAM - foam.cur);
  device.queue.writeBuffer(buf.particles, (base + foam.cur)*80, data, 0, first*20);
  if (k > first) device.queue.writeBuffer(buf.particles, base*80, data, first*20, (k-first)*20);
  foam.cur = (foam.cur + k) % MAXFOAM; foam.n = Math.min(MAXFOAM, foam.n + k); count = base + foam.n;
}

// ---- surface bubbles: packed, never overlapping; they press flat against each other, merge and burst ----
const MAXBUB = 200, bubs = [], dbg = {};
let bubAcc = 0, fizzAcc = 0;
function addBubble(o) { bubs.push(Object.assign({vx:0, vy:0, vz:0, age:0, prog:0, seed:Math.random(), kind:'raft'}, o)); }
function stepBubbles(dt) {
  const level = foam.level;
  if (headOn() || level < glassFloor() + 0.006) { bubs.length = 0; return; }
  const surf = Math.min(level + 0.0007, glassTop() - 0.001), R = innerRad(surf) - 0.0002, scale = P.bsize;
  const dwell = r => P.foamLife*(0.35 + 1.4*Math.random())*(r > 0.004 ? 0.7 : 1);
  // air dragged under by the falling stream: the harder it lands, the more and the larger
  if (strm.into > 0 && P.foam > 0) {
    const sp = Math.min(1.4, strm.hitSpeed), hard = P.foam < 0.35;   // thin clean liquids foam only under a hard splash
    bubAcc += dt*P.foam*Math.max(0, sp - (hard ? 0.5 : 0.25))*Math.min(90,strm.q*1e6)*1.5;
    while (bubAcc >= 1) {
      bubAcc -= 1;
      const r = (0.0004 + (P.bmax ?? 0.0095)*Math.pow(Math.random(), 5))*scale*Math.min(1.15, 0.5+sp*0.6);
      const a = Math.random()*6.283, d = Math.random()*0.012;
      const x = strm.hit[0] + Math.cos(a)*d, z = strm.hit[1] + Math.sin(a)*d;
      addBubble({x, z, y:Math.max(glassFloor()+0.003+r, surf - 0.004 - Math.random()*0.018), r, kind:'under', life:dwell(r)});
    }
  }
  // fizz arriving from below
  fizzAcc += P.carbon >= 0.5 ? dt*P.carbon*6 : 0;
  while (fizzAcc >= 1) {
    fizzAcc -= 1; const a = Math.random()*6.283, d = Math.sqrt(Math.random())*(R-0.002), r = Math.min(0.00045 + 0.0008*Math.random()**2, P.bmax ?? 1)*scale;
    addBubble({x:Math.cos(a)*d, z:Math.sin(a)*d, y:surf, r, life:dwell(r)*0.7});
  }
  const keep = b => { const wall = b.kind === 'under' ? innerRad(Math.min(b.y - b.r, surf)) - 0.0002 : R, lim = Math.max(0, wall - b.r*1.25 - 0.0008), d = Math.hypot(b.x,b.z); if (d > lim) { b.x *= lim/d; b.z *= lim/d; } };
  for (const b of bubs) {
    b.age += dt;
    if (b.kind === 'under') {
      b.vy = Math.min(b.vy + dt*1.2, 0.03 + 2.2*Math.sqrt(b.r)); b.y += b.vy*dt;
      b.x += Math.sin(b.age*23 + b.seed*40)*0.012*dt; b.z += Math.cos(b.age*19 + b.seed*60)*0.012*dt;
      if (b.y >= surf) { b.kind = 'raft'; b.y = surf; b.age = 0; }
    } else if (b.kind === 'raft') {
      b.y = surf; b.x += b.vx*dt; b.z += b.vz*dt; const damp = Math.exp(-dt*7); b.vx *= damp; b.vz *= damp;
      // drift with the meniscus towards the glass
      const d = Math.hypot(b.x,b.z); if (d > R*0.55) { b.vx += b.x/d*0.004*dt*8; b.vz += b.z/d*0.004*dt*8; }
      if (b.age > b.life) popBubble(b);
    } else if (b.kind === 'pop') { b.prog += dt/(0.05 + 7*b.r); b.y = surf; }
    else { b.vy -= P.gravity*dt; b.x += b.vx*dt; b.y += b.vy*dt; b.z += b.vz*dt;
      // droplets of a burst film never show up outside the glass
      if (b.y < surf - 0.001 || b.y > glassTop() || Math.hypot(b.x,b.z) > R - 0.0025) b.prog = 2; }
  }
  // films that touch: merge now and then, otherwise press together without passing through
  const live = bubs.filter(b => b.kind === 'raft' || b.kind === 'under');
  for (let it=0; it<4; it++) for (let i=0;i<live.length;i++) for (let j=i+1;j<live.length;j++) {
    const a = live[i], b = live[j]; if (a.gone || b.gone || a.kind !== b.kind) continue;
    let dx_ = b.x-a.x, dz = b.z-a.z, dy = a.kind === 'under' ? b.y-a.y : 0;
    const d = Math.hypot(dx_,dy,dz) || 1e-6, sum = a.r + b.r;
    if (d < sum*0.98 && it === 0 && a.kind === 'raft' && Math.random() < dt*0.35) {
      const big = a.r >= b.r ? a : b, small = big === a ? b : a, r = Math.min(Math.cbrt(a.r**3 + b.r**3), 0.0115*scale);
      const w = small.r**3/(a.r**3 + b.r**3);
      big.x += (small.x-big.x)*w; big.z += (small.z-big.z)*w; big.r = r; small.gone = true; continue;
    }
    // smaller than the larger one: it sits fully outside its centre, sharing a flat wall
    const rest = Math.max(sum*0.86, Math.max(a.r,b.r) + Math.min(a.r,b.r)*0.45);
    if (d < rest) {
      const push = (rest-d)*0.8, wa = b.r**2/(a.r**2+b.r**2), wb = 1-wa;
      a.x -= dx_/d*push*wa; a.z -= dz/d*push*wa; b.x += dx_/d*push*wb; b.z += dz/d*push*wb;
      if (a.kind === 'under') { a.y -= dy/d*push*wa; b.y += dy/d*push*wb; }
    } else if (it === 0 && a.kind === 'raft' && d < sum + 0.012) {
      const pull = (d < sum + 0.004 ? 0.03 : 0.012)*dt; a.vx += dx_/d*pull; a.vz += dz/d*pull; b.vx -= dx_/d*pull; b.vz -= dz/d*pull;
    }
  }
  for (const b of live) keep(b);
  // bounded cost: beyond the budget the smallest burst early
  let extra = bubs.filter(b => b.kind === 'raft').length - 130;
  if (extra > 0) for (const b of bubs.filter(b => b.kind === 'raft').sort((p,q)=>p.r-q.r)) { if (extra-- <= 0) break; b.gone = true; }
  for (let i=bubs.length-1;i>=0;i--) { const b = bubs[i]; if (b.gone || (b.kind==='pop' && b.prog >= 1) || (b.kind==='drop' && b.prog > 1)) bubs.splice(i,1); }
  if (bubs.length > MAXBUB) bubs.splice(0, bubs.length - MAXBUB);
}
// a bubble that bursts is simply gone
function popBubble(b) { b.gone = true; }
function writeBubbles() {
  const n = Math.min(bubs.length, MAXBUB); if (!n) return 0;
  const data = new Float32Array(n*32), KIND = {raft:0, under:1, pop:2, drop:3};
  const domes = bubs.filter(b => b.kind === 'raft' || b.kind === 'pop');
  for (let i=0;i<n;i++) {
    const b = bubs[i], o = i*32; let near = [];
    if (b.kind === 'raft') near = domes.filter(q => q !== b && q.kind === 'raft' && Math.hypot(q.x-b.x, q.z-b.z) < q.r+b.r)
      .sort((p,q) => Math.hypot(p.x-b.x,p.z-b.z)-p.r - (Math.hypot(q.x-b.x,q.z-b.z)-q.r)).slice(0,6);
    data.set([b.x, b.y, b.z, b.r, KIND[b.kind], b.prog, b.seed, near.length], o);
    near.forEach((q,k) => data.set([q.x, q.y, q.z, q.r], o+8+k*4));
  }
  device.queue.writeBuffer(buf.bubs, 0, data);
  return n;
}

// ---- geometry ----
let BOTTLE_H = 0.205;   // height of the bottle in use
const bottleDef = () => BOTTLE_DEFS[P.bottle] ?? BOTTLE_DEFS.plain;
const bottlePts = () => bottleDef().mid;
const bottleHeight = () => bottlePts().at(-1)[1];
const bottleMaxR = () => Math.max(...bottlePts().map(p => p[0]));
const masuMode = () => P.vessel === 'masu';
const glassDef = () => GLASS_DEFS[P.vessel] ?? GLASS_DEFS.tumbler;
// the sliders stretch a glass about its floor; the masu set keeps its own size
const glassScale = () => masuMode() ? [1,1] : [P.glassR, P.glassH];
const scaled = pts => { const [r,h] = glassScale(), f = glassDef().mid[0][1]; return pts.map(([x,y]) => [x*r, y > f ? f + (y-f)*h : y]); };
const glassPts = () => scaled(glassDef().mid);
// lacquered masu: inner half width, outer half width, height, floor
const MASU = {a:0.042, b:0.0485, h:0.048, f:0.006};
// free surface of the pool: the box minus the glass standing in it
const masuArea = () => (2*MASU.a - 0.001)**2 - Math.PI*(wallRad(0.03) + Math.max(0.0021, 0.6*dx))**2;
const glassTop = () => glassPts().at(-1)[1];
const glassRad = () => glassPts().at(-1)[0];
const glassMaxR = () => Math.max(...glassPts().map(p => p[0]));
const glassFloor = () => glassPts()[0][1];

// ---- state ----
let device, ctx, format, pipelines = {}, buf = {}, tex = {}, bind = {};
let count = 0, dx, dims, origin, simTime = 0, frameNo = 0, substepBudget = 64, renderScale = 1.5, needsReset = true;
const cam = {yaw:0.18, pitch:0.30, dist:0.56, target:[-0.035,0.085,0]};
const home = () => ({pos:[-0.125, BOTTLE_H+0.001, 0], tilt:0, yaw:0});
const bottle = Object.assign(home(), {prevPos:null, prevTilt:0, prevYaw:0, vel:[0,0,0], wt:0, wy:0});
const goal = home();
let idle = 10, frozen = false, renderNo = 0, lightKey = '', auto = null, pouringKey = false, pourHold = 0;

const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

function basis(tilt, yaw) { // Ry(yaw) * Rz(-tilt)
  const c=Math.cos(tilt), s=Math.sin(tilt), cy=Math.cos(yaw), sy=Math.sin(yaw);
  return { x:[c*cy, -s, -c*sy], y:[s*cy, c, -s*sy], z:[sy, 0, cy] };
}
// keep the bottle out of the table and the glass by lifting it
function resolvePose(g) {
  const B = basis(g.tilt, g.yaw);
  let lift = 0;
  const pr = bottlePts(), samples = [[0,0.0]];
  // the hull, sampled densely along the profile
  for (let i=1;i<pr.length-1;i++) { const [r0,y0] = pr[i], [r1,y1] = pr[i+1], n = Math.max(1, Math.ceil((y1-y0)/0.0145));
    for (let k=0;k<=n;k++) samples.push([r0+(r1-r0)*k/n + 0.001, y0+(y1-y0)*k/n]); }
  samples.push([bottleMaxR(), 0.0]);
  for (const [r,h] of samples) for (let k=0;k<8;k++) {
    const a = k*Math.PI/4;
    const l = [r*Math.cos(a), h-BOTTLE_H, r*Math.sin(a)];
    const w = [0,1,2].map(i => g.pos[i] + B.x[i]*l[0] + B.y[i]*l[1] + B.z[i]*l[2]);
    lift = Math.max(lift, -w[1]);
    if (Math.hypot(w[0],w[2]) < glassMaxR()+0.004) lift = Math.max(lift, glassTop()+0.006 - w[1]);
    if (masuMode() && Math.abs(w[0]) < MASU.b+0.004 && Math.abs(w[2]) < MASU.b+0.004) lift = Math.max(lift, MASU.h+0.006 - w[1]);
  }
  g.pos[1] += lift;
  g.pos[0] = clamp(g.pos[0], -0.17, 0.11);
  // the whole bottle has to stay inside the simulated space, or its liquid would vanish
  const tail = g.pos[0] - B.y[0]*BOTTLE_H, tailZ = g.pos[2] - B.y[2]*BOTTLE_H;
  g.pos[0] += clamp(tail, -0.24 - Math.max(0, BOTTLE_H - 0.205), 0.135) - tail; g.pos[2] += clamp(tailZ, -0.092, 0.092) - tailZ; g.pos[1] = Math.min(g.pos[1], 0.32); g.pos[2] = clamp(g.pos[2], -0.09, 0.09);
}

// ---- which mode to start in ----
// A guess from what the browser says about the machine. The user's own choice always wins.
function pickQuality({vendor='', architecture='', description='', renderer='', fallback=false, ua='', uaMobile=false, touch=0}) {
  const all = `${description} ${renderer}`;
  if (fallback || /swiftshader|llvmpipe|basic render|software/i.test(all)) return 'lite';
  if (uaMobile || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'lite';
  const maker = s => /nvidia|geforce|quadro/i.test(s) ? 'nvidia' : /intel/i.test(s) ? 'intel' : /amd|radeon|ati /i.test(s) ? 'amd' : /apple/i.test(s) ? 'apple' : '';
  const v = vendor.toLowerCase() || maker(renderer);
  // WebGL may be running on another adapter than WebGPU (laptops with two GPUs): use its name only if the maker agrees
  const name = `${maker(renderer) === v ? renderer : ''} ${description}`;
  if (v === 'nvidia') {
    if (/\bMX\d{3}|GeForce (GT )?\d{3}M?X?\b|\bGT \d{3,4}\b/i.test(name)) return 'lite';
    return /RTX\s*(3080|3090|4080|4090|5080|5090)/i.test(name) && !/laptop/i.test(name) ? 'mid' : 'low';
  }
  if (v === 'intel') return /Arc\D{0,10}\b[AB][5-9]\d\d\b/i.test(name) || (!name.trim() && /hpg/i.test(architecture)) ? 'low' : 'lite';
  if (v === 'apple') return /M\d+ (Max|Ultra)/i.test(name) ? 'mid' : 'low';
  if (v === 'amd') {
    if (/RX\s*(6800|6900|6950|7900|9070)(?![0-9MS])/i.test(name)) return 'mid';
    return /RX\s*\d{4}|Radeon Pro/i.test(name) ? 'low' : 'lite';
  }
  return 'lite';   // phone-class or unknown GPUs
}
function glRenderer() {
  try {
    const gl = document.createElement('canvas').getContext('webgl', {powerPreference:'high-performance'}); if (!gl) return '';
    const x = gl.getExtension('WEBGL_debug_renderer_info');
    const s = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return s;
  } catch (e) { return ''; }
}
function autoSelect(adapter) {
  const i = adapter.info ?? {};
  const q = pickQuality({vendor:i.vendor, architecture:i.architecture, description:i.description, renderer:glRenderer(),
    fallback:!!(adapter.isFallbackAdapter || i.isFallbackAdapter), ua:navigator.userAgent, uaMobile:!!navigator.userAgentData?.mobile, touch:navigator.maxTouchPoints});
  autoQuality = q;
  const o = document.querySelector('option[value="auto"]'); if (o) o.textContent = autoLabel();
  if (qualityChoice === 'auto' && !window.__TEST) P.quality = q;
}

async function init() {
  if (!navigator.gpu) throw new Error(tr('errNoGpu'));
  const adapter = await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
  if (!adapter) throw Object.assign(new Error(tr('errNoAdapter')), {hint:'errHintNoAdapter'});
  autoSelect(adapter);
  device = await adapter.requestDevice();
  device.lost.then(i => fail(tr('errLost')+i.message+tr('errLostTail')));
  device.addEventListener('uncapturederror', e => { console.error(e.error.message); window.__err = e.error.message; });
  ctx = $('#c').getContext('webgpu');
  format = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({device, format, alphaMode:'opaque'});

  const simMod = device.createShaderModule({code: SIM_WGSL});
  const renMod = device.createShaderModule({code: RENDER_WGSL});
  for (const m of [simMod, renMod]) {
    const info = await m.getCompilationInfo();
    const errs = info.messages.filter(x=>x.type==='error');
    if (errs.length) throw new Error(errs.map(e=>`L${e.lineNum}: ${e.message}`).join('\n'));
  }
  const C = GPUShaderStage.COMPUTE;
  const simLayout = device.createBindGroupLayout({entries:[
    {binding:0, visibility:C, buffer:{type:'uniform', hasDynamicOffset:true}},
    {binding:1, visibility:C, buffer:{type:'uniform'}},
    ...[2,3,4,5,6,7,9].map(b=>({binding:b, visibility:C, buffer:{type:'storage'}})),
  ]});
  // the indirect-dispatch buffer may not be bound while it is being consumed, so it gets its own layout
  pipelines.blockLayout = device.createBindGroupLayout({entries:[
    {binding:0, visibility:C, buffer:{type:'uniform', hasDynamicOffset:true}},
    {binding:7, visibility:C, buffer:{type:'storage'}}, {binding:8, visibility:C, buffer:{type:'storage'}},
  ]});
  pipelines.compact = await device.createComputePipelineAsync({layout:device.createPipelineLayout({bindGroupLayouts:[pipelines.blockLayout]}), compute:{module:simMod, entryPoint:'compact'}});
  pipelines.simLayout = simLayout;
  const pl = device.createPipelineLayout({bindGroupLayouts:[simLayout]});
  for (const e of ['markBlocks','stats','p2gMass','p2g','gridUpdate','g2p','secondary'])
    pipelines[e] = await device.createComputePipelineAsync({layout:pl, compute:{module:simMod, entryPoint:e}});

  const rp = (vs, fs, targets, extra={}) => device.createRenderPipelineAsync(Object.assign({layout:'auto',
    vertex:{module:renMod, entryPoint:vs}, fragment:{module:renMod, entryPoint:fs, targets},
    primitive:{topology:'triangle-list'}}, extra));
  const addBlend = {color:{srcFactor:'one',dstFactor:'one'}, alpha:{srcFactor:'one',dstFactor:'one'}};
  const alphaBlend = {color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'}, alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}};
  const ds = {format:'depth32float', depthWriteEnabled:true, depthCompare:'less'};
  pipelines.depth = await rp('vsP','fsDepth',[{format:'r32float'}],{depthStencil:ds});
  pipelines.thick = await rp('vsT','fsThick',[{format:'r16float', blend:addBlend}]);
  const premul = {color:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}, alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}};
  pipelines.foam = await rp('vsF','fsFoam',[{format:'rgba16float', blend:premul},{format:'r32float'}],{depthStencil:ds});
  pipelines.bright = await rp('vsFull','fsBright',[{format:'rgba16float'}]);
  pipelines.blurx = await rp('vsFull','fsBlurX',[{format:'rgba16float'}]);
  pipelines.blury = await rp('vsFull','fsBlurY',[{format:'rgba16float'}]);
  pipelines.sdepth = await rp('vsS','fsSDepth',[{format:'r32float'}],{depthStencil:ds});
  pipelines.sthick = await rp('vsS','fsSThick',[{format:'r16float', blend:addBlend}]);
  pipelines.fdepth = await rp('vsFm','fsDepth',[{format:'r32float'}],{depthStencil:ds});
  pipelines.fthick = await rp('vsFm','fsFmThick',[{format:'r16float', blend:addBlend}]);
  pipelines.bubble = await rp('vsB','fsB',[{format:'rgba16float', blend:premul},{format:'r32float'}],{depthStencil:ds});
  pipelines.lfront = await rp('vsL','fsLFront',[{format:'r32float'}],{depthStencil:ds});
  pipelines.lback = await rp('vsL','fsLBack',[{format:'r32float'}],{depthStencil:{format:'depth32float', depthWriteEnabled:true, depthCompare:'greater'}});
  pipelines.smoothL = await rp('vsFull','fsSmoothL',[{format:'r32float'}]);
  pipelines.photon = await rp('vsPhoton','fsPhoton',[{format:'rgba16float', blend:addBlend}]);
  pipelines.post = await rp('vsFull','fsPost',[{format}]);
  pipelines.smooth = await rp('vsFull','fsSmooth',[{format:'r32float'}]);
  pipelines.main = await rp('vsFull','fsMain',[{format:'rgba16float'}]);
  pipelines.mainDew = await rp('vsFull','fsMain',[{format:'rgba16float'}], {fragment:{module:renMod, entryPoint:'fsMain', targets:[{format:'rgba16float'}], constants:{DEW:1}}});

  const U = GPUBufferUsage;
  buf.sub = device.createBuffer({size:256*MAXSUB, usage:U.UNIFORM|U.COPY_DST});
  buf.mesh = device.createBuffer({size:(MAXPROF*2*2+24*2+2)*16, usage:U.UNIFORM|U.COPY_DST});
  buf.shape = device.createBuffer({size:(8+8+2+8+2)*16, usage:U.UNIFORM|U.COPY_DST});
  buf.sec = device.createBuffer({size:NSEC*32, usage:U.STORAGE|U.COPY_DST|U.COPY_SRC});
  buf.head = device.createBuffer({size:576, usage:U.STORAGE|U.COPY_DST|U.COPY_SRC});
  buf.bubs = device.createBuffer({size:MAXBUB*128, usage:U.STORAGE|U.COPY_DST});
  buf.rel = device.createBuffer({size:256*32, usage:U.STORAGE|U.COPY_DST});
  buf.strm = device.createBuffer({size:MAXSEG*32, usage:U.STORAGE|U.COPY_DST});
  buf.read = device.createBuffer({size:576, usage:U.MAP_READ|U.COPY_DST});
  buf.args = device.createBuffer({size:12, usage:U.STORAGE|U.INDIRECT|U.COPY_DST});
  device.queue.writeBuffer(buf.args,0,new Uint32Array([0,1,1]));
  buf.R = device.createBuffer({size:592, usage:U.UNIFORM|U.COPY_DST});
  buf.dirX = device.createBuffer({size:16, usage:U.UNIFORM|U.COPY_DST});
  buf.dirY = device.createBuffer({size:16, usage:U.UNIFORM|U.COPY_DST});
  device.queue.writeBuffer(buf.dirX,0,new Float32Array([1,0,0,0]));
  device.queue.writeBuffer(buf.dirY,0,new Float32Array([0,1,0,0]));
  const lt = (w,h,format) => device.createTexture({size:[w,h], format, usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
  tex.lf = lt(384,384,'r32float'); tex.lf2 = lt(384,384,'r32float'); tex.lb = lt(384,384,'r32float'); tex.lb2 = lt(384,384,'r32float');
  tex.lz = lt(384,384,'depth32float'); tex.caus = lt(512,448,'rgba16float');
  tex.label = device.createTexture({size:[1024,1024], format:'rgba8unorm', mipLevelCount:5, usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
  tex.sampler = device.createSampler({magFilter:'linear', minFilter:'linear'});
}

let labelKind = '';
function paintLabel(kind) {
  labelKind = kind;
  for (let m=0;m<5;m++) { const n = 1024>>m, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d'); g.scale(n/1024, n/1024); drawLabel(g, kind);
    device.queue.copyExternalImageToTexture({source:c}, {texture:tex.label, mipLevel:m, premultipliedAlpha:true}, [n,n]); }
}

function writeShape() {
  const f = new Float32Array((8+8+2+8+2)*4);
  const put = (pts, off) => { for (let i=0;i<pts.length-1;i++) f.set([...pts[i], ...pts[i+1]], off+i*4); return pts.length-1; };
  const G = glassDef(), B = bottleDef(), [sr, sh] = glassScale();
  const ng = put(glassPts(), 0), nb = put(bottlePts(), 32);
  f.set([ng, nb, Math.max(0.0021, 0.6*dx), BOTTLE_H], 64);
  if (masuMode()) f.set([MASU.a, MASU.b, MASU.h, MASU.f], 68);
  const ns = put(scaled(G.shadow ?? G.mid), 72);
  const mg = meshData(profileOf(G, sr, sh)), mb = meshData(profileOf(B));
  f.set([Math.max(glassMaxR(), mg.rMax), ns, mb.rMax, glassFloor()], 104);
  f.set([...B.deep, 0, 0], 108);
  device.queue.writeBuffer(buf.shape, 0, f);
  const half = MAXPROF*8, tail = half*2 + 24*4*2;
  const m = new Float32Array(tail + 8);
  m.set(mg.data, 0); m.set(mb.data, half); m.set(mg.runs, half*2); m.set(mb.runs, half*2 + 96);
  m.set([mg.n, mg.nOut, mb.n, mb.nOut], tail); m.set([mg.rMax, mg.yMax, mb.rMax, mb.yMax], tail+4);
  device.queue.writeBuffer(buf.mesh, 0, m);
}

// fill the bottle cavity with a lattice of particles (half-cell spacing)
function seedParticles() {
  const halfT = Math.max(0.0021, 0.6*dx), margin = halfT + 0.25*dx, sp = dx*0.5;
  const bp = bottlePts(), rAt = y => { for (let i=1;i<bp.length-1;i++) { const [r0,y0]=bp[i],[r1,y1]=bp[i+1];
      if (y>=y0 && y<=y1 && y1>y0) return r0+(r1-r0)*(y-y0)/(y1-y0); } return 0.029; };
  const y0 = 0.004+margin, yMax = y0 + (BOTTLE_H-0.02-y0)*P.fill;
  const B = basis(bottle.tilt, bottle.yaw);
  const pts = [];
  // start in hydrostatic equilibrium, otherwise the column collapses and bounces out of the neck
  const c = QUALITY[P.quality].c*Math.sqrt(P.stiffness);
  const ratio = y => Math.cbrt(1 + 3*P.gravity*Math.max(0,yMax-y)/(c*c));
  for (let y=y0; y<yMax; y+=sp/ratio(y)) {
    const R = rAt(y)-margin, n = Math.floor(R/sp);
    for (let i=-n;i<=n;i++) for (let k=-n;k<=n;k++) {
      const x=i*sp, z=k*sp; if (x*x+z*z > R*R) continue;
      const l=[x+(Math.random()-0.5)*sp*0.15, y-BOTTLE_H, z+(Math.random()-0.5)*sp*0.15];
      pts.push([...[0,1,2].map(a => bottle.pos[a]+B.x[a]*l[0]+B.y[a]*l[1]+B.z[a]*l[2]), 8*ratio(y)]);
    }
  }
  return pts;
}

function reset() {
  needsReset = false;
  const q = QUALITY[P.quality];
  dx = q.dx;
  BOTTLE_H = bottleHeight();
  const extra = Math.max(0, BOTTLE_H - 0.205);   // the longer bottle reaches further back when it lies flat
  origin = [-0.285 - extra, -2*dx, -0.13];
  // high enough for a bottle held upside down over the glass to run dry
  dims = [Math.ceil((0.465 + extra)/dx), Math.ceil(Math.max(0.37, glassTop() + 0.08 + BOTTLE_H)/dx), Math.ceil(0.26/dx)];
  if (P.crop) { origin = [P.crop[0], -2*dx, P.crop[1]]; dims = [Math.ceil(P.crop[2]/dx), Math.ceil(P.crop[3]/dx), Math.ceil(P.crop[4]/dx)]; }
  Object.assign(bottle, home(), {vel:[0,0,0], wt:0, wy:0, soft:null}); Object.assign(goal, home()); auto = null; simTime = 0; idle = 10;
  resetFoam(); lightKey = '';
  MAXFOAM = Math.min(34000, Math.ceil(220e-6/foamVol()));
  bottle.prevPos = [...bottle.pos]; bottle.prevTilt = 0; bottle.prevYaw = 0;
  const pts = seedParticles();
  count = pts.length; foam.bottleN = count; foam.seeded = count;
  const data = new Float32Array(count*20);
  pts.forEach((w,i) => { data.set([(w[0]-origin[0])/dx, (w[1]-origin[1])/dx, (w[2]-origin[2])/dx, w[3], 0,0,0, 1], i*20); });
  for (const k of ['particles','grid','gv','blk']) buf[k]?.destroy();
  const U = GPUBufferUsage, cells = dims[0]*dims[1]*dims[2];
  buf.particles = device.createBuffer({size:(count+MAXFOAM)*80, usage:U.STORAGE|U.COPY_DST|U.COPY_SRC});
  buf.grid = device.createBuffer({size:cells*16, usage:U.STORAGE});
  buf.gv = device.createBuffer({size:cells*16, usage:U.STORAGE|U.COPY_DST});
  buf.blk = device.createBuffer({size:dims.map(d=>Math.ceil(d/4)).reduce((a,b)=>a*b)*8, usage:U.STORAGE});
  device.queue.writeBuffer(buf.particles, 0, data);
  device.queue.writeBuffer(buf.sec, 0, new Float32Array(NSEC*8));
  device.queue.writeBuffer(buf.rel, 0, new Float32Array(256*8));
  device.queue.writeBuffer(buf.head, 0, new Uint32Array(144));
  writeShape();
  bind.sim = device.createBindGroup({layout:pipelines.simLayout, entries:[
    {binding:0, resource:{buffer:buf.sub, size:256}},
    ...['shape','particles','grid','gv','sec','head','blk'].map((n,i)=>({binding:i+1, resource:{buffer:buf[n]}})),
    {binding:9, resource:{buffer:buf.rel}},
  ]});
  bind.blocks = device.createBindGroup({layout:pipelines.blockLayout, entries:[
    {binding:0, resource:{buffer:buf.sub, size:256}}, {binding:7, resource:{buffer:buf.blk}}, {binding:8, resource:{buffer:buf.args}},
  ]});
  bind.render = null;
  $('#count').textContent = count.toLocaleString();
}

function resize() {
  const c = $('#c');
  const scale = lite() ? 0.75 : Math.min(devicePixelRatio||1, renderScale);
  let w = Math.max(64, Math.floor(c.clientWidth*scale)), h = Math.max(64, Math.floor(c.clientHeight*scale));
  const cap = Math.min(1, Math.sqrt((lite() ? 0.45e6 : 2.2e6)/(w*h))); w = Math.floor(w*cap); h = Math.floor(h*cap);
  if (c.width === w && c.height === h && tex.depth) return;
  c.width = w; c.height = h;
  for (const k of ['fA','fB','fthick','depth','smoothA','smoothB','thick','foam','foamD','z','hdr','bloom','bloom2']) tex[k]?.destroy();
  const RA = GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING;
  const mk = (format, W=w, H=h) => device.createTexture({size:[W,H], format, usage:RA});
  tex.depth = mk('r32float'); tex.smoothA = mk('r32float'); tex.smoothB = mk('r32float');
  tex.thick = mk('r16float', Math.ceil(w/2), Math.ceil(h/2));
  tex.fA = mk('r32float'); tex.fB = mk('r32float'); tex.fthick = mk('r16float', Math.ceil(w/2), Math.ceil(h/2));
  tex.foam = mk('rgba16float'); tex.bloom = mk('rgba16float', Math.ceil(w/4), Math.ceil(h/4)); tex.hdr = mk('rgba16float'); tex.bloom2 = mk('rgba16float', Math.ceil(w/4), Math.ceil(h/4)); tex.foamD = mk('r32float'); tex.z = mk('depth32float');
  bind.render = null; lightKey = '';
}

function makeBindGroups() {
  const g = (pipe, entries) => device.createBindGroup({layout:pipe.getBindGroupLayout(0),
    entries:entries.map(([binding, r]) => ({binding, resource: r instanceof GPUBuffer ? {buffer:r} : r}))});
  const v = t => t.createView();
  bind.render = {
    depth: g(pipelines.depth, [[0,buf.R],[1,buf.particles]]),
    thick: g(pipelines.thick, [[0,buf.R],[1,buf.particles]]),
    fdepth: g(pipelines.fdepth, [[0,buf.R],[1,buf.particles]]),
    fthick: g(pipelines.fthick, [[0,buf.R],[1,buf.particles]]),
    fs0: g(pipelines.smooth, [[0,buf.R],[3,v(tex.fA)],[4,buf.dirX]]), fs1: g(pipelines.smooth, [[0,buf.R],[3,v(tex.fB)],[4,buf.dirY]]),
    bubble: g(pipelines.bubble, [[0,buf.R],[19,buf.bubs]]),
    sdepth: g(pipelines.sdepth, [[0,buf.R],[16,buf.strm]]),
    sthick: g(pipelines.sthick, [[0,buf.R],[16,buf.strm]]),
    lfront: g(pipelines.lfront, [[0,buf.R],[1,buf.particles]]),
    lback: g(pipelines.lback, [[0,buf.R],[1,buf.particles]]),
    lf0: g(pipelines.smoothL, [[3,v(tex.lf)],[4,buf.dirX]]), lf1: g(pipelines.smoothL, [[3,v(tex.lf2)],[4,buf.dirY]]),
    lb0: g(pipelines.smoothL, [[3,v(tex.lb)],[4,buf.dirX]]), lb1: g(pipelines.smoothL, [[3,v(tex.lb2)],[4,buf.dirY]]),
    photon: g(pipelines.photon, [[0,buf.R],[11,v(tex.lf)],[12,v(tex.lb)]]),
    foam: g(pipelines.foam, [[0,buf.R],[2,buf.sec]]),
    s0: g(pipelines.smooth, [[0,buf.R],[3,v(tex.depth)],[4,buf.dirX]]),
    s1: g(pipelines.smooth, [[0,buf.R],[3,v(tex.smoothA)],[4,buf.dirY]]),
    s2: g(pipelines.smooth, [[0,buf.R],[3,v(tex.smoothB)],[4,buf.dirX]]),
    main: g(pipelines.main, [[0,buf.R],[3,v(tex.smoothB)],[5,v(tex.thick)],[6,v(tex.foam)],[7,v(tex.foamD)],[8,v(tex.caus)],[9,tex.sampler],[10,buf.shape],[11,v(tex.lf)],[17,v(tex.fA)],[18,v(tex.fthick)],[20,v(tex.label)],[21,buf.mesh]]),
    mainDew: g(pipelines.mainDew, [[0,buf.R],[3,v(tex.smoothB)],[5,v(tex.thick)],[6,v(tex.foam)],[7,v(tex.foamD)],[8,v(tex.caus)],[9,tex.sampler],[10,buf.shape],[11,v(tex.lf)],[17,v(tex.fA)],[18,v(tex.fthick)],[20,v(tex.label)],[21,buf.mesh]]),
    bright: g(pipelines.bright, [[14,v(tex.hdr)]]),
    blurx: g(pipelines.blurx, [[9,tex.sampler],[15,v(tex.bloom)]]), blury: g(pipelines.blury, [[9,tex.sampler],[15,v(tex.bloom2)]]),
    post: g(pipelines.post, [[0,buf.R],[9,tex.sampler],[14,v(tex.hdr)],[15,v(tex.bloom)]]),
  };
}

// ---- simulation step ----
function subDt() {
  const c = QUALITY[P.quality].c*Math.sqrt(P.stiffness);
  let dt = (P.cfl||QUALITY[P.quality].cfl||0.3)*dx/c;
  const nuG = effNu()/(dx*dx);
  return Math.min(dt, 0.12/Math.max(nuG,1e-9));
}
const effNu = () => Math.min(P.nu, 6e-3);

function updateBottle(dtF) {
  if (auto) runAuto(dtF);
  if (pouringKey) { pourHold += dtF; goal.tilt = Math.min(2.35, Math.max(goal.tilt, 1.1) + dtF*0.14); }
  resolvePose(goal);
  // ease into and out of motion: a jerked bottle makes the liquid slosh
  bottle.soft = bottle.soft ? add(bottle.soft, mul(sub(goal.pos, bottle.soft), 1-Math.exp(-dtF/0.12))) : [...bottle.pos];
  const d = sub(bottle.soft, bottle.pos), len = Math.hypot(...d);
  const want = len > 1e-6 ? mul(d, Math.min(0.3, Math.sqrt(0.9*len), 7*len)/len) : [0,0,0];
  const dv = sub(want, bottle.vel), dl = Math.hypot(...dv), amax = 0.55*dtF;
  bottle.vel = add(bottle.vel, mul(dv, dl > amax ? amax/dl : 1));
  bottle.pos = add(bottle.pos, mul(bottle.vel, dtF));
  if (Math.hypot(...sub(goal.pos,bottle.pos)) < 3e-4 && Math.hypot(...bottle.vel) < 0.01) { bottle.pos = [...goal.pos]; bottle.soft = [...goal.pos]; bottle.vel = [0,0,0]; }
  for (const [k,w] of [['tilt','wt'],['yaw','wy']]) {
    const e = goal[k] - bottle[k], target = Math.sign(e)*Math.min(1.7, Math.sqrt(7*Math.abs(e)), 8*Math.abs(e));
    bottle[w] += clamp(target - bottle[w], -5*dtF, 5*dtF);
    bottle[k] += bottle[w]*dtF;
    if (Math.abs(e) < 2e-3 && Math.abs(bottle[w]) < 0.05) { bottle[k] = goal[k]; bottle[w] = 0; }
  }
}

// The pour is steered rather than scripted, so that it suits any pairing of bottle and glass: the tilt follows
// the flow wanted for the size of the glass, the mouth follows where the stream actually lands.
const glassCapacity = () => { let V = 0; const f = glassFloor(), t = glassTop(); for (let k=0;k<24;k++) V += Math.PI*innerRad(f + (t-f)*(k+0.5)/24)**2*(t-f)/24; return V; };
function runAuto(dtF) {
  auto.t += dtF; const t = auto.t, top = glassTop(), th = thickness01(), thickOne = th > 0.45;
  const all = auto.over;             // pour until the bottle is empty
  const maxTilt = all ? 3.08 : 2.35;
  auto.stop ??= t > (all || auto.brim ? 420 : 45 + 25*th) ? t : undefined;
  const end = auto.stop === undefined ? -1 : t - auto.stop;   // end > 0: putting the bottle back
  const sm = (a,b) => { const x = clamp((t-a)/(b-a),0,1); return x*x*(3-2*x); };
  if (t < 0.45) { goal.pos = [-0.125, BOTTLE_H+0.001+sm(0,0.4)*0.03, 0]; goal.tilt = 0; }
  else if (end <= 0) {
    goal.yaw = 0;
    auto.tl ??= 1.0;
    if (t < 1.9) goal.tilt = sm(0.8,1.9)*1.0;
    else {
      if (!auto.phase) {
        const q = simTime - strm.last < 0.3 ? strm.q : 0;
        let rate;
        if (thickOne) rate = auto.tl < 1.55 ? 0.35 : 0.12;
        else {
          const want = clamp(glassCapacity()/6.5, 22e-6, 55e-6), e = clamp((want - q)/want, -1, 1);
          rate = q < 2e-6 ? 0.4 : e*(e < 0 ? 0.5 : 0.22);
        }
        auto.tl = clamp(auto.tl + rate*dtF, 0.9, maxTilt);
        goal.tilt = auto.tl;
      }
      if (auto.brim) fillToBrim(dtF);
      else if (!all && headOn()) fillHead(dtF);
      // run dry? (a thick liquid needs a long while to let go of the last of itself)
      const left = foam.bottleN, n0 = foam.seeded;
      auto.dry = left <= Math.max(8, n0*0.0015) ? (auto.dry ?? 0) + dtF : 0;
      if (auto.dry > 1.2) auto.stop = t;
      if (auto.lastLeft === undefined || left < auto.lastLeft - Math.max(2, n0*0.0006) || auto.tl < maxTilt - 0.03) { auto.lastLeft = left; auto.stuckAt = t; }
      else if (t - auto.stuckAt > (thickOne ? 30 : 8)) auto.stop = t;
    }
  }
  // stand the bottle up where it is first, so the tail of the stream still lands in the glass
  if (end > 0) { // eased over 2.4 s: a quick flick throws what is left in the neck over the glass
    auto.peak ??= bottle.tilt;
    const x = clamp(end/2.4, 0, 1); goal.tilt = auto.peak*(1 - x*x*(3-2*x));
  }
  if (t >= 0.45) {
    // aim: watch where the stream comes down and shift the bottle until that is the middle of the glass
    if (end <= 0 && strm.land && simTime - strm.landT < 0.3)
      auto.aim = clamp((auto.aim ?? 0) + (-0.003 - strm.land[0])*Math.min(1, dtF*1.6), -0.04, 0.035);
    // the mouth starts over the near side of the rim, just high enough to clear it
    const near = -glassRad()*0.65;
    const x = clamp(-BOTTLE_H + BOTTLE_H*Math.sin(Math.min(bottle.tilt, Math.PI/2)) + 0.002, -0.125, near) + (auto.aim ?? 0)*sm(1.5,2.6);
    const gap = glassRad() < 0.035 ? 0.028 : 0.038;
    goal.pos = [x, top + gap + (end > 0 ? 0.035 : 0), 0];
  }
  if (end > 2.4) goal.pos = [-0.125, BOTTLE_H+0.04, 0];
  if (end > 3.7) goal.pos = home().pos;
  if (end > 5.2) auto = null;
}

// sake is served with the masu filled to the very brim, without a drop on the table
// A foaming drink is poured in one go: the bottle keeps pouring until the head is seen at the very brim,
// easing only a little on the way there, and is then stood up. No waiting and no topping up.
const headSurface = () => Math.max(foam.top, foam.level + foam.thick);
function fillHead(dtF) {
  const q = simTime - strm.last < 0.3 ? strm.q : 0, R = innerRad(glassTop() - 0.012), area = Math.PI*R*R;
  if (!auto.phase) {
    // close to the brim, counting the foam and liquid still on their way
    const rise = (foam.pending + Math.min(q, 40e-6)*0.55*(1 + 0.4*P.head*HEAD_UNIT))/area;
    if (foam.thick > 0.006 && headSurface() + rise >= glassTop() - 0.008) { auto.phase = 'finish'; auto.since = auto.t; auto.atRim = 0; }
    return;
  }
  // a steady, confident stream to the end (a slight spill is better than a short measure)
  if (q > 30e-6) auto.tl -= dtF*Math.min(0.4, (q - 30e-6)*1.5e4);
  else if (q < 20e-6) auto.tl += dtF*0.15;
  auto.tl = clamp(auto.tl, 0.9, 2.35);
  goal.tilt = auto.tl; auto.lastLeft = undefined;
  // judged by what is really in the glass, for long enough that a splash does not count
  auto.atRim = foam.thick > 0.006 && headSurface() + q*0.5/area >= glassTop() - 0.001 ? auto.atRim + dtF : 0;
  if (auto.atRim > 0.25 || auto.t - auto.since > 9.0) auto.stop = auto.t;
}
function fillToBrim(dtF) {
  const level = foam.masu, brim = MASU.h - 0.0008;
  if (!auto.phase) { if (level > MASU.h - 0.015) { auto.phase = 'trim'; auto.tl = bottle.tilt - 0.08; } return; }
  const flowing = simTime - strm.last < 0.3, q = flowing ? strm.q : 0;
  if (auto.phase === 'trim') {
    // a thin, steady stream: ease back when it runs strong, tip a little further when it falters
    if (q > 15e-6) auto.tl -= dtF*Math.min(0.5, (q - 15e-6)*2e4);
    else if (q < 8e-6) auto.tl += dtF*0.09;
    auto.tl = clamp(auto.tl, 0.9, 2.35);
    goal.tilt = auto.tl;
    auto.lastLeft = undefined;
    // what is still on its way will raise the pool a little more
    if (level + Math.min(q, 20e-6)*0.55/masuArea() >= brim - 0.001) { auto.phase = 'look'; auto.since = auto.t; }
  } else {
    goal.tilt = auto.tl - 0.35;
    if (auto.t - auto.since > 2.0) {
      // not quite there yet: pour a little more
      if (level < brim - 0.0018) { auto.phase = 'trim'; auto.tl -= 0.12; }
      else auto.stop = auto.t;
    }
  }
}

// once everything has come to rest there is nothing to compute: the liquid keeps its shape
function canSleep() {
  if (auto || pouringKey || simTime < 0.5) return false;
  if (Math.hypot(...sub(goal.pos,bottle.pos)) > 1e-4 || Math.abs(goal.tilt-bottle.tilt) > 1e-4 || Math.abs(goal.yaw-bottle.yaw) > 1e-4) return false;
  return idle > (effNu() > 1e-3 ? 14 : 5);
}
function encodeSim(enc, frameDt) {
  const dtS = subDt();
  frozen = canSleep();
  const want = Math.ceil(frameDt/dtS);
  const n = frozen ? 0 : Math.min(want, substepBudget, lite() ? 40 : MAXSUB);
  const simDt = frozen ? frameDt : Math.min(frameDt, n*dtS), dt = frozen ? frameDt : simDt/n;
  const before = {pos:[...bottle.pos], tilt:bottle.tilt, yaw:bottle.yaw};
  if (!frozen) {
    updateBottle(simDt);
    const moved = Math.hypot(...sub(bottle.pos,before.pos)) > 2e-5 || Math.abs(bottle.tilt-before.tilt) > 1e-4 || Math.abs(bottle.yaw-before.yaw) > 1e-4;
    idle = (moved || bottle.tilt > 0.6) ? 0 : idle + simDt;
  }
  stepStream(simDt);
  stepFoam(simDt);
  if (!frozen) spawnFoam(simDt);
  stepBubbles(simDt);
  if (auto && auto.stop === undefined && !auto.over && !auto.brim && !headOn()) {
    const area = Math.PI*innerRad(Math.max(foam.level, 0.02))**2;
    const onWay = strm.q*0.7 + strm.nodes.reduce((s,n) => s + (n.dead ? 0 : n.V), 0);
    const f0 = glassFloor(); if (foam.level > f0 + 0.014 && foam.level + onWay/area > f0 + (glassTop()-f0)*glassDef().frac) auto.stop = auto.t;
  }
  const ramp = clamp((idle-0.8)/1.5, 0, 1);
  const c = QUALITY[P.quality].c*Math.sqrt(P.stiffness)/dx; // cells/s
  const flow = flowParams();
  const rho0 = 8, nuG = effNu()/(dx*dx);
  const nU = Math.max(1,n), data = new ArrayBuffer(256*nU), f = new Float32Array(data), u = new Uint32Array(data);
  const omgTilt = (bottle.tilt-before.tilt)/simDt, omgYaw = (bottle.yaw-before.yaw)/simDt;
  const vel = mul(sub(bottle.pos,before.pos), 1/simDt);
  for (let s=0;s<nU;s++) {
    const a = (s+1)/nU, o = s*64;
    const pos = add(before.pos, mul(sub(bottle.pos,before.pos),a));
    const tilt = before.tilt+(bottle.tilt-before.tilt)*a, yaw = before.yaw+(bottle.yaw-before.yaw)*a;
    const B = basis(tilt,yaw);
    // angular velocity: yaw about +y, tilt about the bottle's -z axis
    const omg = add([0,omgYaw,0], mul(B.z, -omgTilt));
    f.set([dt, simTime+dt*s, dx], o); u[o+3] = count;
    f.set(origin, o+4); u[o+7] = (frameNo*101+s)*7919 >>> 0;
    u.set(dims, o+8); f[o+11] = P.gravity/dx;
    f.set([...B.x,0, ...B.y,0, ...B.z,0, ...pos,0, ...vel,0, ...omg,0], o+12);
    f.set([rho0, rho0*c*c/4, rho0*nuG, 0.012*P.tension], o+36);
    f.set([P.tension*2.2/dx, clamp(P.friction*dt/0.0004,0,0.9), P.foam, P.carbon], o+40);
    // finest grid only: once nothing is pouring any more, the liquid in the glass is brought to rest,
    // so that no agitation can keep going and fluff the surface up
    const quiet = dx < 0.0032 && !thick() && bottle.tilt < 0.6 ? clamp(simTime - strm.last - 1.0, 0, 1) : 0;
    f.set([simDt, P.foamLife, P.bubbleLife, 6*quiet], o+44);
    f.set([foam.level, headOn()?1:0, glassTop(), headOn() && foam.n > (lite() ? 250 : 1500) ? 1 : 0], o+52);
    f.set([Math.exp(-dt*flow.dragB), Math.exp(-dt*flow.dragG), flow.stick, flow.streamK], o+56);
    f.set([thick() ? strm.batch : -strm.batch, (0.65/0.5)**3, rho0*1.5e-3/(dx*dx), headOn() ? dt*0.69/(P.headLife*1.5) : 1], o+60);
    f[o+48] = simTime < 0.3 ? Math.exp(-dt*14) : 1; f[o+49] = P.neck; f[o+50] = 0.45*c; f[o+51] = 18*ramp;
  }
  // the last batch has been read back: start the next one
  if (strm.consumed && n) { strm.consumed = false; enc.clearBuffer(buf.head, 272, 32); strm.batch = strm.batch%250 + 1;
    device.queue.writeBuffer(buf.rel, strm.batch*32, new Float32Array(8)); for (let s=0;s<nU;s++) f[s*64+60] = thick() ? strm.batch : -strm.batch; }
  device.queue.writeBuffer(buf.sub, 0, data);
  const wg = x => Math.ceil(x/64);
  const nBlocks = dims.map(d=>Math.ceil(d/4)).reduce((a,b)=>a*b);
  if (n) { enc.clearBuffer(buf.gv); enc.clearBuffer(buf.head, 4, 268); enc.clearBuffer(buf.head, 304, 272); }
  // every 8 sub-steps, rebuild the list of grid blocks that hold liquid; only those are updated
  for (let s0=0; s0<n; s0+=8) {
    enc.clearBuffer(buf.args, 0, 4);
    let pass = enc.beginComputePass();
    pass.setPipeline(pipelines.markBlocks); pass.setBindGroup(0, bind.sim, [s0*256]); pass.dispatchWorkgroups(wg(count));
    pass.setPipeline(pipelines.compact); pass.setBindGroup(0, bind.blocks, [s0*256]); pass.dispatchWorkgroups(wg(nBlocks));
    pass.end();
    pass = enc.beginComputePass();
    for (let s=s0; s<Math.min(n,s0+8); s++) {
      pass.setBindGroup(0, bind.sim, [s*256]);
      pass.setPipeline(pipelines.p2gMass); pass.dispatchWorkgroups(wg(count));
      pass.setPipeline(pipelines.p2g); pass.dispatchWorkgroups(wg(count));
      pass.setPipeline(pipelines.gridUpdate); pass.dispatchWorkgroupsIndirect(buf.args, 0);
      pass.setPipeline(pipelines.g2p); pass.dispatchWorkgroups(wg(count));
    }
    pass.end();
  }
  const pass = enc.beginComputePass();
  pass.setBindGroup(0, bind.sim, [(nU-1)*256]);
  if (n) { pass.setPipeline(pipelines.stats); pass.dispatchWorkgroups(wg(count)); }
  pass.setPipeline(pipelines.secondary); pass.dispatchWorkgroups(wg(NSEC));
  pass.end();
  if (n && !foam.busy) { enc.copyBufferToBuffer(buf.head, 0, buf.read, 0, 576); foam.copied = simDt; strm.consumed = true; strm.copied = {batch:strm.batch, when:simTime}; }
  simTime += simDt; frameNo++;
  return simDt;
}
// call after submitting: pick up the liquid level a frame or two later
function readFoam() {
  if (!foam.copied || foam.busy) return Promise.resolve();
  const {batch, when} = strm.copied; foam.copied = 0; foam.busy = true;
  return buf.read.mapAsync(GPUMapMode.READ).then(() => {
    const u = new Uint32Array(buf.read.getMappedRange());
    updateFoam(readLevel(u), u); readStream(u, batch, when); foam.bottleN = u[140];
    buf.read.unmap(); foam.busy = false;
  }, () => { foam.busy = false; });
}

// ---- camera ----
function camBasis() {
  const {yaw,pitch,dist,target} = cam;
  const z = [Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), Math.cos(yaw)*Math.cos(pitch)];
  const x = norm(cross([0,1,0], z)), y = cross(z,x);
  return {x,y,z, eye:add(target, mul(z,dist))};
}
const TANF = () => { const c=$('#c'); const a=c.width/c.height; return Math.tan(0.33)*Math.max(1, 1.15/a); };

function writeRender() {
  const art = P.bottle === 'milk' ? 'milk' : P.label;
  if (labelKind !== art) paintLabel(art);
  const c = $('#c'), {x,y,z,eye} = camBasis();
  const th = TANF(), asp = c.width/c.height, near = 0.02, far = 20;
  const view = [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  const proj = [1/(th*asp),0,0,0, 0,1/th,0,0, 0,0,far/(near-far),-1, 0,0,near*far/(near-far),0];
  const B = basis(bottle.tilt, bottle.yaw);
  const E = ENVS[P.env];
  const el = P.lightElev, L = [-Math.sin(P.lightAngle)*Math.cos(el), Math.sin(el), Math.cos(P.lightAngle)*Math.cos(el)];
  const lu = norm(cross([0,1,0], L)), lv = cross(L, lu);
  const f = new Float32Array(148);
  f.set(view,0); f.set(proj,16);
  f.set([...x,0, ...y,0, ...z,0, ...eye,0], 32);
  f.set([c.width,c.height,th,asp], 48);
  f.set([...origin, dx], 52);
  f.set([dims[0]*dx, dims[1]*dx, dims[2]*dx, 8], 56);
  f.set([...P.absorb, P.turb], 60);
  f.set([...hex(P.albedo), P.metal], 64);
  f.set([...hex(P.foamColor), P.ior], 68);
  f.set([...B.x,0, ...B.y,0, ...B.z,0, ...bottle.pos,0], 72);
  f.set([...BOTTLE_TINTS[P.bottleTint], P.exposure], 88);
  f.set([...L, E.power*P.lightPower], 92);
  f.set([...lu,0, ...lv,0, 0,0.07,0, 0.23], 96);
  f.set(E.sky0, 108); f.set(E.sky1, 112); f.set(E.win, 116); f.set(E.box, 120); f.set(E.ceil, 124);
  f.set([...E.sun, P.caustic], 128);
  f.set([+P.table, +lite(), P.bsize, {beer:1, cola:2, juice:3, milk:4}[P.bottle] ?? 0], 132);
  f[75] = lite() ? 0 : 0.68*1.1*P.dew;   // 100% on the slider is a light sweat
  f.set([cam.dist, lite() ? 0 : P.dof, lite() ? 0 : P.bloom, foam.masu > MASU.f + 0.0015 ? foam.masu : 0], 136);
  f.set([foam.level + 0.0012, foam.thick, simTime, glassTop()], 140);

  device.queue.writeBuffer(buf.R, 0, f);
}

function encodeRender(enc, target) {
  if (!bind.render) makeBindGroups();
  writeStream();
  writeRender();
  const B = bind.render;
  const att = (t, v=0) => ({view:t.createView(), loadOp:'clear', storeOp:'store', clearValue:[v,v,v,v]});
  const zatt = () => ({view:tex.z.createView(), depthLoadOp:'clear', depthStoreOp:'store', depthClearValue:1});
  const draw = (desc, pipe, bg, verts, inst=1) => { const p = enc.beginRenderPass(desc); p.setPipeline(pipe); p.setBindGroup(0,bg); p.draw(verts,inst); p.end(); };
  const liquid = (desc, pipe, bg, spipe, sbg) => { const p = enc.beginRenderPass(desc); p.setPipeline(pipe); p.setBindGroup(0,bg); p.draw(6,count);
    if (strm.count) { p.setPipeline(spipe); p.setBindGroup(0,sbg); p.draw(6,strm.count); } p.end(); };
  liquid({colorAttachments:[att(tex.depth,100)], depthStencilAttachment:zatt()}, pipelines.depth, B.depth, pipelines.sdepth, B.sdepth);
  liquid({colorAttachments:[att(tex.thick)]}, pipelines.thick, B.thick, pipelines.sthick, B.sthick);
  // caustics change slowly: refresh every other frame, and not at all while nothing moves
  const key = [P.quality, P.lightAngle,P.lightElev,P.ior,P.turb,P.metal,P.absorb.join()].join();
  renderNo++;
  if (lite()) {   // no caustics: just empty the light maps once
    if (key !== lightKey) { lightKey = key;
      const z = enc.beginRenderPass({colorAttachments:[att(tex.lf)]}); z.end(); enc.beginRenderPass({colorAttachments:[att(tex.caus)]}).end(); }
  } else if (window.__TEST || key !== lightKey || (!frozen && renderNo%2 === 0)) {
    lightKey = key;
  // light space: liquid front/back surfaces, then refracted photons onto the table
  const lz = d => ({view:tex.lz.createView(), depthLoadOp:'clear', depthStoreOp:'store', depthClearValue:d});
  draw({colorAttachments:[att(tex.lf,100)], depthStencilAttachment:lz(1)}, pipelines.lfront, B.lfront, 6, count);
  draw({colorAttachments:[att(tex.lb,0)], depthStencilAttachment:lz(0)}, pipelines.lback, B.lback, 6, count);
  for (let k=0;k<2;k++) {
    draw({colorAttachments:[att(tex.lf2)]}, pipelines.smoothL, B.lf0, 3); draw({colorAttachments:[att(tex.lf)]}, pipelines.smoothL, B.lf1, 3);
    draw({colorAttachments:[att(tex.lb2)]}, pipelines.smoothL, B.lb0, 3); draw({colorAttachments:[att(tex.lb)]}, pipelines.smoothL, B.lb1, 3);
  }
  draw({colorAttachments:[att(tex.caus)]}, pipelines.photon, B.photon, 3, 384*384);
  }
  const nb = writeBubbles();
  { const p = enc.beginRenderPass({colorAttachments:[att(tex.foam), att(tex.foamD,100)], depthStencilAttachment:zatt()});
    p.setPipeline(pipelines.foam); p.setBindGroup(0,B.foam); if (!dbg.nosec) p.draw(6,NSEC);
    if (nb && !dbg.nobub) { p.setPipeline(pipelines.bubble); p.setBindGroup(0,B.bubble); p.draw(6,nb); } p.end(); }
  // the foam fluid has its own surface
  draw({colorAttachments:[att(tex.fA,100)], depthStencilAttachment:zatt()}, pipelines.fdepth, B.fdepth, 6, foam.n ? count : 0);
  draw({colorAttachments:[att(tex.fthick)]}, pipelines.fthick, B.fthick, 6, foam.n ? count : 0);
  const passes = lite() ? 1 : 2;
  if (foam.n) for (let k=0;k<passes;k++) { draw({colorAttachments:[att(tex.fB)]}, pipelines.smooth, B.fs0, 3); draw({colorAttachments:[att(tex.fA)]}, pipelines.smooth, B.fs1, 3); }
  draw({colorAttachments:[att(tex.smoothA)]}, pipelines.smooth, B.s0, 3);
  draw({colorAttachments:[att(tex.smoothB)]}, pipelines.smooth, B.s1, 3);
  if (passes > 1) {
    draw({colorAttachments:[att(tex.smoothA)]}, pipelines.smooth, B.s2, 3);
    // final vertical pass of the 2nd iteration writes back into smoothB
    draw({colorAttachments:[att(tex.smoothB)]}, pipelines.smooth, B.s1, 3);
  }
  const dew = P.dew > 0 && !lite();
  draw({colorAttachments:[att(tex.hdr)]}, dew ? pipelines.mainDew : pipelines.main, dew ? B.mainDew : B.main, 3);
  if (!lite()) {
    draw({colorAttachments:[att(tex.bloom)]}, pipelines.bright, B.bright, 3);
    draw({colorAttachments:[att(tex.bloom2)]}, pipelines.blurx, B.blurx, 3);
    draw({colorAttachments:[att(tex.bloom)]}, pipelines.blury, B.blury, 3);
  }
  draw({colorAttachments:[att({createView:()=>target})]}, pipelines.post, B.post, 3);
}

// ---- main loop ----
let drawnKey = '';
function nothingChanges() {
  if (paused || needsReset || P.carbon > 0 || bubs.length || strm.nodes.length || !canSleep() || idle < 6 + 2.5*P.foamLife) return false;
  const c = $('#c');
  return drawnKey === stillKey(c);
}
// a drop slides down the bottle for a moment every few seconds: only then does a resting scene need redrawing
const DRIP = {every:7, run:2.6};
const dripTick = () => P.dew > 0 && simTime % DRIP.every < DRIP.run + 0.1 ? Math.floor(simTime*10) : -1;
const stillKey = c => JSON.stringify([cam, P, c.clientWidth, c.clientHeight, renderScale, headOn() ? Math.floor(simTime) : 0, dripTick()]);
let last = 0, inflight = 0, fpsAvg = 60, paused = false, simRatio = 1;
function frame(now) {
  requestAnimationFrame(frame);
  if (inflight > 1) return;
  const real = Math.min((now - (last||now-16))/1000, 0.1); last = now;
  if (needsReset) reset();
  if (nothingChanges()) { simTime += real; idle += real; if (headOn()) stepFoam(real); $('#fps').textContent = '–'; $('#ratio').textContent = '–' + tr('still'); return; }
  resize();
  const enc = device.createCommandEncoder();
  const frameDt = Math.min(real, 1/30)*P.speed;
  let adv = 0;
  if (!paused && frameDt > 0) adv = encodeSim(enc, frameDt);
  encodeRender(enc, ctx.getCurrentTexture().createView());
  device.queue.submit([enc.finish()]);
  drawnKey = stillKey($('#c'));
  readFoam();
  inflight++; device.queue.onSubmittedWorkDone().then(()=>inflight--);
  // adapt the substep budget to the GPU
  if (real > 0) fpsAvg += (1/real - fpsAvg)*0.05;
  if (frameNo % 20 === 0 && !frozen) {
    // picture quality is never traded away: only the number of sub-steps adapts
    if (fpsAvg < 28) substepBudget = Math.max(24, Math.floor(substepBudget*0.9));
    else if (fpsAvg > 45) substepBudget = Math.min(MAXSUB, substepBudget+4);
  }
  if (real > 0 && !paused) simRatio += (adv/real - simRatio)*0.05;
  if (frameNo % 15 === 0) { $('#fps').textContent = fpsAvg.toFixed(0); $('#ratio').textContent = frozen ? '–' + tr('still') : simRatio.toFixed(2); }
}

// ---- input ----
function ray(e) {
  const c = $('#c'), r = c.getBoundingClientRect(), {x,y,z,eye} = camBasis(), th = TANF();
  const nx = (e.clientX-r.left)/r.width*2-1, ny = 1-(e.clientY-r.top)/r.height*2;
  return {o:eye, d:norm(add(add(mul(x,nx*th*r.width/r.height), mul(y,ny*th)), mul(z,-1)))};
}
function hitsBottle(e) {
  const {o,d} = ray(e), B = basis(bottle.tilt,bottle.yaw);
  for (let i=0;i<=20;i++) {
    const q = add(bottle.pos, mul(B.y, -BOTTLE_H*i/20));
    const v = sub(q,o), t = dot(v,d);
    if (Math.hypot(...sub(v, mul(d,t))) < (i<5?0.028:bottleMaxR()+0.004)) return true;
  }
  return false;
}
function setupInput() {
  const c = $('#c'), ptrs = new Map(); let mode = null, pinch = 0;
  c.addEventListener('contextmenu', e => e.preventDefault());
  c.addEventListener('pointerdown', e => {
    c.setPointerCapture(e.pointerId); c.focus();
    ptrs.set(e.pointerId, [e.clientX,e.clientY]);
    if (ptrs.size === 2) { const [a,b] = [...ptrs.values()]; pinch = Math.hypot(a[0]-b[0],a[1]-b[1]); if (mode!=='grab') mode = 'pinch'; return; }
    const onB = hitsBottle(e);
    if (onB) { auto = null; mode = e.button===2 ? 'tilt' : 'grab'; }
    else mode = (e.button===2 || e.button===1) ? 'pan' : 'orbit';
    c.style.cursor = 'grabbing';
  });
  c.addEventListener('pointermove', e => {
    const prev = ptrs.get(e.pointerId);
    if (!prev) { c.style.cursor = hitsBottle(e) ? 'grab' : 'default'; return; }
    const ddx = e.clientX-prev[0], ddy = e.clientY-prev[1];
    ptrs.set(e.pointerId, [e.clientX,e.clientY]);
    const {x,y,z} = camBasis();
    const mpp = cam.dist*2*TANF()/c.clientHeight;
    if (mode === 'pinch' && ptrs.size === 2) {
      const [a,b] = [...ptrs.values()], d = Math.hypot(a[0]-b[0],a[1]-b[1]);
      if (d > 0) cam.dist = clamp(cam.dist*pinch/d, 0.2, 1.3); pinch = d;
    } else if (mode === 'grab') {
      if (ptrs.size === 2) { goal.tilt = clamp(goal.tilt - ddy*0.006, 0, 2.6); return; }
      const fwd = norm([-z[0],0,-z[2]]);
      if (e.shiftKey) goal.pos = add(goal.pos, add(mul(x,ddx*mpp), mul(fwd,-ddy*mpp*1.4)));
      else goal.pos = add(goal.pos, add(mul(x,ddx*mpp), [0,-ddy*mpp,0]));
    } else if (mode === 'tilt') { goal.tilt = clamp(goal.tilt + (ddx - ddy)*0.006, 0, 2.6); }
    else if (mode === 'orbit') { cam.yaw -= ddx*0.006; cam.pitch = clamp(cam.pitch + ddy*0.005, -0.05, 1.5); }
    else if (mode === 'pan') { cam.target = add(cam.target, add(mul(x,-ddx*mpp), mul(y,ddy*mpp))); }
  });
  const up = e => { ptrs.delete(e.pointerId); if (!ptrs.size) { mode = null; c.style.cursor='default'; } };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => {
    e.preventDefault();
    if (mode === 'grab' || hitsBottle(e)) { auto = null; goal.tilt = clamp(goal.tilt - e.deltaY*0.0012, 0, 2.6); }
    else cam.dist = clamp(cam.dist*Math.exp(e.deltaY*0.001), 0.2, 1.3);
  }, {passive:false});
  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,select')) return;
    const k = e.code;
    if (k==='Space') { e.preventDefault(); if (!e.repeat) { auto=null; pouringKey = true; pourHold = 0; } }
    else if (k==='KeyW') goal.tilt = clamp(goal.tilt+0.06,0,2.6);
    else if (k==='KeyS') goal.tilt = clamp(goal.tilt-0.06,0,2.6);
    else if (k==='KeyA') goal.yaw -= 0.08;
    else if (k==='KeyD') goal.yaw += 0.08;
    else if (k==='KeyR') needsReset = true;
    else if (k==='KeyP') paused = !paused;
  });
  addEventListener('keyup', e => { if (e.code==='Space' && pouringKey) { pouringKey = false; goal.tilt = 0; } });
  addEventListener('blur', () => { if (pouringKey) { pouringKey = false; goal.tilt = 0; } });
  const hold = $('#pour');
  hold.addEventListener('pointerdown', e => { hold.setPointerCapture(e.pointerId); auto=null; pouringKey = true; });
  const stop = () => { if (pouringKey) { pouringKey = false; goal.tilt = 0; } };
  hold.addEventListener('pointerup', stop); hold.addEventListener('pointercancel', stop);
  // reset at once rather than on the next frame: that reset would cancel the pour begun here
  const startPour = o => { reset(); auto = {t:0, ...o}; };
  $('#auto').onclick = () => startPour(masuMode() ? {brim:true} : {});
  $('#overflow').onclick = () => { P.fill = Math.max(P.fill, P.bottle === 'decanter' ? 0.62 : 0.95); startPour({over:true}); };
  $('#reset').onclick = () => needsReset = true;
  $('#pause').onclick = () => { paused = !paused; syncPause(); };
  $('#toggle').onclick = () => $('#panel').classList.toggle('closed');
}

// ---- UI ----
function applyPreset(k) {
  const rest = structuredClone(LIQUIDS[k]); const was = P.vessel, wasB = P.bottle;
  Object.assign(P, {liquid:k, vessel:'tumbler', bottle:'plain', dew:0}, rest);
  P.bottleTint = rest.bottleTint ?? bottleDef().tint; P.fill = rest.fill ?? bottleDef().fill;
  if (P.vessel !== was || P.bottle !== wasB) { setView(); needsReset = true; }
}
// the masu hides what is in it from a low viewpoint: look down a little more
function setView() {
  Object.assign(cam, {masu:{pitch:0.50, dist:0.50, target:[-0.035,0.068,0]}, pilsner:{pitch:0.27, dist:0.59, target:[-0.035,0.095,0]},
    wine:{pitch:0.27, dist:0.58, target:[-0.035,0.092,0]}}[P.vessel] ?? {pitch:0.30, dist:0.56, target:[-0.035,0.085,0]});
}
function buildUI() {
  for (const ev of ['input','change']) $('#panel').addEventListener(ev, () => { idle = 0; lightKey = ''; });
  $('#lang').onclick = () => {
    LANG = LANG === 'en' ? 'ja' : 'en';
    try { localStorage.setItem('pour-lang', LANG); } catch (e) {}
    applyLang();
  };
  applyLang();
}
// everything shown in the page follows LANG; the parameter panel is rebuilt because its labels are made here
function applyLang() {
  document.documentElement.lang = LANG;
  document.title = tr('title');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = tr(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-html]')) el.innerHTML = tr(el.dataset.i18nHtml);
  $('#lang').textContent = tr('langSwitch');
  syncPause();
  buildPanel();
}
const autoLabel = () => tr('autoWith').replace('%', tr('q.' + autoQuality));
function syncPause() { $('#pause').textContent = tr(paused ? 'resume' : 'pause'); }
function buildPanel() {
  const root = $('#params'), ctl = {};
  root.replaceChildren();
  const sec = key => { const h = document.createElement('h2'); h.textContent = tr(key); root.append(h); };
  const row = (label, el, out) => { const l = document.createElement('label'); const s = document.createElement('span'); s.textContent = label; l.append(s, el); if (out) l.append(out); root.append(l); };
  const select = (key, label, opts, onch) => {
    const el = document.createElement('select');
    for (const [v,t] of opts) el.add(new Option(t,v));
    el.value = P[key]; el.onchange = () => { P[key] = el.value; onch && onch(el.value); }; ctl[key] = {set:()=>el.value=P[key]}; row(tr(label), el);
  };
  const range = (key, label, min, max, step, {log=false, fmt=v=>v.toFixed(2), onch}={}) => {
    const el = document.createElement('input'), out = document.createElement('output'); el.type = 'range';
    el.min = log?Math.log10(min):min; el.max = log?Math.log10(max):max; el.step = log?0.01:step;
    const set = () => { el.value = log?Math.log10(P[key]):P[key]; out.textContent = fmt(P[key]); };
    el.oninput = () => { P[key] = log?10**el.value:+el.value; out.textContent = fmt(P[key]); };
    el.onchange = () => onch && onch();
    set(); ctl[key] = {set}; row(tr(label), el, out);
  };
  const color = (key, label) => { const el = document.createElement('input'); el.type = 'color'; el.value = P[key]; el.oninput = () => P[key] = el.value; ctl[key] = {set:()=>el.value=P[key]}; row(tr(label), el); };
  const refresh = () => Object.values(ctl).forEach(c=>c.set());
  const names = (table, prefix) => Object.keys(table).map(k => [k, tr(prefix + k)]);

  sec('sec.liquid');
  // choosing a drink sets the whole table for it; bottle and glass can then be swapped freely
  select('liquid', 'liquid', names(LIQUIDS, 'liquid.'), k => { applyPreset(k); refresh(); });
  sec('sec.vessel');
  select('bottle', 'bottle', names(BOTTLE_DEFS, 'bottle.'), k => {
    P.bottleTint = BOTTLE_DEFS[k].tint; P.fill = BOTTLE_DEFS[k].fill; needsReset = true; refresh(); });
  select('vessel', 'glass', names(GLASS_DEFS, 'glass.'), () => { setView(); needsReset = true; });
  range('dew', 'dew', 0, 2, 0.05, {fmt:v=>v > 0 ? Math.round(v*100)+' %' : tr('none')});
  range('nu', 'nu', 1e-7, 6e-3, 0, {log:true, fmt:v=>(v*1e6 < 10 ? (v*1e6).toFixed(1) : (v*1e6).toFixed(0))+' cSt'});
  range('tension', 'tension', 0, 3, 0.05);
  range('friction', 'friction', 0, 0.8, 0.01);
  range('stiffness', 'stiffness', 0.5, 3, 0.1);
  range('neck', 'neck', 0.2, 1.5, 0.05, {fmt:v=>v.toFixed(2)+' m/s'});
  sec('sec.foam');
  range('foam', 'foam', 0, 6, 0.1);
  range('carbon', 'carbon', 0, 6, 0.1);
  range('foamLife', 'foamLife', 0.05, 30, 0.1, {fmt:v=>v.toFixed(v<1?2:1)+' s'});
  range('head', 'head', 0, 2, 0.05);
  range('headLife', 'headLife', 2, 600, 1, {fmt:v=>v.toFixed(0)+' s'});
  range('bsize', 'bsize', 0.4, 2.5, 0.05);
  sec('sec.look');
  color('albedo', 'albedo');
  range('turb', 'turb', 0, 2000, 5, {fmt:v=>v.toFixed(0)});
  range('ior', 'ior', 1.0, 1.8, 0.005, {fmt:v=>v.toFixed(3)});
  range('metal', 'metal', 0, 1, 1, {fmt:v=>v?'ON':'OFF'});
  select('label', 'beerLabel', BEERS.map(([k, sign, animal, name]) => [k, LANG === 'en' ? `${tr('z.' + k)} · ${name}` : `${sign}（${animal}）・${name}`]));
  select('bottleTint', 'bottleTint', ['clear','green','brown','amber','soda','blue'].map(k => [k, tr('tint.' + k)]));
  sec('sec.env');
  select('env', 'env', names(ENVS, 'env.'), k => { P.lightElev = ENVS[k].el; refresh(); });
  select('table', 'table', TABLES.map(k => [k, tr('table.' + k)]));
  range('exposure', 'exposure', 0.4, 2, 0.05);
  range('lightPower', 'lightPower', 0, 2.5, 0.05);
  range('lightAngle', 'lightAngle', -3.1, 3.1, 0.05);
  range('lightElev', 'lightElev', 0.3, 1.45, 0.01);
  range('caustic', 'caustic', 0, 2.5, 0.05);
  range('dof', 'dof', 0, 1.5, 0.05);
  range('bloom', 'bloom', 0, 2, 0.05);
  sec('sec.scene');
  const re = () => needsReset = true;
  // 'auto' picks by the machine; a choice made here is remembered on this machine
  try { const v = localStorage.getItem('pour-quality'); if (QUALITY[v]) { qualityChoice = v; P.quality = v; } } catch (e) {}
  const qs = document.createElement('select');
  qs.add(new Option(autoLabel(), 'auto'));
  for (const v of ['lite','low','mid','high']) qs.add(new Option(tr('qo.' + v), v));
  qs.value = qualityChoice; ctl.quality = {set:()=>qs.value = qualityChoice};
  qs.onchange = () => {
    qualityChoice = qs.value;
    try { localStorage.setItem('pour-quality', qualityChoice); } catch (e) {}
    P.quality = qualityChoice === 'auto' ? autoQuality : qualityChoice; re();
  };
  row(tr('quality'), qs);
  range('fill', 'fill', 0.2, 1, 0.01, {fmt:v=>(v*100).toFixed(0)+'%', onch:re});
  range('glassR', 'glassR', 0.7, 1.25, 0.01, {onch:re});
  range('glassH', 'glassH', 0.5, 1.3, 0.01, {onch:re});
  sec('sec.time');
  range('speed', 'speed', 0.05, 1.5, 0.05, {fmt:v=>'×'+v.toFixed(2)});
  range('gravity', 'gravity', 1, 20, 0.1, {fmt:v=>v.toFixed(1)});
}

function fail(msg, hint = 'errHint') {
  const e = $('#error'), h = e.querySelector('p:last-child');
  e.hidden = false; e.querySelector('p').textContent = msg;
  h.dataset.i18n = hint; h.textContent = tr(hint);
}

(async () => {
  try {
    buildUI();
    if (innerWidth < 700) $('#panel').classList.add('closed');
    await loadLabelFonts(); await init(); setupInput();
    if (window.__TEST) { window.T = testApi(); window.__ready = true; return; }
    requestAnimationFrame(frame);
  } catch (e) { console.error(e); fail(e.message, e.hint); window.__err = e.message; }
})();

// headless verification hooks
function testApi() {
  return {
    P, cam, goal, bottle, LIQUIDS, applyPreset, setView,
    get left() { return {bottle:foam.bottleN, seeded:foam.seeded}; },
    reset(o={}) { Object.assign(P, o); substepBudget = MAXSUB; reset(); },
    auto(o={}) { auto = {t:0, ...o}; },
    flow() { return {q_ml_s:+(strm.q*1e6).toFixed(1), segs:strm.count, nodes:strm.nodes.length}; },
    surface() { return {top_mm:+(glassTop()*1000).toFixed(1), floor_mm:+(glassFloor()*1000).toFixed(1), surf_mm:+(headSurface()*1000).toFixed(1), tops:auto?.tops, phase:auto?.phase}; },
    fstat() { const d = bubs.filter(b=>b.kind==='raft'); return {foamN:foam.n, inGlass:foam.inGlass, thick_mm:+(foam.thick*1000).toFixed(1), level_mm:+(foam.level*1000).toFixed(1), bubbles:bubs.length, raftMax_mm:+(Math.max(0,...d.map(b=>b.r))*1000).toFixed(1)}; },
    async hist() { const n=count, rb=device.createBuffer({size:n*80, usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}), enc=device.createCommandEncoder();
      enc.copyBufferToBuffer(buf.particles,0,rb,0,n*80); device.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ);
      const d=new Float32Array(rb.getMappedRange()), liq=Array(16).fill(0), fm=Array(16).fill(0); let table=0, stray=0; const B=basis(bottle.tilt,bottle.yaw);
      for (let i=0;i<n;i++) { const o=i*20; if (d[o+7]<0.5) continue; const x=d[o]*dx+origin[0], y=d[o+1]*dx+origin[1], z=d[o+2]*dx+origin[2];
        if (d[o+3]>0.5 && d[o+15]<0.5 && d[o+11]<0.5 && y > Math.max(foam.level+0.02, 0.03)) { const e=[x-bottle.pos[0],y-bottle.pos[1],z-bottle.pos[2]];
          const ly=e[0]*B.y[0]+e[1]*B.y[1]+e[2]*B.y[2], lx=e[0]*B.x[0]+e[1]*B.x[1]+e[2]*B.x[2], lz=e[0]*B.z[0]+e[1]*B.z[1]+e[2]*B.z[2];
          if (ly > 0.006 || Math.hypot(lx,lz) > 0.037) stray++; }
        if (Math.hypot(x,z)>0.045) { if (y<0.008) table++; continue; } const k=Math.min(15,Math.max(0,Math.floor(y/0.01))); (d[o+15]>0.5?fm:liq)[k]++; }
      rb.unmap(); rb.destroy(); return {liq, foam:fm, table, stray}; },
    async census() { const n=count, rb=device.createBuffer({size:n*80, usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}), enc=device.createCommandEncoder();
      enc.copyBufferToBuffer(buf.particles,0,rb,0,n*80); device.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ);
      const d=new Float32Array(rb.getMappedRange()), B=basis(bottle.tilt,bottle.yaw), c={bottle:0, glass:0, masu:0, inWall:0, table:0, air:0, lost:0, masuTop_mm:0, masu_est_mm:+(foam.masu*1000).toFixed(1), level_mm:+(foam.level*1000).toFixed(1)}; const ys=[];
      for (let i=0;i<n;i++) { const o=i*20; if (d[o+7]<0.5) { c.lost++; continue; } const w=[0,1,2].map(a=>d[o+a]*dx+origin[a]), e=sub(w,bottle.pos), ly=dot(e,B.y)+BOTTLE_H;
        const m=Math.max(Math.abs(w[0]),Math.abs(w[2])), r=Math.hypot(w[0],w[2]);
        if (ly>0 && ly<BOTTLE_H+0.001 && Math.hypot(dot(e,B.x),dot(e,B.z))<0.04) c.bottle++;
        else if (r < wallRad(w[1]) && w[1]>glassFloor() && w[1]<glassTop()+0.004) c.glass++;
        else if (masuMode() && m < MASU.a && w[1] > MASU.f-0.001 && w[1] < MASU.h+0.004) { c.masu++; ys.push(w[1]); }
        else if (masuMode() && m < MASU.b-0.0008 && w[1] < MASU.h-0.001) c.inWall++;
        else if (w[1] < 0.008) c.table++; else c.air++; }
      ys.sort((a,b)=>a-b); c.masuTop_mm = ys.length ? +(ys[Math.floor(ys.length*0.97)]*1000).toFixed(1) : 0;
      rb.unmap(); rb.destroy(); return c; },
    hose(k, x=-0.004) { const sp=dx*0.5, d=new Float32Array(20); this.hi ??= 0; let n=0;
      for (let l=0; n<k; l++) for (let i=-3;i<=3 && n<k;i++) for (let j=-3;j<=3 && n<k;j++) { if (i*i+j*j>9) continue;
        d.set([(x+i*sp-origin[0])/dx,(glassTop()+0.035+l*sp-origin[1])/dx,(j*sp-origin[2])/dx,8, 0,-0.7/dx,0,1]); device.queue.writeBuffer(buf.particles, (this.hi++)*80, d); n++; }
      idle = 0; if (simTime < 1) simTime = 1; },
    state() { return {phase:auto?.phase ?? (auto ? (auto.stop === undefined ? 'pour' : 'return') : 'done'), tilt:+bottle.tilt.toFixed(2), masu_mm:+(foam.masu*1000).toFixed(1), q:+(strm.q*1e6).toFixed(0)}; },
    bubOut() { let worst=-1; for (const b of bubs) worst = Math.max(worst, Math.hypot(b.x,b.z) + b.r - innerRad(Math.min(b.y, glassTop()))); return {n:bubs.length, kinds:[...new Set(bubs.map(b=>b.kind))], worst_mm:+(worst*1000).toFixed(2)}; },
    dbg,
    addBub(o) { bubs.length = 0; addBubble(o); return bubs.length; }, bubList() { return bubs.map(b=>[b.kind, +(b.r*1000).toFixed(1), +(b.y*1000).toFixed(1)]).sort((a,b)=>b[1]-a[1]).slice(0,4); },
    // test only: the caustic map as a picture, with a count of isolated bright texels (grain)
    async caus() { resize(); const w=512, h=448, bpr=w*8, rb=device.createBuffer({size:bpr*h, usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}), enc=device.createCommandEncoder();
      encodeRender(enc, (tex.probe ??= device.createTexture({size:[$('#c').width,$('#c').height], format, usage:GPUTextureUsage.RENDER_ATTACHMENT})).createView());
      enc.copyTextureToBuffer({texture:tex.caus}, {buffer:rb, bytesPerRow:bpr}, [w,h]); device.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ);
      const u=new Uint16Array(rb.getMappedRange()), half=v=>{ const e=(v>>10)&31, m=v&1023; return e? (1+m/1024)*2**(e-15) : m*2**-24; };
      const g=new Float32Array(w*h); for (let i=0;i<w*h;i++) g[i]=half(u[i*4+1]);
      let grain=0, lit=0; for (let y=3;y<h-3;y++) for (let x=3;x<w-3;x++) { const c=g[y*w+x]; if (c>0.02) lit++; if (c<0.25) continue;
        const n=[g[y*w+x-3],g[y*w+x+3],g[(y-3)*w+x],g[(y+3)*w+x]].sort((a,b)=>a-b); if (c > 3*n[2]+0.15) grain++; }
      const img=new ImageData(w,h); for (let i=0;i<w*h;i++) { const v=Math.min(255, g[i]*200); img.data.set([v,v,v,255], i*4); }
      const cv=document.createElement('canvas'); cv.width=w; cv.height=h; cv.getContext('2d').putImageData(img,0,0); rb.unmap(); rb.destroy();
      return {grain, lit, png:cv.toDataURL('image/png')}; },
    // test only: a few separate droplets hanging in the air, like spray from a pour
    drops(r=0.003) { const sp=dx*0.5, d=new Float32Array(20); let i=0, n=Math.ceil(r/sp);
      for (const [cx,cy,cz] of [[0.075,0.10,0.02],[0.095,0.07,-0.04],[0.06,0.14,0.05]])
        for (let a=-n;a<=n;a++) for (let b=-n;b<=n;b++) for (let c=-n;c<=n;c++) { if ((a*a+b*b+c*c)*sp*sp > r*r) continue;
          d.set([(cx+a*sp-origin[0])/dx,(cy+b*sp-origin[1])/dx,(cz+c*sp-origin[2])/dx,8, 0,0,0,1]); device.queue.writeBuffer(buf.particles, (i++)*80, d); }
      return i; },
    addFoam(ml) { foam.pending += ml*1e-6; },
    pour(x,z,speed,q) { strm.test = speed ? {into:0.2, hit:[x,z], hitSpeed:speed, q:q*1e-6} : null; if (!speed) strm.into = 0; },
    popAll(minR=0.003) { for (const b of bubs) if (b.kind==='raft' && b.r>minR) b.age = b.life - 0.001; },
    // test only: move part of the liquid into a column above the glass floor
    async inBottle() { const n=count, rb=device.createBuffer({size:n*80, usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}), enc=device.createCommandEncoder();
      enc.copyBufferToBuffer(buf.particles,0,rb,0,n*80); device.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ);
      const d=new Float32Array(rb.getMappedRange()), B=basis(bottle.tilt,bottle.yaw); let inside=0, fast=0, flying=0, vmax=0, alive=0;
      for (let i=0;i<n;i++) { const o=i*20; if (d[o+3]<0.5) continue; alive++;
        const e=[0,1,2].map(a=>d[o+a]*dx+origin[a]-bottle.pos[a]), v=Math.hypot(d[o+4],d[o+5],d[o+6])*dx; vmax=Math.max(vmax,v);
        const ly=e[0]*B.y[0]+e[1]*B.y[1]+e[2]*B.y[2];
        if (ly<0 && ly>-BOTTLE_H && Math.hypot(e[0]-ly*B.y[0],e[1]-ly*B.y[1],e[2]-ly*B.y[2])<0.034) { inside++; if (v>0.12) fast++; if (v>0.12 && d[o+5]*dx>0.05) flying++; } }
      rb.unmap(); rb.destroy(); return {alive, inside, fast, flying, vmax:+vmax.toFixed(2), tilt:+bottle.tilt.toFixed(2), x:+bottle.pos[0].toFixed(3), y:+bottle.pos[1].toFixed(3)}; },
    // test only: a steady thin stream into the glass, as at the end of a bottle's neck
    stream(ml) { if (!this.si) { this.si = 0; device.queue.writeBuffer(buf.particles, 0, new Float32Array(count*20)); simTime = 1; }
      const sp=dx*0.5, n=Math.min(count-this.si, Math.round(ml*1e-6/sp**3)), d=new Float32Array(n*20); let i=0; const R=0.0043, m=Math.floor(R/sp);
      for (let y=glassTop()+0.02; i<n; y+=sp) for (let a=-m; a<=m && i<n; a++) for (let b=-m; b<=m && i<n; b++) { if ((a*a+b*b)*sp*sp>R*R) continue;
        d.set([(-0.003+a*sp-origin[0])/dx,(y-origin[1])/dx,(b*sp-origin[2])/dx,8, 0,-0.7/dx,0,1], i*20); i++; }
      device.queue.writeBuffer(buf.particles, this.si*80, d); this.si += n; idle = 0; return this.si; },
    // test only: let a column of liquid of a given volume fall into the glass, and nothing else
    pourIn(ml, r=0.024) { const sp=dx*0.5, n=Math.min(count, Math.round(ml*1e-6/sp**3)), d=new Float32Array(count*20); let i=0;
      for (let y=glassFloor()+0.012; i<n; y+=sp) for (let x=-r; x<=r && i<n; x+=sp) for (let z=-r; z<=r && i<n; z+=sp) { if (x*x+z*z>r*r) continue;
        d.set([(x-origin[0])/dx,(y-origin[1])/dx,(z-origin[2])/dx,8, 0,-0.5/dx,0,1], i*20); i++; }
      device.queue.writeBuffer(buf.particles, 0, d); simTime = 1; idle = 0; return [n, count]; },
    async settle() { const n=count, rb=device.createBuffer({size:n*80, usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ}), enc=device.createCommandEncoder();
      enc.copyBufferToBuffer(buf.particles,0,rb,0,n*80); device.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ);
      const d=new Float32Array(rb.getMappedRange()), ys=[]; let rho=0, v2=0, my=0;
      for (let i=0;i<n;i++) { const o=i*20; if (d[o+7]<0.5) continue; const x=d[o]*dx+origin[0], y=d[o+1]*dx+origin[1], z=d[o+2]*dx+origin[2];
        if (Math.hypot(x,z) > glassMaxR() || y < glassFloor()-0.002) continue; ys.push(y); my+=y; rho+=d[o+3]/8; v2+=(d[o+4]**2+d[o+5]**2+d[o+6]**2)*dx*dx; }
      rb.unmap(); rb.destroy(); ys.sort((a,b)=>a-b); const m=ys.length;
      return {n:m, top:+(ys[Math.floor(m*0.97)]*1000).toFixed(1), mean:+(my/m*1000).toFixed(1), rho:+(rho/m).toFixed(3), vrms:+Math.sqrt(v2/m).toFixed(3), idle:+idle.toFixed(1)}; },
    drop(n=12000) { const sp=dx*0.5, d=new Float32Array(20); let i=0;
      for (let y=0.02; i<n && y<0.3; y+=sp) for (let x=-0.022; x<=0.022; x+=sp) for (let z=-0.022; z<=0.022; z+=sp) {
        if (x*x+z*z>0.022*0.022 || i>=n) continue;
        d.set([(x-origin[0])/dx,(y-origin[1])/dx,(z-origin[2])/dx,8, 0,-0.3/dx,0,1]); device.queue.writeBuffer(buf.particles, i*80, d); i++; }
      simTime = 1; idle = 0; return i; },
    async advance(sec) { const end = simTime+sec; while (simTime < end-1e-6) { const enc = device.createCommandEncoder(); encodeSim(enc, Math.min(1/60, end-simTime)); device.queue.submit([enc.finish()]); await readFoam(); await device.queue.onSubmittedWorkDone(); } return simTime; },
    async shot() {
      resize(); const c = $('#c'), w = c.width, h = c.height;
      const t = device.createTexture({size:[w,h], format, usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
      const bpr = Math.ceil(w*4/256)*256;
      const rb = device.createBuffer({size:bpr*h, usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      const enc = device.createCommandEncoder(); encodeRender(enc, t.createView());
      enc.copyTextureToBuffer({texture:t}, {buffer:rb, bytesPerRow:bpr}, [w,h]);
      device.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ);
      const src = new Uint8Array(rb.getMappedRange()), img = new ImageData(w,h), bgr = format.startsWith('bgra');
      for (let y=0;y<h;y++) for (let x=0;x<w;x++) { const s=y*bpr+x*4, d=(y*w+x)*4;
        img.data[d]=src[s+(bgr?2:0)]; img.data[d+1]=src[s+1]; img.data[d+2]=src[s+(bgr?0:2)]; img.data[d+3]=255; }
      const cv = document.createElement('canvas'); cv.width=w; cv.height=h; cv.getContext('2d').putImageData(img,0,0);
      return cv.toDataURL('image/png');
    },
    async surface() {
      const rb = device.createBuffer({size:count*80, usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      const enc = device.createCommandEncoder(); enc.copyBufferToBuffer(buf.particles,0,rb,0,count*80);
      device.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ);
      const f = new Float32Array(rb.getMappedRange()), B = basis(bottle.tilt,bottle.yaw), top = new Map();
      for (let i=0;i<count;i++) { const o=i*20; if (f[o+7]<0.5) continue;
        const w=[0,1,2].map(a=>origin[a]+f[o+a]*dx), d=sub(w,bottle.pos), lx=dot(d,B.x), ly=dot(d,B.y)+BOTTLE_H, lz=dot(d,B.z);
        if (ly<0 || ly>0.15 || Math.hypot(lx,lz)>0.033) continue;
        const k=Math.round(w[0]/0.006)+','+Math.round(w[2]/0.006), t=top.get(k);
        if (!t || w[1]>t.w[1]) top.set(k,{w, r:Math.hypot(lx,lz), ly}); }
      const pts=[...top.values()].filter(t=>t.r<0.022 && t.ly>0.012).map(t=>t.w); rb.destroy();
      const m=[0,1,2].map(a=>pts.reduce((s,p)=>s+p[a],0)/pts.length);
      let xx=0,zz=0,xz=0,xy=0,zy=0; for (const p of pts) { const x=p[0]-m[0], y=p[1]-m[1], z=p[2]-m[2]; xx+=x*x; zz+=z*z; xz+=x*z; xy+=x*y; zy+=z*y; }
      const det=xx*zz-xz*xz, a=(xy*zz-zy*xz)/det, c=(zy*xx-xy*xz)/det;
      const rms=Math.sqrt(pts.reduce((s,p)=>s+(p[1]-m[1]-a*(p[0]-m[0])-c*(p[2]-m[2]))**2,0)/pts.length);
      return [+(Math.atan(a)*180/Math.PI).toFixed(1), +(rms*1000).toFixed(1), pts.length];
    },
    head() { return {level_mm:+(foam.level*1000).toFixed(1), head_mm:+(foam.thick*1000).toFixed(1), frozen}; },
    setIdle(v) { idle = v; },
    async calm() {
      const rb = device.createBuffer({size:count*80, usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      const enc = device.createCommandEncoder(); enc.copyBufferToBuffer(buf.particles,0,rb,0,count*80);
      device.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ);
      const f = new Float32Array(rb.getMappedRange()), sp=[], ys=[]; let n=0, mean=0;
      for (let i=0;i<count;i++) { const o=i*20; if (f[o+7]<0.5) continue; const v=Math.hypot(f[o+4],f[o+5],f[o+6])*dx; sp.push(v); mean+=v; ys.push(origin[1]+f[o+1]*dx); n++; }
      sp.sort((a,b)=>a-b); ys.sort((a,b)=>a-b); rb.destroy();
      return {t:+simTime.toFixed(2), mean_mm_s:+(mean/n*1000).toFixed(1), p99_mm_s:+(sp[Math.floor(n*0.99)]*1000).toFixed(0), level_mm:+(ys[Math.floor(n*0.995)]*1000).toFixed(1), top_mm:+(ys[n-1]*1000).toFixed(0), lost:count-n};
    },
    async stats() {
      const rb = device.createBuffer({size:count*80, usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
      const enc = device.createCommandEncoder(); enc.copyBufferToBuffer(buf.particles,0,rb,0,count*80);
      device.queue.submit([enc.finish()]); await rb.mapAsync(GPUMapMode.READ);
      const f = new Float32Array(rb.getMappedRange());
      const s = {count, inBottle:0, inGlass:0, onTable:0, air:0, lost:0, nan:0, glassMaxY:0, rhoMean:0};
      const B = basis(bottle.tilt,bottle.yaw); const ys=[];
      for (let i=0;i<count;i++) {
        const o=i*20; if (f[o+7]<0.5) { s.lost++; (s.lostAt ||= []).length<4 && s.lostAt.push([0,1,2].map(a=>+(origin[a]+f[o+a]*dx).toFixed(3))); continue; }
        const w=[0,1,2].map(a=>origin[a]+f[o+a]*dx);
        if (!isFinite(w[0]+w[1]+w[2])) { s.nan++; continue; }
        s.rhoMean += f[o+3];
        const d = sub(w,bottle.pos), lx=dot(d,B.x), ly=dot(d,B.y)+BOTTLE_H, lz=dot(d,B.z);
        const gp = glassPts(); const rr = Math.hypot(w[0],w[2]);
        const rg = w[1] < 0.011 ? gp[2][0] : gp[2][0]+(gp[3][0]-gp[2][0])*(w[1]-0.011)/(gp[3][1]-0.011);
        if (ly>0 && ly<BOTTLE_H && Math.hypot(lx,lz)<0.033) s.inBottle++;
        else if (rr < rg && w[1] > 0.004 && w[1] <= glassTop()+0.004) { s.inGlass++; ys.push(w[1]); }
        else if (w[1] < 0.012) s.onTable++; else { s.air++; (s.airAt ||= []).length<8 && s.airAt.push([+Math.hypot(lx,lz).toFixed(4), +ly.toFixed(4), +(f[o+5]*dx).toFixed(2), +f[o+3].toFixed(1)]); }
        const sp=Math.hypot(f[o+4],f[o+5],f[o+6])*dx; s.vmax=Math.max(s.vmax||0,+sp.toFixed(2)); s.rhoMax=Math.max(s.rhoMax||0,+f[o+3].toFixed(1));
      }
      ys.sort((a,b)=>a-b); s.glassMaxY = ys.length ? ys[Math.floor(ys.length*0.99)] : 0;
      s.rhoMean /= Math.max(1,count-s.lost-s.nan); rb.destroy(); return s;
    },
  };
}
