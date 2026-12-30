// The football itself: ball flight, players, keepers, computer opponents. No drawing happens here.
import { clamp, lerp, damp, angDiff, PITCH } from './core.js';
import { ACT_LEN } from './kid.js';

const { L, W, goalW: GW, goalH: GH } = PITCH, G = 9.8, R = .15, rnd = Math.random, hyp = Math.hypot;
export const LEVELS = [
  { name: 'Just for kicks', speed: 3.7, react: .36, steal: .16, gap: 1.0, shot: 13, err: .85, range: 7, think: .55, keep: 2.3 },
  { name: 'Recess rivals', speed: 4.6, react: .25, steal: .30, gap: .72, shot: 16.5, err: .5, range: 9, think: .34, keep: 2.9 },
  { name: 'School champs', speed: 5.2, react: .17, steal: .46, gap: .5, shot: 19.5, err: .24, range: 11, think: .22, keep: 3.5 }];
const HUMAN = { speed: 5.1, react: .25, steal: .3, gap: .8, shot: 16, err: .5, range: 9, think: .4, keep: 2.9 };
const STRIKE = { bicycle: .34, header: .2, kick: .2 };
export const GOLD = [.6, .84];
export const PERFECT = .08; // tap shoot again within this many match seconds of the ball arriving, for a perfect overhead kick
export const COMBO_MAX = 5; // completed passes in a row that still add something to the next shot

