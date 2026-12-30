// One match of the living world, played again on the engine and shown by the clock (world/DATI.md, `w_play`): on air what is still to come stays hidden, then it is the usual replay. When it cannot be played again (other rules, a list that is missing) it shows how the match went, turn by turn, from its tape.
import type { GameState } from "@one-piece-sim/engine-core"; import { rerun, tale, upTo, type Tale } from "./tale.js"; import { mountViewer, type Mark, type Viewer } from "./viewer.js"; import type { Reel } from "./clock.js";
declare const __RULES__: string;
interface Seat { name: string; deck: { leader: string; cards: Record<string, number> } | null }
export interface Film { reel: Reel; a: Seat; b: Seat; art: (n: string) => string; open: (n: string) => void; filming: (v: Viewer | null, t?: Tale) => void; /** where to start, a saved move; only once the match is over */ at?: number | undefined; /** mistakes found in it: none while it is on air */ marks: () => Mark[]; esc: (x: string) => string }
/** How the table stands: a count, not a forecast. Life, Characters and half the hand, added up: one is ahead by 3 or more. On 120 matches of the world, at the end of a turn, whoever was called ahead (31% of the turns) went on to win 80% of the times. */
export function edge(s: GameState, a: string, b: string): { who: string | null; text: string } {
  const { p1, p2 } = s.players, all = [["Vite", p1.life.length, p2.life.length, 1], ["Personaggi", p1.board.length, p2.board.length, 1], ["mano", p1.hand.length, p2.hand.length, 0.5]] as const, d = all.reduce((n, [, x, y, w]) => n + (x - y) * w, 0);
  return { who: d >= 3 ? a : d <= -3 ? b : null, text: all.map(([k, x, y]) => `${k} ${x}-${y}`).join(", ") };
}
/** Fills `box` and keeps it going; gives back what stops it. */
export function film(box: HTMLElement, o: Film): () => void {
  let id = 0, gone = false, view: Viewer | null = null; const { reel: r, a, b, esc } = o;
  const plain = (why: string) => {
    let was = ""; const draw = () => { const rows = new Map<number, number[]>(); for (const x of r.tape()) rows.set(x[1]!, x); const v = r.won(), h = `<p>${why} Ecco come ${v === undefined ? "sta andando" : "è andata"}, turno per turno.</p>${v === undefined ? "" : `<p><b>${v === null ? "Nessun vincitore" : `Vince ${esc((v ? b : a).name)}`}</b></p>`}<table><thead><tr><th>Turno</th><th>Vite ${esc(a.name)}</th><th>Vite ${esc(b.name)}</th><th>Personaggi</th></tr></thead><tbody>${[...rows].map(([t, x]) => `<tr><td>${t || "Mani"}</td><td>${t ? x[2] : "–"}</td><td>${t ? x[3] : "–"}</td><td>${x[4]}-${x[5]}</td></tr>`).join("")}</tbody></table>`; if (h !== was) box.innerHTML = was = h; };
    box.className = "tape"; draw(); id = window.setInterval(draw, 1000);
  };
  const roll = () => {
    if (gone) return; if (!a.deck || !b.deck) return plain("Manca la lista di uno dei due, quindi non si può rigiocare sul tavolo."); /* most matches never meet the rule that changed: those that still end as recorded are shown */ const other = !!r.rules && r.rules !== __RULES__;
    let t: Tale; const deck = (s: Seat) => ({ leader: s.deck!.leader, cards: Object.entries(s.deck!.cards).flatMap(([c, k]) => Array<string>(k).fill(c)) });
    try { t = tale(rerun({ p1: deck(a), p2: deck(b), seed: r.id, startingPlayer: r.first ? "p2" : "p1" }, r.moves)); if (!r.fits(t.winner === null ? null : t.winner === "p2" ? 1 : 0, t.end.turn)) throw new Error("ends differently"); } catch { return plain(other ? "Giocata con una versione precedente delle regole, quindi non si può rigiocare sul tavolo." : "Rigiocata, non finisce come è stata salvata."); }
    const n = t.moves.length, seen = () => Math.min(n, r.shown()); let was = seen(), live = was < n; box.innerHTML = `<p class="edge"></p><div></div>`; const line = box.firstElementChild as HTMLElement;
    view = mountViewer(box.lastElementChild as HTMLElement, { tale: live ? upTo(t, was) : t, cast: { p1: { name: a.name }, p2: { name: b.name } }, low: "p1", art: o.art, open: o.open, live, ...(o.at === undefined || live ? {} : { at: Math.min(o.at, n - 1) }) }); o.filming(view, t); Object.assign(window, { replay: { tale: t, view } }); // for the tests
    let said = "", told = ""; const beat = () => {
      const to = seen(); if (live && to !== was) { was = to; live = to < n; view!.grow(live ? upTo(t, to) : t, live); }
      const [p, q] = view!.at(), s = t.plays[p]!.beats[q]?.state ?? t.plays[p]!.to, x = edge(s, a.name, b.name), h = s.phase === "mulligan" ? `<b>Si parte</b> Mani iniziali` : `<b>${x.who ? `Avanti ${esc(x.who)}` : "Equilibrio"}</b> ${x.text}`; if (h !== said) line.innerHTML = said = h; if (!live) { const m = o.marks().filter((x) => x.move < n), k = JSON.stringify(m); if (k !== (told || "[]")) { told = k; view!.mark(m); } }
    }; beat(); id = window.setInterval(beat, 200);
  };
  box.className = ""; box.innerHTML = `<p class="wait">Rigioco la partita…</p>`; const first = window.setTimeout(roll, 30);
  return () => { gone = true; clearTimeout(first); clearInterval(id); view?.destroy(); if (view) o.filming(null); };
}
