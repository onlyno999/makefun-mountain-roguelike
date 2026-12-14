// Seeded RNG: one seed sets the whole pass, the quest and every encounter.
export function makeRng(seed) {
  let s = 2166136261 >>> 0;
  for (const ch of String(seed)) { s ^= ch.codePointAt(0); s = Math.imul(s, 16777619) >>> 0; }
  const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  return {
    next,
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    shuffle: (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  };
}
