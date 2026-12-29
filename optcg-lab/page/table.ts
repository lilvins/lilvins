// The table of a replay: both halves, the cards that move, the arrow and the comparison of powers of a battle. Styles in table.css, all under .rt.
// Every show() lays the whole table out from the state of that beat; movement is only drawn on top of it, from where things were, and can be cut at any time.
// The table is as wide as its box and by default no taller than most of the window: a host can say how tall with the CSS variable --rt-h (a length).
import { cards } from "@one-piece-sim/cards"; import type { GameState } from "@one-piece-sim/engine-core";
import { across, powerOf, refOf, type Battle, type Beat, type Play, type Seat, type Tale } from "./tale.js"; import { gist, type Cast } from "./story.js"; import { cardName } from "./say.js";
export interface TableOpts { tale: Tale; cast: Cast; /** who sits at the bottom */ low: Seat; /** picture of a card: a drawing at first, the real one may come later (then refresh() is called) */ art: (n: string) => string; /** the card was tapped: show it large */ open: (n: string) => void }
export interface Table { /** Puts the table at a beat of a play. With `ms` > 0 it moves there from what is shown, in about that long; the promise ends when the movement does. A new call cuts the one in course short. */ show(play: number, beat: number, ms: number): Promise<void>; refresh(): void; destroy(): void }

const SEATS = ["p1", "p2"] as const, esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), sign = (x: number) => `${x < 0 ? "−" : "+"}${Math.abs(x)}`, many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
const EASE = "cubic-bezier(.3,.1,.2,1)", WENT: Record<string, string> = { trash: "Scartato", hand: "In mano", deck: "Nel mazzo", life: "In Vita", stage: "Via" };
/** Where a thing is drawn: its centre and the width of the card standing up, inside the table. */
interface Spot { x: number; y: number; w: number; h: number; n: string; rest: boolean }
interface Link { from: string; to: string; kind: "hit" | "was" | "act" }
/** What a card cannot do for now, as long as it lasts. */
function bans(s: GameState, q: Seat, id: string): string[] {
  const p = s.players[q] as any, lead = id === `${q}-leader`, c = lead ? null : (s.players[q].board.find((x) => x.instanceId === id) as any), on = (x?: number) => (x ?? -1) >= s.turn;
  return (lead ? [...(on(p.leaderCannotAttackUntilTurn) ? ["Non attacca"] : []), ...(on(p.leaderCannotRefreshUntilTurn) ? ["Non si riattiva"] : [])] : !c ? [] : [...(on(c.cannotAttackUntilTurn) ? ["Non attacca"] : []), ...(on(c.cannotRefreshUntilTurn) ? ["Non si riattiva"] : []), ...(on(c.cannotRestUntilTurn) ? ["Non si riposa"] : []), ...(on(c.blockerDisabledUntilTurn) ? ["No blocker"] : [])]).concat(s.negatedEffects?.some((x) => x.instanceId === id && x.expiresAtTurn >= s.turn) ? ["Senza effetti"] : []);
}
/** All that can be seen, or matters, of a card where it is: two of these differ when something happened to it. */
function look(s: GameState, id: string, where: Map<string, string>): string {
  for (const q of SEATS) { const p = s.players[q]; if (id === `${q}-leader`) return [p.leaderRested, p.leaderAttachedDon.length, powerOf(s, { seat: q, id }), JSON.stringify(Object.entries(p).filter(([k]) => /^leader.*Until|^leaderPower|^leaderBase/.test(k)))].join(); const c = p.board.find((x) => x.instanceId === id); if (c) return `${where.get(id)} ${powerOf(s, { seat: q, id })} ${JSON.stringify(c)}`; if (p.stage?.instanceId === id) return `stage ${p.stage.rested}`; }
  return where.get(id) ?? "";
}
/** The card behind a beat, and what it did. */
interface Act { id: string; card: string; title: string; chips: string[]; at: string[] }

