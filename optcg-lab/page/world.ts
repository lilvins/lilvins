// The page of the world of bots: the ranking, one bot at a time, and every match played again on the engine with both hands open. Reads world.json and cups/N.json, written by colony_pack.py.
import { applyOfferedAction, createGame, findOfferedAction, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";
import { cardName, say } from "./say.js"; import { tells } from "./seen.js";
declare const __ART__: Record<string, string>; declare const __ART_FILES__: number;
type List = Record<string, number>; type Row = [cup: number, k: number, round: string, a: string, b: string, first: 0 | 1, won: -1 | 0 | 1, turns: number, lifeA: number, lifeB: number];
interface Bot { id: string; name: string; leader: string; style: string; level: string; trust?: number; says: string[]; deck: List; elo: number; off: number; hist: number[]; w: number; n: number; titles: number; finals: number; start: { first: [number, number]; second: [number, number] }; foes: Record<string, [number, number]>; did: Record<string, number>; curve: Record<string, [string, number][]> }
interface World { bots: Bot[]; mean: Record<string, number>; cups: [number, string, string[]][]; matches: Row[] }
const app = document.querySelector<HTMLElement>("#world")!, $ = <T extends HTMLElement>(q: string) => app.querySelector<T>(q)!, esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), art: Record<string, string> = { ...__ART__ };
const pc = (w: number, n: number) => (n ? `${Math.round((100 * w) / n)}%` : "–"), num = (x: number) => x.toFixed(1).replace(".", ","), cap = (x: string) => x[0]!.toUpperCase() + x.slice(1);
/** 95% interval of a share of wins (Wilson). */
const span = (w: number, n: number) => { const p = w / n, z = 1.96, d = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d; return [Math.round(100 * (c - h)), Math.round(100 * (c + h))] as const; };
const ROUND: Record<string, string> = { quarti: "Quarti", semifinale: "Semifinale", finale: "Finale" }, stage = (r: string) => ROUND[r] ?? `Turno ${r}`;
const HABIT: [string, string][] = [["early", "Attacchi al Leader entro il turno 6"], ["face", "Attacchi al Leader"], ["board", "Attacchi ai Personaggi"], ["guard", "Counter e blocchi"], ["before", "Carte giocate con un attacco ancora da fare"], ["change", "Mani iniziali cambiate"]];
const LEVEL: Record<string, string> = { forte: "Livello forte: gioca sempre la mossa che preferisce.", medio: "Livello medio: una mossa su 17 circa la gioca quasi a caso.", debole: "Livello debole: una mossa su 7 circa la gioca quasi a caso." };
const img = (n: string, more = "") => `<img src="${art[n] ?? ""}" data-n="${n}" alt="${esc(cardName(n))}" ${more}>`, pic = (n: string, note = "", cls = "") => `<button type="button" class="card ${cls}" data-card="${n}" aria-label="${esc(cardName(n))}${note ? `, ${esc(note)}` : ""}">${img(n, 'loading="lazy"')}${note ? `<span>${note}</span>` : ""}</button>`;
let W: World, by: Map<string, Bot>, stop = () => {};
const link = (b: Bot) => `<a href="#bot-${b.id}">${esc(b.name)}</a>`, leaders = () => [...new Set(W.bots.map((b) => b.leader))];

