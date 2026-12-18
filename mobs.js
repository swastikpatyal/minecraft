import * as THREE from 'three';
import { moveEntity, collides, CH } from './world.js';
import { mulberry } from './noise.js';

// Original creatures, built from boxes with procedurally painted skins.
const rng = mulberry(4242);
const texCache = new Map();
function skin(col, face) {
  const key = col.join(',') + (face || '');
  if (texCache.has(key)) return texCache.get(key);
  const cv = document.createElement('canvas'); cv.width = cv.height = 8;
  const g = cv.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const d = (rng() - 0.5) * 26;
    g.fillStyle = `rgb(${col[0] + d | 0},${col[1] + d | 0},${col[2] + d | 0})`; g.fillRect(x, y, 1, 1);
  }
  if (face === 'shambler') { g.fillStyle = '#ffb030'; g.fillRect(1, 3, 2, 1); g.fillRect(5, 3, 2, 1); g.fillStyle = '#2a1a22'; g.fillRect(2, 6, 4, 1); }
  if (face === 'skitter') { g.fillStyle = '#ff3030'; g.fillRect(1, 2, 1, 1); g.fillRect(3, 2, 2, 1); g.fillRect(6, 2, 1, 1); g.fillRect(2, 4, 1, 1); g.fillRect(5, 4, 1, 1); }
  if (face === 'cute') { g.fillStyle = '#1a1a1a'; g.fillRect(1, 3, 1, 2); g.fillRect(6, 3, 1, 2); }
  if (face === 'snout') { g.fillStyle = '#1a1a1a'; g.fillRect(1, 2, 1, 1); g.fillRect(6, 2, 1, 1); g.fillStyle = '#e8a0a0'; g.fillRect(2, 5, 4, 3); g.fillStyle = '#6a3a3a'; g.fillRect(3, 6, 1, 1); g.fillRect(5, 6, 1, 1); }
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter;
  texCache.set(key, t); return t;
}
const mkMat = (col, face) => new THREE.MeshBasicMaterial({ map: skin(col, face), toneMapped: false });

const P = (name, s, p, col, o = {}) => ({ name, s, p, col, o: o.o || [0, 0, 0], role: o.role, rest: o.rest || [0, 0, 0], face: o.face });

