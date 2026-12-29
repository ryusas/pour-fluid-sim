struct R {
  view:mat4x4f, proj:mat4x4f,
  cx:vec4f, cy:vec4f, cz:vec4f, eye:vec4f,   // camera basis
  res:vec4f,      // w,h, tanHalfFov, aspect
  grid:vec4f,     // origin.xyz, dx
  dom:vec4f,      // domain size x,y,z, rho0
  absorb:vec4f,   // rgb 1/m, turbidity 1/m
  albedo:vec4f,   // rgb, metalness
  foam:vec4f,     // rgb, ior
  bx:vec4f, by:vec4f, bz:vec4f, bpos:vec4f,
  tint:vec4f,     // bottle glass absorption rgb, exposure
  light:vec4f,    // direction to the sun, power
  lu:vec4f, lv:vec4f, lc:vec4f,               // light-space basis; centre + half size
  sky0:vec4f, sky1:vec4f, win:vec4f, box:vec4f, ceil:vec4f,  // environment
  sun:vec4f,      // sun colour, caustic strength
  style:vec4f,    // table material, silky foam, bubble size, bokeh
  lens:vec4f,     // focus distance, depth of field, bloom, 0
  head:vec4f,     // foam head: base height, thickness, time, rim height
  over:vec4f,     // overflow: length of the foam run down the glass, puddle radius, thread active, ripple
};
struct Shape { glass:array<vec4f,8>, bottle:array<vec4f,8>, info:vec4f, masu:vec4f, shadow:array<vec4f,8>,
  ext:vec4f,     // glass max radius, shadow segments, bottle max radius, glass floor
  deep:vec4f };
struct Seg { p:vec4f, n:vec4f };     // (r0,y0,r1,y1) and the normals at both ends
struct Mesh { g:array<Seg,192>, b:array<Seg,192>, gRun:array<vec4f,24>, bRun:array<vec4f,24>, info:vec4f, box:vec4f };   // counts: glass, its outer part, bottle, outer; bounds
struct P { x:vec3f, rho:f32, v:vec3f, alive:f32, c0:vec4f, c1:vec4f, c2:vec4f };
struct S { x:vec3f, life:f32, v:vec3f, kind:f32 };
@group(0) @binding(0) var<uniform> U:R;

// ---------- particle passes ----------
@group(0) @binding(1) var<storage,read> ps: array<P>;
@group(0) @binding(2) var<storage,read> sec: array<S>;
struct VO { @builtin(position) pos:vec4f, @location(0) uv:vec2f, @location(1) vp:vec3f, @location(2) @interpolate(flat) a:f32, @location(3) @interpolate(flat) b:f32 };
const Q = array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1));
fn quad(world:vec3f, rad:f32, q:vec2f, vel:vec3f)->VO {
  var o:VO;
  let c = (U.view*vec4f(world,1.0)).xyz;
  // stretch sprites along screen-space velocity so fast streams stay connected
  let vv = (U.view*vec4f(vel,0.0)).xy;
  let sp = length(vv);
  var ax = vec2f(1.0,0.0); if (sp > 1e-4) { ax = vv/sp; }
  let st = 1.0 + clamp((sp-0.25)*0.7, 0.0, 0.8);
  let off = ax*q.x*rad*st + vec2f(-ax.y,ax.x)*q.y*rad/sqrt(st);
  let p = c + vec3f(off, 0.0);
  o.pos = U.proj*vec4f(p,1.0); o.uv = q; o.vp = p;
  return o;
}
fn hidden()->VO { var o:VO; o.pos = vec4f(2.0,2.0,2.0,1.0); return o; }
@vertex fn vsP(@builtin(vertex_index) vi:u32, @builtin(instance_index) ii:u32)->VO {
  let p = ps[ii]; if (p.alive < 0.5 || p.c0.w > 0.5 || p.c1.w > 0.5) { return hidden(); }
  let dx = U.grid.w;
  let dens = clamp(p.rho/U.dom.w, 0.0, 1.0);
  let rad = dx*mix(0.56, 0.68, smoothstep(0.15,0.7,dens));
  var o = quad(U.grid.xyz + p.x*dx, rad, Q[vi], p.v*dx);
  o.a = rad; return o;
}
struct DO { @location(0) d:vec4f, @builtin(frag_depth) fd:f32 };
@fragment fn fsDepth(i:VO)->DO {
  let r2 = dot(i.uv,i.uv); if (r2 > 1.0) { discard; }
  let vz = i.vp.z + sqrt(1.0-r2)*i.a;
  let c = U.proj*vec4f(i.vp.xy, vz, 1.0);
  var o:DO; o.d = vec4f(-vz,0,0,0); o.fd = c.z/c.w; return o;
}
@vertex fn vsT(@builtin(vertex_index) vi:u32, @builtin(instance_index) ii:u32)->VO {
  let p = ps[ii]; if (p.alive < 0.5 || p.c0.w > 0.5 || p.c1.w > 0.5) { return hidden(); }
  let dx = U.grid.w;
  var o = quad(U.grid.xyz + p.x*dx, dx, Q[vi], p.v*dx);
  o.a = dx; return o;
}
@fragment fn fsThick(i:VO)->@location(0) vec4f {
  let r2 = dot(i.uv,i.uv); if (r2 > 1.0) { discard; }
  let dx = U.grid.w;
  // integral over the sprite equals the particle volume (dx/2)^3
  let k = dx*0.125/(4.18879);
  return vec4f(2.0*k*sqrt(1.0-r2),0,0,0);
}
// ---------- the foam fluid ----------
@vertex fn vsFm(@builtin(vertex_index) vi:u32, @builtin(instance_index) ii:u32)->VO {
  let p = ps[ii]; if (p.alive < 0.5 || p.c1.w < 0.5) { return hidden(); }
  let dx = U.grid.w; let rad = dx*0.78*clamp((p.c2.w - 0.12)/0.3, 0.3, 1.0); // loose scraps stay small flecks
  var o = quad(U.grid.xyz + p.x*dx, rad, Q[vi], vec3f(0.0)); o.a = rad; return o;
}
@fragment fn fsFmThick(i:VO)->@location(0) vec4f {
  let r2 = dot(i.uv,i.uv); if (r2 > 1.0) { discard; }
  return vec4f(1.1*i.a*sqrt(1.0-r2),0,0,0);
}

// ---------- the poured thread: the same liquid, joined into one tapered strand ----------
@group(0) @binding(16) var<storage,read> strm: array<vec4f>;   // pairs of (xyz, radius)
struct SO { @builtin(position) pos:vec4f, @location(0) vp:vec3f, @location(1) @interpolate(flat) a:vec4f, @location(2) @interpolate(flat) b:vec4f };
@vertex fn vsS(@builtin(vertex_index) vi:u32, @builtin(instance_index) ii:u32)->SO {
  let A = strm[ii*2u]; let B = strm[ii*2u+1u];
  let a = (U.view*vec4f(A.xyz,1.0)).xyz; let b = (U.view*vec4f(B.xyz,1.0)).xyz;
  var d = b.xy/-b.z - a.xy/-a.z; if (length(d) < 1e-6) { d = vec2f(0.0,1.0); }
  d = normalize(d); let n = vec2f(-d.y, d.x);
  let q = Q[vi]; let end = q.x*0.5+0.5; let rad = max(A.w, B.w)*1.25;
  let p = mix(a,b,end) + vec3f(n*q.y*rad + d*q.x*rad, 0.0);
  var o:SO; o.pos = U.proj*vec4f(p,1.0); o.vp = p; o.a = vec4f(a, A.w); o.b = vec4f(b, B.w); return o;
}
// ray from the camera against a rounded segment: returns (distance, position along the axis)
fn capsule(rd:vec3f, a:vec3f, b:vec3f, ra:f32, rb:f32)->vec2f {
  let ba = b - a; let baba = max(dot(ba,ba), 1e-12);
  let h0 = clamp(dot(rd*dot(a,rd) - a, ba)/baba, 0.0, 1.0);
  let r = mix(ra, rb, h0);
  let oa = -a; let bard = dot(ba,rd); let baoa = dot(ba,oa); let rdoa = dot(rd,oa); let oaoa = dot(oa,oa);
  let A = baba - bard*bard; let B = baba*rdoa - baoa*bard; let C = baba*oaoa - baoa*baoa - r*r*baba;
  let h = B*B - A*C;
  if (h >= 0.0 && A > 1e-12) {
    let t = (-B - sqrt(h))/A; let y = baoa + t*bard;
    if (y > 0.0 && y < baba) { return vec2f(t, y/baba); }
  }
  var best = vec2f(-1.0, 0.0);
  for (var k=0;k<2;k++) {
    let c = select(a, b, k==1); let cr = select(ra, rb, k==1);
    let bb = -dot(rd,c); let hh = bb*bb - (dot(c,c) - cr*cr);
    if (hh > 0.0) { let t = -bb - sqrt(hh); if (best.x < 0.0 || t < best.x) { best = vec2f(t, f32(k)); } }
  }
  return best;
}
@fragment fn fsSDepth(i:SO)->DO {
  let rd = normalize(i.vp);
  let h = capsule(rd, i.a.xyz, i.b.xyz, i.a.w, i.b.w);
  if (h.x < 0.0) { discard; }
  let q = rd*h.x; let c = U.proj*vec4f(q,1.0);
  var o:DO; o.d = vec4f(-q.z,0,0,0); o.fd = c.z/c.w; return o;
}
@fragment fn fsSThick(i:SO)->@location(0) vec4f {
  // chord through the strand, counted once per segment (no doubling at the joints)
  let rd = normalize(i.vp); let ba = i.b.xyz - i.a.xyz;
  let n = cross(rd, ba); let nl = length(n); if (nl < 1e-9) { discard; }
  let dist = abs(dot(i.a.xyz, n))/nl;
  let s = dot(rd*dot(i.a.xyz,rd) - i.a.xyz, ba)/max(dot(ba,ba),1e-12);
  if (s < 0.0 || s >= 1.0) { discard; }
  let r = mix(i.a.w, i.b.w, s);
  if (dist >= r) { discard; }
  return vec4f(2.0*sqrt(r*r - dist*dist),0,0,0);
}

