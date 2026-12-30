// The plans studied with the user (laboratorio/): the list, one plan with its curve, its numbers and the answers it gave, and some of its test matches played again on the engine. Everything comes from piani.json, written by laboratorio/pagina.py: no store.
import { cardName } from "./say.js"; import { film } from "./watch.js"; import type { Viewer } from "./viewer.js"; import type { Tale } from "./tale.js";
type Cards = Record<string, number>;
/** One way of playing measured: wins and games, all, going first, going second; the difference from the bot as it is, with its 95% interval, on the same shuffles. */
interface Arm { name: string; about?: string; all: [number, number]; first: [number, number]; second: [number, number]; diff?: [number, number, number] }
interface Turn { t: string; text: string; cards?: string[] }
interface Reel { n: number; won: boolean; first: boolean; turns: number; arm: string; seed: string; moves: number[]; what: string; look?: { turn: number; text: string }[] }
interface Plan { /** no "-" in it: it goes in the address */ id: string; title: string; hero: { name: string; leader: string; cards: Cards }; foe: { name: string; leader: string; cards: Cards }; state: string; lead: string; when: string; hand: string[]; curves: { name: string; turns: Turn[] }[]; rules: string[]; how: string; arms: Arm[]; answers: { q: string; a: string }[]; beat: { name: string; text: string; diff?: [number, number, number] }[]; gains: string[]; loses: string[]; reels: Reel[]; open: string[]; tables?: Table[] }
/** A position to play from at the sparring table: `game` is a saved match, as its file has it. */
interface Table { title: string; text: string; game: { id: string } }
interface Other { who: string; foe: string; title: string; state: string; text: string }
interface File { updated: string; plans: Plan[]; others: Other[] }
export interface Env { app: HTMLElement; esc: (x: string) => string; img: (n: string, more?: string) => string; pic: (n: string, note?: string, cls?: string) => string; foot: string; art: (n: string) => string; open: (n: string) => void; filming: (v: Viewer | null) => void; /** puts a saved match on the sparring table */ sit: (game: { id: string }) => void }
export function plans({ app, esc, img, pic, foot, art, open, filming, sit }: Env) {
  let F: File | null = null, cut = () => {}, turn = 0; const num = (x: number) => Math.abs(x).toLocaleString("it", { minimumFractionDigits: 1, maximumFractionDigits: 1 }), sign = (x: number) => `${x > 0.049 ? "+" : x < -0.049 ? "−" : ""}${num(x)}`, pc = ([w, n]: [number, number]) => (n ? `${num((100 * w) / n)}%` : "–"), said = (d: [number, number, number]) => (d[1] > 0 ? ["Meglio", "Vinta"] : d[2] < 0 ? ["Peggio", "Persa"] : ["Non si distingue", ""]) as [string, string];
  const leader = (c: string) => esc(/^[A-Z]+\d*-\d+$/.test(c) ? `${cardName(c)} ${c}` : c);
  const reel = (p: Plan, r: Reel) => `<li><a href="#piani-${p.id}-${r.n}"><b class="${r.won ? "Vinta" : "Persa"}">${r.won ? "Vinta" : "Persa"}</b><span>${esc(r.what)}<small>Partita ${r.n}, ${esc(p.hero.name)} da ${r.first ? "primo" : "secondo"}. ${esc(r.arm)}</small></span><span class="when">${r.turns} turni</span></a></li>`;
  function home() {
    app.innerHTML = `<header class="sea"><div class="in top"><h1>Piani</h1><p class="big">I piani di gioco studiati e provati con i bot. ${esc(F!.updated)}</p></div></header>
      <section class="in"><h2>In studio</h2>${F!.plans.map((p) => `<a class="plan" href="#piani-${p.id}"><i class="face">${img(p.hero.leader)}</i><i class="face">${img(p.foe.leader)}</i><span><b>${esc(p.title)}</b><small>${esc(p.state)}</small><span>${esc(p.lead)}</span></span></a>`).join("")}</section>
      <section class="in"><h2>Gli altri piani provati</h2><p>Trovati dai bot nelle altre prove. Le percentuali sono punti di vittoria in più o in meno rispetto al bot senza il piano.</p><dl class="jobs">${F!.others.map((o) => `<div><dt>${leader(o.who)} contro ${leader(o.foe)}: ${esc(o.title)}</dt><dd><b>${esc(o.state)}.</b> ${esc(o.text)}</dd></div>`).join("")}</dl></section>${foot}`;
  }
  function plan(p: Plan) {
    const say = (a: Arm) => { if (!a.diff) return "<td>–</td><td></td>"; const [t, c] = said(a.diff); return `<td>${sign(a.diff[0])}<small>da ${sign(a.diff[1])} a ${sign(a.diff[2])}</small></td><td class="${c}">${t}</td>`; }, won = p.reels.filter((r) => r.won), lost = p.reels.filter((r) => !r.won);
    app.innerHTML = `<header class="sea"><div class="in hero duo"><div><p><a href="#piani">Tutti i piani</a></p><h1>${esc(p.title)}</h1><p class="big">${esc(p.lead)}</p><p>${esc(p.state)}</p></div><div class="faces">${pic(p.hero.leader)}${pic(p.foe.leader)}</div></div></header>
      <section class="in"><h2>Quanto vince</h2><p>${esc(p.how)}</p><div class="wide"><table class="arms"><thead><tr><th>Come gioca ${esc(p.hero.name)}</th><th>Vittorie</th><th>Differenza</th><th></th><th>Da primo</th><th>Da secondo</th></tr></thead><tbody>${p.arms.map((a) => `<tr><td><b>${esc(a.name)}</b>${a.about ? `<small>${esc(a.about)}</small>` : ""}</td><td>${pc(a.all)}<small>${a.all[1].toLocaleString("it")} partite</small></td>${say(a)}<td>${pc(a.first)}</td><td>${pc(a.second)}</td></tr>`).join("")}</tbody></table></div></section>
      ${p.tables?.length ? `<section class="in"><h2>Gioca da qui</h2><dl class="jobs">${p.tables.map((t, i) => `<div><dt>${esc(t.title)}</dt><dd>${esc(t.text)}<br><button type="button" class="go" data-sit="${i}">Apri al tavolo</button></dd></div>`).join("")}</dl></section>` : ""}
      <section class="in"><h2>Le partite delle prove</h2><p>Mani scoperte da tutte e due le parti, si può andare avanti e indietro mossa per mossa.</p><div class="pair"><div><h3>Andate male</h3><ul class="list">${lost.map((r) => reel(p, r)).join("")}</ul></div><div><h3>Andate bene</h3><ul class="list">${won.map((r) => reel(p, r)).join("")}</ul></div></div></section>
      <section class="in"><h2>Le tue domande</h2><dl class="jobs">${p.answers.map((x) => `<div><dt>${esc(x.q)}</dt><dd>${esc(x.a)}</dd></div>`).join("")}</dl></section>
      <section class="in"><h2>Il piano</h2><p>${esc(p.when)}</p><div class="hand">${p.hand.map((c) => pic(c)).join("")}</div><div class="pair curves">${p.curves.map((c) => `<div><h3>${esc(c.name)}</h3><ol class="tree">${c.turns.map((t) => `<li><p><b>${esc(t.t)}</b></p><p>${esc(t.text)}</p>${t.cards?.length ? `<div class="hand">${t.cards.map((x) => pic(x)).join("")}</div>` : ""}</li>`).join("")}</ol></div>`).join("")}</div><h3>Sempre</h3><ul class="rules">${p.rules.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>
      <section class="in pair"><div><h2>Dove guadagna</h2><ul class="rules">${p.gains.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div><div><h2>Dove perde</h2><ul class="rules">${p.loses.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div></section>
      <section class="in"><h2>Dalla parte di ${esc(p.foe.name)}</h2><dl class="jobs">${p.beat.map((x) => `<div><dt>${esc(x.name)}</dt><dd>${esc(x.text)}${x.diff ? ` ${esc(p.hero.name)} vince ${sign(x.diff[0])} punti rispetto a prima (da ${sign(x.diff[1])} a ${sign(x.diff[2])}).` : ""}</dd></div>`).join("")}</dl></section>
      <section class="in"><h2>Da decidere insieme</h2><ul class="rules">${p.open.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>${foot}`;
    app.querySelectorAll<HTMLButtonElement>("[data-sit]").forEach((b) => { b.onclick = () => { b.disabled = true; sit(p.tables![Number(b.dataset.sit)]!.game); }; });
  }
  function match(p: Plan, r: Reel) {
    const i = p.reels.indexOf(r), next = p.reels[i + 1] ?? p.reels[0]!;
    app.innerHTML = `<div class="game watch"><header><p id="pair"><span class="side">${esc(p.hero.name)}<small>${esc(cardName(p.hero.leader))}</small></span><i>contro</i><span class="side">${esc(p.foe.name)}<small>${esc(cardName(p.foe.leader))}</small></span></p><p id="how"><a href="#piani-${p.id}">${esc(p.title)}</a>, partita ${r.n}, <b class="${r.won ? "Vinta" : "Persa"}">${r.won ? "vinta" : "persa"}</b>. <a href="#piani-${p.id}-${next.n}">Guarda la prossima</a></p></header><div id="film"></div></div><section class="in"><h2>Cosa guardare</h2><p>${esc(r.what)}. ${esc(r.arm)}.</p>${r.look?.length ? `<ol class="tree">${r.look.map((x) => `<li><p>${esc(x.text)}</p><p><button type="button" data-go="${x.turn}">Vai al turno ${x.turn}</button></p></li>`).join("")}</ol>` : ""}</section>`;
    let view: Viewer | null = null, told: Tale | undefined; const seat = (x: Plan["hero"]) => ({ name: x.name, deck: { leader: x.leader, cards: x.cards } });
    app.querySelectorAll<HTMLButtonElement>("[data-go]").forEach((b) => { b.onclick = () => { const i = told?.plays.findIndex((x) => x.to.turn >= Number(b.dataset.go)) ?? -1; if (i < 0) return; view?.go(i); app.querySelector("#film")!.scrollIntoView({ behavior: "smooth" }); }; });
    cut = film(app.querySelector<HTMLElement>("#film")!, { reel: { id: r.seed, first: r.first ? 0 : 1, moves: r.moves, shown: () => Infinity, tape: () => [], won: () => (r.won ? 0 : 1), fits: (won, turns) => won === (r.won ? 0 : 1) && turns === r.turns }, a: seat(p.hero), b: seat(p.foe), art, open, filming: (v, t) => { view = v; told = t; filming(v); }, marks: () => [], esc });
  }
  return {
    leave: () => { turn++; cut(); cut = () => {}; },
    go: async (hash: string) => {
      const mine = ++turn; if (!F) { app.innerHTML = `<p class="in" role="status">Carico i piani…</p>`; try { const r = await fetch("piani.json"); if (!r.ok) throw new Error(String(r.status)); F = (await r.json()) as File; } catch (e) { if (mine === turn) app.innerHTML = `<p class="in">Non riesco a caricare i piani: ${esc(e instanceof Error ? e.message : String(e))}. Ricarica la pagina.</p>`; return; } if (mine !== turn) return; }
      const [, id, n] = hash.slice(1).split("-"), p = F.plans.find((x) => x.id === id), r = p?.reels.find((x) => x.n === Number(n)); if (p && r) match(p, r); else if (p) plan(p); else home();
    },
  };
}
