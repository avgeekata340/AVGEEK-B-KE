// AVGEEK BİKE grafik motoru: saf WebGL2, dış kütüphane yok.
'use strict';
const PI = Math.PI, TAU = PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], dist: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
};
function rng(s) { s = s >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const M4 = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b, o = new Float32Array(16)) { for (let i = 0; i < 16; i += 4) { const x = b[i], y = b[i + 1], z = b[i + 2], w = b[i + 3]; o[i] = a[0] * x + a[4] * y + a[8] * z + a[12] * w; o[i + 1] = a[1] * x + a[5] * y + a[9] * z + a[13] * w; o[i + 2] = a[2] * x + a[6] * y + a[10] * z + a[14] * w; o[i + 3] = a[3] * x + a[7] * y + a[11] * z + a[15] * w; } return o; },
  persp(f, a, n, r) { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); },
  ortho(w, n, f) { return new Float32Array([1 / w, 0, 0, 0, 0, 1 / w, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  // eksenlerden matris
  axes: (x, y, z, o) => new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, o[0], o[1], o[2], 1]),
  look(e, t, up = [0, 1, 0]) { const z = V.norm(V.sub(e, t)); let x = V.cross(up, z); x = V.norm(V.len(x) < 1e-4 ? [1, 0, 0] : x); const y = V.cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]); },
  tr: (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]),
  rx: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); },
  ry: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); },
  rz: a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); },
  rot(k, a) { const [x, y, z] = V.norm(k), c = Math.cos(a), s = Math.sin(a), t = 1 - c; return new Float32Array([t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1]); },
  about: (p, R) => M4.mul(M4.mul(M4.tr(...p), R), M4.tr(-p[0], -p[1], -p[2])),
  rigidInv(m) { const o = new Float32Array(16); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 4 + j] = m[j * 4 + i]; for (let j = 0; j < 3; j++) o[12 + j] = -(m[j * 4] * m[12] + m[j * 4 + 1] * m[13] + m[j * 4 + 2] * m[14]); o[15] = 1; return o; },
  pt: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
  dir: (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]],
  inv(m) { const a = m, o = new Float64Array(16), b = []; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) b.push([a[i] * a[4 + j] - a[j] * a[4 + i], a[8 + i] * a[12 + j] - a[8 + j] * a[12 + i]]);
    const [b0, b1, b2, b3, b4, b5] = b.map(q => q[0]), [c0, c1, c2, c3, c4, c5] = b.map(q => q[1]), d = 1 / (b0 * c5 - b1 * c4 + b2 * c3 + b3 * c2 - b4 * c1 + b5 * c0);
    o[0] = a[5] * c5 - a[6] * c4 + a[7] * c3; o[1] = a[2] * c4 - a[1] * c5 - a[3] * c3; o[2] = a[13] * b5 - a[14] * b4 + a[15] * b3; o[3] = a[10] * b4 - a[9] * b5 - a[11] * b3; o[4] = a[6] * c2 - a[4] * c5 - a[7] * c1; o[5] = a[0] * c5 - a[2] * c2 + a[3] * c1; o[6] = a[14] * b2 - a[12] * b5 - a[15] * b1; o[7] = a[8] * b5 - a[10] * b2 + a[11] * b1;
    o[8] = a[4] * c4 - a[5] * c2 + a[7] * c0; o[9] = a[1] * c2 - a[0] * c4 - a[3] * c0; o[10] = a[12] * b4 - a[13] * b2 + a[15] * b0; o[11] = a[9] * b2 - a[8] * b4 - a[11] * b0; o[12] = a[5] * c1 - a[4] * c3 - a[6] * c0; o[13] = a[0] * c3 - a[1] * c1 + a[2] * c0; o[14] = a[13] * b1 - a[12] * b3 - a[14] * b0; o[15] = a[8] * b3 - a[9] * b1 + a[10] * b0; return Float32Array.from(o, x => x * d); },
};
const MAT = { MATTE: 0, PAINT: 1, CHROME: 2, METAL: 3, RUBBER: 4, CLOTH: 5, SKIN: 6, GLASS: 7, ASPHALT: 8, PAVE: 9, GRASS: 10, DIRT: 11, WOOD: 12, FACADE: 13, GLOW: 14, CARBON: 15, STONE: 16, LEAF: 17, WATER: 18, SHOP: 19, CHAIN: 20, STUDIO: 21, HAIR: 22, LINE: 23, NIGHTGLOW: 24, TERRAIN: 25, EYE: 26 };
const hex = c => typeof c === 'string' ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)] : c;

