// absurd.ts: moves nobody who knows the rules would make, told apart from moves that are only wrong. absurd() names what is absurd in a choice; being a poor choice is not enough: it must cost something, and give nothing back.
// Left out on purpose, because even good play does them: DON!! wasted once every attack is over, a Leader's attack that cannot reach when it has nothing better to do, a last counter when the game is lost anyway, holding back a Blocker, one attack not made, an "up to" effect left empty.
// Reads only what the player sees: the table, their own hand and the moves on offer. The engine is asked what an attack or a pass does, never what a hidden card is.
import { cards, counterClauseParts } from "@one-piece-sim/cards";
import { applyOfferedAction, battleAttackPower, currentPower, getLegalActions, toGameAction, type GameState } from "@one-piece-sim/engine-core";
import type { LegalAction, PlayerId } from "@one-piece-sim/protocol";

export const KINDS: Record<string, string> = {
  win: "Chiude il turno con l'avversario a 0 Vite e un attacco al Leader che arriva",
  idle: "Chiude il turno lasciando fermi due o più attaccanti che arrivano sul Leader",
  die: "Si lascia dare il colpo finale con in mano il counter che basta, o senza usare l'unico rimedio, un Blocker",
  dud: "Attacca con meno potenza del bersaglio, senza effetti, quando poteva fare di meglio o restare in piedi",
  don: "Dà un DON!! a chi non può attaccare, mentre un altro sta per farlo e arriva",
  spare: "Spende un counter con l'attacco già fermato, o su una carta che nessuno attacca",
  hopeless: "Spende un counter che non basta, e con tutta la mano non può bastare",
  side: "Con un effetto colpisce una propria carta, o rinforza una avversaria, quando poteva fare il contrario",
};

type Of<T extends LegalAction["type"]> = Extract<LegalAction, { type: T }>;
const only = <T extends LegalAction["type"]>(L: readonly LegalAction[], t: T): Of<T>[] => L.filter((a) => a.type === t) as Of<T>[];
const step = (s: GameState, a: LegalAction): GameState => applyOfferedAction(s, toGameAction(a, s.revision), a).state;
const bare = (a: LegalAction) => a.actionId.replace(/^r\d+:/, "");
/** Counters put on the card under attack, not on another one. */
const plain = (L: readonly LegalAction[]) => only(L, "counter").filter((a) => !a.targetInstanceId);
const sum = (l: readonly { counterPower?: number }[]) => l.reduce((n, a) => n + (a.counterPower ?? 0), 0);
/** The most the hand can still add, DON!! not counted; no limit if an Event settles its power only as it resolves. */
const most = (L: readonly LegalAction[]): number => { const e = only(L, "activate-counter-event"); return e.some((a) => a.counterPower === undefined) ? Infinity : sum(plain(L)) + sum(e); };
/** What the hand adds for sure: all its plain counters, or one Event it can pay. */
const sure = (L: readonly LegalAction[]): number => Math.max(sum(plain(L)), ...only(L, "activate-counter-event").map((a) => a.counterPower ?? 0));
/** What an effect does to the card it points at: harm, help, or neither for certain. A card back in its owner's hand may be meant to be played again. */
function aim(e: any): "harm" | "help" | undefined {
  if (e.kind === "modify-power") return e.amount < 0 ? "harm" : "help"; if (e.kind === "knock-out" || e.kind === "rest" || e.kind === "negate") return "harm";
  if (e.kind === "restrict") return /^cannot/.test(e.restriction) ? "harm" : undefined; return (e.kind === "move" || e.kind === "order-to-bottom") && e.to.zone === "deck" ? "harm" : undefined;
}

/** The kind of absurdity of choosing `x` among the legal moves `L`, if any. */
export function absurd(s: GameState, me: PlayerId, L: readonly LegalAction[], x: LegalAction): string | undefined {
  const foe: PlayerId = me === "p1" ? "p2" : "p1", face = `${foe}-leader`, home = `${me}-leader`, p = s.players[me], q = s.players[foe], a = s.activeAttack;
  if (s.pendingEffect) {
    const c = (s.pendingEffect as any).choice, on = (y: LegalAction, who: string) => y.type === "resolve-effect" && y.option.kind === "card" && y.option.owner === who && (y.option.zone === "board" || y.option.zone === "leader");
    if (c?.kind !== "cards" || c.effect.binding !== c.bind) return; const t = aim(c.effect), wrong = t === "harm" ? "self" : "opponent", right = t === "harm" ? "opponent" : "self";
    return t && on(x, wrong) && L.some((y) => on(y, right)) ? "side" : undefined;
  }
  if (s.phase === "main") {
    const swings = only(L, "attack"), hits = swings.filter((y) => y.attackPower! >= y.targetPower!);
    if (x.type === "pass") { const n = new Set(hits.filter((y) => y.targetInstanceId === face && !y.attackerIsBlocker).map((y) => y.attackerInstanceId)).size; return n && !q.life.length ? "win" : n > 1 ? "idle" : undefined; }
    if (x.type === "attack" && x.attackPower! < x.targetPower!) {
      // A Leader with nothing else to hit loses nothing by trying; a Character ends up rested.
      if (x.attackerIsLeader && !hits.some((y) => y.attackerInstanceId === home) && (x.donToWinBattle ?? Infinity) > p.activeDon.length) return;
      const z = step(s, x); return z.pendingEffect?.playerId === me || z.events.slice(s.events.length).some((e) => e.type !== "attack-declared") ? undefined : "dud";
    }
    if (x.type === "attach-don") {
      const to = x.targetInstanceId, card = to === home ? p.leaderCardNumber : p.board.find((c) => c.instanceId === to)!.cardNumber; if (swings.some((y) => y.attackerInstanceId === to) || !hits.some((y) => !y.attackerIsBlocker)) return;
      // Unless the card says what a DON!! on it is for, or something can be done now that could not before.
      if (cards.require(card).rules.donRequirement) return; const had = new Set(L.map(bare)); return getLegalActions(step(s, x), me).some((y) => !had.has(bare(y))) ? undefined : "don";
    }
    return;
  }
  if (!a || a.defenderPlayerId !== me || (a.targetInstanceId !== home && !p.board.some((c) => c.instanceId === a.targetInstanceId))) return;
  const need = battleAttackPower(s) - currentPower(s, me, a.targetInstanceId, false) - a.counterPower + 1, last = a.targetInstanceId === home && !p.life.length;
  if (x.type === "pass" && last && need > 0) {
    if (s.phase === "counter") return sure(L) >= need && step(s, x).winner === foe ? "die" : undefined;
    if (s.phase !== "block" || !only(L, "block").length) return; const z = step(s, x); return z.winner === foe || (z.phase === "counter" && z.activePlayer === me && !z.pendingEffect && most(getLegalActions(z, me)) < need) ? "die" : undefined;
  }
  if (x.type === "counter" || (x.type === "activate-counter-event" && x.counterPower !== undefined && !counterClauseParts(x.sourceCardNumber)?.hasOtherEffect)) {
    if (need <= 0 || (x.type === "counter" && x.targetInstanceId)) return "spare"; return !last && x.counterPower && most(L) < need ? "hopeless" : undefined;
  }
  return;
}
