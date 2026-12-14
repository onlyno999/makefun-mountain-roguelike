// Rendering: the whole nine-region pass as ASCII, readable at a glance,
// plus panels naming seed, region, quest, clue, gear and the tactical choice.
import { W, H, regionAt, GEAR } from './world.js';

const COLOR = { '#': '#5b6b7a', '^': '#8fa3b8', 'T': '#3f7d4e', '.': '#cbbf9f', ',': '#e8d9a0',
  '~': '#4fa3d8', ':': '#7a6a9a', '%': '#b08968', '&': '#c65d8f', '=': '#bfe3ea',
  '?': '#ffd75e', '*': '#ffe27a', '@': '#ffffff' };
export function mapHtml(g) {
  const { w, hero } = g;
  const dark = !hero.gear.includes('lantern');
  let out = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let ch = w.grid[y][x];
      const item = w.items.find(i => !i.taken && i.x === x && i.y === y);
      if (item) ch = GEAR[item.key].glyph;
      const beast = w.beasts.find(b => b.hp > 0 && b.x === x && b.y === y);
      if (beast) ch = (ch === ':' && dark && Math.abs(x - hero.x) + Math.abs(y - hero.y) > 2) ? ':' : beast.glyph;
      if (x === hero.x && y === hero.y) ch = '@';
      const inRegion = regionAt(w, x, y) === regionAt(w, hero.x, hero.y);
      const col = beast && ch === beast.glyph ? '#ff7a6b' : (COLOR[ch] || '#d8e2ea');
      out += `<span style="color:${col};opacity:${inRegion ? 1 : 0.55}">${ch}</span>`;
    }
    out += '\n';
  }
  return out;
}
export function panelHtml(g) {
  const { w, hero } = g, r = regionAt(w, hero.x, hero.y);
  const near = w.beasts.filter(b => b.hp > 0 && Math.abs(b.x - hero.x) + Math.abs(b.y - hero.y) <= 4);
  const gear = hero.gear.length ? hero.gear.map(k => `${GEAR[k].glyph} ${GEAR[k].name}`).join(' · ') : 'none yet — find R/L/P/W/B';
  return `
  <div class="box"><b>WHEN THE MOUNTAIN CALLS</b> · seed <b>${w.seed}</b> · turn ${g.turn}<br>
  Region <b>${r.i + 1}/9 ${r.name}</b> · ${g.phase === 'back' ? '<span class="warn">RETURN: the pass has changed</span>' : 'outward bound'}<br>
  Quest: <b>${w.quest.verb} — ${w.quest.thing}</b> (Summit Gate) ${w.quest.done ? '✓ done, get home' : ''}<br>
  Clue (true): <i>${w.clue}</i></div>
  <div class="box">HP <b>${Math.max(0, hero.hp)}/${hero.maxHp}</b> · stamina ${hero.stamina}/6 · stones ${hero.stones}<br>
  Gear carried: <b>${gear}</b><br>
  ${near.length ? `<span class="warn">Encounter: ${near.map(b => `${b.glyph} ${b.name} ${b.hp}/${b.maxHp}HP — ${b.trait}`).join('; ')}</span><br>
  <b>Your choice:</b> move into it to strike · <b>F</b> throw a stone (range 4, troll-proof) · <b>B</b> brace (-2 dmg, 2 stamina) · retreat and let terrain/gear work.`
    : 'No beast in reach. Cross the pass: arrows/WASD move, F throw stone, B brace, . wait.'}</div>
  <div class="box log">${g.log.map(l => `› ${l}`).join('<br>')}</div>
  ${g.over ? `<div class="box end"><b>RUN OVER.</b> ${g.outcome}<br>Press <b>N</b> for a new seed.</div>` : ''}
  <div class="foot">ASCII art drawn in code for this entry (no asset pack used; nothing to credit). @ you · # rock ^ peak T pine , road ~ chasm : dark % rockfall &amp; curse = ice ? clue</div>`;
}
