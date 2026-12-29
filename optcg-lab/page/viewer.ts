// The replay the reader drives: the table (table.ts), what is being said (story.ts), the controls, the time line with its moments, the turns, the mistakes found by the analysis. Styles in viewer.css, all under .rv.
// At rest a play is shown at its last stop; Next, a jump and the autoplay run through its stops (beats), one timer at a time.
import type { Beat, Play, Seat, Tale, Turn } from "./tale.js"; import { beatLine, details, fallen, headline, moments, note, outcome, searched, turnStory, why, whyAt, type Cast, type Moment } from "./story.js"; import { mountTable } from "./table.js"; import { cardName } from "./say.js";
/** A mistake found by the analysis (review.ts), at a saved move. Chances of winning are of the player at `seat`. */
export interface Mark { move: number; seat: Seat; played: string; best: string; why: string; before: number; after: number }
export interface ViewOpts { tale: Tale; cast: Cast; low: Seat; art: (n: string) => string; open: (n: string) => void; marks?: Mark[]; /** play it again from here: shown on the marks and on the reader's own plays */ retry?: (move: number) => void; /** where to start, a saved move */ at?: number; /** the match is still on air: `tale` holds only what has been shown (upTo), and grow() brings the rest */ live?: boolean }
export interface Viewer { go(play: number, beat?: number): void; /** the play that holds a saved move */ toMove(move: number): void; at(): [play: number, beat: number]; mark(all: Mark[]): void; /** on air: the same match, further on; with live = false it is over, and this becomes the usual replay */ grow(tale: Tale, live: boolean): void; stop(): void; refresh(): void; destroy(): void }

const cap = (x: string) => x.charAt(0).toLocaleUpperCase("it") + x.slice(1), esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), pct = (x: number) => `${Math.round(100 * x)}%`, icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = { turnBack: icon("M5 5h2.5v14H5zM19 5v14L9 12z"), back: icon("M16.5 5v14L6 12z"), play: icon("M7 4.5v15L19.5 12z"), pause: icon("M6 5h4.2v14H6zM13.8 5H18v14h-4.2z"), next: icon("M7.5 5v14L18 12z"), turnNext: icon("M5 5v14l10-7zM16.5 5H19v14h-2.5z"), less: icon("M15.5 4 17 5.5 10.5 12l6.5 6.5-1.5 1.5-8-8z"), more: icon("M8.5 4 7 5.5l6.5 6.5L7 18.5 8.5 20l8-8z") };
/** The shortest time on a stop at normal speed: what there is to read makes it longer. */
const REST: Record<Beat["kind"], number> = { open: 900, do: 1000, effect: 1100, declare: 1400, block: 1300, counter: 1200, result: 1700, trigger: 1500 };
/** The signs over the time line, by the kind of the moment. */
const SIGNS: [string, string, (kind: string) => boolean][] = [["star", "Decisivo", (k) => k === "decisive"], ["dot", "Vita persa", (k) => k === "life"], ["ko", "K.O.", (k) => k === "ko"], ["dia", "Carta o effetto", (k) => ["big", "search", "trigger", "extra"].includes(k)], ["end", "Fine", (k) => k === "end"]], sign = (kind: string) => SIGNS.find((s) => s[2](kind))?.[0] ?? "dia";
const FILTERS = { key: "Momenti", attack: "Attacchi", ko: "K.O.", life: "Vite", search: "Ricerche", all: "Tutto" } as const; type Filter = keyof typeof FILTERS; type Tab = "turns" | "find" | "marks";

