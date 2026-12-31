// "Piani per incrocio": my deck, the opponent's, and one short sheet to read on a phone before the match. Data: curve.json, written by curve_pagina.py from misure/curve/.
import { cardRegistry } from "@one-piece-sim/cards"; import { cardName } from "./say.js";
type Sure = "provato" | "indizio" | "idea"; type Seat = "first" | "second";
/** the turn, the last turn it holds for (0: no end) and the cards, the preferred one first */
type Turn = [number, number, string[]];
interface Side { keep: string; say: string; curves: { say: string; turns: Turn[] }[] }
interface Sheet { sure: Sure; go: Seat; why: string; role: string; idea: string; close: string; avoid: string; from: string; first: Side; second: Side }
export interface Sheets { leaders: Record<string, string>; sheets: Record<string, Sheet> }
/** A study of a pairing with matches to watch (piani.json): its card points to it. */
export interface Study { id: string; hero: string; foe: string; title: string; about: string }
export interface Note { hero: string; foe: string; title: string; state: string; text: string }
interface Env { app: HTMLElement; esc: (x: string) => string; img: (n: string, more?: string) => string; pic: (n: string, note?: string, cls?: string) => string; foot: string }
const SURE: Record<Sure, [string, string]> = { provato: ["Provato", "confermato da una prova con le regole scritte prima di giocare"], indizio: ["Indizio", "le partite vanno in questa direzione, ma non bastano per dirlo sicuro"], idea: ["Idea", "è un ragionamento, nessuna prova lo ha ancora confermato"] };
const flat = (c: string) => c.replace("-", ""), CODE = /\b(?:OP|EB|ST|PRB)\d\d-\d{3}\b|\bP-\d{3}\b/g;
/** Leaders in the address: "OP18021" or "OP18021-OP15058". */
export const SHEET = /^#piani-[A-Z]+\d{5}(-[A-Z]+\d{5})?$/;
export function curves({ app, esc, img, pic, foot }: Env, D: Sheets, studies: Study[], notes: Note[]) {
  const ids = Object.keys(D.leaders), name = (l: string) => esc(D.leaders[l]!), of = (x?: string) => ids.find((l) => flat(l) === x);
  /** Names that two different cards of the sheet on show have: they are told apart by their cost. */
  let twins = new Set<string>(); const call = (n: string) => { const x = cardName(n), c = (cardRegistry.get(n) as { cost?: number } | undefined)?.cost; return twins.has(x) && c !== undefined ? `${x} (costo ${c})` : x; };
  /** A card number in a sentence becomes the card's name, to press and see; where the sentence already says the name, only the number stays. */
  const prose = (x: string) => { let at = 0, out = ""; for (const m of x.matchAll(CODE)) { const n = m[0], full = cardName(n), said = full.split(/[^\p{L}\d]+/u).some((w) => w.length > 3 && x.slice(Math.max(0, m.index - 40), m.index + n.length + 40).toLowerCase().includes(w.toLowerCase())); out += `${esc(x.slice(at, m.index))}<button type="button" class="word" data-card="${n}">${esc(said ? n : call(n))}</button>`; at = m.index + n.length; } return out + esc(x.slice(at)); };
  const tag = (s: Sure) => `<b class="sure ${s}">${SURE[s][0]}</b>`, pickers = (a?: string, b?: string) => `<div class="versus">${([["mine", "Il mio mazzo", a], ["foe", "Contro", b]] as const).map(([id, t, now]) => `<label for="${id}">${now ? `<i class="face">${img(now)}</i>` : ""}<span>${t}</span><select id="${id}">${now ? "" : `<option value="">Scegli</option>`}${ids.map((l) => `<option value="${flat(l)}"${l === now ? " selected" : ""}>${name(l)}</option>`).join("")}</select></label>`).join("")}</div>`;
  const wire = (a?: string, b?: string) => { const [m, f] = ["#mine", "#foe"].map((q) => app.querySelector<HTMLSelectElement>(q)); for (const e of [m, f]) if (e) e.onchange = () => { location.hash = `piani-${m!.value}${f!.value ? `-${f!.value}` : ""}`; }; app.querySelector<HTMLButtonElement>("#swap")?.addEventListener("click", () => { location.hash = `piani-${flat(b!)}-${flat(a!)}`; }); };
  const grid = (href: (l: string) => string, under: (l: string) => string = () => "") => `<ul class="decks">${ids.map((l) => `<li><a href="#${href(l)}"><i class="face">${img(l)}</i><b>${name(l)}</b>${under(l)}</a></li>`).join("")}</ul>`;
  function mine() {
    app.innerHTML = `<header class="sea"><div class="in top"><h1>Piani per incrocio</h1><p class="big">Scegli il tuo mazzo, poi l'avversario: una scheda corta da leggere prima della partita.</p></div></header><section class="in"><h2>Il mio mazzo</h2>${grid((l) => `piani-${flat(l)}`)}</section>
      <section class="in"><h2>Quanto fidarsi</h2><dl class="jobs">${(Object.keys(SURE) as Sure[]).map((s) => `<div><dt>${tag(s)}</dt><dd>${SURE[s][1][0]!.toUpperCase() + SURE[s][1].slice(1)}.</dd></div>`).join("")}</dl></section>${foot}`;
  }
  function foes(a: string) {
    app.innerHTML = `<header class="sea"><div class="in top"><p><a href="#piani">Cambia mazzo</a></p><div class="chosen"><i class="face">${img(a)}</i><h1>${name(a)}</h1></div></div></header><section class="in"><h2>Contro chi giochi?</h2>${grid((l) => `piani-${flat(a)}-${flat(l)}`, (l) => { const s = D.sheets[`${a} ${l}`]; return s ? tag(s.sure) : `<small>Da scrivere</small>`; })}</section>${foot}`;
  }
  function curve(c: Side["curves"][number], i: number) {
    const now = c.say || "La prima scelta", cut = c.say.length > 60 ? c.say.search(/[.:;] /) : -1, head = cut < 0 ? now : c.say.slice(0, cut), rest = cut < 0 ? "" : c.say.slice(cut + 2); // a long name: its first words are the title
    return `<div class="line"><h3>${i ? (i === 1 ? "Se non arriva: " : "Altrimenti: ") : ""}${prose(head)}</h3>${rest ? `<p>${prose(rest)}</p>` : ""}${c.turns.length ? `<ol style="--n:${Math.max(5, c.turns.length)}">${c.turns.map(([t, z, cards]) => `<li><p><b>${Math.min(10, t)} DON!!</b><small>${z && z < t + 2 ? `turno ${Math.ceil(t / 2)}` : `dal turno ${Math.ceil(t / 2)}`}</small></p>${cards.map((n, k) => pic(n, "", k ? "less" : "")).join("")}</li>`).join("")}</ol>` : ""}</div>`;
  }
  function sheet(a: string, b: string) {
    const s = D.sheets[`${a} ${b}`], more = studies.filter((x) => x.hero === a && x.foe === b), tried = notes.filter((x) => x.hero === a && x.foe === b);
    const seen = new Map<string, Set<string>>(); for (const n of JSON.stringify(s ?? "").match(CODE) ?? []) seen.set(cardName(n), (seen.get(cardName(n)) ?? new Set()).add(n)); twins = new Set([...seen].filter(([, x]) => x.size > 1).map(([x]) => x));
    app.innerHTML = `<header class="sea"><div class="in top matchup"><h1 class="hid">${name(a)} contro ${name(b)}</h1>${pickers(a, b)}<p class="ways"><button type="button" id="swap">Scambia i mazzi</button></p>${s ? `<p class="who-starts">${s.go === "first" ? "Comincia tu" : "Fai cominciare l'altro"}</p>${s.why ? `<p>${prose(s.why)}</p>` : ""}` : ""}</div></header>
      ${s ? `<section class="in sheet"><div><h2>Il piano</h2><p class="big">${prose(s.idea)}</p><p>${prose(s.role)}</p><p class="trust">${tag(s.sure)} <span>${SURE[s.sure][1][0]!.toUpperCase() + SURE[s.sure][1].slice(1)}.</span></p></div>
      <div id="seat"><div class="seats" role="group" aria-label="Chi comincia">${(["first", "second"] as const).map((x) => `<button type="button" data-seat="${x}">${x === "first" ? "Vado primo" : "Vado secondo"}</button>`).join("")}</div><div id="turns" aria-live="polite"></div></div>
      <div class="pair"><div><h2>Come si chiude</h2><p>${prose(s.close)}</p></div><div><h2>Che cosa non fare</h2><p>${prose(s.avoid)}</p></div></div></section>` : `<section class="in"><h2>Questa scheda non c'è ancora</h2><p>I bot non hanno ancora scritto un piano per ${name(a)} contro ${name(b)}. <a href="#piani-${flat(a)}">Guarda gli altri avversari</a>.</p></section>`}
      ${more.length || tried.length ? `<section class="in"><h2>Le prove su questo incrocio</h2>${more.map((x) => `<a class="plan" href="#piani-${x.id}"><i class="face">${img(a)}</i><i class="face">${img(b)}</i><span><b>${esc(x.title)}: le partite da guardare</b><small>${esc(x.about)}</small></span></a>`).join("")}${tried.length ? `<dl class="jobs">${tried.map((x) => `<div><dt>${esc(x.title)}</dt><dd><b>${esc(x.state)}.</b> ${esc(x.text)}</dd></div>`).join("")}</dl>` : ""}</section>` : ""}
      ${s?.from ? `<section class="in"><p><small>Da dove viene: ${prose(s.from)}</small></p></section>` : ""}${foot}`;
    wire(a, b); if (!s) return;
    const show = (x: Seat) => { app.querySelectorAll<HTMLElement>("[data-seat]").forEach((e) => e.setAttribute("aria-pressed", String(e.dataset.seat === x))); const d = s[x]; app.querySelector("#turns")!.innerHTML = `<h2>Che cosa tenere</h2><p>${prose(d.keep)}</p><h2>La curva</h2>${d.say ? `<p>${prose(d.say)}</p>` : ""}${d.curves.map(curve).join("")}${d.curves.some((c) => c.turns.some((t) => t[2].length > 1)) ? `<p><small>In ogni turno la carta grande è la prima scelta, quelle sotto sono la riserva. I DON!! sono quelli normali del turno.</small></p>` : ""}`; };
    app.querySelectorAll<HTMLElement>("[data-seat]").forEach((e) => { e.onclick = () => show(e.dataset.seat as Seat); }); show(s.go);
  }
  return (hash: string) => { const [, x, y] = hash.slice(1).split("-"), a = of(x), b = of(y); if (a && b) sheet(a, b); else if (a) foes(a); else mine(); };
}
