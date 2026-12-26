// Foliage cards, grass blades, painted ground and sky.
import { THREE, U, LOW, PITCH, strips, rng, canvas, tex, clamp, GLSL_LIGHT, GLSL_SHADOW } from './core.js';

const leafTex = (() => { const r = rng(5); const t = tex(canvas(256, 256, g => {
  for (let i = 0; i < 150; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 106, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 50 + (1 - y / 256) * 90 + r() * 115 | 0;
    g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.ellipse(0, 0, 13 + r() * 8, 5 + r() * 4, 0, 0, 7); g.fill(); g.restore(); }
})); t.colorSpace = THREE.NoColorSpace; return t; })();

// A bag of leaf cards. Each card faces the camera but is lit as part of the round crown it belongs to.
export class Foliage {
  constructor(seed = 1) { this.r = rng(seed); this.items = []; }
  blob(x, y, z, rx, ry, rz, n, size, tint, flat = 0) {
    const r = this.r, c = new THREE.Color(tint);
    for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), d = .72 + r() * .3; const nx = s * Math.cos(a), ny = flat ? Math.abs(u) : u, nz = s * Math.sin(a);
      this.items.push([x + nx * rx * d, y + ny * ry * d, z + nz * rz * d, size * (.7 + r() * .6), nx, ny, nz, r(), c.r, c.g, c.b]); }
    return this;
  }
  crown(x, y, z, R, tint, dens = 1) { const r = this.r; const k = 7; // a tree crown is several overlapping puffs
    this.blob(x, y, z, R * .8, R * .55, R * .75, 110 * dens | 0, R * .27, tint);
    for (let i = 0; i < k; i++) { const a = i / k * 6.283 + r(), d = R * (.55 + r() * .25); this.blob(x + Math.cos(a) * d, y + (r() - .35) * R * .5, z + Math.sin(a) * d * .8, R * .48, R * .36, R * .46, 54 * dens | 0, R * .22, tint); }
    return this.blob(x, y + R * .42, z, R * .55, R * .35, R * .5, 56 * dens | 0, R * .22, tint);
  }
  mesh(opt = {}) {
    const quad = list => { const n = list.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 3);
    list.forEach((q, i) => { A.set(q.slice(0, 4), i * 4); B.set(q.slice(4, 8), i * 4); C.set(q.slice(8, 11), i * 3); });
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 3)); g.instanceCount = n; return g; };
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: leafTex }, uDark: { value: opt.dark || 0 }, uHaze: { value: opt.haze ?? 1 } }, side: THREE.DoubleSide,
      vertexShader: /* glsl */`attribute vec4 iA,iB; attribute vec3 iC; varying vec2 vU; varying vec4 vB; varying vec3 vC,vW; varying float vD; uniform float uTime;
      void main(){ vU=uv2(position.xy); vB=iB; vC=iC; vec4 w=modelMatrix*vec4(iA.xyz,1.); float sw=sin(uTime*1.3+w.x*.7+w.z*.4+iB.w*2.)*.05*iA.w; w.x+=sw; w.y+=sw*.4; vW=w.xyz;
        vec4 mv=viewMatrix*w; float a=iB.w*6.28+sin(uTime*.9+iB.w*20.)*.08; float c=cos(a),s=sin(a); mv.xy+=mat2(c,s,-s,c)*position.xy*iA.w; mv.z+=iB.w*.2*iA.w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`.replace('uv2(position.xy)', 'position.xy*.5+.5'),
      fragmentShader: /* glsl */`uniform sampler2D map; uniform vec3 uSun; uniform float uDark,uHaze; varying vec2 vU; varying vec4 vB; varying vec3 vC,vW; varying float vD; ${GLSL_LIGHT}
      void main(){ vec4 t=texture2D(map,vU); if(t.a<.42)discard; float l=dot(normalize(vB.xyz),uSun)*.5+.42+vB.y*.16+(t.r-.55)*1.05+(vB.w-.5)*.34;
        vec3 dk=vC*vec3(.24,.34,.52),md=vC*vec3(.62,.66,.72),lt=vC*vec3(1.5,1.22,1.2)+vec3(.085,.06,.02);
        vec3 c=mix(dk,md,smoothstep(.34,.58,l)); c=mix(c,lt,smoothstep(.74,1.04,l)); c*=1.-uDark;
        gl_FragColor=vec4(grade(c,vW,uHaze*smoothstep(30.,130.,vD)*.55),1.); }` });
    return strips(this.items, opt.axis ?? 0, opt.width || 7, l => new THREE.Mesh(quad(l), m));
  }
}