/** Each Character keeps its place in the row until it leaves: the engine closes the gaps, a table does not. */
function seating(t: Tale): Map<GameState, Map<string, number>> {
  const all = new Map<GameState, Map<string, number>>(); let last = new Map<string, number>();
  for (const s of [t.plays[0]!.from, ...t.moves.map((m) => m.after)]) {
    const now = new Map<string, number>();
    for (const seat of SEATS) { const b = s.players[seat].board, was = new Set([...last].filter(([id]) => id.startsWith(seat)).map(([, n]) => n)); for (const c of b) { const n = last.get(c.instanceId); if (n !== undefined) now.set(c.instanceId, n); }
      const used = new Set(b.map((c) => now.get(c.instanceId))); for (const c of b) if (!now.has(c.instanceId)) { const free = [0, 1, 2, 3, 4, 5].filter((n) => !used.has(n)), n = free.find((n) => !was.has(n) && n < 5) ?? free[0] ?? 5; used.add(n); now.set(c.instanceId, n); } }
    all.set(s, now); last = now;
  }
  return all;
}
const zoneOf = (s: GameState) => { const at = new Map<string, string>(); for (const q of SEATS) { const p = s.players[q]; for (const [z, cs] of [["deck", p.deck], ["hand", p.hand], ["life", p.life], ["board", p.board], ["stage", p.stage ? [p.stage] : []], ["trash", p.trash]] as const) for (const c of cs) at.set(c.instanceId, `${q} ${z}`); } const t = s.pendingTrigger; if (t) at.set(t.card.instanceId, `${t.playerId} reveal`); return at; };
/** The counter a card in the defender's hand can give in this battle, if any. */
const ready = (bt: Battle, c: { instanceId: string }) => bt.pool.find((x) => x.id === c.instanceId) ?? null;
function acting(t: Tale, p: Play, b: Beat): Act | null {
  const m = b.moves[0]; if (!m || b.kind === "declare" || b.kind === "block" || b.kind === "counter" || b.kind === "result" || p.kind === "mulligan" || p.kind === "end") return null;
  const a = m.action, s = b.state, name = (id: string) => { const r = refOf(m.before, id); return r ? (r.leader ? "Leader" : cardName(r.card)) : ""; }, chips: string[] = [], at: string[] = [], act: Act = { id: "", card: "", title: "", chips, at };
  if (a.type === "play-card") { const r = refOf(m.before, a.cardInstanceId)!, k = cards.get(r.card)?.category; act.id = r.id; act.card = r.card; act.title = k === "event" ? "Evento" : k === "stage" ? "Gioca lo Stage" : "Gioca"; }
  else if (a.type === "attach-don") { act.id = a.targetInstanceId; act.card = refOf(m.before, act.id)!.card; act.title = "Riceve DON!!"; chips.push(`+${p.don} DON!!`); return act; }
  else if (a.type === "activate-main") { act.id = a.sourceInstanceId; act.card = a.sourceCardNumber; act.title = "Abilità"; if (a.targetInstanceId) at.push(a.targetInstanceId); }
  else if (a.type === "resolve-trigger") { const c = m.before.pendingTrigger?.card; act.id = c?.instanceId ?? ""; act.card = a.sourceCardNumber; act.title = /skip/.test(a.optionId) ? "Trigger non usato" : "Trigger attivato"; if (a.targetInstanceId) at.push(a.targetInstanceId); }
  else if (a.type === "resolve-effect") { act.id = (m.before.pendingEffect as { sourceInstanceId?: string } | null)?.sourceInstanceId ?? ""; act.card = a.sourceCardNumber; act.title = "Effetto"; if (a.option.kind === "card") at.push(a.option.card.instanceId); else if (a.option.kind === "skip" && b.events.length < 2) chips.push("Non usato"); }
  else return null;
  for (const n of b.moves.slice(1)) if (n.action.type === "resolve-effect" && n.action.option.kind === "card") at.push(n.action.option.card.instanceId);
  let drawn = 0; const trashed: string[] = [];
  for (const e of b.events) {
    if (e.type === "power-changed" || e.type === "base-power-set") { const c = refOf(s, e.targetInstanceId); at.push(e.targetInstanceId); chips.push(`${e.type === "power-changed" ? sign(e.amount) : e.basePower} ${c ? (c.leader ? "Leader" : cardName(c.card)) : name(e.targetInstanceId)}`); }
    else if (e.type === "character-ko") { at.push(e.cardInstanceId); chips.push(`K.O. ${cardName(e.cardNumber)}`); }
    else if (e.type === "character-rested") { at.push(e.cardInstanceId); chips.push(`Riposa ${cardName(e.cardNumber)}`); }
    else if (e.type === "cards-drawn") drawn += e.count;
    else if (e.type === "don-added") chips.push(`+${e.count} DON!!`); else if (e.type === "don-returned") chips.push(`−${e.count} DON!!`); else if (e.type === "don-activated") chips.push(`${e.count} DON!! attivi`); else if (e.type === "don-attached" && e.sourceCardNumber) { at.push(e.targetInstanceId); chips.push(`+${e.count} DON!! a ${name(e.targetInstanceId)}`); }
    else if (e.type === "keyword-granted") { at.push(e.targetInstanceId); chips.push(`${e.keyword} a ${name(e.targetInstanceId)}`); }
    else if (e.type === "attack-prevented" || e.type === "rest-prevented" || e.type === "refresh-prevented" || e.type === "effect-negated") { at.push(e.targetInstanceId); chips.push(`${name(e.targetInstanceId)}: ${{ "attack-prevented": "non può attaccare", "rest-prevented": "non può riposarsi", "refresh-prevented": "non si riattiva", "effect-negated": "effetti annullati" }[e.type]}`); }
  }
  for (const x of b.shifts) { if (x.id === act.id) continue; if (x.from === "hand" && x.to === "trash") trashed.push(cardName(x.card)); else if (x.from === "board" && x.to !== "trash") chips.push(`${cardName(x.card)}: ${WENT[x.to]!.toLowerCase()}`); else if (x.to === "board") { at.push(x.id); chips.push(`In campo ${cardName(x.card)}`); } else if (x.to === "life") chips.push("+1 Vita"); }
  if (drawn) chips.unshift(`+${many(drawn, "carta", "carte")}`); if (trashed.length) chips.push(`Scarta ${trashed.length > 1 ? `${trashed.length} carte` : trashed[0]}`);
  const a0 = zoneOf(m.before), a1 = zoneOf(s); act.at = [...new Set(at)].filter((x) => x !== act.id && look(m.before, x, a0) !== look(s, x, a1)); act.chips = [...new Set(chips)]; return act;
}

