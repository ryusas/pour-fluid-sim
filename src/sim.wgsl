struct Sub {
  dt:f32, time:f32, dx:f32, count:u32,
  origin:vec3f, seed:u32,
  dims:vec3u, gravity:f32,
  bx:vec4f, by:vec4f, bz:vec4f,      // bottle local->world rotation columns
  bpos:vec4f, bvel:vec4f, bomg:vec4f, // mouth position / velocity / angular velocity
  rho0:f32, B:f32, mu:f32, cohesion:f32,
  tension:f32, friction:f32, foamRate:f32, carbon:f32,
  frameDt:f32, foamLife:f32, bubbleLife:f32, rest:f32,
  damp:f32, neck:f32, bulk:f32, calm:f32,
  level:f32, headOn:f32, top:f32, sink:f32,
  dragB:f32, dragG:f32, stick:f32, streamK:f32, // viscous drag (bottle, glass/table), wall cling, air drag of a thread
  batch:f32, foamM:f32, foamMu:f32, foamDie:f32, // exit batch id; creamy foam: particle mass, viscosity, decay chance
};
struct Shape {
  glass: array<vec4f,8>,
  bottle: array<vec4f,8>,
  info: vec4f, // nGlass, nBottle, halfThickness, bottleHeight
  masu: vec4f, // inner half width, outer half width (0 = no masu), height, floor
  shadow: array<vec4f,8>,
  ext: vec4f,  // glass max radius, shadow segments, bottle max radius, glass floor
  deep: vec4f, // radius and top of a cylinder that lies well inside the bottle
};
struct P { x:vec3f, rho:f32, v:vec3f, alive:f32, c0:vec4f, c1:vec4f, c2:vec4f };
struct S { x:vec3f, life:f32, v:vec3f, kind:f32 };

@group(0) @binding(0) var<uniform> U: Sub;
@group(0) @binding(1) var<uniform> G: Shape;
@group(0) @binding(2) var<storage,read_write> ps: array<P>;
@group(0) @binding(3) var<storage,read_write> grid: array<atomic<i32>>;
@group(0) @binding(4) var<storage,read_write> gv: array<vec4f>;
@group(0) @binding(5) var<storage,read_write> sec: array<S>;
@group(0) @binding(6) var<storage,read_write> head: array<atomic<u32>>;

const FX = 16384.0;
const NSEC = 20000u;
@group(0) @binding(7) var<storage,read_write> blk: array<atomic<u32>>;   // [flags | active list]
@group(0) @binding(8) var<storage,read_write> args: array<atomic<u32>>;  // indirect dispatch size
@group(0) @binding(9) var<storage,read_write> rel: array<vec4f>;          // per exit batch: (release point, flag), velocity
// particle tags: c0.w = exit batch while part of the poured thread (0 = ordinary), c1.w = 1 for creamy foam

fn bdims()->vec3u { return (U.dims + vec3u(3u))/4u; }
// which 4x4x4 blocks can particles touch during the next few sub-steps?
@compute @workgroup_size(64)
fn markBlocks(@builtin(global_invocation_id) id:vec3u) {
  let i = id.x; if (i >= U.count) { return; }
  let p = ps[i]; if (p.alive < 0.5) { return; }
  let base = vec3i(floor(p.x - 0.5));
  let bd = vec3i(bdims());
  let lo = clamp((base - 4)/4, vec3i(0), bd-1); let hi = clamp((base + 6)/4, vec3i(0), bd-1);
  for (var z=lo.z; z<=hi.z; z++) { for (var y=lo.y; y<=hi.y; y++) { for (var x=lo.x; x<=hi.x; x++) {
    let k = (z*bd.y + y)*bd.x + x;
    if (atomicLoad(&blk[k]) == 0u) { atomicStore(&blk[k], 1u); }
  }}}
}
@compute @workgroup_size(64)
fn compact(@builtin(global_invocation_id) id:vec3u) {
  let bd = bdims(); let n = bd.x*bd.y*bd.z;
  if (id.x >= n) { return; }
  if (atomicExchange(&blk[id.x], 0u) != 0u) { atomicStore(&blk[n + atomicAdd(&args[0], 1u)], id.x); }
}