// ---- ground -----------------------------------------------------------------
export const GROUND = { x0: -40, x1: 40, z0: -14, z1: 20 };
export function paintGround(g, W, H, opt) {
  const r = rng(opt.seed || 11), sx = W / (GROUND.x1 - GROUND.x0), sz = H / (GROUND.z1 - GROUND.z0), X = x => (x - GROUND.x0) * sx, Z = z => (z - GROUND.z0) * sz;
  if (!opt.only) { g.fillStyle = '#97b04a'; g.fillRect(0, 0, W, H);
  const strokes = (n, cols, len, wid, al) => { for (let i = 0; i < n; i++) { g.globalAlpha = al * (.5 + r() * .5); g.fillStyle = cols[r() * cols.length | 0]; g.beginPath(); g.ellipse(r() * W, r() * H, len * (.4 + r()), wid * (.4 + r()), (r() - .5) * .5, 0, 7); g.fill(); } };
  strokes(900, ['#a9bd55', '#7f9e44', '#bfca62', '#6a8e42'], 60, 14, .35); strokes(9000, ['#c3cf69', '#72963f', '#9bb34d', '#5b823c', '#d9dd80'], 11, 3.4, .4);
  // worn earth
  const wear = (x, z, w, h, n) => { for (let i = 0; i < n; i++) { const a = r() * 6.28, d = Math.sqrt(r()); g.globalAlpha = .13; g.fillStyle = r() < .5 ? '#b59a55' : '#a08648'; g.beginPath(); g.ellipse(X(x + Math.cos(a) * d * w), Z(z + Math.sin(a) * d * h), 16 * r() + 5, 7 * r() + 2, 0, 0, 7); g.fill(); } };
  if (opt.pitch) { wear(-PITCH.L + .8, 0, 2, 2, 130); wear(PITCH.L - .8, 0, 2, 2, 130); wear(0, 0, 1.4, 1, 40); }
  // tree shade: big soft masses broken up with sun flecks
  const shade = (x, z, w, h) => { for (let i = 0; i < 120; i++) { const a = r() * 6.28, d = Math.pow(r(), .6); g.globalAlpha = .17; g.fillStyle = '#1f4f40'; g.beginPath(); g.ellipse(X(x + Math.cos(a) * d * w), Z(z + Math.sin(a) * d * h), (22 + r() * 34) * W / 2560, (9 + r() * 15) * W / 2560, r() - .5, 0, 7); g.fill(); }
    for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = .55 + r() * .55; g.globalAlpha = .3; g.fillStyle = r() < .5 ? '#bfca62' : '#97b04a'; g.beginPath(); g.ellipse(X(x + Math.cos(a) * d * w), Z(z + Math.sin(a) * d * h), 5 + r() * 12, 2 + r() * 5, r() - .5, 0, 7); g.fill(); } };
  for (let x = -40; x < 42; x += 5.5) { shade(x + r() * 3, 11.5 + r() * 3, 5.8, 4.2); if (r() < .7) shade(x + r() * 4, 7.6 + r() * 1.6, 4.4, 1.9); shade(x + r() * 3, 16, 5, 4); shade(x + r() * 4, -12.6, 4, 1.4); }
  shade(-13, 5.6, 5, 2.6); shade(5, 5, 4.6, 2); shade(19, 6, 5, 2.4); shade(-23, -3, 4, 2); shade(12, -5, 3.4, 1.3); shade(-6, -6.5, 3, 1); shade(25, -7, 4, 1.6);
  }
  if (opt.pitch) { const { L, W: HW, area, areaW } = PITCH; g.strokeStyle = '#f4f3dc'; g.lineCap = 'round';
    const line = f => { for (let k = 0; k < 3; k++) { g.globalAlpha = .27; g.lineWidth = .085 * sx * (.7 + k * .2); g.setLineDash([30 + r() * 60, 2 + r() * 5]); g.beginPath(); f(); g.stroke(); } g.setLineDash([]); };
    line(() => g.rect(X(-L), Z(-HW), 2 * L * sx, 2 * HW * sz)); line(() => { g.moveTo(X(0), Z(-HW)); g.lineTo(X(0), Z(HW)); }); line(() => g.ellipse(X(0), Z(0), 4 * sx, 4 * sz, 0, 0, 7));
    for (const s of [-1, 1]) { line(() => { g.moveTo(X(s * L), Z(-areaW)); g.lineTo(X(s * (L - area)), Z(-areaW)); g.lineTo(X(s * (L - area)), Z(areaW)); g.lineTo(X(s * L), Z(areaW)); }); line(() => { const c = Math.acos(.62), m = s > 0 ? Math.PI : 0; g.ellipse(X(s * (L - area + 1.6)), Z(0), 2.6 * sx, 2.6 * sz, 0, m - c, m + c); }); }
  }
  g.globalAlpha = 1;
}
const GROUND_FS = /* glsl */`uniform sampler2D map; varying vec2 vUv; varying vec3 vW; varying float vD; uniform float uHazeK; ${GLSL_LIGHT} ${GLSL_SHADOW}
void main(){ vec3 c=texture2D(map,vUv).rgb; c*=mix(vec3(.16,.30,.34),vec3(1.),shade(vW.xz)); gl_FragColor=vec4(grade(c,vW,uHazeK*smoothstep(26.,120.,vD)*.7),1.); }`;
const GROUND_VS = /* glsl */`varying vec2 vUv; varying vec3 vW; varying float vD; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`;
export const groundMat = map => new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: map }, uHazeK: { value: 1 } }, vertexShader: GROUND_VS, fragmentShader: GROUND_FS });

