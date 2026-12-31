// Keyboard, gamepad and touch, all reduced to the same small set of actions.
import { blank } from './match.js';
export const ACTIONS = ['pass', 'shoot', 'through', 'dash', 'lob', 'run', 'up', 'down', 'left', 'right'];
export const LABEL = { pass: 'Pass / Press', shoot: 'Shoot / Poke', through: 'Through / Slide', dash: 'Dash', lob: 'Lob / Switch', run: 'Run / Switch', up: 'Move up', down: 'Move down', left: 'Move left', right: 'Move right' };
const DEF = {
  solo: { pass: 'KeyS', shoot: 'KeyD', through: 'KeyW', dash: 'Space', lob: 'KeyA', run: 'KeyQ', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' },
  wasd: { pass: 'KeyJ', shoot: 'KeyK', through: 'KeyL', dash: 'Space', lob: 'KeyI', run: 'KeyO', up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' },
  teal: { pass: 'KeyF', shoot: 'KeyG', through: 'KeyY', dash: 'KeyH', lob: 'KeyT', run: 'KeyQ', up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD' },
  orange: { pass: 'KeyJ', shoot: 'KeyK', through: 'KeyU', dash: 'KeyL', lob: 'KeyI', run: 'KeyO', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' } };
const load = () => { try { return JSON.parse(localStorage.getItem('bk.v1')) || {}; } catch { return {}; } };
export const store = { night: false, mute: false, size: 3, view: 0, style: '2d', stick: 'Left', btn: 'Regular', star: 0, fx: !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches, ...load() };
export const save = () => { try { localStorage.setItem('bk.v1', JSON.stringify(store)); } catch {} };
export const keys = { solo: { ...DEF.solo, ...store.keys?.solo }, teal: { ...DEF.teal, ...store.keys?.teal }, orange: { ...DEF.orange, ...store.keys?.orange } };
const keep = () => { store.keys = keys; save(); };
export const resetKeys = (...w) => { for (const k of w) keys[k] = { ...DEF[k] }; keep(); };
export const useWASD = () => { keys.solo = { ...(keys.solo.up === 'KeyW' ? DEF.solo : DEF.wasd) }; keep(); };
export const rebind = (set, act, code) => { const o = keys[set], old = o[act]; for (const a of ACTIONS) if (o[a] === code) o[a] = old; o[act] = code; keep(); };
export const keyName = c => ({ ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', Slash: '/', Period: '.', Comma: ',', Semicolon: ';' })[c] || c.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ');

export const held = new Set(); export const touch = { on: false, mx: 0, mz: 0, down: {}, hit: {}, rel: {} };
const PAD = { pass: 0, shoot: 1, dash: 2, lob: 3, through: 7, run: 10 }, was = [{}, {}], ACT = ['pass', 'shoot', 'through', 'dash', 'lob', 'run'];
export const padPress = []; let padNav = 0;
export function onKey(m, two, code, down) { const sets = two ? ['teal', 'orange'] : ['solo']; let used = false; sets.forEach((s, i) => { for (const a of ACT) if (keys[s][a] === code) { m.input[i].down[a] = down; (down ? m.input[i].hit : m.input[i].rel)[a] = 1; used = true; } if (['up', 'down', 'left', 'right'].some(a => keys[s][a] === code)) used = true; }); return used; }
export function poll(m, two) { // called once per rendered frame
  const pads = [...(navigator.getGamepads?.() || [])].filter(p => p?.connected); padPress.length = 0;
  pads.slice(0, 2).forEach((p, i) => { const w = was[i], now = p.buttons.map(b => b.pressed); now.forEach((v, k) => { if (v && !w[k]) padPress.push(k); }); const ax = Math.abs(p.axes[0]) > .55 ? Math.sign(p.axes[0]) : 0; if (ax && !w.ax) padPress.push(ax > 0 ? 15 : 14); const ay = Math.abs(p.axes[1]) > .55 ? Math.sign(p.axes[1]) : 0; if (ay && !w.ay) padPress.push(ay > 0 ? 13 : 12);
    if (m) { const I = m.input[two && pads.length === 1 ? 1 : i] || m.input[0]; for (const a of ACT) { const k = PAD[a]; if (now[k] !== !!w[k]) { I.down[a] = now[k]; (now[k] ? I.hit : I.rel)[a] = 1; } } } was[i] = Object.assign({}, now, { ax, ay }); });
  if (!m) return; const sets = two ? ['teal', 'orange'] : ['solo'];
  sets.forEach((s, i) => { const k = keys[s], I = m.input[i], h = c => held.has(k[c]) ? 1 : 0; let x = h('right') - h('left'), z = h('down') - h('up'); const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } const g = pads[two && pads.length === 1 ? i - 1 : i]; if (g) { const dx = (g.buttons[15]?.pressed ? 1 : 0) - (g.buttons[14]?.pressed ? 1 : 0), dz = (g.buttons[13]?.pressed ? 1 : 0) - (g.buttons[12]?.pressed ? 1 : 0), ax = Math.hypot(g.axes[0], g.axes[1]) > .2 ? [g.axes[0], g.axes[1]] : [dx, dz]; if (Math.hypot(...ax) > Math.hypot(x, z)) [x, z] = ax; } if (!i && touch.on && Math.hypot(touch.mx, touch.mz) > .15) { x = touch.mx; z = touch.mz; } I.mx = x; I.mz = z; });
  for (const q of ['hit', 'rel']) { Object.assign(m.input[0][q], touch[q]); touch[q] = {}; } for (const a in touch.down) if (touch.down[a] !== undefined) { m.input[0].down[a] = touch.down[a]; if (!touch.down[a]) delete touch.down[a]; }
}
export const clearInput = m => { held.clear(); if (m) m.input = [blank(), blank()]; touch.down = {}; touch.hit = {}; touch.mx = touch.mz = 0; };
