// The sparring page: choose decks and level, play on open-optcg's own table, then see what went wrong and try again from there.
import type { DeckManifest } from "@one-piece-sim/decks";
import type { PlayerId } from "@one-piece-sim/protocol";
import { BrowserGameController, type MatchConfig, type SavedMatch } from "../../../packages/web/src/controller.js";
import { createBattleScreen, type BattleContext } from "../../../packages/web/src/screens/battle.js";
import { initialBattleState } from "../../../packages/web/src/screens/battle-state.js";
import { bindCardDetailDialog, renderCardDetailDialog, type CardDetailState } from "../../../packages/web/src/dialogs.js";
import { assetUrl, loadBuiltInPrintedText } from "../../../packages/web/src/assets.js";
import { leaderColors } from "../../../packages/web/src/deck-labels.js";
import { downloadText } from "../../../packages/web/src/dom.js";
import * as skin from "../../../packages/web/src/board-skin.js";
import { LEADERS } from "../meta.js"; import { ALL, BUILT } from "../leaders.js"; import { pictures } from "./pictures.js";
import { FIELD } from "../imagine.js";
import { FIXED } from "./lists.js";
import { Cloud, type State } from "./cloud.js";
import { cardName } from "./say.js";
import { Shelf, base, newId, problems, read, sorted, type MyDeck } from "./decks.js";
import { edit, type Desk } from "./editor.js";
import { proxy } from "./proxy.js";
import { swapCard, unseen } from "./swap.js"; import { ClaudeSeat, type Mood, type Played } from "./claude-seat.js";
import type { Look } from "./seen.js";
import { resolveMatchDecks } from "@one-piece-sim/decks";
import { rerun, tale, type Tale } from "./tale.js"; import { mountViewer, type Mark, type Viewer } from "./viewer.js";

declare const __CLAUDE__: boolean; declare const __BOT_SOURCE__: string; declare const __ONLINE__: boolean; declare const __ART_FILES__: string[]; declare const __BUILT_IN_PRINTED_TEXT__: Record<string, { effect: string; trigger: string }> | null; declare const __BUILT_IN_CARD_ART__: Readonly<Record<string, string>>; declare const __NETS__: Record<string, { leaders: string[]; bots: string[]; size: number; parts: number }>; declare const __SHARE__: Record<string, number>; declare const __BOT__: { name: string; levels: string[] };
type Mistake = { index: number; turn: number; phase: string; played: string; best: string; before: number; after: number; cost: number; margin: number; why: string; /** the turn after the better move: the person's own, or the bot's */ rest?: "own" | "net"; /** the same comparison played to the end of the game */ far?: { cost: number; margin: number; worlds: number } };
/** `v`: how it was judged (review.ts); without `stage` it is finished. */
type Stage = "careful" | "far" | "hands"; type Report = { v?: number; stage?: Stage; mistakes: Mistake[]; choices: { index: number; turn: number; text: string }[] };
/** Who sits across: in the page made with --claude it is Claude, from its chat (claude-seat.ts), and a match says which moves the planner made for it. */
const FOE = __CLAUDE__ ? "Claude" : "Il bot", ofFoe = __CLAUDE__ ? "di Claude" : "del bot", LIVE = __CLAUDE__ ? "claude" : "sparring";
interface Kept { /** Claude's match: the name it knows it by (never the seed), and by index who made its moves when it was not Claude, with the time taken */ match?: string; hands?: Record<number, [Played["by"], number]>; /** the network of its own the bot played with, if any */ net?: string; id: string; at: string; save: SavedMatch; me: PlayerId; level: number; bot: string; result: "win" | "loss" | "draw" | null; retry?: number; /** how many times a card in hand was changed (swap.ts) */ swaps?: number; /** how many times the match was taken back to the start of a turn, or forward again: the copy with more is the one the person wants */ rev?: number; /** a turn was played again: a trial */ redone?: boolean; /** called off: no longer listed, but it can be put back */ off?: boolean; /** the name of the person's own list, when it was one; the bot is never told */ deck?: string; /** the bot of the world whose list the other side plays */ rival?: string; report?: Report; theirs?: Report; /** what an older way of judging said, kept aside */ before?: { report?: Report; theirs?: Report } }
type Step = { index: number; turn: number; bot: boolean; text: string; hand: string[]; don: number; life: [number, number]; look: Look | null };
const NOW = 2, /** a finished report made the present way */ good = (r?: Report) => r?.v === NOW, going = new Map<string, { part?: Report | undefined; bar: number }>();
/** An old verdict makes room for a new one. */
const aside = (k: Kept, w: "report" | "theirs", r: Report) => { const o = k[w]; if (o && !good(o) && !o.stage) k.before = { ...k.before, [w]: o }; k[w] = r; };
const app = document.querySelector<HTMLDivElement>("#app")!, $ = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!, esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const LEVELS = ["Principiante", "Intermedio", "Forte", "Massimo"], TELL = ["Sbaglia spesso, per provare un mazzo nuovo.", "Gioca bene ma non sempre la mossa migliore.", "Gioca sempre la mossa che preferisce.", "Prova tanti modi di giocare il turno intero, poi sceglie. Pensa qualche secondo."];
const keep = { get<T>(k: string, d: T): T { try { return JSON.parse(localStorage.getItem(`${LIVE}.${k}`) ?? "null") ?? d; } catch { return d; } }, set(k: string, v: unknown) { try { localStorage.setItem(`${LIVE}.${k}`, JSON.stringify(v)); } catch { /* full: the match goes on in memory */ } } };
let games: Kept[] = keep.get("games", []), now: Kept | undefined, note = "", undo: Kept[] = [];
/** In the central site the page is a part of a larger one (world.ts): a link leads back. */
/** A bot of the world challenged from its profile (mondo.ts): its list as it was then. `fresh`: just asked for, so it is chosen without a click. */
interface Rival { id: string; name: string; leader: string; cards: Record<string, number>; fresh?: boolean }
const rival = (): Rival | null => { const r = keep.get<Rival | null>("rival", null); return r && typeof r.name === "string" && !problems({ id: "", leader: r.leader, cards: r.cards }).length ? r : null; };
/** Takes up a new challenge: against that bot, at the highest level, as it plays in the world. */
const challenged = () => { const r = rival(); if (!r?.fresh) return false; keep.set("rival", { ...r, fresh: false }); choice.theirs = "rival"; choice.level = 4; return true; };
const PART = !!document.body.dataset.part, parts = Number(document.getElementById("bot-parts")?.textContent ?? 1);
const SAID: Record<State, string> = { none: "Le partite restano su questo dispositivo.", wait: "Salvo online…", ok: __CLAUDE__ ? "Le partite finite sono salvate: Claude può rileggerle." : "Le partite sono salvate online: Claude può leggerle.", bad: "Non riesco a salvare online. Le partite restano su questo dispositivo e ci riprovo." };
const cloud = new Cloud<Kept>((s) => { const e = document.querySelector("#cloud"); if (e) e.textContent = SAID[s]; });
const choice = { mine: LEADERS[0]!, theirs: "meta", level: 3, first: "random", list: "", ...keep.get("choice", {}) } as { mine: string; theirs: string; level: number; first: string; list: string };
const shelf = new Shelf(keep.get("lists", []), (all) => keep.set("lists", all));
/** The picture of a card, fetched when first needed; drawn until then. */
const art = pictures(__ART_FILES__, __BUILT_IN_CARD_ART__ as Record<string, string>, (fresh) => { watched?.view.refresh(); if (store.game) battle.render(); for (const i of document.querySelectorAll<HTMLImageElement>("img[data-n]")) if (fresh[i.dataset.n!]) i.src = fresh[i.dataset.n!]!; }, __BUILT_IN_PRINTED_TEXT__ ?? {}), drawn = (k: Kept) => { for (const c of [k.save.config.p1CustomDeck, k.save.config.p2CustomDeck]) if (c) [c.leader, ...Object.keys(c.cards)].forEach(art); };
/** The one list pasted in the page as it was before lists had names. */
if (choice.list) try { const id = newId(); shelf.put({ id, name: shelf.free("La mia lista"), ...read(choice.list), at: "" }); if (choice.mine === "own") choice.mine = id; choice.list = ""; keep.set("choice", choice); } catch { /* it stays in the box, to be corrected */ }