// Ağ oluşturucu: 32 baytlık köşe = konum, normal, renk+malzeme, uv, kemikler
class Mesh {
  constructor(cap = 1024) { this.cap = cap; this.alloc(new ArrayBuffer(cap * 32)); this.n = 0; this.ix = new Uint32Array(cap * 2); this.k = 0; this.c = [255, 255, 255]; this.m = 0; this.b0 = 0; this.b1 = 0; this.w = 0; this.T = null; this.lo = [1e9, 1e9, 1e9]; this.hi = [-1e9, -1e9, -1e9]; }
  alloc(b) { this.buf = b; this.f = new Float32Array(b); this.u = new Uint8Array(b); this.s = new Int8Array(b); }
  mat(m, c) { this.m = m; if (c) this.c = hex(c); return this; }
  bone(a, b = a, w = 0) { this.b0 = a; this.b1 = b; this.w = w; return this; }
  vert(p, n, u = 0, v = 0) {
    if (this.n >= this.cap) { this.cap *= 2; const b = new ArrayBuffer(this.cap * 32); new Uint8Array(b).set(this.u); this.alloc(b); }
    if (this.T) { p = M4.pt(this.T, p); n = V.norm(M4.dir(this.T, n)); }
    const i = this.n, f = i * 8, o = i * 32; for (let k = 0; k < 3; k++) { this.f[f + k] = p[k]; if (p[k] < this.lo[k]) this.lo[k] = p[k]; if (p[k] > this.hi[k]) this.hi[k] = p[k]; this.s[o + 12 + k] = clamp(Math.round(n[k] * 127), -127, 127); this.u[o + 16 + k] = this.c[k]; }
    this.u[o + 19] = this.m; this.f[f + 5] = u; this.f[f + 6] = v; this.u[o + 28] = this.b0; this.u[o + 29] = this.b1; this.u[o + 30] = this.w * 255; this.u[o + 31] = 255; return this.n++;
  }
  tri(a, b, c) { if (this.k + 3 > this.ix.length) { const q = new Uint32Array(this.ix.length * 2); q.set(this.ix); this.ix = q; } this.ix[this.k++] = a; this.ix[this.k++] = b; this.ix[this.k++] = c; }
  quad(a, b, c, d, uv, n) { n = n || V.norm(V.cross(V.sub(b, a), V.sub(d, a))); const u = uv || [[0, 0], [1, 0], [1, 1], [0, 1]], i = this.vert(a, n, ...u[0]); this.vert(b, n, ...u[1]); this.vert(c, n, ...u[2]); this.vert(d, n, ...u[3]); this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3); }
  // uzak görünüm için sadeleştirilmiş kopya
  lod(cell, cellAt) { const m = new Mesh(4096), id = new Map(), mp = new Uint32Array(this.n); for (let i = 0; i < this.n; i++) { const f = i * 8, o = i * 32, c = cellAt ? cellAt(this.f[f + 1]) : cell, k = Math.round(this.f[f] / c) + '_' + Math.round(this.f[f + 1] / c) + '_' + Math.round(this.f[f + 2] / c) + '_' + this.u[o + 19] + '_' + (this.u[o + 30] > 127 ? this.u[o + 29] : this.u[o + 28]) + '_' + (this.s[o + 14] > 0 ? 1 : 0); let v = id.get(k); if (v === undefined) { m.b0 = this.u[o + 28]; m.b1 = this.u[o + 29]; m.w = this.u[o + 30] / 255; m.c = [this.u[o + 16], this.u[o + 17], this.u[o + 18]]; m.m = this.u[o + 19]; v = m.vert([this.f[f], this.f[f + 1], this.f[f + 2]], [this.s[o + 12] / 127, this.s[o + 13] / 127, this.s[o + 14] / 127], this.f[f + 5], this.f[f + 6]); m.u[v * 32 + 31] = this.u[o + 31]; id.set(k, v); } mp[i] = v; } for (let i = 0; i < this.k; i += 3) { const a = mp[this.ix[i]], b = mp[this.ix[i + 1]], c = mp[this.ix[i + 2]]; if (a !== b && b !== c && a !== c) m.tri(a, b, c); } return m; }
  // ızgara yüzey; normal komşulardan hesaplanır
  grid(nu, nv, fn, wrap = false, flip = false) {
    const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(fn(i / nu, j / nv)); const at = (i, j) => P[clamp(j, 0, nv) * (nu + 1) + (wrap ? (i + nu) % nu : clamp(i, 0, nu))], s = this.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { let a = V.sub(at(i + 1, j), at(i - 1, j)), b = V.sub(at(i, j + 1), at(i, j - 1)); let n = V.cross(a, b); if (V.len(n) < 1e-12) { const jj = j ? j - 1 : 1; n = V.cross(V.sub(at(i + 1, jj), at(i - 1, jj)), b); if (V.len(n) < 1e-12) n = V.mul(b, j ? 1 : -1); } n = V.norm(n); if (flip) n = V.mul(n, -1); this.vert(P[j * (nu + 1) + i], n, i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = s + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) { this.tri(a, c, b); this.tri(b, c, d); } else { this.tri(a, b, c); this.tri(b, d, c); } }
  }
  // merkez, boyut, isteğe bağlı dönüş
  box(c, d, yaw = 0, faces = 63, uvm = 0) {
    const [x, y, z] = [d[0] / 2, d[1] / 2, d[2] / 2], C = Math.cos(yaw), S = Math.sin(yaw), p = (a, b, e) => [c[0] + a * x * C + e * z * S, c[1] + b * y, c[2] - a * x * S + e * z * C];
    const F = [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], d[2]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], d[2]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], 0], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], d[0]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], d[0]]];
    F.forEach((f, i) => { if (faces >> i & 1) { const w = f[4], h = d[1]; this.quad(p(...f[0]), p(...f[1]), p(...f[2]), p(...f[3]), w ? [[uvm, 0], [uvm + w, 0], [uvm + w, h], [uvm, h]] : null); } });
  }
  // noktalar boyunca boru; r sayı, dizi veya fonksiyon; ov = kesit oranı
  tube(pts, r, seg = 10, o = {}) {
    const N = pts.length, R = i => typeof r === 'function' ? r(i / (N - 1)) : Array.isArray(r) ? r[i] : r, fr = []; let up = o.up || [0, 0, 1];
    for (let i = 0; i < N; i++) { const t = V.norm(V.sub(pts[Math.min(i + 1, N - 1)], pts[Math.max(i - 1, 0)])); let x = V.cross(up, t); if (V.len(x) < .02) x = V.cross([1, .1, 0], t); x = V.norm(x); const y = V.cross(t, x); if (!o.up) up = y; fr.push([x, y, t]); }
    const ov = o.ov || 1, sg = seg, s = this.n, bw = o.bw; let L = 0;
    for (let i = 0; i < N; i++) { if (i) L += V.dist(pts[i], pts[i - 1]); if (bw) this.bone(...bw(i / (N - 1))); const [x, y] = fr[i], q = R(i), ovi = typeof ov === 'function' ? ov(i / (N - 1)) : ov, dq = N > 1 ? (R(Math.min(i + 1, N - 1)) - R(Math.max(i - 1, 0))) / (V.dist(pts[Math.min(i + 1, N - 1)], pts[Math.max(i - 1, 0)]) || 1) : 0; for (let k = 0; k <= sg; k++) { const a = k / sg * TAU, ca = Math.cos(a), sa = Math.sin(a), n = V.norm(V.add(V.add(V.mul(x, ca * ovi), V.mul(y, sa)), V.mul(fr[i][2], -dq))); this.vert(V.add(pts[i], V.add(V.mul(x, ca * q), V.mul(y, sa * q * ovi))), n, k / sg, L); } }
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < sg; k++) { const a = s + i * (sg + 1) + k, b = a + sg + 1; this.tri(a, a + 1, b); this.tri(a + 1, b + 1, b); }
    if (o.cap !== false) for (const e of [0, N - 1]) { const q = R(e); if (q < 1e-4) continue; const n = V.mul(fr[e][2], e ? 1 : -1), [x, y] = fr[e], c = this.vert(pts[e], n), ovi = typeof ov === 'function' ? ov(e / (N - 1)) : ov; for (let k = 0; k <= sg; k++) { const a = k / sg * TAU; this.vert(V.add(pts[e], V.add(V.mul(x, Math.cos(a) * q), V.mul(y, Math.sin(a) * q * ovi))), n); } for (let k = 0; k < sg; k++) e ? this.tri(c, c + k + 1, c + k + 2) : this.tri(c, c + k + 2, c + k + 1); }
  }
  // x ekseni etrafında torna: profil [[x, r], ...]
  lathe(c, prof, seg = 32, smooth = true) {
    const P = (q, a) => [c[0] + q[0], c[1] + Math.sin(a) * q[1], c[2] + Math.cos(a) * q[1]];
    if (smooth) { const n = prof.length - 1, s = this.n; for (let j = 0; j <= n; j++) { const a = prof[Math.max(j - 1, 0)], b = prof[Math.min(j + 1, n)]; let nx = -(b[1] - a[1]), nr = b[0] - a[0]; const l = Math.hypot(nx, nr) || 1; nx /= l; nr /= l; for (let i = 0; i <= seg; i++) { const t = i / seg * TAU; this.vert(P(prof[j], t), [nx, nr * Math.sin(t), nr * Math.cos(t)], i / seg, j / n); } } for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const a = s + j * (seg + 1) + i, b = a + seg + 1; this.tri(a, a + 1, b); this.tri(a + 1, b + 1, b); } }
    else for (let j = 0; j < prof.length - 1; j++) this.lathe(c, [prof[j], prof[j + 1]], seg, true);
  }
  ball(c, r, seg = 12, sc = [1, 1, 1]) { this.grid(seg, seg >> 1, (u, v) => { const a = u * TAU, b = (v - .5) * PI; return [c[0] + Math.cos(b) * Math.sin(a) * r * sc[0], c[1] + Math.sin(b) * r * sc[1], c[2] + Math.cos(b) * Math.cos(a) * r * sc[2]]; }, true); }
}

