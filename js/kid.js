// The kids: one skinned, ink-outlined toon mesh each, posed by plain functions of time.
import { THREE, U, rng, canvas, tex, Builder, clamp, lerp, smooth } from './core.js';

// joints in the rest pose (metres, facing +z; the kid's left is +x)
const J = { hips: [0, .66, 0], spine: [0, .80, 0], head: [0, 1.10, 0], armL: [.15, 1.03, 0], foreL: [.20, .84, 0], armR: [-.15, 1.03, 0], foreR: [-.20, .84, 0], thighL: [.078, .65, 0], shinL: [.085, .36, 0], footL: [.088, .08, 0], thighR: [-.078, .65, 0], shinR: [-.085, .36, 0], footR: [-.088, .08, 0], tail1: [0, 1.36, -.15], tail2: [0, 1.32, -.32] };
const PARENT = { hips: null, spine: 'hips', head: 'spine', armL: 'spine', foreL: 'armL', armR: 'spine', foreR: 'armR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR', tail1: 'head', tail2: 'tail1' };
const NAMES = Object.keys(J), ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));

const grad = (() => { const t = new THREE.DataTexture(new Uint8Array([105, 105, 175, 255, 255, 255]), 6, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
toon.onBeforeCompile = s => { s.uniforms.uNight = U.uNight; s.uniforms.uFlat = flat; s.uniforms.uSun = U.uSun; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight,uFlat; uniform vec3 uSun;').replace('#include <opaque_fragment>', `float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); rim*=smoothstep(-.1,.6,normal.y*.5+normal.x*-.6+.2); outgoingLight+=diffuseColor.rgb*step(.32,rim)*mix(vec3(.55,.42,.22),vec3(.35,.55,.8),uNight);\nif(uFlat>.5){ vec3 sd=normalize((viewMatrix*vec4(uSun,0.)).xyz); float lit=smoothstep(-.02,.03,dot(normal,sd)+.12); outgoingLight=diffuseColor.rgb*mix(mix(vec3(.60,.50,.70),vec3(1.06,1.02,.93),lit),mix(vec3(.26,.27,.52),vec3(.60,.62,.92),lit),uNight); }\n#include <opaque_fragment>`); };
// Flat cut-out colouring for the 2D version: two hard tones and a heavier pen line.
const flat = { value: 0 }; export const setFlat = f => { flat.value = f ? 1 : 0; };
const ink = new THREE.MeshBasicMaterial({ color: '#2a1522', side: THREE.BackSide });
ink.onBeforeCompile = s => { s.uniforms.uFlat = flat; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uFlat;').replace('#include <begin_vertex>', 'vec3 transformed=position+normalize(normal)*(.0085+uFlat*.0045);'); };

export const LOOKS = {
  hero: { hair: 'spiky', hc: '#2b1c22', skin: '#e9a878', shirt: '#17837f', shorts: '#b89b78', shoe: '#f4efe4', eye: '#6b3a1e' },
  june: { hair: 'pony', hc: '#eec36a', skin: '#f6bd94', shirt: '#1f9a92', shorts: '#1e3350', shoe: '#e4502e', eye: '#2f84b5', band: '#19a79b' },
  mai: { hair: 'long', hc: '#5a2430', skin: '#dc9a6d', shirt: '#17837f', shorts: '#d8cdb8', shoe: '#2aa3a0', eye: '#4d2b1c' },
  ollie: { hair: 'messy', hc: '#b8481f', skin: '#f3b58c', shirt: '#ea6a2c', shorts: '#d9c7a6', shoe: '#c93a2a', eye: '#3f7a4a' },
  zuri: { hair: 'puffs', hc: '#2c1518', skin: '#93573a', shirt: '#dd3f31', shorts: '#23304f', shoe: '#f4efe4', eye: '#3a1d14', band: '#ffcf3a' },
  tom: { hair: 'messy', hc: '#7a4526', skin: '#e8ab80', shirt: '#e8552b', shorts: '#8e7a62', shoe: '#2d3b57', eye: '#4a2f1c' },
  keepT: { hair: 'short', hc: '#1f1a26', skin: '#c98a5e', shirt: '#c9ccc4', shorts: '#2a3148', shoe: '#1f2433', eye: '#3a2218', glove: '#28a79c' },
  keepO: { hair: 'spiky', hc: '#30201f', skin: '#dd9c6c', shirt: '#e0b32a', shorts: '#2a3148', shoe: '#c93a2a', eye: '#3a2218', glove: '#e25a2a' },
  title: { hair: 'pony', hc: '#f0c679', skin: '#f8c096', shirt: '#f1e6d6', shorts: '#125a5c', shoe: '#e4502e', eye: '#2f9ac5', band: '#19a79b' },
  ginger: { hair: 'messy', hc: '#c5491d', skin: '#f3b58c', shirt: '#d8402f', shorts: '#cbb08a', shoe: '#e23f2c', eye: '#3f7a4a', bag: '#1f8f83', trim: '#f4e9d8' },
  walker: { hair: 'spiky', hc: '#241a24', skin: '#e2a077', shirt: '#f3eee2', shorts: '#2a4a72', shoe: '#e8e3d6', eye: '#3a2218', bag: '#d0342c' },
  rider: { hair: 'pony', hc: '#5b2a22', skin: '#a8653f', shirt: '#f0b52c', shorts: '#2f5878', shoe: '#e4502e', eye: '#3a2218', bag: '#5a55b8', band: '#ffd23a' },
};

let shapes = {};
function buildGeometry(k) {
  const L = LOOKS[k], b = new Builder(), r = rng(k.length * 77 + k.charCodeAt(0)), S = '#f4f1e6';
  const blend = (lo, hi, y, w) => v => { const t = clamp((v.y - (y - w)) / (2 * w)); return [[ID[hi], t], [ID[lo], 1 - t]]; };
  // torso and shirt
  b.skin = blend('hips', 'spine', .77, .09);
  b.loft([{ p: [0, .592, 0], r: [.171, .126] }, { p: [0, .65, 0], r: [.163, .12] }, { p: [0, .76, 0], r: [.128, .098] }, { p: [0, .88, .004], r: [.132, .1] }, { p: [0, .97, .002], r: [.142, .1] }, { p: [0, 1.035, -.004], r: [.132, .088] }, { p: [0, 1.075, -.008], r: [.08, .066] }, { p: [0, 1.09, -.008], r: [.055, .052] }], L.shirt, 18);
  b.skin = ID.spine; b.loft([{ p: [0, 1.07, -.006], r: [.063, .058] }, { p: [0, 1.097, -.004], r: [.06, .056] }], L.trim || new THREE.Color(L.shirt).multiplyScalar(.72), 14);
  b.skin = v => { const t = clamp((v.y - 1.07) / .06); return [[ID.head, t], [ID.spine, 1 - t]]; }; b.loft([{ p: [0, 1.04, -.004], r: [.046, .046] }, { p: [0, 1.16, .002], r: [.043, .045] }], L.skin, 12);
  // shorts, legs, socks, shoes
  b.skin = ID.hips; b.loft([{ p: [0, .575, 0], r: [.10, .08] }, { p: [0, .62, 0], r: [.14, .105] }, { p: [0, .70, 0], r: [.136, .102] }], L.shorts, 16);
  for (const s of [1, -1]) { const e = s > 0 ? 'L' : 'R', T = 'thigh' + e, N = 'shin' + e, F = 'foot' + e;
    b.skin = v => { const t = clamp((v.y - .56) / .14); return [[ID.hips, t * .6], [ID[T], 1 - t * .6]]; };
    b.loft([{ p: [s * .092, .405, 0], r: [.083, .086] }, { p: [s * .09, .425, 0], r: [.086, .09] }, { p: [s * .080, .53, 0], r: [.078, .09] }, { p: [s * .062, .64, 0], r: [.062, .084] }], L.shorts, 14);
    b.skin = blend(N, T, .36, .07);
    b.loft([{ p: [s * .087, .07, 0], r: [.030, .034] }, { p: [s * .087, .14, -.004], r: [.036, .040] }, { p: [s * .086, .24, -.012], r: [.047, .052] }, { p: [s * .085, .31, -.004], r: [.044, .047] }, { p: [s * .085, .36, .006], r: [.046, .049] }, { p: [s * .083, .43, 0], r: [.055, .057] }, { p: [s * .08, .56, 0], r: [.066, .068] }], L.skin, 12);
    b.skin = ID[N]; b.loft([{ p: [s * .087, .08, 0], r: [.037, .042] }, { p: [s * .087, .155, -.004], r: [.042, .046] }, { p: [s * .087, .17, -.004], r: [.042, .046] }], S, 12);
    b.skin = ID[F]; const sx = s * .09; b.loft([{ p: [sx, .045, -.062], r: [.030, .034] }, { p: [sx, .052, -.035], r: [.043, .046] }, { p: [sx, .056, .02], r: [.046, .048] }, { p: [sx, .045, .075], r: [.048, .036] }, { p: [sx, .038, .115], r: [.043, .028] }, { p: [sx, .034, .138], r: [.024, .017] }], L.shoe, 12, { side: [1, 0, 0] });
    b.loft([{ p: [sx, .012, -.075], r: [.032, .013] }, { p: [sx, .012, -.03], r: [.045, .015] }, { p: [sx, .012, .07], r: [.051, .015] }, { p: [sx, .014, .125], r: [.044, .015] }, { p: [sx, .016, .15], r: [.022, .012] }], '#fbf7ec', 12, { side: [1, 0, 0] }); b.ball([sx, .092, .03], [.022, .012, .036], '#fbf7ec', 8, [.45, 0, 0]);
    // arms
    const A = 'arm' + e, E = 'fore' + e;
    b.skin = v => { const t = clamp((v.y - .985) / .09) * clamp(1.6 - Math.abs(v.x) / .12); return [[ID.spine, t], [ID[A], 1 - t]]; };
    b.loft([{ p: [s * .194, .885, 0], r: [.050, .054] }, { p: [s * .188, .905, 0], r: [.052, .056] }, { p: [s * .165, .99, 0], r: [.053, .057] }, { p: [s * .135, 1.04, -.002], r: [.05, .056] }, { p: [s * .10, 1.058, -.004], r: [.036, .046] }], L.shirt, 12);
    if (L.trim) b.loft([{ p: [s * .195, .88, 0], r: [.052, .056] }, { p: [s * .19, .9, 0], r: [.0535, .0575] }], L.trim, 12);
    b.skin = blend(E, A, .84, .055);
    b.loft([{ p: [s * .232, .665, .004], r: [.021, .025] }, { p: [s * .226, .70, .004], r: [.024, .028] }, { p: [s * .212, .775, 0], r: [.032, .034] }, { p: [s * .20, .84, 0], r: [.031, .033] }, { p: [s * .188, .92, 0], r: [.035, .037] }], L.skin, 10);
    b.skin = ID[E]; const H = L.glove || L.skin, hx = s * .238, g = L.glove ? 1.35 : 1; b.ball([hx, .632, .004], [.022 * g, .036 * g, .031 * g], H, 10); for (let f = 0; f < 4; f++) b.loft([{ p: [hx, .612, .026 - f * .015], r: [.0085 * g, .0085 * g] }, { p: [hx + s * .003, .585, .029 - f * .017], r: [.008 * g, .008 * g] }, { p: [hx - s * .005, .567 + Math.abs(f - 1.5) * .004, .028 - f * .016], r: [.006 * g, .006 * g] }], H, 6); b.loft([{ p: [hx, .645, .026], r: [.009 * g, .009 * g] }, { p: [hx - s * .004, .618, .045], r: [.0085 * g, .0085 * g] }, { p: [hx - s * .006, .602, .047], r: [.006, .006] }], H, 6);
  }
  // head: a sphere pulled into a cheek-and-chin shape
  b.skin = ID.head; const hs = new THREE.SphereGeometry(1, 28, 20), hp = hs.attributes.position; for (let i = 0; i < hp.count; i++) { let x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i); const j = clamp(-y); x *= 1 - j * j * .38; z = z * (1 - j * j * .18) + j * .1; if (y < 0) y *= .98; hp.setXYZ(i, x * .136, y * .158, z * .142); } hs.computeVertexNormals(); b.add(hs, L.skin, new THREE.Matrix4().setPosition(0, 1.262, .008));
  for (const s of [1, -1]) b.ball([s * .137, 1.243, -.004], [.014, .031, .022], L.skin, 10, [0, 0, s * -.15]); b.ball([0, 1.232, .152], [.010, .011, .012], L.skin, 8);
  hair(b, L, r);
  if (L.bag) backpack(b, L);
  const geo = b.geometry(); return geo;
}
function hair(b, L, r) {
  const c = new THREE.Color(L.hc), dk = c.clone().multiplyScalar(.72), lt = c.clone().lerp(new THREE.Color('#ffdfa8'), .16), C = [0, 1.275, -.004]; b.skin = ID.head;
  // scalp cap, cut away around the face
  const cap = new THREE.SphereGeometry(1, 26, 16), p = cap.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const low = z > .15 ? .42 : z > -.25 ? -.05 + (.15 - z) * -.4 : -.62; if (y < low) { const s = Math.sqrt(Math.max(0.0001, (1 - low * low) / Math.max(1e-4, 1 - y * y))); x *= s * .93; z *= s * .93; y = low; } p.setXYZ(i, x * .149, y * .162, z * .157); } cap.computeVertexNormals(); b.add(cap, c, new THREE.Matrix4().setPosition(...C));
  // a lock is a tapered, curved loft growing from the scalp
  const lock = (yaw, pit, len, w, curl, col, droop = 0) => { const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)), o = new THREE.Vector3(C[0] + d.x * .128, C[1] + d.y * .142, C[2] + d.z * .134), t = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), R = []; for (let i = 0; i < 5; i++) { const u = i / 4; const q = o.clone().addScaledVector(d, len * u * (1 - droop * u * .7)).addScaledVector(t, curl * u * u * len); q.y -= droop * u * u * len; const k = w * (1 - u * u * .96); R.push({ p: q.toArray(), r: [k, k * .62] }); } b.loft(R, col, 7, { side: [t.x, t.y + .01, t.z] }); };
  const many = (n, f) => { for (let i = 0; i < n; i++) f(i, i / n); };
  if (L.hair === 'spiky' || L.hair === 'short') { const k = L.hair === 'short' ? .45 : 1; many(46, i => { const yaw = i * 2.4, pit = 1.45 - Math.sqrt(i / 46) * 1.55; if (Math.cos(yaw) > .35 && pit < .5) return; lock(yaw, Math.max(pit, -.35), (.075 + r() * .06) * k + .012, .034, (r() - .3) * .9, i % 3 ? c : i % 2 ? lt : dk, pit < .4 ? .5 : -.1); }); many(7, i => lock((i - 3) * .27, .62, .085 * k + .03, .027, (i % 2 ? .6 : -.4), i % 2 ? c : lt, 1.15)); }
  if (L.hair === 'messy') { many(54, i => { const yaw = i * 2.4, pit = 1.45 - Math.sqrt(i / 54) * 1.9; if (Math.cos(yaw) > .3 && pit < .5) return; lock(yaw, Math.max(pit, -.6), .07 + r() * .05, .037, (r() - .5) * 2.2, i % 3 ? c : i % 2 ? lt : dk, .55); }); many(8, i => lock((i - 3.5) * .27, .66, .10, .028, .7, i % 2 ? c : lt, 1.2)); }
  if (['pony', 'long', 'puffs'].includes(L.hair)) { many(9, i => lock((i - 4) * .26, .66, .10 + Math.abs(i - 4) * .012, .027, (i - 4) * .22, i % 2 ? c : lt, 1.25)); for (const s of [1, -1]) many(2, i => lock(s * (1.22 + i * .16), .14 - i * .1, .085, .019, s * .1, i % 2 ? c : lt, 1.3)); many(14, i => lock(Math.PI + (i - 6.5) * .22, .35 - (i % 3) * .22, .05, .036, 0, i % 2 ? c : dk, .9)); }
  if (L.hair === 'pony') { b.skin = ID.head; b.ball([0, 1.375, -.135], [.043, .043, .034], L.band, 12, [-.6, 0, 0]); b.skin = v => { const t = clamp((-.2 - v.z) / .16); return [[ID.tail2, t], [ID.tail1, 1 - t]]; };
    many(11, i => { const a = i / 11 * 6.283, q = i % 4 === 0 ? .4 : 1, ex = Math.cos(a) * .034 * q, ey = Math.sin(a) * .034 * q; b.loft([{ p: [ex * .5, 1.38 + ey * .5, -.14], r: [.018, .018] }, { p: [ex * 1.5, 1.40 + ey * 1.4, -.21], r: [.034, .034] }, { p: [ex * 1.7, 1.375 + ey * 1.5, -.30], r: [.034, .034] }, { p: [ex * 1.5, 1.31 + ey * 1.2, -.385], r: [.026, .026] }, { p: [ex * 1.9 + (r() - .5) * .03, 1.235 + ey, -.44 - r() * .03], r: [.003, .003] }], i % 3 ? c : i % 2 ? lt : dk, 8); }); }
  if (L.hair === 'long') { b.skin = v => { const t = clamp((1.2 - v.y) / .3); return [[ID.head, 1 - t], [ID.spine, t]]; }; many(13, i => { const a = Math.PI + (i - 6) * .27, x = Math.sin(a) * .13, z = Math.cos(a) * .128; b.loft([{ p: [x * .9, 1.33, z * .9], r: [.03, .024] }, { p: [x * 1.08, 1.2, z * 1.1], r: [.034, .024] }, { p: [x * 1.02, 1.03, z * 1.05 - .025], r: [.032, .02] }, { p: [x * .9, .86 + r() * .06, z - .03], r: [.004, .004] }], i % 3 ? c : i % 2 ? lt : dk, 7, { side: [z, 0, -x] }); }); }
  if (L.hair === 'puffs') for (const s of [1, -1]) { b.ball([s * .105, 1.385, -.075], [.026, .026, .026], L.band, 8); many(16, i => { const u = 1 - 2 * (i + .5) / 16, a = i * 2.4, q = Math.sqrt(1 - u * u); b.ball([s * .155 + q * Math.cos(a) * .05, 1.425 + u * .05, -.10 + q * Math.sin(a) * .05], .036, i % 3 ? c : lt, 8); }); }
}
function backpack(b, L) { const c = new THREE.Color(L.bag), d = c.clone().multiplyScalar(.7), l = c.clone().lerp(new THREE.Color('#fff'), .18), z = -.185; b.skin = ID.spine; const rb = (p, s, col, n = 4) => { const g = new THREE.BoxGeometry(2, 2, 2, 8, 8, 8), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), w = q.getZ(i), k = Math.pow(Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(w) ** n, -1 / n); q.setXYZ(i, x * k, y * k, w * k); } g.computeVertexNormals(); // superellipsoid with welded normals
    const N = g.attributes.normal; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), w = q.getZ(i), v = new THREE.Vector3(Math.sign(x) * Math.abs(x) ** (n - 1), Math.sign(y) * Math.abs(y) ** (n - 1), Math.sign(w) * Math.abs(w) ** (n - 1)).normalize(); N.setXYZ(i, v.x, v.y, v.z); } b.add(g, col, new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion(), new THREE.Vector3(...s))); };
  rb([0, .90, z], [.142, .178, .088], c); rb([0, .81, z - .082], [.108, .078, .04], l); rb([0, .955, z - .068], [.118, .10, .03], d, 5); b.box([0, .866, z - .118], [.15, .008, .012], '#f4e2b8'); b.box([0, .97, z - .1], [.05, .036, .008], '#f6eed8'); for (const s of [1, -1]) { rb([s * .145, .81, z], [.026, .075, .055], d); b.loft([{ p: [s * .08, 1.05, -.11], r: [.02, .008] }, { p: [s * .088, 1.092, -.02], r: [.02, .008] }, { p: [s * .092, 1.02, .088], r: [.02, .008] }, { p: [s * .1, .87, .098], r: [.02, .008] }, { p: [s * .125, .77, .02], r: [.018, .008] }, { p: [s * .11, .75, -.12], r: [.014, .008] }], d, 7); } b.loft([{ p: [-.035, 1.07, z], r: [.008, .008] }, { p: [-.022, 1.108, z], r: [.008, .008] }, { p: [.022, 1.108, z], r: [.008, .008] }, { p: [.035, 1.07, z], r: [.008, .008] }], d, 6, { side: [0, 0, 1] }); }