// ---- the bot
const text = (id: string) => document.getElementById(id)!.textContent!, bytes = (b64: string) => { const s = atob(b64.trim()), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const src = URL.createObjectURL(new Blob([__BOT_SOURCE__], { type: "text/javascript" })), bot = new Worker(src); let ready = false, asked = 0;
const waiting = new Map<number, { ok: (r: any) => void; bad: (e: Error) => void; told: (x: number) => void; part: (r: any) => void }>(), ears = new Set<(e: MessageEvent) => void>();
/** The network's numbers: in the page, or in a file beside it when the page is online. */
async function weights(from = "weights", all = Number(text("bot-size") || 0), count = parts): Promise<Uint8Array> {
  if (!__ONLINE__) return bytes(text("bot-weights")); const out = new Uint8Array(all); let n = 0;
  for (let i = 0; i < count; i++) { const r = await fetch(`${from}/${i}.bin`); if (!r.ok || !r.body) throw new Error(`rete non trovata (${r.status})`); for (const s = r.body.getReader(); ; ) { const { done, value } = await s.read(); if (done) break; if (n + value.length > all) throw new Error("file della rete non valido"); out.set(value, n); n += value.length; const b = document.querySelector("#go"); if (b) b.textContent = `Scarico il bot… ${Math.floor((100 * n) / all)}%`; } }
  if (n !== all) throw new Error("scaricamento interrotto"); return out;
}
/** Some decks play with a network of their own (world/nets.json): fetched the first time one of them sits down. Its shape and the cards it knows are those of the common one. */
const netOf = (leader: string, id?: string) => (__ONLINE__ ? Object.entries(__NETS__).find(([, x]) => x.leaders.includes(leader) || (id && x.bots.includes(id)))?.[0] : undefined), fetched = new Map<string, Promise<void>>(), readyNet = new Map<string, () => void>();
const fetchNet = (name: string) => { let p = fetched.get(name); if (!p) { const x = __NETS__[name]; p = x ? new Promise<void>((ok, bad) => { readyNet.set(name, ok); wake(name, () => weights(`nets/${name}`, x.size, x.parts)).catch(bad); }) : Promise.reject(new Error(`rete ${name} non più sul sito`)); fetched.set(name, p); p.catch(() => fetched.delete(name)); } return p; };
async function wake(name?: string, get = () => weights()) {
  const pack = JSON.parse(text("bot-pack")), raw = await get(), wasm = bytes(text("bot-code")), hands = JSON.parse(text("bot-hands") || "null"), n = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1)), ports: MessagePort[] = [];
  for (let i = 0; i < n; i++) { const c = new MessageChannel(); new Worker(src).postMessage({ kind: "helper", wasm, pack, raw, port: c.port1 }, [c.port1]); ports.push(c.port2); }
  bot.postMessage({ kind: "bot", pack: { cards: pack.cards, tensors: pack.tensors, config: pack.config }, ports, hands, name }, ports);
}
bot.onmessage = (e) => {
  if (e.data.ready && e.data.name) return readyNet.get(e.data.name)?.();
  if (e.data.ready) { ready = true; const b = document.querySelector<HTMLButtonElement>("#go"); if (b) { b.disabled = false; b.textContent = "Gioca"; } return; }
  const w = waiting.get(e.data.id); if (!w) { tellMove(e); return; }
  if (e.data.of) return w.told(e.data.done / e.data.of); if (e.data.part) return w.part(e.data.part); waiting.delete(e.data.id); if (e.data.error) w.bad(new Error(e.data.error)); else w.ok(e.data.review);
};
/** The bot's moves one at a time, each with its card and a line saying what it is, so they can be followed. */
let free = 0; const PACE = { immersive: 1400, reduced: 800, competitive: 0 };
function tellMove(e: MessageEvent) {
  const m = e.data.told as { text: string; card: string | null; small: boolean; also?: string[]; by?: string } | null | undefined, wait = Math.max(0, free - performance.now()), hold = PACE[looks.anim];
  setTimeout(() => {
    ears.forEach((f) => f(e)); if (!m || !store.game || over()) return; free = performance.now() + (m.small ? hold / 2 : hold);
    const b = document.querySelector("#said") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "said", role: "status" })); b.innerHTML = `${(m.card ? [m.card, ...(m.also ?? [])] : []).map((n) => `<img src="${assetUrl(n) ?? ""}" alt="">`).join("")}<p><b>${m.by === "planner" ? "Il pianificatore" : FOE}${/^effetto/.test(m.text) ? ":" : ""}</b> ${esc(m.text)}</p>`; b.className = ""; void (b as HTMLElement).offsetWidth; b.className = "on";
  }, wait);
}
const ask = <T>(m: Record<string, unknown>, told: (x: number) => void = () => undefined, part: (r: T) => void = () => undefined) => new Promise<T>((ok, bad) => { const id = -++asked; waiting.set(id, { ok, bad, told, part }); bot.postMessage({ ...m, id }); });
/** What the table talks to in place of a worker of its own: it hands over the moves made so far, never the position. */
const seat = { postMessage: (m: { id: number }) => { if (__CLAUDE__ && now!.match) return void claudeMoves(now!, m.id); const { level, net } = now!, save = store.game!.save(), go = () => bot.postMessage({ kind: "move", id: m.id, save, level, ...(net ? { net } : {}) }); if (net) fetchNet(net).then(go, (e) => ears.forEach((f) => f({ data: { id: m.id, error: String(e?.message ?? e) } } as MessageEvent))); else go(); }, addEventListener: (t: string, f: any) => (t === "message" ? ears.add(f) : bot.addEventListener(t as "error", f)) } as unknown as Worker;

/** Claude's move for the match on the table: asked, waited for, written down, played. */
async function claudeMoves(k: Kept, id: number) {
  const save = store.game!.save(), at = save.actions.length;
  try { const p = await chair!.move({ save, seat: k.me === "p1" ? "p2" : "p1", match: k.match! }); if (!p || now?.id !== k.id || store.game?.save().actions.length !== at) return; now.hands = { ...now.hands, [at]: [p.by, p.ms] }; tellMove({ data: { id, actionId: p.actionId, told: p.told && { ...p.told, by: p.by } } } as MessageEvent); }
  catch (e) { ears.forEach((f) => f({ data: { id, error: String((e as Error)?.message ?? e) } } as MessageEvent)); }
}
/** The line that says Claude is thinking, and after a while what can be done about it. */
function chairMood(m: Mood) {
  let b = document.querySelector<HTMLElement>("#chair"); if (!m.on || !store.game || over()) { b?.remove(); return; }
  if (!b) { b = document.body.appendChild(Object.assign(document.createElement("div"), { id: "chair" })); b.setAttribute("role", "status"); b.innerHTML = `<p></p><div hidden><button type="button" id="chair-call" hidden>Chiama Claude</button><button type="button" id="chair-plan">Fai giocare il pianificatore</button></div>`;
    b.querySelector<HTMLElement>("#chair-plan")!.onclick = () => { b!.querySelector("div")!.hidden = true; b!.dataset.plan = "1"; chair!.planner(); }; const c = b.querySelector<HTMLButtonElement>("#chair-call")!; c.onclick = () => { c.disabled = true; c.textContent = "Chiamato"; chair!.call(b!).catch(() => { c.textContent = "Non riesco: scrivigli in chat"; }); }; void chair!.canCall().then((x) => { c.hidden = !x; }); }
  const s = Math.floor((Date.now() - m.since) / 1000), line = b.dataset.plan ? "Decide il pianificatore…" : !m.linked ? "Claude non è collegato a questa pagina. Aprila da claude.ai, oppure fai giocare il pianificatore." : `Claude sta pensando · ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}${m.late ? ". Puoi aspettare, scrivergli in chat, o lasciare questa mossa al pianificatore." : ""}`;
  const p = b.querySelector("p")!; if (p.textContent !== line) p.textContent = line; const d = b.querySelector("div")!; if (!b.dataset.plan && d.hidden === m.late) d.hidden = !m.late;
}
const chair = __CLAUDE__ ? new ClaudeSeat(ask, chairMood) : null;

