// Shared helpers: random numbers, canvas painting, shader uniforms and the merged-geometry builder.
import * as THREE from 'three';
export { THREE };

export const U = {
  uTime: { value: 0 }, uNight: { value: 0 },
  uSun: { value: new THREE.Vector3(-0.55, 0.62, 0.56).normalize() },
  uFogDay: { value: new THREE.Color('#bcd4cf') }, uFogNight: { value: new THREE.Color('#2b2a63') },
  uShN: { value: 0 },
  uShadow: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)) }, // x, z, size, strength
};
export const LOW = matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) < 4;

// Half-length, half-width, half goal width, goal height, penalty area.
export const PITCH = { L: 26.25, W: 9.6, goalW: 1.76, goalH: 2.05, area: 6.2, areaW: 4.6 };

export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); return c; }
export function tex(c, repeat) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; if (Array.isArray(repeat)) t.repeat.set(...repeat); }
  return t;
}

// Colour treatment shared by every hand-written shader, so grass, leaves and ground agree by day and night.
export const GLSL_LIGHT = /* glsl */`
uniform float uNight,uTime; uniform vec3 uFogDay,uFogNight;
vec3 grade(vec3 c,vec3 w,float fogAmt){
  float lamp=exp(-pow((w.z+13.)/5.,2.))*.5;
  vec3 n=c*vec3(.13,.24,.40)+c*vec3(1.3,.62,.2)*lamp*.55;
  c=mix(c,n,uNight);
  return mix(c,mix(uFogDay,uFogNight,uNight),fogAmt);
}`;
export const GLSL_SHADOW = /* glsl */`
uniform vec4 uShadow[14]; uniform int uShN;
float shade(vec2 p){ float s=1.; for(int i=0;i<14;i++){ if(i>=uShN)break; vec4 q=uShadow[i]; if(abs(p.x-q.x)>q.z*1.3)continue; vec2 d=p-q.xy; vec2 ax=vec2(.79,-.61);
  float a=dot(d,ax)-.42*q.z, b=dot(d,vec2(-ax.y,ax.x)); s*=1.-q.w*smoothstep(1.,.55,length(vec2(a/(.72*q.z),b/(.24*q.z)))); 
  s*=1.-q.w*.6*smoothstep(1.,.2,length(d)/(.32*q.z)); } return s; }`;

// Splits instanced things into strips along one axis, so the ones off screen are never drawn.
export function strips(items, axis, width, make) {
  const m = new Map(); for (const q of items) { const k = Math.floor(q[axis] / width); (m.get(k) || m.set(k, []).get(k)).push(q); }
  const g = new THREE.Group(); for (const list of m.values()) { const mesh = make(list), b = new THREE.Box3(), v = new THREE.Vector3(); for (const q of list) b.expandByPoint(v.set(q[0], q.y3 ?? q[1], q.z3 ?? q[2])); mesh.geometry.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); mesh.geometry.boundingSphere.radius += 1.5; mesh.userData.full = list.length; g.add(mesh); }
  return g;
}

// Merges many small shapes into one vertex-coloured geometry; `skin` maps a vertex to [bone, weight] pairs.
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.si = []; this.sw = []; this.skin = null; }
  add(geo, color, m) {
    const g = geo.index ? geo : geo, pos = g.attributes.position, nor = g.attributes.normal, base = this.p.length / 3;
    const v = new THREE.Vector3(), nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
    const col = typeof color === 'function' ? null : new THREE.Color(color);
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      const c = col || new THREE.Color(color(v)); this.c.push(c.r, c.g, c.b); this.#w(v);
      v.fromBufferAttribute(nor, k); if (nm) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
    }
    const flip = m && m.determinant() < 0;
    const push = (a, b, c) => flip ? this.i.push(base + a, base + c, base + b) : this.i.push(base + a, base + b, base + c);
    if (g.index) for (let k = 0; k < g.index.count; k += 3) push(g.index.getX(k), g.index.getX(k + 1), g.index.getX(k + 2));
    else for (let k = 0; k < pos.count; k += 3) push(k, k + 1, k + 2);
    return this;
  }
  #w(v) {
    if (this.skin === null) return; const s = typeof this.skin === 'number' ? [[this.skin, 1]] : this.skin(v);
    for (let k = 0; k < 4; k++) { this.si.push(s[k] ? s[k][0] : 0); this.sw.push(s[k] ? s[k][1] : 0); }
  }
  // Loft: tube through rings {p:[x,y,z], r:[rx,rz]} with smooth normals and rounded, closed ends.
  loft(rings, color, seg = 12, opt = {}) {
    const pts = rings.map(r => new THREE.Vector3(...r.p)), P = [], N = [], I = [];
    const up = new THREE.Vector3(...(opt.side || [1, 0, 0]));
    const frames = pts.map((p, i) => { const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(); const b = new THREE.Vector3().crossVectors(t, up).normalize(); const a = new THREE.Vector3().crossVectors(b, t).normalize(); return { t, a, b }; });
    rings.forEach((r, i) => { const { a, b } = frames[i]; for (let k = 0; k <= seg; k++) { const th = k / seg * Math.PI * 2, c = Math.cos(th), s = Math.sin(th); P.push(pts[i].x + a.x * c * r.r[0] + b.x * s * r.r[1], pts[i].y + a.y * c * r.r[0] + b.y * s * r.r[1], pts[i].z + a.z * c * r.r[0] + b.z * s * r.r[1]); N.push(0, 0, 0); } });
    const w = seg + 1;
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) { const q = i * w + k; I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
    if (!opt.open) for (const [i, f] of [[0, 1], [rings.length - 1, 0]]) { const ci = P.length / 3; P.push(...pts[i].toArray()); N.push(0, 0, 0); for (let k = 0; k < seg; k++) { const q = i * w + k; f ? I.push(ci, q + 1, q) : I.push(ci, q, q + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const n = g.attributes.normal; // weld the seam
    for (let i = 0; i < rings.length; i++) { const a = i * w, b = a + seg; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
    return this.add(g, color, opt.m);
  }
  ball(p, r, color, seg = 14, rot) { const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...(Array.isArray(r) ? r : [r, r, r]))); return this.add(new THREE.SphereGeometry(1, seg, Math.max(6, seg * .7 | 0)), color, m); }
  box(p, s, color, rot) { const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...s)); return this.add(new THREE.BoxGeometry(1, 1, 1), color, m); }
  rod(a, b, r, color, seg = 6) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), new THREE.Vector3(1, 1, 1)); const [r0, r1] = Array.isArray(r) ? r : [r, r]; return this.add(new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1), color, m); }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3);
    if (this.si.length) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); f('skinWeight', this.sw, 4); }
    g.setIndex(this.i); return g;
  }
}
