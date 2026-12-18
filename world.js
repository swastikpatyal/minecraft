import * as THREE from 'three';
import { makeNoise, hash3 } from './noise.js';
import { B, BLK, OPAQUE, SOLID } from './blocks.js';
import { tileUV } from './tex.js';

export const CS = 16, CH = 80, SEA = 24;
const ckey = (cx, cz) => (cx + 8192) * 16384 + (cz + 8192);

// face table: normal, u axis, v axis, origin, uv swap, shade
const FACES = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1], o: [1, 0, 0], sw: true, sh: 0.78, t: 'side' },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0], o: [0, 0, 0], sw: false, sh: 0.78, t: 'side' },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0], o: [0, 1, 0], sw: false, sh: 1.0, t: 'top' },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1], o: [0, 0, 0], sw: false, sh: 0.5, t: 'bot' },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0], o: [0, 0, 1], sw: false, sh: 0.88, t: 'side' },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0], o: [0, 0, 0], sw: true, sh: 0.88, t: 'side' },
];
const AOV = [0.5, 0.68, 0.84, 1.0];

export class World {
  constructor(seed, scene, mats) {
    this.seed = seed | 0;
    this.noise = makeNoise(this.seed);
    this.noise2 = makeNoise(this.seed + 7919);
    this.chunks = new Map();
    this.edits = new Map();
    this.lamps = new Set();
    this.scene = scene; this.mats = mats;
    this.onGen = null;
    this.tcache = new Map();
  }
  dispose() {
    for (const c of this.chunks.values()) this.freeMesh(c);
    this.chunks.clear();
  }
  freeMesh(c) {
    for (const k of ['mesh', 'wmesh']) if (c[k]) { this.scene.remove(c[k]); c[k].geometry.dispose(); c[k] = null; }
  }
  getChunk(cx, cz) { return this.chunks.get(ckey(cx, cz)); }
  getBlock(x, y, z) {
    if (y < 0) return B.BEDROCK;
    if (y >= CH) return 0;
    const c = this.chunks.get(ckey(x >> 4, z >> 4));
    if (!c) return -1;
    return c.data[(x & 15) + ((z & 15) << 4) + (y << 8)];
  }
  setBlock(x, y, z, id, record = true) {
    if (y < 0 || y >= CH) return;
    const cx = x >> 4, cz = z >> 4, c = this.chunks.get(ckey(cx, cz));
    const idx = (x & 15) + ((z & 15) << 4) + (y << 8);
    if (record) {
      const k = ckey(cx, cz); let e = this.edits.get(k); if (!e) { e = new Map(); this.edits.set(k, e); }
      e.set(idx, id);
    }
    const lk = x + ',' + y + ',' + z;
    if (id === B.LAMP) this.lamps.add(lk); else this.lamps.delete(lk);
    if (!c) return;
    c.data[idx] = id;
    c.dirty = true;
    const lx = x & 15, lz = z & 15;
    if (lx === 0) this.dirtyAt(cx - 1, cz); if (lx === 15) this.dirtyAt(cx + 1, cz);
    if (lz === 0) this.dirtyAt(cx, cz - 1); if (lz === 15) this.dirtyAt(cx, cz + 1);
    // lamp light spreads across chunks
    if (id === B.LAMP || record) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (dx || dz) { const n = this.chunks.get(ckey(cx + dx, cz + dz)); if (n && id === B.LAMP) n.dirty = true; }
  }
  dirtyAt(cx, cz) { const c = this.chunks.get(ckey(cx, cz)); if (c) c.dirty = true; }

  // ---- terrain ----
  terrain(x, z) {
    const k = x + ',' + z;
    const n = this.noise, n2 = this.noise2;
    const cont = n.fbm2(x * 0.0035, z * 0.0035, 3);
    const hills = n.fbm2(x * 0.012 + 50, z * 0.012 - 20, 4);
    const mnt = Math.max(0, n.fbm2(x * 0.006 - 200, z * 0.006 + 90, 3) * 1.9 - 0.12);
    let h = SEA + 4 + cont * 22 + hills * 7 + mnt * mnt * 80;
    h = Math.floor(Math.min(CH - 8, Math.max(4, h)));
    const temp = n2.fbm2(x * 0.0025, z * 0.0025, 2) * 2.2, moist = n2.fbm2(x * 0.003 + 300, z * 0.003 - 100, 2) * 2.2;
    let biome = 'plains';
    if (temp < -0.38 || h > 58) biome = 'snow';
    else if (temp > 0.38 && moist < 0.1) biome = 'desert';
    else if (moist > 0.12) biome = 'forest';
    return { h, biome, temp, moist };
  }
  biomeAt(x, z) { return this.terrain(Math.floor(x), Math.floor(z)).biome; }