// ---- the table
const store: { game: BrowserGameController | null } = { game: null }, detail: CardDetailState = { cardDetailCard: null, cardDetailInstance: null }, battleState = initialBattleState();
const looks = { skin: localStorage.getItem(skin.BOARD_SKIN_KEY) ? skin.resolveBoardSkin("", localStorage) : ("arena" as skin.BoardSkin), theme: skin.resolveArenaTheme(localStorage), don: skin.resolveArenaDonAssign(localStorage), anim: skin.resolveArenaAnimTier(localStorage) }, root = document.documentElement;
function paint() {
  root.dataset.boardSkin = looks.skin; root.dataset.arenaTheme = looks.theme; root.dataset.anim = looks.anim; const c = store.game?.config, me = now?.me ?? "p1", decks = [me, me === "p1" ? "p2" : "p1"].map((p) => c?.[`${p as PlayerId}CustomDeck`]); if (!decks[0] || !decks[1]) return;
  const [a, a2] = leaderColors(decks[0]), [b, b2] = leaderColors(decks[1]); Object.assign(root.dataset, { theme: a, themeSecondary: a2, themeDual: String(a !== a2), oppTheme: b, oppThemeSecondary: b2, oppThemeDual: String(b !== b2) });
}
const over = () => store.game?.activeObservation.phase === "finished";
const ctx: BattleContext = {
  match: store, worker: seat, cardDetail: detail, applyTheme: paint, app,
  boardSkin: () => looks.skin, setBoardSkin: (x) => { looks.skin = x; skin.rememberBoardSkin(localStorage, x); paint(); battle.render(); },
  arenaTheme: () => looks.theme, setArenaTheme: (x) => { looks.theme = x; skin.rememberArenaTheme(localStorage, x); paint(); },
  arenaDonAssign: () => looks.don, setArenaDonAssign: (x) => { looks.don = x; skin.rememberArenaDonAssign(localStorage, x); },
  arenaAnimTier: () => looks.anim, setArenaAnimTier: (x) => { looks.anim = x; skin.rememberArenaAnimTier(localStorage, x); paint(); },
  goHome: () => { if (over()) showReview(now!); else { chair?.leave(); if (now && store.game?.activeObservation.phase === "mulligan") { now.off = true; remember(now); undo = [now]; } store.game = null; showHome(); } }, exitLabel: () => "Analizza la partita", takeSeat: () => undefined,
  onBoardPainted: () => { if (!store.game || !now) return; now.save = store.game.save(); const o = store.game.activeObservation; if (o.phase === "finished") now.result = o.winner === null ? "draw" : o.winner === now.me ? "win" : "loss"; else now.result = null; remember(now); if (now.match) { if (o.phase === "finished") chair!.tell(now.match, "fine", { esito: now.result === "win" ? "vince l'utente" : now.result === "loss" ? "vince Claude" : "pari", chiave: now.id }); else if (o.activePlayer === now.me) chair!.tell(now.match, "utente", { turno: o.turn }); } if (ahead && (ahead.id !== now.id || ahead.at !== now.save.actions.length)) ahead = undefined; wholeSearch(now); handButtons(); },
  renderCardDetailDialog: (p) => renderCardDetailDialog(detail, p), bindCardDetailDialog: (r) => bindCardDetailDialog(detail, r),
};
const battle = createBattleScreen(battleState, ctx);
/** A search shows every card looked at: open-optcg's window has only those that can be taken, so the others join them, dimmed. Only for the person's own searches. */
function wholeSearch(k: Kept) {
  const o = store.game!.activeObservation; if (o.activePlayer !== k.me || !o.legalActions.some((a) => a.type === "resolve-effect" && a.actionId.includes(":search-select:"))) return;
  let e; try { e = rerun({ ...resolveMatchDecks(k.save.config), seed: k.save.config.seed, startingPlayer: k.save.config.startingPlayer }, k.save.actions).at(-1)?.after.pendingEffect as { kind: string; playerId: PlayerId; revealed?: { instanceId: string; cardNumber: string }[] } | undefined; } catch { return; } if (!e?.revealed || e.playerId !== k.me) return;
  const pick = document.querySelector<HTMLElement>(".arena-picker"), can = new Set(o.legalActions.map((a) => a.actionId.split(":search-select:")[1])), rest = e.revealed.filter((c) => !can.has(c.instanceId)); if (!pick || !rest.length || pick.querySelector(".sp-rest")) return;
  let grid = pick.querySelector<HTMLElement>(".arena-pk-grid"); if (!grid) { grid = document.createElement("div"); grid.className = "arena-pk-grid"; (pick.querySelector(".arena-pk-body") ?? pick.querySelector(".arena-pk-shell") ?? pick).prepend(grid); }
  for (const c of rest) { const x = document.createElement("div"), name = `${cardName(c.cardNumber)}: non si può prendere`; x.className = "arena-pk-tile is-dim sp-rest"; x.dataset.card = c.cardNumber; x.title = name; x.setAttribute("role", "img"); x.setAttribute("aria-label", name); x.innerHTML = `<span class="arena-pk-art"><span class="arena-pk-img" style="background-image:url('${art(c.cardNumber)}')"></span></span>`; grid.append(x); }
}
/** A match with a card changed by hand, or a turn played again, is a trial: it stays in the list, but it does not count in the results. */
const tried = (k: Kept) => k.retry !== undefined || !!k.redone || !!k.save.config.recordedShuffles;
/** Where the match was before going back to the start of a turn, until a new move is made: `at` moves are left, `from` is what "Torna avanti" puts back. */
let ahead: { id: string; at: number; from: Kept[] } | undefined;
/** How many moves lead to the start of each turn of the person's, those before now only: from the start of a turn, the last is the turn before. */
function turnStarts(k: Kept): number[] {
  const c = k.save.config, moves = rerun({ ...resolveMatchDecks(c), seed: c.seed, startingPlayer: c.startingPlayer }, k.save.actions), first = new Map<number, number>();
  for (const m of moves) if (m.before.phase !== "mulligan" && m.before.turnPlayerId === k.me && m.before.activePlayer === k.me && !first.has(m.before.turn)) first.set(m.before.turn, m.index);
  return [...first.values()];
}
/** The first of them, once known: there is nothing to go back to before it. */ let opening: { id: string; at: number } | undefined;
/** Back to the start of the turn, in the same match. The deck keeps its order: the same moves draw the same cards. */
function redoTurn() {
  const k = structuredClone(now!), at = turnStarts(k).at(-1); if (at === undefined) return; document.querySelector("#said")?.remove();
  const from = [...(ahead?.from ?? []), k]; ahead = { id: k.id, at, from }; sit({ ...k, save: { ...k.save, actions: k.save.actions.slice(0, at) }, result: null, redone: true, rev: (k.rev ?? 0) + 1 });
}
function goForward() { const from = [...(ahead?.from ?? [])], k = from.pop(); if (!k) return; ahead = from.length ? { id: k.id, at: k.save.actions.length, from } : undefined; sit({ ...k, rev: (now?.rev ?? 0) + 1 }); }
/** The buttons beside the hand (on a phone, on top of the opened hand) while the person has something to choose. */
function handButtons() {
  if (now?.match) return; // against Claude there is no going back
  if (!now || over() || store.game!.activeObservation.activePlayer !== now.me) return; const o = store.game!.observe(now.me), k = now, n = k.save.actions.length; if (opening?.id !== k.id && o.phase !== "mulligan") { const at = turnStarts(k)[0]; opening = at === undefined ? undefined : { id: k.id, at }; }
  const list: [string, string, string, () => void][] = [...(o.self.hand.length ? [["sp-swap", "Cambia carta", "Metti un'altra carta al posto di una in mano", swapWindow] as [string, string, string, () => void]] : []), ...(opening?.id === k.id && n > opening.at ? [["sp-redo", "Rifai il turno", "Torna all'inizio del tuo ultimo turno. Se ci sei già, a quello prima", redoTurn] as [string, string, string, () => void]] : []), ...(ahead ? [["sp-ahead", "Torna avanti", "Rimetti la partita com'era prima di tornare indietro", goForward] as [string, string, string, () => void]] : [])];
  for (const at of [document.querySelector(".arena-hand-header"), document.querySelector(".hand-sheet[aria-label='Your hand'] > header")]) {
    if (!at || at.querySelector(".sp-tools") || !list.length) continue; const box = at.appendChild(Object.assign(document.createElement("span"), { className: "sp-tools" }));
    for (const [cls, text, title, go] of list) { const b = document.createElement("button"); b.type = "button"; b.className = `sp-tool ${cls}`; b.textContent = text; b.title = title; b.onclick = (e) => { e.stopPropagation(); go(); }; box.append(b); }
  }
}
/** Chooses a card of the hand and what to put in its place. It stays open, so that several can be changed. */
function swapWindow() {
  document.querySelector("#swap")?.remove(); const box = document.body.appendChild(Object.assign(document.createElement("dialog"), { id: "swap", className: "sp-swaps" })); let from: string | undefined, line = "", wrong = false;
  box.setAttribute("aria-labelledby", "swap-title"); box.onclose = () => box.remove(); box.onclick = (e) => { if (e.target === box) box.close(); }; box.onkeydown = (e) => e.stopPropagation(); /* the table has keys of its own */
  const draw = (focus?: string) => {
    const k = now!, hand = store.game!.observe(k.me).self.hand, left = unseen(k.save, k.me), out = hand.find((c) => c.instanceId === from), y = box.scrollTop;
    const card = (n: string, attr: string, small: string, on: boolean, off = false) => `<button type="button" class="sp-pic" ${attr} ${on ? `aria-pressed="true"` : ""} ${off ? "disabled" : ""} aria-label="${esc(`${cardName(n)}${small ? `, ${small}` : ""}`)}"><img src="${art(n)}" data-n="${n}" alt=""><span>${esc(cardName(n))}</span>${small ? `<small>${small}</small>` : ""}</button>`;
    box.innerHTML = `<header><h2 id="swap-title">Cambia una carta in mano</h2><button type="button" id="swap-end">Fatto</button></header>
      <h3>Togli dalla mano</h3><div class="sp-pics">${hand.map((c) => card(c.cardNumber, `data-out="${c.instanceId}"`, "", c.instanceId === from)).join("")}</div>
      <p role="status" class="${wrong ? "bad" : ""}">${line || "Il resto della partita non cambia, e il bot non lo sa. La partita diventa una prova: non conta nei risultati."}</p>
      <h3>${out ? `Metti al posto di ${esc(cardName(out.cardNumber))}` : "Metti al suo posto"}</h3><div class="sp-pics">${sorted(left.keys()).map((n) => { const x = left.get(n)!; return card(n, `data-in="${n}"`, x === 0 ? "finite" : x === 1 ? "1 rimasta" : `${x} rimaste`, false, !out || !x || n === out.cardNumber); }).join("")}</div>`;
    box.scrollTop = y; box.querySelector<HTMLElement>("#swap-end")!.onclick = () => box.close();
    box.querySelectorAll<HTMLElement>("[data-out]").forEach((b) => (b.onclick = () => { from = from === b.dataset.out ? undefined : b.dataset.out; line = ""; wrong = false; draw(`[data-out="${b.dataset.out}"]`); }));
    box.querySelectorAll<HTMLElement>("[data-in]").forEach((b) => (b.onclick = () => {
      const n = b.dataset.in!, was = cardName(out!.cardNumber); wrong = false;
      try { const m = swapCard(k.save, k.me, from!, n); sit({ ...k, save: { ...k.save, ...m }, swaps: (k.swaps ?? 0) + 1 }); line = `Al posto di ${esc(was)} ora hai ${esc(cardName(n))}.`; from = undefined; draw("#swap-end"); }
      catch (e) { wrong = true; line = `Non posso mettere ${esc(cardName(n))} al posto di ${esc(was)}: ${esc(e instanceof Error ? e.message : String(e))}.`; draw(`[data-in="${n}"]`); }
    }));
    if (focus) box.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  };
  draw(); box.showModal();
}
const shown = (k: Kept) => !__CLAUDE__ || (!!k.result && !k.off);
function remember(k: Kept) { const i = games.findIndex((g) => g.id === k.id); if (i < 0) games.unshift(k); else games[i] = k; keep.set("games", games); if (shown(k)) cloud.save(k); /* against Claude nothing is written online before the end: it could read it */ }
function sit(k: Kept, upTo = k.save.actions.length) {
  chair?.leave();  undo = [];   drawn(k); const g = new BrowserGameController(k.save.config); for (const a of k.save.actions.slice(0, upTo)) g.act(a); now = k; store.game = g;
  const fresh = initialBattleState(); Object.assign(battleState, fresh, { agentSession: battleState.agentSession + 1, workerSequence: battleState.workerSequence + 1, llmDebugRecords: battleState.llmDebugRecords }); detail.cardDetailCard = detail.cardDetailInstance = null; paint(); battle.render(); scrollTo(0, 0);
}

