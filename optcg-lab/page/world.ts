// The page of the world of bots: the ranking, one bot at a time, and every match played again on the engine with both hands open. Reads world.json and cups/N.json, written by colony_pack.py.
import type { PlayerId } from "@one-piece-sim/protocol";
import { cardName } from "./say.js"; import { orderOf } from "./live-order.js"; import { mondo } from "./mondo.js"; import { rerun, tale, upTo, type Tale } from "./tale.js"; import { mountViewer, type Viewer } from "./viewer.js";
import { pictures } from "./pictures.js"; import { BUILT } from "../built.js"; declare const __ART_FILES__: string[]; declare const __PLANS__: Record<string, string>;
type List = Record<string, number>; type Row = [cup: number, k: number, round: string, a: string, b: string, first: 0 | 1, won: -1 | 0 | 1, turns: number, lifeA: number, lifeB: number];
interface Bot { id: string; name: string; leader: string; style: string; level: string; trust?: number; says: string[]; deck: List; elo: number; off: number; hist: number[]; w: number; n: number; titles: number; finals: number; start: { first: [number, number]; second: [number, number] }; foes: Record<string, [number, number]>; did: Record<string, number>; curve: Record<string, [string, number][]> }
interface World { bots: Bot[]; mean: Record<string, number>; cups: [number, string, string[]][]; matches: Row[] }
const app = document.querySelector<HTMLElement>("#world")!, $ = <T extends HTMLElement>(q: string) => app.querySelector<T>(q)!, esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), art = pictures(__ART_FILES__, {}, (fresh) => { document.querySelectorAll<HTMLImageElement>("#world img[data-n]").forEach((i) => { i.src = fresh[i.dataset.n!] ?? i.src; }); view?.refresh(); });
const pc = (w: number, n: number) => (n ? `${Math.round((100 * w) / n)}%` : "–"), num = (x: number) => x.toFixed(1).replace(".", ","), cap = (x: string) => x[0]!.toUpperCase() + x.slice(1);
/** 95% interval of a share of wins (Wilson). */
const span = (w: number, n: number) => { const p = w / n, z = 1.96, d = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d; return [Math.round(100 * (c - h)), Math.round(100 * (c + h))] as const; };
const ROUND: Record<string, string> = { quarti: "Quarti", semifinale: "Semifinale", finale: "Finale" }, stage = (r: string) => ROUND[r] ?? `Turno ${r}`;
const HABIT: [string, string][] = [["early", "Attacchi al Leader entro il turno 6"], ["face", "Attacchi al Leader"], ["board", "Attacchi ai Personaggi"], ["guard", "Counter e blocchi"], ["before", "Carte giocate con un attacco ancora da fare"], ["change", "Mani iniziali cambiate"]];
const LEVEL: Record<string, string> = { forte: "Livello forte: gioca sempre la mossa che preferisce.", medio: "Livello medio: una mossa su 17 circa la gioca quasi a caso.", debole: "Livello debole: una mossa su 7 circa la gioca quasi a caso." };
const img = (n: string, more = "") => `<img src="${art(n)}" data-n="${n}" alt="${esc(cardName(n))}" ${more}>`, pic = (n: string, note = "", cls = "") => `<button type="button" class="card ${cls}" data-card="${n}" aria-label="${esc(cardName(n))}${note ? `, ${esc(note)}` : ""}">${img(n, 'loading="lazy"')}${note ? `<span>${note}</span>` : ""}</button>`;
let W: World, by: Map<string, Bot>, stop = () => {};
/** A leader's name, with its number when other leaders share it. */
const deckName = (l: string) => (W.bots.some((b) => b.leader !== l && cardName(b.leader) === cardName(l)) ? `${cardName(l)} ${l}` : cardName(l));
const link = (b: Bot) => `<a href="#bot-${b.id}">${esc(b.name)}</a>`, leaders = () => [...new Set(W.bots.map((b) => b.leader))];