  gen(cx, cz) {
    const d = new Uint8Array(CS * CS * CH);
    const ox = cx * CS, oz = cz * CS, seed = this.seed;
    const n = this.noise;
    for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const wx = ox + x, wz = oz + z;
      const { h, biome } = this.terrain(wx, wz);
      let top = B.GRASS, sub = B.DIRT;
      if (biome === 'desert') { top = B.SAND; sub = B.SAND; }
      else if (biome === 'snow') { top = B.SNOW; sub = B.DIRT; }
      if (h > 50 && biome !== 'snow') { top = B.STONE; sub = B.STONE; }
      if (h <= SEA + 1 && biome !== 'snow') { top = B.SAND; sub = B.SAND; }
      else if (h < SEA - 2) { top = B.DIRT; sub = B.DIRT; }
      for (let y = 0; y <= h; y++) {
        let id;
        if (y === 0) id = B.BEDROCK;
        else if (y <= h - 4) {
          id = B.STONE;
          if (biome === 'desert' && y > h - 8) id = B.SANDSTONE;
          const r = hash3(wx >> 1, y >> 1, wz >> 1, seed + 11);
          if (y < 66 && r < 0.022) id = B.COAL_ORE;
          else if (y < 44 && r > 0.022 && r < 0.034) id = B.IRON_ORE;
          else if (y < 24 && r > 0.034 && r < 0.040) id = B.GOLD_ORE;
          if (y > 2 && y <= h - 1) {
            const a = n.n3(wx * 0.045, y * 0.07, wz * 0.045), b = n.n3(wx * 0.045 + 100, y * 0.07 + 100, wz * 0.045 + 100);
            if (a * a + b * b < 0.011) id = 0;
            else if (y < 42 && n.n3(wx * 0.022 + 40, y * 0.034, wz * 0.022) > 0.52) id = 0;
          }
        } else if (y < h) id = sub;
        else id = top;
        d[x + (z << 4) + (y << 8)] = id;
      }
      for (let y = h + 1; y <= SEA; y++) d[x + (z << 4) + (y << 8)] = B.WATER;
    }
    // vegetation (deterministic, spills across chunk borders)
    const set = (wx, y, wz, id, onlyAir) => {
      const lx = wx - ox, lz = wz - oz;
      if (lx < 0 || lz < 0 || lx >= CS || lz >= CS || y < 0 || y >= CH) return;
      const i = lx + (lz << 4) + (y << 8);
      if (onlyAir && d[i] !== 0) return;
      d[i] = id;
    };
    for (let z = -3; z < CS + 3; z++) for (let x = -3; x < CS + 3; x++) {
      const wx = ox + x, wz = oz + z;
      const r = hash3(wx, 3, wz, seed + 9);
      if (r > 0.05) continue;
      const { h, biome } = this.terrain(wx, wz);
      if (h <= SEA + 1 || h > 56) continue;
      if (biome === 'desert') {
        if (r < 0.006 && x >= 0 && x < CS && z >= 0 && z < CS) { const ch = 1 + Math.floor(hash3(wx, 4, wz, seed) * 3); for (let k = 1; k <= ch; k++) set(wx, h + k, wz, B.CACTUS, true); }
        continue;
      }
      const dens = biome === 'forest' ? 0.04 : biome === 'snow' ? 0.012 : 0.004;
      if (r > dens) continue;
      const th = 4 + Math.floor(hash3(wx, 5, wz, seed) * 3);
      for (let k = 1; k <= th; k++) set(wx, h + k, wz, B.LOG, false);
      for (let dy = th - 2; dy <= th + 1; dy++) {
        const rad = dy >= th ? 1 : 2;
        for (let dx = -rad; dx <= rad; dx++) for (let dz = -rad; dz <= rad; dz++) {
          if (rad === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2 && hash3(wx + dx, dy, wz + dz, seed) > 0.4) continue;
          if (dy === th + 1 && Math.abs(dx) + Math.abs(dz) > 1) continue;
          set(wx + dx, h + dy, wz + dz, B.LEAVES, true);
        }
      }
    }
    const c = { cx, cz, data: d, mesh: null, wmesh: null, dirty: true, genTime: performance.now() };
    const ed = this.edits.get(ckey(cx, cz));
    if (ed) for (const [i, id] of ed) d[i] = id;
    this.chunks.set(ckey(cx, cz), c);
    // register lamps
    for (let i = 0; i < d.length; i++) if (d[i] === B.LAMP) this.lamps.add((ox + (i & 15)) + ',' + (i >> 8) + ',' + (oz + ((i >> 4) & 15)));
    if (this.onGen) this.onGen(c);
    return c;
  }

  neighborsReady(cx, cz) {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) if (!this.chunks.has(ckey(cx + dx, cz + dz))) return false;
    return true;
  }

  topSolid(x, z) { // highest y that blocks sky (opaque, leaves, water)
    for (let y = CH - 1; y >= 0; y--) { const b = this.getBlock(x, y, z); if (b > 0) return y; }
    return -1;
  }
  surfaceY(x, z) { // highest solid non-leaf block
    for (let y = CH - 1; y >= 0; y--) { const b = this.getBlock(x, y, z); if (b > 0 && b !== B.LEAVES && b !== B.WATER) return y; }
    return 0;
  }

  mesh(c) {
    c.dirty = false;
    const ox = c.cx * CS, oz = c.cz * CS;
    // sky top map for 18x18 region
    const W = 18, top = new Int16Array(W * W);
    for (let z = -1; z <= CS; z++) for (let x = -1; x <= CS; x++) {
      let t = -1;
      for (let y = CH - 1; y >= 0; y--) { const b = (x >= 0 && x < CS && z >= 0 && z < CS) ? c.data[x + (z << 4) + (y << 8)] : this.getBlock(ox + x, y, oz + z); if (b > 0 && b !== B.LEAVES) { t = y; break; } }
      top[(x + 1) + (z + 1) * W] = t;
    }
    const lamps = [];
    for (const k of this.lamps) { const p = k.split(','); const lx = +p[0], ly = +p[1], lz = +p[2]; if (lx > ox - 9 && lx < ox + CS + 9 && lz > oz - 9 && lz < oz + CS + 9) lamps.push([lx, ly, lz]); }
    const O = { pos: [], uv: [], lit: [], idx: [] }, Wt = { pos: [], uv: [], lit: [], idx: [] };
    const data = c.data;
    const get = (x, y, z) => { const lx = x - ox, lz = z - oz; if (lx >= 0 && lx < CS && lz >= 0 && lz < CS && y >= 0 && y < CH) return data[lx + (lz << 4) + (y << 8)]; return this.getBlock(x, y, z); };
    const opq = (x, y, z) => { const b = get(x, y, z); return b > 0 && OPAQUE[b] ? 1 : 0; };
    for (let y = 0; y < CH; y++) for (let z = 0; z < CS; z++) for (let x = 0; x < CS; x++) {
      const id = data[x + (z << 4) + (y << 8)];
      if (!id) continue;
      const wx = ox + x, wz = oz + z, isW = id === B.WATER;
      const def = BLK[id];
      for (let f = 0; f < 6; f++) {
        const F = FACES[f];
        const nx = wx + F.n[0], ny = y + F.n[1], nz = wz + F.n[2];
        const nb = get(nx, ny, nz);
        if (nb === -1 && ny >= 0) continue;
        if (nb > 0) {
          if (OPAQUE[nb]) continue;
          if (isW && nb === B.WATER) continue;
          if (id === B.GLASS && nb === B.GLASS) continue;
        }
        const g = isW ? Wt : O;
        const tile = F.t === 'top' ? def.top : F.t === 'bot' ? def.bot : def.side;
        const uv = tileUV(tile);
        // light of neighbor cell
        const tt = top[(nx - ox + 1) + (nz - oz + 1) * W];
        let sky = ny > tt ? 1 : Math.max(0, 1 - (tt - ny + 1) * 0.16);
        let lamp = 0;
        for (let i = 0; i < lamps.length; i++) { const L = lamps[i]; const dd = Math.abs(L[0] - nx) + Math.abs(L[1] - ny) + Math.abs(L[2] - nz); if (dd < 10) lamp = Math.max(lamp, 1 - dd / 10); }
        if (id === B.LAMP) lamp = 1;
        const base = g.pos.length / 3;
        const ao = [0, 0, 0, 0];
        for (let q = 0; q < 4; q++) {
          const cu = q === 1 || q === 2 ? 1 : 0, cv = q >= 2 ? 1 : 0;
          const su = cu ? 1 : -1, sv = cv ? 1 : -1;
          let a = 3;
          if (!isW) {
            const s1 = opq(nx + F.u[0] * su, ny + F.u[1] * su, nz + F.u[2] * su);
            const s2 = opq(nx + F.v[0] * sv, ny + F.v[1] * sv, nz + F.v[2] * sv);
            const cr = opq(nx + F.u[0] * su + F.v[0] * sv, ny + F.u[1] * su + F.v[1] * sv, nz + F.u[2] * su + F.v[2] * sv);
            a = s1 && s2 ? 0 : 3 - (s1 + s2 + cr);
          }
          ao[q] = a;
          let px = x + F.o[0] + F.u[0] * cu + F.v[0] * cv, py = y + F.o[1] + F.u[1] * cu + F.v[1] * cv, pz = z + F.o[2] + F.u[2] * cu + F.v[2] * cv;
          if (isW && py > y + 0.5 && get(wx, y + 1, wz) !== B.WATER) py -= 0.12;
          g.pos.push(px, py, pz);
          const s = F.sw ? cv : cu, t = F.sw ? cu : cv;
          g.uv.push(uv[0] + (uv[2] - uv[0]) * s, uv[1] + (uv[3] - uv[1]) * t);
          g.lit.push(sky, lamp, F.sh * AOV[a]);
        }
        if (ao[0] + ao[2] > ao[1] + ao[3]) g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        else g.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
      }
    }
    this.freeMesh(c);
    const mk = (g, mat, order) => {
      if (!g.idx.length) return null;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
      geo.setAttribute('light', new THREE.Float32BufferAttribute(g.lit, 3));
      geo.setIndex(g.idx);
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat);
      m.position.set(ox, 0, oz); m.renderOrder = order; m.matrixAutoUpdate = false; m.updateMatrix();
      this.scene.add(m);
      return m;
    };
    c.mesh = mk(O, this.mats.opaque, 0);
    c.wmesh = mk(Wt, this.mats.water, 1);
    c.meshed = true;
  }
}