// ---- before the match
const pickBy = (w: [string, number][]) => { let z = Math.random() * w.reduce((a, x) => a + x[1], 0); for (const [k, v] of w) if ((z -= v) <= 0) return k; return w[0]![0]; };
const label = (l: string) => `${cardName(l)} · ${l}`;
function start() {
  const own = shelf.get(choice.mine), leader = own?.leader ?? choice.mine, mine: DeckManifest = { id: "CUSTOM-ME", leader, cards: { ...(own?.cards ?? base(leader)) } }, bad = problems(mine); note = bad.join(" "); if (bad.length) return showHome();
  const it = choice.theirs === "rival" ? rival() : null; if (choice.theirs === "rival" && !it) choice.theirs = "meta"; const l = it ? it.leader : choice.theirs === "meta" ? pickBy(LEADERS.map((x) => [x, __SHARE__[x] ?? 0.02])) : choice.theirs, f = it ? [] : FIELD[l]!, at = it ? 0 : Number(pickBy(f.map(([n], i) => [String(i), n])));
  const seed = [...crypto.getRandomValues(new Uint32Array(2))].map((x) => x.toString(16)).join(""), config: MatchConfig = { p1Deck: "CUSTOM-ME", p2Deck: "CUSTOM-BOT", p1CustomDeck: mine, p2CustomDeck: { id: "CUSTOM-BOT", leader: l, cards: it ? it.cards : FIXED[l] ?? f[at]![1] }, p1Controller: "human", p2Controller: "scorer", seed, startingPlayer: choice.first === "me" ? "p1" : choice.first === "bot" ? "p2" : Math.random() < 0.5 ? "p1" : "p2" };
  keep.set("choice", choice); sit({ id: seed, at: new Date().toISOString(), save: { version: 1, config, actions: [] }, me: "p1", level: __CLAUDE__ ? 4 : choice.level, bot: __CLAUDE__ ? "Claude" : __BOT__.name, result: null, ...(__CLAUDE__ ? { match: [...crypto.getRandomValues(new Uint32Array(2))].map((x) => x.toString(36)).join("") } : {}), ...(own ? { deck: own.name } : {}), ...(it ? { rival: it.name } : {}), ...(netOf(l, it?.id) ? { net: netOf(l, it?.id)! } : {}) });
}
/** Share of wins with its 95% interval (Wilson). */
function rate(w: number, n: number): string { if (!n) return "–"; const p = w / n, z = 1.96, d = 1 + (z * z) / n, c = (p + (z * z) / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d; return `${Math.round(100 * p)}% <small>fra ${Math.round(100 * (c - h))} e ${Math.round(100 * (c + h))}</small>`; }
/** Against whom: the level, or Claude, with how many moves the planner made for it. */
const rank = (k: Kept, long = false) => { if (!k.match) return `${long ? "livello " : ""}${LEVELS[k.level - 1]}`; const n = Object.values(k.hands ?? {}).filter(([x]) => x === "planner").length; return `contro Claude${n ? `, ${n} ${n === 1 ? "mossa" : "mosse"} del pianificatore` : ""}`; };
/** The two decks of a match, with the name of the person's list. */
const sides = (k: Kept) => `${esc(cardName(k.save.config.p1CustomDeck!.leader))}${k.deck ? ` <small>(${esc(k.deck)})</small>` : ""} contro ${k.rival ? `${esc(k.rival)}, ` : ""}${esc(cardName(k.save.config.p2CustomDeck!.leader))}`;
const desk: Desk = {
  app, shelf, esc, art, draft: (d) => keep.set("draft", d), home: () => showHome(), dropped: (d) => { if (choice.mine === d.id) choice.mine = d.leader; keep.set("choice", choice); showHome(); },
  saved: (d, play) => { choice.mine = d.id; keep.set("choice", choice); note = ""; if (play && ready) start(); else showHome(); },
};
function editChosen() { note = ""; const own = shelf.get(choice.mine); edit(desk, own ?? { id: newId(), name: shelf.free(`${cardName(choice.mine)} modificata`), leader: choice.mine, cards: base(choice.mine), at: "" }); }
function showHome() {
  challenged(); const foe = rival(); if (choice.theirs === "rival" && !foe) choice.theirs = "meta"; if (!ALL.includes(choice.mine) && !shelf.get(choice.mine)) choice.mine = LEADERS[0]!; const draft = keep.get<MyDeck | null>("draft", null);
  document.querySelector("#said")?.remove(); chair?.leave(); store.game = null; now = undefined; const real = games.filter((g) => !tried(g) && g.result), open = games.filter((g) => !g.result && !g.off && g.save.actions.length);
  const named = (ls: string[]) => ls.map((l) => [label(l), l] as const).sort((a, b) => a[0].localeCompare(b[0], "it")).map(([, l]) => l), rest = ALL.filter((l) => !LEADERS.includes(l));
  const groups = (on: string) => ([["I più giocati nei tornei", LEADERS], ["Tutti gli altri Leader", named(rest.filter((l) => !BUILT.has(l)))], ["Senza liste da torneo: mazzo provvisorio", named(rest.filter((l) => BUILT.has(l)))]] as const).map(([t, ls]) => `<optgroup label="${t}">${ls.map((l) => `<option value="${l}" ${l === on ? "selected" : ""}>${esc(label(l))}</option>`).join("")}</optgroup>`).join("");
  const leaders = (id: string, on: string, extra: string) => `<select id="${id}">${extra}${groups(on)}</select>`;
  app.innerHTML = `<main class="sp">${PART ? `<p><a class="sp-home" href="#">Torna al Mondo dei bot</a></p>` : ""}<header>${__CLAUDE__ ? `<h1>Contro Claude</h1><p>Dall'altra parte c'è Claude, che decide ogni mossa dalla chat. Vede solo quello che vedresti tu al suo posto. Tieni la chat aperta: è da lì che gioca.</p>` : `<h1>Sparring</h1><p>Contro un bot che vede solo quello che vedresti tu al suo posto. Non conosce la tua lista: la deduce dalle carte che giochi.</p>`}${__ONLINE__ ? `<p id="cloud" role="status">${SAID[cloud.state]}</p>` : ""}</header>
  <form class="sp-card" id="setup">
    <div class="sp-pick"><label>Il tuo mazzo <select id="mine">${shelf.lists.length ? `<optgroup label="Le mie liste">${shelf.lists.map((d) => `<option value="${d.id}" ${d.id === choice.mine ? "selected" : ""}>${esc(d.name)} · ${esc(cardName(d.leader))}</option>`).join("")}</optgroup>` : ""}${groups(choice.mine)}</select></label><button type="button" id="edit">Modifica lista</button><button type="button" id="paste" aria-expanded="${!!choice.list}" aria-controls="own">Incolla una lista</button></div>
    ${draft ? `<div class="sp-draft"><p>Hai una modifica non salvata: <b>${esc(draft.name || cardName(draft.leader))}</b>.</p><div class="sp-two"><button type="button" id="resume">Riprendi</button><button type="button" id="forget">Scarta</button></div></div>` : ""}
    <div id="own" ${choice.list ? "" : "hidden"}><label>La tua lista, una carta per riga, Leader compreso <textarea id="list" rows="8" spellcheck="false" placeholder="1xOP09-042&#10;4xOP09-051">${esc(choice.list)}</textarea></label><button type="button" id="import">Importa</button></div>
    <label>Mazzo ${ofFoe} ${leaders("theirs", choice.theirs, `<option value="meta" ${choice.theirs === "meta" ? "selected" : ""}>A sorpresa, come nei tornei</option>${foe ? `<option value="rival" ${choice.theirs === "rival" ? "selected" : ""}>${esc(foe.name)}, bot del mondo · ${esc(cardName(foe.leader))}</option>` : ""}`)}</label>
    ${__CLAUDE__ ? "" : `<fieldset><legend>Livello</legend><div class="sp-levels">${LEVELS.map((x, i) => `<label><input type="radio" name="level" value="${i + 1}" ${choice.level === i + 1 ? "checked" : ""}><span>${x}</span></label>`).join("")}</div><p id="tell">${TELL[choice.level - 1]} ${esc(__BOT__.levels[choice.level - 1] ?? "")}</p></fieldset>`}
    <label>Comincia <select id="first">${[["random", "A caso"], ["me", "Io"], ["bot", FOE]].map(([v, t]) => `<option value="${v}" ${choice.first === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    ${note ? `<p class="sp-bad" role="alert">${esc(note)}</p>` : ""}<button class="sp-go" id="go" ${ready ? "" : "disabled"}>${ready ? "Gioca" : note.startsWith("Il bot non si") ? "Il bot non si è caricato" : "Sveglio il bot…"}</button></form>
  ${real.length ? `<section class="sp-card"><h2>Come vai</h2><table><thead><tr><th>Livello</th><th>Partite</th><th>Vinte da te</th></tr></thead><tbody>${[...LEVELS, "Claude"].map((x, i) => { const g = real.filter((k) => (k.match ? i === 4 : k.level === i + 1)); return g.length ? `<tr><td>${x}</td><td>${g.length}</td><td>${rate(g.filter((k) => k.result === "win").length, g.length)}</td></tr>` : ""; }).join("")}</tbody></table></section>` : ""}
  ${games.length ? `<section class="sp-card"><h2>Partite</h2>${undo.length ? `<p class="sp-undo" role="status">${undo.length === 1 ? "Partita annullata." : `${undo.length} partite annullate.`} <button type="button" id="undo">Ripristina</button></p>` : ""}${open.length > 1 ? `<p><button type="button" id="alloff">Annulla tutte le ${open.length} partite in corso</button></p>` : ""}<ul class="sp-games">${[...open, ...games.filter((g) => g.result)].slice(0, 40).map((g) => { return `<li><span class="sp-res ${g.result ?? "open"}">${g.result ? { win: "Vinta", loss: "Persa", draw: "Pari" }[g.result] : "In corso"}</span><span>${sides(g)} <small>${rank(g)}, ${new Date(g.at).toLocaleDateString("it-IT", { day: "numeric", month: "short" })}${g.retry !== undefined ? ", ritentata" : ""}${g.save.config.recordedShuffles ? ", carte cambiate" : ""}${g.redone ? ", turno rifatto" : ""}</small></span><span class="sp-two">${g.result ? `<button type="button" data-watch="${g.id}">Rivedi</button>` : ""}<button type="button" data-open="${g.id}">${g.result ? "Analizza" : "Riprendi"}</button>${g.result ? `<button type="button" data-hand="${g.id}">Mani e ricerche</button>` : `<button type="button" data-off="${g.id}">Annulla</button>`}</span></li>`; }).join("")}</ul>${__ONLINE__ ? "" : `<button type="button" id="save">Scarica tutte le partite</button>`}</section>` : ""}
  <section class="sp-card" ${__CLAUDE__ ? "hidden" : ""}><h2>Hai partite salvate altrove?</h2><p>Carica il file scaricato da un'altra copia di questa pagina: le ritrovi nell'elenco, con la mano del bot.</p><input type="file" id="load" accept=".json,application/json" aria-label="File delle partite"></section>
  <footer>Motore e tavolo: open-optcg, © 2026 daavoo, licenza MIT, con le nostre correzioni alle regole.</footer></main>`;
  $("#mine").onchange = (e) => { choice.mine = (e.target as HTMLSelectElement).value; }; $("#edit").onclick = editChosen; $("#paste").onclick = () => { const o = $("#own"); o.hidden = !o.hidden; $("#paste").setAttribute("aria-expanded", String(!o.hidden)); if (!o.hidden) $("#list").focus(); };
  $("#import").onclick = () => { try { const x = read(choice.list), d = { id: newId(), name: shelf.free(`${cardName(x.leader)} importata`), ...x, at: "" }; choice.list = ""; note = ""; keep.set("choice", choice); keep.set("draft", d); edit(desk, d, true); } catch (e) { note = e instanceof Error ? e.message : String(e); showHome(); } };
  if (draft) { $("#resume").onclick = () => edit(desk, draft, true); $("#forget").onclick = () => { keep.set("draft", null); showHome(); }; }
  $("#theirs").onchange = (e) => { choice.theirs = (e.target as HTMLSelectElement).value; }; $("#first").onchange = (e) => { choice.first = (e.target as HTMLSelectElement).value; }; $("#list").oninput = (e) => { choice.list = (e.target as HTMLTextAreaElement).value; };
  document.querySelectorAll<HTMLInputElement>("[name=level]").forEach((r) => (r.onchange = () => { choice.level = Number(r.value); $("#tell").textContent = `${TELL[choice.level - 1]} ${__BOT__.levels[choice.level - 1] ?? ""}`; }));
  $("#setup").onsubmit = (e) => { e.preventDefault(); start(); }; document.querySelectorAll<HTMLElement>("[data-open]").forEach((b) => (b.onclick = () => { const g = games.find((x) => x.id === b.dataset.open)!; if (g.result) showReview(g); else sit(g); }));
  const callOff = (x: Kept[]) => { for (const g of x) { g.off = true; remember(g); } undo = x; const y = scrollY; showHome(); scrollTo(0, y); document.querySelector<HTMLElement>("#undo")?.focus({ preventScroll: true }); };
  document.querySelectorAll<HTMLElement>("[data-off]").forEach((b) => (b.onclick = () => callOff(games.filter((g) => g.id === b.dataset.off)))); const all = document.querySelector<HTMLElement>("#alloff"), back = document.querySelector<HTMLElement>("#undo"); if (all) all.onclick = () => callOff(open);
  if (back) back.onclick = () => { for (const g of undo) { g.off = false; remember(g); } undo = []; const y = scrollY; showHome(); scrollTo(0, y); };
  document.querySelectorAll<HTMLElement>("[data-watch]").forEach((b) => (b.onclick = () => showReplay(games.find((x) => x.id === b.dataset.watch)!)));
  document.querySelectorAll<HTMLElement>("[data-hand]").forEach((b) => (b.onclick = () => showHand(games.find((x) => x.id === b.dataset.hand)!)));
  $("#load").onchange = async (e) => {
    try { const f = (e.target as HTMLInputElement).files![0]!, d = JSON.parse(await f.text()); if (d.kind !== "optcg-lab sparring" || !Array.isArray(d.games)) throw new Error("questo file non contiene partite di sparring"); const known = new Set(games.map((g) => g.id)); games = [...games, ...(d.games as Kept[]).filter((g) => !known.has(g.id))].sort((a, b) => (a.at < b.at ? 1 : -1)); keep.set("games", games); games.forEach((g) => cloud.save(g, true)); note = ""; }
    catch (x) { note = `Non riesco a leggere il file: ${x instanceof Error ? x.message : String(x)}`; } showHome();
  };
  const s = document.querySelector<HTMLElement>("#save"); if (s) s.onclick = () => downloadText(`sparring-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ kind: "optcg-lab sparring", version: 1, games }));
}

