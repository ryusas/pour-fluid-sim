// Bottles and glasses. Every vessel has
//   mid: the wall's mid-surface as at most 9 points [r, y] (what the liquid collides with)
//   and a rounded, thick-walled profile built from it for drawing.
// Bottle heights are measured from the table with the bottle standing upright.
const MAXPROF = 192;
const BOTTLE_DEFS = {
  // tin/tout: wall inside and outside the mid-surface, base: underside, floor: inner floor, ring: thickening of the lip
  plain:   {name:'スタンダード瓶', tint:'clear', fill:0.85, tin:0.0019, tout:0.0013, floor:0.0064, ring:0.0009, deep:[0.029,0.125],
            mid:[[0,0.004],[0.029,0.004],[0.033,0.011],[0.033,0.130],[0.0265,0.150],[0.0140,0.167],[0.0140,0.205]]},
  decanter:{name:'デキャンタ', tint:'crystal', fill:0.56, tin:0.0017, tout:0.0012, floor:0.0064, ring:0.0009, deep:[0.030,0.048],
            mid:[[0,0.004],[0.031,0.004],[0.0445,0.017],[0.0470,0.036],[0.0385,0.064],[0.0195,0.096],[0.0118,0.128],[0.0122,0.178],[0.0200,0.208]]},
  // beer bottle: the small-bottle shape with a fuller body and the same mouth
  beer:    {name:'ビール小瓶', tint:'amber', fill:0.85, tin:0.0019, tout:0.0017, floor:0.0066, ring:0.0012, deep:[0.028,0.128],
            mid:[[0,0.004],[0.029,0.004],[0.0325,0.011],[0.0325,0.132],[0.029,0.150],[0.0185,0.170],[0.013,0.189],[0.0122,0.218],[0.0130,0.226]]},
  // retro soda bottle for cola (our own shape): straight body, long sloping shoulder, slim neck
  cola:    {name:'コーラ瓶', tint:'soda', fill:0.85, tin:0.0020, tout:0.0019, floor:0.0068, ring:0.0013, deep:[0.028,0.100],
            mid:[[0,0.004],[0.029,0.004],[0.0325,0.012],[0.0325,0.105],[0.030,0.128],[0.022,0.158],[0.0145,0.188],[0.0122,0.220],[0.0132,0.232]]},
  // old-fashioned juice bottle: short and plump with a ribbed shoulder
  juice:   {name:'ジュース瓶', tint:'clear', fill:0.85, tin:0.0020, tout:0.0019, floor:0.0068, ring:0.0012, deep:[0.030,0.100],
            mid:[[0,0.004],[0.030,0.004],[0.0355,0.013],[0.0355,0.105],[0.033,0.125],[0.025,0.145],[0.0145,0.163],[0.0132,0.190],[0.0142,0.200]]},
  // the traditional milk bottle: heavy glass, round shoulder, wide mouth with a fat rolled lip
  milk:    {name:'牛乳瓶', tint:'milkglass', fill:0.9, tin:0.0023, tout:0.0022, floor:0.0074, ring:0.0021, deep:[0.029,0.108],
            mid:[[0,0.004],[0.028,0.004],[0.0325,0.012],[0.0325,0.112],[0.0305,0.130],[0.0225,0.149],[0.0185,0.160],[0.0185,0.174],[0.0192,0.180]]},
  // a cold-sake tokkuri of glass: low round belly, slim neck, slightly flared lip
  tokkuri: {name:'冷酒の徳利', tint:'reishu', fill:0.85, tin:0.0018, tout:0.0013, floor:0.0064, ring:0.0008, deep:[0.027,0.090],
            mid:[[0,0.004],[0.029,0.004],[0.0365,0.015],[0.0390,0.052],[0.0345,0.094],[0.0222,0.130],[0.0137,0.155],[0.0132,0.189],[0.0162,0.205]]},
};
const GLASS_DEFS = {
  tumbler: {name:'タンブラー', tin:0.0019, tout:0.0010, floor:0.0078, under:0.0007, frac:0.80,
            mid:[[0,0.006],[0.030,0.006],[0.0335,0.011],[0.040,0.096]]},
  // a footed beer glass: swelling towards the top, drawn in a little at the rim
  pilsner: {name:'ビールグラス', tin:0.0017, tout:0.0007, floor:0.0298, frac:0.80,
            mid:[[0,0.028],[0.015,0.028],[0.023,0.034],[0.029,0.048],[0.0345,0.068],[0.0390,0.092],[0.0400,0.110],[0.0372,0.132]],
            stem:[[0,0.0016],[0.029,0.0012],[0.0295,0.0030],[0.012,0.0060],[0.0070,0.0110],[0.0065,0.0140],[0.0085,0.0180],[0.0130,0.0230]],
            shadow:[[0,0.001],[0.029,0.0015],[0.007,0.009],[0.007,0.016],[0.016,0.028],[0.031,0.052],[0.040,0.100],[0.0375,0.132]]},
  wine:    {name:'ワイングラス', tin:0.0014, tout:0.0004, floor:0.0518, frac:0.50,
            mid:[[0,0.050],[0.012,0.050],[0.028,0.056],[0.0375,0.067],[0.0405,0.081],[0.0390,0.095],[0.0355,0.108],[0.0322,0.122]],
            stem:[[0,0.0016],[0.031,0.0012],[0.0312,0.0024],[0.012,0.0046],[0.0044,0.0100],[0.0034,0.0280],[0.0038,0.0420],[0.0090,0.0470]],
            shadow:[[0,0.001],[0.031,0.0015],[0.004,0.008],[0.004,0.042],[0.012,0.048],[0.038,0.068],[0.040,0.085],[0.0325,0.122]]},
  // the sake glass standing in the masu: straight body, lip curving outwards
  masu:    {name:'枡＋冷酒グラス', tin:0.0017, tout:0.0008, floor:0.0110, under:0.0062, frac:0.80,
            mid:[[0,0.0092],[0.0200,0.0092],[0.0230,0.0140],[0.0232,0.045],[0.0243,0.064],[0.0268,0.079],[0.0312,0.092]]},
};