export function mountTable(root: HTMLElement, o: TableOpts): Table {
  const t = o.tale, seats = seating(t), halves: [Seat, string][] = [[across(o.low), "top"], [o.low, "low"]];
  root.innerHTML = `<div class="rt"><div class="rt-t">${halves.map(([q, side], i) => `${i ? `<div class="rt-mid"></div>` : ""}<section class="rt-half rt-${side}" data-seat="${q}" aria-label="${esc(o.cast[q].name)}"><div class="rt-info"><p class="rt-who"><b>${esc(o.cast[q].name)}</b><i></i></p><div class="rt-life"><span class="rt-num"><b></b><small>Vite</small></span><span class="rt-row"></span></div><div class="rt-don"><span class="rt-num"><b></b><small>DON!!</small></span><span class="rt-coins"></span></div></div><div class="rt-lead"></div><div class="rt-chars">${"<i></i>".repeat(5)}</div><div class="rt-stage"><small>Stage</small></div><div class="rt-hand"></div><div class="rt-piles"><span class="rt-pile rt-deck"><span class="rt-back"></span><b></b><small>Mazzo</small></span><span class="rt-pile rt-trash"><b></b><small>Scarti</small></span></div></section>`).join("")}<svg class="rt-arrows" aria-hidden="true"></svg><div class="rt-air" aria-hidden="true"></div></div><i class="rt-probe" aria-hidden="true"></i></div>`;
  const box = root.querySelector<HTMLElement>(".rt-t")!, mid = box.querySelector<HTMLElement>(".rt-mid")!, svg = box.querySelector<SVGElement>(".rt-arrows")!, air = box.querySelector<HTMLElement>(".rt-air")!, probe = root.querySelector<HTMLElement>(".rt-probe")!, half = Object.fromEntries(halves.map(([q]) => [q, box.querySelector<HTMLElement>(`[data-seat=${q}]`)!])) as Record<Seat, HTMLElement>, part = (q: Seat, x: string) => half[q].querySelector<HTMLElement>(`.rt-${x}`)!;
  const img = (n: string) => `<img alt="" decoding="sync" draggable="false" data-a="${n}" src="${esc(o.art(n))}">`, thumb = (n: string, cls = "", id = "", tag = "") => `<button type="button" class="rt-c rt-th ${cls}" data-n="${n}"${id ? ` data-id="${id}"` : ""} aria-label="${esc(cardName(n))}${tag ? `, ${esc(tag)}` : ""}"><span class="rt-f">${img(n)}</span>${tag ? `<em>${esc(tag)}</em>` : ""}</button>`;
  const pool = new Map<string, HTMLElement>(); let state: GameState | null = null, links: Link[] = [], spots = new Map<string, Spot>(), live: Animation[] = [], end: (() => void) | null = null, timer = 0, wide = 0, high = 0, midHtml = "";

  /** The one button of a card, kept as long as the table: only what it says changes. */
  function card(id: string, n: string, cls: string, says: string, marks: string): HTMLElement {
    let e = pool.get(id); if (!e) { e = document.createElement("button"); (e as HTMLButtonElement).type = "button"; e.dataset.id = id; pool.set(id, e); } if (e.dataset.n !== n) { e.dataset.n = n; e.innerHTML = `<span class="rt-f">${img(n)}</span><span class="rt-m"></span>`; }
    e.className = `rt-c ${cls}`; e.setAttribute("aria-label", `${cardName(n)}${says}`); const m = e.lastElementChild!; if (m.innerHTML !== marks) m.innerHTML = marks; return e;
  }
  const asleep = (s: GameState, q: Seat, id: string): boolean | null => (id === `${q}-leader` ? s.players[q].leaderRested : s.players[q].board.find((c) => c.instanceId === id)?.rested ?? null);
  const fill = (at: HTMLElement, all: HTMLElement[], from = 0) => { all.forEach((e, i) => { if (at.children[i + from] !== e) at.insertBefore(e, at.children[i + from] ?? null); }); while (at.children.length > all.length + from) at.lastElementChild!.remove(); };
  const text = (e: Element, x: string) => { if (e.textContent !== x) e.textContent = x; };

  function lay(p: Play, b: Beat) {
    const s = b.state, before = b.moves[0]?.before ?? s, f = s.activeAttack, bt = p.battle, hitAt = p.beats.findIndex((x) => x.kind === "result"), k = p.beats.indexOf(b), fighting = bt && (f || b.kind === "result"), act = acting(t, p, b), aim = f?.targetInstanceId ?? bt?.target.id, had = zoneOf(before), over = s.winner;
    for (const q of SEATS) {
      const x = s.players[q], turn = s.phase !== "mulligan" && s.turnPlayerId === q, held = (c: { instanceId: string; cardNumber: string }) => (f && f.defenderPlayerId === q && bt ? ready(bt, c) : null), place = seats.get(s), hot = (id: string) => (fighting && id === bt.attacker.id ? " rt-from" : fighting && id === aim ? " rt-aim" : act?.id === id ? " rt-act" : act?.at.includes(id) ? " rt-to" : "");
      half[q].classList.toggle("rt-on", turn && !over); half[q].classList.toggle("rt-won", over === q); text(part(q, "who").lastElementChild!, over ? (over === q ? "Ha vinto" : "Ha perso") : turn ? "Di turno" : "");
      const body = (id: string, n: string, rest: boolean, don: number) => { const print = cards.get(n)?.power ?? 0, now = fighting && id === bt.attacker.id ? b.power?.attack ?? bt.attack : fighting && id === aim ? b.power?.defense ?? bt.defense : powerOf(s, { seat: q, id }), up = now > print ? " rt-up" : now < print ? " rt-down" : "", no = bans(s, q, id), was = act && id !== act.id && id !== bt?.attacker.id ? asleep(before, q, id) : null, turned = was === null || was === rest || b.kind === "open" ? "" : rest ? "Riposata" : "Riattivata"; return card(id, n, `rt-slot${rest ? " rt-rest" : ""}${had.get(id)?.endsWith("board") || id.endsWith("leader") ? "" : " rt-new"}${hot(id)}${turned && !rest ? " rt-woke" : ""}`, `, ${rest ? "riposata, " : ""}${turned && !rest ? "appena riattivata, " : ""}${no.map((x) => `${x.toLowerCase()}, `).join("")}potenza ${now}${up ? `, stampata ${print}` : ""}${don ? `, ${don} DON!!` : ""}`, `${turned ? `<b class="rt-tag${rest ? "" : " rt-up"}">${turned}</b>` : ""}${no.length ? `<span class="rt-ban">${no.map((x) => `<i>${x}</i>`).join("")}</span>` : ""}<b class="rt-pow${up}">${now}</b>${don ? `<i class="rt-given" aria-hidden="true">+${don}</i>` : ""}`); };
      fill(part(q, "lead"), [body(`${q}-leader`, x.leaderCardNumber, x.leaderRested, x.leaderAttachedDon.length)]);
      const row = x.board.map((c, i) => { const e = body(c.instanceId, c.cardNumber, c.rested, c.attachedDon?.length ?? 0); e.style.gridColumn = String((place?.get(c.instanceId) ?? i) + 1); return e; }), taken = new Set(row.map((e) => e.style.gridColumn));
      // who left in this beat stays in its place, crossed out, as long as the beat is on
      for (const c of before.players[q].board) if (!x.board.some((y) => y.instanceId === c.instanceId)) { const col = String((seats.get(before)?.get(c.instanceId) ?? 0) + 1), to = b.shifts.find((y) => y.id === c.instanceId)?.to ?? "trash", ko = b.events.some((e) => e.type === "character-ko" && e.cardInstanceId === c.instanceId) || (b.kind === "result" && bt?.outcome === "ko" && bt.target.id === c.instanceId), tag = ko ? "K.O." : WENT[to] ?? "Via"; if (taken.has(col)) continue; const e = card(c.instanceId, c.cardNumber, `rt-slot rt-gone${c.rested ? " rt-rest" : ""}${hot(c.instanceId)}`, `, ${tag}`, `<b class="rt-tag${ko ? " rt-ko" : ""}">${tag}</b>`); e.style.gridColumn = col; row.push(e); }
      fill(part(q, "chars"), row, 5);
      const st = x.stage; fill(part(q, "stage"), st ? [card(st.instanceId, st.cardNumber, `rt-slot${st.rested ? " rt-rest" : ""}${hot(st.instanceId)}`, `, Stage${st.rested ? ", riposato" : ""}`, "")] : [], 1);
      const hand = part(q, "hand"); hand.style.setProperty("--n", String(Math.max(2, x.hand.length))); hand.setAttribute("aria-label", `Mano: ${x.hand.length}`);
      fill(hand, x.hand.map((c) => { const z = had.get(c.instanceId), h = held(c), c0 = h ? (h.power ? `+${h.power}` : "Evento") : ""; return card(c.instanceId, c.cardNumber, `rt-in${z && !z.endsWith("hand") ? " rt-new" : ""}${act?.at.includes(c.instanceId) ? " rt-to" : ""}`, `, in mano${c0 ? `, counter ${c0}` : ""}`, c0 ? `<b class="rt-cnt">${c0}</b>` : ""); }));
      const life = part(q, "life"), lifeRow = life.lastElementChild as HTMLElement; const dealt = s.phase !== "mulligan" || x.life.length > 0; text(life.querySelector("b")!, dealt ? String(x.life.length) : "–"); text(life.querySelector("small")!, x.life.length === 1 ? "Vita" : "Vite"); life.classList.toggle("rt-lost", x.life.length < before.players[q].life.length); life.setAttribute("role", "img"); life.setAttribute("aria-label", dealt ? many(x.life.length, "Vita", "Vite") : "Vite non ancora messe"); lifeRow.style.setProperty("--n", String(Math.max(2, x.life.length)));
      fill(lifeRow, x.life.map((c) => { let e = pool.get(`life ${c.instanceId}`); if (!e) { e = document.createElement("span"); e.dataset.id = c.instanceId; pool.set(`life ${c.instanceId}`, e); } e.className = `rt-back${c.faceUp ? " rt-face" : ""}`; const w = c.faceUp ? c.cardNumber : ""; if ((e.dataset.n ?? "") !== w) { if (w) { e.dataset.n = w; e.innerHTML = img(w); } else { delete e.dataset.n; e.innerHTML = ""; } } return e; }));
      const given = x.leaderAttachedDon.length + x.board.reduce((a, c) => a + (c.attachedDon?.length ?? 0), 0), don = part(q, "don"); text(don.querySelector("b")!, String(x.activeDon.length)); don.setAttribute("role", "img"); don.setAttribute("aria-label", `DON!!: ${x.activeDon.length} attivi, ${x.restedDon.length} riposati, ${given} dati alle carte`);
      const coins = `<i></i>`.repeat(x.activeDon.length) + `<i class="rt-used"></i>`.repeat(x.restedDon.length) + `<i class="rt-lent"></i>`.repeat(given), cs = don.lastElementChild!; if (cs.innerHTML !== coins) cs.innerHTML = coins;
      text(part(q, "deck").querySelector("b")!, String(x.deck.length)); const tr = part(q, "trash"), top = x.trash.at(-1)?.cardNumber ?? ""; text(tr.querySelector("b")!, String(x.trash.length)); if ((tr.dataset.n ?? "") !== top) { tr.querySelector("img")?.remove(); if (top) { tr.dataset.n = top; tr.insertAdjacentHTML("afterbegin", img(top)); tr.setAttribute("role", "button"); tr.tabIndex = 0; } else { delete tr.dataset.n; tr.removeAttribute("role"); tr.removeAttribute("tabindex"); } } tr.setAttribute("aria-label", `Scarti: ${x.trash.length}${top ? `, in cima ${cardName(top)}` : ""}`);
    }
    const html = middle(p, b, act, k, hitAt); if (html !== midHtml) { midHtml = html; mid.innerHTML = html; }
    links = []; if (fighting) { const now = b.kind === "result" ? bt.target.id : aim!; if (now !== bt.aimed.id) links.push({ from: bt.attacker.id, to: bt.aimed.id, kind: "was" }); links.push({ from: bt.attacker.id, to: now, kind: "hit" }); }
    if (act?.id) for (const to of act.at.slice(0, 5)) links.push({ from: act.id, to, kind: "act" });
  }
  const chipsOf = (a: Act, said: string | null) => said ? `<span class="rt-gist">${esc(said)}</span>` : a.chips.slice(0, 4).map((x) => `<span class="rt-chip">${esc(x)}</span>`).join("");
  /** The strip between the halves: the comparison of powers, the cards looked at, the card that acts. Always as tall. */
  function middle(p: Play, b: Beat, act: Act | null, k: number, hitAt: number): string {
    const s = b.state, bt = p.battle, l = ["do", "effect", "open", "trigger"].includes(b.kind) ? b.look : undefined, tr = s.pendingTrigger, said = act ? gist(p, b, o.cast) : null, own = (id: string) => (box.querySelector(`.rt-half [data-id="${id}"]`) ? "" : id), acts = (a: Act) => `<div class="rt-does">${thumb(a.card, "", own(a.id))}<p><small>${a.title}</small><b>${esc(cardName(a.card))}</b><span>${chipsOf(a, said)}</span></p></div>`;
    if (l) { const left = [...l.took]; return `<div class="rt-look"><p><small>${l.pick ? `Guarda ${l.cards.length}` : "Effetto"}</small><b>${esc(cardName(l.source))}</b><small>${l.took.length ? `Presa: ${l.took.map((n) => esc(cardName(n))).join(", ")}` : !l.pick ? esc(said ?? `Guarda ${many(l.cards.length, "carta", "carte")}`) : l.can.length ? "Nessuna presa" : "Nessuna da prendere"}</small></p><div>${l.cards.map((n) => { const i = left.indexOf(n); if (i >= 0) left.splice(i, 1); return thumb(n, i >= 0 ? "rt-took" : l.pick && (l.took.length || !l.can.includes(n)) ? "rt-dim" : "", "", i >= 0 ? "Presa" : ""); }).join("")}</div></div>`; }
    const wake = tr ? `<div class="rt-does rt-wake">${thumb(tr.card.cardNumber, "", tr.card.instanceId)}<p><small>Trigger</small><b>${esc(cardName(tr.card.cardNumber))}</b></p></div>` : "";
    if (bt && k >= p.beats.findIndex((x) => x.kind === "declare")) {
      const so = p.beats.slice(0, k + 1), after = (hitAt >= 0 && k >= hitAt) || (!!tr && bt.outcome === "life"), played = so.flatMap((x) => (x.kind === "counter" ? [x] : [])), start = so.filter((x) => x.kind === "declare" || x.kind === "block").at(-1)!, last = [...so].reverse().find((x) => x.power)?.power, attack = after ? bt.attack : b.power?.attack ?? last?.attack ?? bt.attack, defense = after ? bt.defense : b.power?.defense ?? last?.defense ?? bt.defense, gone = !after && !s.activeAttack;
      const sum = bt.counters.slice(0, played.length).reduce((a, c) => a + c.power, 0), base = start.power?.defense ?? bt.bare, extra = defense - base - sum, boost = attack - bt.declared, left = s.activeAttack ? s.players[s.activeAttack.defenderPlayerId].hand.flatMap((c) => ready(bt, c) ?? []) : [];
      const counters = bt.counters.slice(0, played.length).map((c, i) => { const a = played[i]!.moves[0]!.action as { cardInstanceId?: string; eventInstanceId?: string }, id = a.cardInstanceId ?? a.eventInstanceId ?? ""; return `<span class="rt-ctr">${thumb(c.card, "", own(id))}<b${c.power ? "" : ` class="rt-ev"`}>${c.power ? sign(c.power) : "Evento"}</b></span>`; }).join("") + (extra && played.length + so.length > 1 ? `<span class="rt-chip">${sign(extra)} effetti</span>` : "");
      const res = after ? ({ stopped: ["Fermato", "stop"], ko: ["K.O.", "hit"], saved: ["Salvato", "stop"], life: [`−${many(Math.max(1, bt.lives.length), "Vita", "Vite")}`, "hit"], win: ["Vittoria", "win"], void: ["Annullato", "stop"] } as const)[bt.outcome] : gone || (bt.outcome === "void" && k === p.beats.length - 1) ? (["Annullato", "stop"] as const) : null;
      const lost = after && b.kind === "result" && bt.outcome === "life" && !tr ? bt.lives.map((c) => thumb(c.card, "", "", WENT[c.to] ?? "")).join("") : "";
      const seen = b.look?.took.slice() ?? [], saw = b.kind === "result" && b.look?.pick ? `<div class="rt-ctrs">${b.look.cards.map((n) => { const i = seen.indexOf(n); if (i >= 0) seen.splice(i, 1); return `<span class="rt-ctr">${thumb(n, i >= 0 ? "rt-took" : "rt-dim", "", i >= 0 ? "Presa" : "")}</span>`; }).join("")}</div>` : "", more = wake || saw || (act && b.kind !== "result" ? acts(act) : "") || (counters ? `<div class="rt-ctrs${played.length > 4 ? " rt-many" : ""}">${counters}</div>` : after ? `<small class="rt-note">${bt.outcome === "win" ? "" : "Nessun counter"}</small>` : left.length ? `<small class="rt-note">Counter in mano: <b>${Math.min(bt.reach, left.reduce((a, c) => a + c.power, 0))}</b> con ${many(left.length, "carta", "carte")}</small>` : `<small class="rt-note">Nessun counter in mano</small>`);
      return `<div class="rt-duel${after ? ` rt-over` : ""}"><p class="rt-a${attack >= defense ? " rt-top1" : ""}"><small>Attacco${boost ? ` <em>${sign(boost)}</em>` : ""}</small><b>${attack}</b></p><p class="rt-v" aria-label="contro">${attack > defense ? "&gt;" : attack === defense ? "=" : "&lt;"}</p><p class="rt-d${attack < defense ? " rt-top1" : ""}"><small>Difesa${defense - base ? ` <em>${base} ${sign(defense - base)}</em>` : ""}</small><b>${defense}</b></p><div class="rt-more">${more}</div><div class="rt-end">${res ? `<strong class="rt-${res[1]}">${res[0]}</strong>` : ""}${lost}</div></div>`;
    }
    if (wake) return wake; if (s.winner && (b === p.beats.at(-1))) return `<div class="rt-say"><strong class="rt-win">Vittoria</strong><b>${esc(o.cast[s.winner].name)}</b></div>`;
    if (act) return acts(act);
    if (p.kind === "start") return `<div class="rt-say"><b>Mani iniziali</b><span>Comincia ${esc(o.cast[p.who].name)}</span></div>`;
    if (p.kind === "mulligan") { const a = b.moves[0]!.action; return `<div class="rt-say"><b>${a.type === "mulligan-decision" && a.decision === "keep" ? "Mano tenuta" : "Mano cambiata"}</b><span>${esc(o.cast[p.who].name)}</span></div>`; }
    const drew = b.shifts.filter((x) => x.seat === p.who && x.from === "deck" && x.to === "hand").length, all = (g: GameState) => { const x = g.players[p.who]; return x.activeDon.length + x.restedDon.length + x.leaderAttachedDon.length + x.board.reduce((a, c) => a + (c.attachedDon?.length ?? 0), 0); }, don = all(s) - all(b.moves[0]?.before ?? s);
    return `<div class="rt-say"><b>Turno ${p.turn}</b><span>${esc(o.cast[p.who].name)}</span>${t.turns.some((x) => x.extra && x.first === p.n) ? `<span class="rt-chip">Turno extra</span>` : ""}${drew ? `<span class="rt-chip">+${many(drew, "carta", "carte")}</span>` : ""}${don > 0 ? `<span class="rt-chip">+${don} DON!!</span>` : ""}</div>`;
  }

  /** Where everything is drawn right now, movement included. */
  function measure(): Map<string, Spot> { const z = box.getBoundingClientRect(), out = new Map<string, Spot>(); for (const e of box.querySelectorAll<HTMLElement>(".rt-half [data-id],.rt-mid [data-id]")) { const r = (e.querySelector(".rt-f") ?? e).getBoundingClientRect(); if (r.width) out.set(e.dataset.id!, { x: r.x - z.x + r.width / 2, y: r.y - z.y + r.height / 2, w: Math.min(r.width, r.height), h: Math.max(r.width, r.height), n: e.dataset.n ?? "", rest: e.classList.contains("rt-rest") }); } return out; }
  const anchor = (where: string): Spot => { const [q, zone] = where.split(" ") as [Seat, string], e = zone === "reveal" ? mid : part(q, ({ deck: "deck", trash: "trash", life: "life", hand: "hand", stage: "stage", board: "chars" } as Record<string, string>)[zone] ?? "deck"), z = box.getBoundingClientRect(), r = (zone === "deck" ? e.firstElementChild! : e).getBoundingClientRect(); return { x: r.x - z.x + r.width / 2, y: r.y - z.y + r.height / 2, w: part(q, "deck").firstElementChild!.getBoundingClientRect().width, h: 0, n: "", rest: false }; };
  /** The rows of the table from the top down, and where a line can cross each of them without passing over a card or a word. */
  interface Row { top: number; bottom: number; free: [number, number][] }
  function survey(): Row[] {
    const z = box.getBoundingClientRect(), rows: Row[] = [], need = lane();
    for (const e of box.querySelectorAll(".rt-hand,.rt-lead,.rt-chars,.rt-mid")) { const r = e.getBoundingClientRect(), top = r.top - z.y, bottom = r.bottom - z.y; if (!rows.some((x) => Math.abs(x.top - top) < 4)) rows.push({ top, bottom, free: [] }); } rows.sort((a, b) => a.top - b.top);
    const things = [...box.querySelectorAll(".rt-half .rt-f,.rt-pow,.rt-given,.rt-tag,.rt-ban,.rt-num,.rt-row>*,.rt-coins,.rt-who b,.rt-who i,.rt-pile,.rt-mid small,.rt-mid b,.rt-mid em,.rt-mid strong,.rt-mid .rt-c,.rt-mid .rt-chip,.rt-mid .rt-gist,.rt-v,.rt-say span")].map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - z.x, r.right - z.x, r.top - z.y, r.bottom - z.y] as const);
    for (const row of rows) { let at = 0; for (const [a, b] of [...things.filter(([, , t, u]) => u > row.top + 3 && t < row.bottom - 3), [z.width, z.width, 0, 0] as const].sort((a, b) => a[0] - b[0])) { if (a - at >= need) { const off = Math.min((a - at) / 2, need / 2 + 6); row.free.push([at + off, a - off]); }; at = Math.max(at, b); } }
    return rows;
  }
  const lane = () => Math.min(box.clientWidth * 0.004 + 6, 12), near = (x: number, a: number, b: number) => (a > b ? (a + b) / 2 : Math.min(b, Math.max(a, x)));
  /** The way of an arrow, corner by corner: out of a card, along the gaps between the rows, across a row only where nothing is in the way, into the other card beside its power. */
  function route(l: Link, rows: Row[], shift: number): number[][] | null {
    const a = spots.get(l.from), b = spots.get(l.to); if (!a || !b) return null; const of = (s: Spot) => rows.findIndex((r) => s.y > r.top && s.y < r.bottom), i = of(a), j = of(b); if (i < 0 || j < 0) return null;
    const mid0 = rows.findIndex((r) => Math.abs(r.top - (mid.getBoundingClientRect().top - box.getBoundingClientRect().top)) < 4), d = j > i ? 1 : j < i ? -1 : i < mid0 ? 1 : -1, into = i === j ? -d : d, half = (s: Spot) => (s.rest ? s.h : s.w) / 2, gap = (k: number, way: number) => (way > 0 ? (rows[k]!.bottom + (rows[k + 1]?.top ?? rows[k]!.bottom + 8)) / 2 : ((rows[k - 1]?.bottom ?? rows[k]!.top - 8) + rows[k]!.top) / 2) + shift;
    const inHand = b.h < rows[j]!.bottom - rows[j]!.top - 6 || rows[j]!.free.length === 0, ha = half(a) - 5, hb = half(b), out = (x: number) => near(x, a.x - ha, a.x + ha), doors = (x: number): number[] => (into > 0 ? [near(x, b.x - hb + 9, b.x + hb - 9)] : inHand ? [b.x - hb + 9, b.x + hb - 9] : [-1, 1].map((k) => b.x + k * Math.max(b.h / 2 - 8, 27)));
    const cross: Row[] = []; if (i !== j) for (let k = i + d; k !== j; k += d) cross.push(rows[k]!); const seeds = [a.x, b.x, ...doors(a.x), ...doors(b.x), a.x - ha, a.x + ha, ...cross.flatMap((r) => r.free.flat())];
    const turn = (x: number, y: number) => Math.abs(x - y) + (Math.abs(x - y) > 1.5 ? 14 : 0); let best = [{ cost: 0, xs: [] as number[] }];
    for (const r of cross) { const xs = [...new Set(r.free.flatMap(([u, v]) => seeds.map((x) => Math.round(near(x, u, v)))))]; best = xs.map((x) => { let m = best[0]!, c = Infinity; for (const q of best) { const n = q.cost + turn(q.xs.length ? q.xs.at(-1)! : out(x), x); if (n < c) { c = n; m = q; } } return { cost: c, xs: [...m.xs, x] }; }); if (!best.length) return null; }
    let end = best[0]!, door = b.x, low = Infinity; for (const q of best) { const x = q.xs.at(-1) ?? a.x; for (const e of doors(x)) { const n = q.cost + turn(q.xs.length ? x : out(e), e); if (n < low) { low = n; end = q; door = e; } } }
    const xs = end.xs, first = out(xs[0] ?? door), pts = [[first, a.y + (d * a.h) / 2 - d * 3]]; let x = first, k = i; for (const n of [...xs, door]) { const y = gap(k, d); if (Math.abs(n - x) > 1.5) pts.push([x, y], [n, y]); x = n; k += d; }
    pts.push([x, b.y - (into * b.h) / 2 + into * b.h * (into > 0 ? 0.2 : 0.27)]); return pts;
  }
  const same = (l: Link, m?: Link) => !!m && l.from === m.from && l.to === m.to && l.kind === m.kind;
  function paint() {
    if (!links.length) { if (svg.innerHTML) svg.innerHTML = ""; return; } const rows = survey(), thin = links.filter((l) => l.kind === "act"), f = (z: number) => z.toFixed(1);
    svg.innerHTML = links.map((l) => {
      const n = thin.indexOf(l), p = route(l, rows, n < 0 ? 0 : (n - (thin.length - 1) / 2) * (thin.length > 1 ? 4 : 0)); if (!p) return spots.has(l.from) && spots.has(l.to) ? "<g data-lost></g>" : "<g></g>"; const [u, v] = p.at(-1) as [number, number], [r, q] = p.at(-2) as [number, number], len = Math.hypot(u - r, v - q) || 1, big = l.kind === "hit", h = (big ? 0.009 : 0.005) * wide + (big ? 11 : 9), ex = (u - r) / len, ey = (v - q) / len, bx = u - ex * h, by = v - ey * h, w = h * 0.6;
      let path = `M${f(p[0]![0]!)} ${f(p[0]![1]!)}`; p.slice(1, -1).forEach((c, i) => { const a = p[i]!, b = p[i + 2]!, cut = (o: number[]) => { const m = Math.hypot(o[0]! - c[0]!, o[1]! - c[1]!) || 1, k = Math.min(9, m / 2) / m; return `${f(c[0]! + (o[0]! - c[0]!) * k)} ${f(c[1]! + (o[1]! - c[1]!) * k)}`; }; path += `L${cut(a)}Q${f(c[0]!)} ${f(c[1]!)} ${cut(b)}`; }); path += `L${f(bx)} ${f(by)}`;
      return `<g class="rt-${l.kind}"><path class="rt-line" pathLength="${l.kind === "hit" ? 1 : ""}" d="${path}"/><path class="rt-tip" d="M${f(u)} ${f(v)}L${f(bx - ey * w)} ${f(by + ex * w)}L${f(bx + ey * w)} ${f(by - ex * w)}Z"/></g>`.replace(' pathLength=""', "");
    }).join("");
  }
  function finish() { clearTimeout(timer); for (const a of live) a.cancel(); live = []; air.textContent = ""; box.querySelectorAll(".rt-go").forEach((e) => e.classList.remove("rt-go")); if (end) { const e = end; end = null; e(); } }
  function move(was: Map<string, Spot>, from: GameState, ms: number, oldLinks: Link[], oldCoins: Map<string, Spot>) {
    const a = zoneOf(from), b = zoneOf(state!), T = ms, main = T * 0.72, gap = (i: number, n: number) => (n > 1 ? (i / (n - 1)) * (T - main) : 0), go = (e: Element, k: Keyframe[], d: number, delay = 0, easing = EASE) => live.push(e.animate(k, { duration: d, delay, easing, fill: "backwards" }));
    const moved: [HTMLElement, Spot, Spot][] = [], looked = new Map<string, Spot>(); for (const [n, s] of was) if (n.startsWith("look ")) looked.set(s.n, s);
    for (const [id, now] of spots) {
      const e = box.querySelector<HTMLElement>(`.rt-half [data-id="${id}"],.rt-mid [data-id="${id}"]`)!; let old = was.get(id); if (!old) { const z = a.get(id); if (!z || (z === b.get(id) && !e.closest(".rt-mid"))) continue; old = (z.endsWith("deck") ? looked.get(now.n) : undefined) ?? anchor(z); }
      if (Math.hypot(old.x - now.x, old.y - now.y) > 2 || Math.abs(old.w - now.w) > 2) moved.push([e, old, now]); if (old.rest !== now.rest && e.classList.contains("rt-slot")) go(e.querySelector(".rt-f")!, [{ rotate: old.rest ? "90deg" : "0deg" }, { rotate: now.rest ? "90deg" : "0deg" }], main * 0.7);
    }
    const far = moved.filter(([, x, y]) => Math.hypot(x.x - y.x, x.y - y.y) > y.w * 1.2); // those that change place; the rest only make room
    for (const m of moved) { const [e, x, y] = m, i = far.indexOf(m); if (i >= 0) e.classList.add("rt-go"); go(e, [{ transform: `translate(${x.x - y.x}px,${x.y - y.y}px) scale(${(x.w / y.w).toFixed(3)})` }, { transform: "none" }], i < 0 ? main * 0.7 : main, i < 0 ? 0 : gap(i, far.length)); }
    const fly = (x: Spot, y: Spot, html: string, cls: string, delay: number, d = main) => { const e = document.createElement("span"); e.className = `rt-fly ${cls}`; e.style.cssText = `left:${x.x}px;top:${x.y}px;width:${x.w}px`; e.innerHTML = html; air.append(e); go(e, [{ transform: "translate(-50%,-50%)" }, { transform: `translate(calc(-50% + ${y.x - x.x}px),calc(-50% + ${y.y - x.y}px)) scale(${(y.w / x.w).toFixed(3)})`, opacity: 1, offset: 0.85 }, { transform: `translate(calc(-50% + ${y.x - x.x}px),calc(-50% + ${y.y - x.y}px)) scale(${(y.w / x.w).toFixed(3)})`, opacity: 0 }], d, delay); };
    const left = [...was].filter(([id]) => !spots.has(id) && a.get(id) !== b.get(id) && b.has(id)); left.forEach(([id, x], i) => fly(x, anchor(b.get(id)!), x.n ? img(x.n) : "", "rt-back", gap(i, left.length)));
    // DON!!: from the row to a card and back
    const coins = donAt(state!), sent = [...coins].filter(([id, w]) => { const x = donWas.get(id); return x !== undefined && x !== w; }).slice(0, 20); sent.forEach(([id, w], i) => { const x = oldCoins.get(donWas.get(id)!), y = coinSpot(w); if (x && y) fly({ ...x, w: 18 }, { ...y, w: 18 }, "", "rt-coin", gap(i, sent.length), main * 0.8); }); donWas = coins;
    const pop = (q: string, from: number, d = main * 0.5, delay = 0) => box.querySelectorAll(q).forEach((e) => go(e, [{ transform: `scale(${from})`, opacity: 0 }, { transform: "none", opacity: 1 }], d, delay, "cubic-bezier(.3,1.5,.5,1)"));
    pop(".rt-end strong", 1.7, main * 0.6, T * 0.3); pop(".rt-tag", 1.8, main * 0.5, T * 0.4); if (looked.size === 0) box.querySelectorAll(".rt-look .rt-th").forEach((e, i, all) => { go(e, [{ transform: "translateY(12px)", opacity: 0 }, { transform: "none", opacity: 1 }], main * 0.6, gap(i, all.length)); });
    // an arrow that was already there stays; a new one is drawn from the card it leaves
    links.forEach((l, i) => { const g = svg.children[i]; if (!g?.children.length || oldLinks.some((m) => same(l, m))) return; if (l.kind === "hit") { const long = main * 0.75; go(g.firstElementChild!, [{ strokeDasharray: "1 1", strokeDashoffset: 1 }, { strokeDasharray: "1 1", strokeDashoffset: 0 }], long); go(g.lastElementChild!, [{ opacity: 0 }, { opacity: 1 }], main * 0.2, long * 0.85); } else go(g, [{ opacity: 0 }, { opacity: 1 }], main * 0.4, T * 0.3); });
  }
  let donWas = new Map<string, string>();
  const donAt = (s: GameState) => { const at = new Map<string, string>(); for (const q of SEATS) { const x = s.players[q]; for (const d of [...x.activeDon, ...x.restedDon]) at.set(`${q} ${d}`, `${q} row`); for (const d of x.leaderAttachedDon) at.set(`${q} ${d}`, `${q}-leader`); for (const c of x.board) for (const d of c.attachedDon ?? []) at.set(`${q} ${d}`, c.instanceId); } return at; };
  const coinSpot = (w: string): Spot | null => { if (!w.endsWith(" row")) return spots.get(w) ?? null; const e = part(w.slice(0, 2) as Seat, "don").lastElementChild!, z = box.getBoundingClientRect(), r = e.getBoundingClientRect(); return { x: r.x - z.x + r.width / 2, y: r.y - z.y + r.height / 2, w: 18, h: 18, n: "", rest: false }; };

  /** Of the three layouts, the one with the larger cards in the room there is: the width of the box, and --rt-h or most of the window (the same sums as in table.css). */
  function fit() {
    const w = box.clientWidth, own = parseFloat(getComputedStyle(probe).height) || 0, h = own || Math.max(innerHeight * 0.72, 330), tall = Math.min((w - 32) / 5, (h - 44) / 7.2), strip = Math.min((w - 60) / 7, (h - 150) / 4.7), side = Math.min((w - 220) / 7, (h - 60) / 4.7), kind = tall >= Math.max(strip, side) || w < 480 ? "" : side >= strip ? " rt-wide rt-side" : " rt-wide rt-strip";
    if (box.className !== `rt-t${kind}`) box.className = `rt-t${kind}`; wide = w; high = box.clientHeight;
  }
  const resized = () => { if (!state || !box.clientWidth) return; const w = wide, h = high, k = box.className; fit(); if (w === wide && h === high && k === box.className) return; finish(); spots = measure(); paint(); };
  const size = new ResizeObserver(resized); size.observe(box); addEventListener("resize", resized);
  const tap = (e: Event) => { const c = (e.target as Element).closest<HTMLElement>("[data-n]"); if (c?.dataset.n) o.open(c.dataset.n); }, key = (e: KeyboardEvent) => { if ((e.key === "Enter" || e.key === " ") && (e.target as Element).matches(".rt-trash[data-n]")) { e.preventDefault(); tap(e); } }; box.addEventListener("click", tap); box.addEventListener("keydown", key);
  return {
    show(play, beat, ms) {
      const p = t.plays[play]!, b = p.beats[Math.min(beat, p.beats.length - 1)]!, from = state, calm = !(ms > 0) || !from || matchMedia("(prefers-reduced-motion: reduce)").matches, was = calm ? null : measure(), coins = new Map<string, Spot>();
      if (was) { const z = box.getBoundingClientRect(); box.querySelectorAll<HTMLElement>(".rt-look .rt-th").forEach((e, i) => { const r = e.getBoundingClientRect(); was.set(`look ${i}`, { x: r.x - z.x + r.width / 2, y: r.y - z.y + r.height / 2, w: r.width, h: r.height, n: e.dataset.n!, rest: false }); }); for (const w of new Set(donWas.values())) { const s = w.endsWith(" row") ? coinSpot(w) : was.get(w); if (s) coins.set(w, s); } }
      const oldLinks = links; finish(); fit(); lay(p, b); state = b.state; spots = measure(); paint();
      if (!was || !from) { donWas = donAt(state); return Promise.resolve(); }
      return new Promise<void>((ok) => { end = ok; move(was, from, ms, oldLinks, coins); timer = window.setTimeout(finish, ms); });
    },
    refresh() { for (const e of [...pool.values(), box]) e.querySelectorAll<HTMLImageElement>("img[data-a]").forEach((i) => { const x = o.art(i.dataset.a!); if (x && i.getAttribute("src") !== x) i.src = x; }); midHtml = ""; },
    destroy() { finish(); size.disconnect(); removeEventListener("resize", resized); pool.clear(); root.innerHTML = ""; },
  };
}