// ---- after the match
let watched: { id: string; view: Viewer } | null = null;
/** The mistakes found so far, the person's and the bot's, as the replay marks them. */
const marksOf = (k: Kept): Mark[] => ([[good(k.report) ? k.report : undefined, k.me], [good(k.theirs) ? k.theirs : undefined, k.me === "p1" ? "p2" : "p1"]] as const).flatMap(([r, seat]) => (r?.mistakes ?? []).map((m) => ({ move: m.index, seat, played: m.played, best: m.best, why: m.why, before: m.before, after: m.after })));
/** The match again on the table, with both hands open. Only for a match that is over, and only if the engine ends it as it was recorded. */
function showReplay(k: Kept, at?: number) {
  if (!k.result || k.off) return showHome(); document.querySelector("#said")?.remove(); store.game = null; now = undefined; drawn(k); const c = k.save.config;
  app.innerHTML = `<main class="sp-watch"><header><h1>${{ win: "Hai vinto", loss: "Hai perso", draw: "Pari" }[k.result]}</h1><p>${sides(k)}, ${rank(k, true)}</p><nav><button type="button" id="home">Torna all'inizio</button><button type="button" id="errors">${k.report ? "I tuoi errori" : "Cerca i tuoi errori"}</button><button type="button" id="hand">Mani e ricerche</button></nav></header><div id="show"></div><dialog id="big"><img alt=""><button type="button">Chiudi</button></dialog></main>`; scrollTo(0, 0);
  const leave = (f: () => void) => () => { watched?.view.destroy(); watched = null; f(); }, big = $<HTMLDialogElement>("#app #big"); $("#home").onclick = leave(showHome); $("#errors").onclick = leave(() => void showReview(k)); $("#hand").onclick = leave(() => void showHand(k)); big.querySelector("button")!.onclick = () => big.close(); big.onclick = (e) => { if (e.target === big) big.close(); };
  let t: Tale; try { t = tale(rerun({ ...resolveMatchDecks(c), seed: c.seed, ...(c.seedMode ? { seedMode: c.seedMode } : {}), startingPlayer: c.startingPlayer, ...(c.timeLimit ? { timeLimit: c.timeLimit } : {}) } as any, k.save.actions)); if (t.end.phase !== "finished" || (t.winner === null ? "draw" : t.winner === k.me ? "win" : "loss") !== k.result) throw new Error("rigiocata, non finisce come è stata salvata"); }
  catch (e) { $("#show").innerHTML = `<p class="sp-bad" role="alert">Non riesco a rigiocare la partita: ${esc(e instanceof Error ? e.message : String(e))}</p>`; return; }
  const you = { name: "Tu", you: true }, it = { name: k.match ? "Claude" : "Il bot" }, view = mountViewer($("#show"), { tale: t, cast: k.me === "p1" ? { p1: you, p2: it } : { p1: it, p2: you }, low: k.me, art: (n) => assetUrl(n) ?? art(n), open: (n) => { const i = big.querySelector("img")!; i.src = assetUrl(n) ?? art(n); i.alt = cardName(n); big.showModal(); }, marks: marksOf(k), retry: (m) => leave(() => retry(k, m))(), ...(at === undefined ? {} : { at }) });
  watched = { id: k.id, view }; Object.assign(window, { replay: { tale: t, view } }); // for the tests
}
addEventListener("hashchange", () => { if (PART && location.hash !== "#sparring") watched?.view.stop(); if (PART && location.hash === "#sparring" && rival()?.fresh) { watched?.view.stop(); showHome(); } /* the match on the table is kept in the list */ });
function retry(k: Kept, index: number) { sit({ id: `${k.id}~${Date.now().toString(36)}`, at: new Date().toISOString(), save: k.save, me: k.me, level: k.level, bot: __BOT__.name, result: null, retry: index, ...(k.net ? { net: k.net } : {}), ...(k.deck ? { deck: k.deck } : {}), ...(k.rival ? { rival: k.rival } : {}) }, index); }
async function showReview(k: Kept) {
  document.querySelector("#said")?.remove(); store.game = null; const head = `<header><h1>${{ win: "Hai vinto", loss: "Hai perso", draw: "Pari" }[k.result ?? "draw"]}</h1><p>${sides(k)}, ${rank(k, true)}.</p></header>`;
  const page = (x: string) => { app.innerHTML = `<main class="sp" data-review="${esc(k.id)}">${head}${x}<p><button type="button" id="home">Torna all'inizio</button></p></main>`; $("#home").onclick = showHome; scrollTo(0, 0); };
  const pc = (x: number) => `${Math.round(100 * x)}%`, pt = (x: number) => (100 * x).toFixed(1).replace(".", ","), SOON: Record<Stage, string> = { careful: "Sto ancora riguardando le altre scelte: l'elenco può cambiare.", far: "Rigioco gli errori più grossi fino a fine partita. Quelli che non reggono spariscono da qui.", hands: "Sto giocando la tua mano iniziale fino in fondo: se il mulligan era sbagliato, comparirà qui tra un minuto o due." };
  /** How far a verdict can be trusted, in words. */
  const trust = (m: Mistake) => !m.far ? `Costo stimato: ${pt(m.cost)} punti (±${pt(m.margin)}). ${m.phase === "mulligan" ? "" : "Guardati solo i tre turni dopo."}` : m.far.cost > m.far.margin ? `Regge anche giocando fino a fine partita: ${pt(m.far.cost)} punti (±${pt(m.far.margin)}).` : `Da prendere con cautela: a tre turni costa ${pt(m.cost)} punti (±${pt(m.margin)}), ma a fine partita la differenza può essere fortuna.`;
  const one = (m: Mistake) => `<li class="sp-card sp-miss"><p class="sp-turn">Turno ${m.turn}</p><div class="sp-swing" role="img" aria-label="Da ${pc(m.before)} a ${pc(m.after)}"><b>${pc(m.before)}</b><span class="sp-track"><i style="left:${100 * m.after}%;width:${100 * m.cost}%"></i></span><b>${pc(m.after)}</b></div><p><span class="sp-key">Hai scelto di</span> ${esc(m.played)}</p><p><span class="sp-key">Sembra meglio</span> ${esc(m.best)}${m.rest === "own" ? ", e poi il turno come l'hai giocato" : m.rest === "net" ? ", con un seguito diverso dal tuo" : ""}</p><p>${esc(m.why)}</p><p class="sp-key">${trust(m)}</p><p class="sp-two"><button type="button" data-see="${m.index}">Guarda sul tavolo</button><button type="button" data-retry="${m.index}">Riprova da qui</button></p></li>`;
  const draw = (r: Report) => {
    const { mistakes, choices, stage } = r, n = Math.min(3, mistakes.length), first = !document.querySelector(".sp-verdict"), y = scrollY, open = [...document.querySelectorAll("details")].map((d) => d.open);
    page(`<div class="sp-verdict"></div>${stage ? `<p id="more" role="status">${SOON[stage]}</p>` : ""}${mistakes.length ? `<h2>${n === 1 ? "La scelta che ti è costata di più" : `Le ${n} scelte che ti sono costate di più`}</h2><p>Confronto il turno che hai giocato con altri turni interi. Le percentuali sono stime, non certezze: le partite di prova le gioca il bot da entrambe le parti, e il bot pianifica male la curva. Se avevi un piano su più turni, può non averlo visto.</p><ol class="sp-list">${mistakes.slice(0, 3).map(one).join("")}</ol>` : stage ? "" : `<section class="sp-card"><h2>Nessun errore chiaro</h2><p>Dove il bot avrebbe scelto diversamente, la differenza è troppo piccola o non regge guardando più avanti.</p></section>`}
      ${mistakes.length > 3 ? `<details class="sp-card"><summary>Altre ${mistakes.length - 3} possibili imprecisioni</summary><ul class="sp-games">${mistakes.slice(3).map((m) => `<li><span>Turno ${m.turn}</span><span>${esc(m.played)}: forse meglio ${esc(m.best)} <small>−${pt(m.cost)} punti (±${pt(m.margin)})</small></span><button type="button" data-retry="${m.index}">Riprova</button></li>`).join("")}</ul></details>` : ""}
      <details class="sp-card" id="all"><summary>Tutte le tue decisioni (${choices.length})</summary><ul class="sp-games">${choices.map((c) => `<li><span>Turno ${c.turn}</span><span>${esc(c.text)}</span><button type="button" data-retry="${c.index}">Riprova</button></li>`).join("")}</ul></details><p class="sp-two"><button type="button" id="watch">Rivedi la partita</button><button type="button" id="hand">Guarda la mano ${ofFoe} e le ricerche</button></p>`); $("#hand").onclick = () => showHand(k); $("#watch").onclick = () => showReplay(k);
    document.querySelectorAll<HTMLElement>("[data-see]").forEach((b) => (b.onclick = () => showReplay(k, Number(b.dataset.see))));
    document.querySelectorAll<HTMLElement>("[data-retry]").forEach((b) => (b.onclick = () => retry(k, Number(b.dataset.retry))));
    if (!first) { const now = [...document.querySelectorAll("details")]; if (now.length === open.length) now.forEach((d, i) => (d.open = open[i]!)); else now.at(-1)!.open = open.at(-1) ?? false; scrollTo(0, y); }
  };
  if (good(k.report)) return draw(k.report!);
  // The page may be left and opened again while the analysis goes on: it is not started twice, and it only draws where its own match is being read.
  const id = k.id, here = () => document.querySelector<HTMLElement>("main[data-review]")?.dataset.review === id, busy = going.get(id);
  if (busy?.part) return draw(busy.part);
  page(`<section class="sp-card"><h2>Riguardo le tue scelte</h2><progress id="bar" max="1" value="${busy?.bar ?? 0}"></progress><p>Provo turni alternativi in decine di situazioni possibili, sapendo solo quello che sapevi tu.${k.report ? " Questa partita aveva un'analisi fatta col metodo vecchio, che non teneva conto del tuo turno intero: la rifaccio." : ""}</p></section><p class="sp-two"><button type="button" id="watch">Rivedi la partita</button><button type="button" id="hand">Guarda la mano ${ofFoe} e le ricerche</button></p>`); $("#hand").onclick = () => showHand(k); $("#watch").onclick = () => showReplay(k); if (busy) return;
  const mine: { part?: Report | undefined; bar: number } = { bar: 0 }; going.set(id, mine);
  try { aside(k, "report", await ask<Report>({ kind: "review", save: k.save, seat: k.me }, (x) => { mine.bar = x; const b = here() ? document.querySelector<HTMLProgressElement>("#bar") : null; if (b) b.value = x; }, (r) => { mine.part = mine.part || r.mistakes.length || r.stage === "hands" ? r : undefined; if (here() && mine.part) draw(r); })); remember(k); if (watched?.id === k.id) watched.view.mark(marksOf(k)); if (here()) draw(k.report!); }
  catch (e) { if (here()) page(`<p class="sp-bad" role="alert">L'analisi si è fermata: ${esc(String(e instanceof Error ? e.message : e))}</p>`); } finally { going.delete(id); }
}
/** The match again from the other side: what the bot held each time it chose. Only for a finished match. */
async function showHand(k: Kept) {
  drawn(k); store.game = null; const seat: PlayerId = k.me === "p1" ? "p2" : "p1", c = k.save.config, theirs = c[`${seat}CustomDeck`]!.leader, page = (x: string) => { app.innerHTML = `<main class="sp"><header><h1>La mano ${ofFoe}</h1><p>${esc(cardName(theirs))}, ${rank(k, true)}. Ogni scelta ${ofFoe} con le carte che aveva in mano in quel momento. A ogni ricerca, tua o sua, vedi tutte le carte guardate. Tocca una carta per leggerla.</p></header>${x}<p><button type="button" id="home">Torna all'inizio</button></p><dialog id="big"><img alt=""><button type="button">Chiudi</button></dialog></main>`; $("#home").onclick = showHome; scrollTo(0, 0); };
  let steps: Step[]; try { steps = await ask<Step[]>({ kind: "hands", save: k.save, seat }); } catch (e) { return page(`<p class="sp-bad" role="alert">Non riesco a ricostruire la partita: ${esc(String(e instanceof Error ? e.message : e))}</p>`); }
  const card = (n: string) => `<button type="button" class="sp-c" data-card="${n}" aria-label="${esc(cardName(n))}"><img src="${assetUrl(n) ?? ""}" alt="${esc(cardName(n))}"></button>`, turns = [...new Set(steps.map((s) => s.turn))]; let last = "";
  const search = (l: Look | null) => { if (!l) return ""; const can = [...l.can], took = [...l.took], use = (a: string[], n: string) => { const i = a.indexOf(n); if (i >= 0) a.splice(i, 1); return i >= 0; };
    return `<div class="sp-look"><p>${esc(cardName(l.source))}, carte guardate:</p><div class="sp-hand">${l.cards.map((n) => { const t = use(took, n), c = use(can, n) || t; return `<figure class="${t ? "took" : c ? "can" : "not"}">${card(n)}<figcaption>${t ? "Presa" : c ? "Poteva" : "Non valida"}</figcaption></figure>`; }).join("")}</div></div>`; };
  const line = (s: Step) => { if (!s.bot) return `<li class="sp-you"><span class="sp-key">Tu:</span> ${esc(s.text)}${search(s.look)}</li>`; const h = [...s.hand].sort().join(), same = h === last; last = h; return `<li id="m${s.index}">${same ? "" : `<div class="sp-hand">${s.hand.length ? s.hand.map(card).join("") : "<span>Mano vuota</span>"}</div>`}<p><b>${__CLAUDE__ ? "Claude" : "Bot"}:</b> ${esc(s.text)} <small>${s.don} DON!! attivi, Vite ${s.life[0]} a ${s.life[1]}</small></p>${search(s.look)}</li>`; };
  page(`<section class="sp-card" id="slips"></section>${turns.map((t) => { last = ""; return `<details class="sp-card" ${turns.length < 4 || t === turns.at(-1) ? "open" : ""}><summary>Turno ${t}</summary><ol class="sp-tale">${steps.filter((s) => s.turn === t).map(line).join("")}</ol></details>`; }).join("")}`);
  const big = $<HTMLDialogElement>("#app #big"); big.querySelector("button")!.onclick = () => big.close(); document.querySelectorAll<HTMLElement>("[data-card]").forEach((b) => (b.onclick = () => { big.querySelector("img")!.src = assetUrl(b.dataset.card!) ?? ""; big.showModal(); }));
  const slips = $("#slips"), here = () => document.contains(slips), pc = (x: number) => `${Math.round(100 * x)}%`;
  let part: Report | undefined; const show = () => { const m = (part ?? k.theirs!).mistakes; slips.innerHTML = `<h2>${m.length ? "Le mosse che il bot cambierebbe" : "Il bot rifarebbe tutto"}</h2><p>Lo giudica il bot stesso, ripensandoci più a lungo e senza vedere la tua mano. Quello che non sa valutare non lo trova: se una mossa ti sembra sbagliata e qui manca, segnatela.</p>${m.length ? `<ul class="sp-games">${m.slice(0, 6).map((x) => `<li><span>Turno ${x.turn}</span><span>${esc(x.played)}: meglio ${esc(x.best)} <small>da ${pc(x.before)} a ${pc(x.after)} di vittoria per il bot</small></span><button type="button" data-go="${x.index}">Vai</button></li>`).join("")}</ul>` : ""}`;
    slips.querySelectorAll<HTMLElement>("[data-go]").forEach((b) => (b.onclick = () => { const e = document.getElementById(`m${b.dataset.go}`)!; e.closest("details")!.open = true; document.querySelectorAll(".sp-at").forEach((x) => x.classList.remove("sp-at")); e.classList.add("sp-at"); e.scrollIntoView({ block: "center" }); })); };
  if (good(k.theirs)) return show(); slips.innerHTML = `<h2>Ha sbagliato?</h2><p>Il bot può ripensare a ogni sua mossa, più a lungo che in partita. Ci mette qualche minuto.</p><button type="button" id="judge">Cerca gli errori del bot</button>`;
  $("#judge").onclick = async () => { slips.innerHTML = `<h2>Ripenso alle mosse del bot</h2><progress max="1" value="0"></progress>`; try { aside(k, "theirs", await ask<Report>({ kind: "review", save: k.save, seat, told: "across" }, (x) => { const b = slips.querySelector("progress"); if (b) b.value = x; }, (r) => { part = r; if (here()) show(); })); part = undefined; remember(k); if (here()) show(); } catch (e) { slips.innerHTML = `<p class="sp-bad" role="alert">L'analisi si è fermata: ${esc(String(e instanceof Error ? e.message : e))}</p>`; } };
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && store.game && battleState.mainSelection) { if (battleState.targetMode) battleState.targetMode = null; else battle.clearSelection(); battle.render(); } });
Object.assign(window, { sparring: { store, battle, games: () => games, pilot: (save: SavedMatch, level: number) => ask<string>({ kind: "claude", ask: "pilot", save, level }) } }); /* for page-test.mjs */ loadBuiltInPrintedText();
root.lang = "it"; paint(); showHome();
if (__ONLINE__) { window.alert = (m?: unknown) => { const e = document.createElement("p"); e.className = "sp-toast"; e.role = "alert"; e.textContent = String(m); document.body.append(e); setTimeout(() => e.remove(), 8000); }; void cloud.open(() => games.filter(shown), (all) => { const there = new Set(all.map((g) => g.id)); games = [...all, ...games.filter((g) => !there.has(g.id))].sort((a, b) => (a.at < b.at ? 1 : -1)); keep.set("games", games); if (!store.game && document.querySelector("#setup")) showHome(); }); if (!__CLAUDE__) /* Claude must not find the person's lists there */ void shelf.open(() => { if (!store.game && document.querySelector("#setup")) showHome(); }); }
setTimeout(() => wake().catch((e) => { const b = document.querySelector("#go"); if (b) b.textContent = "Il bot non si è caricato"; note = `Il bot non si è caricato: ${e instanceof Error ? e.message : String(e)}. Ricarica la pagina.`; if (!store.game) showHome(); }), 30);