// ---------- gölgelendiriciler ----------
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
#define PI 3.14159265
float sat(float x){return clamp(x,0.,1.);} 
`;
const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU; layout(location=4) in vec4 aB;
uniform mat4 VP,M;
#ifdef SKIN
uniform mat4 B[24];
#endif
#ifdef INST
layout(location=5) in vec4 iA; layout(location=6) in vec4 iB; uniform float uTime;
#endif
out vec3 P,N,O; out vec3 C; out vec2 U; out float K; flat out int m;
void main(){ mat4 Q=M;
#ifdef SKIN
 Q=M*(B[int(aB.x+.5)]*(1.-aB.z/255.)+B[int(aB.y+.5)]*(aB.z/255.));
#endif
 vec3 p=aP,n=aN; C=pow(aC.rgb,vec3(2.2)); m=int(aC.a*255.+.5);
#ifdef INST
 float c=cos(iB.x),s=sin(iB.x); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); p=R*(p*vec3(iA.w,iA.w*iB.y,iA.w)); n=R*n; if(m==17){ float w=sin(uTime*1.3+iA.x*.4+p.y*.5)*.02*max(p.y-1.,0.); p.x+=w; p.z+=w*.6; C*=iB.z; } p+=iA.xyz;
#endif
 vec4 w=Q*vec4(p,1.); P=w.xyz; O=aP; N=mat3(Q)*n; U=aU; K=aB.w/255.; gl_Position=VP*w; }`;
