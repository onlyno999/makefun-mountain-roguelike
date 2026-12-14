// World generation: a seeded mountain pass of nine connected regions (3x3),
// one quest, one true clue, and gear that gates the dangers on the way.
import { makeRng } from './rng.js';

export const W = 57, H = 33;               // whole pass, ASCII cells
export const RW = W / 3, RH = H / 3;       // one region: 19 x 11
const REGION_NAMES = [
  'Pinefall Steps', 'Goat Bell Meadow', 'Scree Hollow',
  'Lantern Cut', 'The Wind Shrine', 'Meltwater Ford',
  'Rookery Cliffs', 'Old Toll Ruin', 'Summit Gate',
];
export const GEAR = {
  rope:    { glyph: 'R', name: 'climbing rope',  opens: 'chasm',    note: 'cross chasms ( ~ )' },
  lantern: { glyph: 'L', name: 'storm lantern',  opens: 'dark',     note: 'see in dark cuts ( : )' },
  pick:    { glyph: 'P', name: 'ice pick',       opens: 'rockfall', note: 'clear rockfall ( % )' },
  ward:    { glyph: 'W', name: 'rowan ward',     opens: 'curse',    note: 'pass curse stones ( & )' },
  boots:   { glyph: 'B', name: 'spiked boots',   opens: 'ice',      note: 'walk ice without slipping ( = )' },
};
const GATE_TILE = { chasm: '~', dark: ':', rockfall: '%', curse: '&', ice: '=' };
export const BEASTS = [
  { glyph: 'g', name: 'scree goblin', hp: 4, dmg: 1, speed: 1, trait: 'cowardly: flees at 1 HP' },
  { glyph: 'w', name: 'pass wolf',    hp: 5, dmg: 2, speed: 2, trait: 'fast: moves twice, hits hard' },
  { glyph: 'T', name: 'toll troll',   hp: 9, dmg: 3, speed: 1, trait: 'slow and armoured: stones bounce off' },
  { glyph: 's', name: 'shrine snake', hp: 3, dmg: 1, speed: 1, trait: 'venom: its bite drains stamina' },
];
const QUESTS = [
  { kind: 'relic', verb: 'Recover the relic', thing: 'the Sun Bell', glyph: '*' },
  { kind: 'curse', verb: 'Break the curse',   thing: 'the curse stone', glyph: '&' },
  { kind: 'beast', verb: 'Drive out the beast', thing: 'the pass beast', glyph: 'X' },
];

export function generate(seed) {
  const rng = makeRng(seed);
  const grid = Array.from({ length: H }, () => Array(W).fill('#'));
  const regions = REGION_NAMES.map((name, i) => ({
    i, name, x0: (i % 3) * RW, y0: Math.floor(i / 3) * RH, seen: false,
  }));
  // Carve each region: a clearing with scattered rock and pine.
  for (const r of regions) {
    for (let y = r.y0 + 1; y < r.y0 + RH - 1; y++)
      for (let x = r.x0 + 1; x < r.x0 + RW - 1; x++)
        grid[y][x] = rng.chance(0.10) ? '^' : rng.chance(0.05) ? 'T' : '.';
  }
  // Connect neighbours with a pass road through the shared wall.
  const road = (x, y) => { grid[y][x] = ','; };
  for (let ry = 0; ry < 3; ry++) for (let rx = 0; rx < 2; rx++) {
    const x = (rx + 1) * RW - 1, y = ry * RH + rng.int(3, RH - 4);
    road(x, y); road(x + 1, y);
  }
  for (let ry = 0; ry < 2; ry++) for (let rx = 0; rx < 3; rx++) {
    const y = (ry + 1) * RH - 1, x = rx * RW + rng.int(3, RW - 4);
    road(x, y); road(x, y + 1);
  }
  const free = (r) => {
    for (let t = 0; t < 200; t++) {
      const x = r.x0 + rng.int(2, RW - 3), y = r.y0 + rng.int(2, RH - 3);
      if (grid[y][x] === '.' || grid[y][x] === ',') return { x, y };
    }
    return { x: r.x0 + 3, y: r.y0 + 3 };
  };
  const quest = { ...rng.pick(QUESTS), region: 8, done: false };
  const goalSpot = free(regions[8]);
  grid[goalSpot.y][goalSpot.x] = quest.glyph;
  // Gear: two pieces on the road, each gating a hazard band in a later region.
  const gearKeys = rng.shuffle(Object.keys(GEAR)).slice(0, 3);
  const items = [];
  gearKeys.forEach((key, i) => {
    const spot = free(regions[[0, 3, 4][i]]);
    items.push({ key, ...spot, taken: false });
    // Hazard band of the matching kind in a region beyond the gear.
    const hr = regions[[5, 6, 7][i]];
    const tile = GATE_TILE[GEAR[key].opens];
    for (let t = 0; t < 14; t++) {
      const x = hr.x0 + rng.int(2, RW - 3), y = hr.y0 + rng.int(2, RH - 3);
      if (grid[y][x] === '.') grid[y][x] = tile;
    }
  });
  // A true clue, carved on a shrine stone in the centre region.
  const clue = `The ${quest.thing} waits in ${regions[8].name}, past the ${GEAR[gearKeys[0]].opens}. Carry the ${GEAR[gearKeys[0]].name}.`;
  const clueSpot = free(regions[4]); grid[clueSpot.y][clueSpot.x] = '?';
  // Beasts in the far regions; the quest beast is bigger.
  const beasts = [];
  for (const ri of [2, 4, 5, 6, 7]) {
    const b = rng.pick(BEASTS), spot = free(regions[ri]);
    beasts.push({ ...b, maxHp: b.hp, ...spot, home: ri, awake: false });
  }
  if (quest.kind === 'beast') {
    beasts.push({ glyph: 'X', name: 'the pass beast', hp: 12, maxHp: 12, dmg: 3, speed: 1,
                  trait: 'the quest beast: drive it off or kill it', ...goalSpot, home: 8, awake: false, questBeast: true });
    grid[goalSpot.y][goalSpot.x] = '.';
  }
  const start = free(regions[0]);
  grid[start.y][start.x] = '.';
  return { seed, rng, grid, regions, quest, goalSpot, items, beasts, clue, clueSpot, start, gearKeys };
}
export const regionAt = (w, x, y) => w.regions[Math.floor(y / RH) * 3 + Math.floor(x / RW)];
