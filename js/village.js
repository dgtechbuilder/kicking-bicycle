// The village: painted house fronts, café, road, cars, lamps, benches, goals.
import { THREE, U, rng, canvas, tex, Builder, clamp } from './core.js';
import { Foliage } from './nature.js';

const PX = 56;
const speck = (g, W, H, r, cols, n, s, a) => { for (let i = 0; i < n; i++) { g.globalAlpha = a * (.4 + r() * .6); g.fillStyle = cols[r() * cols.length | 0]; g.beginPath(); g.ellipse(r() * W, r() * H, s * (.3 + r()), s * (.15 + r() * .5), r() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; };

// Paints one façade twice: how it looks in light, and which parts glow at night.
function facade(w, h, o) {
  const W = w * PX | 0, H = h * PX | 0, r = rng(o.seed); let e;
  const c = canvas(W, H, g => { e = canvas(W, H, q => { q.fillStyle = '#000'; q.fillRect(0, 0, W, H); }); const q = e.getContext('2d');
    const wall = new THREE.Color(o.wall), sh = (k, hue = 0) => '#' + wall.clone().multiplyScalar(k).offsetHSL(hue, 0, 0).getHexString();
    const gr = g.createLinearGradient(0, 0, W * .5, H); gr.addColorStop(0, sh(1.12)); gr.addColorStop(1, sh(.86)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    speck(g, W, H, r, [sh(1.25), sh(.75), sh(.9, .02), sh(1.1, -.02)], 260, 34, .28); speck(g, W, H, r, [sh(.6), sh(1.35)], 380, 7, .22);
    const stone = (x, y, a, b) => { g.fillStyle = ['#c9b48f', '#b79f78', '#d6c3a0', '#a88f6c'][r() * 4 | 0]; g.fillRect(x, y, a, b); g.strokeStyle = 'rgba(70,45,30,.55)'; g.lineWidth = 1.6; g.strokeRect(x + .5, y + .5, a - 1, b - 1); };
    for (let y = 0; y < H; y += 17) for (const s of [0, 1]) { const a = 15 + ((y / 17 | 0) % 2) * 13; stone(s ? W - a : 0, y, a, 17); }
    if (o.shop) { const y0 = H - 2.75 * PX; g.fillStyle = '#5b3524'; g.fillRect(24, y0, W - 48, 2.75 * PX); const n = Math.round((w - 1) / 1.5), bw = (W - 60) / n;
      for (let i = 0; i < n; i++) { const x = 30 + i * bw + 5, a = bw - 10, door = i === (n >> 1); const gl = g.createLinearGradient(0, y0, 0, H); gl.addColorStop(0, '#7a3f1c'); gl.addColorStop(1, '#2d1a14'); g.fillStyle = gl; g.fillRect(x, y0 + 14, a, 2.75 * PX - (door ? 14 : 44)); q.fillStyle = '#ffb14a'; q.fillRect(x, y0 + 14, a, 2.75 * PX - (door ? 14 : 44));
        for (let k = 1; k < 4; k++) { const yy = y0 + 18 + k * 27; g.fillStyle = '#c0783a'; g.fillRect(x, yy, a, 3); q.fillStyle = '#5a2c0c'; q.fillRect(x, yy, a, 4); for (let b = 0; b < a / 7; b++) { const bh = 8 + r() * 11, bx = x + 2 + b * 7; g.fillStyle = ['#e9a13b', '#c94f2c', '#f3d08a', '#7d9a45', '#8a4a2a', '#f1bd5c'][r() * 6 | 0]; g.fillRect(bx, yy - bh, 5, bh); q.fillStyle = r() < .5 ? '#9c4a14' : '#ffd27a'; q.fillRect(bx, yy - bh, 5, bh); } }
        g.strokeStyle = '#3a2016'; g.lineWidth = 5; g.strokeRect(x, y0 + 14, a, 2.75 * PX - 14); if (door) { g.beginPath(); g.moveTo(x + a / 2, y0 + 14); g.lineTo(x + a / 2, H); g.stroke(); } g.fillStyle = 'rgba(255,240,200,.16)'; g.beginPath(); g.moveTo(x + 4, y0 + 90); g.lineTo(x + a * .6, y0 + 16); g.lineTo(x + a * .8, y0 + 16); g.lineTo(x + 4, y0 + 125); g.fill(); } }
    for (const [fx, fy, ww, hh] of o.win) { const x = fx * PX, y = H - fy * PX - hh * PX, a = ww * PX, b = hh * PX;
      g.fillStyle = '#d8c5a2'; g.fillRect(x - 7, y - 9, a + 14, b + 16); g.fillStyle = 'rgba(80,45,30,.45)'; g.fillRect(x - 7, y + b + 5, a + 14, 4);
      const gl = g.createLinearGradient(x, y, x + a, y + b); gl.addColorStop(0, '#2c4650'); gl.addColorStop(.5, '#16262e'); gl.addColorStop(1, '#40606a'); g.fillStyle = gl; g.fillRect(x, y, a, b);
      if (r() < .85) { const k = q.createLinearGradient(0, y, 0, y + b); k.addColorStop(0, '#ffc561'); k.addColorStop(1, '#f0892c'); q.fillStyle = k; q.fillRect(x, y, a, b); }
      for (const t of [g, q]) { t.strokeStyle = t === g ? '#efe2c4' : '#000'; t.lineWidth = 3.4; t.strokeRect(x + 1, y + 1, a - 2, b - 2); t.beginPath(); t.moveTo(x + a / 2, y); t.lineTo(x + a / 2, y + b); for (let k = 1; k < 3; k++) { t.moveTo(x, y + b * k / 3); t.lineTo(x + a, y + b * k / 3); } t.lineWidth = 2.6; t.stroke(); }
      const sw = a * .46; for (const s of [-1, 1]) { const X = s < 0 ? x - sw - 5 : x + a + 5; g.fillStyle = 'rgba(40,20,20,.35)'; g.fillRect(X + 4, y + 5, sw, b); g.fillStyle = o.shut || '#1f4a40'; g.fillRect(X, y - 2, sw, b + 4); g.fillStyle = 'rgba(120,190,150,.28)'; for (let k = 6; k < b - 4; k += 6) if (Math.abs(k - b / 2) > 5) g.fillRect(X + 4, y + k, sw - 8, 2); g.strokeStyle = 'rgba(8,24,24,.7)'; g.lineWidth = 2; g.strokeRect(X, y - 2, sw, b + 4); } }
    // late sun raking the wall through leaves, and grime at the foot
    for (let i = 0; i < 70; i++) { g.globalAlpha = .10; g.fillStyle = r() < .55 ? '#ffb45e' : '#5a2f3c'; const x = r() * W, y = r() * H * .75; g.beginPath(); g.ellipse(x, y, 10 + r() * 46, 5 + r() * 16, -.7, 0, 7); g.fill(); } g.globalAlpha = 1;
    const d = g.createLinearGradient(0, H * .8, 0, H); d.addColorStop(0, 'rgba(50,30,40,0)'); d.addColorStop(1, 'rgba(50,30,40,.4)'); g.fillStyle = d; g.fillRect(0, H * .8, W, H * .2); const t = g.createLinearGradient(0, 0, 0, 40); t.addColorStop(0, 'rgba(60,20,30,.6)'); t.addColorStop(1, 'rgba(60,20,30,0)'); g.fillStyle = t; g.fillRect(0, 0, W, 40);
  });
  return [tex(c), tex(e)];
}
let roofT; const roofTex = () => roofT ||= tex(canvas(256, 256, g => { const r = rng(4); g.fillStyle = '#c4532a'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 16; y++) for (let x = 0; x < 17; x++) { g.fillStyle = ['#e0703a', '#d2602f', '#b84a28', '#ea8648', '#c95630'][r() * 5 | 0]; const X = x * 16 - (y % 2) * 8, Y = y * 16; g.beginPath(); g.roundRect(X + 1, Y, 14, 17, [0, 0, 7, 7]); g.fill(); g.fillStyle = 'rgba(80,20,20,.35)'; g.fillRect(X, Y + 13, 16, 3); } }), true);
let awnT; const awnTex = () => awnT ||= tex(canvas(256, 64, g => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fbeedd' : '#d3342d'; g.fillRect(i * 32, 0, 32, 64); } const s = g.createLinearGradient(0, 0, 0, 64); s.addColorStop(0, 'rgba(70,20,40,.35)'); s.addColorStop(.5, 'rgba(70,20,40,0)'); g.fillStyle = s; g.fillRect(0, 0, 256, 64); }), true);

export const glows = []; // materials whose emissive follows the clock
const litMat = ({ glow, ...o }) => { const m = new THREE.MeshLambertMaterial(o); if (o.emissiveMap || o.emissive) { m.emissiveIntensity = 0; m.userData.glow = glow || 1; glows.push(m); } return m; };

function hipRoof(w, d, h, over) {
  const a = w / 2 + over, b = d / 2 + over, rx = Math.max(.05, w / 2 - d / 2), P = [], T = [], N = []; const tri = (...v) => { const [p, q, s] = v.map(t => new THREE.Vector3(...t)); const n = q.clone().sub(p).cross(s.clone().sub(p)).normalize(); for (const t of [p, q, s]) { P.push(t.x, t.y, t.z); N.push(n.x, n.y, n.z); T.push((Math.abs(n.z) > Math.abs(n.x) ? t.x : t.z) * .55, t.y * .9 + (Math.abs(n.z) > Math.abs(n.x) ? 0 : .3)); } };
  const A = [-a, 0, b], B = [a, 0, b], C = [a, 0, -b], D = [-a, 0, -b], R = [rx, h, 0], L = [-rx, h, 0]; tri(A, B, R); tri(A, R, L); tri(C, D, L); tri(C, L, R); tri(B, C, R); tri(D, A, L); const u = -.12; tri(A, D, C); tri(A, C, B);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); return g;
}
export function house(o, fol) { // o:{w,h,d,wall,seed,win,shop,ivy}
  const grp = new THREE.Group(), [m, e] = facade(o.w, o.h, o), wall = litMat({ map: m, emissiveMap: e, emissive: 0xffffff, glow: 1.5 });
  let side = wall; if (o.side) { const [a, b] = facade(o.d, o.h, { ...o, shop: o.sideShop, win: o.side, seed: o.seed + 9 }); side = litMat({ map: a, emissiveMap: b, emissive: 0xffffff, glow: 1.5 }); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(o.w, o.h, o.d), [side, side, wall, wall, wall, wall]); box.position.y = o.h / 2; grp.add(box);
  const roof = new THREE.Mesh(hipRoof(o.w, o.d, o.rh || Math.min(o.w, o.d) * .26, .45), new THREE.MeshLambertMaterial({ map: roofTex() })); roof.position.y = o.h; grp.add(roof);
  const b = new Builder(); b.box([0, o.h - .08, 0], [o.w + .5, .16, o.d + .5], '#8a4a33');
  for (const x of o.chim || [-.28]) { b.box([x * o.w, o.h + 1.2, -.3], [.55, 1.7, .5], '#cda27a'); b.box([x * o.w, o.h + 2.08, -.3], [.75, .14, .7], '#b2482a'); }
  if (o.shop) { b.box([0, 2.95, o.d / 2 + .06], [o.w - .5, .16, .16], '#7a3a26'); }
  for (const [x, y, w] of o.win) if (y > 2 && o.boxes) { b.box([x + w / 2 - o.w / 2, y - .12, o.d / 2 + .2], [w + .7, .22, .3], '#9c5a34'); }
  grp.add(new THREE.Mesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true })));
  if (o.shop) grp.add(awning(o.w - .1, [0, 2.95, o.d / 2 + .02]));
  if (o.sideShop) { const a = awning(o.d - .4, [0, 0, 0]); a.position.set(-o.w / 2 - .02, 2.95, 0); a.rotation.y = -Math.PI / 2; grp.add(a); }
  grp.position.set(o.x, o.y || 0, o.z); grp.rotation.y = o.ry || 0; grp.updateMatrixWorld();
  if (fol) { const at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(grp.matrixWorld);
    for (const [x, y, w] of o.win) if (y > 2 && o.boxes) { const p = at(x + w / 2 - o.w / 2, y + .1, o.d / 2 + .25); fol.blob(p.x, p.y, p.z, w * .55, .14, .16, 9, .17, '#5d8c33', 1).blob(p.x, p.y + .08, p.z + .05, w * .5, .12, .14, 6, .1, fol.r() < .5 ? '#ff6d62' : '#ffb03a', 1); }
    if (o.ivy) for (const [x, y, rx, ry] of o.ivy) { const p = at(x - o.w / 2, y, o.d / 2 + .06); fol.blob(p.x, p.y, p.z, rx, ry, .14, 26 * rx * ry + 10 | 0, .26, '#4d8230'); } }
  return grp;
}
function awning(w, p) { const g = new THREE.Group(), n = Math.max(1, Math.round(w / 2.4)), d = 1.35, drop = .75; const geo = new THREE.BufferGeometry(), P = [], T = [], I = []; P.push(-w / 2, 0, 0, w / 2, 0, 0, w / 2, -drop, d, -w / 2, -drop, d); T.push(0, 1, n, 1, n, .2, 0, .2); I.push(0, 2, 1, 0, 3, 2);
  const k = n * 8; for (let i = 0; i < k; i++) { const a = -w / 2 + w * i / k, b = a + w / k, q = P.length / 3; P.push(a, -drop, d, b, -drop, d, b, -drop - .16, d, (a + b) / 2, -drop - .27, d, a, -drop - .16, d); for (let j = 0; j < 5; j++) T.push((i + .5) / 8, .25); I.push(q, q + 4, q + 3, q, q + 3, q + 2, q, q + 2, q + 1); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); geo.setIndex(I); geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, litMat({ map: awnTex(), side: THREE.DoubleSide, emissive: 0x7a3216, glow: .55 }))); g.position.set(...p); return g; }

