// story-test.ts WORLD_DIR [SECONDS]: the words of many matches of the world (world.json, cups/), read by a machine: nothing breaks, nothing is left undefined or in English, lines stay short, and the numbers said are those of the engine.
import { readFileSync } from "node:fs"; import { TU, beatLine, details, headline, moments, needs, outcome, turnStory, why, type Cast } from "./story.js"; import { across, rerun, tale } from "./tale.js"; import { cardName } from "./say.js";
const [dir, secs = "60"] = process.argv.slice(2), W = JSON.parse(readFileSync(`${dir}/world.json`, "utf8")), bots = new Map<string, any>(W.bots.map((b: any) => [b.id, b])), cups = new Map<number, any[]>(), cup = (n: number) => cups.get(n) ?? cups.set(n, JSON.parse(readFileSync(`${dir}/cups/${n}.json`, "utf8"))).get(n)!;
const deck = (x: any) => ({ leader: x.leader, cards: Object.entries(x.deck).flatMap(([c, k]) => Array<string>(k as number).fill(c)) }), bad = new Map<string, { n: number; at: string }>(), fail = (what: string, at: string) => { const x = bad.get(what); if (x) x.n++; else bad.set(what, { n: 1, at }); };
const source = readFileSync(new URL("./story.ts", import.meta.url), "utf8"); for (const [, v] of source.matchAll(/(?<!\$)\{([a-zàèìòù_]+)\}/g)) if (!TU[v!]) fail(`"${v}" has no second person`, "story.ts");
/** Words only the engine says, once the card names are taken away; and marks of a broken sentence. */
const ENGINE = /\b(the|your|with|card|cards|draw|choose|activate|attack|power|cost|place|undefined|null|NaN|object|deck|bottom|top)\b|\[|\]|[{}—–]| {2}|^\s|\s$|\s[,;:.]|,,|::|;;|\.\./i;
const MAX = { headline: 112, badge: 20, beat: 330, detail: 330, why: 190, title: 48, turn: 260, moment: 60 }, long: Record<string, [number, string]> = {}; let lines = 0, over70 = 0, heads = 0;
const read = (kind: keyof typeof MAX, x: string, at: string, names: string[]) => {
  lines++; let bare = x; for (const n of names) bare = bare.replaceAll(n, "X"); if (!x) fail(`${kind}: empty`, at); if (ENGINE.test(bare)) fail(`${kind}: strange text: ${bare.slice(0, 110)}`, at);
  if (x.length > MAX[kind]) fail(`${kind}: too long (${x.length}): ${x.slice(0, 200)}`, at); if (x.length > (long[kind]?.[0] ?? 0)) long[kind] = [x.length, x]; if (/\b1 (Vite|carte|attacchi|blocker attivi)\b|\b(0|[2-9]|1\d) (Vita|carta|attacco)\b/.test(bare)) fail(`${kind}: plural: ${bare.slice(0, 110)}`, at);
};
const t0 = Date.now(), all: any[] = W.matches, third = new RegExp(`^(${Object.keys(TU).filter((v) => !["suo", "il_suo", "è"].includes(v)).join("|")})(?![a-zàèìòù])`); let n = 0;
for (let k = 0; k < all.length && Date.now() - t0 < Number(secs) * 1000; k++) {
  const m = all[(k * 371) % all.length], g = cup(m[0])[m[1]], a = bots.get(m[3]), b = bots.get(m[4]), t = tale(rerun({ p1: deck(a), p2: deck(b), seed: g.id, startingPlayer: m[5] ? "p2" : "p1" }, g.moves)), names = [...new Set([a.name, b.name, ...[a, b].flatMap((x) => [x.leader, ...Object.keys(x.deck)]).map(cardName)])].sort((x, y) => y.length - x.length); n++;
  for (const c of [{ p1: { name: a.name }, p2: { name: b.name } }, { p1: { name: "Tu", you: true }, p2: { name: b.name } }] as Cast[]) {
    for (const p of t.plays) {
      const at = `match-${m[0]}-${m[1]} play ${p.n}`; try {
        const h = headline(p, c), o = outcome(p, c), ys = why(p, t, c), ds = details(p, c), bs = p.beats.map((b) => beatLine(p, b, c)), q = p.battle; heads++; if (h.length > 70) over70++;
        read("headline", h, at, names); if (o) read("badge", o.text, at, names); for (const x of ys) read("why", x, at, names); for (const x of ds) read("detail", x, at, names); for (const x of bs) read("beat", x, at, names);
        if (new Set(ys).size < ys.length || new Set(ds).size < ds.length) fail("the same line twice", at); if (c[p.who].you && third.test(h)) fail(`headline: third person for the reader: ${h}`, at);
        if (q) { // what the words say, against the engine
          const es = p.beats.flatMap((b) => b.events), over = es.find((e) => e.type === "battle-resolved"), line = bs[p.beats.findIndex((b) => b.kind === "result")] ?? "", num = [...line.matchAll(/−?\d+/g)].map((x) => Number(x[0].replace("−", "-")));
          if (!h.endsWith(`, ${q.declared}`)) fail("headline: power", at); if (over?.type === "battle-resolved" && !(num.includes(over.attackPower) && num.includes(over.defensePower))) fail(`result: powers: ${line}`, at);
          if (over?.type === "battle-resolved" && over.attackPower < over.defensePower !== (q.outcome === "stopped")) fail("stopped against the rule", at);
          const damage = es.filter((e) => e.type === "damage-taken" && e.playerId !== p.who).length; if (q.outcome === "life" && o && !p.to.winner && damage && !o.text.includes(`−${damage} Vit`)) fail(`badge: ${o.text} for ${damage} damage`, at);
          const need = needs(q.attack, q.bare); if (need && (q.bare + need <= q.attack || q.bare + need - 1000 > q.attack)) fail("needs", at); for (const y of ys) { const x = /almeno (\d+)/.exec(y); if (x && Number(x[1]) !== need) fail("why: counter needed", at); }
        }
        if (p.kind === "turn") { const x = /(\d+) DON!!$/.exec(h); if (!x || Number(x[1]) !== p.to.players[p.who].activeDon.length) fail("turn: DON!!", at); }
        for (const [i, x] of p.beats.entries()) { const y = /rest(?:a|ano) (\d+) Vit/.exec(bs[i]!); if (y && Number(y[1]) !== x.state.players[across(p.who)].life.length) fail("beat: Life left", at); }
      } catch (e) { fail(`exception: ${(e as Error).message}`, at); }
    }
    for (const x of t.turns) { const at = `match-${m[0]}-${m[1]} turn ${x.turn}`; try { const s = turnStory(x, t, c); read("title", s.title, at, names); for (const l of s.lines) read("turn", l, at, names); if (s.lines.length < 2 || s.lines.length > 4) fail(`turn: ${s.lines.length} lines`, at); } catch (e) { fail(`exception: ${(e as Error).message}`, at); } }
    const at = `match-${m[0]}-${m[1]}`; try { const ms = moments(t, c); for (const x of ms) { read("moment", x.label, at, names); if (!t.plays[x.play]) fail("moment: no such play", at); } for (const x of t.turns) { const v = c[across(x.who)], inside = ms.filter((y) => y.play >= x.first && y.play <= x.last), lost = inside.filter((y) => y.kind === "life" && (v.you ? /^(Perdi|Resti)/.test(y.label) : y.label.includes(v.name) && !/aggiunge/.test(y.label))); if (lost.length && inside.some((y) => /^Turno \d+: /.test(y.label))) fail("moments: the same Life told twice", at); } if (new Set(ms.map((x) => x.play)).size < ms.length) fail("moments: two on one play", at); if (ms.length > 15 || ms.length < Math.min(8, t.turns.length)) fail(`moments: ${ms.length}`, at); if (ms.at(-1)?.kind !== "end") fail("moments: no end", at); if (ms.some((x, i) => i > 0 && x.play <= ms[i - 1]!.play)) fail("moments: order", at); } catch (e) { fail(`exception: ${(e as Error).message}`, at); }
  }
}
console.log(`${n} matches, ${lines} lines, headlines over 70: ${((100 * over70) / heads).toFixed(1)}%`); for (const [k, [l, x]] of Object.entries(long)) console.log(`longest ${k} (${l}): ${x}`);
for (const [k, { n, at }] of [...bad].sort((x, y) => y[1].n - x[1].n).slice(0, 40)) console.log(`${n} x ${k}  (${at})`); console.log(bad.size ? `${bad.size} problems` : "all right"); process.exit(bad.size ? 1 : 0);
