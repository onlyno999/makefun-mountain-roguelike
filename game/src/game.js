// Game state and keyboard turns. Ordinary encounters are the tactical core:
// bump to strike, throw a stone at range, spend stamina to brace, use gear
// to turn terrain, or retreat — every choice costs a turn the beasts also get.
import { generate, regionAt, GEAR } from './world.js';

export function newGame(seed) {
  const w = generate(seed);
  return {
    w, turn: 0, over: false, outcome: '', phase: 'out', // out -> back (pass changed)
    hero: { x: w.start.x, y: w.start.y, hp: 14, maxHp: 14, stamina: 6, stones: 4, gear: [], braced: false },
    log: [`The mountain calls. Quest: ${w.quest.verb.toLowerCase()} — ${w.quest.thing}, in Summit Gate.`,
          'Find the clue stone (?) in The Wind Shrine. Gear gates danger: carry it.'],
    kills: 0, fled: 0,
  };
}
const tile = (g, x, y) => (g.w.grid[y] || [])[x] ?? '#';
const beastAt = (g, x, y) => g.w.beasts.find(b => b.hp > 0 && b.x === x && b.y === y);
const has = (g, key) => g.hero.gear.includes(key);

function passable(g, x, y) {
  const t = tile(g, x, y);
  if ('#^T'.includes(t)) return { ok: false, why: 'solid rock and pine' };
  if (t === '~') return has(g, 'rope') ? { ok: true, note: 'You rope across the chasm.' }
                                       : { ok: false, why: 'a chasm — you need a climbing rope (R)' };
  if (t === '%') return has(g, 'pick') ? { ok: true, note: 'Your ice pick clears the rockfall.' }
                                       : { ok: false, why: 'rockfall — you need an ice pick (P)' };
  if (t === '&' && g.w.quest.kind !== 'curse')
    return has(g, 'ward') ? { ok: true, note: 'The rowan ward hushes the curse stones.' }
                          : { ok: false, why: 'curse stones — you need a rowan ward (W)' };
  return { ok: true };
}
function say(g, s) { g.log.push(s); if (g.log.length > 7) g.log.shift(); }

function hurtHero(g, dmg, from) {
  if (g.hero.braced) { dmg = Math.max(0, dmg - 2); say(g, `Braced: ${from} lands for ${dmg}.`); }
  g.hero.hp -= dmg;
  if (g.hero.hp <= 0) { g.over = true; g.outcome = `Died in ${regionAt(g.w, g.hero.x, g.hero.y).name} on turn ${g.turn}, quest unfinished. The pass keeps its secret.`; }
}
function beastsTurn(g) {
  for (const b of g.w.beasts) {
    if (g.over || b.hp <= 0) continue;
    const dist = Math.abs(b.x - g.hero.x) + Math.abs(b.y - g.hero.y);
    if (dist <= 6) b.awake = true;
    if (!b.awake) continue;
    if (b.hp === 1 && b.name === 'scree goblin') { // cowardly trait
      b.x += Math.sign(b.x - g.hero.x); say(g, 'The scree goblin flees, shrieking.'); g.fled++; continue;
    }
    for (let step = 0; step < b.speed; step++) {
      const d = Math.abs(b.x - g.hero.x) + Math.abs(b.y - g.hero.y);
      if (d === 1) {
        hurtHero(g, b.dmg, `the ${b.name}`);
        if (b.name === 'shrine snake') { g.hero.stamina = Math.max(0, g.hero.stamina - 1); say(g, 'Venom: stamina -1.'); }
        break;
      }
      const dx = Math.sign(g.hero.x - b.x), dy = Math.sign(g.hero.y - b.y);
      const moves = Math.abs(g.hero.x - b.x) > Math.abs(g.hero.y - b.y)
        ? [[b.x + dx, b.y], [b.x, b.y + dy]] : [[b.x, b.y + dy], [b.x + dx, b.y]];
      const m = moves.find(([x, y]) => passable(g, x, y).ok && !beastAt(g, x, y) && !(x === g.hero.x && y === g.hero.y));
      if (m) [b.x, b.y] = m;
    }
  }
}
function afterTurn(g) {
  g.turn++;
  g.hero.stamina = Math.min(6, g.hero.stamina + (g.hero.braced ? 0 : 1));
  beastsTurn(g);
  g.hero.braced = false;
  const r = regionAt(g.w, g.hero.x, g.hero.y);
  if (!r.seen) { r.seen = true; say(g, `Region ${r.i + 1}/9: ${r.name}.`); }
  if (g.phase === 'back' && r.i === 0 && !g.over) {
    g.over = true;
    g.outcome = `You came back down through the changed pass and lived. Quest done in ${g.turn} turns, ${g.kills} beasts slain, ${g.fled} fled.`;
  }
}
export function questDone(g) {
  g.w.quest.done = true; g.phase = 'back';
  // The pass changes on the way back: avalanche, fresh beasts, meltwater rising.
  const w = g.w;
  for (let t = 0; t < 26; t++) {
    const x = w.rng.int(2, 54), y = w.rng.int(2, 30);
    if (w.grid[y][x] === '.' && !(x === g.hero.x && y === g.hero.y)) w.grid[y][x] = w.rng.chance(0.5) ? '%' : '~';
  }
  for (const ri of [1, 3, 5]) {
    const r = w.regions[ri];
    w.beasts.push({ glyph: 'w', name: 'pass wolf', hp: 5, maxHp: 5, dmg: 2, speed: 2,
      trait: 'fast: moves twice, hits hard', x: r.x0 + 9, y: r.y0 + 5, home: ri, awake: false });
  }
  say(g, 'Quest done! An avalanche answers: the pass has CHANGED — new rockfall, meltwater, wolves. Get back to Pinefall Steps alive.');
}

