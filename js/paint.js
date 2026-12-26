// The 2D version. The village is painted once onto a few flat cards, stacked like theatre scenery,
// and slides past in parallax; only the players, ball and a little grass are drawn live.
import { THREE, U, LOW, PITCH, rng, canvas, tex } from './core.js';
import { makeSky, grassMesh, groundMat, paintGround, flowers, fireflies, GROUND } from './nature.js';
import { goal, halos, cobble, paving } from './village.js';
import { lights } from './stage.js';

const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
// Edge-keeping smoothing: each pixel takes the calmest of four neighbouring patches, which reads as brush dabs.
export const DABS = /* glsl */`
vec4 dabs(sampler2D t,vec2 uv,vec2 px,int R){ vec4 best=vec4(0.); float low=1e9; for(int q=0;q<4;q++){ vec2 d=vec2(q==0||q==2?-1.:1.,q<2?-1.:1.); vec3 m=vec3(0.),s=vec3(0.); float w=0.,n=0.;
  for(int i=0;i<=R;i++)for(int j=0;j<=R;j++){ vec4 c=texture2D(t,uv+vec2(i,j)*d*px); vec3 k=sqrt(clamp(c.rgb,0.,1.)); m+=k*c.a; s+=k*k*c.a; w+=c.a; n+=1.; }
  float a=w/n; if(w>.001){ m/=w; s=abs(s/w-m*m); } float e=s.r+s.g+s.b+(a>.02&&a<.98?.004:0.); if(e<low){ low=e; best=vec4(m,a); } } return best; }`;