// ---------- packed surface bubbles ----------
struct Bub { c:vec4f, s:vec4f, nb:array<vec4f,6> };   // centre+radius; kind, progress, seed, neighbours
@group(0) @binding(19) var<storage,read> bubs: array<Bub>;
struct BO { @builtin(position) pos:vec4f, @location(0) vp:vec3f, @location(1) @interpolate(flat) i:u32 };
@vertex fn vsB(@builtin(vertex_index) vi:u32, @builtin(instance_index) ii:u32)->BO {
  let b = bubs[ii]; let c = (U.view*vec4f(b.c.xyz,1.0)).xyz;
  let p = c + vec3f(Q[vi]*b.c.w*1.25, 0.0);
  var o:BO; o.pos = U.proj*vec4f(p,1.0); o.vp = p; o.i = ii; return o;
}
struct BF { @location(0) c:vec4f, @location(1) d:vec4f, @builtin(frag_depth) fd:f32 };
@fragment fn fsB(i:BO)->BF {
  let b = bubs[i.i]; let kind = b.s.x; let R = b.c.w; let C = b.c.xyz;
  let ro = U.eye.xyz;
  let rd = normalize(U.cx.xyz*i.vp.x + U.cy.xyz*i.vp.y + U.cz.xyz*i.vp.z);
  let oc = ro - C; let B = dot(oc,rd); let h = B*B - dot(oc,oc) + R*R;
  if (h <= 0.0) { discard; }
  var t = -B - sqrt(h);
  var P = ro + rd*t;
  let dome = kind == 0.0 || kind == 2.0;
  if (dome && P.y < C.y) { t = -B + sqrt(h); P = ro + rd*t; if (P.y < C.y) { discard; } }
  var line = 0.0;
  if (dome) {
    // where neighbours press together they share a flat wall (power diagram), never overlapping
    let n = i32(b.s.w);
    let di = dot(P.xz - C.xz, P.xz - C.xz) - R*R;
    for (var k=0;k<n;k++) {
      let q = b.nb[k]; let dj = dot(P.xz - q.xz, P.xz - q.xz) - q.w*q.w;
      if (dj < di) { discard; }
      let wall = (dj - di)/(2.0*max(length(q.xz - C.xz), 1e-5));
      line = max(line, 1.0 - smoothstep(0.00003, 0.00008 + R*0.05, wall));
    }
  }
  var nrm = (P - C)/R;
  if (dot(nrm,rd) > 0.0) { nrm = -nrm; }
  let cs = clamp(-dot(nrm,rd), 0.0, 1.0);
  let F = 0.02 + 0.98*pow(1.0-cs, 3.0);
  let L = U.light.xyz;
  let film = mix(U.foam.rgb, vec3f(1.0), 0.55);
  let glint = pow(max(dot(reflect(rd,nrm),L),0.0), 90.0)*2.2 + pow(max(dot(nrm, normalize(U.cy.xyz*0.6 - U.cx.xyz*0.35 - rd*0.7)),0.0), 90.0)*0.7;
  var rgb = env(reflect(rd,nrm), 0.02)*F*0.95 + U.sun.rgb*glint + film*0.025;
  var al = 0.035 + 0.55*F;
  if (dome) {
    let foot = 1.0 - smoothstep(0.02, 0.24, (P.y - C.y)/R);      // meniscus where the film meets the liquid
    let w = max(line*0.85, foot*0.55);
    rgb += film*w*0.42; al += w*0.5;
  }
  if (kind == 2.0) {
    // bursting: a hole opens from one point and its thick rim sweeps across the film
    let prog = b.s.y;
    let pole = normalize(vec3f(sin(b.s.z*37.0)*0.6, 1.0, cos(b.s.z*53.0)*0.6));
    let ang = acos(clamp(dot((P - C)/R, pole), -1.0, 1.0));
    let open = prog*2.3 + 0.1*sin(atan2(P.z - C.z, P.x - C.x)*9.0 + b.s.z*90.0)*prog;
    if (ang < open) { discard; }
    let rim = 1.0 - smoothstep(0.05, 0.24, ang - open);
    rgb += film*rim*0.6; al += rim*0.65; 
  }
  if (kind == 3.0) { rgb = film*0.45 + env(reflect(rd,nrm),0.02)*F + U.sun.rgb*glint; al = 0.75; }
  let v = (U.view*vec4f(P,1.0));
  let cp = U.proj*v;
  var o:BF; let a = clamp(al,0.0,1.0); o.c = vec4f(rgb, a); o.d = vec4f(-v.z,0,0,0); o.fd = cp.z/cp.w; return o;
}

// ---------- light space (caustics) ----------
const LRES = 384.0;
const TMIN = vec2f(-0.30,-0.25);
const TSIZE = vec2f(0.60,0.50);
fn toLight(w:vec3f)->vec3f {
  let d = w - U.lc.xyz;
  return vec3f(dot(d,U.lu.xyz)/U.lc.w, dot(d,U.lv.xyz)/U.lc.w, 0.5 - dot(d,U.light.xyz));  // ndc.xy, travel distance
}
struct LO { @builtin(position) pos:vec4f, @location(0) uv:vec2f, @location(1) z:f32 };
@vertex fn vsL(@builtin(vertex_index) vi:u32, @builtin(instance_index) ii:u32)->LO {
  let p = ps[ii]; var o:LO;
  if (p.alive < 0.5 || p.c0.w > 0.5 || p.c1.w > 0.5) { o.pos = vec4f(2,2,2,1); return o; }
  let dx = U.grid.w; let rad = dx*0.7; let q = Q[vi];
  let l = toLight(U.grid.xyz + p.x*dx);
  o.pos = vec4f(l.xy + q*rad/U.lc.w, 0.5, 1.0); o.uv = q; o.z = l.z; return o;
}
struct LD { @location(0) d:vec4f, @builtin(frag_depth) fd:f32 };
@fragment fn fsLFront(i:LO)->LD {
  let r2 = dot(i.uv,i.uv); if (r2 > 1.0) { discard; }
  let t = i.z - sqrt(1.0-r2)*U.grid.w*0.7; var o:LD; o.d = vec4f(t); o.fd = clamp(t,0.0,1.0); return o;
}
@fragment fn fsLBack(i:LO)->LD {
  let r2 = dot(i.uv,i.uv); if (r2 > 1.0) { discard; }
  let t = i.z + sqrt(1.0-r2)*U.grid.w*0.7; var o:LD; o.d = vec4f(t); o.fd = clamp(t,0.0,1.0); return o;
}
fn valid(z:f32)->bool { return z > 0.001 && z < 50.0; }
@fragment fn fsSmoothL(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let p = vec2i(pos.xy);
  let z = textureLoad(depthT,p,0).r;
  if (!valid(z)) { return vec4f(z); }
  var sum = z; var ws = 1.0;
  for (var i=1;i<=6;i++) {
    let o = vec2i(dir.xy)*i; let w = exp(-f32(i*i)/14.0);
    let a = textureLoad(depthT, p+o, 0).r; let b = textureLoad(depthT, p-o, 0).r;
    if (valid(a) && valid(b) && abs(a-z) < 0.02 && abs(b-z) < 0.02) { sum += w*(a+b); ws += 2.0*w; }
  }
  return vec4f(sum/ws);
}
@group(0) @binding(11) var frontT: texture_2d<f32>;
@group(0) @binding(12) var backT: texture_2d<f32>;
fn lightPos(uvTex:vec2f, t:f32)->vec3f {
  let n = vec2f(uvTex.x/LRES*2.0-1.0, 1.0-uvTex.y/LRES*2.0);
  return U.lc.xyz + (U.lu.xyz*n.x + U.lv.xyz*n.y)*U.lc.w + U.light.xyz*(0.5 - t);
}
// surface normal (towards the light side) from a light-space depth map
fn lightNormal(back:bool, p:vec2i, z:f32)->vec3f {
  var a:array<f32,4>;
  let off = array<vec2i,4>(vec2i(2,0),vec2i(-2,0),vec2i(0,2),vec2i(0,-2));
  for (var k=0;k<4;k++) {
    var v:f32; if (back) { v = textureLoad(backT,p+off[k],0).r; } else { v = textureLoad(frontT,p+off[k],0).r; }
    if (!valid(v) || abs(v-z) > 0.015) { v = 9.0; }
    a[k] = v;
  }
  let h = 4.0*U.lc.w/LRES;
  var gx = 0.0; var gy = 0.0;
  if (a[0] < 8.0 && a[1] < 8.0) { gx = (a[0]-a[1])/(2.0*h); } else if (a[0] < 8.0) { gx = (a[0]-z)/(0.5*h*2.0); } else if (a[1] < 8.0) { gx = (z-a[1])/h; }
  if (a[2] < 8.0 && a[3] < 8.0) { gy = (a[2]-a[3])/(2.0*h); } else if (a[2] < 8.0) { gy = (a[2]-z)/h; } else if (a[3] < 8.0) { gy = (z-a[3])/h; }
  // texture y points down, lv points up; t increases away from the light
  return normalize(U.light.xyz + U.lu.xyz*gx - U.lv.xyz*gy);
}
struct PO { @builtin(position) pos:vec4f, @location(0) uv:vec2f, @location(1) col:vec3f };
@vertex fn vsPhoton(@builtin(vertex_index) vi:u32, @builtin(instance_index) ii:u32)->PO {
  var o:PO; o.pos = vec4f(2,2,2,1);
  let p = vec2i(i32(ii % 384u), i32(ii / 384u));
  let zf = textureLoad(frontT,p,0).r; let zb = textureLoad(backT,p,0).r;
  if (!valid(zf) || !valid(zb) || U.albedo.w > 0.5) { return o; }
  // Only a body of liquid casts a caustic. A flying drop or a thin thread acts as a tiny ball lens whose
  // few photons land as a ring of separate white dots, flashing for one frame.
  var around = 0;
  let near = array<vec2i,4>(vec2i(8,0), vec2i(-8,0), vec2i(0,8), vec2i(0,-8));
  for (var k=0;k<4;k++) { let v = textureLoad(frontT, p + near[k], 0).r; if (valid(v) && abs(v - zf) < 0.02) { around++; } }
  if (around < 3) { return o; }
  let L = U.light.xyz; let d = -L; let ior = U.foam.w;
  let p1 = lightPos(vec2f(p)+0.5, zf);
  let n1 = lightNormal(false, p, zf);
  var t1 = refract(d, n1, 1.0/ior); if (dot(t1,t1) < 0.1) { return o; }
  let thick = max(zb - zf, 0.001);
  var p2 = p1 + t1*min(thick/max(dot(t1,d),0.3), 0.12);
  p2.y = max(p2.y, 0.0005);
  let l2 = toLight(p2);
  let q2 = vec2i(vec2f((l2.x+1.0)*0.5*LRES, (1.0-l2.y)*0.5*LRES));
  var z2 = textureLoad(backT,q2,0).r; var qb = q2; if (!valid(z2)) { z2 = zb; qb = p; }
  var n2 = lightNormal(true, qb, z2);
  if (dot(n2,d) < 0.0) { n2 = normalize(n2 - 2.0*dot(n2,d)*d); }
  var t2 = refract(t1, -n2, ior); if (dot(t2,t2) < 0.1) { return o; }
  if (t2.y > -0.05) { return o; }
  let s = min(p2.y / -t2.y, 0.4);
  let hit = p2 + t2*s;
  let c1 = max(dot(n1,L),0.0);
  let F = 0.02 + 0.98*pow(1.0-c1,5.0);
  let tr = exp(-(U.absorb.rgb*0.8 + U.absorb.w*0.5)*thick)*(1.0-F)*(1.0-F);
  let area = pow(2.0*U.lc.w/LRES, 2.0)/L.y;
  let h = 0.0028;
  let q = array<vec2f,3>(vec2f(-1.7321,-1.0), vec2f(1.7321,-1.0), vec2f(0.0,2.0))[vi];
  let uv = (hit.xz + q*h - TMIN)/TSIZE;
  o.pos = vec4f(uv.x*2.0-1.0, 1.0-uv.y*2.0, 0.5, 1.0); o.uv = q;
  o.col = tr*2.0*area/(3.14159*h*h);
  return o;
}
@fragment fn fsPhoton(i:PO)->@location(0) vec4f {
  let r2 = dot(i.uv,i.uv); if (r2 > 1.0) { discard; }
  return vec4f(i.col*(1.0-r2), 1.0);
}