export const MOBDEF = {
  shambler: {
    label: 'Shambler', hostile: true, hp: 12, speed: 2.1, hw: 0.3, h: 1.85, dmg: 3, drop: 'coal', sight: 20,
    parts: [
      P('legL', [.25, .72, .25], [-.14, .72, 0], [64, 58, 96], { o: [0, -.36, 0], role: 'legA' }),
      P('legR', [.25, .72, .25], [.14, .72, 0], [64, 58, 96], { o: [0, -.36, 0], role: 'legB' }),
      P('body', [.55, .72, .3], [0, 1.08, 0], [96, 84, 128]),
      P('armL', [.2, .7, .2], [-.38, 1.4, 0], [120, 148, 112], { o: [0, -.3, 0], role: 'armA', rest: [-1.35, 0, 0] }),
      P('armR', [.2, .7, .2], [.38, 1.4, 0], [120, 148, 112], { o: [0, -.3, 0], role: 'armB', rest: [-1.35, 0, 0] }),
      P('head', [.46, .46, .46], [0, 1.64, .04], [118, 146, 110], { face: 'shambler', role: 'head' }),
    ],
  },
  skitter: {
    label: 'Skitter', hostile: true, hp: 9, speed: 3.3, hw: 0.45, h: 0.75, dmg: 2, drop: 'coal', sight: 16,
    parts: [
      P('body', [.9, .32, .7], [0, .5, 0], [44, 36, 56]),
      P('head', [.42, .32, .36], [0, .5, .5], [60, 40, 70], { face: 'skitter', role: 'head' }),
      ...[-1, 1].flatMap(sd => [-.24, 0, .24].map((z, i) => P('leg', [.08, .5, .08], [sd * .46, .5, z], [30, 24, 40], { o: [sd * .22, -.18, 0], role: i % 2 ? 'legA' : 'legB', rest: [0, 0, sd * -0.95] }))),
    ],
  },
  fluffer: {
    label: 'Fluffer', hostile: false, hp: 8, speed: 1.2, hw: 0.4, h: 1.05, drop: 'meat', sight: 0,
    parts: [
      P('body', [.78, .66, .98], [0, .78, 0], [236, 230, 214]),
      P('tuft', [.5, .16, .5], [0, 1.2, .55], [244, 240, 226]),
      P('head', [.38, .38, .36], [0, .98, .62], [96, 82, 74], { face: 'cute', role: 'head' }),
      ...[[-.22, .32], [.22, .32], [-.22, -.32], [.22, -.32]].map((p, i) => P('leg', [.16, .46, .16], [p[0], .46, p[1]], [96, 82, 74], { o: [0, -.23, 0], role: i % 3 === 0 ? 'legA' : 'legB' })),
    ],
  },
  snouter: {
    label: 'Snouter', hostile: false, hp: 8, speed: 1.4, hw: 0.4, h: 0.9, drop: 'meat', sight: 0,
    parts: [
      P('body', [.62, .56, .96], [0, .66, 0], [150, 98, 68]),
      P('head', [.46, .42, .42], [0, .74, .62], [164, 108, 76], { face: 'snout', role: 'head' }),
      P('tuskL', [.05, .14, .05], [-.16, .56, .86], [240, 236, 220]),
      P('tuskR', [.05, .14, .05], [.16, .56, .86], [240, 236, 220]),
      ...[[-.2, .34], [.2, .34], [-.2, -.34], [.2, -.34]].map((p, i) => P('leg', [.16, .4, .16], [p[0], .4, p[1]], [120, 76, 52], { o: [0, -.2, 0], role: i % 3 === 0 ? 'legA' : 'legB' })),
    ],
  },
  chook: {
    label: 'Chook', hostile: false, hp: 4, speed: 1.0, hw: 0.22, h: 0.8, drop: 'meat', sight: 0,
    parts: [
      P('body', [.38, .38, .52], [0, .5, 0], [240, 238, 232]),
      P('head', [.22, .26, .22], [0, .86, .26], [244, 242, 236], { face: 'cute', role: 'head' }),
      P('beak', [.1, .08, .12], [0, .82, .42], [240, 150, 40]),
      P('comb', [.06, .1, .12], [0, 1.02, .26], [210, 50, 50]),
      P('wingL', [.05, .24, .34], [-.22, .6, 0], [222, 216, 204]),
      P('wingR', [.05, .24, .34], [.22, .6, 0], [222, 216, 204]),
      P('legL', [.06, .32, .06], [-.1, .32, 0], [240, 150, 40], { o: [0, -.16, 0], role: 'legA' }),
      P('legR', [.06, .32, .06], [.1, .32, 0], [240, 150, 40], { o: [0, -.16, 0], role: 'legB' }),
    ],
  },
};