const LIGHT = `
uniform vec3 cam,sunD,sunC,zen,hor,gnd; uniform vec4 env; // env: stüdyo, gece, sis, zaman
uniform sampler2D tN; uniform sampler2DShadow sh0,sh1; uniform mat4 S0,S1; uniform vec4 lamp[8]; uniform vec4 head,headD;
vec3 sky(vec3 d){ float h=max(d.y,0.); vec3 c=mix(hor,zen,1.-exp(-h*3.2)); float s=max(dot(d,sunD),0.); c+=sunC*(pow(s,8.)*.045+pow(s,64.)*.07); return c; }
float bx(vec2 p,vec2 b,float r,float s){ vec2 q=abs(p)-b; return 1.-smoothstep(-s,s,length(max(q,0.))+min(max(q.x,q.y),0.)-r); }
vec3 studio(vec3 d,float r){ float s=.05+r*.5; vec3 c=mix(vec3(.05,.056,.066),vec3(.13,.145,.17),sat(d.y*.5+.5)); if(d.y>0.){ vec2 q=d.xz/(d.y+.05); c+=vec3(3.3,3.4,3.6)*bx(q-vec2(-.3,.1),vec2(.55,1.6),.05,s)*(1.-r*.45); }
 float a=atan(d.z,d.x); c+=vec3(2.6,2.55,2.4)*bx(vec2(abs(a)-1.15,d.y-.32),vec2(.10,.42),.03,s*.7)*(1.-r*.5); c+=vec3(1.1,1.35,1.9)*bx(vec2(abs(a)-2.75,d.y-.25),vec2(.22,.3),.03,s)*(1.-r*.5); return c; }
vec3 envS(vec3 r,float ro){ if(env.x>.5) return studio(r,ro); vec3 s=sky(vec3(r.x,max(r.y,.02),r.z)); vec3 g=gnd; float b=.10+ro*.6; float line=smoothstep(-b,b,r.y-.03); 
 float bl=textureLod(tN,vec2(atan(r.z,r.x)*.9,.3),2.+ro*4.).r; float city=smoothstep(.05+b*.3,-.02-b*.2,r.y-.10-bl*.16); s=mix(s,mix(hor,gnd,.6)*.55,city*.75); return mix(g,s,line); }
vec3 irr(vec3 n){ if(env.x>.5) return mix(vec3(.16,.175,.20),vec3(1.02,1.05,1.12),smoothstep(-.7,1.,n.y)); vec3 u=mix(hor,zen,.55); return mix(gnd,u,n.y*.5+.5)+hor*.12*(1.-abs(n.y)); }
float pcf(sampler2DShadow s,vec3 p){ float t=1./float(textureSize(s,0).x),a=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++) a+=texture(s,vec3(p.xy+vec2(x,y)*t*1.2,p.z)); return a/9.; }
float shadow(vec3 P,vec3 N){ vec3 a=(S0*vec4(P+N*.018,1.)).xyz*.5+.5,b=(S1*vec4(P+N*.10,1.)).xyz*.5+.5; float s=1.; vec3 e=abs(b-.5); if(max(e.x,max(e.y,e.z))<.495){ s=mix(pcf(sh1,b),1.,smoothstep(.42,.495,max(e.x,e.y))); } e=abs(a-.5); if(max(e.x,max(e.y,e.z))<.495) s=mix(pcf(sh0,a),s,smoothstep(.42,.495,max(e.x,e.y))); return s; }
float GG(float nh,float a){ a*=a; float d=nh*nh*(a-1.)+1.; return a/(PI*d*d+1e-6); }
float Vi(float nl,float nv,float a){ float k=a*.5+1e-4; return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k)); }
vec2 eb(float r,float nv){ vec4 c=r*vec4(-1,-.0275,-.572,.022)+vec4(1,.0425,1.04,-.04); float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y; return vec2(-1.04,1.04)*a+c.zw; }
vec3 pbr(vec3 P,vec3 N,vec3 Vv,vec3 al,float me,float ro,float ao,float coat,float s){
 vec3 L=sunD,H=normalize(L+Vv); float nl=sat(dot(N,L)),nv=max(dot(N,Vv),.03),nh=sat(dot(N,H)),vh=sat(dot(Vv,H)),a=max(ro*ro,.004); vec3 F0=mix(vec3(.04),al,me),F=F0+(1.-F0)*pow(1.-vh,5.),df=al*(1.-me);
 vec3 c=(df/PI*(1.-F)+GG(nh,a)*Vi(nl,nv,a)*F)*nl*s*sunC; c+=df*irr(N)*ao; vec2 e=eb(ro,nv); vec3 R=reflect(-Vv,N); c+=envS(R,ro)*(F0*e.x+e.y)*ao;
 if(coat>0.){ float f=(.04+.96*pow(1.-nv,5.))*coat; c=c*(1.-f)+envS(R,.04)*f*ao+GG(nh,.006)*Vi(nl,nv,.006)*.05*nl*s*sunC*coat; }
 if(env.y>.02){ for(int i=0;i<8;i++){ if(lamp[i].w<=0.) continue; vec3 d=lamp[i].xyz-P; float q=dot(d,d); d/=sqrt(q); float w=smoothstep(.15,.75,d.y); c+=(df+.03)*vec3(1.,.72,.42)*lamp[i].w*w*sat(dot(N,d)*.85+.15)*30./(q+6.)*env.y; } if(head.w>0.){ vec3 d=P-head.xyz; float q=length(d); d/=q; c+=(df+.02)*vec3(1.,.97,.9)*head.w*smoothstep(.80,.97,dot(d,headD.xyz))*sat(dot(N,-d)+.15)*env.y*60./(q*q+8.); } }
 return c; }
vec3 fogc(vec3 c,vec3 P){ if(env.x>.5) return c; vec3 d=P-cam; float l=length(d); d/=l; float f=1.-exp(-l*env.z*exp(-max(P.y,0.)*.006)); return mix(c,sky(vec3(d.x,.04,d.z)),sat(f)); }`;
const FS = `in vec3 P,N,O; in vec3 C; in vec2 U; in float K; flat in int m; layout(location=0) out vec4 o; uniform float fade;` + LIGHT + `
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 bump(vec3 n,float h,float k){ vec3 x=dFdx(P),y=dFdy(P),a=cross(y,n),b=cross(n,x); float d=dot(x,a); vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(max(abs(d),1e-9)*n-g*k); }
float ln(float x,float w){ float f=fwidth(x)+1e-5; return smoothstep(w+f,w,abs(fract(x-.5)-.5))*sat(.35/f); }
void main(){ vec3 Vv=normalize(cam-P),n=normalize(N); if(!gl_FrontFacing&&m!=18&&m!=22) n=-n; vec3 a=C,em=vec3(0); float me=0.,ro=.75,co=0.,ao=K,D=distance(P,cam),nr=exp(-D*.05); vec4 t;
 if(m==1){ float fl=h2(floor(O.xz*900.)+floor(O.y*900.)*7.); me=.35; ro=.33; a*=.95+.1*fl*nr; co=1.; }
 else if(m==2){ me=1.; ro=.12; a=mix(a,vec3(.8),.3); }
 else if(m==3){ me=.9; ro=.38+.1*texture(tN,O.xy*4.+O.z).r; }
 else if(m==4){ ro=.9; }
 else if(m==5){ vec3 q=O*vec3(1.,1.,1.); float th=sin(q.x*2600.+q.z*1900.)*sin(q.y*2600.); t=texture(tN,O.xy*2.3+O.z*1.7); vec4 f=texture(tN,O.xy*9.+O.z*7.); float h=t.r*.0045+f.g*.0010; if(U.y>.5&&U.y<1.5){ th=sin((q.x+q.y*.7+q.z)*2100.); a*=.75+.5*f.r; } n=bump(n,h+th*.00006*exp(-D*2.),nr); a*=.90+.18*t.g+th*.05*exp(-D*1.2); float se=smoothstep(.0011,.0004,abs(U.x-.0125))+smoothstep(.0011,.0004,abs(U.x-.0155)); if(U.x>.002) a*=1.-.35*se*exp(-D*.8); ro=.92; a+=pow(1.-sat(dot(n,Vv)),3.)*a*.7; }
 else if(m==6){ vec3 q=O*1.; vec4 p1=texture(tN,q.xy*19.+q.z*7.),p2=texture(tN,q.zy*31.+q.x*11.),b=texture(tN,q.xy*3.1+q.z*2.); float h=p1.b*.00042+p2.a*.00030; if(U.x>.5&&U.x<1.5) h+=texture(tN,vec2(q.x*55.,q.y*4.)).a*.0011; n=bump(n,h,exp(-D*.55)); ro=.47+.16*p1.r-(U.x>.4&&U.x<1.5?.14:0.); if(U.x>1.5) ro=.25; a*=.90+.20*b.r; a*=mix(vec3(1.),vec3(1.05,.93,.90),b.g); a*=mix(vec3(.62,.40,.36),vec3(1.),smoothstep(.15,.95,K)); }
 else if(m==7){ ro=.05; co=1.; }
 else if(m==8){ vec2 q=P.xz; t=texture(tN,q*1.9); vec4 l=texture(tN,q*.021),k=texture(tN,q*.11); float g=t.r*.5+texture(tN,q*5.3).g*.5; n=bump(n,g*.012,nr); a=C*(.62+.5*g*nr+.35*(1.-nr))*(.78+.45*l.r); float ck=smoothstep(.016,.0,abs(k.b-.5))*smoothstep(.5,.62,l.g); a*=1.-.55*ck; a*=mix(1.,.72,smoothstep(.60,.66,texture(tN,q*.007).g)*.8); ro=.88-.12*l.r; }
 else if(m==9){ vec2 q=P.xz; if(abs(n.y)<.5) q=vec2(P.x+P.z,P.y); vec2 id=floor(q/.6); t=texture(tN,q*.8); float g=max(ln(q.x/.6,.012),ln(q.y/.6,.012)); a*=(.84+.24*h2(id))*(.8+.35*t.r)*(1.-.45*g)*(.85+.3*texture(tN,q*.02).g); n=bump(n,-g*.006+t.g*.004,nr); ro=.82; }
 else if(m==10){ vec2 q=P.xz; t=texture(tN,q*.9); vec4 l=texture(tN,q*.03),f=texture(tN,q*vec2(4.,7.)); a*=(.55+.9*f.r*nr+.45*(1.-nr))*(.7+.6*l.r); a=mix(a,a*vec3(1.5,1.2,.7),smoothstep(.5,.7,l.g)*.5); n=bump(n,(f.r+f.g)*.03,nr); ro=.95; }
 else if(m==11||m==25){ vec2 q=P.xz; t=texture(tN,q*1.3); vec4 l=texture(tN,q*.04); vec3 di=vec3(.20,.125,.07)*(.6+.8*t.r)*(.75+.5*l.r); a=m==11?C*(.6+.8*t.r)*(.75+.5*l.r):di; if(m==25){ vec4 f=texture(tN,q*vec2(3.7,6.)); vec3 gr=vec3(.075,.125,.032)*(.55+.9*f.r)*(.7+.6*l.g); vec3 rk=vec3(.24,.22,.20)*(.6+.7*t.g); float s=smoothstep(.72,.52,n.y); a=mix(gr,rk,s); a=mix(a,di,sat(U.x*1.25+(t.g-.5)*.8*step(.02,U.x))); } n=bump(n,t.r*.05+t.g*.02,nr); ro=.96; }
 else if(m==12){ vec2 q=abs(n.y)>.5?O.xz:vec2(O.x+O.z,O.y); float b=floor(q.y/.14); t=texture(tN,vec2(q.x*.35+b*.37,q.y*5.)); a*=(.65+.6*t.r)*(.82+.35*h2(vec2(b,3.)))*(1.-.6*ln(q.y/.14,.03)); n=bump(n,t.r*.004,nr); ro=.75; }
 else if(m==13||m==19){ float st=floor(U.x/1000.),u=U.x-st*1000.,v=U.y; t=texture(tN,vec2(u,v)*.25); vec4 l=texture(tN,vec2(u,v)*vec2(.05,.012)); a*=(.86+.2*t.r)*(.80+.35*l.r);
  float cw=st==1.?1.55:st==2.?4.2:st==3.?2.4:3.,fh=3.3; vec2 g=vec2(u/cw,v/fh),id=floor(g),f=fract(g); vec2 lo=st==1.?vec2(.04,.10):st==2.?vec2(.10,.22):st==3.?vec2(.26,.20):vec2(.24,.26),hi=st==1.?vec2(.96,.97):st==2.?vec2(.90,.80):st==3.?vec2(.74,.86):vec2(.76,.82); if(m==19){ cw=5.; g=vec2(u/cw,v/3.9); id=floor(g); f=fract(g); lo=vec2(.05,.10); hi=vec2(.95,.74); }
  vec2 w=fwidth(g)+1e-4; float win=smoothstep(lo.x-w.x,lo.x+w.x,f.x)*smoothstep(hi.x+w.x,hi.x-w.x,f.x)*smoothstep(lo.y-w.y,lo.y+w.y,f.y)*smoothstep(hi.y+w.y,hi.y-w.y,f.y); if(v<.3||g.y<0.) win=0.; float rd=h2(id+st*17.+C.xy*91.);
  float ins=min(min(f.x-lo.x,hi.x-f.x)*cw,min(f.y-lo.y,hi.y-f.y)*fh); float fr=win*smoothstep(.07+w.x*cw,.07,ins); float mul=abs((f.x-(lo.x+hi.x)*.5)*cw); if(m==13&&st!=1.) fr=max(fr,win*smoothstep(.035+w.x*cw,.035,mul));
  float tr=smoothstep(.0,.16,(hi.y-f.y)*fh)*.65+.35; if(m==13&&st!=1.){ float sill=smoothstep(.05,.0,abs((f.y-lo.y)*fh+.06)-.03)*step(lo.x-.03,f.x)*step(f.x,hi.x+.03); a=mix(a,vec3(.5),sill*.6); a*=1.-.3*smoothstep(.25,.0,(lo.y-f.y)*fh)*step(f.y,lo.y)*step(lo.x,f.x)*step(f.x,hi.x)*t.g; }
  if(m==13) a*=1.-.18*ln(g.y,.012);
  vec3 gl=mix(vec3(.018,.024,.03),vec3(.22,.20,.17)*(.7+.3*sin(u*30.)),step(.62,rd)*smoothstep(lo.y,hi.y,f.y+rd*.3-.1)*.8); if(m==19){ gl=mix(vec3(.05,.045,.04),vec3(.32,.24,.16)*(.4+.9*texture(tN,vec2(u,v)*.6).r),.7); em+=gl*win*(1.-fr)*(.10+env.y*1.8); }
  float gg=win*(1.-fr); a=mix(a,gl*tr,gg); a=mix(a,st==1.?vec3(.05):vec3(.62),fr*.9); ro=mix(.9,.06,gg); co=gg; if(m==19&&f.y>.78&&f.y<.95){ vec3 sg=.5+.5*cos(6.28*(h2(id+7.)+vec3(0.,.33,.67))); a=mix(a,mix(vec3(.05),sg*.45,.7),.95); em+=a*env.y*1.2*smoothstep(.40,.35,abs(f.x-.5)); }
  if(m==13&&rd>.45){ em+=gg*env.y*vec3(1.,.66,.34)*(.25+1.1*fract(rd*31.))*tr; } }
 else if(m==14){ em=a*2.6; }
 else if(m==24){ em=a*(env.y*7.+.1); }
 else if(m==15){ vec2 q=(abs(n.x)>.6?O.zy:abs(n.y)>.6?O.xz:O.xy)*260.; float w=sin(q.x+q.y)*sin(q.x-q.y); a=mix(vec3(.018),vec3(.045),(.5+.5*sign(w))*nr); me=.2; ro=.35; co=1.; }
 else if(m==16){ vec2 q=abs(n.x)>.6?P.zy:abs(n.z)>.6?P.xy:P.xz; q/=vec2(.9,.42); q.x+=.5*mod(floor(q.y),2.); t=texture(tN,q*.4); float g=max(ln(q.x,.02),ln(q.y,.035)); a*=(.72+.5*h2(floor(q)))*(.75+.45*t.r)*(1.-.5*g); n=bump(n,t.r*.02-g*.012,nr); ro=.9; }
 else if(m==17){ t=texture(tN,O.xy*.9+O.z*.7); a*=.45+1.0*t.r; n=normalize(n+(t.xyz-.5)*1.5); ao=.55+.6*t.g; ro=.8; a+=C*.25*pow(sat(dot(-Vv,sunD)),3.); }
 else if(m==18){ vec2 q=P.xz; vec2 w=texture(tN,q*.05+env.w*.012).rg+texture(tN,q.yx*.13-env.w*.02).gr-1.; n=normalize(vec3(w.x*.22*exp(-D*.004),1.,w.y*.22*exp(-D*.004))); a=vec3(.012,.05,.06); ro=.05; co=.7; }
 else if(m==20){ float k=fract(U.y*39.5); a*=.35+.75*step(.35,k); me=.9; ro=.35; }
 else if(m==21){ float r=length(P.xz*vec2(1.,.8)); a=mix(vec3(.19,.21,.24),vec3(.05,.055,.065),smoothstep(.6,6.,r)); float s=shadow(P,n); vec3 c=a*(irr(n)*.55+sunC/PI*s*sat(dot(n,sunD))); float f=.04+.5*pow(1.-sat(dot(n,Vv)),4.); c+=vec3(.30,.34,.40)*f*smoothstep(7.,.5,r); o=vec4(c,mix(.72,.90,smoothstep(0.,3.,r))*smoothstep(9.5,4.,r)); return; }
 else if(m==22){ vec3 T=normalize(N),L=sunD; float s=shadow(P,Vv),tl=dot(T,L),tv=dot(T,Vv); float df=sqrt(max(1.-tl*tl,0.)); vec3 H=normalize(L+Vv); float th=dot(T,H),s1=pow(max(1.-(th+.06)*(th+.06),0.),70.),s2=pow(max(1.-(th-.07)*(th-.07),0.),22.); float oc=mix(.35,1.,smoothstep(0.,.75,U.y)); vec3 nn=normalize(Vv-T*tv+vec3(0.,.5,0.)); vec3 c=a*(df*.42*sunC*s*.55+irr(nn)*.55)*oc+(vec3(.055)*s1+a*s2*.55)*sunC*s*df*oc; vec3 R=reflect(-Vv,normalize(Vv-T*tv)); c+=a*envS(normalize(R+vec3(0.,.4,0.)),.6)*.18*oc; if(env.y>.02) c+=a*lamp[0].w*env.y*.2; o=vec4(fogc(c,P),fade); return; }
 else if(m==23){ t=texture(tN,P.xz*1.7); a*=.65+.4*t.r; ro=.7; if(t.g+texture(tN,P.xz*.3).r*.5>1.02) a*=.5; }
 else if(m==26){ float r=length(U),an=atan(U.y,U.x); float ir=.385; vec3 wh=vec3(.72,.67,.63); float vn=texture(tN,vec2(an*1.2,r*.9)).a; wh=mix(wh,vec3(.55,.20,.16),smoothstep(.7,1.5,r)*(.35+.6*smoothstep(.52,.6,vn))); float fi=texture(tN,vec2(an*2.6,r*.35)).a*.6+texture(tN,vec2(an*7.,r*.8)).g*.5; vec3 ic=C*(.45+1.5*fi)*mix(1.6,.75,smoothstep(.16,ir,r)); ic=mix(ic,C*.12,smoothstep(ir*.82,ir,r)); ic=mix(vec3(.004),ic,smoothstep(.135,.155,r)); a=mix(ic,wh,smoothstep(ir-.012,ir+.022,r)); a*=mix(.45,1.,smoothstep(.95,.55,abs(U.y+.12)+r*.25)); ro=.22; co=1.; }
 vec3 gn=normalize(N)*(gl_FrontFacing?1.:-1.); float s=shadow(P,gn); vec3 c=pbr(P,n,Vv,a,me,ro,ao,co,s)+em; if(m==6){ float q=dot(gn,sunD); vec3 w=vec3(.40,.14,.07),ws=clamp((q+w)/((1.+w)*(1.+w)),0.,1.); c+=a/PI*sunC*max(ws-sat(q),0.)*mix(.25,1.,s); c+=a*vec3(.9,.22,.12)*sunC*.10*pow(1.-sat(dot(n,Vv)),3.)*s; } c=fogc(c,P); o=vec4(min(c,vec3(40.)),fade); if(!(c.x>=0.&&c.y>=0.&&c.z>=0.)) o=vec4(0,0,0,1); }`;