function home() {
  const gap = Math.round(1.41 * [...W.bots].sort((a, b) => a.off - b.off)[W.bots.length >> 1]!.off), top = W.bots[0]!, last = W.cups.at(-1)!, tot = W.matches.length;
  app.innerHTML = `<aside id="strip" hidden></aside><header class="sea"><div class="in hero"><div><h1>${M.world.ready ? "Archivio delle coppe" : "Il mondo dei bot"}</h1><p class="big">${W.bots.length} bot, ${W.cups.length} coppe, ${tot.toLocaleString("it")} partite. In testa c'è <b>${esc(top.name)}</b> con ${esc(deckName(top.leader))}.</p>
    <dl><div><dt>Vittorie di ${esc(top.name)}</dt><dd>${pc(top.w, top.n)}</dd></div><div><dt>Coppe vinte</dt><dd>${top.titles}</dd></div><div><dt>Ultima coppa</dt><dd class="word">${esc(by.get(last[1])!.name)}</dd></div></dl><p><a class="go" href="#sparring">Gioca contro il bot</a> <a class="go two" href="#bot-${top.id}">Apri ${esc(top.name)}</a> <a class="go two" href="#cup-${last[0]}">Guarda l'ultima coppa</a></p></div>${pic(top.leader, "", "lead")}</div></header>
  <section class="in"><h2>Classifica</h2><div class="tools"><label>Mazzo <select id="lead"><option value="">Tutti</option>${leaders().map((l) => `<option value="${l}">${esc(deckName(l))}</option>`).join("")}</select></label><label>Stile <select id="style"><option value="">Tutti</option>${[...new Set(W.bots.map((b) => b.style))].sort().map((x) => `<option value="${x}">${cap(x)}</option>`).join("")}</select></label></div><ol class="rank" id="rank"></ol><p class="lvl">La forza tiene conto di chi hai battuto, su tutte le partite: 100 punti in più vogliono dire vincere circa 64 partite su 100. Fra due bot a meno di ${gap} punti l'uno dall'altro non si può dire chi sia più forte.</p></section>
  <section class="in"><h2>Come vanno i mazzi</h2><p>Vittorie di tutti i bot che giocano quel Leader, contro tutti gli altri. La linea nera segna il 50%.</p><div class="bars">${leaders().map((l) => { const x = W.bots.filter((b) => b.leader === l); return [l, x.reduce((a, b) => a + b.w, 0), x.reduce((a, b) => a + b.n, 0), x.length] as const; }).sort((a, b) => b[1] / b[2] - a[1] / a[2]).map(([l, w, n, k]) => bar(`${esc(deckName(l))} <small>${k} bot</small>`, w, n)).join("")}</div></section>
  <section class="in"><h2>Coppe</h2><ul class="cups">${[...W.cups].reverse().map(([n, c]) => `<li><a href="#cup-${n}">Coppa ${n + 1}</a><span>${esc(by.get(c)!.name)}<small>${esc(deckName(by.get(c)!.leader))}</small></span></li>`).join("")}</ul></section>${foot}`;
  const show = () => { const l = $<HTMLSelectElement>("#lead").value, y = $<HTMLSelectElement>("#style").value; $("#rank").innerHTML = W.bots.map((b, i) => [b, i + 1] as const).filter(([b]) => (!l || b.leader === l) && (!y || b.style === y)).map(([b, i]) => `<li><a href="#bot-${b.id}"><b class="pos">${i}</b><i class="face">${img(b.leader)}</i><span class="who"><b>${esc(b.name)}</b><small>${esc(deckName(b.leader))}, ${b.style}, ${b.level}</small></span><span class="fig"><b>${pc(b.w, b.n)}</b><small>vittorie</small></span><span class="fig"><b>${b.elo}</b><small>forza ±${b.off}</small></span><span class="fig cupn"><b>${b.titles}</b><small>${b.titles === 1 ? "coppa" : "coppe"}</small></span></a></li>`).join("") || "<li class=\"none\">Nessun bot con questo mazzo e questo stile.</li>"; };
  $("#lead").onchange = $("#style").onchange = show; show(); strip();
}
const foot = `<footer class="in"><p>I bot vedono solo quello che vedrebbe un giocatore al loro posto: le mani scoperte sono per chi guarda. Tutti usano la stessa rete, con lista, stile e livello diversi. Quello che succede qui è un'ipotesi sul gioco vero, non una prova.</p><p>Motore: open-optcg, © 2026 daavoo, licenza MIT, con le nostre correzioni alle regole.</p></footer>`;
const bar = (name: string, w: number, n: number) => { const [a, b] = n ? span(w, n) : [0, 0]; return `<div class="bar"><span>${name}</span><div class="track" role="img" aria-label="${pc(w, n)}, fra ${a}% e ${b}%"><i style="width:${n ? (100 * w) / n : 0}%"></i></div><b>${pc(w, n)}</b><small>fra ${a} e ${b}, ${n} partite</small></div>`; };
function line(h: number[]): string { const lo = Math.min(...h, 1500) - 10, hi = Math.max(...h, 1500) + 10, x = (i: number) => (h.length < 2 ? 50 : (100 * i) / (h.length - 1)), y = (v: number) => 40 - (40 * (v - lo)) / (hi - lo); return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" class="elo" role="img" aria-label="Forza da ${h[0]} a ${h.at(-1)}"><line x1="0" x2="100" y1="${y(1500)}" y2="${y(1500)}"/><polyline points="${h.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/></svg>`; }
function row(m: Row, me?: string) {
  const [a, b] = [by.get(m[3])!, by.get(m[4])!], mine = me === m[4] ? 1 : 0, foe = me ? (mine ? a : b) : null, res = m[6] < 0 ? "Pari" : m[6] === mine ? "Vinta" : "Persa", win = m[6] < 0 ? null : m[6] ? b : a;
  return `<li><a href="#match-${m[0]}-${m[1]}-${me ?? m[3]}">${foe ? `<b class="${res}">${res}</b><span>contro ${esc(foe.name)}<small>${esc(deckName(foe.leader))}, da ${m[5] === mine ? "primo" : "secondo"}</small></span>` : `<b>${win ? esc(win.name) : "Pari"}</b><span>${esc(a.name)} contro ${esc(b.name)}<small>${esc(deckName(a.leader))} e ${esc(deckName(b.leader))}</small></span>`}<span class="when">${stage(m[2])}<small>${me ? `coppa ${m[0] + 1}, ` : ""}${m[7]} turni</small></span></a></li>`;
}
function bot(b: Bot) {
  const all = W.matches.filter((m) => m[3] === b.id || m[4] === b.id).reverse(), i = W.bots.indexOf(b), foes = Object.entries(b.foes).sort((x, y) => y[1][0] / y[1][1] - x[1][0] / x[1][1]);
  app.innerHTML = `<header class="sea"><div class="in hero"><div><p><a href="#">Classifica</a></p><h1>${esc(b.name)}</h1><p class="big">${esc(deckName(b.leader))}, stile ${b.style}, livello ${b.level}.${BUILT.has(b.leader) ? " Nessuno porta questo Leader ai tornei: il mazzo è provvisorio, messo insieme da noi." : ""} È ${i + 1}º su ${W.bots.length}.</p><dl><div><dt>Vittorie</dt><dd>${pc(b.w, b.n)}</dd></div><div><dt>Forza (±${b.off})</dt><dd>${b.elo}</dd></div><div><dt>Coppe vinte</dt><dd>${b.titles}</dd></div><div><dt>Finali</dt><dd>${b.finals}</dd></div></dl>${line(b.hist)}<p class="under">Forza, coppa dopo coppa. La linea tratteggiata è la media, 1500</p></div>${pic(b.leader, "", "lead")}</div></header>
  <section class="in pair"><div><h2>Come gioca</h2>${b.says.length ? `<ul class="rules">${b.says.map((x, i) => `<li>${esc(x)}${!i && b.trust !== undefined ? `<small>Lo fa in circa ${Math.round(10 * b.trust)} turni su 10</small>` : ""}</li>`).join("")}</ul>` : "<p>Nessuna strategia aggiunta: segue l'istinto della rete. Serve da metro per gli altri.</p>"}<p class="lvl">${LEVEL[b.level]}</p></div><div><h2>Cosa fa davvero</h2><table><thead><tr><th>Per partita</th><th>Lui</th><th>Media</th></tr></thead><tbody>${HABIT.map(([k, t]) => `<tr><td>${t}</td><td><b>${num(b.did[k]!)}</b></td><td>${num(W.mean[k]!)}</td></tr>`).join("")}</tbody></table></div></section>
  <section class="in"><h2>La sua curva</h2><p>Le carte che gioca più spesso dalla mano a ogni suo turno, e in quante partite su cento. Le carte messe in campo da un effetto non sono contate.</p><div class="curve">${Object.entries(b.curve).map(([t, c]) => `<div><h3>Turno ${t}</h3><div class="hand">${c.slice(0, 4).map(([n, v]) => pic(n, `${Math.round(100 * v)}`)).join("")}</div></div>`).join("")}</div></section>
  <section class="in"><h2>Contro chi vince</h2><div class="bars">${bar("Da primo", ...b.start.first)}${bar("Da secondo", ...b.start.second)}${foes.map(([l, [w, n]]) => bar(`Contro ${esc(deckName(l))}`, w, n)).join("")}</div></section>
  <section class="in"><h2>Partite</h2><ul class="list" id="games"></ul><p><button type="button" id="more">Mostra altre partite</button></p></section>
  <section class="in"><h2>La lista</h2><div class="hand deck">${Object.entries(b.deck).map(([n, k]) => pic(n, `${k}`)).join("")}</div></section>${foot}`;
  let n = 0; const more = () => { $("#games").insertAdjacentHTML("beforeend", all.slice(n, (n += 12)).map((m) => row(m, b.id)).join("")); $("#more").hidden = n >= all.length; }; $("#more").onclick = more; more();
}
function cup(n: number) {
  const c = W.cups.find((x) => x[0] === n)!, ms = W.matches.filter((m) => m[0] === n), win = by.get(c[1])!, rounds = [...new Set(ms.map((m) => m[2]))].reverse();
  app.innerHTML = `<header class="sea"><div class="in hero"><div><p><a href="#">Classifica</a></p><h1>Coppa ${n + 1}</h1><p class="big">L'ha vinta ${link(win)} con ${esc(deckName(win.leader))}. ${Math.max(...W.matches.filter((m) => m[0] === n).map((m) => Number(m[2]) || 0))} turni alla svizzera, poi i primi otto a eliminazione.</p></div>${pic(win.leader, "", "lead")}</div></header>${rounds.map((r) => `<section class="in"><h2>${stage(r)}</h2><ul class="list">${ms.filter((m) => m[2] === r).map((m) => row(m)).join("")}</ul></section>`).join("")}${foot}`;
}

// ---- one match, played again on the engine
const packs = new Map<number, Promise<{ id: string; moves: (number | string)[] }[]>>();
type Who = Pick<Bot, "id" | "name" | "leader" | "deck">;
/** A match on air: how many of its moves have been shown so far, by the clock. */
interface Air { game: { id: string; moves: (number | string)[] }; pair: [Who, Who]; head: string; upTo: () => number; more: () => string }
function retell(m: Row, id: string, moves: (number | string)[], [a, b]: [Who, Who]): Tale {
  const deck = (x: Who) => ({ leader: x.leader, cards: Object.entries(x.deck).flatMap(([c, k]) => Array<string>(k).fill(c)) }); return tale(rerun({ p1: deck(a), p2: deck(b), seed: id, startingPlayer: m[5] ? "p2" : "p1" }, moves));
}
let view: Viewer | null = null;
async function match(m: Row, side: string, air?: Air) {
  const [a, b] = air?.pair ?? [by.get(m[3])!, by.get(m[4])!], low: PlayerId = side === b.id ? "p2" : "p1", high: PlayerId = low === "p1" ? "p2" : "p1", who = { p1: a, p2: b }, at0 = location.hash;
  app.innerHTML = `<div class="game"><header><p>${air ? air.head : `<a href="#bot-${who[low].id}">${esc(who[low].name)}</a> contro <a href="#bot-${who[high].id}">${esc(who[high].name)}</a><small><a href="#cup-${m[0]}">Coppa ${m[0] + 1}</a>, ${stage(m[2]).toLowerCase()}</small>`}</p></header><p class="wait">Rigioco la partita…</p></div>`;
  let t: Tale; try { if (air) { await new Promise((r) => setTimeout(r, 30)); t = retell(m, air.game.id, air.game.moves, [a, b]); } else { if (!packs.has(m[0])) packs.set(m[0], fetch(`cups/${m[0]}.json`).then((r) => { if (!r.ok) throw new Error(`file della coppa non trovato (${r.status})`); return r.json(); })); const g = (await packs.get(m[0])!)[m[1]]!; t = retell(m, g.id, g.moves, [a, b]); } }
  catch (e) { packs.delete(m[0]); const w = app.querySelector(".wait"); if (w) w.textContent = `Non riesco a rigiocare la partita: ${e instanceof Error ? e.message : String(e)}`; return; }
  const w = app.querySelector(".wait"); if (!w || (air && location.hash !== at0)) return; // gone elsewhere in the meantime
  const seen = () => Math.max(0, Math.min(t.moves.length, air ? air.upTo() : t.moves.length)); let was = seen(), live = was < t.moves.length;
  const box = document.createElement("div"); w.replaceWith(box); view = mountViewer(box, { tale: live ? upTo(t, was) : t, cast: { p1: { name: a.name }, p2: { name: b.name } }, low, art, open: enlarge, live }); const mine = view; stop = () => { mine.destroy(); if (view === mine) view = null; };
  Object.assign(window, { replay: { tale: t, view } }); // for the tests
  if (air) { // the future stays hidden: the match grows with the clock
    const after = document.createElement("p"); after.id = "after"; after.role = "status"; box.before(after); let said = "";
    const beat = () => { const to = seen(); if (live && to !== was) { was = to; live = to < t.moves.length; mine.grow(live ? upTo(t, to) : t, live); } const x = air.more(); if (x !== said) after.innerHTML = said = x; }; beat(); const id = window.setInterval(beat, 200), old = stop; stop = () => { clearInterval(id); old(); };
  }
}
// ---- a tournament on air: document `live/now` of the site's store, written by live.ts. It is already played; the clock decides what is shown.
interface LiveMatch { id: string; round: string; a: string; b: string; first: 0 | 1; won: 0 | 1; turns: number; moves: string; tape: string }
interface Live { v: 1; title: string; start: number; pace: { swiss: number; cut: number }; pause: number; bots: (Who & { style: string; level: string; guest: boolean })[]; matches: LiveMatch[] }
type OnAir = { m: LiveMatch; k: number; n: number; moves: (number | string)[]; tape: number[][] }; type Leg = { name: string; from: number; to: number; pace: number; games: OnAir[] };
let L: Live | null = null, legs: Leg[] = [], shift = 0; const who = (id: string) => L!.bots.find((b) => b.id === id)!, clock = () => Date.now() - L!.start - shift, nice = (x: unknown) => typeof x === "string" && /^[\w-]{1,24}$/.test(x);
function take(x: any): boolean {
  if (x?.v !== 1 || !Array.isArray(x.bots) || !Array.isArray(x.matches) || !x.bots.every((b: any) => nice(b.id) && nice(b.leader) && Object.keys(b.deck).every(nice))) return false;
  if (L && L.start === x.start && L.matches[0]?.id === x.matches[0]?.id) return false; L = x as Live; shift = 0; legs = []; let t = 0;
  for (const name of [...new Set(L.matches.map((m) => m.round))]) { const pace = ROUND[name] ? L.pace.cut : L.pace.swiss, games = L.matches.flatMap((m, k) => { if (m.round !== name) return []; const moves = JSON.parse(m.moves); return [{ m, k, n: moves.length as number, moves, tape: JSON.parse(m.tape) as number[][] }]; }), from = t, to = from + pace * Math.max(...games.map((g) => g.n)); legs.push({ name, from, to, pace, games }); t = to + L.pause; }
  return true;
}
const shown = (l: Leg, g: OnAir) => Math.floor((clock() - l.from) / l.pace), done = (l: Leg, g: OnAir) => shown(l, g) >= g.n, wait = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 5400 ? `${Math.round(s / 3600)} ore` : s >= 60 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")} s` : `${s} s`; };
/** Where the tournament is now, in words. */
function state() { const t = clock(), end = legs.at(-1)!, now = legs.find((l) => t >= l.from && t < l.to), next = legs.find((l) => l.from > t), on = now ? now.games.filter((g) => !done(now, g)).length : 0; return { now, next, over: t >= end.to, text: t >= end.to ? `Finito. Ha vinto ${who(end.games[0]!.m.won ? end.games[0]!.m.b : end.games[0]!.m.a).name}.` : now ? `${stage(now.name)}${ROUND[now.name] ? "" : " di 5"}: ${on === 1 ? "una partita" : `${on} partite`} in corso.` : `${stage(next!.name)} fra ${wait(next!.from - t)}.` }; }
const tick = (f: () => void, ms = 500) => { f(); const id = window.setInterval(f, ms); stop = () => clearInterval(id); };
function set(q: string, h: string) { const e = app.querySelector<HTMLElement & { was?: string }>(q); if (e && e.was !== h) { e.was = h; e.innerHTML = h; } }
function onair() {
  if (!L) { app.innerHTML = `<div class="in"><h1>Torneo in diretta</h1><p id="none">Cerco il torneo…</p><p><a href="#">Torna alla classifica</a></p></div>`; const id = window.setTimeout(() => set("#none", "Nessun torneo in programma."), 10000); stop = () => clearTimeout(id); return; }
  app.innerHTML = `<header class="sea"><div class="in"><p><a href="#">Classifica</a></p><h1>${esc(L.title)}</h1><p class="big" id="st" role="status"></p><p id="act"><a class="go" id="best" href="#live">Guarda una partita</a><button type="button" class="go two" id="skip">Salta al prossimo turno</button><button type="button" class="go two" id="again">Dall'inizio</button><button type="button" class="go two" id="back">Torna alla diretta</button></p><p class="under">${L.bots.length} iscritti: cinque turni alla svizzera, poi i primi otto a eliminazione. Le partite sono già state giocate dai bot e vanno in onda a orario, mossa per mossa. Non contano per la classifica del mondo.</p></div></header><div id="cut"></div><section class="in" id="nowbox"><h2 id="nt"></h2><ul class="list" id="now"></ul></section><section class="in"><h2>Classifica del torneo</h2><p class="lvl">Punti, poi i punti degli avversari incontrati. Passano i primi otto.</p><ol class="rank" id="tab"></ol></section><div id="old"></div>`;
  $("#skip").onclick = () => { const n = state().next; if (n) shift += clock() - n.from; draw(); }; $("#again").onclick = () => { shift += clock(); draw(); }; $("#back").onclick = () => { shift = 0; draw(); };
  const line = (l: Leg, g: OnAir) => { const a = who(g.m.a), b = who(g.m.b), k = shown(l, g), t = g.tape.filter((x) => x[0]! <= k).at(-1) ?? g.tape[0]!, end = done(l, g), w = g.m.won ? b : a; return `<li><a href="#live-${g.k}"><b class="${end ? "" : "on"}">${end ? esc(w.name) : t[1] ? `Turno ${t[1]}` : "Mani"}</b><span>${esc(a.name)} contro ${esc(b.name)}<small>${esc(cardName(a.leader))} e ${esc(cardName(b.leader))}</small></span><span class="when">${end ? "Finita" : "Vite"} ${t[2]}-${t[3]}<small>${end ? `${g.m.turns} turni` : `Personaggi ${t[4]}-${t[5]}`}</small></span></a></li>`; };
  const draw = () => {
    const s = state(), t = clock(), begun = legs.filter((l) => l.from <= t), cur = s.now ?? begun.at(-1); set("#st", esc(s.text)); $("#skip").hidden = !s.next; $("#back").hidden = Math.abs(shift) < 1500; $("#again").hidden = t < 5000;
    const run = s.now?.games.filter((g) => !done(s.now!, g)) ?? [], hot = [...run].sort((x, y) => { const f = (g: OnAir) => { const q = g.tape.filter((z) => z[0]! <= shown(s.now!, g)).at(-1) ?? g.tape[0]!; return Math.max(q[2]!, q[3]!); }; return f(x) - f(y); })[0], fin = legs.at(-1)!.games[0]!, best = $<HTMLAnchorElement>("#best"); best.hidden = !hot && !s.over; best.textContent = s.over ? "Rivedi la finale" : "Guarda la partita più vicina alla fine"; best.href = `#live-${hot?.k ?? fin.k}`;
    $("#nowbox").hidden = !cur; if (cur) { set("#nt", stage(cur.name)); set("#now", cur.games.map((g) => line(cur, g)).join("")); }
    const swiss = legs.filter((l) => !ROUND[l.name]), over = swiss.flatMap((l) => l.games.filter((g) => done(l, g)).map((g) => g.m)), all = t >= swiss.at(-1)!.to;
    set("#cut", s.over ? `<section class="in champ"><div>${pic(who(fin.m.won ? fin.m.b : fin.m.a).leader)}</div><div><h2>${esc(who(fin.m.won ? fin.m.b : fin.m.a).name)} vince il torneo</h2><p>${esc(cardName(who(fin.m.won ? fin.m.b : fin.m.a).leader))}, stile ${esc(who(fin.m.won ? fin.m.b : fin.m.a).style)}. In finale ha battuto ${esc(who(fin.m.won ? fin.m.a : fin.m.b).name)}.</p></div></section>` : "");
    set("#tab", orderOf(L!.bots.map((b) => b.id), over).map((r, i) => { const b = who(r.id); return `<li class="${i === 7 ? "cutline" : ""}"><div class="r"><b class="pos">${i + 1}</b><i class="face">${img(b.leader)}</i><span class="who"><b>${b.guest ? esc(b.name) : `<a href="#bot-${b.id}">${esc(b.name)}</a>`}${all && i < 8 ? " <small>passa</small>" : ""}</b><small>${esc(cardName(b.leader))}, ${esc(b.style)}, ${esc(b.level)}${b.guest ? ", ospite" : ""}</small></span><span class="fig"><b>${r.pts}-${r.n - r.pts}</b><small>vinte-perse</small></span></div></li>`; }).join(""));
    set("#old", begun.filter((l) => l !== cur).reverse().map((l) => `<section class="in"><h2>${stage(l.name)}</h2><ul class="list">${l.games.map((g) => line(l, g)).join("")}</ul></section>`).join(""));
  }; tick(draw);
}
function liveMatch(k: number) {
  const l = legs.find((x) => x.games.some((g) => g.k === k)), g = l?.games.find((x) => x.k === k); if (!L || !l || !g || clock() < l.from) return onair(); const a = who(g.m.a), b = who(g.m.b), n = (x: typeof a) => (x.guest ? esc(x.name) : `<a href="#bot-${x.id}">${esc(x.name)}</a>`);
  void match([0, 0, g.m.round, a.id, b.id, g.m.first, g.m.won, g.m.turns, 0, 0], a.id, { game: { id: g.m.id, moves: g.moves }, pair: [a, b], head: `${n(a)} contro ${n(b)}<small><a href="#live">${esc(L.title)}</a>, ${stage(g.m.round).toLowerCase()}</small>`, upTo: () => shown(l, g), more: () => { if (!done(l, g)) return ""; const s = state(), o = s.now?.games.find((x) => !done(s.now!, x)); return `${esc(s.text)} <a href="#live">Torna al torneo</a>${o ? ` <a href="#live-${o.k}">Guarda ${esc(who(o.m.a).name)} contro ${esc(who(o.m.b).name)}</a>` : ""}`; } });
}
/** The strip on the front page. */
function strip() { const e = app.querySelector<HTMLElement>("#strip"); if (!e) return; const f = () => { e.hidden = !L; if (L) set("#strip", `<div class="in"><p><b>${esc(L.title)}</b> <span>${esc(state().text)}</span></p><a class="go" href="#live">${state().over ? "Rivedilo" : "Guarda la diretta"}</a></div>`); }; tick(f); }
async function listen(db: any) {
  if (!db) return; const got = (s: any) => { if (s?.exists && take(s.data())) { const h = location.hash; if (h.startsWith("#live") || app.querySelector("#strip")) route(); } };
  try { const d = db.doc("live/now"); if (d.onSnapshot) d.onSnapshot(got, () => undefined); else got(await d.get()); } catch { /* the rest of the site works without it */ }
}
const big = document.querySelector<HTMLDialogElement>("#big")!; big.onclick = () => big.close();
function enlarge(n: string) { big.innerHTML = `${img(n)}<button type="button">Chiudi</button>`; big.showModal(); }
document.addEventListener("click", (e) => { const c = (e.target as HTMLElement).closest<HTMLElement>("#world [data-card]"); if (c) enlarge(c.dataset.card!); });
// ---- the other parts of the site
interface Job { title: string; text: string } type Jobs = { updated: string; groups: { name: string; jobs: Job[] }[] };
async function jobs() {
  app.innerHTML = `<header class="sea"><div class="in"><h1>A che punto siamo</h1><p class="big" id="when"></p></div></header><div id="jobs"><p class="in">Carico…</p></div>${foot}`;
  try { const r = await fetch("lavori.json"); if (!r.ok) throw new Error(String(r.status)); const j = (await r.json()) as Jobs, box = app.querySelector("#jobs"); if (!box) return; $("#when").textContent = `Aggiornato: ${j.updated}`; box.innerHTML = j.groups.map((g) => `<section class="in"><h2>${esc(g.name)}</h2><dl class="jobs">${g.jobs.map((x) => `<div><dt>${esc(x.title)}</dt><dd>${esc(x.text)}</dd></div>`).join("")}</dl></section>`).join(""); }
  catch (e) { const box = app.querySelector("#jobs"); if (box) box.innerHTML = `<p class="in">Non riesco a caricare i lavori: ${esc(e instanceof Error ? e.message : String(e))}</p>`; }
}
/** The sparring page is a whole page of its own (sparring.html), with its own style: it is read once, put beside this one, and only one of the two shows. A match stays where it was when the person comes and goes. */
const mine = document.querySelector<HTMLStyleElement>("#world-css")!, html = document.documentElement; let table: "no" | "coming" | "here" = "no", theirs: HTMLStyleElement[] = [];
function part(x: "world" | "sparring") { if (x === "sparring") app.innerHTML = ""; /* the table looks its own parts up by id in the whole document */ document.body.dataset.part = x; html.classList.toggle("table", x === "sparring"); mine.disabled = x === "sparring"; for (const s of theirs) s.disabled = x === "world"; document.title = x === "world" ? "Mondo dei bot" : "Sparring"; }
async function sparring() {
  if (table === "here") return part("sparring"); app.innerHTML = `<div class="in"><h1>Sparring</h1><p id="load" role="status">Preparo il tavolo…</p><p><a href="#">Torna al Mondo dei bot</a></p></div>`; if (table === "coming") return; table = "coming";
  try {
    const r = await fetch("sparring.html"); if (!r.ok || !r.body) throw new Error(`pagina non trovata (${r.status})`); const bits: Uint8Array[] = []; let n = 0;
    for (const s = r.body.getReader(); ; ) { const { done, value } = await s.read(); if (done) break; bits.push(value); n += value.length; const l = document.querySelector("#load"); if (l) l.textContent = `Preparo il tavolo… ${(n / 1e6).toFixed(1).replace(".", ",")} MB`; }
    const doc = new DOMParser().parseFromString(await new Blob(bits as BlobPart[]).text(), "text/html"); theirs = [...doc.querySelectorAll("head style")].map((s) => { const e = document.createElement("style"); e.textContent = s.textContent; document.head.append(e); e.disabled = true; return e; });
    if (location.hash === "#sparring") part("sparring"); // before its script runs, which measures and paints
    for (const e of [...doc.body.children]) { if (e.tagName === "SCRIPT") { const s = document.createElement("script"); for (const a of e.attributes) s.setAttribute(a.name, a.value); s.textContent = e.textContent; document.body.append(s); } else document.body.append(document.importNode(e, true)); }
    table = "here"; if (location.hash !== "#sparring") part("world");
  } catch (e) { table = "no"; for (const s of theirs) s.remove(); theirs = []; part("world"); if (location.hash === "#sparring") app.innerHTML = `<p class="in">Non riesco ad aprire lo sparring: ${esc(e instanceof Error ? e.message : String(e))}. Ricarica la pagina.</p>`; }
}
// ---- the living world, when the store holds one; until then the first page is the archive of the old cups
const M = mondo({ app, esc, img, pic, bar, foot, built: BUILT, plan: (x) => __PLANS__[x], beat: tick, onAir: () => { if (!L) return null; const s = state(); return { title: L.title, text: s.text, past: s.over && clock() - legs.at(-1)!.to > 3 * 3600_000 }; }, art, open: enlarge, filming: (v) => { view = v; } }); let waiting = false;
async function wake() {
  const use = (window as any).claude?.use; if (!use) return; waiting = true; const late = new Promise<null>((ok) => setTimeout(() => ok(null), 12_000)); let db: any = null;
  const all = (async () => { db = await use("db"); return !!db && (await M.open(db)); })().catch(() => false), show = () => { const was = waiting; waiting = false; document.querySelectorAll<HTMLElement>("nav [data-live]").forEach((a) => { a.hidden = !M.world.ready; }); if (M.world.ready) document.querySelector("#nav-home")!.textContent = "Ladder"; if (was || M.world.ready) route(); };
  void Promise.race([all, late]).then(async (ok) => { show(); if (ok === null && (await all)) show(); }); void all.then(() => listen(db)).catch(() => undefined);
}
const OLD = /^#(match|cup|live|archivio)\b/;
function route() {
  stop(); stop = () => {}; M.leave(); if (location.hash === "#sparring") return void sparring(); part("world"); if (location.hash === "#lavori") { scrollTo(0, 0); return void jobs(); } if (!OLD.test(location.hash) && (waiting || M.world.ready)) { scrollTo(0, 0); if (waiting) { app.innerHTML = `<p class="in" role="status">Carico la ladder…</p>`; return; } if (M.go(location.hash)) return; } const [k, x, y, z] = location.hash.slice(1).split("-"), b = by.get(x ?? ""), m = W.matches.find((r) => r[0] === Number(x) && r[1] === Number(y)); scrollTo(0, 0);
  if (k === "live") { if (x) liveMatch(Number(x)); else onair(); } else if (k === "bot" && b) bot(b); else if (k === "cup" && W.cups.some((c) => c[0] === Number(x))) cup(Number(x)); else if (k === "match" && m) void match(m, z ?? ""); else home();
}
try {
  const r = await fetch("world.json"); if (!r.ok) throw new Error(`dati non trovati (${r.status})`); W = await r.json(); by = new Map(W.bots.map((b) => [b.id, b])); addEventListener("hashchange", route); void wake(); route();
} catch (e) { app.innerHTML = `<p class="in">Non riesco a caricare il mondo: ${esc(e instanceof Error ? e.message : String(e))}. Ricarica la pagina.</p>`; }