function home() {
  const gap = Math.round(1.41 * [...W.bots].sort((a, b) => a.off - b.off)[W.bots.length >> 1]!.off), top = W.bots[0]!, last = W.cups.at(-1)!, tot = W.matches.length;
  app.innerHTML = `<header class="sea"><div class="in hero"><div><h1>Il mondo dei bot</h1><p class="big">${W.bots.length} bot, ${W.cups.length} coppe, ${tot.toLocaleString("it")} partite. In testa c'è <b>${esc(top.name)}</b> con ${esc(cardName(top.leader))}.</p>
    <dl><div><dt>Vittorie di ${esc(top.name)}</dt><dd>${pc(top.w, top.n)}</dd></div><div><dt>Coppe vinte</dt><dd>${top.titles}</dd></div><div><dt>Ultima coppa</dt><dd class="word">${esc(by.get(last[1])!.name)}</dd></div></dl><p><a class="go" href="#sparring">Gioca contro il bot</a> <a class="go two" href="#bot-${top.id}">Apri ${esc(top.name)}</a> <a class="go two" href="#cup-${last[0]}">Guarda l'ultima coppa</a></p></div>${pic(top.leader, "", "lead")}</div></header>
  <section class="in"><h2>Classifica</h2><div class="tools"><label>Mazzo <select id="lead"><option value="">Tutti</option>${leaders().map((l) => `<option value="${l}">${esc(cardName(l))}</option>`).join("")}</select></label><label>Stile <select id="style"><option value="">Tutti</option>${[...new Set(W.bots.map((b) => b.style))].sort().map((x) => `<option value="${x}">${cap(x)}</option>`).join("")}</select></label></div><ol class="rank" id="rank"></ol><p class="lvl">La forza tiene conto di chi hai battuto, su tutte le partite: 100 punti in più vogliono dire vincere circa 64 partite su 100. Fra due bot a meno di ${gap} punti l'uno dall'altro non si può dire chi sia più forte.</p></section>
  <section class="in"><h2>Come vanno i mazzi</h2><p>Vittorie di tutti i bot che giocano quel Leader, contro tutti gli altri. La linea nera segna il 50%.</p><div class="bars">${leaders().map((l) => { const x = W.bots.filter((b) => b.leader === l); return [l, x.reduce((a, b) => a + b.w, 0), x.reduce((a, b) => a + b.n, 0), x.length] as const; }).sort((a, b) => b[1] / b[2] - a[1] / a[2]).map(([l, w, n, k]) => bar(`${esc(cardName(l))} <small>${k} bot</small>`, w, n)).join("")}</div></section>
  <section class="in"><h2>Coppe</h2><ul class="cups">${[...W.cups].reverse().map(([n, c]) => `<li><a href="#cup-${n}">Coppa ${n + 1}</a><span>${esc(by.get(c)!.name)}<small>${esc(cardName(by.get(c)!.leader))}</small></span></li>`).join("")}</ul></section>${foot}`;
  const show = () => { const l = $<HTMLSelectElement>("#lead").value, y = $<HTMLSelectElement>("#style").value; $("#rank").innerHTML = W.bots.map((b, i) => [b, i + 1] as const).filter(([b]) => (!l || b.leader === l) && (!y || b.style === y)).map(([b, i]) => `<li><a href="#bot-${b.id}"><b class="pos">${i}</b><i class="face">${img(b.leader)}</i><span class="who"><b>${esc(b.name)}</b><small>${esc(cardName(b.leader))}, ${b.style}, ${b.level}</small></span><span class="fig"><b>${pc(b.w, b.n)}</b><small>vittorie</small></span><span class="fig"><b>${b.elo}</b><small>forza ±${b.off}</small></span><span class="fig cupn"><b>${b.titles}</b><small>${b.titles === 1 ? "coppa" : "coppe"}</small></span></a></li>`).join("") || "<li class=\"none\">Nessun bot con questo mazzo e questo stile.</li>"; };
  $("#lead").onchange = $("#style").onchange = show; show();
}
const foot = `<footer class="in"><p>I bot vedono solo quello che vedrebbe un giocatore al loro posto: le mani scoperte sono per chi guarda. Tutti usano la stessa rete, con lista, stile e livello diversi. Quello che succede qui è un'ipotesi sul gioco vero, non una prova.</p><p>Motore: open-optcg, © 2026 daavoo, licenza MIT, con le nostre correzioni alle regole.</p></footer>`;
const bar = (name: string, w: number, n: number) => { const [a, b] = n ? span(w, n) : [0, 0]; return `<div class="bar"><span>${name}</span><div class="track" role="img" aria-label="${pc(w, n)}, fra ${a}% e ${b}%"><i style="width:${n ? (100 * w) / n : 0}%"></i></div><b>${pc(w, n)}</b><small>fra ${a} e ${b}, ${n} partite</small></div>`; };
function line(h: number[]): string { const lo = Math.min(...h, 1500) - 10, hi = Math.max(...h, 1500) + 10, x = (i: number) => (h.length < 2 ? 50 : (100 * i) / (h.length - 1)), y = (v: number) => 40 - (40 * (v - lo)) / (hi - lo); return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" class="elo" role="img" aria-label="Forza da ${h[0]} a ${h.at(-1)}"><line x1="0" x2="100" y1="${y(1500)}" y2="${y(1500)}"/><polyline points="${h.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/></svg>`; }
function row(m: Row, me?: string) {
  const [a, b] = [by.get(m[3])!, by.get(m[4])!], mine = me === m[4] ? 1 : 0, foe = me ? (mine ? a : b) : null, res = m[6] < 0 ? "Pari" : m[6] === mine ? "Vinta" : "Persa", win = m[6] < 0 ? null : m[6] ? b : a;
  return `<li><a href="#match-${m[0]}-${m[1]}-${me ?? m[3]}">${foe ? `<b class="${res}">${res}</b><span>contro ${esc(foe.name)}<small>${esc(cardName(foe.leader))}, da ${m[5] === mine ? "primo" : "secondo"}</small></span>` : `<b>${win ? esc(win.name) : "Pari"}</b><span>${esc(a.name)} contro ${esc(b.name)}<small>${esc(cardName(a.leader))} e ${esc(cardName(b.leader))}</small></span>`}<span class="when">${stage(m[2])}<small>${me ? `coppa ${m[0] + 1}, ` : ""}${m[7]} turni</small></span></a></li>`;
}
function bot(b: Bot) {
  const all = W.matches.filter((m) => m[3] === b.id || m[4] === b.id).reverse(), i = W.bots.indexOf(b), foes = Object.entries(b.foes).sort((x, y) => y[1][0] / y[1][1] - x[1][0] / x[1][1]);
  app.innerHTML = `<header class="sea"><div class="in hero"><div><p><a href="#">Classifica</a></p><h1>${esc(b.name)}</h1><p class="big">${esc(cardName(b.leader))}, stile ${b.style}, livello ${b.level}. È ${i + 1}º su ${W.bots.length}.</p><dl><div><dt>Vittorie</dt><dd>${pc(b.w, b.n)}</dd></div><div><dt>Forza (±${b.off})</dt><dd>${b.elo}</dd></div><div><dt>Coppe vinte</dt><dd>${b.titles}</dd></div><div><dt>Finali</dt><dd>${b.finals}</dd></div></dl>${line(b.hist)}<p class="under">Forza, coppa dopo coppa. La linea tratteggiata è la media, 1500</p></div>${pic(b.leader, "", "lead")}</div></header>
  <section class="in pair"><div><h2>Come gioca</h2>${b.says.length ? `<ul class="rules">${b.says.map((x, i) => `<li>${esc(x)}${!i && b.trust !== undefined ? `<small>Lo fa in circa ${Math.round(10 * b.trust)} turni su 10</small>` : ""}</li>`).join("")}</ul>` : "<p>Nessuna strategia aggiunta: segue l'istinto della rete. Serve da metro per gli altri.</p>"}<p class="lvl">${LEVEL[b.level]}</p></div><div><h2>Cosa fa davvero</h2><table><thead><tr><th>Per partita</th><th>Lui</th><th>Media</th></tr></thead><tbody>${HABIT.map(([k, t]) => `<tr><td>${t}</td><td><b>${num(b.did[k]!)}</b></td><td>${num(W.mean[k]!)}</td></tr>`).join("")}</tbody></table></div></section>
  <section class="in"><h2>La sua curva</h2><p>Le carte che gioca più spesso dalla mano a ogni suo turno, e in quante partite su cento. Le carte messe in campo da un effetto non sono contate.</p><div class="curve">${Object.entries(b.curve).map(([t, c]) => `<div><h3>Turno ${t}</h3><div class="hand">${c.slice(0, 4).map(([n, v]) => pic(n, `${Math.round(100 * v)}`)).join("")}</div></div>`).join("")}</div></section>
  <section class="in"><h2>Contro chi vince</h2><div class="bars">${bar("Da primo", ...b.start.first)}${bar("Da secondo", ...b.start.second)}${foes.map(([l, [w, n]]) => bar(`Contro ${esc(cardName(l))}`, w, n)).join("")}</div></section>
  <section class="in"><h2>Partite</h2><ul class="list" id="games"></ul><p><button type="button" id="more">Mostra altre partite</button></p></section>
  <section class="in"><h2>La lista</h2><div class="hand deck">${Object.entries(b.deck).map(([n, k]) => pic(n, `${k}`)).join("")}</div></section>${foot}`;
  let n = 0; const more = () => { $("#games").insertAdjacentHTML("beforeend", all.slice(n, (n += 12)).map((m) => row(m, b.id)).join("")); $("#more").hidden = n >= all.length; }; $("#more").onclick = more; more();
}
function cup(n: number) {
  const c = W.cups.find((x) => x[0] === n)!, ms = W.matches.filter((m) => m[0] === n), win = by.get(c[1])!, rounds = [...new Set(ms.map((m) => m[2]))].reverse();
  app.innerHTML = `<header class="sea"><div class="in hero"><div><p><a href="#">Classifica</a></p><h1>Coppa ${n + 1}</h1><p class="big">L'ha vinta ${link(win)} con ${esc(cardName(win.leader))}. Cinque turni alla svizzera, poi i primi otto a eliminazione.</p></div>${pic(win.leader, "", "lead")}</div></header>${rounds.map((r) => `<section class="in"><h2>${stage(r)}</h2><ul class="list">${ms.filter((m) => m[2] === r).map((m) => row(m)).join("")}</ul></section>`).join("")}${foot}`;
}

// ---- one match, played again on the engine
const packs = new Map<number, Promise<{ id: string; moves: (number | string)[] }[]>>();
interface Step { s: GameState; text: string; who: PlayerId; hot: string[]; turn: number }
function replay(m: Row, id: string, moves: (number | string)[]): Step[] {
  const [a, b] = [by.get(m[3])!, by.get(m[4])!], deck = (x: Bot) => ({ leader: x.leader, cards: Object.entries(x.deck).flatMap(([c, k]) => Array<string>(k).fill(c)) }), name = { p1: a.name, p2: b.name };
  let s = createGame({ gameId: "g", p1: deck(a), p2: deck(b), seed: id, startingPlayer: m[5] ? "p2" : "p1" } as any) as GameState; const out: Step[] = [{ s, text: "Mani iniziali", who: s.activePlayer, hot: [], turn: 0 }];
  for (const x of moves) {
    const me = s.activePlayer, foe = name[me === "p1" ? "p2" : "p1"], L = getLegalActions(s, me), act: LegalAction = typeof x === "number" ? L[x]! : findOfferedAction(L, x)!, turn = s.phase === "mulligan" ? 0 : s.turn;
    const text = tells(say(s, act, "across")).replace(/il tuo Leader/g, `il Leader di ${foe}`).replace(/\(tua\)/g, `di ${foe}`).replace(/ \(obbligata\)/, ""), any = act as any, hot = [any.attackerInstanceId, any.targetInstanceId, any.cardInstanceId, any.blockerInstanceId, any.sourceInstanceId, any.option?.card?.instanceId].filter(Boolean);
    s = applyOfferedAction(s, toGameAction(act, s.revision), act).state; out.push({ s, text, who: me, hot, turn });
  }
  return out;
}
async function match(m: Row, side: string) {
  const [a, b] = [by.get(m[3])!, by.get(m[4])!], low: PlayerId = side === b.id ? "p2" : "p1", high: PlayerId = low === "p1" ? "p2" : "p1", who = { p1: a, p2: b };
  app.innerHTML = `<div class="game"><header><p><a href="#bot-${who[low].id}">${esc(who[low].name)}</a> contro <a href="#bot-${who[high].id}">${esc(who[high].name)}</a><small><a href="#cup-${m[0]}">Coppa ${m[0] + 1}</a>, ${stage(m[2]).toLowerCase()}</small></p></header><p class="wait">Rigioco la partita…</p></div>`;
  let steps: Step[]; try { if (!packs.has(m[0])) packs.set(m[0], fetch(`cups/${m[0]}.json`).then((r) => { if (!r.ok) throw new Error(`file della coppa non trovato (${r.status})`); return r.json(); })); const g = (await packs.get(m[0])!)[m[1]]!; steps = replay(m, g.id, g.moves); }
  catch (e) { packs.delete(m[0]); const w = app.querySelector(".wait"); if (w) w.textContent = `Non riesco a rigiocare la partita: ${e instanceof Error ? e.message : String(e)}`; return; }
  if (!app.querySelector(".wait")) return; // gone elsewhere in the meantime
  app.querySelector(".wait")!.outerHTML = `<div class="mat"><div id="up"></div><p id="said" role="status"></p><div id="down"></div></div><div class="ctl"><input type="range" id="at" min="0" max="${steps.length - 1}" value="0" aria-label="Mossa"><div><button type="button" id="pt">Turno prima</button><button type="button" id="pm">Indietro</button><button type="button" id="play" class="main">Guarda</button><button type="button" id="nm">Avanti</button><button type="button" id="nt">Turno dopo</button><label>Velocità <select id="pace"><option value="1600">Lenta</option><option value="900" selected>Normale</option><option value="350">Rapida</option></select></label></div></div><ol class="log" id="log"></ol>`;
  let at = 0, timer = 0; const pause = () => { clearTimeout(timer); timer = 0; const p = app.querySelector("#play"); if (p) p.textContent = "Guarda"; }; stop = pause;
  const half = (s: GameState, p: PlayerId, hot: Set<string>) => {
    const x = s.players[p], c = (k: { instanceId: string; cardNumber: string; rested?: boolean; attachedDon?: readonly unknown[] }) => pic(k.cardNumber, k.attachedDon?.length ? `+${k.attachedDon.length}` : "", `${k.rested ? "rest" : ""} ${hot.has(k.instanceId) ? "hot" : ""}`), b = who[p];
    const rows = [`<div class="hand">${x.hand.map((k) => c(k as any)).join("") || "<em>Mano vuota</em>"}</div>`, `<div class="field">${pic(x.leaderCardNumber, x.leaderAttachedDon.length ? `+${x.leaderAttachedDon.length}` : "", `lord ${x.leaderRested ? "rest" : ""} ${hot.has(`${p}-leader`) ? "hot" : ""}`)}${x.stage ? c(x.stage as any) : ""}<i></i>${x.board.map((k) => c(k as any)).join("")}</div>`]; if (p === low) rows.reverse();
    return `<p class="stat"><b>${esc(b.name)}</b> <span>${x.life.length} ${x.life.length === 1 ? "Vita" : "Vite"}</span> <span>${x.activeDon.length} DON!! attivi</span> <span>${x.restedDon.length} riposati</span> <span>${x.hand.length} in mano</span> <span>${x.deck.length} nel mazzo</span></p>${rows.join("")}`;
  };
  const show = () => {
    const t = steps[at]!, hot = new Set(t.hot), end = at === steps.length - 1; $("#up").innerHTML = half(t.s, high, hot); $("#down").innerHTML = half(t.s, low, hot); $<HTMLInputElement>("#at").value = String(at);
    const done = end ? (m[6] < 0 ? " Partita non finita." : ` Vince ${who[m[6] ? "p2" : "p1"].name}.`) : ""; $("#said").innerHTML = `<b>${t.turn ? `Turno ${t.turn}` : "Inizio"}</b> ${at ? `${esc(who[t.who].name)}: ` : ""}${esc(t.text)}.${esc(done)}`;
    const now = app.querySelector("#log .now"); now?.classList.remove("now"); const li = app.querySelector<HTMLElement>(`#log [data-i="${at}"]`); if (li) { li.classList.add("now"); const g = $("#log"); g.scrollTop = li.offsetTop - g.offsetTop - g.clientHeight / 2; } if (end) pause();
  };
  let seen = -1; $("#log").innerHTML = steps.map((t, i) => { if (!i) return ""; const h = t.turn !== seen ? `<li class="turn">${t.turn ? `Turno ${t.turn}, tocca a ${esc(who[t.who].name)}` : "Mani iniziali"}</li>` : ""; seen = t.turn; return `${h}<li data-i="${i}" class="${t.who === low ? "low" : "high"}"><button type="button">${esc(who[t.who].name)}: ${esc(t.text)}</button></li>`; }).join("");
  const go = (i: number) => { at = Math.max(0, Math.min(steps.length - 1, i)); show(); }, tick = () => { timer = window.setTimeout(() => { go(at + 1); if (at < steps.length - 1 && timer) tick(); }, Number($<HTMLSelectElement>("#pace").value)); };
  $("#play").onclick = () => { if (timer) return pause(); if (at === steps.length - 1) at = 0; $("#play").textContent = "Pausa"; tick(); }; $("#pm").onclick = () => { pause(); go(at - 1); }; $("#nm").onclick = () => { pause(); go(at + 1); }; $("#at").oninput = (e) => { pause(); go(Number((e.target as HTMLInputElement).value)); };
  $("#nt").onclick = () => { pause(); const i = steps.findIndex((t, j) => j > at && t.turn > steps[at]!.turn); go(i < 0 ? steps.length - 1 : i); }; $("#pt").onclick = () => { pause(); const t = steps[Math.max(0, at - 1)]!.turn; go(steps.findIndex((x) => x.turn === t)); };
  $("#log").onclick = (e) => { const li = (e.target as HTMLElement).closest<HTMLElement>("[data-i]"); if (li) { pause(); go(Number(li.dataset.i)); } }; show(); Object.assign(window, { world: { steps, go } }); // for world-test.mjs
}
const big = document.querySelector<HTMLDialogElement>("#big")!; big.onclick = () => big.close();
document.addEventListener("click", (e) => { if (document.body.dataset.part === "sparring") return; /* at the table a card is played, and a dialog opened in the hidden world would block the page */ const c = (e.target as HTMLElement).closest<HTMLElement>("[data-card]"); if (!c) return; const n = c.dataset.card!; big.innerHTML = `${img(n)}<button type="button">Chiudi</button>`; big.showModal(); });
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
function route() {
  stop(); stop = () => {}; if (location.hash === "#sparring") return void sparring(); part("world"); if (location.hash === "#lavori") { scrollTo(0, 0); return void jobs(); } const [k, x, y, z] = location.hash.slice(1).split("-"), b = by.get(x ?? ""), m = W.matches.find((r) => r[0] === Number(x) && r[1] === Number(y)); scrollTo(0, 0);
  if (k === "bot" && b) bot(b); else if (k === "cup" && W.cups.some((c) => c[0] === Number(x))) cup(Number(x)); else if (k === "match" && m) void match(m, z ?? ""); else home();
}
try {
  const r = await fetch("world.json"); if (!r.ok) throw new Error(`dati non trovati (${r.status})`); W = await r.json(); by = new Map(W.bots.map((b) => [b.id, b])); addEventListener("hashchange", route); route();
  for (let i = 0; i < __ART_FILES__; i++) fetch(`art/${i}.json`).then((r) => r.json()).then((x) => { Object.assign(art, x); document.querySelectorAll<HTMLImageElement>("#world img[data-n]").forEach((i) => { i.src = art[i.dataset.n!] ?? i.src; }); }).catch(() => undefined); // without them the drawn cards stay
} catch (e) { app.innerHTML = `<p class="in">Non riesco a caricare il mondo: ${esc(e instanceof Error ? e.message : String(e))}. Ricarica la pagina.</p>`; }