export class Mob {
  constructor(type, x, y, z, scene) {
    const d = MOBDEF[type]; this.d = d; this.type = type;
    this.x = x; this.y = y; this.z = z; this.vx = this.vy = this.vz = 0;
    this.hw = d.hw; this.h = d.h; this.hp = d.hp; this.yaw = Math.random() * 6.28;
    this.phase = 0; this.wt = 0; this.dirx = 0; this.dirz = 0; this.idle = 1; this.flash = 0; this.dead = 0; this.cool = 0; this.flee = 0; this.age = 0;
    this.group = new THREE.Group(); this.mats = []; this.limbs = [];
    const tint = type === 'fluffer' ? [[236, 230, 214], [236, 200, 206], [200, 205, 222], [60, 56, 58]][Math.random() * 4 | 0] : null;
    for (const p of d.parts) {
      let col = p.col; if (tint && (p.name === 'body' || p.name === 'tuft')) col = tint;
      let mat;
      if (p.face) { const base = mkMat(col); const front = mkMat(col, p.face); mat = [base, base, base, base, front, base]; this.mats.push(base, front); }
      else { mat = mkMat(col); this.mats.push(mat); }
      const geo = new THREE.BoxGeometry(p.s[0], p.s[1], p.s[2]);
      const mesh = new THREE.Mesh(geo, mat); mesh.position.set(p.o[0], p.o[1], p.o[2]);
      const piv = new THREE.Group(); piv.position.set(p.p[0], p.p[1], p.p[2]); piv.rotation.set(p.rest[0], p.rest[1], p.rest[2]); piv.add(mesh);
      this.group.add(piv);
      if (p.role) this.limbs.push({ piv, role: p.role, rest: p.rest });
    }
    scene.add(this.group); this.scene = scene;
  }
  remove() { this.scene.remove(this.group); this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  hurt(dmg, fx, fz) {
    this.hp -= dmg; this.flash = 0.25; this.flee = this.d.hostile ? 0 : 4;
    const l = Math.hypot(fx, fz) || 1; this.vx = fx / l * 6; this.vz = fz / l * 6; this.vy = 5;
    if (this.hp <= 0 && !this.dead) this.dead = 0.5;
  }
  update(dt, ctx) {
    const { world, player, day } = ctx;
    this.age += dt;
    if (this.dead) {
      this.dead -= dt; this.group.rotation.z = Math.min(1.5, (0.5 - this.dead) * 3.2);
      if (this.dead <= 0) { this.dead = -1; }
      return;
    }
    const d = this.d;
    const dx = player.x - this.x, dz = player.z - this.z, dist = Math.hypot(dx, dz);
    let tx = 0, tz = 0, speed = d.speed;
    this.cool -= dt; this.flee -= dt; this.idle -= dt;
    const chasing = d.hostile && dist < d.sight && Math.abs(player.y - this.y) < 8 && !player.creative;
    if (chasing) {
      tx = dx / dist; tz = dz / dist; speed *= 1.0;
      if (dist < (this.type === 'skitter' ? 1.2 : 1.1) && Math.abs(player.y - this.y) < 1.6 && this.cool <= 0) {
        this.cool = 1.0; ctx.hurtPlayer(d.dmg, dx, dz);
        if (this.type === 'skitter') { this.vy = 5.5; }
      }
      if (this.type === 'skitter' && dist < 4 && this.onGround && this.cool <= 0.5 && Math.random() < 0.02) this.vy = 6;
    } else if (this.flee > 0) {
      tx = -dx / (dist || 1); tz = -dz / (dist || 1); speed *= 2.2;
    } else {
      if (this.idle <= 0) {
        if (Math.random() < 0.45) { this.dirx = this.dirz = 0; this.idle = 1 + Math.random() * 3; }
        else { const a = Math.random() * 6.28; this.dirx = Math.sin(a); this.dirz = Math.cos(a); this.idle = 2 + Math.random() * 4; }
      }
      tx = this.dirx; tz = this.dirz;
    }
    // smooth velocity toward target
    const k = 1 - Math.exp(-dt * (this.onGround ? 8 : 2));
    this.vx += (tx * speed - this.vx) * k; this.vz += (tz * speed - this.vz) * k;
    if (tx || tz) { const ty = Math.atan2(tx, tz); let da = ty - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); this.yaw += da * Math.min(1, dt * 8); }
    const inWater = world.getBlock(Math.floor(this.x), Math.floor(this.y + 0.3), Math.floor(this.z)) === 7;
    this.vy -= (inWater ? 6 : 28) * dt; if (inWater) { this.vy = Math.max(this.vy, -2); if (tx || tz || this.vy < 0) this.vy += 18 * dt; }
    if (this.vy < -40) this.vy = -40;
    moveEntity(world, this, this.vx * dt, this.vy * dt, this.vz * dt);
    if ((this.hitX || this.hitZ) && this.onGround && (tx || tz)) this.vy = 8.4;
    // daylight burn for hostiles
    if (d.hostile && day > 0.6 && ctx.exposed(this.x, this.y, this.z)) { this.burn = (this.burn || 0) + dt; if (this.burn > 1) { this.burn = 0; this.hurt(2, 0, 0); this.vy = 0; } }
    if (this.y < -10) this.hp = 0, this.dead = 0.01;
    // animation
    const sp = Math.hypot(this.vx, this.vz);
    this.phase += sp * dt * 2.6;
    const sw = Math.sin(this.phase) * Math.min(1, sp / 1.2) * 0.8;
    for (const L of this.limbs) {
      const r = L.rest;
      if (L.role === 'legA') L.piv.rotation.x = r[0] + sw;
      else if (L.role === 'legB') L.piv.rotation.x = r[0] - sw;
      else if (L.role === 'armA') L.piv.rotation.x = r[0] + sw * 0.25;
      else if (L.role === 'armB') L.piv.rotation.x = r[0] - sw * 0.25;
      else if (L.role === 'head' && this.type === 'chook') L.piv.position.z = 0.26 + Math.sin(this.phase * 2) * 0.05;
    }
  }
  sync(light) {
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.yaw;
    this.flash = Math.max(0, this.flash - 0.016);
    const f = this.flash > 0;
    for (const m of this.mats) m.color.setRGB(light, f ? light * 0.3 : light, f ? light * 0.3 : light);
  }
}