export function makePitchGround() {
  const W = LOW ? 2048 : 3072, map = tex(canvas(W, W * .425 | 0, (g, w, h) => paintGround(g, w, h, { pitch: true }))); map.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(GROUND.x1 - GROUND.x0, GROUND.z1 - GROUND.z0).rotateX(-Math.PI / 2).translate(0, 0, (GROUND.z0 + GROUND.z1) / 2);
  const grp = new THREE.Group(); grp.add(new THREE.Mesh(geo, groundMat(map)));
  grp.add(grassMesh({ map, rect: [GROUND.x0, GROUND.z0, GROUND.x1 - GROUND.x0, GROUND.z1 - GROUND.z0], n: LOW ? 15000 : 34000, seed: 3,
    place: r => { const x = GROUND.x0 + r() * 80, z = -14 + Math.pow(r(), .85) * 33; const out = Math.abs(z) > PITCH.W + .4 || Math.abs(x) > PITCH.L + .5; return [x, z, (out ? .30 : .13) * (.6 + r() * .8) * (z < -11 ? 1.4 : 1), out ? 1.3 : 1]; } }));
  return grp;
}

export function grassMesh({ map, rect, n, place, seed, tint, axis }) {
  const r = rng(seed), g = new THREE.InstancedBufferGeometry(), P = [], I = [];
  for (let b = 0; b < 4; b++) { const x = (b - 1.5) * .05 + (r() - .5) * .04, z = (r() - .5) * .08, h = .6 + r() * .5, lean = (b - 2) * .05 + (r() - .5) * .07, w = .012 + r() * .008, k = P.length / 3; P.push(x - w, 0, z, x + w, 0, z, x + lean * .4 + w * .8, h * .55, z, x + lean * .4 - w * .8, h * .55, z, x + lean * 1.5, h, z); I.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 3, k + 2, k + 4); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const all = Array.from({ length: n }, () => { const q = place(r); q.y3 = 0; q.z3 = q[1]; q.r = [r(), r()]; return q; });
  const fill = list => { const s = new THREE.InstancedBufferGeometry(), k = list.length, A = new Float32Array(k * 4), R = new Float32Array(k * 2); s.setAttribute('position', g.attributes.position); s.setIndex(g.index); list.forEach((q, i) => { A.set(q, i * 4); R.set(q.r, i * 2); }); s.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); s.setAttribute('iR', new THREE.InstancedBufferAttribute(R, 2)); s.instanceCount = k; return s; };
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, map: { value: map }, uRect: { value: new THREE.Vector4(...rect) }, uTint: { value: new THREE.Color(tint || '#ffffff') } },
    vertexShader: /* glsl */`attribute vec4 iA; attribute vec2 iR; uniform sampler2D map; uniform vec4 uRect; varying vec3 vC,vW; varying float vD; uniform float uTime; uniform vec3 uTint; ${GLSL_SHADOW}
    void main(){ vec2 q=(iA.xy-uRect.xy)/uRect.zw; vec3 base=texture2D(map,vec2(q.x,1.-q.y)).rgb*uTint; float a=(iR.x-.5)*2.2; vec3 p=position; float c=cos(a),s=sin(a); p.xz=mat2(c,s,-s,c)*(p.xz*iA.w*1.5); p.y*=iA.z;
      vec4 w=modelMatrix*vec4(iA.x+p.x,p.y,iA.y+p.z,1.); float gust=sin(uTime*1.5+w.x*.45+w.z*.7)*.5+sin(uTime*2.7+w.x*1.3)*.25; w.x+=gust*position.y*position.y*iA.z*.35; vW=w.xyz;
      float sh=shade(w.xz); vC=base*mix(.66,1.22+iR.y*.4,position.y)*mix(vec3(.16,.30,.34),vec3(1.),sh); vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`varying vec3 vC,vW; varying float vD; ${GLSL_LIGHT} void main(){ gl_FragColor=vec4(grade(vC,vW,smoothstep(26.,120.,vD)*.7),1.); }` });
  const out = strips(all, axis ? 'z3' : 0, 5, l => new THREE.Mesh(fill(l), m)); out.userData.grass = true; return out;
}

export function flowers(place, n, seed = 9) { // little daisies and buttercups
  const r = rng(seed), t = tex(canvas(64, 64, g => { g.translate(32, 32); for (let i = 0; i < 7; i++) { g.rotate(6.283 / 7); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -16, 6.5, 13, 0, 0, 7); g.fill(); } g.fillStyle = '#f7b91c'; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); }));
  const pos = [], col = [], cs = ['#ffffff', '#fff6d8', '#ffe169', '#ffc2d6'].map(c => new THREE.Color(c)); for (let i = 0; i < n; i++) { pos.push(...place(r)); const c = cs[r() * cs.length | 0]; col.push(c.r, c.g, c.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size: .12, map: t, alphaTest: .5, vertexColors: true }); m.userData.day = new THREE.Color('#ffffff'); m.userData.night = new THREE.Color('#5a78b8'); return new THREE.Points(g, m);
}

// ---- sky --------------------------------------------------------------------
function paintSky(night) {
  return canvas(LOW ? 1536 : 2048, LOW ? 576 : 768, (g, W, H) => { const r = rng(77), gr = g.createLinearGradient(0, 0, 0, H);
    (night ? [[0, '#141247'], [.45, '#2c2371'], [.68, '#6a3a93'], [.82, '#c4548f'], [.92, '#f07a80'], [1, '#f9a377']] : [[0, '#0f57b8'], [.4, '#1f80d6'], [.7, '#56b0e8'], [.88, '#a9dbee'], [1, '#e6efdc']]).forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (night) for (let i = 0; i < 420; i++) { g.globalAlpha = r() * .8; g.fillStyle = r() < .2 ? '#ffd9b0' : '#dfe6ff'; g.beginPath(); g.arc(r() * W, r() * H * .75, r() * 1.4 + .3, 0, 7); g.fill(); }
    const pal = night ? ['#33296f', '#4a357f', '#77458f', '#bb5f93', '#ef8f8f'] : ['#5f8fb9', '#93b4c9', '#d5d6cf', '#ffe9c4', '#fffaf0'];
    const cumulus = (cx, cy, w, h) => { const puffs = []; for (let i = 0; i < 46; i++) { const u = r() * 2 - 1, y = Math.pow(r(), 1.1) * (1 - u * u * .85); puffs.push([cx + u * w * .5, cy - y * h, (1 - Math.abs(u) * .5) * h * (.13 + r() * .13)]); }
      puffs.push(...Array.from({ length: 14 }, (_, i) => [cx + (i / 13 - .5) * w, cy, h * .1 + r() * h * .05]));
      pal.forEach((c, k) => { g.fillStyle = c; for (const [x, y, R] of puffs) { const s = 1 - k * .19; for (let j = 0; j < 5; j++) { const a = r() * 6.28, q = R * .38 * r(); g.globalAlpha = k ? .5 : .9; g.beginPath(); g.arc(x - k * R * .15 + Math.cos(a) * q, y - k * R * .17 + Math.sin(a) * q, R * s * (.7 + r() * .3), 0, 7); g.fill(); } } });
    };
    // the camera only ever sees the dome's front arc, so the clouds sit there
    g.globalAlpha = 1; for (const [x, y, w, h] of [[.06, .93, 300, 190], [.2, .95, 380, 260], [.33, .93, 420, 330], [.45, .96, 300, 190], [.55, .93, 460, 350], [.67, .95, 340, 230], [.8, .93, 420, 310], [.95, .95, 330, 210]]) cumulus(x * W, y * H, w * W / 2048, h * W / 2048);
    g.fillStyle = night ? '#a35c9c' : '#ffffff'; for (let i = 0; i < 26; i++) { const x = r() * W, y = H * (.1 + r() * .45), w = 60 + r() * 170; for (let k = 0; k < 6; k++) { g.globalAlpha = .13; g.beginPath(); g.ellipse(x + (r() - .5) * w, y + (r() - .5) * 8, w * (.3 + r() * .4), 2 + r() * 3.5, -.06, 0, 7); g.fill(); } }
  });
}
let skyTex;
export function makeSky() {
  skyTex ||= [tex(paintSky(false)), tex(paintSky(true))]; for (const t of skyTex) t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, a: { value: skyTex[0] }, b: { value: skyTex[1] } },
    vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D a,b; uniform float uNight,uTime; varying vec3 vP; void main(){ vec3 d=normalize(vP); float u=atan(d.x,-d.z)/3.4+.5+uTime*.0004; float v=clamp((asin(d.y)+.02)/.62,0.,1.); vec2 q=vec2(u,v); gl_FragColor=vec4(mix(texture2D(a,q).rgb,texture2D(b,q).rgb,uNight),1.); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(170, 40, 20), m); s.renderOrder = -10; s.frustumCulled = false; return s;
}
export function fireflies(n, box) { const r = rng(21), p = [], s = []; for (let i = 0; i < n; i++) { p.push(box[0] + r() * box[3], box[1] + r() * box[4], box[2] + r() * box[5]); s.push(r() * 6.28); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: `attribute float s; uniform float uTime,uNight; varying float a; void main(){ vec3 p=position+vec3(sin(uTime*.4+s*3.),sin(uTime*.6+s),cos(uTime*.3+s*2.))*.6; a=uNight*pow(max(0.,sin(uTime*1.1+s*5.)),2.); vec4 mv=modelViewMatrix*vec4(p,1.); gl_PointSize=min(26.,150./-mv.z); gl_Position=projectionMatrix*mv; }`, fragmentShader: `varying float a; void main(){ float d=length(gl_PointCoord-.5)*2.; float g=pow(max(0.,1.-d),3.); gl_FragColor=vec4(vec3(1.4,1.25,.35)*g*a,g*a); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o; }