export function makePainted(R, set1, setNight) {
  const scene = new THREE.Scene(), src = set1.scene, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
  // hide everything that is not scenery while the cards are painted
  const keep = new Set([set1.village, ...set1.fans.map(f => f.root), ...src.children.filter(c => c.isLight)]), hidden = src.children.filter(c => !keep.has(c) && c.visible); hidden.forEach(c => c.visible = false); const drive = set1.village.userData.cars[1]; drive.visible = false;
  const cards = [[-11.6, -15.5, -13.7, 46, 13], [-15.5, -31.2, -24.4, 52, 13.5], [-31.2, -62, -45, 62, 15], [-62, -130, -92, 100, 22]]; // from, to, card depth, half width, height
  const cam = new THREE.OrthographicCamera(-1, 1, 1, 0, .01, 200), fog = [src.fog.near, src.fog.far]; src.fog.near = 5e3; src.fog.far = 9e3; R.setClearColor(0, 0); const glow = []; set1.village.traverse(o => { if (o.isSprite) { glow.push(o); o.visible = false; } });
  const max = Math.min(LOW ? 2560 : 4096, R.capabilities.maxTextureSize), pass = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 v; ${DABS} void main(){ gl_FragColor=dabs(t,v,px,${LOW ? 3 : 4}); }` });
  const paper = tex(canvas(256, 256, g => { const r = rng(3); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { g.globalAlpha = .16; g.fillStyle = r() < .5 ? '#606060' : '#a4a4a4'; g.beginPath(); g.ellipse(r() * 256, r() * 256, 3 + r() * 14, 1 + r() * 2.4, -.5 + r() * .4, 0, 7); g.fill(); } }), true); paper.colorSpace = THREE.NoColorSpace;
  const wet = {}; cards.forEach(([a, b, z, hw, h], i) => { const w = max, hh = Math.round(w * h / (2 * hw)), day = [0, 1].map(night => { setNight(night, [set1.scene]); Object.assign(cam, { left: -hw, right: hw, top: h - .3, bottom: -.3, near: 1.2 - a - 0, far: 1.2 - b }); cam.position.set(0, 0, 1.2); cam.updateProjectionMatrix(); const key = w + 'x' + hh; const rt = wet[key] ||= new THREE.WebGLRenderTarget(w, hh, { type: THREE.HalfFloatType, samples: 4 }); R.setRenderTarget(rt); R.clear(); R.render(src, cam); const out = new THREE.WebGLRenderTarget(w, hh, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); out.texture.anisotropy = 4; quad.material = pass; pass.uniforms.t.value = rt.texture; pass.uniforms.px.value.set(1 / w, 1 / hh); R.setRenderTarget(out); R.clear(); R.render(quad, qc); return out.texture; });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw, h).translate(0, h / 2 - .3, z), new THREE.ShaderMaterial({ blending: THREE.CustomBlending, depthWrite: false, uniforms: { a: { value: day[0] }, b: { value: day[1] }, paper: { value: paper }, uNight: U.uNight }, vertexShader: 'varying vec2 v; varying vec2 q; void main(){ v=uv; q=position.xy*.55; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D a,b,paper; uniform float uNight; varying vec2 v,q; void main(){ vec4 c=mix(texture2D(a,v),texture2D(b,v),uNight); if(c.a<.02)discard; c.rgb=pow(c.rgb,vec3(2.))*(.80+.4*texture2D(paper,q).r); gl_FragColor=vec4(c.rgb,smoothstep(.12,.8,c.a)); }` })); m.renderOrder = -5 - i; m.frustumCulled = false; scene.add(m); });
  for (const k in wet) wet[k].dispose(); R.setRenderTarget(null); hidden.forEach(c => c.visible = true); drive.visible = true; glow.forEach(o => o.visible = true); [src.fog.near, src.fog.far] = fog;

  // the green, with every blade brushed straight onto the canvas
  const W = Math.min(LOW ? 2560 : 4096, max), H = W * .425 | 0, map = tex(canvas(W, H, g => { paintGround(g, W, H, { pitch: true }); const r = rng(40), px = g.getImageData(0, 0, W, H).data, n = LOW ? 14000 : 34000, s = W / 4096; g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const y = Math.pow(i / n, .9) * H, x = r() * W, k = ((y | 0) * W + (x | 0)) * 4, L = (.7 + r() * .9) * (20 + y / H * 16) * s, up = r(); const t = up < .45 ? 1.2 + r() * .22 : .74 + r() * .16; g.globalAlpha = .55; g.strokeStyle = `rgb(${Math.min(255, px[k] * t) | 0},${Math.min(255, px[k + 1] * t) | 0},${Math.min(255, px[k + 2] * t * .96) | 0})`; for (let b = 0; b < 3; b++) { const X = x + (b - 1) * 6 * s; g.lineWidth = (3.4 - b * .6) * s; g.beginPath(); g.moveTo(X, y); g.quadraticCurveTo(X + (b - 1) * 2 * s, y - L * .6, X + ((b - 1) * 8 + r() * 6 - 3) * s, y - L); g.stroke(); } } paintGround(g, W, H, { pitch: true, only: true }); })); map.anisotropy = 8;
  const { x0, x1, z0, z1 } = GROUND, ground = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate(0, 0, (z0 + z1) / 2), groundMat(map)); ground.renderOrder = -4; ground.material.depthWrite = false;
  const street = new THREE.Mesh(new THREE.PlaneGeometry(130, 11).rotateX(-Math.PI / 2).translate(0, 0, -19.2), groundMat(cobble())), uv = street.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 40, uv.getY(i) * 3.4); street.renderOrder = -5.5; street.material.depthWrite = false;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(260, 80).rotateX(-Math.PI / 2).translate(0, -.02, -64.6), new THREE.MeshLambertMaterial({ color: '#5a8a42', depthWrite: false })); back.renderOrder = -9.5; street.frustumCulled = ground.frustumCulled = back.frustumCulled = false;
  scene.add(makeSky(), back, street, ground); const goals = [-1, 1].map(k => goal(k, PITCH)); scene.add(...goals);
  scene.add(grassMesh({ map, rect: [x0, z0, x1 - x0, z1 - z0], n: LOW ? 1800 : 4200, seed: 8, place: r => { const x = x0 + r() * 80, edge = r() < .7, z = edge ? (r() < .45 ? -11.6 - r() * 1.6 : 10.4 + r() * 5) : -9 + r() * 19; return [x, z, (edge ? .32 : .15) * (.6 + r() * .8), 1.5]; } }));
  scene.add(flowers(r => [-38 + r() * 76, .14 + r() * .18, r() < .45 ? -12.4 + r() * 1.6 : 9.8 + r() * 5], 340), fireflies(80, [-30, .3, -11, 60, 2.6, 24]));
  for (const o of glow) { const s = new THREE.Sprite(o.material); o.getWorldPosition(s.position); s.scale.copy(o.scale); scene.add(s); }
  const car = drive.clone(); car.renderOrder = -5.2; car.material = car.material.clone(); car.material.depthWrite = true; scene.add(car); lights(scene); return { scene, goals, car, set: true };
}