// ---------- foam: thin-film bubbles and silky head ----------
fn h1(i:u32)->f32 { return fract(f32(i % 100000u)*0.6180339); }
fn bubbleRad(ii:u32, kind:f32)->f32 {
  let a = h1(ii); let b = fract(a*37.71);
  // many tiny ones, a few large ones
  if (kind == 0.0) { return (0.00025 + 0.0013*a*a*a)*U.style.z; }
  if (kind == 1.0 || kind == 3.0) { return (0.0005 + 0.0042*pow(a,5.0) + 0.0005*b)*U.style.z; }
  return 0.0004 + 0.0007*a*a;
}
@vertex fn vsF(@builtin(vertex_index) vi:u32, @builtin(instance_index) ii:u32)->VO {
  let s = sec[ii]; if (s.life <= 0.0) { return hidden(); }
  var rad = bubbleRad(ii, s.kind);
  var age = 0.0;
  if (s.kind == 3.0) { age = clamp(1.0 - s.life/0.11, 0.0, 1.0); rad *= 1.35 + 1.5*age; }
  var o = quad(s.x, rad, Q[vi], select(vec3f(0.0), s.v, s.kind==2.0));
  o.a = rad; o.b = s.kind; if (s.kind == 3.0) { o.b = 3.0 + age*0.99; } return o;
}
struct FO { @location(0) c:vec4f, @location(1) d:vec4f };
@fragment fn fsFoam(i:VO)->FO {
  let r2 = dot(i.uv,i.uv); if (r2 > 1.0) { discard; }
  if (i.b >= 3.0) {
    // burst: the film snaps into a torn, fast-opening ring and flings a few droplets
    let age = i.b - 3.0; let rr = sqrt(r2); let ang = atan2(i.uv.y, i.uv.x);
    let ringR = 0.45 + 0.3*age;
    let ring = (1.0 - smoothstep(0.03, 0.11, abs(rr - ringR)))*smoothstep(-0.5, 0.4, sin(ang*7.0 + i.a*9000.0) + 0.5 - age);
    let dp = vec2f(fract(ang*1.2732 + i.a*3000.0) - 0.5, (rr - 0.55 - 0.4*age)*7.0);
    let drop = 1.0 - smoothstep(0.12, 0.3, length(dp));
    let al = clamp(ring*0.75 + drop*0.9, 0.0, 1.0)*(1.0 - age*age);
    var o:FO; o.c = vec4f((vec3f(0.55) + mix(U.foam.rgb, vec3f(1.0), 0.6)*0.45)*al, al); o.d = vec4f(-i.vp.z,0,0,0); return o;
  }
  let n = vec3f(i.uv, sqrt(1.0-r2));
  let nw = normalize(U.cx.xyz*n.x + U.cy.xyz*n.y + U.cz.xyz*n.z);
  let wp = U.eye.xyz + U.cx.xyz*i.vp.x + U.cy.xyz*i.vp.y + U.cz.xyz*i.vp.z;
  let rd = normalize(wp - U.eye.xyz);
  let cs = clamp(-dot(nw,rd), 0.0, 1.0);
  // soap-film shading: clear centre, reflective rim, sharp glints
  let F = 0.02 + 0.98*pow(1.0-cs, 3.0);
  let refl = env(reflect(rd,nw), 0.02);
  let L = U.light.xyz;
  let glint = pow(max(dot(reflect(rd,nw),L),0.0), 120.0)*2.5 + pow(max(dot(n, normalize(vec3f(0.45,-0.55,0.7))),0.0), 60.0)*0.35;
  let film = mix(U.foam.rgb, vec3f(1.0), 0.6);
  var rgb = refl*F*0.9 + film*(0.03 + 0.28*r2*r2*r2) + U.sun.rgb*glint;
  var al = 0.04 + 0.5*F + 0.18*r2*r2*r2;
  if (i.b == 2.0) { rgb = refl*F + U.albedo.rgb*0.12 + U.sun.rgb*glint; al = 0.12 + 0.55*F; }
  let aa = 1.0 - smoothstep(0.82, 1.0, r2);
  var o:FO; o.c = vec4f(rgb*aa, clamp(al,0.0,1.0)*aa); o.d = vec4f(-i.vp.z,0,0,0); return o;
}

// ---------- full screen ----------
@vertex fn vsFull(@builtin(vertex_index) vi:u32)->@builtin(position) vec4f {
  let p = array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
  return vec4f(p[vi],0,1);
}
@group(0) @binding(3) var depthT: texture_2d<f32>;
@group(0) @binding(4) var<uniform> dir: vec4f;

// narrow-range depth filter (separable)
@fragment fn fsSmooth(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let p = vec2i(pos.xy);
  let z = textureLoad(depthT,p,0).r;
  if (z > 50.0) { return vec4f(z); }
  let dx = U.grid.w;
  let px = clamp(dx*1.5*0.5*U.res.y/(U.res.z*z), 1.0, 24.0);
  let step = max(1.0, px/10.0);
  let n = i32(ceil(px/step));
  let d = dx*2.2;
  var sum = z; var ws = 1.0;
  let lim = vec2i(textureDimensions(depthT))-1;
  for (var i=1;i<=n;i++) {
    let o = vec2i(round(dir.xy*f32(i)*step));
    let w = exp(-2.0*f32(i*i)/f32(n*n));
    var a = textureLoad(depthT, clamp(p+o, vec2i(0), lim), 0).r;
    var b = textureLoad(depthT, clamp(p-o, vec2i(0), lim), 0).r;
    // symmetric pairs keep tilted surfaces unbiased
    if (a < z-d || b < z-d) { continue; }
    a = select(a, z + dx*0.5, a > z+d);
    b = select(b, z + dx*0.5, b > z+d);
    sum += w*(a+b); ws += 2.0*w;
  }
  return vec4f(sum/ws);
}

@group(0) @binding(5) var thickT: texture_2d<f32>;
@group(0) @binding(6) var foamT: texture_2d<f32>;
@group(0) @binding(7) var foamD: texture_2d<f32>;
@group(0) @binding(13) var creamT: texture_2d<f32>;
@group(0) @binding(9) var samp: sampler;
@group(0) @binding(10) var<uniform> G: Shape;