// ---- drawing profile ----
const v2 = {add:(a,b)=>[a[0]+b[0],a[1]+b[1]], sub:(a,b)=>[a[0]-b[0],a[1]-b[1]], mul:(a,s)=>[a[0]*s,a[1]*s], len:a=>Math.hypot(a[0],a[1]),
  norm:a=>{ const l = Math.hypot(a[0],a[1]) || 1; return [a[0]/l, a[1]/l]; }};
// round every corner of a polyline, so that walls curve instead of bending at a crease
function rounded(pts, steps=4) {
  const out = [pts[0]];
  for (let i=1;i<pts.length-1;i++) {
    const a = pts[i-1], b = pts[i], c = pts[i+1];
    const la = v2.len(v2.sub(a,b)), lc = v2.len(v2.sub(c,b)), ua = v2.norm(v2.sub(a,b)), uc = v2.norm(v2.sub(c,b));
    const turn = Math.acos(Math.max(-1, Math.min(1, -(ua[0]*uc[0] + ua[1]*uc[1]))));
    if (turn < 0.03) { out.push(b); continue; }
    const cut = 0.5*Math.min(la,lc);
    const p0 = v2.add(b, v2.mul(ua,cut)), p2 = v2.add(b, v2.mul(uc,cut));
    const n = Math.max(2, Math.min(steps*2, Math.ceil(turn/0.075)));
    for (let k=0;k<=n;k++) { const t = k/n; out.push([0,1].map(j => (1-t)*(1-t)*p0[j] + 2*(1-t)*t*b[j] + t*t*p2[j])); }
  }
  out.push(pts.at(-1));
  return out.filter((p,i) => i === 0 || v2.len(v2.sub(p, out[i-1])) > 1e-5);
}
// normal of a profile walked up the outside and down the inside: it points out of the glass
const segNormal = (a,b) => v2.norm([b[1]-a[1], -(b[0]-a[0])]);
function offsetLine(line, d) {   // d > 0: away from the axis
  return line.map((p,i) => {
    const n = v2.norm(v2.add(segNormal(line[Math.max(0,i-1)], line[Math.max(1,i)]), segNormal(line[Math.min(i, line.length-2)], line[Math.min(i+1, line.length-1)])));
    return [Math.max(0.0004, p[0] + n[0]*d), p[1] + n[1]*d];
  });
}
// closed glass profile: underside, outer wall, lip, inner wall, inner floor. Returns {pts, nOut}
function profileOf(def, scaleR=1, scaleH=1) {
  const s = p => [p[0]*scaleR, p[1] > def.mid[0][1] ? def.mid[0][1] + (p[1]-def.mid[0][1])*scaleH : p[1]];
  const wall = rounded(def.mid.slice(1).map(s), 5);       // from the floor corner to the rim
  const floor = def.mid[0][1];
  let outer = offsetLine(wall, def.tout);
  const inner = offsetLine(wall, -def.tin);
  // the lip ring: the last few millimetres grow outwards
  const top = wall.at(-1)[1];
  if (def.ring) {
    const lo = top - 0.0085, dense = [];
    for (let i=0;i<outer.length;i++) { dense.push(outer[i]);
      const b = outer[i+1]; if (b && b[1] > lo) { const m = Math.ceil(v2.len(v2.sub(b, outer[i]))/0.0012); for (let k=1;k<m;k++) dense.push([0,1].map(j => outer[i][j] + (b[j]-outer[i][j])*k/m)); } }
    outer = dense.map(p => { const x = Math.max(0, Math.min(1, (p[1]-lo)/0.0045)); return [p[0] + def.ring*x*x*(3-2*x), p[1]]; });
  }
  const out = [];
  if (def.stem) {           // foot and stem of solid glass under the bowl
    out.push(...rounded([...def.stem.map(s), outer[0]], 3), ...outer.slice(1));
  } else {
    const r0 = outer[0][0], under = def.under ?? 0.0010;
    out.push(...rounded([[0, under], [r0 - 0.0025, under], [r0 + 0.0002, under + 0.0030], outer[1]], 4), ...outer.slice(2));
  }
  // a half-round bead joins the two walls
  const o = out.at(-1), i = inner.at(-1), c = v2.mul(v2.add(o,i), 0.5), e = v2.mul(v2.sub(o,i), 0.5), rad = v2.len(e);
  const u = v2.norm(e), up = [-u[1], u[0]];
  for (let k=1;k<8;k++) { const a = k/8*Math.PI; out.push(v2.add(c, v2.add(v2.mul(u, rad*Math.cos(a)), v2.mul(up, rad*Math.sin(a))))); }
  const nOut = out.length;
  const fy = def.floor, rx = inner[0][0];
  const down = inner.slice().reverse().filter(q => q[1] > fy + 0.0012);
  out.push(...down, ...rounded([down.at(-1), [rx, fy], [Math.max(0.0004, rx-0.004), fy], [0, fy]], 4).slice(1));
  return {pts:out, nOut};
}
// segments for the shader: (r0,y0,r1,y1) and the two vertex normals
// The mesh is sent with the height and radius range of every run of 8 segments, so a ray can skip a run at once.
function meshData(prof, max=MAXPROF) {
  const p = prof.pts, data = new Float32Array(max*8), runs = new Float32Array(max/8*4);
  const n = Math.min(max, p.length-1);
  const seg = []; for (let i=0;i<p.length-1;i++) seg.push(segNormal(p[i], p[i+1]));
  for (let i=0;i<n;i++) {
    // smooth where the surface turns gently, a crisp edge only at true corners
    const vn = (a) => (a && a[0]*seg[i][0] + a[1]*seg[i][1] > 0.55) ? v2.norm(v2.add(a, seg[i])) : seg[i];
    data.set([...p[i], ...p[i+1], ...vn(seg[i-1]), ...vn(seg[i+1])], i*8);
  }
  if (p.length-1 > max) console.warn('profile too long', p.length-1);
  for (let c=0;c*8<n;c++) { const q = p.slice(c*8, Math.min(n, c*8+8)+1);
    runs.set([Math.min(...q.map(v=>v[1])), Math.max(...q.map(v=>v[1])), Math.max(...q.map(v=>v[0])), 0], c*4); }
  return {data, runs, n, nOut:Math.min(n, prof.nOut-1), rMax:Math.max(...p.map(q=>q[0])), yMax:Math.max(...p.map(q=>q[1]))};
}