const QUAD = `out vec2 uv; void main(){ uv=vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position=vec4(uv*2.-1.,1.,1.); }`;
const SKY = `in vec2 uv; layout(location=0) out vec4 o; uniform mat4 iVP;` + LIGHT + `
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float cl(vec2 p){ return texture(tN,p*.13).r*.55+texture(tN,p*.31+.2).g*.28+texture(tN,p*.9).r*.12+texture(tN,p*2.3).g*.05; }
void main(){ vec4 p=iVP*vec4(uv*2.-1.,1.,1.); vec3 d=normalize(p.xyz/p.w-cam); if(env.x>.5){ float g=smoothstep(-.25,.35,d.y); o=vec4(mix(vec3(.060,.070,.084),vec3(.006,.007,.009),g),1.); return; }
 vec3 c=sky(vec3(d.x,max(d.y,.0),d.z)); float s=max(dot(d,sunD),0.); if(d.y>.0){ if(env.y>.3){ vec2 q=floor(d.xz/(d.y+.4)*260.); float r=h2(q); c+=step(.9972,r)*env.y*.8*smoothstep(.02,.3,d.y); }
  vec2 q=d.xz/(d.y+.12)*1.1+env.w*.0015; float k=cl(q),e=smoothstep(.46,.68,k),l=smoothstep(.62,.40,cl(q+sunD.xz*.16)); vec3 cc=mix(mix(hor,zen,.5)*.75,hor*.6+sunC*.23,l); c=mix(c,cc,e*.88*smoothstep(.0,.16,d.y)); c+=sunC*(smoothstep(.99985,.99995,s)*20.+pow(s,900.)*1.2)*(1.-e); } o=vec4(c,1.); }`;