fn soft(x:f32, w:f32)->f32 { return smoothstep(-w,w,x); }
fn rect(p:vec2f, h:vec2f, w:f32)->f32 { return soft(h.x-abs(p.x),w)*soft(h.y-abs(p.y),w); }
// procedural room, coloured by the chosen preset
fn env(d:vec3f, blur:f32)->vec3f {
  var c = mix(U.sky0.rgb, U.sky1.rgb, smoothstep(-0.35,0.7,d.y));
  let wd = normalize(vec3f(-0.55,0.36,-0.75)); let wr = normalize(cross(wd,vec3f(0,1,0))); let wu = cross(wr,wd);
  if (dot(d,wd) > 0.2) {
    let q = vec2f(dot(d,wr), dot(d,wu))/dot(d,wd);
    let w = 0.015+blur;
    var m = rect(q, vec2f(0.42,0.34), w);
    m *= 1.0 - 0.85*(1.0-soft(abs(q.x)-0.012, w));
    m *= 1.0 - 0.85*(1.0-soft(abs(q.y)-0.010, w));
    c = mix(c, U.win.rgb*(0.8+0.5*q.y), m);
  }
  let s1 = normalize(vec3f(0.9,0.35,0.25)); let r1 = normalize(cross(s1,vec3f(0,1,0))); let u1 = cross(r1,s1);
  if (dot(d,s1) > 0.2) { let q = vec2f(dot(d,r1),dot(d,u1))/dot(d,s1); c += U.box.rgb*rect(q, vec2f(0.09,0.5), 0.02+blur); }
  if (d.y > 0.2) { let q = d.xz/d.y; c += U.ceil.rgb*smoothstep(0.3,0.55,d.y)*rect(q-vec2f(0.1,0.35), vec2f(0.7,0.14), 0.12+blur); }
  let az = atan2(d.x,-d.z);
  // furniture silhouettes and shelf lines give the glass something to bend
  c *= 1.0 - 0.45*rect(vec2f(az-0.55, d.y+0.02), vec2f(0.28,0.16), 0.02+blur);
  c *= 1.0 - 0.3*rect(vec2f(az+1.6, d.y-0.05), vec2f(0.2,0.3), 0.02+blur);
  if (U.sky0.w > 0.0) {   // lamp bokeh
    let g = vec2f(az*7.0, d.y*16.0); let cell = floor(g); let f = fract(g)-0.5;
    let k = h21(cell);
    if (k > 0.82 && d.y > -0.05 && d.y < 0.45) {
      let col = mix(vec3f(1.0,0.45,0.12), vec3f(1.0,0.75,0.4), h21(cell+7.0));
      c += col*U.sky0.w*(1.0 - smoothstep(0.16,0.3+blur*3.0,length(f*vec2f(1.0,0.44))));
    }
  }
  return c;
}
fn h21(p:vec2f)->f32 { var q = fract(vec3f(p.xyx)*0.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
fn noise(p:vec2f)->f32 { let i=floor(p); let f=fract(p); let u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2f(1,0)),u.x), mix(h21(i+vec2f(0,1)),h21(i+vec2f(1,1)),u.x), u.y); }
fn wood(p:vec2f, fw:f32)->vec3f {
  let plank = floor(p.y/0.095);
  let q = vec2f(p.x + h21(vec2f(plank,3.0))*2.0, p.y);
  let warp = noise(q*vec2f(9.0,30.0))*2.2 + noise(q*vec2f(3.0,9.0))*5.0;
  let g = 0.5+0.5*sin(q.y*620.0 + warp*4.0);
  let fine = noise(q*vec2f(90.0,900.0));
  let fade = clamp(1.0 - fw*250.0, 0.0, 1.0);
  var c = mix(vec3f(0.23,0.118,0.052), vec3f(0.36,0.205,0.096), mix(0.5, g*0.65+fine*0.35, fade));
  c *= 0.82 + 0.36*h21(vec2f(plank,9.0));
  c *= 1.0 - 0.45*(1.0-smoothstep(0.0, 0.0012+fw, abs(fract(p.y/0.095+0.5)-0.5)*0.095));
  return c;
}
@group(0) @binding(8) var causT: texture_2d<f32>;
struct Mat { alb:vec3f, f0:f32, blur:f32 };
fn fbm(p:vec2f)->f32 { return noise(p)*0.55 + noise(p*2.13)*0.3 + noise(p*4.37)*0.15; }
fn material(p:vec2f, fw:f32)->Mat {
  let m = i32(U.style.x);
  let fade = clamp(1.0 - fw*250.0, 0.0, 1.0);
  if (m == 1) { let w = wood(p, fw); return Mat(w*w*vec3f(1.1,0.95,0.9)*1.3 + 0.008, 0.05, 0.06); }
  if (m == 2) {
    let q = p*7.0 + vec2f(fbm(p*9.0), fbm(p*9.0+5.0))*2.2;
    let v1 = pow(1.0 - abs(fbm(q)*2.0-1.0), 9.0); let v2 = pow(1.0 - abs(fbm(q*2.7+3.0)*2.0-1.0), 14.0);
    return Mat(vec3f(0.60,0.59,0.57) - v1*0.3 - v2*0.14*fade + (fbm(p*60.0)-0.5)*0.05, 0.05, 0.015);
  }
  if (m == 3) {
    let sp = smoothstep(0.86,0.97,noise(p*1100.0))*fade*0.6 + 0.05*(1.0-fade);
    return Mat(vec3f(0.012,0.013,0.015) + sp*0.09 + fbm(p*25.0)*0.008, 0.06, 0.004);
  }
  if (m == 4) {
    let tw = 0.5+0.5*sin(p.x*3900.0)*sin(p.y*3900.0);
    let slub = noise(p*vec2f(40.0,900.0))*noise(p*vec2f(900.0,40.0));
    return Mat(vec3f(0.55,0.49,0.38)*(0.82 + 0.3*mix(0.5,tw,fade) + 0.2*slub*fade), 0.01, 0.6);
  }
  if (m == 5) {
    let br = noise(p*vec2f(6.0,1400.0));
    return Mat(vec3f(0.20,0.21,0.22)*(0.85+0.3*mix(0.5,br,fade)), 0.5, 0.12);
  }
  return Mat(wood(p, fw), 0.04, 0.12);
}
// how much sunlight survives the glass walls between a table point and the sun
fn wallTrans(ro:vec3f, rd:vec3f, obj:u32)->vec3f {
  var tr = vec3f(1.0);
  let R = select(G.ext.x, G.ext.z, obj==1u) + 0.002;
  let a = dot(rd.xz,rd.xz); let b = dot(ro.xz,rd.xz);
  if (b*b - a*(dot(ro.xz,ro.xz) - R*R) <= 0.0 && a > 1e-9) { return tr; }
  let n = u32(select(G.ext.y, G.info.y, obj==1u));
  for (var i=0u;i<n;i++) {
    var s:vec4f; if (obj==1u) { s = G.bottle[i]; } else { s = G.shadow[i]; }
    let r0=s.x; let y0=s.y; let r1=s.z; let y1=s.w;
    if (abs(y1-y0) < 1e-6) { continue; }
    let k = (r1-r0)/(y1-y0); let c = r0 + k*(ro.y-y0);
    let A = a - k*k*rd.y*rd.y; let B = b - c*k*rd.y; let C = dot(ro.xz,ro.xz) - c*c;
    let disc = B*B - A*C; if (disc <= 0.0 || abs(A) < 1e-9) { continue; }
    for (var j=0;j<2;j++) {
      let t = (-B + select(-1.0,1.0,j==1)*sqrt(disc))/A; if (t<=0.0) { continue; }
      let p = ro+rd*t; if (p.y < min(y0,y1) || p.y >= max(y0,y1)) { continue; }
      let r = max(length(p.xz),1e-6);
      let cs = abs(dot(normalize(vec3f(p.x/r, -k, p.z/r)), rd));
      var one = vec3f(1.0 - 0.06 - 0.75*pow(1.0-cs, 3.0));
      if (obj == 1u) { one *= exp(-U.tint.rgb/max(cs,0.3)); }
      tr *= one;
    }
  }
  return tr;
}
fn sunAt(p:vec3f)->vec3f {
  let L = U.light.xyz;
  // liquid footprint along the light direction
  let l = toLight(p);
  let q = vec2f((l.x+1.0)*0.5*LRES, (1.0-l.y)*0.5*LRES);
  var cover = 0.0;
  for (var k=0;k<4;k++) {
    let o = q + vec2f(f32(k&1), f32(k>>1))*1.5 - 0.75;
    let z = textureLoad(frontT, vec2i(o), 0).r;
    if (z > 0.001 && z < 50.0) { cover += 0.25; }
  }
  // light that found its way through the liquid
  var ca = vec3f(0.0);
  let uv = (p.xz - TMIN)/TSIZE;
  if (all(uv > vec2f(0.0)) && all(uv < vec2f(1.0))) { ca = textureSampleLevel(causT, samp, uv, 0.0).rgb; }
  ca = min(ca*U.sun.w, vec3f(5.0));
  var v = vec3f(1.0-cover) + ca;
  if (U.head.y > 0.003) {
    let hp = p + L*((U.head.x + U.head.y*0.5 - p.y)/L.y);
    v *= 1.0 - 0.5*(1.0 - smoothstep(headRad(hp.y)-0.006, headRad(hp.y)+0.002, length(hp.xz)));
  }
  v *= wallTrans(p, L, 0u);
  let d = p - U.bpos.xyz;
  let lo = vec3f(dot(d,U.bx.xyz), dot(d,U.by.xyz)+G.info.w, dot(d,U.bz.xyz));
  v *= wallTrans(lo, vec3f(dot(L,U.bx.xyz), dot(L,U.by.xyz), dot(L,U.bz.xyz)), 1u);
  return v;
}
fn table(ro:vec3f, rd:vec3f, t:f32)->vec3f {
  let p = ro + rd*t;
  let fw = t*U.res.z*2.0/U.res.y/max(-rd.y,0.08);
  let m = material(p.xz, fw);
  let L = U.light.xyz;
  var sun = sunAt(vec3f(p.x, 0.0003, p.z));
  var ao = 1.0 - 0.3*(1.0-smoothstep(0.0, G.ext.x*1.4, length(p.xz)));
  if (G.masu.y > 0.0) {
    if (masuRay(vec3f(p.x, 0.0003, p.z), L).t < 1e8) { sun *= 0.0; }
    let q = max(abs(p.xz) - vec2f(G.masu.y), vec2f(0.0));
    ao = 1.0 - 0.45*(1.0-smoothstep(0.0, 0.022, length(q)));
  }
  let amb = (U.sky1.rgb*0.75 + U.win.rgb*0.06 + U.ceil.rgb*0.08)*ao;
  var c = m.alb*(amb + U.sun.rgb*U.light.w*max(L.y,0.0)*sun);
  let rf = reflect(rd, vec3f(0,1,0));
  let F = m.f0 + (1.0-m.f0)*pow(1.0-max(-rd.y,0.0),5.0)*(1.0-m.blur);
  var r = env(rf, m.blur);
  if (i32(U.style.x) == 5) { r *= vec3f(0.95,0.96,0.98); }
  c += r*F*select(0.5, 1.0, m.f0 > 0.2);
  // sun highlight
  c += U.sun.rgb*U.light.w*F*pow(max(dot(rf,L),0.0), mix(900.0, 8.0, sqrt(m.blur)))*select(2.0,0.25,m.blur>0.05)*sun;
  return mix(c, env(normalize(vec3f(rd.x, 0.0, rd.z)),0.1), smoothstep(0.55, 1.1, length(p.xz)));
}
// ---------- the masu: lacquered box, black outside, vermilion inside ----------
struct MH { t:f32, n:vec3f, inner:f32 };
fn boxSpan(ro:vec3f, rd:vec3f, lo:vec3f, hi:vec3f)->vec2f {
  let inv = 1.0/select(rd, vec3f(1e-6), abs(rd) < vec3f(1e-6));
  let a = (lo - ro)*inv; let b = (hi - ro)*inv;
  let mn = min(a,b); let mx = max(a,b);
  return vec2f(max(mn.x, max(mn.y, mn.z)), min(mx.x, min(mx.y, mx.z)));
}
fn boxNormal(p:vec3f, lo:vec3f, hi:vec3f)->vec3f {
  let c = (p - (lo+hi)*0.5)/((hi-lo)*0.5); let a = abs(c);
  if (a.x > a.y && a.x > a.z) { return vec3f(sign(c.x),0.0,0.0); }
  if (a.y > a.z) { return vec3f(0.0,sign(c.y),0.0); }
  return vec3f(0.0,0.0,sign(c.z));
}
// first point of the ray that is in the outer box and not in the hollow
fn masuRay(ro:vec3f, rd:vec3f)->MH {
  var h = MH(1e9, vec3f(0,1,0), 0.0);
  let m = G.masu; if (m.y <= 0.0) { return h; }
  let olo = vec3f(-m.y, 0.0, -m.y); let ohi = vec3f(m.y, m.z, m.y);
  let o = boxSpan(ro, rd, olo, ohi);
  if (o.y <= max(o.x, 0.0)) { return h; }
  let ilo = vec3f(-m.x, m.w, -m.x); let ihi = vec3f(m.x, 1.0, m.x);
  let c = boxSpan(ro, rd, ilo, ihi);
  let t0 = max(o.x, 0.0);
  if (c.y <= c.x || t0 < c.x - 1e-6 || t0 > c.y) {
    if (o.x > 0.0) { h.t = o.x; h.n = boxNormal(ro + rd*o.x, olo, ohi); }
  } else if (c.y < o.y - 1e-6) {
    h.t = c.y; h.n = -boxNormal(ro + rd*c.y, ilo, ihi); h.inner = 1.0;
  }
  return h;
}
fn masuColor(ro:vec3f, rd:vec3f, h:MH)->vec3f {
  let p = ro + rd*h.t; let n = h.n; let m = G.masu; let L = U.light.xyz;
  let top = n.y > 0.5 && p.y > m.z - 0.0006;
  var alb = vec3f(0.0045, 0.0030, 0.0030);
  if (h.inner > 0.5) { alb = vec3f(0.25, 0.012, 0.006); }
  // the faint grain of the wood under the lacquer, and the joints at the corners
  let g = noise(vec2f((p.x+p.z)*90.0, p.y*900.0));
  alb *= 0.93 + 0.14*g;
  let ndl = max(dot(n,L), 0.0);
  var sh = 0.0;
  if (ndl > 0.0) { if (masuRay(p + n*0.0002, L).t > 1e8) { sh = 1.0; } }
  let sun = U.sun.rgb*U.light.w*sh;
  let amb = U.sky1.rgb*0.75 + U.win.rgb*0.06 + U.ceil.rgb*0.08;
  var ao = 1.0;
  if (h.inner > 0.5) { ao = 0.55 + 0.45*smoothstep(m.w, m.z, p.y); }
  var col = alb*(amb*ao*(0.75 + 0.25*n.y) + sun*ndl);
  if (h.inner > 0.5 && U.lens.w > 0.0) {
    if (p.y < U.lens.w) { col *= vec3f(0.80, 0.74, 0.72); }
    if (abs(n.y) < 0.5) { col += (amb*0.10 + U.sun.rgb*0.05)*(1.0 - smoothstep(0.0002, 0.0009, abs(p.y - U.lens.w))); }
  }
  let rf = reflect(rd, n);
  let cs = clamp(-dot(n,rd), 0.0, 1.0);
  let F = 0.045 + 0.955*pow(1.0-cs, 5.0);
  col += env(rf, 0.05)*F*0.9*ao + sun*F*pow(max(dot(rf,L),0.0), 350.0)*3.0;
  // a fine gold line on the rim
  if (top) {
    let e = max(abs(p.x), abs(p.z)); let mid = (m.x + m.y)*0.5;
    let line = 1.0 - smoothstep(0.00025, 0.0006, abs(e - mid));
    col = mix(col, vec3f(0.55, 0.36, 0.09)*(amb + sun*ndl) + env(rf, 0.15)*vec3f(0.5,0.35,0.1), line*0.85);
  } else {
    // light catches the rounded edges
    let lim = select(m.y, m.x, h.inner > 0.5);
    let u = select(abs(p.x), abs(p.z), abs(n.x) > 0.5);
    let edge = max(smoothstep(lim - 0.0009, lim, u)*(1.0 - abs(n.y)), smoothstep(m.z - 0.0009, m.z, p.y)*(1.0 - abs(n.y)));
    col += env(vec3f(0.0,1.0,0.0), 0.3)*edge*0.06;
  }
  return col;
}
fn background(ro:vec3f, rd:vec3f)->vec3f {
  if (G.masu.y > 0.0) {
    let h = masuRay(ro, rd);
    if (h.t < 1e8 && (rd.y >= -1e-4 || h.t < -ro.y/rd.y + 1e-4)) { return masuColor(ro, rd, h); }
  }
  if (rd.y < -1e-4) { let t = -ro.y/rd.y; if (t > 0.0) { return table(ro,rd,t); } }
  return env(rd, 0.03);
}