export function act(g, action) {
  if (g.over) return;
  const h = g.hero;
  if (action.type === 'move') {
    const x = h.x + action.dx, y = h.y + action.dy;
    const b = beastAt(g, x, y);
    if (b) { // bump = strike; braced beasts and armour matter
      const dmg = b.name === 'toll troll' ? 1 : 2;
      b.hp -= dmg; b.awake = true;
      say(g, `You strike the ${b.name} for ${dmg} (${Math.max(0, b.hp)}/${b.maxHp} HP). ${b.trait}.`);
      if (b.hp <= 0) { g.kills++; g.hero.stones += 1;
        say(g, `The ${b.name} falls. You pocket a good throwing stone (+1).`); if (b.questBeast) questDone(g); }
      return afterTurn(g);
    }
    const p = passable(g, x, y);
    if (!p.ok) { say(g, `Blocked: ${p.why}.`); return; }
    if (tile(g, x, y) === '=' && !has(g, 'boots') && g.w.rng.chance(0.5)) {
      say(g, 'Ice! Without spiked boots you slip and lose the turn.'); return afterTurn(g);
    }
    h.x = x; h.y = y;
    if (p.note) say(g, p.note);
    if (tile(g, x, y) === ':' && !has(g, 'lantern')) say(g, 'Dark cut: without a storm lantern you feel your way, beasts unseen.');
    const item = g.w.items.find(i => !i.taken && i.x === x && i.y === y);
    if (item) { item.taken = true; h.gear.push(item.key);
      say(g, `Gear: ${GEAR[item.key].name} — ${GEAR[item.key].note}.`); }
    if (x === g.w.clueSpot.x && y === g.w.clueSpot.y) say(g, `Clue (true): ${g.w.clue}`);
    if (tile(g, x, y) === g.w.quest.glyph && g.w.quest.kind !== 'beast' && !g.w.quest.done) {
      if (g.w.quest.kind === 'curse' && !has(g, 'ward')) say(g, 'The curse stone burns your hands: bring a rowan ward (W) to break it.');
      else questDone(g);
    }
    return afterTurn(g);
  }
  if (action.type === 'throw') { // ranged option: costs a stone, troll armour ignores it
    if (h.stones <= 0) { say(g, 'No stones left. Bracing or retreat may serve better.'); return; }
    const near = g.w.beasts.filter(b => b.hp > 0 && Math.abs(b.x - h.x) + Math.abs(b.y - h.y) <= 4)
      .sort((a, b) => (Math.abs(a.x - h.x) + Math.abs(a.y - h.y)) - (Math.abs(b.x - h.x) + Math.abs(b.y - h.y)))[0];
    if (!near) { say(g, 'No beast within stone range (4).'); return; }
    h.stones--; near.awake = true;
    if (near.name === 'toll troll') say(g, 'The stone bounces off the toll troll. Armour: close in, or go around.');
    else { near.hp -= 2; say(g, `Stone hits the ${near.name} for 2 (${Math.max(0, near.hp)}/${near.maxHp} HP). Stones left: ${h.stones}.`);
      if (near.hp <= 0) { g.kills++; say(g, `The ${near.name} falls.`); if (near.questBeast) questDone(g); } }
    return afterTurn(g);
  }
  if (action.type === 'brace') {
    if (h.stamina < 2) { say(g, 'Too winded to brace (needs 2 stamina).'); return; }
    h.stamina -= 2; h.braced = true;
    say(g, 'You brace behind your pack: next hit -2, but the beasts still move.');
    return afterTurn(g);
  }
  if (action.type === 'wait') { say(g, 'You wait, watching the pass. Stamina returns.'); return afterTurn(g); }
}