fn idx(c:vec3u)->u32 { return (c.z*U.dims.y + c.y)*U.dims.x + c.x; }
fn hash(n:u32)->f32 { var x = n*747796405u + 2891336453u; x = ((x >> ((x >> 28u)+4u)) ^ x)*277803737u; return f32((x>>22u)^x)/4294967295.0; }

struct Hit { d:f32, n:vec3f };
// distance to a revolved polyline (shell mid-surface), p in object-local metres
fn shell(p:vec3f, isBottle:bool)->Hit {
  let r = length(p.xz);
  let q = vec2f(r, p.y);
  var best = 1e9; var bv = vec2f(0.0,1.0);
  let n = u32(select(G.info.x, G.info.y, isBottle));
  for (var i=0u;i<n;i++) {
    var s:vec4f; if (isBottle) { s = G.bottle[i]; } else { s = G.glass[i]; }
    let a = s.xy; let e = s.zw - a;
    let t = clamp(dot(q-a,e)/dot(e,e), 0.0, 1.0);
    let w = q - a - e*t; let d = dot(w,w);
    if (d < best) { best = d; bv = w; }
  }
  let d = sqrt(best);
  var n2 = vec2f(0.0,1.0); if (d > 1e-7) { n2 = bv/d; }
  var rad = vec2f(1.0,0.0); if (r > 1e-7) { rad = p.xz/r; }
  return Hit(d - G.info.z, vec3f(rad.x*n2.x, n2.y, rad.y*n2.x));
}
fn toBottle(w:vec3f)->vec3f {
  let d = w - U.bpos.xyz;
  return vec3f(dot(d,U.bx.xyz), dot(d,U.by.xyz) + G.info.w, dot(d,U.bz.xyz));
}
fn nearBottle(l:vec3f)->bool { let r = max(0.05, G.ext.z + 0.007); return l.y > -0.02 && l.y < G.info.w+0.02 && dot(l.xz,l.xz) < r*r; }
fn nearGlass(w:vec3f)->bool { return w.y < 0.16 && dot(w.xz,w.xz) < 0.0049; }

