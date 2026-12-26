// Final picture: depth-of-field, soft glow, colour finish.
import { THREE, U, LOW } from './core.js';
import { DABS } from './paint.js';
export class Post {
  constructor(r) { this.r = r; const o = { type: THREE.HalfFloatType }; this.rt = new THREE.WebGLRenderTarget(2, 2, { ...o, samples: LOW ? 2 : 4 }); this.rt.depthTexture = new THREE.DepthTexture(2, 2); this.a = new THREE.WebGLRenderTarget(2, 2, o); this.b = new THREE.WebGLRenderTarget(2, 2, o);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; const vs = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
    this.blur = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t; uniform vec2 d; varying vec2 v; void main(){ vec3 c=texture2D(t,v).rgb*.2; float w=.2; for(int i=1;i<6;i++){ float k=.2*exp(-float(i*i)/11.); vec2 o=d*float(i)*1.5; c+=(texture2D(t,v+o).rgb+texture2D(t,v-o).rgb)*k; w+=2.*k; } gl_FragColor=vec4(min(c/w,vec3(6.)),1.); }' });
    this.dof = { value: 0 }; this.focus = { value: 5 }; this.flash = { value: 0 };
    this.fin = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: this.rt.texture }, bl: { value: null }, z: { value: this.rt.depthTexture }, nf: { value: new THREE.Vector2() }, dof: this.dof, focus: this.focus, flash: this.flash, paint: this.paint = { value: 0 }, px: { value: this.px = new THREE.Vector2() }, uNight: U.uNight }, vertexShader: vs,
      fragmentShader: `uniform sampler2D t,bl,z; uniform vec2 nf,px; uniform float paint,dof,focus,flash,uNight; varying vec2 v; ${DABS}
      void main(){ vec3 c=texture2D(t,v).rgb,b=texture2D(bl,v).rgb; if(dof>.02){ float d=texture2D(z,v).r; float D=nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); float k=max(smoothstep(focus*1.25,focus*5.5,D)*.92,smoothstep(focus*.5,focus*.22,D)); if(paint>.5){ if(D>focus*1.3){ vec4 p=dabs(t,v,px*1.4,2); c=mix(c,p.rgb*p.rgb,smoothstep(focus*1.3,focus*1.5,D)); } } else c=mix(c,b,k*dof); }
        c+=max(b-vec3(.72),0.)*mix(.35,.75,uNight); c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,.98); c=mix(c,c*c*(3.-2.*c),.3*step(c.r+c.g+c.b,3.)); vec2 q=v-.5; c*=1.-dot(q,q)*.42; c=mix(c,vec3(1.,.97,.86),flash);
        gl_FragColor=vec4(clamp(c,0.,1.),1.); #include <colorspace_fragment> }`.replace('; #include', ';\n#include').replace('fragment> }', 'fragment>\n}') }); }
  size(w, h) { this.px.set(1.35 / 960, 1.35 / 960 * w / h); this.rt.setSize(w, h); this.a.setSize(w >> 2, h >> 2); this.b.setSize(w >> 2, h >> 2); }
  #pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.quad, this.cam); }
  render(scene, cam) { if (this.off) { cam.updateMatrixWorld(); return; } const r = this.r; r.setRenderTarget(this.rt); r.render(scene, cam); const w = this.a.width, h = this.a.height, u = this.blur.uniforms; u.t.value = this.rt.texture; u.d.value.set(1 / w, 0); this.#pass(this.blur, this.a); u.t.value = this.a.texture; u.d.value.set(0, 1 / h); this.#pass(this.blur, this.b);
    this.fin.uniforms.bl.value = this.b.texture; this.fin.uniforms.nf.value.set(cam.near, cam.far); this.#pass(this.fin, null); }
}