// Faces are painted, then wrapped over the front of the head.
const FACES = {};
function faceMat(L, mood) { const key = L.eye + L.hc + mood; return FACES[key] ||= (() => { const t = tex(canvas(512, 512, g => { const ink = '#33171c', brow = '#' + new THREE.Color(L.hc).multiplyScalar(.62).getHexString(); g.lineCap = 'round'; g.lineJoin = 'round'; g.translate(256, 290); g.scale(1.14, 1.2); g.translate(-256, -290);
  for (const s of [-1, 1]) { const x = 256 + s * 80, y = 262; g.fillStyle = 'rgba(232,84,66,.24)'; g.beginPath(); g.ellipse(x + s * 34, y + 74, 36, 20, 0, 0, 7); g.fill();
    g.fillStyle = '#fffdf6'; g.beginPath(); g.ellipse(x, y, 40, 48, 0, 0, 7); g.fill(); g.save(); g.clip(); const gr = g.createLinearGradient(0, y - 46, 0, y + 46); gr.addColorStop(0, ink); gr.addColorStop(.45, L.eye); gr.addColorStop(1, '#' + new THREE.Color(L.eye).lerp(new THREE.Color('#fff'), .45).getHexString()); g.fillStyle = gr; g.beginPath(); g.ellipse(x - s * 3, y + 5, 30, 41, 0, 0, 7); g.fill(); g.fillStyle = '#1b0d14'; g.beginPath(); g.ellipse(x - s * 3, y + 5, 13, 20, 0, 0, 7); g.fill(); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 12, y - 15, 11, 14, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + 11, y + 21, 5.5, 0, 7); g.fill();
    g.strokeStyle = ink; g.lineWidth = 13; g.beginPath(); g.ellipse(x, y + 5, 43, 52, 0, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(x + s * 38, y - 20); g.lineTo(x + s * 54, y - 31); g.stroke(); g.lineWidth = 3.5; g.beginPath(); g.ellipse(x, y + 4, 39, 46, 0, Math.PI * .28, Math.PI * .72); g.stroke();
    g.strokeStyle = brow; g.lineWidth = 13; g.beginPath(); const bt = mood === 'grit' ? 14 : -7; g.moveTo(x - s * 36, y - 77 + bt); g.quadraticCurveTo(x, y - 98, x + s * 40, y - 80); g.stroke(); }
  if (mood === 'joy') { g.fillStyle = '#7c1f24'; g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.moveTo(208, 366); g.quadraticCurveTo(256, 380, 304, 366); g.quadraticCurveTo(298, 432, 256, 432); g.quadraticCurveTo(214, 432, 208, 366); g.fill(); g.save(); g.clip(); g.fillStyle = '#fff'; g.fillRect(200, 362, 110, 20); g.fillStyle = '#f0716a'; g.beginPath(); g.ellipse(256, 428, 30, 18, 0, 0, 7); g.fill(); g.restore(); g.stroke(); } else { g.strokeStyle = ink; g.lineWidth = 7; g.beginPath(); g.moveTo(224, 384); g.quadraticCurveTo(260, mood === 'grit' ? 378 : 404, 292, 378); g.stroke(); }
})); const m = new THREE.MeshToonMaterial({ map: t, transparent: true, gradientMap: grad, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }); return m; })(); }
let faceGeo; function faceGeometry() { if (faceGeo) return faceGeo; const g = new THREE.PlaneGeometry(1, 1, 16, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 1.75, v = p.getY(i) * 1.7 - .08; let x = Math.sin(u) * Math.cos(v), y = Math.sin(v), z = Math.cos(u) * Math.cos(v); const j = clamp(-y); x *= 1 - j * j * .38; z = z * (1 - j * j * .18) + j * .1; p.setXYZ(i, x * .1375, y * .1595 + .162, z * .1435 + .008); } g.computeVertexNormals(); return faceGeo = g; }