// ---------- the head of foam: one solid body sitting in the glass ----------
fn headRad(y:f32)->f32 {
  var r = G.glass[1].x;
  for (var i=1u;i<u32(G.info.x);i++) { let g = G.glass[i]; if (y >= g.y) { r = mix(g.x, g.z, clamp((y-g.y)/max(g.w-g.y, 1e-5), 0.0, 1.0)); } }
  return r - 0.0011 + select(0.0, 0.0016, y > G.glass[u32(G.info.x)-1u].w);
}
fn h33(p:vec3f)->vec3f {
  var q = fract(p*vec3f(0.1031,0.1030,0.0973)); q += dot(q, q.yxz+33.33);
  return fract((q.xxy+q.yxx)*q.zyx);
}
// packed micro-bubbles: distance to nearest and second-nearest cell centre
fn cells(p:vec3f)->vec2f {
  let i = floor(p - 0.5); var d = vec2f(8.0);
  for (var k=0;k<8;k++) {
    let c = i + vec3f(f32(k&1), f32((k>>1)&1), f32((k>>2)&1));
    let v = c + 0.15 + 0.7*h33(c) - p; let l = dot(v,v);
    if (l < d.x) { d = vec2f(l, d.x); } else if (l < d.y) { d.y = l; }
  }
  return sqrt(d);
}
@group(0) @binding(17) var fdepthT: texture_2d<f32>;
@group(0) @binding(18) var fthickT: texture_2d<f32>;
// cream: a soft, opaque body made of bubbles too small to tell apart
fn creamColor(p:vec3f, n:vec3f, rd:vec3f, t:f32)->vec3f {
  let L = U.light.xyz;
  let up = clamp((p.y - U.head.x)/max(U.head.y, 0.004), 0.0, 1.0);
  let side = 1.0 - clamp(n.y, 0.0, 1.0);
  let px = t*U.res.z*2.0/U.res.y;
  let size = mix(0.00105, 0.0006, up)*U.style.z;
  let fade = clamp(1.6 - px/size*1.4, 0.0, 1.0);
  let q = p/size;
  var tex = 1.0;
  if (fade > 0.01) {
    let c = cells(q);
    let wall = 1.0 - smoothstep(0.0, 0.22, c.y - c.x);
    let amp = fade*mix(0.04, 0.12, side);
    tex = 1.0 + amp*(wall*0.8 - 0.35) - amp*0.5*(1.0-smoothstep(0.0,0.3,c.x));
    let b = cells(q*0.36 + 11.0);
    let big = (1.0 - smoothstep(0.24, 0.34, b.x))*step(0.55, h33(floor(q*0.36)).x)*fade;
    tex += big*(smoothstep(0.12,0.3,b.x)*0.13 - 0.07)*mix(0.5,1.0,side);
  }
  let wrap = clamp(dot(n,L)*0.4 + 0.6, 0.0, 1.0);
  let amb = U.sky1.rgb*0.9 + U.win.rgb*0.08 + U.ceil.rgb*0.12;
  var col = U.foam.rgb*(amb*(0.66 + 0.28*n.y) + U.sun.rgb*U.light.w*wrap*wrap*0.34);
  if (length(p.xz) < headRad(p.y) + 0.0015) { col *= mix(sqrt(U.albedo.rgb), vec3f(1.0), 0.68 + 0.32*smoothstep(0.0, 0.4, up)); }
  col *= tex*(0.975 + 0.05*noise(p.xz*260.0 + p.y*190.0));
  return col + env(reflect(rd,n), 0.4)*0.025;
}