export class Match {
  constructor({ mode, size = 3, level = 1, seconds = 90, target = 3, on }) {
    Object.assign(this, { mode, size, level, target, on, clock: seconds, score: [0, 0], time: 0, state: 'kick', stT: 0, slow: 1, wantSlow: 1, log: [], golden: false, combo: [0, 0], best: 0, perfects: 0, saves: 0 });
    this.humans = mode === '2p' ? [0, 1] : [0]; this.ctrl = [null, null]; this.input = [blank(), blank()];
    const looks = [['hero', 'june', 'mai'], ['ollie', 'zuri', 'tom']]; this.players = [];
    for (const team of [0, 1]) { for (let i = 0; i < size - 1; i++) this.players.push(this.#player(team, i, looks[team][i])); this.players.push(this.#player(team, 9, team ? 'keepO' : 'keepT', true)); }
    this.ball = { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: null, free: 0, gold: 0, target: null };
    if (mode === 'cpu' || mode === '2p') this.kickoff(0);
  }
  #player(team, i, look, keeper = false) { return { team, i, look, keeper, x: 0, y: 0, z: 0, vx: 0, vz: 0, face: 0, ph: rnd() * 6, act: null, t: 0, dir: 1, stam: 1, think: rnd() * .3, cool: 0, recv: 0, run: null, charge: -1, hold: 0, own: 0, react: 0, seed: rnd() * 6, off: false, mood: 'calm' }; }
  // Passes in a row make the next shot a little faster and the golden zone wider. Losing the ball ends the run.
  power(team) { return Math.max(0, Math.min(this.combo[team], COMBO_MAX) - 1) / (COMBO_MAX - 1); }
  gold(team) { return [GOLD[0] - .12 * this.power(team), GOLD[1] + .04 * this.power(team)]; }
  dir(team) { return team ? -1 : 1; }
  lvl(p) { return this.humans.includes(p.team) ? HUMAN : LEVELS[this.level]; }
  mates(p) { return this.players.filter(q => q.team === p.team && q !== p && !q.off); }
  foes(p) { return this.players.filter(q => q.team !== p.team && !q.off); }
  field(t) { return this.players.filter(q => q.team === t && !q.keeper && !q.off); }
  put(p, x, z, face) { Object.assign(p, { x, z, y: 0, vx: 0, vz: 0, act: null, t: 0, recv: 0, run: null, charge: -1, hold: 0, queue: null, mood: 'calm', off: false }); if (face !== undefined) p.face = face; }

  kickoff(team) {
    for (const t of [0, 1]) { const s = -this.dir(t), f = this.field(t), kick = t === team, face = Math.atan2(this.dir(t), 0); const spots = kick ? [[.45 * s, 0], [.6 * s, -4.4], [4.5 * s, 3.6]] : [[5.4 * s, -.6], [6.2 * s, 3.4], [8.5 * s, -4]]; f.forEach((p, i) => this.put(p, ...spots[i], face)); this.put(this.players.find(p => p.team === t && p.keeper), s * (L - .8), 0, face); }
    const p = this.field(team)[0]; this.give(p); this.ball.x = 0; this.ball.z = 0; this.state = 'kick'; this.stT = 0; this.kickTeam = team; for (const h of this.humans) this.ctrl[h] = this.field(h)[0]; this.log.length = 0; this.wantSlow = 1; this.combo = [0, 0];
  }
  give(p) { const b = this.ball; b.owner = p; b.last = p; b.air = null; b.vx = b.vy = b.vz = 0; b.gold = 0; b.target = null; p.own = 0; p.recv = 0; p.run = null; if (this.humans.includes(p.team)) this.ctrl[p.team] = p; }
  release(p, vx, vy, vz, hold = .32) { const b = this.ball; b.owner = null; b.last = p; b.free = hold; b.vx = vx; b.vy = vy; b.vz = vz; b.age = 0; for (const q of this.players) q.react = 0; }
  do(p, act) { p.act = act; p.t = 0; }
  busy(p) { return p.act && !['joy', 'sulk', 'sit', 'hold'].includes(p.act) && p.t < (ACT_LEN[p.act] || 0) * (['kick', 'pass', 'poke', 'throw'].includes(p.act) ? .55 : 1); }

  // ---- choosing and playing passes
  bestMate(p, ax, az, { space = false } = {}) {
    const d = this.dir(p.team), has = hyp(ax, az) > .2; let best = null, bs = -1e9; for (const m of this.mates(p)) { const dx = m.x - p.x, dz = m.z - p.z, D = hyp(dx, dz) || 1; const al = has ? (dx * ax + dz * az) / D / hyp(ax, az) : (dx * Math.sin(p.face) + dz * Math.cos(p.face)) / D * .6; let open = 3; for (const f of this.foes(p)) open = Math.min(open, segDist(f.x, f.z, p.x, p.z, m.x, m.z)); let s = al * (has ? 3.2 : 1.6) - D / 13 + open * .35 + dx * d * .05; if (m.keeper) s -= has && al > .8 ? 1 : 4; if (s > bs) { bs = s; best = m; } } return best;
  }
  pass(p, m, kind) {
    if (!m) return; const b = this.ball, d = this.dir(p.team); let tx = m.x + m.vx * .35, tz = m.z + m.vz * .35; if (kind === 'through') { const inp = this.input[p.team]; tx = m.x + d * 4.6; tz = clamp(m.z + (this.ctrl[p.team] === p ? inp.mz * 2.6 : 0) + m.vz * .3, -W + .8, W - .8); tx = clamp(tx, -L + 1.5, L - 1.5); m.run = { x: tx, z: tz, t: 1.7 }; }
    const dx = tx - b.x, dz = tz - b.z, D = hyp(dx, dz) || 1; let v, vy = 0; if (kind === 'lob') { const T = clamp(D / 9.5, .72, 1.5); v = D / T; vy = (1.05 - b.y + .5 * G * T * T) / T; } else { v = clamp(5.6 + D * .72, 7.2, 16.5); if (kind === 'through') v *= .93; }
    p.face = Math.atan2(dx, dz); const hands = p.act === 'hold'; this.do(p, hands ? 'throw' : 'pass'); if (hands && kind !== 'lob') { b.y = .9; vy = 1; } this.release(p, dx / D * v, vy, dz / D * v); this.ball.target = m; m.recv = kind === 'lob' ? 2 : 1.6; p.hold = 0; if (this.humans.includes(p.team)) this.ctrl[p.team] = m; this.on('kick', kind === 'lob' ? .7 : .5, b); this.on('did', kind, p, m);
  }
  shoot(p, ty, tz, speed, gold, act = 'kick') {
    const b = this.ball, gx = this.dir(p.team) * L, dx = gx - b.x, dz = tz - b.z, D = hyp(dx, dz) || 1, T = D / speed; if (act) { p.face = Math.atan2(dx, dz); this.do(p, act); p.t = .16; } b.perfect = 0; this.release(p, dx / T, (ty - b.y + .5 * G * T * T) / T, dz / T, .4); b.gold = gold ? 1.6 : 0; b.shot = p; b.shotT = this.time; p.charge = -1; this.on('kick', gold ? 1 : .85, b); this.on('did', 'shot', p, gold);
  }
  // meet a dropping ball first time: header, volley or the overhead kick this game is named after
  findAerial(p) {
    const b = this.ball; if (b.owner || (b.y < .55 && b.vy < 2)) return null; let best = null, bs = 9, x = b.x, y = b.y, z = b.z, vy = b.vy; for (let t = 0; t < .95; t += .03) { x += b.vx * .03; z += b.vz * .03; vy -= G * .03; y += vy * .03; if (y < .5) break; const reach = hyp(x - p.x, z - p.z); if (reach > .8 + t * 4.4 || y > 2.35 || t < .1) continue; const s = Math.abs(y - 1.6) + reach * .25 + (t < .3 ? .4 : 0); if (s < bs) { bs = s; best = { t, x, y, z }; } } return best;
  }
  aerial(p, aim = 0) { const h = this.findAerial(p); if (!h || p.queue) return false; const near = Math.abs(this.dir(p.team) * L - h.x) < 15; const act = h.y > .98 && near && h.t > .16 ? 'bicycle' : h.y > 1.15 ? 'header' : 'kick'; p.queue = { ...h, act, at: this.time + h.t, x0: p.x, z0: p.z, t0: this.time, aim }; if (act === 'bicycle') { p.peak = clamp(h.y - 1.27, -.34, 1); this.wantSlow = .36; this.on('bicycle', p); } return true; }
  #runQueue(p, dt) {
    const q = p.queue, d = this.dir(p.team), left = q.at - this.time, b = this.ball, back = .12; const k = clamp((this.time - q.t0) / Math.max(.05, q.at - q.t0)); p.x = lerp(q.x0, q.x + (q.act === 'bicycle' ? -d * back : -d * .3), k); p.z = lerp(q.z0, q.z, k); p.vx = p.vz = 0; p.face += angDiff(p.face, Math.atan2(q.act === 'bicycle' ? -d : d, 0)) * Math.min(1, dt * 14);
    if (left <= STRIKE[q.act] && p.act !== q.act) this.do(p, q.act); if (p.act === 'kick') p.t = Math.max(p.t, .0);
    if (b.owner || (b.last !== q.last && q.last)) { p.queue = null; this.wantSlow = 1; return; } q.last = b.last;
    if (left <= 0) { p.queue = null; b.x = q.x; b.y = q.y; b.z = q.z; const inp = this.ctrl[p.team] === p ? this.input[p.team] : null, side = inp && Math.abs(inp.mz) > .3 ? Math.sign(inp.mz) : q.aim || Math.sign(rnd() - .5); const ace = q.perfect; this.shoot(p, ace ? .75 + rnd() * .85 : q.act === 'header' ? .5 + rnd() * .8 : .6 + rnd() * .95, side * (ace ? 1.22 + rnd() * .3 : 1.05 + rnd() * .45), ace ? 23.6 : q.act === 'bicycle' ? 21 : 17, q.act === 'bicycle', null); b.air = q.act; if (ace) { b.perfect = 1; if (this.humans.includes(p.team)) this.perfects++; } this.on('strike', q.act, p, ace, q.tap); this.slowTill = this.time + .12; }
  }

  // ---- main loop
  step(dt) {
    if (this.slowTill && this.time > this.slowTill) { this.wantSlow = 1; this.slowTill = 0; } this.slow = damp(this.slow, this.wantSlow, 12, dt); dt *= this.slow; this.time += dt; this.stT += dt; const b = this.ball;
    if (this.state === 'kick') { const hum = this.humans.includes(this.kickTeam), i = this.input[this.kickTeam]; if (this.stT > .5 && (hum ? (hyp(i.mx, i.mz) > .2 || i.hit.pass || i.hit.through || i.hit.lob || i.hit.shoot) : this.stT > 1.1)) { this.state = 'play'; this.on('whistle', 1); } }
    if (this.state === 'play' && (this.mode === 'cpu' || this.mode === '2p')) { if (!this.golden) { this.clock -= dt; if (this.clock <= 0) { this.clock = 0; if (this.score[0] === this.score[1]) { this.golden = true; this.on('golden'); } else if (b.owner || b.y < .6) this.finish(); } } }
    const live = this.state === 'play'; for (const h of this.humans) if (live) this.#human(h, dt);
    for (const p of this.players) if (!p.off) this.#move(p, dt, live); if (live) { this.#separate(); this.#ball(dt); } else if (this.state === 'goal' || this.state === 'over') this.#fly(dt, true); else this.#carry(dt);
    for (const i of this.input) { i.hit = {}; i.rel = {}; } this.#record(dt);
  }
  finish() { this.state = 'over'; this.stT = 0; const w = this.score[0] === this.score[1] ? -1 : this.score[0] > this.score[1] ? 0 : 1; for (const p of this.players) { p.act = p.team === w ? 'joy' : 'sulk'; p.t = 0; p.mood = p.team === w ? 'joy' : 'calm'; p.queue = null; p.vx = p.vz = 0; } this.wantSlow = 1; this.on('over', w); }

  #human(h, dt) {
    const I = this.input[h], b = this.ball; let p = this.ctrl[h]; if (!p || p.off) p = this.ctrl[h] = this.field(h)[0]; const mine = b.owner?.team === h;
    if (mine && b.owner !== p) p = this.ctrl[h] = b.owner; const len = hyp(I.mx, I.mz); this.passTo = this.passTo || []; this.passTo[h] = mine ? this.bestMate(p, I.mx, I.mz) : null;
    if (p.queue) { const q = p.queue; if (I.hit.shoot && q.act === 'bicycle' && !q.tap) { q.tap = 1; q.perfect = q.at - this.time <= PERFECT; } return; } const busy = this.busy(p); p.wish = busy ? null : { x: I.mx, z: I.mz, s: clamp(len), dash: I.down.dash && p.stam > .02 };
    if (mine) {
      if (p.keeper) { p.hold += dt; if (I.hit.pass || I.hit.shoot || I.hit.through) this.pass(p, this.passTo[h], 'pass'); else if (I.hit.lob || p.hold > 4) this.pass(p, this.passTo[h] || this.mates(p)[0], 'lob'); return; }
      if (busy) return;
      if (I.hit.pass) return this.pass(p, this.passTo[h], 'pass'); if (I.hit.through) return this.pass(p, this.bestMate(p, I.mx || this.dir(h), I.mz), 'through'); if (I.hit.lob) return this.pass(p, this.passTo[h], 'lob');
      if (I.hit.run) { const m = this.bestMate(p, this.dir(h), I.mz); if (m && !m.keeper) { m.run = { x: clamp(m.x + this.dir(h) * 7, -L + 2, L - 3), z: m.z, t: 2 }; this.on('say', 'Run!', m); } }
      if (I.hit.shoot && p.charge < 0) { p.charge = 0; p.aimZ = 0; }
      if (p.charge >= 0) { p.charge = Math.min(1.12, p.charge + dt / .85); p.aimZ = clamp(p.aimZ + I.mz * dt * 4.4, -GW + .2, GW - .2); p.aimY = lerp(.35, 1.75, clamp(p.charge)); if (p.wish) p.wish.s *= .45;
        if (!I.down.shoot) { const c = p.charge, [g0, g1] = this.gold(h), gold = c >= g0 && c <= g1, far = clamp((Math.abs(this.dir(h) * L - p.x) - 9) / 16); const e = gold ? .08 + far * .5 : .32 + far * 1.1 + (c > 1 ? .5 : 0); this.shoot(p, Math.max(.2, p.aimY + (rnd() - .35) * e), p.aimZ + (rnd() - .5) * 2 * e, (gold ? 21.5 : 11 + clamp(c) * 7.5) * (1 + .1 * this.power(h)), gold); if (gold) this.on('gold', p); } }
      return;
    }
    p.charge = -1; const loose = !b.owner;
    if (I.hit.shoot) { if (loose && this.aerial(p)) return; if (!loose || hyp(b.x - p.x, b.z - p.z) < 1.6) { if (!busy && p.cool <= 0) { this.do(p, 'poke'); p.cool = .45; this.#tackle(p, .8, 1.2); } } p.wantShot = .5; }
    else if (loose && p.wantShot > 0 && I.down.shoot && this.aerial(p)) { p.wantShot = 0; return; } p.wantShot = Math.max(0, (p.wantShot || 0) - dt);
    if (I.hit.through && !busy) { const dx = b.x - p.x, dz = b.z - p.z; if (len < .2 || hyp(dx, dz) < 3) p.face = Math.atan2(dx + b.vx * .15, dz + b.vz * .15); else p.face = Math.atan2(I.mx, I.mz); this.do(p, 'slide'); p.hitSlide = false; this.on('slide', p); return; }
    if (I.hit.lob || I.hit.run) { const c = this.field(h).filter(q => q !== p).sort((a, c) => hyp(a.x - b.x, a.z - b.z) - hyp(c.x - b.x, c.z - b.z)); if (c[0]) { this.ctrl[h] = c[0]; p.wish = null; this.on('did', 'switch', c[0]); return; } }
    const chase = I.down.pass && !loose || (loose && p.recv > 0 && len < .3) || (loose && I.down.pass); if (chase && !busy) { const t = this.#intercept(p); const d = hyp(t.x - p.x, t.z - p.z); p.wish = { x: t.x - p.x, z: t.z - p.z, s: d < .2 ? 0 : 1, dash: I.down.dash }; if (!loose && I.down.pass) { p.pressing = (p.pressing || 0) + dt; if (hyp(b.x - p.x, b.z - p.z) < .85 && p.cool <= 0) { this.do(p, 'poke'); p.cool = .6; this.#tackle(p, .55, 1.05); } } }
    else if (loose && p.recv > 0 && p.wish) { const t = this.#intercept(p); p.wish.x += (t.x - p.x) * .5; p.wish.z += (t.z - p.z) * .5; }
  }
  #tackle(p, chance, reach) { const b = this.ball, o = b.owner; if (!o || o.team === p.team || o.keeper || hyp(b.x - p.x, b.z - p.z) > reach || o.own < .35) return false; if (rnd() > chance) return false; o.cool = .7; o.charge = -1; if (rnd() < .6) this.give(p); else { const a = p.face + (rnd() - .5); this.release(p, Math.sin(a) * 4.5, 1, Math.cos(a) * 4.5, .12); } this.combo[o.team] = 0; this.on('stolen', p, o); return true; }
  #intercept(p) { const b = this.ball; if (b.owner) return { x: b.x + b.owner.vx * .22 + this.dir(b.owner.team) * .2, z: b.z + b.owner.vz * .22 }; let x = b.x, z = b.z, y = b.y, vx = b.vx, vz = b.vz, vy = b.vy; const v = this.lvl(p).speed + .4; for (let t = 0; t < 2.2; t += .08) { if (y < 1.1 && hyp(x - p.x, z - p.z) < v * t + .3) return { x, z }; x += vx * .08; z += vz * .08; vy -= G * .08; y += vy * .08; if (y <= R) { y = R; vy = Math.abs(vy) > 1.2 ? Math.abs(vy) * .5 : 0; const f = Math.max(0, 1 - .08 * (.42 + 1.6 / (hyp(vx, vz) + .3))); vx *= f; vz *= f; } } return { x: clamp(x, -L, L), z: clamp(z, -W - .8, W + .8) }; }

  // ---- movement for everybody, computer brains included
  #move(p, dt, live) {
    p.cool = Math.max(0, p.cool - dt); p.recv = Math.max(0, p.recv - dt); if (p.run && (p.run.t -= dt) <= 0) p.run = null; if (this.ball.owner === p) p.own += dt; if (p.act) { p.t += dt; if (ACT_LEN[p.act] && p.t >= ACT_LEN[p.act]) { p.act = null; p.y = 0; } }
    if (p.act === 'bicycle') p.y = Math.sin(clamp(p.t / .72) * Math.PI) * (p.peak ?? .6); else if (p.act === 'header') p.y = Math.max(0, Math.sin(clamp(p.t / .42) * Math.PI) * .42); else if (p.act === 'dive') p.y = Math.max(0, Math.sin(clamp(p.t / .5) * Math.PI) * .28); else p.y = 0;
    if (p.queue && live) return this.#runQueue(p, dt); if (!live) { if (!['joy', 'sulk'].includes(p.act)) { p.vx = damp(p.vx, 0, 6, dt); p.vz = damp(p.vz, 0, 6, dt); p.x += p.vx * dt; p.z += p.vz * dt; } return; }
    const human = this.humans.includes(p.team) && this.ctrl[p.team] === p && !(p.keeper && this.ball.owner !== p); let w = p.wish; if (!human) w = p.keeper ? this.#keeper(p, dt) : this.#brain(p, dt); p.wish = null;
    if (p.act === 'slide') { const v = p.t < .5 ? 7.6 * (1 - p.t * .9) : 1; p.vx = Math.sin(p.face) * v; p.vz = Math.cos(p.face) * v; this.#slideHit(p); }
    else if (p.act === 'dive') { const v = p.t < .42 ? this.lvl(p).keep : 0; p.vx = damp(p.vx, 0, 8, dt); p.vz = damp(p.vz, p.dvz * v, 30, dt); this.#save(p); }
    else if (p.act === 'fall') { p.vx = damp(p.vx, 0, 5, dt); p.vz = damp(p.vz, 0, 5, dt); }
    else { const has = this.ball.owner === p, top = this.lvl(p).speed * (has ? .93 : 1), busy = this.busy(p); let s = 0, dx = 0, dz = 0; if (w && !(busy && p.act !== 'kick' && p.act !== 'pass')) { const n = hyp(w.x, w.z); if (n > .01) { dx = w.x / n; dz = w.z / n; s = clamp(w.s ?? 1); } } const dash = w?.dash && s > .3 && p.stam > .02; p.stam = clamp(p.stam + dt * (dash ? -.42 : .2)); const v = top * s * (dash ? 1.42 : 1) * (busy ? .5 : 1); p.vx = damp(p.vx, dx * v, 11, dt); p.vz = damp(p.vz, dz * v, 11, dt); p.dash = dash; if (s > .08 && !busy) p.face += angDiff(p.face, Math.atan2(dx, dz)) * Math.min(1, dt * (has ? 11 : 14)); else if (s <= .08 && !has && !busy) { const b = this.ball; p.face += angDiff(p.face, Math.atan2(b.x - p.x, b.z - p.z)) * Math.min(1, dt * 7); } }
    p.x = clamp(p.x + p.vx * dt, -L - 1.2, L + 1.2); p.z = clamp(p.z + p.vz * dt, -W - 1, W + 1); const sp = hyp(p.vx, p.vz); p.ph += dt * (3.2 + sp * 1.75) * (sp > .2 ? 1 : 0);
  }
  #separate() { const a = this.players; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const p = a[i], q = a[j]; if (p.off || q.off || p.queue || q.queue) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz) || .01; if (d < .46) { const k = (.46 - d) / 2 / d; p.x -= dx * k; p.z -= dz * k; q.x += dx * k; q.z += dz * k; } } }
  #slideHit(p) { const b = this.ball; if (p.hitSlide || p.t > .5) return; const fx = p.x + Math.sin(p.face) * .4, fz = p.z + Math.cos(p.face) * .4; if (b.y < .7 && hyp(b.x - fx, b.z - fz) < .72 && !(b.owner && b.owner.keeper)) { const o = b.owner; if (o === p || (o && o.team === p.team)) return; p.hitSlide = true; if (o) { this.combo[o.team] = 0; this.do(o, 'fall'); o.charge = -1; this.on('stolen', p, o, 'slide'); } this.release(p, Math.sin(p.face) * 4.6 + p.vx * .3, 1.2, Math.cos(p.face) * 4.6 + p.vz * .3, .15); this.on('kick', .6, b); this.on('did', 'slide', p); } }

  #brain(p, dt) {
    const b = this.ball, d = this.dir(p.team), o = b.owner, LV = this.lvl(p), T = this.trainAI; if (T) { const r = T(p, dt); if (r !== undefined) return r; } if (this.busy(p)) return null; const go = (x, z, s = 1, dash) => { const dx = x - p.x, dz = z - p.z, D = hyp(dx, dz); return { x: dx, z: dz, s: D < .25 ? 0 : clamp(D / 1.2) * s, dash }; };
    if (o === p) return this.#carrier(p, dt);
    if (!o && p.recv > 0) { const t = this.#intercept(p); if (!this.humans.includes(p.team) && b.y > .9 && rnd() < dt * (1 + this.level * 1.6)) this.aerial(p, Math.sign(rnd() - .5)); return go(t.x, t.z); } if (p.run) return go(p.run.x, p.run.z, 1, true);
    const team = this.field(p.team), near = (x, z) => team.filter(q => !(this.humans.includes(p.team) && this.ctrl[p.team] === q)).sort((q, r) => hyp(q.x - x, q.z - z) - hyp(r.x - x, r.z - z))[0];
    if (!o && !(b.target && b.target.team === p.team && b.target.recv > 0)) { if (near(b.x, b.z) === p) { const t = this.#intercept(p); return go(t.x, t.z); } }
    const ours = o ? o.team === p.team : b.last?.team === p.team;
    if (ours) { const c = o || b.target || p, slot = team.filter(q => q !== c).indexOf(p), side = slot % 2 ? 1 : -1; const base = c.z > 1 ? -1 : c.z < -1 ? 1 : side; let tx = b.x + d * (slot ? -2.5 : 5.2) + Math.sin(this.time * .7 + p.seed) * 1.4, tz = clamp((slot ? -base : base) * 4.6 + Math.sin(this.time * .5 + p.seed) * 1.5, -W + 1.2, W - 1.2); if (o?.keeper) { tx = o.x + d * (slot ? 6 : 10); tz = side * 4.5; } tx = clamp(tx, -L + 3, L - 3.4); return go(tx, tz, .92); }
    const gx = -d * L, first = near(b.x, b.z) === p; if (first) { if (o?.keeper) return go(o.x + (0 - o.x) * .4, o.z * .5); const D = hyp(b.x - p.x, b.z - p.z), mate = this.humans.includes(p.team); if (o && D < .92 && p.cool <= 0) { p.cool = LV.gap * (mate ? 1.8 : 1) * (.7 + rnd() * .6); this.do(p, 'poke'); this.#tackle(p, LV.steal * (o.dash ? .55 : 1), 1.05); } else if (o && !mate && this.level > 0 && D < 2.2 && D > 1.2 && p.cool <= 0 && rnd() < dt * .22 * this.level) { p.face = Math.atan2(b.x + (o.vx || 0) * .2 - p.x, b.z + (o.vz || 0) * .2 - p.z); this.do(p, 'slide'); p.hitSlide = false; p.cool = 1.4; return null; } const gapX = mate ? -d * 1.3 : -d * .1; const t = this.#intercept(p); return go(t.x + gapX, t.z, 1, !mate && this.level === 2 && D > 4); }
    const foe = this.foes(p).filter(q => !q.keeper && q !== o).sort((q, r) => Math.abs(q.x - gx) - Math.abs(r.x - gx))[Math.max(0, team.filter(q => near(b.x, b.z) !== q).indexOf(p)) % Math.max(1, team.length - 1)]; if (foe) return go(lerp(foe.x, gx, .22), lerp(foe.z, 0, .25), .95); return go(lerp(b.x, gx, .5), b.z * .4);
  }
  #carrier(p, dt) {
    const b = this.ball, d = this.dir(p.team), LV = this.lvl(p), gx = d * L, D = hyp(gx - p.x, p.z); p.think -= dt; let foe = null, fd = 9; for (const f of this.foes(p)) if (!f.keeper) { const q = hyp(f.x - p.x, f.z - p.z); if (q < fd) { fd = q; foe = f; } }
    if (p.think <= 0 && p.own > .25) { p.think = LV.think * (.7 + rnd() * .7); const ang = Math.abs(p.z) / Math.max(1, Math.abs(gx - p.x));
      if (D < LV.range && ang < 1.5 && rnd() < .62) { const k = this.players.find(q => q.keeper && q.team !== p.team && !q.off), s = k && rnd() < .35 + this.level * .3 ? -Math.sign(k.z || rnd() - .5) : Math.sign(rnd() - .5); this.shoot(p, .3 + rnd() * 1.3 + rnd() * LV.err * .6, s * (1.15 + rnd() * .35) + (rnd() - .5) * 2 * LV.err, LV.shot, this.level === 2 && rnd() < .3); return null; }
      if (fd < 1.9 && rnd() < .5 || rnd() < .07) { const m = this.bestMate(p, d, rnd() - .5); if (m && !m.keeper) { const lane = Math.min(9, ...this.foes(p).map(f => segDist(f.x, f.z, p.x, p.z, m.x, m.z))); this.pass(p, m, lane < .8 || (Math.abs(p.z) > 4.5 && Math.abs(gx - m.x) < 10) ? 'lob' : rnd() < .3 ? 'through' : 'pass'); return null; } } }
    let ax = gx - d * 4 - p.x, az = lerp(-p.z, Math.sin(p.seed + this.time * .4) * 4 - p.z, .5); const n = hyp(ax, az) || 1; ax /= n; az /= n; if (foe && fd < 3 && (foe.x - p.x) * d > -.4) { const side = Math.sign(p.z - foe.z || 1) * (Math.abs(p.z) > W - 1.6 ? -1 : 1), k = (3 - fd) / 3 * 1.7; az += side * k; ax *= 1 - k * .25; } return { x: ax, z: az, s: 1, dash: this.level > 0 && fd < 1.8 && p.stam > .3 };
  }
  #keeper(p, dt) {
    const b = this.ball, d = this.dir(p.team), gx = -d * L, LV = this.lvl(p); if (b.owner === p) { p.hold += dt; if (!this.humans.includes(p.team) && p.hold > 1.1 && p.act === 'hold') { const m = this.bestMate(p, d, rnd() - .5); this.pass(p, m, hyp(m.x - p.x, m.z - p.z) > 9 ? 'lob' : 'pass'); } return null; } if (this.busy(p)) return null;
    const incoming = !b.owner && b.vx * -d > 6; if (incoming && b.last?.team !== p.team) { p.react += dt; const T = (gx + d * .35 - b.x) / b.vx, z = b.z + b.vz * T, y = Math.max(R, b.y + b.vy * T - .5 * G * T * T); if (T > -.05 && T < .75 && p.react > LV.react && Math.abs(z) < GW + .55 && y < GH + .4) { const dz = z - p.z; if (Math.abs(dz) > .48) { this.do(p, 'dive'); p.face = Math.atan2(d, 0); p.dvz = Math.sign(dz); p.dir = Math.sign(dz) * -d; p.t = .02; return null; } return { x: 0, z: dz, s: clamp(Math.abs(dz) * 3) }; } }
    this.#save(p); const far = hyp(b.x - gx, b.z), out = !b.owner && hyp(b.x - p.x, b.z - p.z) < 2.6 && Math.abs(b.x - gx) < 4.5 && b.y < 1 && hyp(b.vx, b.vz) < 6; if (out) return { x: b.x - p.x, z: b.z - p.z, s: 1 }; const k = clamp(far / 14, .35, 1.6), tx = gx + d * .75 * k, tz = clamp(b.z * .28 / Math.max(.8, k), -1.05, 1.05), dx = tx - p.x, dz = tz - p.z, D = hyp(dx, dz); return { x: dx, z: dz, s: D < .08 ? 0 : clamp(D * 1.6, 0, .8) };
  }
  #save(p) {
    const b = this.ball; if (b.owner || (b.last === p && b.free > 0) || this.state !== 'play') return; const dive = p.act === 'dive', s = dive ? p.dvz : 0, dz = b.z - p.z; const inz = dive ? (dz * s > -.35 && dz * s < 1.02) : Math.abs(dz) < .5; if (!inz || Math.abs(b.x - p.x) > .5 || b.y > (dive ? 1.55 : 1.8)) return; const v = hyp(b.vx, b.vy, b.vz), shot = b.shot && v > 8; if (b.gold > 0 && rnd() < (b.perfect ? .4 : .3) && dive) { return; }
    if (v < 15.5 || rnd() < .4 - (dive ? .15 : 0)) { this.give(p); p.hold = 0; p.act = dive ? p.act : 'hold'; p.catch = 1; } else { this.release(p, this.dir(p.team) * (3 + rnd() * 3), 2.5 + rnd() * 2, (s || Math.sign(rnd() - .5)) * (3.5 + rnd() * 3), .35); } if (shot) { if (p.team === 1) this.saves++; this.on('saved', p); b.shot = null; }
  }

  // ---- the ball
  #carry(dt) { const b = this.ball, o = b.owner; if (!o) return; if (o.keeper && o.act !== 'kick') { if (o.act !== 'dive') o.act = o.act === 'throw' ? o.act : 'hold'; b.x = damp(b.x, o.x + Math.sin(o.face) * .27, 30, dt); b.z = damp(b.z, o.z + Math.cos(o.face) * .27, 30, dt); b.y = damp(b.y, o.act === 'dive' ? .3 : .92, 20, dt); return; } const v = hyp(o.vx, o.vz), k = .4 + clamp(v / 6) * .2 + Math.max(0, Math.sin(o.ph * 1)) * v * .028, fx = o.x + Math.sin(o.face) * k, fz = o.z + Math.cos(o.face) * k; const px = b.x, pz = b.z; b.x = damp(b.x, fx, 20, dt); b.z = damp(b.z, fz, 20, dt); b.y = damp(b.y, R, 14, dt); b.vx = (b.x - px) / Math.max(dt, .001); b.vz = (b.z - pz) / Math.max(dt, .001); b.vy = 0; }
  #ball(dt) {
    const b = this.ball; b.free = Math.max(0, b.free - dt); b.age = (b.age || 0) + dt; if (b.owner) return this.#carry(dt); this.#fly(dt); if (this.state !== 'play') return;
    let best = null, bd = .56; for (const p of this.players) { if (p.off || p.keeper || p.queue || (b.last === p && b.free > 0) || ['fall', 'dive', 'slide', 'bicycle'].includes(p.act)) continue; if (p.cool > .5) continue; const d = hyp(b.x - p.x, b.z - p.z); if (d < bd && b.y < 1.15) { bd = d; best = p; } }
    if (best) { const v = hyp(b.vx, b.vy, b.vz), exp = best === b.target; if (this.players.some(p => p.queue) && b.y > .6) return; if (v > (exp ? 19 : 12.5) || (v > 9 && !exp && best.team !== b.last?.team && rnd() < .5)) { b.vx *= -.18; b.vz = b.vz * .3 + (rnd() - .5) * 4; b.vy = Math.abs(b.vy) * .3 + 1; b.last = best; b.free = .2; b.shot = null; this.on('kick', .35, b); } else { const from = b.last; this.give(best); if (from && from !== best) { if (from.team === best.team) { this.combo[best.team]++; this.combo[1 - best.team] = 0; this.best = Math.max(this.best, this.combo[0]); if (this.combo[best.team] > 1) this.on('combo', best.team, this.combo[best.team]); } else this.combo = [0, 0]; } this.on('trap', best, from); } }
  }
  #fly(dt, net) {
    const b = this.ball; b.gold = Math.max(0, b.gold - dt); if (b.owner) return this.#carry(dt); const x0 = b.x; b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const air = Math.exp(-.06 * dt); b.vx *= air; b.vz *= air;
    if (b.y < R) { b.y = R; if (b.vy < -1.1) { this.on('bounce', -b.vy, b); b.vy *= -.56; b.vx *= .86; b.vz *= .86; } else b.vy = 0; } if (b.y <= R + .001) { const v = hyp(b.vx, b.vz); if (v > 0) { const nv = Math.max(0, v - (1.6 + v * .42) * dt); b.vx *= nv / v; b.vz *= nv / v; } }
    const s = Math.sign(b.x), ax = Math.abs(b.x); if (this.inNet) { const back = L + 1.5 - b.y * .4; if (ax > back) { b.x = s * back; b.vx *= -.12; b.vz *= .4; } if (Math.abs(b.z) > GW - R) { b.z = Math.sign(b.z) * (GW - R); b.vz *= -.2; } if (ax < L + .2) { b.x = s * (L + .2); b.vx = 0; } if (b.y > GH - R) { b.y = GH - R; b.vy *= -.2; } return; } if (net) return;
    if (ax > L && Math.abs(x0) <= L) { const az = Math.abs(b.z); if (b.y < GH + R && (Math.abs(az - GW) < .15 || (az < GW && b.y > GH - .1))) { b.x = s * (L - .02); b.vx *= -.62; b.vz *= .9; this.on('post', b); b.shot = null; return; } if (az < GW && b.y < GH) return this.#goal(s > 0 ? 0 : 1); }
    if (ax > L + 1.7 || (ax > L + .4 && hyp(b.vx, b.vz) < 1.5)) { const k = this.players.find(p => p.keeper && p.team === (s > 0 ? 1 : 0)); if (k.off) { b.x = s * (L - 2); b.vx *= -.3; } else { this.put(k, s * (L - .9), 0, Math.atan2(-s, 0)); this.give(k); k.act = 'hold'; k.hold = 0; b.x = k.x; b.z = k.z; this.on('out'); } }
    if (Math.abs(b.z) > W + 1.1) { b.z = Math.sign(b.z) * (W + 1.1); b.vz *= -.45; b.vx *= .8; this.on('bounce', 2, b); }
  }
  #goal(team) { const b = this.ball; this.inNet = true; this.score[team]++; this.state = 'goal'; this.stT = 0; b.vx *= .55; b.vz *= .5; const by = b.last?.team === team ? b.last : b.shot?.team === team ? b.shot : null; this.scorer = by; for (const p of this.players) { p.queue = null; p.charge = -1; if (p.act !== 'bicycle' || p.t > .8) { p.act = p.team === team ? 'joy' : 'sulk'; p.t = 0; } p.mood = p.team === team ? 'joy' : 'calm'; } this.on('goal', team, by, b.air && by ? b.air : null, b); b.air = null; b.shot = null; }
  afterGoal(team) { this.inNet = false; if (this.golden || this.score[team] >= this.target) return this.finish(); this.kickoff(1 - team); }
  #record() { const b = this.ball; this.log.push({ t: this.time, b: [b.x, b.y, b.z, b.gold], p: this.players.map(p => [p.x, p.y, p.z, p.face, p.act, p.t, p.ph, hyp(p.vx, p.vz), p.dir, p.keeper]) }); if (this.log.length > 330) this.log.shift(); }
}
export const blank = () => ({ mx: 0, mz: 0, down: {}, hit: {}, rel: {} });
const segDist = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), .08, 1); return hyp(px - ax - dx * t, pz - az - dz * t); };