// ---- poses ------------------------------------------------------------------
const KEYS = ['y', 'z', 'rx', 'ry', 'rz', 'sx', 'sy', 'sz', 'hx', 'hy', 'hz', 'aLx', 'aLy', 'aLz', 'eL', 'aRx', 'aRy', 'aRz', 'eR', 'tLx', 'tLz', 'kL', 'fL', 'tRx', 'tRz', 'kR', 'fR'], KI = Object.fromEntries(KEYS.map((k, i) => [k, i]));
const P = o => { const a = new Float32Array(KEYS.length); for (const k in o) a[KI[k]] = o[k]; return a; };
const mix = (a, b, t) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] + (b[i] - a[i]) * t; return o; };
const track = (t, ks) => { for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return mix(ks[i - 1][1], ks[i][1], smooth(ks[i - 1][0], ks[i][0], t)); return ks.at(-1)[1]; };
const STAND = P({ y: -.02, sx: .06, aLz: .14, aRz: -.14, eL: -.35, eR: -.35, tLz: .06, tRz: -.06, kL: .1, kR: .1, tLx: -.05, tRx: -.05 });
const READY = P({ y: -.075, rx: .1, sx: .16, hx: -.18, aLz: .42, aRz: -.42, aLx: -.25, aRx: -.25, eL: -.75, eR: -.75, tLz: .17, tRz: -.17, tLx: -.55, tRx: -.4, kL: .82, kR: .7, fL: -.2, fR: -.2 });
const gait = (ph, v) => { const k = clamp(v / 6), s = Math.sin(ph), c = Math.cos(ph), A = lerp(.42, .98, k), leg = q => { const sw = Math.sin(q), kn = Math.max(0, Math.sin(q - 1.15 + Math.PI)) * lerp(.8, 1.75, k) + .14; return [-sw * A - k * .16, kn, clamp(-sw * .4, -.3, .5)]; }, L = leg(ph), R = leg(ph + Math.PI); return P({ y: Math.abs(c) * lerp(.02, .06, k) - lerp(.02, .07, k), rx: lerp(.02, .2, k), sx: lerp(.02, .12, k), sy: s * lerp(.1, .26, k), ry: -s * .1, rz: s * .02, hx: -lerp(.02, .2, k), hy: -s * .1, aLx: s * lerp(.4, 1.05, k), aRx: -s * lerp(.4, 1.05, k), aLz: .16 + k * .16, aRz: -.16 - k * .16, eL: -lerp(.3, 1.45, k), eR: -lerp(.3, 1.45, k), tLx: L[0], kL: L[1], fL: L[2], tRx: R[0], kR: R[1], fR: R[2], tLz: .03, tRz: -.03 }); };
const K0 = P({ y: -.05, rx: -.05, sx: .05, sy: -.45, aLx: -.9, aLz: .9, eL: -.4, aRx: .8, aRz: -.6, eR: -.5, tLx: -.25, kL: .35, tRx: .95, kR: 1.45, fR: .5, hx: .1 }), K1 = P({ y: -.02, rx: -.16, sx: .22, sy: .4, aLx: .7, aLz: .8, eL: -.5, aRx: -.7, aRz: -.9, eR: -.4, tLx: .1, kL: .2, tRx: -1.05, kR: .12, fR: .55, hx: .2 }), K2 = P({ y: .03, rx: -.2, sx: .15, sy: .5, aLx: .5, aLz: 1, eL: -.6, aRx: -.4, aRz: -1, eR: -.5, tLx: .15, kL: .25, tRx: -1.6, kR: .5, fR: .3 });
const BK = [P({ y: -.16, rx: .1, sx: .3, tLx: -.9, kL: 1.5, tRx: -.9, kR: 1.5, aLx: .7, aRx: .7, aLz: .5, aRz: -.5, eL: -.5, eR: -.5, hx: -.5 }), P({ rx: -.95, sx: -.12, hx: -.2, tLx: -1.75, kL: .9, tRx: -.35, kR: 1.3, aLx: .5, aRx: .6, aLz: 1.1, aRz: -1.1, eL: -.6, eR: -.7 }), P({ rx: -1.62, sx: .16, sy: .12, hx: .42, hy: -.1, tLx: -.42, kL: 1.45, tLz: .16, tRx: -1.72, kR: .08, fR: .7, aLx: .35, aLz: 1.35, eL: -.35, aRx: -.4, aRz: -1.1, eR: -1.25 }), P({ rx: -1.72, sx: .3, hx: .5, tLx: -1.1, kL: 1.1, tRx: -2.2, kR: .5, aLx: .9, aRx: .9, aLz: .9, aRz: -.9, eL: -.3, eR: -.3 }), P({ y: -.5, rx: -1.4, sx: .35, hx: .45, tLx: -1.2, kL: 1.7, tRx: -1.0, kR: 1.5, aLx: 1.1, aRx: 1.1, aLz: .6, aRz: -.6 })];
const SLIDE = P({ y: -.5, rx: -.98, sx: .3, hx: .45, sy: .2, tRx: -.85, kR: .1, fR: .2, tLx: -.95, kL: 1.9, tLz: .3, aLx: .9, aLz: .7, eL: -.2, aRx: -.1, aRz: -1.2, eR: -.6 });
const HEAD0 = P({ rx: -.28, sx: -.3, hx: -.3, tLx: .5, kL: 1.2, tRx: .3, kR: 1.1, aLx: -.8, aRx: -.8, aLz: .9, aRz: -.9, eL: -1, eR: -1 }), HEAD1 = P({ rx: .3, sx: .4, hx: .3, tLx: -.2, kL: .7, tRx: -.3, kR: .8, aLx: .9, aRx: .9, aLz: .7, aRz: -.7, eL: -.7, eR: -.7 });
const DIVE = s => P({ rz: s * 1.32, y: -.05, aLx: -2.5, aRx: -2.5, aLz: .25, aRz: -.25, eL: -.1, eR: -.1, tLx: s > 0 ? -.8 : -.1, kL: s > 0 ? 1.1 : .2, tRx: s > 0 ? -.1 : -.8, kR: s > 0 ? .2 : 1.1, hx: -.25 });
const HOLD = P({ y: -.03, sx: .05, aLx: -.85, aRx: -.85, aLz: -.12, aRz: .12, eL: -1.15, eR: -1.15, tLz: .06, tRz: -.06, kL: .12, kR: .12 });
const JOY = t => { const h = Math.abs(Math.sin(t * 7)); return P({ y: h * .2 - .04, sx: -.12, hx: -.2, aLx: -.2, aRx: -.2, aLz: 2.5 + Math.sin(t * 14) * .2, aRz: -2.5 - Math.sin(t * 14) * .2, eL: -.4, eR: -.4, tLx: -.35 * h, tRx: .3 * h, kL: .6 * h + .1, kR: .9 * h + .1 }); };
const SULK = P({ y: -.03, sx: .3, hx: .5, aLx: -.1, aRx: -.1, aLz: .08, aRz: -.08, eL: -.15, eR: -.15 });
const FALL = P({ y: -.52, rx: 1.35, hx: -.5, aLx: -2.2, aRx: -2.2, aLz: .5, aRz: -.5, eL: -.6, eR: -.6, kL: .5, tLx: .1 });
const SIT = P({ y: -.55, rx: -.18, sx: .35, tLx: -1.62, kL: 1.5, tRx: -1.5, kR: 1.4, tLz: .15, tRz: -.15, aLx: -.75, aRx: -.75, eL: -.6, eR: -.6 });
const THROW = P({ sx: -.1, sy: -.4, aRx: -2.7, eR: -.7, aLx: -.9, aLz: .4, eL: -.4, tLx: -.5, kL: .5, tRx: .3, kR: .3 });
export const ACT_LEN = { kick: .42, pass: .34, slide: .75, header: .5, bicycle: .95, dive: 1.05, fall: 1.0, poke: .35, throw: .5 };
export function poseFor(a, time) { // a:{ph, v, act, t, dir, ready, has}
  const base = a.v > .25 ? gait(a.ph, a.v) : null, idle = a.ready ? READY : STAND, br = Math.sin(time * 2.4 + (a.seed || 0)) * .5 + .5; let p = base ? mix(idle, base, smooth(.25, 1.6, a.v)) : mix(idle, P({ ...Object.fromEntries(KEYS.map((k, i) => [k, idle[i]])), y: idle[0] - .012, sx: idle[5] + .035 }), br);
  const t = a.t;
  switch (a.act) {
    case 'kick': case 'pass': case 'poke': { const L = ACT_LEN[a.act]; const u = t / L; return mix(track(u, [[0, p], [.28, a.act === 'poke' ? p : K0], [.5, K1], [.72, K2], [1, p]]), p, a.act === 'pass' ? .25 : 0); }
    case 'slide': return track(t, [[0, p], [.12, SLIDE], [.55, SLIDE], [.75, STAND]]);
    case 'header': return track(t, [[0, p], [.16, HEAD0], [.28, HEAD1], [.5, STAND]]);
    case 'bicycle': return track(t, [[0, BK[0]], [.16, BK[1]], [.34, BK[2]], [.5, BK[3]], [.7, BK[4]], [.95, STAND]]);
    case 'dive': return track(t, [[0, READY], [.16, DIVE(a.dir)], [.62, mix(DIVE(a.dir), P({ ...{}, y: -.56, rz: a.dir * 1.5, aLx: -2.3, aRx: -2.3 }), .6)], [1.05, READY]]);
    case 'fall': return track(t, [[0, p], [.2, FALL], [.6, FALL], [1, STAND]]);
    case 'throw': return track(t, [[0, HOLD], [.2, THROW], [.32, K1], [.5, STAND]]);
    case 'hold': return base ? mix(p, HOLD, .75) : HOLD;
    case 'joy': return JOY(time + (a.seed || 0)); case 'sulk': return SULK; case 'sit': return SIT;
    case 'title': return mix(BK[2], BK[1], .02 + Math.sin(time * 1.3) * .03);
    case 'walkball': { const q = p.slice(); q[KI.aLx] = -.75; q[KI.eL] = -1.05; q[KI.aLz] = .42; return q; }
    case 'walkbike': { const q = p.slice(); q[KI.aLx] = -1.0; q[KI.eL] = -.42; q[KI.aLz] = .45; q[KI.aRx] = -.2 + q[KI.aRx] * .4; q[KI.hy] = .2; return q; }
  }
  return p;
}