// ---------- glass & bottle (ray / revolved profile) ----------
struct H { t:f32, n:vec3f, obj:u32, inner:u32 };
var<private> hits: array<H,16>;
override DEW: bool = false;   // a second build of the main pass carries the condensation
var<private> nh: u32;
@group(0) @binding(21) var<uniform> M:Mesh;
fn push(h:H) { if (nh < 16u) { hits[nh] = h; nh++; } }
fn profile(ro:vec3f, rd:vec3f, obj:u32) {
  // only the stretch of the ray inside the bounding cylinder, and only the segments at those heights
  let R = select(M.box.x, M.box.z, obj==1u) + 0.0002; let Y = select(M.box.y, M.box.w, obj==1u) + 0.0002;
  let a = dot(rd.xz,rd.xz); let b = dot(ro.xz,rd.xz); let c0 = dot(ro.xz,ro.xz) - R*R;
  var t0 = 0.0; var t1 = 1e9;
  if (a > 1e-9) { let d = b*b - a*c0; if (d <= 0.0) { return; } let q = sqrt(d); t0 = max(t0, (-b-q)/a); t1 = (-b+q)/a; }
  else if (c0 > 0.0) { return; }
  if (abs(rd.y) > 1e-7) { let u = -ro.y/rd.y; let v = (Y - ro.y)/rd.y; t0 = max(t0, min(u,v)); t1 = min(t1, max(u,v)); }
  else if (ro.y < 0.0 || ro.y > Y) { return; }
  if (t1 <= t0) { return; }
  let ya = ro.y + rd.y*t0; let yb = ro.y + rd.y*t1; let lo = min(ya,yb) - 0.0001; let hi = max(ya,yb) + 0.0001;
  let n = u32(select(M.info.x, M.info.z, obj==1u)); let nOut = u32(select(M.info.y, M.info.w, obj==1u));
  let near2 = select(c0 + R*R - b*b/a, c0 + R*R, a <= 1e-9) - 2e-7;
  for (var c=0u;c*8u<n;c++) {
  var run:vec4f; if (obj==1u) { run = M.bRun[c]; } else { run = M.gRun[c]; }
  if (run.x > hi || run.y < lo || run.z*run.z < near2) { continue; }   // wrong height, or the ray passes outside it
  for (var i=c*8u;i<min(n,c*8u+8u);i++) {
    var s:vec4f; if (obj==1u) { s = M.b[i].p; } else { s = M.g[i].p; }
    let r0=s.x; let y0=s.y; let r1=s.z; let y1=s.w;
    if (min(y0,y1) > hi || max(y0,y1) < lo) { continue; }
    var tt = vec2f(-1.0); var k = 0.0;
    let flat = abs(y1-y0) < 2e-5;
    if (flat) {
      if (abs(rd.y) > 1e-7) { tt.x = (y0-ro.y)/rd.y; }
    } else {
      k = (r1-r0)/(y1-y0);
      let c = r0 + k*(ro.y-y0);
      let A = a - k*k*rd.y*rd.y; let B = b - c*k*rd.y; let C = dot(ro.xz,ro.xz) - c*c;
      let disc = B*B - A*C;
      if (disc <= 0.0 || abs(A) < 1e-12) { continue; }
      let q = sqrt(disc); tt = vec2f((-B-q)/A, (-B+q)/A);
    }
    for (var j=0;j<2;j++) {
      let t = tt[j]; if (t<=0.0) { continue; }
      let p = ro+rd*t; let r = max(length(p.xz),1e-6);
      var u:f32;
      if (flat) { if (r < min(r0,r1) || r >= max(r0,r1)) { continue; } u = (r-r0)/(r1-r0); }
      else { if (p.y < min(y0,y1) || p.y >= max(y0,y1)) { continue; } u = (p.y-y0)/(y1-y0); }
      var nn:vec4f; if (obj==1u) { nn = M.b[i].n; } else { nn = M.g[i].n; }
      let n2 = normalize(mix(nn.xy, nn.zw, clamp(u,0.0,1.0)));
      push(H(t, vec3f(p.x/r*n2.x, n2.y, p.z/r*n2.x), obj, select(0u, 1u, i >= nOut)));
    }
  }
  }
}
fn collect(ro:vec3f, rd:vec3f) {
  nh = 0u;
  profile(ro, rd, 0u);
  let d = ro - U.bpos.xyz;
  let lo = vec3f(dot(d,U.bx.xyz), dot(d,U.by.xyz)+G.info.w, dot(d,U.bz.xyz));
  let ld = vec3f(dot(rd,U.bx.xyz), dot(rd,U.by.xyz), dot(rd,U.bz.xyz));
  let first = nh;
  profile(lo, ld, 1u);
  for (var i=first;i<nh;i++) { let n = hits[i].n; hits[i].n = U.bx.xyz*n.x + U.by.xyz*n.y + U.bz.xyz*n.z; }
  // sort far -> near
  for (var i=1u;i<nh;i++) {
    let h = hits[i]; var j = i;
    loop { if (j==0u || hits[j-1u].t >= h.t) { break; } hits[j] = hits[j-1u]; j--; }
    hits[j] = h;
  }
}
@group(0) @binding(20) var labelT: texture_2d<f32>;
// paper labels on the beer bottle: xyz colour (premultiplied), w coverage
fn label(h:H, rd:vec3f, n:vec3f)->vec4f {
  let d = U.eye.xyz + rd*h.t - U.bpos.xyz;
  let y = dot(d,U.by.xyz) + G.info.w; let a = atan2(dot(d,U.bx.xyz), dot(d,U.bz.xyz));
  var uv = vec2f(-1.0);
  let print = U.style.w > 3.5;
  if (print) { if (y > 0.042 && y < 0.104 && abs(a) < 1.35) { uv = vec2f(a/2.7 + 0.5, (0.104 - y)/0.062*740.0/1024.0); } }
  else {
  if (y > 0.028 && y < 0.113 && abs(a) < 1.7) { uv = vec2f(a/3.4 + 0.5, (0.113 - y)/0.085*740.0/1024.0); }
  if (y > 0.192 && y < 0.214 && abs(a) < 2.6) { uv = vec2f((a/5.2 + 0.5)*696.0/1024.0, (764.0 + (0.214 - y)/0.022*232.0)/1024.0); }
  }
  if (uv.x < 0.0) { return vec4f(0.0); }
  let lod = clamp(log2(h.t*2.0*U.res.z/U.res.y/0.000105), 0.0, 4.0);
  let t = textureSampleLevel(labelT, samp, uv, lod);
  if (t.a < 0.01) { return vec4f(0.0); }
  var c = pow(t.rgb/t.a, vec3f(2.2));
  if (dot(h.n, rd) > 0.0 && !print) { c = vec3f(0.16,0.14,0.11); }   // the back of the paper, seen through the bottle
  else {
    let lit = U.sky1.rgb*0.55 + U.win.rgb*0.05 + U.sun.rgb*U.light.w*max(dot(n,U.light.xyz),0.0)*0.3 + 0.12;
    c = c*lit + env(reflect(rd,n), 0.3)*0.025;
  }
  return vec4f(c*t.a, t.a);
}
// raised glass: rings on the soda bottle, flutes and rings on the juice bottle. xyz normal, w how raised
fn emboss(h:H, rd:vec3f)->vec4f {
  let d = U.eye.xyz + rd*h.t - U.bpos.xyz;
  let y = dot(d,U.by.xyz) + G.info.w; let a = atan2(dot(d,U.bx.xyz), dot(d,U.bz.xyz));
  var ys = vec4f(0.026, 0.033, 0.094, 0.101);
  if (U.style.w > 2.5) { ys = vec4f(0.040, 0.046, 0.092, 0.098); }
  var slope = 0.0; var raised = 0.0;
  for (var i=0;i<4;i++) { let q = (y - ys[i])/0.0017; let b = exp(-q*q); slope -= 1.4*q*b; raised += b; }
  var n = h.n + U.by.xyz*slope;
  if (U.style.w > 2.5 && ((y > 0.106 && y < 0.146) || (y > 0.014 && y < 0.034))) {
    let flute = sin(a*22.0);
    n += (U.bx.xyz*cos(a) - U.bz.xyz*sin(a))*flute*0.7;
    raised += 0.6*flute*flute;
  }
  return vec4f(normalize(n), raised);
}
// ---------- condensation: a mist of tiny droplets, larger beads, and a few runs ----------
struct Drop { n:vec2f, m:f32, rim:f32 };
// at most one bead in each cell of a grid wrapped round the bottle
fn beads(a:f32, y:f32, r:f32, size:f32, chance:f32, seed:f32)->Drop {
  let N = max(8.0, floor(6.2832*r/size + 0.5));
  let q = vec2f((a/6.2832 + 0.5)*N, y/size);
  var c = floor(q); c.x = c.x - N*floor(c.x/N);
  let h = h33(vec3f(c, seed));
  if (h.z > chance) { return Drop(vec2f(0.0), 0.0, 0.0); }
  let rad = 0.16 + 0.30*h.z/chance;
  let ctr = 0.5 + (h.xy - 0.5)*(1.0 - 2.0*rad);
  let d = (fract(q) - ctr)/rad*vec2f(1.0, 0.88);
  let l = length(d);
  return Drop(d, 1.0 - smoothstep(0.86, 1.0, l), smoothstep(0.55, 0.98, l));
}
fn condense(col:vec3f, t:f32, n:vec3f, rd:vec3f, papered:f32)->vec3f {
  let d = U.eye.xyz + rd*t - U.bpos.xyz;
  let l = vec3f(dot(d,U.bx.xyz), dot(d,U.by.xyz) + G.info.w, dot(d,U.bz.xyz));
  let y = l.y; let a = atan2(l.x, l.z); let r = max(length(l.xz), 0.005);
  // none on the lip, thinner above the level the drink was filled to
  var wet = (0.45 + 0.55*(1.0 - smoothstep(U.by.w - 0.012, U.by.w + 0.012, y)))*(1.0 - smoothstep(G.info.w - 0.022, G.info.w - 0.008, y))*smoothstep(0.002, 0.008, y);
  wet *= U.bx.w;   // amount chosen on the slider
  if (wet <= 0.01) { return col; }
  let px = t*U.res.z*2.0/U.res.y;
  let L = U.light.xyz;
  var T = cross(U.by.xyz, n); T = T/max(length(T), 1e-4); let B = cross(n, T);
  // runs: clear tracks left by beads that have slid down
  let N = floor(6.2832*r/0.0065 + 0.5);
  let col_ = (a/6.2832 + 0.5)*N; var ci = floor(col_); ci = ci - N*floor(ci/N);
  let rh = h33(vec3f(ci, 3.0, 17.0));
  var run = 0.0; var head = vec2f(9.0);
  if (rh.x < 0.12) {
    let top = 0.05 + rh.y*(G.info.w - 0.09); let bot = top - 0.014 - rh.z*0.05;
    let x = (fract(col_) - 0.5)*(6.2832*r/N) - (noise(vec2f(y*260.0, ci*3.1)) - 0.5)*0.0016;
    if (y < top && y > bot) { run = 1.0 - smoothstep(0.0002, 0.0012, abs(x)); }
    head = vec2f(x, y - bot)/0.0015;
  }
  var wet_edge = 0.0;
  // every few seconds a drop gathers and slides down, leaving a clear track that mists over again
  // drops follow gravity over the surface of the bottle, however it is held
  {
    let T0 = 7.0; let ev = floor(U.head.z/T0); let ph = U.head.z - ev*T0;
    let h = h33(vec3f(ev, 5.0, 41.0));
    let k = clamp(ph/2.6, 0.0, 1.0); let slip = k + sin(k*18.85)*0.04;      // it catches and slips
    let gone = 1.0 - smoothstep(4.5, 6.8, ph);
    // gravity in the bottle's frame: along its axis (gy) and across it (gp, pointing to angle ad)
    let g = -vec3f(U.bx.y, U.by.y, U.bz.y);
    let gp = length(g.xz); var ad = 0.0; if (gp > 1e-4) { ad = atan2(g.x, g.z); }
    var gy = g.y; if (abs(gy) < 0.03) { gy = select(0.03, -0.03, gy <= 0.0); }
    var b = a - ad; b = b - 6.2832*floor(b/6.2832 + 0.5);
    let K = gp/(gy*r);
    let du = vec2f(-gp*sin(b), gy); let sp = max(length(du), 1e-4); let u = du/sp;   // downhill (around, along)
    let V = gy*y + gp*r*cos(b);
    for (var side=0; side<3; side++) {                                        // one faces us whichever way we look
      var b0 = h.x*6.2832 + f32(side)*(2.0944 + 0.3*(h.y - 0.5)) - ad; b0 = b0 - 6.2832*floor(b0/6.2832 + 0.5);
      if (b*b0 < 0.0) { continue; }
      let y0 = G.info.w*(0.40 + 0.22*fract(h.z + f32(side)*0.37));
      let V0 = gy*y0 + gp*r*cos(b0);
      let len = min(y0 - 0.012, 0.035 + 0.04*h.y);
      let Vh = V0 + len*slip;
      if (V < V0 || V > Vh + 0.006) { continue; }
      let t0 = tan(clamp(b0*0.5, -1.55, 1.55));
      var x = 0.0;
      if (abs(u.y) >= abs(u.x)) {
        let be = 2.0*atan(t0*exp(clamp(-K*(y - y0), -20.0, 20.0)));
        x = (b - be)*r*(-u.y);
      } else {
        let ye = y0 - log(max(abs(tan(b*0.5)), 1e-4)/max(abs(t0), 1e-4))/K;
        x = (y - ye)*u.x;
      }
      x += (noise(vec2f(V*190.0, ev*1.7 + f32(side)*9.0)) - 0.5)*0.0026;
      if (abs(x) > 0.004) { continue; }
      if (V < Vh) { run = max(run, (1.0 - smoothstep(0.0004, 0.0016, abs(x)))*gone*1.6); wet_edge = max(wet_edge, (1.0 - smoothstep(0.0001, 0.0005, abs(abs(x) - 0.001)))*gone); }
      let o = vec2f(-u.y, u.x)*x + u*((V - Vh)/max(sp, 0.25))*0.72;
      let d = o/0.0027;
      if (length(d) < 1.0) { head = d*mix(1.0, 3.0, 1.0 - gone); }
    }
  }
  // the mist
  let grain = noise(vec2f(a*r, y)*2300.0)*0.6 + noise(vec2f(a*r, y)*900.0 + 7.0)*0.4;
  let fade = clamp(1.6 - px/0.00055, 0.0, 1.0);
  let haze = wet*max(0.0, 1.0 - run*0.45)*mix(0.072, 0.125*grain + 0.01, fade)*(1.0 - 0.45*papered);
  let lit = U.sky1.rgb*0.75 + U.win.rgb*0.09 + U.ceil.rgb*0.13 + U.sun.rgb*U.light.w*max(dot(n,L),0.0)*0.20;
  var c = mix(col, lit*vec3f(0.86,0.92,0.95), haze);
  c += U.sun.rgb*pow(max(dot(reflect(rd,n),L),0.0), 12.0)*smoothstep(0.62, 0.95, grain)*wet*fade*0.25;
  c += lit*wet_edge*0.16;   // the two rims of a fresh track catch the light
  // beads of two sizes, and the drop that leads each run
  var big = beads(a, y, r, 0.0047, 0.23*wet, 1.0);
  let ld = length(head);
  if (ld < 1.0) { big = Drop(head*vec2f(1.0, 0.8), 1.0 - smoothstep(0.86, 1.0, ld), smoothstep(0.55, 0.98, ld)); }
  var one = big;
  if (one.m <= 0.0 && px < 0.0012) { one = beads(a, y, r, 0.0019, 0.36*wet, 5.0); one.m *= clamp(2.2 - px/0.0006, 0.0, 1.0); }
  if (one.m > 0.001) {
    let dn = normalize(n*sqrt(max(0.05, 1.0 - 0.72*dot(one.n, one.n))) + (T*one.n.x + B*one.n.y)*0.85);
    let cs = clamp(-dot(dn, rd), 0.0, 1.0);
    // a bead is a little lens: what is behind it, a dark upper rim, light gathered low down, one sharp glint
    var w = col*(1.0 - 0.42*one.rim*smoothstep(-0.4, 0.5, one.n.y));
    w += lit*0.34*smoothstep(-0.05, -0.75, one.n.y)*(1.0 - smoothstep(0.75, 1.0, length(one.n)));
    w += env(reflect(rd,dn), 0.02)*(0.03 + 0.6*pow(1.0-cs, 3.0));
    w += U.sun.rgb*(pow(max(dot(reflect(rd,dn),L),0.0), 40.0)*0.9) + lit*pow(max(dot(dn, normalize(B*0.6 - T*0.4 - rd*0.7)),0.0), 120.0)*0.9;
    c = mix(c, w, one.m);
  }
  return c;
}
fn glassLayer(col:vec3f, h:H, rd:vec3f)->vec3f {
  var n = h.n; var raised = 0.0;
  let outer = h.inner == 0u;
  if (h.obj == 1u && outer && U.style.w > 1.5 && U.style.w < 3.5) { let e = emboss(h, rd); n = e.xyz; raised = e.w; }
  if (dot(n,rd) > 0.0) { n = -n; }
  let cs = clamp(-dot(n,rd), 0.0, 1.0);
  // one interface; the inner one touches liquid or faces the inside, and reflects less
  var F = 0.035 + 0.965*pow(1.0-cs, 5.0);
  F = min(F*select(0.55, 1.15, outer), 0.85);
  var trans = vec3f(0.990,0.996,0.994);
  if (h.obj == 1u) { trans *= exp(-U.tint.rgb*0.5/max(cs,0.25)); }
  // the path through the wall is longest at the edges: that is what shows how thick the glass is
  trans *= exp(-vec3f(0.34,0.13,0.20)*pow(1.0-cs, 3.0));
  let rf = reflect(rd,n);
  let refl = env(rf, 0.0);
  var out_ = col*trans*(1.0 - 0.10*pow(1.0-cs,3.0))*(1.0-F) + refl*F;
  out_ += env(rf, 0.05)*0.09*raised;
  if (outer) { out_ += U.sun.rgb*U.light.w*pow(max(dot(rf,U.light.xyz),0.0), 260.0)*0.9; }
  if (h.obj == 1u && outer) {
    var papered = 0.0;
    if (U.style.w > 0.5 && U.style.w < 1.5) { out_ += vec3f(0.022,0.008,0.001)*(0.5 + cs); }   // brown glass has a body of its own
    if ((U.style.w > 0.5 && U.style.w < 1.5) || U.style.w > 3.5) { let l = label(h, rd, n); out_ = out_*(1.0 - l.a) + l.rgb; papered = l.a; }
    if (DEW && dot(h.n,rd) < 0.0) { out_ = condense(out_, h.t, n, rd, papered); }
  }
  return out_;
}