export function mountViewer(root: HTMLElement, o: ViewOpts): Viewer {
  const { cast, low } = o, high: Seat = low === "p1" ? "p2" : "p1", calm = matchMedia("(prefers-reduced-motion: reduce)"), side = (s: Seat) => (s === low ? "low" : "high"), name = (s: Seat) => esc(cast[s].name);
  let t!: Tale, plays!: Play[], last = 0, key!: Moment[], spot!: Moment[], top: Moment | undefined, groups!: { from: number; to: number; turn: Turn | null }[], end = { title: "", how: "" }, live = !!o.live, /** on air: the reader wants the last play, whatever comes */ chase = live;
  function read(x: Tale) { t = x; plays = t.plays; last = plays.length - 1; key = moments(t, cast); spot = key.filter((m) => m.kind !== "turn"); top = key.find((m) => m.kind === "decisive"); const first = t.turns[0]?.first ?? plays.length; groups = [...(first > 0 ? [{ from: 0, to: first - 1, turn: null }] : []), ...t.turns.map((x) => ({ from: x.first, to: x.last, turn: x }))]; end = live ? { title: "In diretta", how: "Le prossime giocate arrivano qui." } : finish(); }
  const groupOf = (p: number) => Math.max(0, groups.findIndex((g) => g.from <= p && p <= g.to)), playOf = (move: number) => { const i = plays.findIndex((p) => p.first <= move && move <= p.last); return i < 0 ? (move <= 0 ? 0 : last) : i; }; read(o.tale);
  let at = 0, on = 0, run: "no" | "one" | "all" = "no", timer: ReturnType<typeof setTimeout> | undefined, speed = 1, marks: Mark[] = [], marked = new Map<number, Mark[]>(), tab: Tab = "turns", filter: Filter = "key", words = "", followed = -1, touched = 0; const open = new Set<number>(), more = new Set<number>();
  const button = (act: string, label: string, keys: string, body: string, cls = "") => `<button type="button" class="rv-b ${cls}" data-act="${act}" aria-label="${label}" title="${label}${keys ? ` (${keys})` : ""}">${body}</button>`;
  root.innerHTML = `<div class="rv" role="group" aria-label="Replay"><div class="rv-in"><div class="rv-main"><div class="rv-table"></div>
    <div class="rv-now"><p class="rv-who"><b class="rv-name"></b><span class="rv-turn"></span><span class="rv-badge" hidden></span></p><p class="rv-line"></p><p class="rv-why"></p><div class="rv-steps">${button("less", "Passo indietro", "virgola", ICON.less, "rv-s")}<span class="rv-pips"></span>${button("more", "Passo avanti", "punto", ICON.more, "rv-s")}</div></div>
    <div class="rv-bar" role="group" aria-label="Comandi">${button("turn-", "Turno precedente", "shift + freccia sinistra", ICON.turnBack)}${button("play-", "Giocata precedente", "freccia sinistra", ICON.back)}<button type="button" class="rv-b rv-go" data-act="run" title="Barra spaziatrice"></button>${button("play+", "Giocata successiva", "freccia destra", ICON.next)}${button("turn+", "Turno successivo", "shift + freccia destra", ICON.turnNext)}<select class="rv-speed" aria-label="Velocità">${[["0.5", "0,5×"], ["1", "1×"], ["2", "2×"], ["4", "4×"], ["8", "8×"]].map(([v, x]) => `<option value="${v}"${v === "1" ? " selected" : ""}>${x}</option>`).join("")}</select><span class="rv-air" hidden></span></div></div>
    <section class="rv-side" aria-label="La partita"><div class="rv-fill"><div class="rv-time"><div class="rv-track" role="slider" tabindex="0" aria-label="Linea del tempo" aria-valuemin="0"><div class="rv-spots"></div><div class="rv-band"></div><svg class="rv-lives" preserveAspectRatio="none" aria-hidden="true"></svg><div class="rv-head"></div><p class="rv-tip" hidden></p></div><p class="rv-key"></p><p class="rv-signs"></p></div><div class="rv-box"><div class="rv-tabs"></div><div class="rv-find" hidden></div><div class="rv-pane" tabindex="-1"></div></div></div></section></div><p class="rv-live" role="status"></p></div>`;
  const box = root.firstElementChild as HTMLElement, $ = <T extends HTMLElement>(q: string) => box.querySelector<T>(q)!, pane = $(".rv-pane"), track = $(".rv-track"), tip = $(".rv-tip"), lay = () => mountTable($(".rv-table"), { tale: t, cast, low, art: o.art, open: o.open }); let table = lay(), laid = plays.length, seen: [number, number] = [0, 0];
  /** The table knows the plays it was laid with: on air it is laid again, as it stood, when a new one is to be shown. */
  function relay() { const slot = $(".rv-table"), k = [...slot.querySelectorAll("button")].indexOf(document.activeElement as HTMLButtonElement); table.destroy(); table = lay(); laid = plays.length; void table.show(...seen, 0).catch(() => undefined); if (k >= 0) slot.querySelectorAll("button")[k]?.focus({ preventScroll: true }); }

  // ---- the end of the match
  function finish() {
    const p = plays[last]!, w = t.winner; if (!w) return { title: t.end.phase === "finished" ? "Pareggio" : "Partita non finita", how: "" }; const lost = w === "p1" ? "p2" : "p1";
    return { title: cast[w].you ? "Hai vinto" : `Vince ${cast[w].name}`, how: p.battle?.outcome === "win" ? (cast[lost].you ? "Il tuo Leader è colpito senza più Vite." : `Il Leader di ${cast[lost].name} è colpito senza più Vite.`) : t.end.players[lost].deck.length ? (cast[lost].you ? "Hai lasciato la partita." : `${cast[lost].name} lascia la partita.`) : cast[lost].you ? "Hai finito il mazzo." : `${cast[lost].name} ha finito il mazzo.` };
  }
  // ---- time line
  function line() { $(".rv-band").innerHTML = `${groups.map((g) => `<span class="${g.turn ? side(g.turn.who) : "none"}" style="flex-grow:${g.to - g.from + 1}">${g.turn ? `<i>${g.turn.turn}</i>` : ""}</span>`).join("")}`; const s = $(".rv-lives"); s.setAttribute("viewBox", `0 0 ${plays.length} 34`); s.innerHTML = lives(); track.setAttribute("aria-valuemax", String(last)); spots(); }
  function lives() {
    const dealt = Math.max(0, plays.findIndex((p) => p.to.players[low].life.length + p.to.players[high].life.length > 0)), of = (i: number, s: Seat) => plays[Math.max(i, dealt)]!.to.players[s].life.length, top = Math.max(1, ...plays.flatMap((_, i) => [of(i, low), of(i, high)])), path = (s: Seat, off: number) => plays.map((_, i) => { const y = (30 - (28 * of(i, s)) / top + off).toFixed(1); return `${i ? "L" : "M"}${i} ${y}H${i + 1}`; }).join("");
    return `<path class="high" d="${path(high, 0)}"/><path class="low" d="${path(low, 2)}"/>`;
  }
  const place = (p: number) => `clamp(6px, ${((100 * (p + 0.5)) / plays.length).toFixed(2)}%, 100% - 6px)`;
  /** Where each sign is drawn, in pixels: as near its play as it can be without covering another. */
  let drawn: [play: number, x: number][] = [];
  function spots() {
    const w = track.clientWidth || 360, all = [...spot.map((m) => ({ p: m.play, k: sign(m.kind) as string, c: side(plays[m.play]!.who) })), ...[...marked.keys()].map((p) => ({ p, k: "mark", c: "" }))].sort((a, b) => a.p - b.p), wide = (k: string) => (k === "star" ? 18 : k === "mark" ? 13 : 12), room = all.reduce((n, x) => n + wide(x.k), 0), fit = Math.min(1, w / Math.max(1, room)), heaps: { from: number; to: number; sum: number }[] = [], before: number[] = [];
    let off = 0; all.forEach((x, i) => { before.push(off + (wide(x.k) * fit) / 2); off += wide(x.k) * fit; let h = { from: i, to: i, sum: ((x.p + 0.5) / plays.length) * w - before[i]! }; for (let o = heaps.at(-1); o && o.sum / (o.to - o.from + 1) > h.sum / (h.to - h.from + 1); o = heaps.at(-1)) { heaps.pop(); h = { from: o.from, to: h.to, sum: o.sum + h.sum }; } heaps.push(h); }); // signs that would touch become one heap, centred on their plays
    drawn = heaps.flatMap((h) => all.slice(h.from, h.to + 1).map((x, i) => [x.p, Math.min(Math.max(0, w - off), Math.max(0, h.sum / (h.to - h.from + 1))) + before[h.from + i]!] as [number, number])); $(".rv-spots").innerHTML = all.map((x, i) => `<i class="k-${x.k} ${x.c}" style="left:${drawn[i]![1].toFixed(1)}px"></i>`).join("");
    $(".rv-signs").innerHTML = [...SIGNS.filter(([id]) => spot.some((m) => sign(m.kind) === id)), ...(marks.length ? [["mark", "Errore"] as const] : [])].map(([id, l]) => `<span><i class="k-${id}"></i>${l}</span>`).join(""); }
  /** The play under the pointer: a moment or a mistake nearby wins over the exact place. */
  function under(e: PointerEvent) { const r = track.getBoundingClientRect(), w = r.width / plays.length, raw = (e.clientX - r.left) / w - 0.5, p = Math.min(last, Math.max(0, Math.round(raw))), near = drawn.map(([q, x]) => [q, Math.abs(x - (e.clientX - r.left))] as const).sort((a, b) => a[1] - b[1])[0]; return near && near[1] <= (e.pointerType === "mouse" ? 6 : 14) ? near[0] : p; }
  const dot = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);
  const label = (p: number) => { const y = plays[p]!, m = marked.get(p) ? "Errore" : (top?.play === p ? top : spot.find((k) => k.play === p))?.label; return `${y.turn ? `Turno ${y.turn}, ` : ""}${m && m !== "Errore" ? m : `${m ? `${m}: ` : ""}${cast[y.who].name}: ${headline(y, cast)}`}`; };
  let still: number | null = null; /** What is under a mouse. A finger covers it, and the words beside the table say the same; after a click it stays away until the mouse goes elsewhere. */
  function hint(e: PointerEvent) { if (e.pointerType !== "mouse" || (still !== null && Math.abs(e.clientX - still) < 12)) { tip.hidden = true; return; } still = null; const p = under(e), r = track.getBoundingClientRect(); tip.hidden = false; tip.textContent = label(p); const half = tip.offsetWidth / 2; tip.style.left = `${Math.min(r.width - half, Math.max(half, ((p + 0.5) / plays.length) * r.width))}px`; }
  let drag: { id: number; x: number; moved: boolean } | null = null;
  track.onpointerdown = (e) => { if (e.button) return; drag = { id: e.pointerId, x: e.clientX, moved: false }; track.setPointerCapture(e.pointerId); hint(e); };
  track.onpointermove = (e) => { hint(e); if (!drag || drag.id !== e.pointerId) return; if (!drag.moved && Math.abs(e.clientX - drag.x) < 6) return; drag.moved = true; const p = under(e); if (p !== at) { leave(); rest(p); } };
  track.onpointerup = (e) => { if (drag && !drag.moved) { const p = under(e); still = e.clientX; tip.hidden = true; jump(p); } drag = null; }; track.onpointercancel = () => { drag = null; tip.hidden = true; }; track.onpointerleave = () => { if (!drag) { tip.hidden = true; still = null; } }; const sized = new ResizeObserver(() => spots());

  // ---- the turns, the search, the mistakes
  const badge = (p: Play) => { const r = (filter === "ko" || filter === "search") && tab === "find" ? null : outcome(p, cast); return r ? `<span class="rv-badge ${r.tone}">${esc(r.text)}</span>` : ""; }, mine = (p: Play) => !!o.retry && !!cast[p.who].you && p.last >= p.first && p.kind !== "turn" && p.kind !== "start";
  const retry = (move: number, k: string) => `<button type="button" class="rv-b rv-t" data-retry="${move}" data-k="${k}">Riprova da qui</button>`;
  /** Why a search found this play, when its line does not say it: what the card did there. */
  function reason(p: Play, q: string): string | null {
    const b = p.battle, is = (n: string) => cardName(n).toLocaleLowerCase("it").includes(q), say = (n: string, what: string) => `${cardName(n)}: ${what}`;
    for (const c of b?.counters ?? []) if (is(c.card)) return say(c.card, "counter"); if (b?.blocker && is(b.blocker.card)) return say(b.blocker.card, "blocker"); for (const l of b?.lives ?? []) if (is(l.card)) return say(l.card, l.trigger ? "Vita presa, Trigger" : "Vita presa");
    for (const l of p.looks) for (const n of l.took) if (is(n)) return say(n, "presa dal mazzo"); for (const k of p.ko) if (is(k.card)) return say(k.card, "K.O."); if (b && is(b.target.card)) return say(b.target.card, "attaccata"); return details(p, cast).find((l) => l.toLocaleLowerCase("it").includes(q)) ?? null;
  }
  function row(p: Play, whole: boolean, because = "") {
    const about = whole ? "" : filter === "ko" ? fallen(p, cast) : filter === "search" ? searched(p, cast) : "", said = about || cap(headline(p, cast)), under = [about && filter === "ko" ? cap(headline(p, cast)) : "", because].filter(Boolean).join(". "), d = whole ? [...details(p, cast), ...why(p, t, cast)] : [], extra = d.length > 0 || (whole && mine(p)), up = more.has(p.n);
    return `<li class="rv-row ${side(p.who)}" data-row="${p.n}"><div><button type="button" class="rv-play" data-play="${p.n}" data-k="p${p.n}">${whole ? "" : `<small>${p.turn ? `Turno ${p.turn}` : "Inizio"}, ${name(p.who)}</small>`}<span>${esc(said)}${under ? `<em>${esc(under)}</em>` : ""}</span>${marked.has(p.n) ? `<span class="rv-badge err">Errore</span>` : ""}${badge(p)}</button>${extra ? `<button type="button" class="rv-more" data-more="${p.n}" data-k="m${p.n}" aria-expanded="${up}" aria-label="Dettagli: ${esc(headline(p, cast))}">${ICON.more}</button>` : ""}</div>${extra && up ? `<div class="rv-det">${d.length ? `<ul>${d.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}${mine(p) ? retry(p.first, `r${p.n}`) : ""}</div>` : ""}</li>`;
  }
  function group(i: number) {
    const g = groups[i]!, x = g.turn, up = open.has(i), now = live && i === groups.length - 1, s = !x ? null : now ? { title: "In corso", lines: [] as string[] } : turnStory(x, t, cast), err = [...marked.keys()].filter((p) => g.from <= p && p <= g.to).length, title = s ? esc(s.title) : "Prima del turno 1", moved = x ? ([low, high] as const).filter((q) => x.life[q][0] !== x.life[q][1]) : [], hard = x ? Math.max(x.life[low][0] - x.life[low][1], x.life[high][0] - x.life[high][1]) : 0;
    return `<section class="rv-group ${x ? side(x.who) : ""}" data-group="${i}"><h3><button type="button" class="rv-to" data-turn="${i}" data-k="t${i}" aria-expanded="${up}"><span>${x ? `<small>Turno ${x.turn}, ${name(x.who)}${x.extra ? ` <b class="rv-extra">Turno extra</b>` : ""}</small>` : ""}${title}${moved.length ? `<small>${moved.map((q) => `${cast[q].you ? "Le tue Vite" : `Vite di ${name(q)}`} ${x!.life[q][0]} → ${x!.life[q][1]}`).join(", ")}</small>` : ""}</span>${hard > 1 ? `<span class="rv-badge hit">−${hard} Vite</span>` : ""}${err ? `<span class="rv-badge err">${err === 1 ? "1 errore" : `${err} errori`}</span>` : ""}</button><button type="button" class="rv-more" data-fold="${i}" data-k="f${i}" aria-expanded="${up}" aria-label="${up ? "Chiudi" : "Apri"} ${x ? `il turno ${x.turn}` : "l'inizio"}">${ICON.more}</button></h3>${up ? `${s?.lines.length ? `<ul class="rv-sum">${s.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}<ol class="rv-rows">${plays.slice(g.from, g.to + 1).map((p) => row(p, true)).join("")}</ol>` : ""}</section>`;
  }
  const found = (): string => {
    const q = words.trim().toLocaleLowerCase("it"), has = (...s: string[]) => !q || s.some((x) => x.toLocaleLowerCase("it").includes(q)); let list: string[];
    if (filter === "key") list = [...(top ? [top] : []), ...key.filter((m) => m !== top)].filter((m) => has(m.label, headline(plays[m.play]!, cast))).map((m) => { const p = plays[m.play]!; return `<li class="rv-row ${side(p.who)}${m === top ? " rv-top" : ""}" data-row="${m.play}"><div><button type="button" class="rv-play" data-play="${m.play}" data-k="p${m.play}${m.kind}"><small>${m === top ? "<b>Momento decisivo</b> · " : ""}${p.turn ? `Turno ${p.turn}` : "Inizio"}, ${name(p.who)}</small><span>${esc(m.label)}</span></button></div></li>`; });
    else list = plays.filter((p) => (filter === "all" ? p.kind !== "start" : filter === "ko" ? p.ko.length > 0 : filter === "search" ? p.looks.some((l) => l.pick) : p.kind === "attack" && (filter === "attack" || p.battle?.outcome === "life" || p.battle?.outcome === "win"))).flatMap((p) => { if (has(headline(p, cast), ...(filter === "ko" ? [fallen(p, cast)] : filter === "search" ? [searched(p, cast)] : []))) return [row(p, false)]; const why = reason(p, q); return why ? [row(p, false, why)] : []; });
    return list.length ? `<ol class="rv-rows">${list.join("")}</ol>` : `<p class="rv-none">${q ? "Niente con queste parole. Prova con «Tutto»." : "Niente da mostrare in questa partita."}</p>`;
  };
  const mistake = (m: Mark, i: number) => { const p = plays[playOf(m.move)]!, you = !!cast[m.seat].you; return `<li class="rv-err" data-row="${p.n}"><p class="rv-errh"><b>${p.turn ? `Turno ${p.turn}` : "Mano iniziale"}</b> <small>${name(m.seat)}</small><span class="rv-odds" aria-label="Probabilità di vittoria da ${pct(m.before)} a ${pct(m.after)}">${pct(m.before)} → <b>${pct(m.after)}</b></span></p><dl><div><dt>${you ? "Hai scelto" : "Ha scelto"}</dt><dd>${esc(cap(m.played))}</dd></div><div><dt>Meglio</dt><dd class="best">${esc(cap(m.best))}</dd></div></dl>${m.why ? `<p>${esc(m.why)}</p>` : ""}<div class="rv-two"><button type="button" class="rv-b rv-t" data-move="${m.move}" data-k="v${i}">Vai</button>${o.retry && you ? retry(m.move, `e${i}`) : ""}</div></li>`; };
  function draw() { // the side: what has the focus keeps it
    const k = (document.activeElement as HTMLElement | null)?.dataset?.k, held = k !== undefined && box.contains(document.activeElement);
    const tabs: [Tab, string][] = [["turns", "Turni"], ["find", "Trova"], ...(marks.length ? [["marks", `Errori (${marks.length})`] as [Tab, string]] : [])]; $(".rv-tabs").innerHTML = tabs.map(([id, l]) => `<button type="button" data-tab="${id}" data-k="tab${id}" aria-pressed="${tab === id}">${l}</button>`).join("");
    $(".rv-find").hidden = tab !== "find"; if (tab === "turns") pane.innerHTML = groups.map((_, i) => group(i)).join("") + `<p class="rv-end"><b>${esc(end.title)}</b> ${esc(end.how)}</p>`; else if (tab === "find") pane.innerHTML = found(); else pane.innerHTML = `<ol class="rv-errs">${marks.map(mistake).join("")}</ol>`;
    if (held) box.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus({ preventScroll: true }); here();
  }
  function chips() { $(".rv-find").innerHTML = `<input type="search" placeholder="Cerca una carta" aria-label="Cerca una carta nella partita" autocomplete="off"><div class="rv-chips">${(Object.keys(FILTERS) as Filter[]).map((f) => `<button type="button" data-filter="${f}" aria-pressed="${filter === f}">${FILTERS[f]}</button>`).join("")}</div>`; $<HTMLInputElement>(".rv-find input").oninput = (e) => { words = (e.target as HTMLInputElement).value; if (words && filter === "key") pick("all"); pane.innerHTML = found(); here(); }; }
  const pick = (f: Filter) => { filter = f; box.querySelectorAll<HTMLElement>("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === f))); };
  /** Marks where we are in the list, without scrolling anything but the list. */
  function here() { for (const e of pane.querySelectorAll<HTMLElement>("[data-row]")) { const is = e.dataset.row === String(at); e.classList.toggle("now", is); const b = e.querySelector("[data-play]"); if (is) b?.setAttribute("aria-current", "true"); else b?.removeAttribute("aria-current"); } for (const e of pane.querySelectorAll<HTMLElement>("[data-group]")) e.classList.toggle("now", e.dataset.group === String(groupOf(at))); }
  function follow() {
    const g = groupOf(at); if (tab === "turns" && g !== followed) { open.delete(followed); open.add(g); followed = g; draw(); } else here();
    if (Date.now() - touched < 4000) return; // someone is reading the list
    const r = pane.querySelector<HTMLElement>(".rv-row.now, .rv-err.now"); if (!r) return; const a = pane.getBoundingClientRect(), b = r.getBoundingClientRect(), h = tab === "turns" ? r.closest<HTMLElement>("[data-group]")!.getBoundingClientRect() : b;
    if (b.bottom - h.top < a.height) { if (h.top < a.top || b.bottom > a.bottom || h.top > a.top + a.height / 2) pane.scrollTop += h.top - a.top; } else if (b.top < a.top + 40 || b.bottom > a.bottom) pane.scrollTop += b.top - a.top - a.height / 3;
  }
  for (const k of ["wheel", "touchmove"] as const) pane.addEventListener(k, () => { touched = Date.now(); }, { passive: true });

  // ---- now
  let said = -1;
  function paint(ms: number) {
    const p = plays[at]!, b = p.beats[on]!, n = p.beats.length, done = on === n - 1, over = at === last && done && !live, r = outcome(p, cast, b), err = marked.get(at)?.[0];
    if (at >= laid) relay(); seen = [at, on]; void table.show(at, on, calm.matches ? 0 : ms).catch(() => undefined);
    const now = $(".rv-now"); now.className = `rv-now ${over ? "over" : side(p.who)}`; $(".rv-name").textContent = over ? end.title : cast[p.who].name; $(".rv-turn").textContent = p.turn ? `Turno ${p.turn}${groups[groupOf(at)]!.turn?.extra ? " extra" : ""}` : "Prima del turno 1"; const bd = $(".rv-badge"); bd.hidden = !r || over; bd.className = `rv-badge ${r?.tone ?? ""}`; bd.textContent = r?.text ?? "";
    $(".rv-line").textContent = over && end.how ? end.how : beatLine(p, b, cast); const reasons = whyAt(p, b, t, cast).map(dot), one = reasons.length ? note(p, cast) : null, because = $(".rv-why"), wrong = err ? `<b class="err">${cast[err.seat].you ? "Il tuo errore" : `Errore di ${name(err.seat)}`} (${pct(err.before)} → ${pct(err.after)}).</b> Meglio: ${esc(dot(err.best))} ` : "";
    const say = (x: string) => { because.innerHTML = wrong + esc(x); return now.scrollHeight <= now.clientHeight + 1; }, most = () => { for (let k = reasons.length; k; k--) if (say(reasons.slice(0, k).join(" "))) return true; return false; }; // as many reasons as there is room for, the first ones first; the rest is in the details of the turn
    if (!(reasons.length ? most() : say(""))) { now.classList.add("long"); if (!(reasons.length && (most() || (one && say(dot(one)))))) say(""); } now.scrollTop = 0;
    $(".rv-pips").innerHTML = n > 1 ? (n > 8 ? `${on + 1}/${n}` : p.beats.map((_, i) => `<i${i <= on ? ' class="on"' : ""}></i>`).join("")) : ""; $(".rv-pips").title = `Passo ${on + 1} di ${n}`;
    edges();
    $(".rv-key").innerHTML = `<span>Vite</span>${[low, high].map((s) => `<span class="${side(s)}"><i></i>${name(s)}${b.state.phase !== "mulligan" || b.state.players[s].life.length ? ` <b>${b.state.players[s].life.length}</b>` : ""}</span>`).join("")}`; if (said !== at) { said = at; follow(); }
    tell();
  }
  function edges() { // how far one can go, and where we are on the time line
    const edge = at === last && on === plays[last]!.beats.length - 1;
    const set = (a: string, off: boolean) => $(`[data-act="${a}"]`).setAttribute("aria-disabled", String(off)); set("less", !at && !on); set("more", edge); set("play-", !at && !on); set("play+", edge); set("turn-", !at && !on); set("turn+", groupOf(at) === groups.length - 1);
    $(".rv-head").style.left = place(at); track.setAttribute("aria-valuenow", String(at)); track.setAttribute("aria-valuetext", label(at));
  }
  /** Read aloud only what the person asked for, once it is whole: never every stop of the autoplay. */
  function tell() { const go = $(".rv-go"), all = run === "all"; const want = live ? `${chase ? ICON.pause : ICON.turnNext}<span>${chase ? "Pausa" : "Torna in diretta"}</span>` : `${all ? ICON.pause : ICON.play}<span>${all ? "Pausa" : at === last && on === plays[last]!.beats.length - 1 ? "Rivedi" : "Guarda"}</span>`; if (go.dataset.s !== want) { go.dataset.s = want; go.innerHTML = want; } const air = $(".rv-air"), back = last - at; air.hidden = !live; $(".rv-speed").hidden = live; air.className = `rv-air${chase ? " on" : ""}`; air.textContent = !live ? "" : chase ? "In diretta" : back ? `${back} ${back > 1 ? "giocate" : "giocata"} fa` : "In pausa"; go.classList.toggle("rv-to-air", live && !chase); if (run === "no" && !chase) $(".rv-live").textContent = `${$(".rv-name").textContent}. ${$(".rv-line").textContent} ${$(".rv-badge").hidden ? "" : $(".rv-badge").textContent}`; }
  /** On air, whoever looks elsewhere stops following. */
  const leave = () => { if (chase) { chase = false; halt(); } };
  const halt = () => { clearTimeout(timer); timer = undefined; run = "no"; };
  function put(p: number, b: number, ms: number) { at = Math.min(last, Math.max(0, p)); on = Math.min(plays[at]!.beats.length - 1, Math.max(0, b)); paint(ms / speed); }
  const rest = (p: number, b = 1e9) => { halt(); put(p, b, 0); };
  function wait() { clearTimeout(timer); const p = plays[at]!, b = p.beats[on]!, text = $(".rv-line").textContent!.length + $(".rv-why").textContent!.length, least = p.kind === "start" || p.kind === "mulligan" ? 800 : REST[b.kind] + (b.look ? 500 : 0); timer = setTimeout(tick, Math.max(least, Math.min(7500, 450 + 20 * Math.min(text, 60) + 40 * Math.max(0, text - 60))) / speed); }
  function tick() { const p = plays[at]!; if (!box.getClientRects().length) { halt(); return tell(); } /* its page was put aside */ if (on < p.beats.length - 1) put(at, on + 1, 700); else if (run === "all" && at < last) put(at + 1, 0, 700); else { halt(); return tell(); } if ((run === "one" || (at === last && !chase)) && on === plays[at]!.beats.length - 1) { halt(); tell(); } else wait(); }
  /** Shows a whole play from its first stop: alone, or as the next one of the autoplay. */
  function start(p: number, ms: number) { clearTimeout(timer); if (run === "no") run = "one"; put(p, 0, ms); if (run === "one" && plays[at]!.beats.length === 1) { halt(); tell(); } else wait(); }
  /** From a list or the time line: the table is put there at once, and comes back on the screen if it was scrolled away. */
  function jump(p: number) { leave(); start(p, 0); show(); }
  function show() { const r = $(".rv-table").getBoundingClientRect(); if (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) < 0.6 * Math.min(r.height, innerHeight)) bring(!calm.matches); }
  const bring = (smooth: boolean) => scrollTo({ top: scrollY + $(".rv-table").getBoundingClientRect().top - 4, behavior: smooth ? "smooth" : "auto" });
  const toMove = (m: number) => { leave(); const p = playOf(m); rest(p, Math.max(0, plays[p]!.beats.findIndex((b) => b.first <= m && m <= b.last))); };
  const act: Record<string, () => void> = {
    run() { if (live) { if (chase) leave(); else { chase = true; touched = 0; halt(); put(last, 1e9, 0); } return tell(); } if (run === "all") { halt(); tell(); } else { const over = at === last && on === plays[last]!.beats.length - 1, fresh = run === "no"; run = "all"; if (over) { put(0, 0, 0); wait(); } else if (fresh) tick(); else wait(); tell(); } },
    "play+"() { if (at < last) start(at + 1, 700); else if (on < plays[last]!.beats.length - 1) rest(last); },
    "play-"() { leave(); if (run === "all") start(Math.max(0, at - 1), 0); else rest(at ? at - 1 : 0, at ? 1e9 : 0); },
    "turn+"() { const g = groups[groupOf(at) + 1]; if (g) start(g.from, 0); },
    "turn-"() { leave(); const g = groupOf(at), to = groups[at > groups[g]!.from ? g : Math.max(0, g - 1)]!.from; if (run === "all") start(to, 0); else rest(to); },
    more() { leave(); halt(); if (on < plays[at]!.beats.length - 1) put(at, on + 1, 600); else if (at < last) put(at + 1, 0, 600); else tell(); },
    less() { leave(); if (on) rest(at, on - 1); else if (at) rest(at - 1); else rest(0, 0); },
  };
  box.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button"); if (!b || !box.contains(b)) return; const d = b.dataset;
    if (d.act) { if (b.getAttribute("aria-disabled") !== "true") act[d.act]!(); } else if (d.play) { touched = 0; jump(Number(d.play)); } else if (d.move) { toMove(Number(d.move)); show(); } else if (d.retry) { leave(); halt(); tell(); o.retry?.(Number(d.retry)); }
    else if (d.turn) { const i = Number(d.turn); if (open.has(i) && groupOf(at) === i) { open.delete(i); draw(); } else { open.add(i); touched = 0; const same = groupOf(at) === i; jump(groups[i]!.from); if (same) { draw(); follow(); } } } else if (d.fold) { const i = Number(d.fold); if (!open.delete(i)) open.add(i); draw(); } else if (d.more) { const n = Number(d.more); if (!more.delete(n)) more.add(n); const p = plays[n]!; b.closest("li")!.outerHTML = row(p, tab === "turns"); here(); box.querySelector<HTMLElement>(`[data-k="m${n}"]`)?.focus({ preventScroll: true }); }
    else if (d.tab) { tab = d.tab as Tab; if (tab === "turns") { open.add(groupOf(at)); followed = groupOf(at); } draw(); pane.scrollTop = 0; touched = 0; if (tab !== "find") follow(); /* the search opens on its first line, the decisive moment */ } else if (d.filter) { pick(d.filter as Filter); pane.innerHTML = found(); pane.scrollTop = 0; here(); }
  };
  $<HTMLSelectElement>(".rv-speed").onchange = (e) => { speed = Number((e.target as HTMLSelectElement).value) || 1; if (run !== "no") wait(); };
  const keys = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !box.getClientRects().length || document.querySelector("dialog[open]")) return; const on = e.target as HTMLElement; if (on.closest?.("input,select,textarea,[contenteditable]")) return;
    const k = e.key === " " ? (on.closest?.("button,a,summary") ? "" : "run") : e.key === "ArrowRight" ? (e.shiftKey ? "turn+" : "play+") : e.key === "ArrowLeft" ? (e.shiftKey ? "turn-" : "play-") : e.key === "." ? "more" : e.key === "," ? "less" : ""; if (!k) return; e.preventDefault(); if (k === "run" && e.repeat) return; act[k]!();
  }, hidden = () => { if (document.hidden && run !== "no") { halt(); tell(); } else if (!document.hidden && chase) { halt(); put(last, 1e9, 0); } };
  // ---- on air
  let press = false, owed = false; const down = () => { press = true; }, up = () => { press = false; if (owed) setTimeout(() => { if (owed && box.isConnected) redraw(); }); }; box.addEventListener("pointerdown", down); for (const k of ["pointerup", "pointercancel"] as const) document.addEventListener(k, up);
  /** The list again with the new plays in it; what is being read stays under the eyes. Never between a press and its release: the button would be gone. */
  function redraw() {
    if (press) { owed = true; return; } owed = false; const y = pane.scrollTop, edge = pane.getBoundingClientRect().top, e = [...pane.querySelectorAll<HTMLElement>("[data-k]")].find((e) => e.getBoundingClientRect().bottom > edge), k = e?.dataset.k, was = e?.getBoundingClientRect().top ?? 0;
    draw(); pane.scrollTop = y; const again = y && k ? pane.querySelector<HTMLElement>(`[data-k="${k}"]`) : null; if (again) pane.scrollTop += again.getBoundingClientRect().top - was;
  }
  function grow(x: Tale, on: boolean) {
    if (!live) return; if (on && x.plays.length === plays.length) { t = x; return; }
    const was = plays.length; live = on; read(x); marked = new Map(); for (const m of marks) { const p = playOf(m.move); marked.set(p, [...(marked.get(p) ?? []), m]); } line(); redraw(); const going = chase; if (!live) chase = false;
    if (!going || (plays.length === was && run === "no")) { if (!live && at === last) paint(0); else { edges(); tell(); } return; } if (document.hidden || !box.getClientRects().length) { halt(); return put(last, 1e9, 0); }
    if (last - at > 2) { run = "all"; start(last, 0); } else if (run === "no") { run = "all"; tick(); } else { edges(); tell(); }
  }
  document.addEventListener("keydown", keys); document.addEventListener("visibilitychange", hidden);
  function mark(all: Mark[]) { marks = [...all].sort((a, b) => a.move - b.move); marked = new Map(); for (const m of marks) { const p = playOf(m.move); marked.set(p, [...(marked.get(p) ?? []), m]); } if (tab === "marks" && !marks.length) tab = "turns"; line(); draw(); paint(0); }
  sized.observe(track); chips(); if (live && o.at === undefined) { at = last; on = plays[last]!.beats.length - 1; } if (o.at !== undefined) { chase = false; const p = playOf(o.at); at = p; on = Math.max(0, plays[p]!.beats.findIndex((b) => b.first <= o.at! && o.at! <= b.last)); } open.add(groupOf(at)); followed = groupOf(at); mark(o.marks ?? []); if (innerHeight < 500) bring(false); // a phone on its side: the table is all the screen holds
  return { go: (p, b = 0) => { leave(); rest(p, b); }, toMove, grow, at: () => [at, on], mark, stop() { leave(); halt(); tell(); }, refresh: () => table.refresh(), destroy() { halt(); sized.disconnect(); document.removeEventListener("keydown", keys); document.removeEventListener("visibilitychange", hidden); for (const k of ["pointerup", "pointercancel"] as const) document.removeEventListener(k, up); table.destroy(); root.innerHTML = ""; } };
}