const SSAO = `in vec2 uv; out vec4 o; uniform sampler2D tD; uniform mat4 iP; uniform vec4 pj; float hh(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 vp(vec2 u){ float z=texture(tD,u).r; vec4 p=iP*vec4(vec3(u,z)*2.-1.,1.); return p.xyz/p.w; }
void main(){ vec3 p=vp(uv); if(-p.z>120.){ o=vec4(1.,0.,0.,1.); return; } vec3 n=normalize(cross(dFdx(p),dFdy(p))); float R=.55,a=0.,r0=hh(gl_FragCoord.xy)*6.28; float sr=clamp(R*pj.x/-p.z,.004,.10); for(int i=0;i<10;i++){ float k=(float(i)+.5)/10.,t=r0+float(i)*2.4; vec2 q=uv+vec2(cos(t),sin(t)*pj.y)*sr*k; vec3 d=vp(q)-p; float l=dot(d,d); a+=max(dot(d,n)-.012-(-p.z)*.0012,0.)/(l+.02)*smoothstep(R*R*2.,0.,l); } o=vec4(sat(1.-a*.115),-p.z/200.,0.,1.); }`;
const AOB = `in vec2 uv; out vec4 o; uniform sampler2D tX; uniform vec2 d; void main(){ vec2 c=texture(tX,uv).rg; float a=0.,w=0.; for(int i=-3;i<4;i++){ vec2 s=texture(tX,uv+d*float(i)).rg; float k=exp(-abs(s.g-c.g)*600.)+1e-3; a+=s.r*k; w+=k; } o=vec4(a/w,c.g,0.,1.); }`;
const DOWN = `in vec2 uv; out vec4 o; uniform sampler2D tX; uniform vec4 px; void main(){ vec3 c=vec3(0); for(int y=0;y<2;y++)for(int x=0;x<2;x++) c+=min(texture(tX,uv+(vec2(x,y)*2.-1.)*px.xy).rgb,vec3(12.)); c*=.25; if(px.z>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(l-px.z,0.)/(l+1e-3); } o=vec4(c,1.); }`;
const UP = `in vec2 uv; out vec4 o; uniform sampler2D tX; uniform vec4 px; void main(){ vec3 c=texture(tX,uv).rgb*4.; for(int i=0;i<4;i++){ vec2 q=vec2(i&1,i>>1)*2.-1.; c+=texture(tX,uv+q*px.xy).rgb*2.; } for(int i=0;i<4;i++){ vec2 q=i<2?vec2(float(i)*4.-2.,0.):vec2(0.,float(i)*4.-10.); c+=texture(tX,uv+q*px.xy).rgb; } o=vec4(c/16.,1.); }`;
const FIN = `in vec2 uv; out vec4 o; uniform sampler2D tX,tA,tB; uniform vec4 k; // pozlama, bloom, hız bulanıklığı, ao
vec3 aces(vec3 x){ x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.); }
void main(){ vec3 c; vec2 d=uv-.5; if(k.z>.001){ c=vec3(0); float e=smoothstep(.12,.7,length(d))*k.z; for(int i=0;i<7;i++) c+=texture(tX,uv-d*e*float(i)*.02).rgb; c/=7.; } else c=texture(tX,uv).rgb;
 if(k.w>0.) c*=mix(1.,texture(tA,uv).r,k.w); if(k.y>0.) c+=texture(tB,uv).rgb*k.y; c=aces(c*k.x); c=pow(c,vec3(1./2.2)); c*=1.-.32*dot(d,d); c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583))))-.5)/255.; o=vec4(c,1.); }`;