@fragment fn fsMain(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let uv = pos.xy/U.res.xy;
  let ndc = vec2f(uv.x*2.0-1.0, 1.0-uv.y*2.0);
  let vdir = vec3f(ndc.x*U.res.z*U.res.w, ndc.y*U.res.z, -1.0);
  let rd = normalize(U.cx.xyz*vdir.x + U.cy.xyz*vdir.y + U.cz.xyz*vdir.z);
  let ro = U.eye.xyz;
  let cosv = 1.0/length(vdir);
  let p = vec2i(pos.xy);
  let z = textureLoad(depthT,p,0).r;
  var tf = 1e9; if (z < 50.0) { tf = z/cosv; }
  var tt = 1e9; if (rd.y < -1e-4) { tt = -ro.y/rd.y; }
  if (tf > tt + 0.003) { tf = 1e9; }
  // the masu is opaque: everything behind it is hidden
  let mt = masuRay(ro, rd).t;
  if (mt < 1e8) { if (tf > mt + 0.0006) { tf = 1e9; } tt = min(tt, mt); }

  // bend background rays through thick glass walls (cheap refraction)
  collect(ro, rd);
  var bro = ro; var brd = rd;
  if (nh > 0u && hits[nh-1u].t < mt) {
    let h = hits[nh-1u];
    var n = h.n; if (dot(n,rd) > 0.0) { n = -n; }
    brd = normalize(rd + (refract(rd,n,0.93) - rd)*0.5);
    bro = ro + rd*h.t - brd*h.t;
  }
  var col = background(bro, brd);
  var headT = 1e9;
  var i = 0u;
  for (;i<nh;i++) { if (hits[i].t < tf) { break; } if (hits[i].t < tt) { col = glassLayer(col, hits[i], rd); } }

  if (tf < 1e8) {
    let tex = vec2f(textureDimensions(depthT));
    let lim = vec2i(tex)-1;
    // normal from smoothed depth
    let e = 2;
    var dzx = textureLoad(depthT, min(p+vec2i(e,0),lim),0).r - z;
    let dzx2 = z - textureLoad(depthT, max(p-vec2i(e,0),vec2i(0)),0).r;
    var dzy = textureLoad(depthT, min(p+vec2i(0,e),lim),0).r - z;
    let dzy2 = z - textureLoad(depthT, max(p-vec2i(0,e),vec2i(0)),0).r;
    if (abs(dzx2) < abs(dzx)) { dzx = dzx2; }
    if (abs(dzy2) < abs(dzy)) { dzy = dzy2; }
    let sx = 2.0*f32(e)/U.res.x*U.res.z*U.res.w; let sy = 2.0*f32(e)/U.res.y*U.res.z;
    let P0 = vec3f(vdir.x*z, vdir.y*z, -z);
    let ddx = vec3f(sx*z + vdir.x*dzx, vdir.y*dzx, -dzx);
    let ddy = vec3f(vdir.x*dzy, -sy*z + vdir.y*dzy, -dzy);
    var nv = normalize(cross(ddy,ddx));
    if (dot(nv,P0) > 0.0) { nv = -nv; }
    let n = normalize(U.cx.xyz*nv.x + U.cy.xyz*nv.y + U.cz.xyz*nv.z);
    let thick = max(textureSampleLevel(thickT, samp, uv, 0.0).r, 0.0004);
    let hp = ro + rd*tf;
    let cs = clamp(-dot(n,rd), 0.0, 1.0);
    let ior = U.foam.w;
    let f0 = pow((ior-1.0)/(ior+1.0), 2.0);
    let F = f0 + (1.0-f0)*pow(1.0-cs,4.0);
    var refl = env(reflect(rd,n), 0.0);
    let rr = reflect(rd,n);
    if (rr.y < 0.0 && hp.y > 0.002) { refl = background(hp, rr); }
    var lc:vec3f;
    let L = U.light.xyz;
    let hv = normalize(L - rd);
    let spec = pow(max(dot(n,hv),0.0), 220.0)*5.0;
    if (U.albedo.w > 0.5) {
      lc = refl*U.albedo.rgb*1.15 + spec*U.albedo.rgb;
    } else {
      var t2 = refract(rd, n, 1.0/ior);
      if (dot(t2,t2) < 0.1) { t2 = rd; }
      var exitP = hp + t2*min(thick,0.08);
      exitP.y = max(exitP.y, 0.0006);
      // what is seen through liquid standing in the masu is the masu, never the table beyond its walls
      if (G.masu.y > 0.0 && max(abs(hp.x), abs(hp.z)) < G.masu.x + 0.0005 && exitP.y < G.masu.z) {
        let lim = vec2f(G.masu.x - 0.0004);
        exitP = vec3f(clamp(exitP.x, -lim.x, lim.x), max(exitP.y, G.masu.w + 0.0004), clamp(exitP.z, -lim.y, lim.y));
      }
      let outd = normalize(mix(rd, t2, 0.65));
      let back = background(exitP, outd);
      let T = exp(-U.absorb.rgb*thick);
      let through = back*T;
      // single-scattering body colour for cloudy liquids
      let wrap = clamp(dot(n,L)*0.55+0.45, 0.0, 1.0);
      let body = U.albedo.rgb*(0.45 + 0.95*wrap)*mix(vec3f(1.0), exp(-U.absorb.rgb*0.012), 0.6);
      let op = 1.0 - exp(-U.absorb.w*thick);
      let rim = 1.0 - 0.3*pow(1.0-cs,2.0)*(1.0-op);
      lc = mix(through*rim, body, op)*(1.0-F) + refl*F + spec*step(0.0,dot(n,L))*0.8;
    }
    // a little more sheen on the pool in the masu, so that clear sake can be seen standing there
    if (G.masu.y > 0.0 && hp.y < G.masu.z + 0.002 && max(abs(hp.x), abs(hp.z)) < G.masu.x + 0.001 && length(hp.xz) > G.ext.x) {
      lc += env(reflect(rd,n), 0.03)*0.07*smoothstep(0.6, 0.95, n.y);
    }
    let edge = smoothstep(0.0, 0.0012, thick);
    col = mix(col, lc, edge);
  }
  let zc = textureLoad(fdepthT,p,0).r;
  if (zc < 50.0) {
    let tc = zc/cosv;
    if (tc < tt + 0.003 && tc < tf + 0.004) {
      let lim = vec2i(textureDimensions(fdepthT))-1;
      let e = 2;
      var ax = textureLoad(fdepthT, min(p+vec2i(e,0),lim),0).r - zc;
      let ax2 = zc - textureLoad(fdepthT, max(p-vec2i(e,0),vec2i(0)),0).r;
      var ay = textureLoad(fdepthT, min(p+vec2i(0,e),lim),0).r - zc;
      let ay2 = zc - textureLoad(fdepthT, max(p-vec2i(0,e),vec2i(0)),0).r;
      if (abs(ax2) < abs(ax)) { ax = ax2; }
      if (abs(ay2) < abs(ay)) { ay = ay2; }
      let sx = 2.0*f32(e)/U.res.x*U.res.z*U.res.w; let sy = 2.0*f32(e)/U.res.y*U.res.z;
      var nv = normalize(cross(vec3f(vdir.x*ay, -sy*zc + vdir.y*ay, -ay), vec3f(sx*zc + vdir.x*ax, vdir.y*ax, -ax)));
      if (dot(nv, vec3f(vdir.x, vdir.y, -1.0)) > 0.0) { nv = -nv; }
      let n = normalize(U.cx.xyz*nv.x + U.cy.xyz*nv.y + U.cz.xyz*nv.z);
      let th = textureSampleLevel(fthickT, samp, uv, 0.0).r;
      let al = smoothstep(0.0002, 0.003, th);
      if (al > 0.0) { col = mix(col, creamColor(ro + rd*tc, n, rd, tc), al); }   // never blend in what may be undefined
      if (al > 0.5) { headT = tc; }
    }
  }
  // foam / bubbles / spray
  let fc = textureLoad(foamT,p,0);
  if (fc.a > 0.0) {
    let fz = textureLoad(foamD,p,0).r;
    let ft = fz/cosv;
    if (ft < tt + 0.003 && ft < headT + 0.001) {
      var vis = 1.0; var tintc = vec3f(1.0);
      if (ft > tf + 0.002) {
        let depthIn = min(ft - tf, 0.06);
        tintc = exp(-U.absorb.rgb*depthIn*0.6);
        vis = exp(-U.absorb.w*depthIn) * select(1.0, 0.0, U.albedo.w > 0.5);
      }
      col = col*(1.0 - fc.a*vis) + fc.rgb*tintc*vis;
    }
  }
  for (;i<nh;i++) { if (hits[i].t < min(tt, headT + 0.001)) { col = glassLayer(col, hits[i], rd); } }
  var far_ = 4.0; if (tt < 1e8) { far_ = tt; }
  if (nh > 0u && hits[nh-1u].t < far_) { far_ = hits[nh-1u].t; }
  if (tf < 1e8) { far_ = min(far_, tf); }
  far_ = min(far_, headT);
  return vec4f(select(vec3f(0.0), col, (bitcast<vec3u>(col) & vec3u(0x7f800000u)) != vec3u(0x7f800000u)), far_);
}
@group(0) @binding(14) var hdrT: texture_2d<f32>;
@group(0) @binding(15) var bloomT: texture_2d<f32>;
@fragment fn fsBright(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let p = vec2i(pos.xy)*4; let lim = vec2i(textureDimensions(hdrT))-1;
  var c = vec3f(0.0);
  // every pixel of the 4x4 block counts, and one glint is capped: a momentary sparkle cannot flare up
  for (var k=0;k<16;k++) { c += clamp(textureLoad(hdrT, min(p + vec2i(k&3, k>>2), lim), 0).rgb - 1.3, vec3f(0.0), vec3f(1.2)); }
  return vec4f(finite3(c/16.0), 1.0);
}
fn blur(pos:vec2f, axis:vec2f)->vec4f {
  let size = vec2f(textureDimensions(bloomT));
  let step_ = axis*max(1.0, size.y/220.0)/size;
  var c = vec3f(0.0); var ws = 0.0;
  for (var i=-4;i<=4;i++) { let w = exp(-f32(i*i)/8.0); c += textureSampleLevel(bloomT, samp, pos/size + step_*f32(i), 0.0).rgb*w; ws += w; }
  return vec4f(c/ws, 1.0);
}
@fragment fn fsBlurX(@builtin(position) pos:vec4f)->@location(0) vec4f { return blur(pos.xy, vec2f(1.0,0.0)); }
@fragment fn fsBlurY(@builtin(position) pos:vec4f)->@location(0) vec4f { return blur(pos.xy, vec2f(0.0,1.0)); }
// bit test, which a compiler cannot optimise away
fn finite3(v:vec3f)->vec3f { return select(vec3f(0.0), v, (bitcast<vec3u>(v) & vec3u(0x7f800000u)) != vec3u(0x7f800000u)); }
fn dist1(d:f32)->f32 { return select(100.0, d, (bitcast<u32>(d) & 0x7f800000u) != 0x7f800000u); }
// edge smoothing for the lite mode (FXAA): blend along an edge, only where there is one
fn lum1(c:vec3f)->f32 { let l = dot(c, vec3f(0.3, 0.6, 0.1))*U.tint.w; return sqrt(l/(1.0 + l)); }
fn smoothEdge(p:vec2i, centre:vec3f, lim:vec2i)->vec3f {
  let nw = lum1(finite3(textureLoad(hdrT, clamp(p + vec2i(-1,-1), vec2i(0), lim), 0).rgb));
  let ne = lum1(finite3(textureLoad(hdrT, clamp(p + vec2i( 1,-1), vec2i(0), lim), 0).rgb));
  let sw = lum1(finite3(textureLoad(hdrT, clamp(p + vec2i(-1, 1), vec2i(0), lim), 0).rgb));
  let se = lum1(finite3(textureLoad(hdrT, clamp(p + vec2i( 1, 1), vec2i(0), lim), 0).rgb));
  let me = lum1(centre);
  let lo = min(me, min(min(nw, ne), min(sw, se))); let hi = max(me, max(max(nw, ne), max(sw, se)));
  if (hi - lo < max(0.04, hi*0.12)) { return centre; }
  var dir = vec2f((sw + se) - (nw + ne), (nw + sw) - (ne + se));
  dir = clamp(dir/(min(abs(dir.x), abs(dir.y)) + max((nw+ne+sw+se)*0.03, 0.008)), vec2f(-6.0), vec2f(6.0));
  let size = vec2f(textureDimensions(hdrT)); let uv = (vec2f(p) + 0.5)/size;
  let a = finite3(textureSampleLevel(hdrT, samp, uv - dir/(6.0*size), 0.0).rgb);
  let b = finite3(textureSampleLevel(hdrT, samp, uv + dir/(6.0*size), 0.0).rgb);
  let wa = 1.0/(1.0 + dot(a, vec3f(0.3,0.6,0.1))); let wb = 1.0/(1.0 + dot(b, vec3f(0.3,0.6,0.1)));
  return (a*wa + b*wb)/(wa + wb);
}
fn coc(d:f32)->f32 { return clamp(abs(1.0 - U.lens.x/d)*U.lens.y*U.res.y*0.014, 0.0, U.res.y*0.012); }
@fragment fn fsPost(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let p = vec2i(pos.xy); let lim = vec2i(textureDimensions(hdrT))-1;
  let c0 = textureLoad(hdrT,p,0);
  let r = coc(dist1(c0.a));
  var col = finite3(c0.rgb);
  if (U.style.y > 0.5) { col = smoothEdge(p, col, lim); } var ws = 1.0;
  var glow = vec3f(0.0);
  // depth of field. The pattern is fixed, and a tap cannot be far brighter than the pixel it blurs into:
  // otherwise a single glint is scattered around as a burst of white dots
  let lum = vec3f(0.3, 0.6, 0.1);
  let most = max(dot(c0.rgb, lum), 0.8)*1.25;
  if (r > 0.6) {
    let size = vec2f(textureDimensions(hdrT));
    for (var i=1;i<=24;i++) {
      let f = sqrt(f32(i)/24.0); let a = f32(i)*2.39996;
      let at = clamp(p + vec2i(round(vec2f(cos(a), sin(a))*f*r)), vec2i(0), lim);
      let s = finite3(textureSampleLevel(hdrT, samp, (vec2f(at) + 1.0)/size, 0.0).rgb);   // 2x2 average
      let w = select(0.15, 1.0, coc(textureLoad(hdrT,at,0).a) >= f*r*0.6);
      col += s*min(1.0, most/max(dot(s,lum), 1e-4))*w; ws += w;
    }
  }
  if (U.lens.z > 0.0) { glow = finite3(textureSampleLevel(bloomT, samp, pos.xy/U.res.xy, 0.0).rgb); }
  col = col/ws + glow*0.55*U.lens.z;
  let uv = pos.xy/U.res.xy;
  var c = col*U.tint.w;
  c = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);
  c *= 1.0 - 0.22*dot(uv-0.5,uv-0.5)*2.0;
  c = pow(clamp(c,vec3f(0.0),vec3f(1.0)), vec3f(1.0/2.2));
  c += (h21(pos.xy)-0.5)/255.0;
  return vec4f(c,1.0);
}