// ---- physics helpers ----
export function solidAt(world, x, y, z) {
  const b = world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z));
  return b === -1 ? true : SOLID[b] === 1;
}
export function collides(world, e) {
  const hw = e.hw, x0 = Math.floor(e.x - hw), x1 = Math.floor(e.x + hw), z0 = Math.floor(e.z - hw), z1 = Math.floor(e.z + hw), y0 = Math.floor(e.y), y1 = Math.floor(e.y + e.h - 0.001);
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (solidAt(world, x, y, z)) return true;
  return false;
}
export function moveEntity(world, e, dx, dy, dz) {
  e.onGround = false; e.hitX = false; e.hitZ = false;
  const hw = e.hw;
  const axis = (ax, d) => {
    if (!d) return false;
    const steps = Math.ceil(Math.abs(d) / 0.2), s = d / steps;
    for (let i = 0; i < steps; i++) {
      e[ax] += s;
      if (collides(world, e)) {
        if (ax === 'y') e.y = s < 0 ? Math.floor(e.y) + 1 + 1e-4 : Math.floor(e.y + e.h) - e.h - 1e-4;
        else if (ax === 'x') e.x = s > 0 ? Math.floor(e.x + hw) - hw - 1e-4 : Math.floor(e.x - hw) + 1 + hw + 1e-4;
        else e.z = s > 0 ? Math.floor(e.z + hw) - hw - 1e-4 : Math.floor(e.z - hw) + 1 + hw + 1e-4;
        return s;
      }
    }
    return false;
  };
  const hy = axis('y', dy); if (hy) { if (hy < 0) e.onGround = true; e.vy = 0; }
  if (axis('x', dx)) { e.vx = 0; e.hitX = true; }
  if (axis('z', dz)) { e.vz = 0; e.hitZ = true; }
}

export function raycast(world, ox, oy, oz, dx, dy, dz, maxD) {
  let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
  const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
  let tmx = dx ? ((dx > 0 ? x + 1 - ox : ox - x) * tdx) : Infinity, tmy = dy ? ((dy > 0 ? y + 1 - oy : oy - y) * tdy) : Infinity, tmz = dz ? ((dz > 0 ? z + 1 - oz : oz - z) * tdz) : Infinity;
  let nx = 0, ny = 0, nz = 0, t = 0;
  for (let i = 0; i < 80; i++) {
    const b = world.getBlock(x, y, z);
    if (b > 0 && b !== B.WATER) return { x, y, z, nx, ny, nz, id: b, dist: t };
    if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; nx = -sx; ny = 0; nz = 0; }
    else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; nx = 0; ny = -sy; nz = 0; }
    else { z += sz; t = tmz; tmz += tdz; nx = 0; ny = 0; nz = -sz; }
    if (t > maxD) return null;
  }
  return null;
}