export function trunk(b, x, z, h, r, seed) { const q = rng(seed), top = [x + (q() - .5) * .8, h, z]; b.loft([{ p: [x, -.1, z], r: [r * 1.7, r * 1.6] }, { p: [x + .03, h * .12, z], r: [r * 1.1, r * 1.05] }, { p: [x + (top[0] - x) * .4, h * .5, z], r: [r * .88, r * .85] }, { p: top, r: [r * .7, r * .7] }], v => v.x < x ? '#8a5f3f' : '#4c3230', 9);
  for (let i = 0; i < 5; i++) { const a = i * 1.35 + q(), l = h * (.45 + q() * .3); b.rod([top[0], h * (.82 + q() * .15), z], [top[0] + Math.cos(a) * l, h + l * .75, z + Math.sin(a) * l * .7], [r * .5, r * .16], '#553a31', 6); } }

export function lamp(b, x, z, h = 3.4) { const c = '#1d3a3a'; b.rod([x, 0, z], [x, h, z], [.07, .045], c, 7); b.ball([x, .15, z], [.14, .2, .14], c, 8); b.box([x, h + .02, z], [.3, .06, .3], c); b.box([x, h + .52, z], [.4, .07, .4], c); b.ball([x, h + .6, z], [.12, .1, .12], c, 7); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.rod([x + i * .11, h, z + j * .11], [x + i * .17, h + .5, z + j * .17], .013, c, 4); }
let glowT; const glowTex = () => glowT ||= tex(canvas(128, 128, g => { const a = g.createRadialGradient(64, 64, 2, 64, 64, 64); a.addColorStop(0, 'rgba(255,236,170,1)'); a.addColorStop(.12, 'rgba(255,205,105,.75)'); a.addColorStop(.4, 'rgba(255,160,60,.22)'); a.addColorStop(1, 'rgba(255,130,40,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); }));
export const halos = [];
export function lampLights(list) { const g = new THREE.Group(), gl = new Builder(); for (const [x, y, z] of list) { gl.box([x, y, z], [.24, .4, .24], '#fff3cf'); const m = new THREE.SpriteMaterial({ map: glowTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }); halos.push(m); const s = new THREE.Sprite(m); s.position.set(x, y, z); s.scale.setScalar(3.4); g.add(s); }
  g.add(new THREE.Mesh(gl.geometry(), litMat({ vertexColors: true, emissive: 0xffc65c, glow: 2.4 }))); return g; }

export function bench(b, x, z, ry = 0) { const c = Math.cos(ry), s = Math.sin(ry), at = (a, y, d) => [x + a * c + d * s, y, z - a * s + d * c]; for (let i = 0; i < 3; i++) b.box(at(0, .45, -.14 + i * .15), [1.7, .05, .12], '#b0532f', [0, ry, 0]); for (let i = 0; i < 3; i++) b.box(at(0, .6 + i * .15, -.26 - i * .03), [1.7, .11, .04], '#c0603a', [0, ry, 0]); for (const a of [-.7, .7]) { b.box(at(a, .22, 0), [.06, .44, .42], '#28393c', [0, ry, 0]); b.box(at(a, .68, -.28), [.05, .5, .05], '#28393c', [0, ry, 0]); } }

export function car(color) { const b = new Builder(), k = [['#20262e', 1]]; const side = (pts, w, col, bev) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new THREE.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 3, steps: 1 }); g.translate(0, 0, -w / 2 + bev); b.add(g, col); };
  side([[-1.95, .38], [1.95, .38], [2, .78], [1.15, .92], [-1.95, .95]], 1.55, color, .07); side([[-1.85, .95], [1.0, .92], [.45, 1.42], [-1.6, 1.45]], 1.36, '#24343f', .06); side([[-1.62, 1.44], [.45, 1.42], [.38, 1.5], [-1.55, 1.52]], 1.4, color, .04);
  for (const x of [-1.62, -.55, .1]) for (const s of [-1, 1]) b.box([x, 1.18, s * .69], [.09, .5, .05], color); for (const x of [-1.25, 1.25]) for (const s of [-1, 1]) { const m = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, .34, s * .7); b.add(new THREE.CylinderGeometry(.34, .34, .2, 16), '#1b1d22', m); b.add(new THREE.CylinderGeometry(.18, .18, .22, 12), '#c9c9c4', m); }
  for (const s of [-1, 1]) { b.box([2.03, .68, s * .55], [.06, .16, .26], '#fff2bd'); b.box([-1.99, .7, s * .6], [.05, .2, .2], '#e2322a'); } b.box([2.03, .45, 0], [.12, .1, 1.5], '#d9dadb'); b.box([-2, .45, 0], [.12, .1, 1.5], '#d9dadb');
  return new THREE.Mesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true })); }