export class Kid {
  constructor(look) {
    this.look = look; const geo = shapes[look] ||= buildGeometry(look), bones = NAMES.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
    NAMES.forEach((n, i) => { const q = PARENT[n], o = q ? J[q] : [0, 0, 0]; bones[i].position.set(J[n][0] - o[0], J[n][1] - o[1], J[n][2] - o[2]); if (q) bones[ID[q]].add(bones[i]); });
    this.b = Object.fromEntries(NAMES.map((n, i) => [n, bones[i]])); this.root = new THREE.Group(); this.lean = new THREE.Group(); this.root.add(this.lean);
    const mesh = new THREE.SkinnedMesh(geo, toon), line = new THREE.SkinnedMesh(geo, ink); mesh.add(bones[0]); mesh.updateMatrixWorld(true); const sk = new THREE.Skeleton(bones); mesh.bind(sk); line.bind(sk, mesh.bindMatrix); mesh.frustumCulled = line.frustumCulled = false; mesh.boundingSphere = line.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .7, 0), 2); mesh.renderOrder = line.renderOrder = 6; this.lean.add(mesh, line); this.mesh = mesh;
    this.face = new THREE.Mesh(faceGeometry(), faceMat(LOOKS[look], 'calm')); this.face.renderOrder = 2; this.b.head.add(this.face); this.mood = 'calm'; this.pose = STAND.slice(); this.tail = 0; this.tv = 0; this.seed = look.length * 1.7;
  }
  warm(r) { for (const m of ['calm', 'joy', 'grit']) r.initTexture(faceMat(LOOKS[this.look], m).map); }
  setMood(m) { if (m !== this.mood) { this.mood = m; this.face.material = faceMat(LOOKS[this.look], m); } }
  // held for a twelfth of a second at a time, the way drawn animation is shot
  drawn(target, dt) { this.hold = (this.hold ?? 0) - dt; if (this.hold > 0) return; this.hold = Math.max(0, this.hold + 1 / 12); this.apply(target, 0); }
  apply(target, dt, stiff = 16) { const k = dt > 0 ? 1 - Math.exp(-stiff * dt) : 1, p = this.pose; for (let i = 0; i < p.length; i++) p[i] += (target[i] - p[i]) * k; const b = this.b, g = n => p[KI[n]];
    b.hips.position.y = J.hips[1] + g('y'); b.hips.position.z = g('z'); b.hips.rotation.set(g('rx'), g('ry'), g('rz')); b.spine.rotation.set(g('sx'), g('sy'), g('sz')); b.head.rotation.set(g('hx'), g('hy'), g('hz'));
    for (const e of ['L', 'R']) { b['arm' + e].rotation.set(g('a' + e + 'x'), g('a' + e + 'y'), g('a' + e + 'z')); b['fore' + e].rotation.x = g('e' + e); b['thigh' + e].rotation.set(g('t' + e + 'x'), 0, g('t' + e + 'z')); b['shin' + e].rotation.x = g('k' + e); b['foot' + e].rotation.x = g('f' + e); }
    const d = Math.min(dt, .05), want = clamp(-g('rx') * .5, -.6, 1.4) + (this.wind || 0); this.tv += ((want - this.tail) * 60 - this.tv * 7) * d; this.tail += this.tv * d; b.tail1.rotation.x = this.tail; b.tail2.rotation.x = this.tail * .8; b.tail1.rotation.z = Math.sin(U.uTime.value * 5 + this.seed) * .1; }
}
