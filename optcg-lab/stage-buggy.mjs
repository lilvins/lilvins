// Buggy OP09-042: how likely is Alvida EB05-021 in hand, with a card to trash beside it, on the turn of the first 5 DON!! for the Leader (third own turn), with 0..4 copies of the Stage OP09-060?
// A Alvida 9, M Mr.3 cost 1, C Cross Guild (event), S Stage, D Alvida 4 (draw 3, trash 2), T Mr.3 cost 4 (draw 2), g other Cross Guild cards, x the rest. The Stage takes the place of cards that find nothing.
const N = +(process.argv[2] ?? 200000); let seed = 12345; const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (d) => { for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } return d; };
const deckOf = (s, full) => { const d = [..."AAAAMMMMCCCC", ..."S".repeat(s), ...(full ? "DDDDTTTT" : "")]; while (d.length < 36) d.push("g"); while (d.length < 50) d.push("x"); return d; };
const WORTH = { A: 9, S: 7, C: 6, M: 5, D: 4, T: 3, g: 1, x: 0 };
function play(deck, hand, first, turns) { // the turns up to the one with the Leader's effect, always digging for Alvida; true at the first turn in which it is there
  let stage = false, seen = 0; const has = (c) => hand.includes(c), take = (c) => hand.splice(hand.indexOf(c), 1), draw = (n) => { for (let i = 0; i < n && deck.length; i++) { hand.push(deck.shift()); seen++; } };
  for (let t = 1; t <= turns; t++) { let don = Math.min(10, first ? 2 * t - 1 : 2 * t); const last = t >= 3; if (last) don -= 5; if (!(first && t === 1)) draw(1); let used = false;
    for (let go = true; go && !has("A"); ) { go = false;
      if (!stage && has("S") && don >= 1) { take("S"); don--; stage = true; go = true; continue; }
      if (stage && !used && hand.length >= 2) { used = true; go = true; const v = (c) => (c === "S" ? 0.5 : last && t === turns && don < 1 ? 0 : WORTH[c]); hand.sort((a, b) => v(a) - v(b)); deck.push(...hand.splice(0, 2)); draw(2); continue; }
      const q = has("C") ? "C" : has("M") ? "M" : ""; if (q && don >= 1) { take(q); don--; go = true; const top = deck.splice(0, 4); seen += top.length; const ok = top.filter((c) => "AMCSDg".includes(c) && !(q === "M" && c === "M") && !(c === "S" && stage)).sort((a, b) => WORTH[b] - WORTH[a])[0]; if (ok) { top.splice(top.indexOf(ok), 1); hand.push(ok); } deck.push(...top); continue; }
      if (don >= 4 && has("D")) { take("D"); don -= 4; go = true; draw(3); if (!has("A")) { hand.sort((a, b) => WORTH[a] - WORTH[b]); hand.splice(0, 2); } else { hand.sort((a, b) => WORTH[a] - WORTH[b]); hand.splice(0, Math.min(2, hand.length - 1)); } continue; }
      if (don >= 4 && has("T")) { take("T"); don -= 4; go = true; draw(2); continue; } }
    if (last && has("A") && hand.length >= 2) return [t, seen]; }
  return [99, seen]; }
const kind = (h) => `${h.includes("A") ? "A" : ""}${h.includes("S") ? "S" : ""}${Math.min(2, h.filter((c) => c === "C" || c === "M").length)}`;
for (const full of [false, true]) for (const first of [true, false]) for (const s of [0, 1, 2, 3, 4]) { const by = new Map(); let fresh = 0, n0 = N / 2; for (let i = 0; i < n0; i++) { const d = shuffle(deckOf(s, full)), h = d.splice(0, 5), k = kind(h), ok = play(d, h, first, 3)[0] === 3 ? 1 : 0; fresh += ok; const b = by.get(k) ?? [0, 0]; b[0] += ok; b[1]++; by.set(k, b); } fresh /= n0;
  const keep = new Set([...by].filter(([k, b]) => k.includes("A") || b[0] / b[1] >= fresh).map(([k]) => k)); let t3 = 0, t4 = 0, mull = 0, seen = 0, open = 0;
  for (let i = 0; i < N; i++) { let d = shuffle(deckOf(s, full)), h = d.splice(0, 5); if (!keep.has(kind(h))) { mull++; d = shuffle(deckOf(s, full)); h = d.splice(0, 5); } if (h.includes("A")) open++; const [t, z] = play(d, h, first, 4); if (t === 3) t3++; if (t <= 4) t4++; seen += z; }
  console.log(JSON.stringify({ carte4: full, primo: first, stage: s, terzo: +(100 * t3 / N).toFixed(1), quarto: +(100 * t4 / N).toFixed(1), mulligan: +(100 * mull / N).toFixed(0), iniziale: +(100 * open / N).toFixed(1), tiene: [...keep].join(" ") })); }