class Gfx {
  constructor(cv, tier) {
    const g = this.g = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!g) throw new Error('webgl2');
    this.cv = cv; this.hdr = !!g.getExtension('EXT_color_buffer_float') || !!g.getExtension('EXT_color_buffer_half_float'); this.an = g.getExtension('EXT_texture_filter_anisotropic'); this.setTier(tier);
    this.p = {}; this.vao0 = g.createVertexArray(); g.enable(g.CULL_FACE); this.ID = M4.id(); this.stats = { d: 0, t: 0 };
    for (const [n, d] of [['st', ''], ['sk', '#define SKIN\n'], ['in', '#define INST\n']]) { this.p[n] = this.prog(d + VS, FS); this.p['d' + n] = this.prog(d + VS, 'in vec3 P; void main(){}'); }
    this.p.sky = this.prog(QUAD, SKY); this.p.ao = this.prog(QUAD, SSAO); this.p.aob = this.prog(QUAD, AOB); this.p.dn = this.prog(QUAD, DOWN); this.p.up = this.prog(QUAD, UP); this.p.fin = this.prog(QUAD, FIN);
    // kaplanan (tekrar eden) gürültü dokusu
    const S = 256, r = rng(7), lat = {}, vn = (x, y, n, k) => { const L = lat[n + '_' + k] || (lat[n + '_' + k] = Float32Array.from({ length: n * n }, r)), xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = (i, j) => L[((yi + j) % n) * n + (xi + i) % n]; return mix(mix(a(0, 0), a(1, 0), sx), mix(a(0, 1), a(1, 1), sx), sy); }, px = new Uint8Array(S * S * 4);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let k = 0; k < 4; k++) { let s = 0, a = .5, n = [4, 8, 3, 16][k]; for (let o = 0; o < 5; o++) { s += a * vn(x / S * n, y / S * n, n, k); n *= 2; a *= .55; } px[(y * S + x) * 4 + k] = clamp((s / .95 - .5) * 1.5 + .5, 0, 1) * 255; }
    this.tN = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tN); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, S, S, 0, g.RGBA, g.UNSIGNED_BYTE, px); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); if (this.an) g.texParameterf(g.TEXTURE_2D, this.an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  setTier(t) { this.tier = t; this.q = [{ sc: .7, sh: 1024, aa: 0, ao: 0, bl: 0, far: 260, dpr: 1.25 }, { sc: .85, sh: 1024, aa: 2, ao: 0, bl: 1, far: 420, dpr: 1.5 }, { sc: 1, sh: 2048, aa: 4, ao: 1, bl: 1, far: 700, dpr: 1.5 }, { sc: 1, sh: 4096, aa: 4, ao: 1, bl: 1, far: 1100, dpr: 2 }][t]; this.dyn = 1; this.W = 0; const g = this.g; if (this.sm) for (const s of this.sm) { g.deleteTexture(s.t); g.deleteFramebuffer(s.f); } this.sm = [0, 1].map(() => { const S = this.q.sh, x = this.tx(S, S, g.DEPTH_COMPONENT24, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_FUNC, g.LEQUAL); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, x, 0); g.drawBuffers([g.NONE]); return { t: x, f }; }); }
  prog(v, f) { const g = this.g, p = g.createProgram(), sh = []; for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const o = g.createShader(t); g.shaderSource(o, HEAD + s); g.compileShader(o); g.attachShader(p, o); sh.push(o); } g.linkProgram(p); return { p, sh, u: null }; }
  use(n) { const g = this.g, q = this.p[n]; if (!q.u) { if (!g.getProgramParameter(q.p, g.LINK_STATUS)) throw new Error(n + ': ' + q.sh.map(s => g.getShaderInfoLog(s)).join('\n') + g.getProgramInfoLog(q.p)); q.u = {}; for (let i = 0, c = g.getProgramParameter(q.p, g.ACTIVE_UNIFORMS); i < c; i++) { const a = g.getActiveUniform(q.p, i), k = a.name.replace('[0]', ''); q.u[k] = g.getUniformLocation(q.p, a.name); } } g.useProgram(q.p); return q.u; }
  tx(w, h, f, fl) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, f, w, h); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, fl); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); return t; }
  fb(w, h, f) { const g = this.g, t = this.tx(w, h, f, g.LINEAR), b = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, b); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f: b, w, h }; }
  bindT(u, unit, t) { const g = this.g; if (!u) return; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(u, unit); }
  upload(m) {
    const g = this.g, vao = g.createVertexArray(), vb = g.createBuffer(), ib = g.createBuffer(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, m.u.subarray(0, m.n * 32), g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, m.ix.subarray(0, m.k), g.STATIC_DRAW);
    const A = (i, n, t, nm, o) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, t, nm, 32, o); }; A(0, 3, g.FLOAT, false, 0); A(1, 3, g.BYTE, true, 12); A(2, 4, g.UNSIGNED_BYTE, true, 16); A(3, 2, g.FLOAT, false, 20); A(4, 4, g.UNSIGNED_BYTE, false, 28); g.bindVertexArray(null);
    const c = m.n ? V.mul(V.add(m.lo, m.hi), .5) : [0, 0, 0]; return { vao, vb, ib, k: m.k, c, r: m.n ? V.dist(m.lo, m.hi) / 2 : 0 };
  }
  free(m) { if (!m) return; const g = this.g; g.deleteVertexArray(m.vao); g.deleteBuffer(m.vb); g.deleteBuffer(m.ib); }
  instances(m, data) { const g = this.g, b = g.createBuffer(); g.bindVertexArray(m.vao); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW); for (let i = 0; i < 2; i++) { g.enableVertexAttribArray(5 + i); g.vertexAttribPointer(5 + i, 4, g.FLOAT, false, 32, i * 16); g.vertexAttribDivisor(5 + i, 1); } g.bindVertexArray(null); return { ...m, ibuf: b, data, n: data.length / 8, out: new Float32Array(data.length) }; }
  resize(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr), cw = Math.max(2, Math.round(w * dpr)), ch = Math.max(2, Math.round(h * dpr)); if (this.cv.width !== cw || this.cv.height !== ch) { this.cv.width = cw; this.cv.height = ch; }
    const W = Math.max(2, Math.round(cw * this.q.sc * this.dyn)), H = Math.max(2, Math.round(ch * this.q.sc * this.dyn)); if (W === this.W && H === this.H) return; const g = this.g, F = this.hdr ? g.RGBA16F : g.RGBA8;
    if (this.rt) { const r = this.rt; for (const x of [r.c, r.a, r.a2, ...r.b]) if (x) { g.deleteTexture(x.t); g.deleteFramebuffer(x.f); } g.deleteTexture(r.d); if (r.ms) { g.deleteFramebuffer(r.ms); g.deleteRenderbuffer(r.rc); g.deleteRenderbuffer(r.rd); } }
    this.W = W; this.H = H; const r = this.rt = { b: [] }; r.c = this.fb(W, H, F); r.d = this.tx(W, H, g.DEPTH_COMPONENT24, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, r.c.f); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, r.d, 0);
    const n = Math.min(this.q.aa, (g.getInternalformatParameter(g.RENDERBUFFER, F, g.SAMPLES) || [0])[0]); if (n > 1) { const R = f => { const b = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, b); g.renderbufferStorageMultisample(g.RENDERBUFFER, n, f, W, H); return b; }; r.rc = R(F); r.rd = R(g.DEPTH_COMPONENT24); r.ms = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, r.ms); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, r.rc); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, r.rd); }
    if (this.q.ao) { r.a = this.fb(W >> 1 || 1, H >> 1 || 1, g.RGBA8); r.a2 = this.fb(W >> 1 || 1, H >> 1 || 1, g.RGBA8); } if (this.q.bl) for (let i = 1; i < 6 && H >> i > 4 && W >> i > 4; i++) r.b.push(this.fb(W >> i, H >> i, F));
  }
  full() { this.g.bindVertexArray(this.vao0); this.g.drawArrays(this.g.TRIANGLES, 0, 3); }
  frustum(m) { const r = i => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = r(3), P = []; for (let i = 0; i < 3; i++) { const a = r(i); P.push(w.map((x, k) => x + a[k]), w.map((x, k) => x - a[k])); } return P.map(p => { const l = Math.hypot(p[0], p[1], p[2]); return p.map(x => x / l); }); }
  vis(F, c, r) { for (const p of F) if (p[0] * c[0] + p[1] * c[1] + p[2] * c[2] + p[3] < -r) return false; return true; }
  // sahnedeki her şeyi çizer; pre '' ana geçiş, 'd' gölge
  draw(sc, pre, VP, set, max, eye) {
    const g = this.g, F = this.frustum(VP); let u;
    if (sc.statics.length) { u = this.use(pre + 'st'); set(u); g.uniformMatrix4fv(u.VP, false, VP); g.uniformMatrix4fv(u.M, false, this.ID); if (u.fade) g.uniform1f(u.fade, 1); for (const s of sc.statics) { if (pre && s.noShadow || !this.vis(F, s.c, s.r) || V.dist(s.c, eye) - s.r > Math.min(max, s.far || 1e9)) continue; g.bindVertexArray(s.vao); g.drawElements(g.TRIANGLES, s.k, g.UNSIGNED_INT, 0); this.stats.d++; this.stats.t += s.k / 3; }
      for (const o of sc.objs || []) { const c = [o.M[12], o.M[13], o.M[14]]; if (!this.vis(F, c, o.mesh.r + 1) || V.dist(c, eye) > max) continue; g.uniformMatrix4fv(u.M, false, o.M); g.bindVertexArray(o.mesh.vao); g.drawElements(g.TRIANGLES, o.mesh.k, g.UNSIGNED_INT, 0); this.stats.d++; } }
    if (sc.insts && sc.insts.length) { u = this.use(pre + 'in'); set(u); g.uniformMatrix4fv(u.VP, false, VP); g.uniformMatrix4fv(u.M, false, this.ID); g.uniform1f(u.uTime, sc.time); if (u.fade) g.uniform1f(u.fade, 1); for (const s of sc.insts) { const lim = Math.min(max, s.far || 1e9); let n = 0; const a = s.data, o = s.out; for (let i = 0; i < a.length; i += 8) { const dx = a[i] - eye[0], dz = a[i + 2] - eye[2]; if (dx * dx + dz * dz > lim * lim || s.near && dx * dx + dz * dz < s.near * s.near || !this.vis(F, [a[i], a[i + 1] + s.r * .8, a[i + 2]], s.r * 1.4 * a[i + 3])) continue; for (let k = 0; k < 8; k++) o[n + k] = a[i + k]; n += 8; } if (!n) continue; g.bindBuffer(g.ARRAY_BUFFER, s.ibuf); g.bufferSubData(g.ARRAY_BUFFER, 0, o, 0, n); g.bindVertexArray(s.vao); g.drawElementsInstanced(g.TRIANGLES, s.k, g.UNSIGNED_INT, 0, n / 8); this.stats.d++; this.stats.t += s.k / 3 * n / 8; } }
    if (sc.skins.length) { if (!pre) g.disable(g.CULL_FACE); u = this.use(pre + 'sk'); set(u); g.uniformMatrix4fv(u.VP, false, VP); if (u.fade) g.uniform1f(u.fade, 1); for (const s of sc.skins) { if (s.hide || pre && s.noShadow || !this.vis(F, s.c, s.rad || 1.6)) continue; g.uniformMatrix4fv(u.M, false, s.M || this.ID); g.uniformMatrix4fv(u.B, false, s.bones); g.bindVertexArray(s.mesh.vao); g.drawElements(g.TRIANGLES, s.mesh.k, g.UNSIGNED_INT, 0); this.stats.d++; this.stats.t += s.mesh.k / 3; } if (!pre) g.enable(g.CULL_FACE); }
  }
  frame(sc) {
    const g = this.g, E = sc.env, cam = sc.cam, r = this.rt, studio = !!E.studio; this.stats.d = this.stats.t = 0; const far = this.q.far, asp = this.cv.width / this.cv.height, PR = M4.persp(cam.fov, asp, cam.near || .08, far * 1.3), VW = M4.look(cam.e, cam.t, cam.up), VP = M4.mul(PR, VW); this.VP = VP;
    // gölge
    g.enable(g.DEPTH_TEST); g.depthMask(true); g.depthFunc(g.LEQUAL); g.disable(g.BLEND); const S = [], foc = sc.focus || cam.t;
    [studio ? 2.2 : 9, studio ? 4 : 75].forEach((w, i) => { const f = V.norm(V.sub(cam.t, cam.e)), c0 = i && !studio ? V.add(cam.e, V.mul([f[0], 0, f[2]], w * .62)) : foc, L = M4.look(V.add([0, 0, 0], E.sun), [0, 0, 0]), q = M4.pt(L, c0), st = 2 * w / this.q.sh; q[0] = Math.round(q[0] / st) * st; q[1] = Math.round(q[1] / st) * st; const O = M4.mul(M4.mul(M4.ortho(w, -160, 160), M4.tr(-q[0], -q[1], -q[2])), L); S.push(O); g.bindFramebuffer(g.FRAMEBUFFER, this.sm[i].f); g.viewport(0, 0, this.q.sh, this.q.sh); g.clear(g.DEPTH_BUFFER_BIT); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.6, 3); g.disable(g.CULL_FACE); if (E.shadows !== 0) this.draw(sc, 'd', O, () => {}, i ? 220 : 60, c0); g.disable(g.POLYGON_OFFSET_FILL); });
    g.enable(g.CULL_FACE);
    const lit = u => { g.uniform3fv(u.cam, cam.e); g.uniform3fv(u.sunD, E.sun); g.uniform3fv(u.sunC, E.sunC); g.uniform3fv(u.zen, E.zen); g.uniform3fv(u.hor, E.hor); if (u.gnd) g.uniform3fv(u.gnd, E.gnd); g.uniform4f(u.env, studio ? 1 : 0, E.night || 0, E.fog || .0012, sc.time); this.bindT(u.tN, 0, this.tN); this.bindT(u.sh0, 1, this.sm[0].t); this.bindT(u.sh1, 2, this.sm[1].t); if (u.S0) { g.uniformMatrix4fv(u.S0, false, S[0]); g.uniformMatrix4fv(u.S1, false, S[1]); } if (u.lamp) g.uniform4fv(u.lamp, E.lamps || new Float32Array(32)); if (u.head) { g.uniform4fv(u.head, E.head || [0, 0, 0, 0]); g.uniform4fv(u.headD, E.headD || [0, 0, 1, 0]); } };
    g.bindFramebuffer(g.FRAMEBUFFER, r.ms || r.c.f); g.viewport(0, 0, this.W, this.H); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    if (sc.mirror) { // stüdyo zemini: ters çevrilmiş kopya, üstüne yarı saydam zemin
      const R = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); this.skyPass(VP, lit); g.frontFace(g.CW); this.draw({ statics: [], objs: [], skins: sc.skins.map(s => ({ ...s, M: s.M ? M4.mul(R, s.M) : R, c: [s.c[0], -s.c[1], s.c[2]] })), time: sc.time }, '', VP, lit, 50, cam.e); g.frontFace(g.CCW); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.clear(g.DEPTH_BUFFER_BIT); this.draw({ statics: sc.statics, skins: [], time: sc.time }, '', VP, lit, 100, cam.e); g.disable(g.BLEND); this.draw({ statics: [], skins: sc.skins, time: sc.time }, '', VP, lit, 50, cam.e);
    } else { this.draw(sc, '', VP, lit, far, cam.e); this.skyPass(VP, lit); }
    if (r.ms) { g.bindFramebuffer(g.READ_FRAMEBUFFER, r.ms); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, r.c.f); g.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, g.COLOR_BUFFER_BIT | (this.q.ao ? g.DEPTH_BUFFER_BIT : 0), g.NEAREST); }
    g.disable(g.DEPTH_TEST); g.disable(g.CULL_FACE); const to = f => { g.bindFramebuffer(g.FRAMEBUFFER, f ? f.f : null); g.viewport(0, 0, f ? f.w : this.cv.width, f ? f.h : this.cv.height); };
    if (this.q.ao) { let u = this.use('ao'); to(r.a); this.bindT(u.tD, 0, r.d); g.uniformMatrix4fv(u.iP, false, M4.inv(PR)); g.uniform4f(u.pj, PR[0] * .5, asp, 0, 0); this.full(); u = this.use('aob'); to(r.a2); this.bindT(u.tX, 0, r.a.t); g.uniform2f(u.d, 1 / r.a.w, 0); this.full(); to(r.a); this.bindT(u.tX, 0, r.a2.t); g.uniform2f(u.d, 0, 1 / r.a.h); this.full(); }
    if (r.b.length) { let u = this.use('dn'), s = r.c; r.b.forEach((b, i) => { to(b); this.bindT(u.tX, 0, s.t); g.uniform4f(u.px, .5 / s.w * 1.5, .5 / s.h * 1.5, i ? 0 : studio ? 1.1 : 1.3, 0); this.full(); s = b; }); u = this.use('up'); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); for (let i = r.b.length - 1; i > 0; i--) { to(r.b[i - 1]); this.bindT(u.tX, 0, r.b[i].t); g.uniform4f(u.px, 1 / r.b[i].w, 1 / r.b[i].h, 0, 0); this.full(); } g.disable(g.BLEND); }
    const u = this.use('fin'); to(null); this.bindT(u.tX, 0, r.c.t); this.bindT(u.tA, 1, r.a ? r.a.t : this.tN); this.bindT(u.tB, 2, r.b[0] ? r.b[0].t : this.tN); g.uniform4f(u.k, E.exp || 1, r.b.length ? .11 : 0, sc.blur || 0, this.q.ao ? .85 : 0); this.full();
  }
  skyPass(VP, lit) { const g = this.g, u = this.use('sky'); lit(u); g.uniformMatrix4fv(u.iVP, false, M4.inv(VP)); g.depthMask(false); this.full(); g.depthMask(true); }
}