// ---- the masu: a square wooden box, open at the top ----
fn sdBox(p:vec3f, b:vec3f)->f32 { let q = abs(p) - b; return length(max(q, vec3f(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0); }
fn masuSD(w:vec3f)->f32 {
  let m = G.masu;
  let outer = sdBox(w - vec3f(0.0, m.z*0.5, 0.0), vec3f(m.y, m.z*0.5, m.y));
  let cav = sdBox(w - vec3f(0.0, (m.w + m.z + 0.05)*0.5, 0.0), vec3f(m.x, (m.z + 0.05 - m.w)*0.5, m.x));
  return max(outer, -cav);
}
fn nearMasu(w:vec3f)->bool {
  let m = G.masu; let r = m.y + 2.0*U.dx;
  if (m.y <= 0.0 || w.y > m.z + 2.0*U.dx || abs(w.x) > r || abs(w.z) > r) { return false; }
  let c = m.x - 2.0*U.dx;
  return !(abs(w.x) < c && abs(w.z) < c && w.y > m.w + 2.0*U.dx);
}
fn masuHit(w:vec3f)->Hit {
  let e = 0.0004; let d = masuSD(w);
  let g = vec3f(masuSD(w + vec3f(e,0,0)) - d, masuSD(w + vec3f(0,e,0)) - d, masuSD(w + vec3f(0,0,e)) - d);
  return Hit(d, g/max(length(g), 1e-9));
}

// far from every wall (the common case for bulk liquid): skip the distance evaluation
fn deepGlass(w:vec3f)->bool {
  let m = G.info.z + 1.6*U.dx; let r = G.glass[0].z - m;
  return w.y > G.glass[0].y + m && r > 0.0 && dot(w.xz,w.xz) < r*r;
}
fn deepBottle(l:vec3f)->bool {
  let m = G.info.z + 1.6*U.dx; let r = G.deep.x - m;
  return l.y > 0.004 + m && l.y < G.deep.y - m && r > 0.0 && dot(l.xz,l.xz) < r*r;
}
// Walls hold no particles, so density measured next to them is too low: particles then drift into
// the wall and get pushed back out, which keeps pumping energy in. Add the missing share back.
fn wallShare(dist:f32)->f32 {
  let d = clamp(dist, 0.0, 1.5);
  if (d < 0.5) { return 0.5 - 0.75*d + d*d*d/3.0; }
  let e = 1.5 - d; return e*e*e/6.0;
}
fn wallDensity(x:vec3f)->f32 {
  let w = U.origin + x*U.dx;
  var share = wallShare(w.y/U.dx);
  if (nearGlass(w) && !deepGlass(w)) { share += wallShare(shell(w,false).d/U.dx); }
  if (nearMasu(w)) { share += wallShare(masuSD(w)/U.dx); }
  let l = toBottle(w);
  if (nearBottle(l) && !deepBottle(l)) { share += wallShare(shell(l,true).d/U.dx); }
  return min(share, 0.75)*U.rho0;
}

@compute @workgroup_size(64)
fn p2gMass(@builtin(global_invocation_id) id:vec3u) {
  let i = id.x; if (i >= U.count) { return; }
  let p = ps[i]; if (p.alive < 0.5 || p.c0.w > 0.5) { return; }
  let base = vec3i(floor(p.x - 0.5));
  let f = p.x - vec3f(base);
  var w = array<vec3f,3>(0.5*(1.5-f)*(1.5-f), 0.75-(f-1.0)*(f-1.0), 0.5*(f-0.5)*(f-0.5));
  let m = select(1.0, U.foamM, p.c1.w > 0.5);
  for (var a=0;a<3;a++) { for (var b=0;b<3;b++) { for (var c=0;c<3;c++) {
    let k = idx(vec3u(base + vec3i(a,b,c)))*4u;
    atomicAdd(&grid[k+3u], i32(m*w[a].x*w[b].y*w[c].z*FX));
  }}}
}

@compute @workgroup_size(64)
fn p2g(@builtin(global_invocation_id) id:vec3u) {
  let i = id.x; if (i >= U.count) { return; }
  let p = ps[i]; if (p.alive < 0.5 || p.c0.w > 0.5) { return; }
  let base = vec3i(floor(p.x - 0.5));
  let f = p.x - vec3f(base);
  var w = array<vec3f,3>(0.5*(1.5-f)*(1.5-f), 0.75-(f-1.0)*(f-1.0), 0.5*(f-0.5)*(f-0.5));
  let C = mat3x3f(p.c0.xyz, p.c1.xyz, p.c2.xyz);
  var rho = 0.0;
  for (var a=0;a<3;a++) { for (var b=0;b<3;b++) { for (var c=0;c<3;c++) {
    rho += w[a].x*w[b].y*w[c].z*f32(atomicLoad(&grid[idx(vec3u(base + vec3i(a,b,c)))*4u+3u]))/FX;
  }}}
  rho += wallDensity(p.x);
  let foamy = p.c1.w > 0.5;
  let m = select(1.0, U.foamM, foamy);
  var pr = U.B*(pow(rho/U.rho0, 4.0) - 1.0);
  pr = max(pr, -U.cohesion*U.B);
  if (foamy) { pr = max(pr*0.3, -0.012*U.B); }   // soft, and it hangs together
  let vol = 1.0/max(rho, 0.6*U.rho0);
  // bulk viscosity: damps pressure waves (the never-ending bobbing) but leaves shear and splashes alone
  let div = C[0][0] + C[1][1] + C[2][2];
  pr -= U.bulk*rho*div;
  let mu = select(U.mu, U.foamMu, foamy);
  let D = C + transpose(C);
  let stress = mat3x3f(vec3f(-pr,0,0), vec3f(0,-pr,0), vec3f(0,0,-pr)) + D*mu;
  let A = stress*(-U.dt*vol*4.0) + C;
  for (var a=0;a<3;a++) { for (var b=0;b<3;b++) { for (var c=0;c<3;c++) {
    let weight = w[a].x*w[b].y*w[c].z;
    let cell = vec3u(base + vec3i(a,b,c));
    let dpos = vec3f(f32(a),f32(b),f32(c)) - f;
    let mv = m*weight*(p.v + A*dpos);
    let k = idx(cell)*4u;
    atomicAdd(&grid[k], i32(mv.x*FX));
    atomicAdd(&grid[k+1u], i32(mv.y*FX));
    atomicAdd(&grid[k+2u], i32(mv.z*FX));
  }}}
}

fn solid(v:vec3f, h:Hit, n:vec3f, vw:vec3f, reach:f32, slip:f32)->vec3f {
  if (h.d >= reach*(1.0 + 0.6*U.stick)) { return v; }
  var rel = (v - vw)*(1.0 - 0.6*U.stick);   // thick liquids cling: no slip, reluctant to let go
  let vn = dot(rel,n);
  if (vn < 0.0 || h.d < 0.0) { rel -= n*vn; rel *= slip; }
  return vw + rel;
}

@compute @workgroup_size(4,4,4)
fn gridUpdate(@builtin(workgroup_id) wid:vec3u, @builtin(local_invocation_id) lid:vec3u) {
  let bd = bdims();
  let b = atomicLoad(&blk[bd.x*bd.y*bd.z + wid.x]);
  let c = vec3u(b % bd.x, (b/bd.x) % bd.y, b/(bd.x*bd.y))*4u + lid;
  if (any(c >= U.dims)) { return; }
  let i = idx(c);
  let k = i*4u;
  let m = f32(atomicLoad(&grid[k+3u]))/FX;
  // always clear: momentum left on a (near) massless node would pile up and be re-injected later
  let mom = vec3f(f32(atomicExchange(&grid[k],0)), f32(atomicExchange(&grid[k+1u],0)), f32(atomicExchange(&grid[k+2u],0)))/FX;
  atomicStore(&grid[k+3u],0);
  if (m <= 0.002) { gv[i] = vec4f(0.0); return; }
  var v = mom/m;
  v *= U.damp;
  // settle: very slow motion is numerical noise, bleed it off
  v *= 1.0 - U.dt*(1.5 + 10.5*clamp(U.calm/18.0, 0.0, 1.0))*(1.0 - U.stick)*(1.0 - smoothstep(0.025, 0.09, length(v)*U.dx));
  v.y -= U.gravity*U.dt;
  // nothing has disturbed the scene for a while: let slow motion die out, as it would in real water
  v *= exp(-U.dt*U.calm*(1.0 - smoothstep(0.12, 0.3, length(v)*U.dx)));
  let w = U.origin + vec3f(c)*U.dx;
  let slip = 1.0 - U.friction*0.5;
  if (nearGlass(w) && !deepGlass(w)) { let h = shell(w,false); v = solid(v,h,h.n,vec3f(0.0), 0.5*U.dx, slip); }
  if (nearMasu(w)) { let h = masuHit(w); v = solid(v,h,h.n,vec3f(0.0), 0.5*U.dx, slip); }
  let l = toBottle(w);
  // drag towards the container: it damps sloshing, and for thick liquids it makes them creep
  if (l.y > 0.0 && l.y < G.info.w && dot(l.xz,l.xz) < (G.ext.z+0.007)*(G.ext.z+0.007)) {
    // Water is damped towards the bottle's travel only, never its rotation: tilting must leave the
    // surface free to stay level. Only thick liquids turn with the wall.
    let travel = U.bvel.xyz + cross(U.bomg.xyz, U.by.xyz*(0.075 - G.info.w));
    let rigid = U.bvel.xyz + cross(U.bomg.xyz, w - U.bpos.xyz);
    let vw = mix(travel, rigid, U.stick)/U.dx;
    v = vw + (v - vw)*U.dragB;
  } else if (w.y < 0.006 || (w.y < U.level + 0.002 && length(w.xz) < glassInner(w.y) + U.dx)) {
    v *= U.dragG;
  }
  // after a pour (finest grid): damp what is left in the glass, waves and fine jitter alike
  if (U.rest > 0.0 && w.y < U.top && length(w.xz) < glassInner(w.y) + U.dx) { v *= exp(-U.dt*U.rest); }
  if (nearBottle(l) && !deepBottle(l)) {
    let h = shell(l,true);
    let n = U.bx.xyz*h.n.x + U.by.xyz*h.n.y + U.bz.xyz*h.n.z;
    let vw = (U.bvel.xyz + cross(U.bomg.xyz, w - U.bpos.xyz))/U.dx;
    v = solid(v,h,n,vw, 0.5*U.dx, slip);
  }
  if (w.y <= 0.25*U.dx) { v.y = max(v.y,0.0); v = vec3f(v.x*(1.0-U.friction), v.y, v.z*(1.0-U.friction)); }
  let cfl = length(v)*U.dt; if (cfl > 0.35) { v *= 0.35/cfl; }
  gv[i] = vec4f(v,m);
}

// inner radius of the glass at height y
fn glassInner(y:f32)->f32 {
  var r = G.glass[1].x;
  for (var i=1u;i<u32(G.info.x);i++) { let g = G.glass[i]; if (y >= g.y) { r = mix(g.x, g.z, clamp((y-g.y)/max(g.w-g.y, 1e-5), 0.0, 1.0)); } }
  return r - G.info.z;
}
// height histogram of the liquid in the glass (read back to find the liquid level)
@compute @workgroup_size(64)
fn stats(@builtin(global_invocation_id) id:vec3u) {
  let i = id.x; if (i >= U.count) { return; }
  let p = ps[i]; if (p.alive < 0.5) { return; }
  let w = U.origin + p.x*U.dx;
  if (p.c1.w > 0.5) {
    if (w.y > G.ext.w && w.y < U.top + 0.05 && length(w.xz) < glassInner(min(w.y, U.top)) + 0.002) {
      atomicAdd(&head[2], 1u); atomicAdd(&head[76u + min(u32(w.y/0.0025), 63u)], 1u);
    }
    return;
  }
  // what has collected in the masu around the glass
  if (G.masu.y > 0.0 && w.y < G.masu.z + 0.003 && abs(w.x) < G.masu.x && abs(w.z) < G.masu.x && (length(w.xz) > glassInner(w.y) + 2.0*G.info.z || w.y < G.glass[0].y)) { atomicAdd(&head[3], 1u); atomicAdd(&head[76u + min(u32(w.y/0.0025), 63u)], 1u); }
  // what is still in the bottle (to know when it has run dry)
  let lb = toBottle(w);
  if (lb.y > 0.0 && lb.y < G.info.w && dot(lb.xz,lb.xz) < (G.ext.z+0.003)*(G.ext.z+0.003)) { atomicAdd(&head[140], 1u); }
  if (p.c0.w < 0.5 && w.y > G.ext.w && w.y < U.top + 0.006 && length(w.xz) < glassInner(w.y) + 0.001) {
    atomicAdd(&head[1], 1u);
    atomicAdd(&head[4u + min(u32(w.y/0.0025), 63u)], 1u);
  }
}

fn spawn(x:vec3f, v:vec3f, kind:f32, life:f32) {
  let s = atomicAdd(&head[0], 1u) % NSEC;
  sec[s] = S(x, life, v, kind);
}

@compute @workgroup_size(64)
fn g2p(@builtin(global_invocation_id) id:vec3u) {
  let i = id.x; if (i >= U.count) { return; }
  var p = ps[i]; if (p.alive < 0.5) { return; }
  if (p.c0.w > 0.5) {
    let id = u32(p.c0.w);
    let r = rel[id*2u]; if (r.w < 0.5) { return; }
    let rv = rel[id*2u+1u].xyz;
    let h = vec3f(hash(i*13u+1u), hash(i*29u+7u), hash(i*53u+3u)) - 0.5;
    // the strand flows into the pool where it lands: no blob is left hanging above it
    var wp = r.xyz + vec3f(h.x*0.007, h.y*0.004, h.z*0.007);
    wp.y = max(wp.y, 0.002);
    // a batch delivered inside the glass must not be scattered through its wall
    if (r.y < U.top && length(r.xz) < glassInner(r.y) + 0.0004) {
      let lim = glassInner(wp.y) - 0.0025; let rr = length(wp.xz);
      if (rr > lim) { wp = vec3f(wp.x*lim/rr, wp.y, wp.z*lim/rr); }
    }
    p.x = (wp - U.origin)/U.dx; p.v = rv/U.dx;
    p.c0 = vec4f(0.0); p.c1 = vec4f(0.0); p.c2 = vec4f(0.0);
    ps[i] = p; return;
  }
  let foamy = p.c1.w > 0.5;
  if (foamy && hash(i*101u + U.seed*31u) < U.foamDie) { p.alive = 0.0; ps[i] = p; return; }
  let base = vec3i(floor(p.x - 0.5));
  let f = p.x - vec3f(base);
  var w = array<vec3f,3>(0.5*(1.5-f)*(1.5-f), 0.75-(f-1.0)*(f-1.0), 0.5*(f-0.5)*(f-0.5));
  var v = vec3f(0.0); var c0 = vec3f(0.0); var c1 = vec3f(0.0); var c2 = vec3f(0.0);
  var rho = 0.0; var grad = vec3f(0.0);
  for (var a=0;a<3;a++) { for (var b=0;b<3;b++) { for (var c=0;c<3;c++) {
    let weight = w[a].x*w[b].y*w[c].z;
    let cell = vec3u(base + vec3i(a,b,c));
    let dpos = vec3f(f32(a),f32(b),f32(c)) - f;
    let g = gv[idx(cell)];
    let wv = weight*g.xyz;
    v += wv;
    c0 += wv*dpos.x*4.0; c1 += wv*dpos.y*4.0; c2 += wv*dpos.z*4.0;
    rho += weight*g.w;
    grad += weight*g.w*dpos*4.0;
  }}}
  // surface tension: pull sparse (surface) particles towards the bulk
  if (rho < 0.75*U.rho0) { if (rho + wallDensity(p.x) < 0.75*U.rho0) { v += grad*(U.tension*U.dt/U.rho0); } }
  let sp = length(v)*U.dx;
  let vmax = 0.45/U.dt;
  if (length(v) > vmax) { v = normalize(v)*vmax; }
  var slip = 0.0;
  if (foamy) {
    // foam is mostly gas: under the liquid surface it rises, above it it sits and creeps
    let w0 = U.origin + p.x*U.dx;
    let inside = length(w0.xz) < glassInner(min(w0.y, U.top));
    // the beer surface is a floor for the foam
    if (inside && w0.y < U.level + 0.0025) { slip = min(0.45, (U.level + 0.0025 - w0.y)*60.0)/U.dx; v.y = max(v.y, 0.0); }
    // a glass full of beer has no room left: the head is shouldered over the rim
    if (U.level > U.top - 0.007 && w0.y > U.top - 0.004 && length(w0.xz) < glassInner(U.top) + 0.004) {
      let out = w0.xz/max(length(w0.xz), 0.004)*(0.05/U.dx); v.x += (out.x - v.x)*min(1.0, U.dt*12.0); v.z += (out.y - v.z)*min(1.0, U.dt*12.0); }
    v *= 1.0 - U.dt*2.0;
  }
  // beer caught up in the head drains back down through it
  if (!foamy && U.sink > 0.5) {
    let w0 = U.origin + p.x*U.dx;
    if (w0.y > U.level + 0.0035 && w0.y < U.top + 0.012 && length(w0.xz) < glassInner(min(w0.y, U.top))) { slip = -select(0.12, 0.22, U.dx > 0.006)/U.dx; }
  }
  var x = p.x + (v + vec3f(0.0, slip, 0.0))*U.dt;
  var wp = U.origin + x*U.dx;
  let rad = 0.22*U.dx;
  if (nearGlass(wp) && !deepGlass(wp)) {
    let h = shell(wp,false);
    if (h.d < rad) { wp += h.n*(rad-h.d); let vn = dot(v,h.n); if (vn<0.0) { v -= h.n*vn; v *= 1.0-U.friction*0.15; } }
    // over the lip of the reishu glass the liquid hugs the outside and runs down into the masu
    if (!foamy && G.masu.y > 0.0 && wp.y < U.top + 0.004 && wp.y > G.glass[0].y) {
      let rr = length(wp.xz); let gr = glassInner(min(wp.y, U.top)) + G.info.z;
      if (rr > gr && rr < gr + G.info.z + 0.007) {
        let n2 = wp.xz/rr; let vr = dot(v.xz, n2); let to = min(vr, -0.035/U.dx);
        let k = (to - vr)*min(1.0, U.dt*90.0); v.x += n2.x*k; v.z += n2.y*k; }
    }
    // foam clings to the glass, so what runs over the rim slides down slowly in one sheet
    if (foamy && h.d < 4.0*rad && length(wp.xz) > glassInner(min(wp.y, U.top))) { v *= max(0.0, 1.0 - U.dt*230.0); wp -= h.n*max(h.d - rad, 0.0)*min(1.0, U.dt*20.0); }
  }
  if (nearMasu(wp)) {
    let h = masuHit(wp);
    if (h.d < rad) { wp += h.n*(rad-h.d); let vn = dot(v,h.n); if (vn<0.0) { v -= h.n*vn; v *= 1.0-U.friction*0.15; } }
  }
  let l = toBottle(wp);
  if (nearBottle(l) && !deepBottle(l)) {
    let h = shell(l,true);
    if (h.d < rad) {
      let n = U.bx.xyz*h.n.x + U.by.xyz*h.n.y + U.bz.xyz*h.n.z;
      wp += n*(rad-h.d);
      let vw = (U.bvel.xyz + cross(U.bomg.xyz, wp - U.bpos.xyz))/U.dx;
      let vn = dot(v-vw,n); if (vn<0.0) { v -= n*vn; }
    }
  }
  // air has to get back in through the neck, which limits how fast a real bottle pours
  let ln = toBottle(wp);
  if (ln.y > G.info.w - 0.055 && ln.y < G.info.w && length(ln.xz) < 0.02) {
    let vw = (U.bvel.xyz + cross(U.bomg.xyz, wp - U.bpos.xyz))/U.dx;
    let rel = v - vw; let s = length(rel)*U.dx;
    if (s > U.neck) { v = vw + rel*(U.neck/s); }
  }
  if (!foamy && U.stick > 0.5 && rho < 0.55*U.rho0 && ln.y > 0.0 && ln.y < G.info.w - 0.004 && length(ln.xz) < G.ext.z + 0.007) {
    let vw = (U.bvel.xyz + cross(U.bomg.xyz, wp - U.bpos.xyz) - vec3f(0.0, 0.015, 0.0))/U.dx;
    v = vw + (v - vw)*exp(-U.dt*45.0);
  }
  // leaving through the mouth: the particle becomes part of the thread
  var tag = 0.0;
  let lm = ln;
  // U.batch > 0: thick liquid, the particle joins the thread. U.batch < 0: thin liquid, only measured
  let beyond = !foamy && lm.y > G.info.w + 0.0012 && lm.y < G.info.w + 0.03 && dot(lm.xz,lm.xz) < 0.0009;
  let crossing = toBottle(U.origin + p.x*U.dx).y <= G.info.w + 0.0012;
  // no crossing test for the thread: a tilting bottle sweeps its mouth past particles, which must not fall loose
  let joins = beyond && U.batch > 0.5 && wp.y > max(U.level + 0.02, 0.025);
  if (joins || (beyond && crossing && U.batch < -0.5)) {
    tag = max(U.batch, 0.0);
    let vv = v*U.dx;
    atomicAdd(&head[68], 1u);
    atomicAdd(&head[69], bitcast<u32>(i32(vv.x*1000.0))); atomicAdd(&head[70], bitcast<u32>(i32(vv.y*1000.0))); atomicAdd(&head[71], bitcast<u32>(i32(vv.z*1000.0)));
    atomicAdd(&head[72], bitcast<u32>(i32(lm.x*100000.0))); atomicAdd(&head[73], bitcast<u32>(i32((lm.y-G.info.w)*100000.0))); atomicAdd(&head[74], bitcast<u32>(i32(lm.z*100000.0)));
  }
  if (wp.y < rad) { wp.y = rad; v.y = max(v.y,0.0); v = vec3f(v.x*(1.0-U.friction*0.3), v.y, v.z*(1.0-U.friction*0.3)); }
  x = (wp - U.origin)/U.dx;
  let hi = vec3f(U.dims) - 3.0;
  if (x.x < 2.0 || x.z < 2.0 || x.x > hi.x || x.z > hi.z) { p.alive = 0.0; }  // fell off the table
  if (x.y > hi.y) { v.y = min(v.y, 0.0); }
  x = clamp(x, vec3f(2.0,1.0,2.0), hi);

  p.x = x; p.v = v; p.rho = rho;
  // beer that comes to rest high up on the head froths into it: no puddle of beer is left riding on the foam
  var froth = foamy;
  if (!foamy && U.sink > 0.5 && wp.y > max(U.level + 0.02, U.top - 0.006) && wp.y < U.top + 0.012 && length(v)*U.dx < 0.25 && length(wp.xz) < glassInner(min(wp.y, U.top)) && hash(i*307u + U.seed*13u) < U.dt*5.0) { froth = true; }
  p.c0 = vec4f(c0, tag); p.c1 = vec4f(c1, select(0.0,1.0,froth)); p.c2 = vec4f(c2,0.0);
  if (foamy) {
    p.c2.w = rho/U.rho0; // the renderer shrinks foam that has come loose
    // scraps torn off the head outside the glass are only a few bubbles: they soon burst
    if (rho < 0.22*U.rho0 && length(wp.xz) > glassInner(min(wp.y, U.top)) + 0.001 && hash(i*211u + U.seed*7u) < U.dt*5.0) { p.alive = 0.0; }
  }
  ps[i] = p;
}

fn sampleG(w:vec3f)->vec4f {
  let g = (w - U.origin)/U.dx;
  let c = vec3i(floor(g)); let f = g - vec3f(c);
  if (any(c < vec3i(0)) || any(c >= vec3i(U.dims)-1)) { return vec4f(0.0); }
  var vm = vec3f(0.0); var mm = 0.0; var ws = 0.0;
  for (var k=0;k<8;k++) {
    let o = vec3i(k&1, (k>>1)&1, (k>>2)&1);
    let wt = select(1.0-f.x, f.x, o.x==1)*select(1.0-f.y, f.y, o.y==1)*select(1.0-f.z, f.z, o.z==1);
    let n = gv[idx(vec3u(c+o))];
    mm += wt*n.w;
    if (n.w > 0.0) { vm += wt*n.xyz; ws += wt; }
  }
  if (ws > 0.0) { vm /= ws; }
  return vec4f(vm*U.dx, mm/U.rho0);
}

@compute @workgroup_size(64)
fn secondary(@builtin(global_invocation_id) id:vec3u) {
  let i = id.x; if (i >= NSEC) { return; }
  var s = sec[i];
  let dt = U.frameDt;
  if (s.life <= 0.0) {
    // carbonation: streams of fine bubbles from nucleation sites on the floor of the glass
    if (i < 1800u && U.carbon > 0.0 && U.level > G.ext.w + 0.01 && hash(i*7919u + U.seed) < dt*U.carbon*0.11) {
      var h = u32(hash(i+U.seed*3u)*36.0);
      var y = G.glass[0].y + G.info.z + 0.0008;
      if (hash(i*5u+U.seed) < 0.25) { h = i*31u + U.seed; y = mix(y, U.level - 0.004, hash(i+U.seed*17u)); }
      let a = 6.2832*hash(h*101u+1u); let r = sqrt(hash(h*211u+2u))*(glassInner(y) - 0.003);
      sec[i] = S(vec3f(cos(a)*r, y, sin(a)*r), 8.0, vec3f(0.0, 0.03, 0.0), 0.0);
    }
    return;
  }
  s.life -= dt;
  let rnd = hash(i*31u+7u);
  if (s.kind == 2.0) {
    s.v.y -= U.gravity*U.dx*dt;
    s.x += s.v*dt;
    if (s.x.y < 0.0008) { s.life = 0.0; }
  } else if (s.x.y < U.level - 0.0012 && length(s.x.xz) < glassInner(s.x.y) + 0.001) {
    let g = sampleG(s.x);
    let wob = vec3f(sin(U.time*9.0+rnd*40.0), 0.0, cos(U.time*7.0+rnd*70.0))*0.0025;
    let tv = g.xyz*0.7 + vec3f(0.0, 0.025+0.06*rnd*rnd, 0.0) + wob;
    s.v = mix(s.v, tv, min(1.0, dt*10.0));
    s.x += s.v*dt;
    let lim = glassInner(s.x.y) - 0.0009; let rr = length(s.x.xz);
    if (rr > lim) { s.x = vec3f(s.x.x*lim/rr, s.x.y, s.x.z*lim/rr); }
    s.x.y = max(s.x.y, G.glass[0].y + G.info.z);
  } else {
    s.life = 0.0;
  }
  sec[i] = s;
}
