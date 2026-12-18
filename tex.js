import { hash3, mulberry } from './noise.js';

export const T = { GRASS_TOP: 0, GRASS_SIDE: 1, DIRT: 2, STONE: 3, SAND: 4, LOG_SIDE: 5, LOG_TOP: 6, LEAVES: 7, WATER: 8, PLANKS: 9, COBBLE: 10, COAL: 11, IRON: 12, SNOW: 13, SNOW_SIDE: 14, GLASS: 15, BRICKS: 16, CACTUS_SIDE: 17, CACTUS_TOP: 18, GOLD: 19, BEDROCK: 20, LAMP: 21, BENCH_TOP: 22, BENCH_SIDE: 23, SANDSTONE: 24 };
export const ATLAS_COLS = 8, ATLAS_ROWS = 4, TS = 16;

// All textures are generated in code (original pixel art, no external assets).
export function buildAtlas() {
  const cv = document.createElement('canvas');
  cv.width = ATLAS_COLS * TS; cv.height = ATLAS_ROWS * TS;
  const ctx = cv.getContext('2d');
  const avg = [];
  const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v | 0;
  const R = (x, y, i, s = 7) => hash3(x, y, i, s);
  const jit = (c, a, x, y, i) => { const d = (R(x, y, i) - 0.5) * 2 * a; return [clamp(c[0] + d), clamp(c[1] + d), clamp(c[2] + d)]; };
  function tile(i, fn) {
    const img = ctx.createImageData(TS, TS);
    let sr = 0, sg = 0, sb = 0, n = 0;
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const c = fn(x, y, i); const o = (y * TS + x) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = c[3] === undefined ? 255 : c[3];
      if (img.data[o + 3] > 0) { sr += c[0]; sg += c[1]; sb += c[2]; n++; }
    }
    ctx.putImageData(img, (i % ATLAS_COLS) * TS, Math.floor(i / ATLAS_COLS) * TS);
    avg[i] = [sr / n | 0, sg / n | 0, sb / n | 0];
  }
  const dirtF = (x, y, i) => { let c = jit([134, 96, 67], 12, x, y, i); if (R(x, y, i, 3) > 0.92) c = [100, 70, 50]; return c; };
  const stoneF = (x, y, i) => { const b = (hash3(x >> 2, y >> 2, i, 9) - 0.5) * 22; const j = (R(x, y, i) - 0.5) * 14; const v = 126 + b + j; return [clamp(v), clamp(v), clamp(v + 3)]; };
  const spots = (i, n) => { const r = mulberry(i * 99 + 5); const a = []; for (let k = 0; k < n; k++) a.push([2 + r() * 12, 2 + r() * 12]); return a; };
  const ore = (i, col, n = 6) => { const sp = spots(i, n); return (x, y) => { for (const s of sp) { const d = Math.hypot(x - s[0], y - s[1]); if (d < 1.9) return jit(col, 14, x, y, i); } return stoneF(x, y, i); }; };
  tile(T.GRASS_TOP, (x, y, i) => { let c = jit([92, 158, 58], 14, x, y, i); if (R(x, y, i, 4) > 0.85) c = [74, 136, 48]; return c; });
  tile(T.GRASS_SIDE, (x, y, i) => { const edge = 3 + (hash3(x, 0, i, 2) > 0.5 ? 1 : 0) + (hash3(x, 1, i, 2) > 0.8 ? 1 : 0); return y < edge ? jit([92, 158, 58], 12, x, y, i) : dirtF(x, y, i); });
  tile(T.DIRT, dirtF);
  tile(T.STONE, stoneF);
  tile(T.SAND, (x, y, i) => jit([221, 208, 146], 8, x, y, i));
  tile(T.LOG_SIDE, (x, y, i) => { const col = (hash3(x, 5, i, 1) - 0.5) * 36; const v = 100 + col + (R(x, y, i) - 0.5) * 10; return [clamp(v + 4), clamp(v - 18), clamp(v - 46)]; });
  tile(T.LOG_TOP, (x, y, i) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); if (d > 6.6) return jit([92, 70, 44], 8, x, y, i); return Math.floor(d) % 2 ? jit([150, 118, 72], 6, x, y, i) : jit([176, 142, 88], 6, x, y, i); });
  tile(T.LEAVES, (x, y, i) => { if (R(x, y, i, 6) > 0.84) return [0, 0, 0, 0]; const c = jit([58, 126, 42], 22, x, y, i); return c; });
  tile(T.WATER, (x, y, i) => { const w = Math.sin((x + y * 0.5) * 0.9) * 6; const c = jit([44, 98, 192], 6, x, y, i); return [clamp(c[0] + w), clamp(c[1] + w), clamp(c[2] + w)]; });
  tile(T.PLANKS, (x, y, i) => { if (y % 4 === 3) return [116, 86, 50]; const seam = ((y >> 2) % 2) * 8; if (x === (seam + 3) % 16 && y % 4 < 3) return [128, 96, 58]; return jit([170, 132, 82], 8, x, y, i); });
  tile(T.COBBLE, (x, y, i) => { const row = y >> 2; const cx = (x + (row % 2) * 2) >> 2; const edge = (y % 4 === 0) || ((x + (row % 2) * 2) % 4 === 0); const g = 96 + hash3(cx, row, i, 3) * 56; if (edge) return [78, 78, 80]; const v = g + (R(x, y, i) - 0.5) * 10; return [clamp(v), clamp(v), clamp(v + 2)]; });
  const coal = ore(T.COAL, [28, 28, 32]); tile(T.COAL, coal);
  const iron = ore(T.IRON, [214, 168, 138]); tile(T.IRON, iron);
  const gold = ore(T.GOLD, [244, 202, 58], 5); tile(T.GOLD, gold);
  tile(T.SNOW, (x, y, i) => { const c = jit([245, 248, 252], 5, x, y, i); c[2] = clamp(c[2] + 3); return c; });
  tile(T.SNOW_SIDE, (x, y, i) => { const edge = 4 + (hash3(x, 0, i, 2) > 0.5 ? 1 : 0); return y < edge ? jit([245, 248, 252], 5, x, y, i) : dirtF(x, y, i); });
  tile(T.GLASS, (x, y, i) => { const b = x === 0 || y === 0 || x === 15 || y === 15; if (b) return [196, 228, 242, 255]; if ((x === 3 && y === 3) || (x === 4 && y === 4) || (x === 3 && y === 4) || (x === 11 && y === 10)) return [255, 255, 255, 255]; return [200, 230, 245, 0]; });
  tile(T.BRICKS, (x, y, i) => { const row = y >> 2; const off = (row % 2) * 4; if (y % 4 === 3 || (x + off) % 8 === 7) return [168, 162, 156]; return jit([152, 72, 56], 12, x, y, i); });
  tile(T.CACTUS_SIDE, (x, y, i) => { if (x % 5 === 0) return [34, 100, 48]; if (R(x, y, i, 8) > 0.93) return [226, 238, 190]; return jit([52, 130, 62], 8, x, y, i); });
  tile(T.CACTUS_TOP, (x, y, i) => { const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)); if (d > 6.5) return [34, 100, 48]; return jit([76, 156, 74], 8, x, y, i); });
  tile(T.BEDROCK, (x, y, i) => { const v = 52 + (R(x, y, i) - 0.5) * 50; return [clamp(v), clamp(v), clamp(v + 4)]; });
  tile(T.LAMP, (x, y, i) => { const b = x === 0 || y === 0 || x === 15 || y === 15; const g = x % 8 === 0 || y % 8 === 0; if (b) return [150, 112, 56]; if (g) return [210, 170, 90]; const d = Math.hypot(x - 7.5, y - 7.5); return jit([255, 236 - d * 2, 170 - d * 4], 6, x, y, i); });
  tile(T.BENCH_TOP, (x, y, i) => { if (x % 5 === 0 || y % 5 === 0) return [96, 66, 36]; return jit([176, 138, 86], 8, x, y, i); });
  tile(T.BENCH_SIDE, (x, y, i) => { if (y < 4) return [100, 70, 40]; if (y % 4 === 3) return [116, 86, 50]; if (y > 5 && y < 12 && (x === 3 || x === 4 || x === 11)) return [70, 70, 76]; return jit([170, 132, 82], 8, x, y, i); });
  tile(T.SANDSTONE, (x, y, i) => { if (y % 5 === 0) return jit([196, 180, 118], 6, x, y, i); return jit([224, 210, 150], 7, x, y, i); });
  return { canvas: cv, avg };
}

export function tileUV(i) {
  const c = i % ATLAS_COLS, r = Math.floor(i / ATLAS_COLS);
  const e = 0.0006;
  return [c / ATLAS_COLS + e, 1 - (r + 1) / ATLAS_ROWS + e, (c + 1) / ATLAS_COLS - e, 1 - r / ATLAS_ROWS - e];
}