// ---- goal -------------------------------------------------------------------
let netT; const netTex = () => netT ||= (() => { const t = tex(canvas(64, 64, g => { g.strokeStyle = '#ffffff'; g.lineWidth = 6.5; g.strokeRect(0, 0, 64, 64); }), true); return t; })();
export function goal(sign, PITCH) {
  const { goalW: w, goalH: h } = PITCH, grp = new THREE.Group(), b = new Builder(), c = '#efeadb', r = .065, dT = .75, dB = 1.65;
  b.rod([0, 0, -w], [0, h + r, -w], r, c, 10).rod([0, 0, w], [0, h + r, w], r, c, 10).rod([0, h, -w - r], [0, h, w + r], r, c, 10);
  for (const s of [-w, w]) b.rod([dT, h, s], [dB, .02, s], .03, '#cfcabb', 6).rod([0, h, s], [dT, h, s], .03, '#cfcabb', 6).rod([0, .03, s], [dB, .03, s], .03, '#cfcabb', 6); b.rod([dT, h, -w], [dT, h, w], .03, '#cfcabb', 6).rod([dB, .03, -w], [dB, .03, w], .03, '#cfcabb', 6);
  grp.add(new THREE.Mesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true })));
  const P = [], T = [], I = [], seg = 10; const quad = (a, q, e, d, u, v) => { const k = P.length / 3; for (let i = 0; i <= seg; i++) for (let j = 0; j <= seg; j++) { const s = i / seg, t = j / seg; for (let n = 0; n < 3; n++) P.push((a[n] * (1 - s) + q[n] * s) * (1 - t) + (d[n] * (1 - s) + e[n] * s) * t); T.push(s * u, t * v); } for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) { const z = k + i * (seg + 1) + j; I.push(z, z + 1, z + seg + 1, z + 1, z + seg + 2, z + seg + 1); } };
  const c5 = 6; quad([dT, h, -w], [dT, h, w], [dB, 0, w], [dB, 0, -w], 2 * w * c5, h * c5 * 1.1); quad([0, h, -w], [0, h, w], [dT, h, w], [dT, h, -w], 2 * w * c5, dT * c5); for (const s of [-w, w]) quad([0, h, s], [dT, h, s], [dB, 0, s], [0, 0, s], 1.2 * c5, h * c5);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals();
  const bulge = { value: new THREE.Vector4(0, 0, 0, 0) }; const m = new THREE.MeshBasicMaterial({ map: netTex(), transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: .8 }); m.userData.day = new THREE.Color('#fffdf0'); m.userData.night = new THREE.Color('#6b78b5');
  m.onBeforeCompile = s => { s.uniforms.uB = bulge; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uB;').replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.x+=uB.w*exp(-dot(position.yz-uB.yz,position.yz-uB.yz)*1.6)*step(.3,position.x);'); };
  grp.add(new THREE.Mesh(g, m)); grp.position.x = sign * PITCH.L; if (sign < 0) grp.scale.x = -1; grp.userData.bulge = bulge.value; grp.userData.net = m; return grp;
}

