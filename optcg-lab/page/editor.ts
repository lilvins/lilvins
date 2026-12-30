// Changing a list: copies with + and −, a search among the cards legal for the leader, cost curve and counters always in sight.
import { cardRegistry, printedText, type CardDefinition } from "@one-piece-sim/cards";
import { copyLimit, exportDeckList } from "@one-piece-sim/decks";
import { deckAnalytics } from "../../../packages/web/src/deck-editor.js";
import { CHECKED, SIZE, base, newId, pool, problems, read, sorted, type MyDeck, type Shelf } from "./decks.js";
import { cardName } from "./say.js";

export interface Desk { app: HTMLElement; shelf: Shelf; esc(x: string): string; /** the card's picture, drawn if there is none */ art(n: string): string; /** what is being changed, so that a reload does not lose it; null = nothing */ draft(d: MyDeck | null): void; home(): void; saved(d: MyDeck, play: boolean): void; dropped(d: MyDeck): void }
const KIND: Record<string, string> = { character: "Personaggio", event: "Evento", stage: "Stage" }, PAGE = 40, thousands = (n: number) => n.toLocaleString("it-IT", { useGrouping: "always" } as any), plain = (x: string) => x.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function edit(desk: Desk, from: MyDeck, dirty = false) {
  const { app, shelf, esc } = desk, d: MyDeck = { ...from, cards: { ...from.cards } }, $ = <T extends HTMLElement>(q: string) => app.querySelector<T>(q)!, shown = new Set(Object.keys(d.cards)), find = { text: "", cost: "", kind: "", checked: false, upTo: PAGE };
  const count = (n: string) => d.cards[n] ?? 0, total = () => Object.values(d.cards).reduce((a, b) => a + b, 0);
  const touch = () => { dirty = true; desk.draft(d); };
  const row = (c: CardDefinition | undefined, n: string) => { const k = count(n), most = c ? copyLimit(c) : 0; return `<li data-row="${n}" class="${k ? "" : "none"}"><button type="button" class="sp-c" data-card="${n}" aria-label="Guarda ${esc(cardName(n))}"><img src="${desk.art(n)}" data-n="${n}" alt="" loading="lazy"></button><div><b>${esc(cardName(n))}</b><small>${n}${c ? ` · costo ${c.cost ?? 0} · ${KIND[c.category] ?? c.category}${c.counter ? ` · +${c.counter}` : ""}` : ""}</small>${CHECKED.has(n) ? "" : `<small class="sp-new">Meno verificata</small>`}</div><span class="sp-step"><button type="button" data-less="${n}" aria-label="Togli una copia di ${esc(cardName(n))}" ${k ? "" : "disabled"}>−</button><output aria-label="Copie">${k}</output><button type="button" data-more="${n}" aria-label="Aggiungi una copia di ${esc(cardName(n))}" ${k < most ? "" : "disabled"}>+</button></span></li>`; };
  const found = () => { const words = plain(find.text).split(/\s+/).filter(Boolean); return pool(d.leader).filter((c) => (!find.kind || c.category === find.kind) && (!find.cost || (find.cost === "10" ? (c.cost ?? 0) >= 10 : (c.cost ?? 0) === Number(find.cost))) && (!find.checked || CHECKED.has(c.cardNumber)) && (!words.length || (() => { const t = plain(`${c.name} ${c.cardNumber} ${c.types.join(" ")}`); return words.every((w) => t.includes(w)); })())); };
  function summary() {
    const n = total(), a = deckAnalytics({ leader: d.leader, cards: d.cards }), curve = Array.from({ length: 11 }, () => 0); for (const [c, k] of Object.entries(d.cards)) curve[Math.min(10, cardRegistry.get(c)?.cost ?? 0)]! += k; const top = Math.max(1, ...curve), { plus1000: one, plus2000: two } = a.counters;
    $("#sum").innerHTML = `<p class="sp-n ${n === SIZE ? "ok" : "bad"}"><b id="count">${n}</b><span>su ${SIZE}</span></p><div class="sp-curve" role="img" aria-label="Curva dei costi: ${curve.map((k, i) => `${k} da ${i}`).join(", ")}">${curve.map((k, i) => `<span><i>${k || ""}</i><em style="height:${(100 * k) / top}%"></em><b>${i === 10 ? "10+" : i}</b></span>`).join("")}</div><p class="sp-ctr"><b>${thousands(1000 * one + 2000 * two)}</b><span>di counter: ${one} da 1000, ${two} da 2000${a.counterEvents ? `, più ${a.counterEvents} Event${a.counterEvents === 1 ? "o" : "i"} Counter` : ""}</span></p>`;
    const bad = problems(d), loose = Object.keys(d.cards).filter((c) => !CHECKED.has(c));
    $("#state").innerHTML = `${bad.length ? `<ul class="sp-bad">${bad.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${loose.length ? `<p class="sp-new">${loose.length === 1 ? `${esc(cardName(loose[0]!))} è fuori` : `${loose.length} carte diverse sono fuori`} dalle ${CHECKED.size} controllate a fondo: si gioca lo stesso, ma gli effetti sono meno verificati e il bot ${loose.length === 1 ? "la" : "le"} conosce meno.</p>` : ""}`;
    $<HTMLButtonElement>("#play").disabled = bad.length > 0; text();
  }
  const text = () => { $<HTMLTextAreaElement>("#list").value = exportDeckList(d); };
  function lists() { $("#cards").innerHTML = sorted(shown).map((n) => row(cardRegistry.get(n), n)).join(""); }
  function results() { const f = found(); $("#hits").textContent = f.length === 1 ? "1 carta" : `${f.length} carte`; $("#results").innerHTML = f.slice(0, find.upTo).map((c) => row(c, c.cardNumber)).join(""); $("#more").hidden = f.length <= find.upTo; }
  /** One card changed: only its rows are drawn again, so that focus and scrolling stay where they are. */
  function step(n: string, by: number, b: HTMLElement) {
    const k = count(n) + by; if (k > 0) d.cards[n] = k; else delete d.cards[n]; const fresh = !shown.has(n); shown.add(n); touch(); summary(); const side = b.closest("ul")!.id, what = by > 0 ? "more" : "less";
    if (fresh) lists(); app.querySelectorAll<HTMLElement>(`[data-row="${n}"]`).forEach((r) => (r.outerHTML = row(cardRegistry.get(n), n)));
    const again = app.querySelector<HTMLButtonElement>(`#${side} [data-${what}="${n}"]`); if (again && !again.disabled) again.focus({ preventScroll: true }); else app.querySelector<HTMLButtonElement>(`#${side} [data-${what === "more" ? "less" : "more"}="${n}"]`)?.focus({ preventScroll: true });
  }
  function save(copy: boolean, play: boolean) { const name = $<HTMLInputElement>("#name").value.trim() || `${cardName(d.leader)} modificata`; const x: MyDeck = { ...d, id: copy ? newId() : d.id, name: "" }; x.name = shelf.free(name, x.id); shelf.put(x); desk.draft(null); desk.saved(x, play); }
  const old = !!shelf.get(d.id);
  app.innerHTML = `<main class="sp sp-edit"><header><h1>Modifica lista</h1><p>${esc(cardName(d.leader))} · ${d.leader}</p></header>
  <label for="name">Nome <input id="name" maxlength="60" autocomplete="off" value="${esc(d.name)}"></label>
  <section id="sum" aria-label="Riepilogo"></section><div id="state" role="status"></div>
  <div class="sp-tabs" role="group" aria-label="Cosa mostrare"><button type="button" data-tab="deck" aria-pressed="true">La lista</button><button type="button" data-tab="add" aria-pressed="false">Aggiungi carte</button></div>
  <div class="sp-cols" data-on="deck"><section class="sp-card" id="deck"><h2>La lista</h2><ul class="sp-rows" id="cards"></ul><button type="button" id="reset">Torna alla lista da torneo</button></section>
  <section class="sp-card" id="add"><h2>Aggiungi carte</h2><div class="sp-find"><label for="q">Cerca <input id="q" type="search" autocomplete="off" placeholder="Nome, numero o tipo"></label><label for="cost">Costo <select id="cost"><option value="">Tutti</option>${Array.from({ length: 11 }, (_, i) => `<option value="${i}">${i === 10 ? "10 o più" : i}</option>`).join("")}</select></label><label for="kind">Tipo <select id="kind"><option value="">Tutte</option>${Object.entries(KIND).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></label></div><label class="sp-tick" for="only"><input type="checkbox" id="only"> Solo carte controllate a fondo</label><p id="hits" role="status"></p><ul class="sp-rows" id="results"></ul><button type="button" id="more" hidden>Mostra altre</button></section></div>
  <details class="sp-card" id="text"><summary>Lista come testo</summary><p>Copiala per tenerla altrove, oppure incollane un'altra al suo posto.</p><textarea id="list" rows="10" spellcheck="false" aria-label="Lista come testo"></textarea><p id="said-text" role="status"></p><div class="sp-two"><button type="button" id="copy">Copia</button><button type="button" id="use">Usa questo testo</button></div></details>
  <div class="sp-bar"><button type="button" class="sp-go" id="play">Salva e gioca</button><button type="button" id="keep">Salva</button>${old ? `<button type="button" id="twin">Salva come copia</button>` : ""}<button type="button" id="home">Indietro</button>${old ? `<button type="button" id="drop">Elimina</button>` : ""}</div>
  <dialog id="big"><img alt=""><p></p><button type="button">Chiudi</button></dialog></main>`;
  const all = () => { summary(); lists(); results(); };
  $("#name").oninput = (e) => { d.name = (e.target as HTMLInputElement).value; touch(); };
  $("#q").oninput = (e) => { find.text = (e.target as HTMLInputElement).value; find.upTo = PAGE; results(); }; $("#cost").onchange = (e) => { find.cost = (e.target as HTMLSelectElement).value; find.upTo = PAGE; results(); }; $("#kind").onchange = (e) => { find.kind = (e.target as HTMLSelectElement).value; find.upTo = PAGE; results(); }; $("#only").onchange = (e) => { find.checked = (e.target as HTMLInputElement).checked; find.upTo = PAGE; results(); };
  $("#more").onclick = () => { find.upTo += PAGE; results(); };
  $(".sp-cols").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-more],[data-less],[data-card]"); if (!b) return; if (b.dataset.more) return step(b.dataset.more, 1, b); if (b.dataset.less) return step(b.dataset.less, -1, b);
    const n = b.dataset.card!, c = cardRegistry.get(n), big = $<HTMLDialogElement>("#big"), t = printedText(n); big.querySelector("img")!.src = desk.art(n); big.querySelector("img")!.dataset.n = n; big.querySelector("img")!.alt = cardName(n);
    big.querySelector("p")!.textContent = t ? "" : `Il testo dell'effetto non è in questa pagina.${c?.rules.keywords.length ? ` Parole chiave: ${c.rules.keywords.join(", ")}.` : ""}${c?.rules.hasTrigger ? " Ha un Trigger." : ""}`; big.showModal();
  };
  $("#big button").onclick = () => $<HTMLDialogElement>("#big").close();
  app.querySelectorAll<HTMLElement>("[data-tab]").forEach((b) => (b.onclick = () => { $(".sp-cols").dataset.on = b.dataset.tab!; app.querySelectorAll("[data-tab]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); }));
  $("#reset").onclick = () => { d.cards = base(d.leader); shown.clear(); Object.keys(d.cards).forEach((n) => shown.add(n)); touch(); all(); };
  $("#copy").onclick = async () => { const a = $<HTMLTextAreaElement>("#list"); try { await navigator.clipboard.writeText(a.value); $("#said-text").textContent = "Copiata."; } catch { a.select(); $("#said-text").textContent = "Il testo è selezionato: copialo da qui."; } };
  $("#use").onclick = () => { try { const x = read($<HTMLTextAreaElement>("#list").value), next: MyDeck = { ...d, cards: x.cards, leader: x.leader }; if (x.leader !== d.leader) { next.id = newId(); next.name = shelf.free(`${cardName(x.leader)} modificata`); } desk.draft(next); edit(desk, next, true); } catch (e) { $("#said-text").textContent = e instanceof Error ? e.message : String(e); } };
  $("#play").onclick = () => save(false, true); $("#keep").onclick = () => save(false, false); if (old) { $("#twin").onclick = () => save(true, false); const x = $("#drop"); x.onclick = () => { if (!x.dataset.sure) { x.dataset.sure = "1"; x.textContent = "Elimina davvero"; return; } shelf.drop(d.id); desk.draft(null); desk.dropped(d); }; }
  $("#home").onclick = () => { if (!dirty) desk.draft(null); desk.home(); }; all(); scrollTo(0, 0);
}
