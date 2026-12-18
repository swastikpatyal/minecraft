import { T } from './tex.js';

export const B = { AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4, LOG: 5, LEAVES: 6, WATER: 7, PLANKS: 8, COBBLE: 9, COAL_ORE: 10, IRON_ORE: 11, SNOW: 12, GLASS: 13, BRICKS: 14, CACTUS: 15, GOLD_ORE: 16, BEDROCK: 17, LAMP: 18, BENCH: 19, SANDSTONE: 20 };
export const I = { COAL: 101, IRON: 102, GOLD: 103, MEAT: 104, WOOD_PICK: 105, STONE_PICK: 106, IRON_PICK: 107, WOOD_SWORD: 108, STONE_SWORD: 109, IRON_SWORD: 110 };

export const BLK = [];
function def(id, name, top, side, bot, hard, o = {}) {
  BLK[id] = { name, top, side, bot, hard, minTier: o.minTier || 0, pick: !!o.pick, drop: o.drop === undefined ? id : o.drop, light: !!o.light };
}
def(B.GRASS, 'Grass', T.GRASS_TOP, T.GRASS_SIDE, T.DIRT, 0.8, { drop: B.DIRT });
def(B.DIRT, 'Dirt', T.DIRT, T.DIRT, T.DIRT, 0.7);
def(B.STONE, 'Stone', T.STONE, T.STONE, T.STONE, 7, { pick: true, minTier: 1, drop: B.COBBLE });
def(B.SAND, 'Sand', T.SAND, T.SAND, T.SAND, 0.7);
def(B.LOG, 'Log', T.LOG_TOP, T.LOG_SIDE, T.LOG_TOP, 3);
def(B.LEAVES, 'Leaves', T.LEAVES, T.LEAVES, T.LEAVES, 0.3, { drop: 0 });
def(B.WATER, 'Water', T.WATER, T.WATER, T.WATER, 99, { drop: 0 });
def(B.PLANKS, 'Planks', T.PLANKS, T.PLANKS, T.PLANKS, 2.2);
def(B.COBBLE, 'Cobblestone', T.COBBLE, T.COBBLE, T.COBBLE, 7, { pick: true, minTier: 1 });
def(B.COAL_ORE, 'Coal Ore', T.COAL, T.COAL, T.COAL, 9, { pick: true, minTier: 1, drop: I.COAL });
def(B.IRON_ORE, 'Iron Ore', T.IRON, T.IRON, T.IRON, 12, { pick: true, minTier: 2, drop: I.IRON });
def(B.SNOW, 'Snow', T.SNOW, T.SNOW_SIDE, T.DIRT, 0.4);
def(B.GLASS, 'Glass', T.GLASS, T.GLASS, T.GLASS, 0.5, { drop: 0 });
def(B.BRICKS, 'Bricks', T.BRICKS, T.BRICKS, T.BRICKS, 8, { pick: true, minTier: 1 });
def(B.CACTUS, 'Cactus', T.CACTUS_TOP, T.CACTUS_SIDE, T.CACTUS_TOP, 0.6);
def(B.GOLD_ORE, 'Gold Ore', T.GOLD, T.GOLD, T.GOLD, 12, { pick: true, minTier: 3, drop: I.GOLD });
def(B.BEDROCK, 'Bedrock', T.BEDROCK, T.BEDROCK, T.BEDROCK, Infinity, { drop: 0 });
def(B.LAMP, 'Lamp', T.LAMP, T.LAMP, T.LAMP, 0.8, { light: true });
def(B.BENCH, 'Workbench', T.BENCH_TOP, T.BENCH_SIDE, T.PLANKS, 3);
def(B.SANDSTONE, 'Sandstone', T.SANDSTONE, T.SANDSTONE, T.SANDSTONE, 4, { pick: true, minTier: 1 });

export const OPAQUE = new Uint8Array(256);
for (let i = 1; i < 256; i++) OPAQUE[i] = BLK[i] && i !== B.WATER && i !== B.LEAVES && i !== B.GLASS ? 1 : 0;
export const SOLID = new Uint8Array(256);
for (let i = 1; i < 256; i++) SOLID[i] = BLK[i] && i !== B.WATER ? 1 : 0;

export const ITEMS = {
  [I.COAL]: { name: 'Coal', col: '#2b2b30', kind: 'mat' },
  [I.IRON]: { name: 'Iron Chunk', col: '#d6a88a', kind: 'mat' },
  [I.GOLD]: { name: 'Gold Nugget', col: '#f4ca3a', kind: 'mat' },
  [I.MEAT]: { name: 'Raw Meat', col: '#d9647a', kind: 'food', food: 5 },
  [I.WOOD_PICK]: { name: 'Wood Pickaxe', col: '#b08850', kind: 'pick', tier: 1, speed: 2.5, dmg: 2 },
  [I.STONE_PICK]: { name: 'Stone Pickaxe', col: '#8d8d92', kind: 'pick', tier: 2, speed: 4, dmg: 3 },
  [I.IRON_PICK]: { name: 'Iron Pickaxe', col: '#d6a88a', kind: 'pick', tier: 3, speed: 6, dmg: 4 },
  [I.WOOD_SWORD]: { name: 'Wood Sword', col: '#b08850', kind: 'sword', dmg: 4 },
  [I.STONE_SWORD]: { name: 'Stone Sword', col: '#8d8d92', kind: 'sword', dmg: 5 },
  [I.IRON_SWORD]: { name: 'Iron Sword', col: '#d6a88a', kind: 'sword', dmg: 7 },
};
export const itemName = id => (id < 100 ? BLK[id].name : ITEMS[id].name);

export const RECIPES = [
  { out: [B.PLANKS, 4], inp: [[B.LOG, 1]] },
  { out: [B.BENCH, 1], inp: [[B.PLANKS, 4]] },
  { out: [I.WOOD_PICK, 1], inp: [[B.PLANKS, 3]] },
  { out: [I.STONE_PICK, 1], inp: [[B.COBBLE, 3], [B.PLANKS, 1]] },
  { out: [I.IRON_PICK, 1], inp: [[I.IRON, 3], [B.PLANKS, 1]] },
  { out: [I.WOOD_SWORD, 1], inp: [[B.PLANKS, 2]] },
  { out: [I.STONE_SWORD, 1], inp: [[B.COBBLE, 2], [B.PLANKS, 1]] },
  { out: [I.IRON_SWORD, 1], inp: [[I.IRON, 2], [B.PLANKS, 1]] },
  { out: [B.GLASS, 2], inp: [[B.SAND, 2]] },
  { out: [B.BRICKS, 2], inp: [[B.COBBLE, 4]] },
  { out: [B.SANDSTONE, 4], inp: [[B.SAND, 4]] },
  { out: [B.LAMP, 1], inp: [[I.COAL, 1], [B.GLASS, 1]] },
];