export const paving = (() => { let t; return () => t ||= tex(canvas(512, 512, g => { const r = rng(8); g.fillStyle = '#8f7461'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { g.fillStyle = ['#c9a488', '#bd967c', '#d3b094', '#b48c76', '#c79f8b'][r() * 5 | 0]; g.beginPath(); g.roundRect(x * 128 + (y % 2) * 64 + 2, y * 64 + 2, 124, 60, 5); g.fill(); } speck(g, 512, 512, r, ['#e6c8a8', '#8d6a62', '#a57e6a'], 700, 12, .22); }), true); })();
export const cobble = (() => { let t; return () => t ||= tex(canvas(512, 512, g => { const r = rng(18); g.fillStyle = '#d3a87d'; g.fillRect(0, 0, 512, 512); speck(g, 512, 512, r, ['#e9c496', '#b98a69', '#c89b74', '#efd3a8', '#a87a62'], 1500, 26, .3); }), true); })();

// ---- the village behind the pitch --------------------------------------------
export function makeVillage() {
  const root = new THREE.Group(), fol = new Foliage(2), far = new Foliage(8), b = new Builder(), q = rng(31);
  const flat = (w, d, x, y, z, t, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t })); const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 3.2, u.getY(i) * d / 3.2); m.position.set(x, y, z); m.rotation.x = rx || 0; m.rotation.y = ry || 0; root.add(m); return m; };
  flat(130, 3, 0, .02, -15.2, paving()); flat(130, 8, 0, .01, -20.6, cobble()); const up = .13; flat(6.2, 46, -5, 2.98, -45.5, cobble(), up); // street and hill road
  root.add(...[[8.2, 7.6, 7.6, '#e08a52', { shop: 1, sideShop: 1, boxes: 1, seed: 1, win: [[1.1, 3.7, 1.0, 1.7], [3.6, 3.7, 1.0, 1.7], [6.0, 3.7, 1.0, 1.7], [8.3, 3.7, 1.0, 1.7]], side: [[1.1, 3.7, 1, 1.7], [3.4, 3.7, 1, 1.7], [5.6, 3.7, 1, 1.7]], w: 10.4, chim: [-.36, .36], ivy: [[10.0, 3.2, .7, 1.7], [.4, 2.2, .35, 1.6]], rh: 1.8 }],
    [-14.6, 5.6, 6, '#f0cf7d', { seed: 2, w: 8, win: [[1.1, .9, .9, 1.4], [3.4, .9, .9, 1.4], [5.8, .9, .9, 1.4], [1.1, 3.3, .9, 1.4], [3.4, 3.3, .9, 1.4], [5.8, 3.3, .9, 1.4]], ivy: [[7.4, 2, .6, 2]] }],
    [20.6, 6, 6, '#f2d792', { seed: 3, w: 9, shut: '#2c4b57', win: [[1.2, .9, .9, 1.4], [3.8, .9, .9, 1.4], [6.4, .9, .9, 1.4], [1.2, 3.5, .9, 1.5], [3.8, 3.5, .9, 1.5], [6.4, 3.5, .9, 1.5]], boxes: 1, chim: [.2] }],
    [31.5, 7, 6, '#e9ddc0', { seed: 4, w: 9.5, win: [[1.2, .9, .9, 1.4], [4, .9, .9, 1.4], [7, .9, .9, 1.4], [1.2, 4, .9, 1.5], [4, 4, .9, 1.5], [7, 4, .9, 1.5]], ivy: [[.8, 3, .7, 2.6]] }],
    [-25.4, 6.6, 6, '#e8a466', { seed: 6, w: 9.4, win: [[1.2, .9, .9, 1.4], [4, .9, .9, 1.4], [7, .9, .9, 1.4], [1.2, 3.8, .9, 1.5], [4, 3.8, .9, 1.5], [7, 3.8, .9, 1.5]], boxes: 1 }],
    [-36.5, 5.4, 6, '#efe0bd', { seed: 7, w: 9, win: [[1.2, .9, .9, 1.4], [4, .9, .9, 1.4], [7, .9, .9, 1.4], [1.2, 3.2, .9, 1.4], [4, 3.2, .9, 1.4], [7, 3.2, .9, 1.4]] }],
    [42.5, 5.8, 6, '#e7a873', { seed: 14, w: 9.4, win: [[1.2, .9, .9, 1.4], [4, .9, .9, 1.4], [7, .9, .9, 1.4], [1.2, 3.4, .9, 1.4], [4, 3.4, .9, 1.4], [7, 3.4, .9, 1.4]] }]].map(([x, h, d, wall, o]) => house({ x, z: -24.4 - d / 2, h: h * .9, d, wall, ...o }, fol)));
  // hillside houses
  for (const [x, y, z, w, h, wall, seed, ry] of [[2.4, 2.6, -43, 7.5, 6.4, '#efc774', 21, -.12], [-12.6, 2.4, -41, 7, 4.6, '#f0dba8', 22, .15], [4.6, 5.6, -58, 8, 6, '#e6935c', 23, -.2], [-15, 5, -57, 8, 5, '#edbf76', 24, .2], [16, 5.2, -52, 10, 5, '#ead9b4', 25, 0], [-27, 4, -48, 9, 5, '#e8b07a', 26, .1], [30, 6, -56, 9, 6, '#ecd1a0', 27, 0]]) root.add(house({ x, y: y * .62 - .2, z, w, h: h * .92, d: 6, wall, seed, ry, win: [[1, .9, .8, 1.2], [w / 2 - .4, .9, .8, 1.2], [w - 1.8, .9, .8, 1.2], [1, h - 2.1, .8, 1.3], [w / 2 - .4, h - 2.1, .8, 1.3], [w - 1.8, h - 2.1, .8, 1.3]] }, null));
  b.box([22, 8, -78], [9, 12, 8], '#c7c3b6').box([22, 14.4, -78], [10, .8, 9], '#a9a69c').box([-34, 8, -84], [4, 18, 4], '#d5cbb8');
  // embankment walls along the hill road, slopes of trees beyond
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -24.5 - i * 5; b.box([-5 + s * 3.4, (-z - 22.6) * up + .45, z], [.4, 1.3, 5.1], i % 2 ? '#d8c39b' : '#cbb48b', [up, 0, 0]); }
  const hill = new THREE.Mesh(new THREE.PlaneGeometry(190, 70, 1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4f7d3a' })); hill.position.set(0, 3.4, -61); hill.rotation.x = .135; root.add(hill);
  for (let i = 0; i < 70; i++) { const x = (q() - .5) * 150, z = -36 - q() * 58; if (Math.abs(x + 5) < 5.5 && z > -72) continue; const y = (-z - 28) * .128 + .4; far.blob(x, y + 1.2, z, 3.4, 2.6, 2.6, 20, 1.5, ['#4f8a35', '#5f9a3a', '#3f7a44'][i % 3]); }
  for (let i = 0; i < 26; i++) { const x = -90 + i * 7.4; far.blob(x, 7 + Math.sin(i * 1.3) * 2.6, -96, 8, 4 + q() * 3, 4, 26, 3.6, '#4a7f5c'); }
  for (const [x, z, h] of [[-9.8, -31, 8], [-19.8, -30, 9], [14.8, -31, 9], [-8.4, -34, 7], [26, -31, 9.4], [-31, -30, 9]]) { for (let k = 0; k < 6; k++) fol.blob(x, 1 + k * h / 6, z, .85 - k * .1, h / 9, .8 - k * .1, 16, .6, '#3f7a3c'); }
  // trees along the green
  const trees = [[-20.5, -13.2, 3.1, 3.4, '#6f9f2f'], [-9.4, -14.2, 2.5, 2.7, '#7bab34'], [-1.2, -14.5, 2.1, 1.9, '#86b238'], [15.6, -12.8, 3.6, 4.0, '#6d9e30'], [25.8, -13.6, 3, 3.1, '#7aa833'], [-29.5, -13.4, 2.9, 3.2, '#d08a2c'], [35.2, -13.2, 3.1, 3.4, '#82ad36'], [-38.5, -13, 3, 3.4, '#6f9f2f'], [30.6, -14.6, 2.1, 2, '#c98f30']];
  trees.forEach(([x, z, h, R, c], i) => { trunk(b, x, z, h, R * .1 + .05, i + 3); fol.crown(x, h + R * .55, z, R, c, R > 3 ? 1.25 : 1); });
  for (let x = -40; x < 42; x += 1.5) { if (q() < .22) continue; const z = -13.1 + q() * .5, c = ['#5f9632', '#4f8a34', '#74a436'][q() * 3 | 0]; fol.blob(x, .18, z, .75, .34 + q() * .16, .42, 12, .3, c, 1); if (q() < .6) fol.blob(x, .42, z + .15, .6, .2, .34, 8, .1, ['#ff8fae', '#fff2f2', '#ffd24a', '#e65a5a'][q() * 4 | 0], 1); }
  for (const x of [-33, -23.5, -17, -6.2, 3.4, 11.4, 22, 29.6]) bench(b, x, -14.4);
  const lights = []; for (const x of [-34, -24.6, -12.4, -3.1, 5.2, 13.2, 23.4, 33]) { lamp(b, x, -13.9); lights.push([x, 3.66, -13.9]); } for (const x of [4.6, 7.4, 9.2, 12]) lights.push([x, 2.55, -23.9]); root.add(lampLights(lights));
  // café terrace
  for (const x of [3.8, 5.8, 10.6, 12.6]) { const z = -22.3; b.rod([x, 0, z], [x, .72, z], .035, '#2c3b3b').add(new THREE.CylinderGeometry(.42, .42, .05, 16), '#d7b98c', new THREE.Matrix4().setPosition(x, .74, z)); for (const s of [-1, 1]) { b.box([x + s * .68, .44, z], [.4, .05, .4], '#b8452f'); b.box([x + s * .87, .72, z], [.05, .55, .4], '#b8452f'); for (const k of [-.16, .16]) b.rod([x + s * .68 + k, 0, z + k], [x + s * .68 + k, .44, z + k], .02, '#2c3b3b', 4); } }
  for (const [x, z] of [[3, -23.6], [7.9, -23.6], [13.2, -23.5]]) { b.loft([{ p: [x, 0, z], r: [.2, .2] }, { p: [x, .5, z], r: [.3, .3] }], '#b5613c', 10); fol.blob(x, .95, z, .4, .5, .4, 16, .34, '#4f8a34'); }
  b.box([6.9, .5, -21.2], [.6, 1, .06], '#2b3532', [-.2, 0, 0]);
  // poles and wires
  const wires = [], pole = (x, z, y = 0, h = 8) => { b.rod([x, y, z], [x, y + h, z], [.13, .09], '#4a3430', 7).box([x, y + h - .5, z], [2, .12, .12], '#4a3430').box([x, y + h - 1.1, z], [1.5, .1, .1], '#4a3430').box([x + .22, y + h - 1.7, z], [.3, .6, .3], '#6d6a68'); return [x, y + h, z]; };
  const ps = [pole(-36, -16.6), pole(-22.5, -16.6), pole(-7.9, -16.8), pole(16.9, -16.6), pole(37, -16.6)], hp = [pole(-9.1, -30, .8, 7), pole(-9.1, -44, 2.6, 6.6)];
  const wire = (a, c, dy, dx) => { const n = 14, pr = []; for (let i = 0; i <= n; i++) { const t = i / n; pr.push(lerp3(a[0] + dx, c[0] + dx, t), lerp3(a[1] + dy, c[1] + dy, t) - Math.sin(t * Math.PI) * .75, lerp3(a[2], c[2], t)); if (i) wires.push(...pr.slice(-6)); } }, lerp3 = (x, y, t) => x + (y - x) * t;
  for (let i = 1; i < ps.length; i++) for (const [dy, dx] of [[-.4, -.9], [-.4, .9], [-1, -.6], [-1.05, .6]]) wire(ps[i - 1], ps[i], dy, dx); for (const [dy, dx] of [[-.4, -.8], [-.4, .8], [-1, .5]]) { wire(ps[2], hp[0], dy, dx); wire(hp[0], hp[1], dy, dx); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)); root.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#2b2433' })));
  // belongings behind the goals and along the touchline
  for (const s of [-1, 1]) { b.ball([s * 28.6, .17, -1.2], [.26, .17, .2], '#d9402f', 10).ball([s * 28.9, .16, .3], [.24, .17, .22], '#1c8d8a', 10).ball([s * 28.4, .18, 1.5], [.2, .2, .17], '#e8a02c', 10); }
  root.add(new THREE.Mesh(b.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true })));
  const cars = [car('#c8472d'), car('#2f7f86'), car('#3a5f8f'), car('#e6b84a')]; cars[0].position.set(1.2, 0, -17.9); cars[3].position.set(-28, 0, -17.8); cars[2].position.set(-4.2, 2.28, -40); cars[2].rotation.set(0, Math.PI / 2, -.13, 'YXZ'); cars[1].userData.drive = 1; cars[1].position.set(-50, 0, -20.6); root.add(...cars);
  root.add(far.mesh({ haze: 1.25 }), fol.mesh()); root.userData.cars = cars; return root;
}
