"""Writes ST10-002_OP18-021.json, the arms for piano.ts: the user's plan for Luffy ST10-002 against Franky OP18-021, and its open questions as variants. Every weight is large because a network this sure moves only for a large one."""
import json, os
NAMI, BONNEY, JUUROU, ZORO, ROGER, NIKA, ROBIN, YAMATO, BENTHAM = "OP01-016 EB04-002 OP05-067 EB04-007 P-107 OP05-119 EB05-033 OP17-074 EB01-061".split(); LEAD = "ST10-002"; ALL = [JUUROU, NAMI, BONNEY, "leader", ZORO, ROGER, NIKA, YAMATO, ROBIN]
def t(say, when=None, lean=None, **x): return dict(say=say, source="user", when=dict(leader=LEAD, foe="OP18-021", **(when or {})), lean=lean or {}, **x)
own = lambda n, second: 2 * n if second else 2 * n - 1 # my n-th turn as the table counts
def at(n, second, to=None): return dict(second=second, turnMin=own(n, second), turnMax=own(to or n, second))
always = [
    t("only the Leader is attacked", None, {"board": -14}),
    t("and the turn does not end while somebody can still hit it", {"canAttack": True}, {"pass": -9}),
    t("the ramp of the Leader, when there is one", {}, {"act:" + LEAD: 20}),
    t("searchers look for Zoro-Juurou first, if he is not here yet", {"lacks": [JUUROU], "turnMax": 5}, {"take:" + JUUROU: 12, "take:" + ZORO: 7}),
    t("then for the 7-cost Zoro", {"lacks": [ZORO]}, {"take:" + ZORO: 9}),
    t("no 10-cost Luffy while Franky has more than 2 Life, without Robin", {"foeLife": 3, "lacks": [ROBIN]}, {"put:" + NIKA: -16}),
    t("no 10-cost Luffy while Franky stays on 6 DON!!", {"foeLife": 3, "foeDonMax": 6}, {"put:" + NIKA: -16}),
    t("against 7 or more DON!!: the 10-cost Luffy, the DON!! of the Leader, Robin at once", {"foeDon": 7, "hand": [NIKA, ROBIN], "don": {"min": 10}, "active": {"min": 10}}, save=dict(card=NIKA, don=10, by=22)),
    t("everybody attacks first, then he comes down", {"foeDon": 7, "hand": [NIKA, ROBIN], "active": {"min": 10}, "canAttack": False}, {"put:" + NIKA: 22}),
    t("Robin before the DON!! that would switch her off", {"hand": [ROBIN], "don": {"min": 1, "max": 1, "behind": 6}, "foeDonMax": 7}, {"put:" + ROBIN: 20}),
    t("Robin as soon as she works", {"hand": [ROBIN], "don": {"max": 4, "behind": 6}}, {"put:" + ROBIN: 10})]
def curve(second, sixth="zoro"):
    keep = [t("keep a hand with a searcher or with Zoro-Juurou", {"second": second}, keep=[NAMI, BONNEY, JUUROU])]
    c = keep + [t("turn 1: a searcher", at(1, second), {"put:" + NAMI: 14, "put:" + BONNEY: 13}),
        t("turn 2: 6000 at the Leader", at(2, second), arm=dict(cards=["leader"], power=6000, by=17)), t("turn 2: then Zoro-Juurou", at(2, second), {"put:" + JUUROU: 15, "put:" + YAMATO: 6})]
    big = {"put:" + ROGER: 18, "put:" + ZORO: 17}
    load = lambda w: t("DON!! on the attackers, 6000 each, Zoro-Juurou first because he gives one back", w, arm=dict(cards=ALL, power=6000, least=5000, by=14))
    if not second: c += [load(at(3, False))]
    elif sixth == "zoro": c += [t("turn 3: Zoro-Juurou attacks without DON!!, for the seventh DON!!", dict(at(3, True), hand=[ZORO], active={"min": 6}), arm=dict(cards=[JUUROU], power=0, by=16)), t("turn 3: then the 7-cost Zoro", at(3, True), {"put:" + ZORO: 18}), load(dict(at(3, True), active={"max": 5})), load(dict(at(3, True), lacks=[ZORO]))]
    else: c += [t("turn 3: no 7-cost Zoro yet", at(3, True), {"put:" + ZORO: -16}), load(at(3, True))]
    return c + [t("from the fourth turn a big body every turn: Roger with 10 DON!!, Zoro otherwise", dict(second=second, turnMin=own(4, second), don={"min": 10}), big), t("Zoro with fewer DON!!", dict(second=second, turnMin=own(4, second), don={"max": 9}), {"put:" + ZORO: 18, "put:" + ROGER: 8})]
def closing(life): # "Nika in closing, for the double turn": everybody attacks without DON!!, then the 10-cost Luffy and his second turn
    w = {"foeLifeMax": life, "hand": [NIKA], "don": {"min": 10}, "active": {"min": 10}}
    return [t(f"Franky on {life} Life or less: attack first, 10 DON!! kept for the 10-cost Luffy", w, save=dict(card=NIKA, don=10, by=30)), t("then the 10-cost Luffy, for the second turn", dict(w, canAttack=False), {"put:" + NIKA: 34})]
def free(rules): # the same plan, but from the fourth turn the bot picks by itself whom to attack
    return [r for r in rules if r["say"] != "only the Leader is attacked"] + [t("only the Leader is attacked, in the first three turns", dict(second=x, turnMax=own(3, x)), {"board": -14}) for x in (False, True)]
plan = lambda close=None, **k: always + curve(False) + curve(True, **k) + (closing(close) if close is not None else []) # a forced closing was no better in development: the bot chooses the turn for the 10-cost Luffy, once Franky has 2 Life or less
save = lambda by: [t("Zoro-Juurou attacked: " + ("saved" if by > 0 else "let go"), None, rescue=dict(card=JUUROU, by=by))]
third = [r for r in curve(False) + curve(True) if r["when"].get("turnMin") in (5, 6) and r["when"].get("turnMax") == r["when"]["turnMin"]]
# the other side of the table: what Franky OP18-021 can do against the plan
modes = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "modes.json"))); modes = modes.get("tactics", modes)
def f(say, when, **x): return dict(say=say, source="user", when=dict(leader="OP18-021", foe=LEAD, **when), **{"lean": {}, **x})
foe = {"franky-sei-da-7": [modes["giant-a"]], "franky-sei-da-8": [modes["giant-e"]],
    "franky-attacca-giuro": [f("Zoro-Juurou is attacked as soon as he is rested", {}, lean={"aim:" + JUUROU: 10})],
    "franky-luffy-verde": [f("the 4-cost green Luffy as soon as there are 4 DON!!", {"don": {"min": 4, "max": 6}}, lean={"put:PRB02-005": 14})]}
arms = {"oggi": {}, "piano": {"plan": plan()}, "piano-salva": {"plan": plan() + save(10)}, "piano-tutti-attacchi": {"plan": plan(sixth="attack")}, "solo-turno-3": {"plan": third}, **{k: {"plan": plan(), "foePlan": v} for k, v in foe.items()}}
# letting Zoro-Juurou go is not an arm: the bot already never saves him, 40 games out of 40 were the same
# after the first trial had begun: one rule at a time on other shuffles, only "turn 2: then Zoro-Juurou" did harm (-19 on 53 games). The same plan without it, the bot chooses the ramp of turn 2
second_trial = {"oggi": {}, "piano-senza-giuro-2": {"plan": [r for r in plan() if r["say"] != "turn 2: then Zoro-Juurou"]}}
# third trial: the plan as the user corrected it. Zoro-Juurou hits for 6000 only in the first three turns; from the fourth the curve comes before everything
def corrected(still):
    early, late = [dict(second=x, turnMax=own(3, x)) for x in (False, True)], [dict(second=x, turnMin=own(4, x)) for x in (False, True)]
    out = [r for r in plan() if r["say"] not in ("and the turn does not end while somebody can still hit it", "Zoro with fewer DON!!", "the ramp of the Leader, when there is one") and not r["say"].startswith("from the fourth turn a big")]
    out += [t("in the first three turns nobody who can attack stays back", dict(w, canAttack=True), {"pass": -9}) for w in early]
    out += [t("the ramp of the Leader comes first: it pays the curve", {}, {"act:" + LEAD: 30})]
    out += [t("the curve before everything: Roger with 10 DON!!, Zoro otherwise; with Franky on 0 Life the bot is free to close", dict(w, foeLife=1, don={"min": 10}), {"put:" + ROGER: 27, "put:" + ZORO: 26}) for w in late]
    out += [t("Zoro with fewer DON!!", dict(w, foeLife=1, don={"max": 9}), {"put:" + ZORO: 26, "put:" + ROGER: 12}) for w in late]
    return out + ([t("after the first three turns Zoro-Juurou does not attack", w, {"hit:" + JUUROU: -16}) for w in late] if still else [])
third_trial = {"oggi": {}, "piano-corretto-giuro-fermo": {"plan": corrected(True)}, "piano-corretto-giuro-libero": {"plan": corrected(False)}}
if __name__ == "__main__": json.dump(third_trial, open(os.path.splitext(os.path.abspath(__file__))[0] + ".3.json", "w"), indent=1, ensure_ascii=False)
if __name__ == "__main__": json.dump(second_trial, open(os.path.splitext(os.path.abspath(__file__))[0] + ".2.json", "w"), indent=1, ensure_ascii=False)
if __name__ == "__main__": json.dump(arms, open(os.path.splitext(os.path.abspath(__file__))[0] + ".json", "w"), indent=1, ensure_ascii=False)
# fourth trial: does Franky gain by being on 6 DON!!, or on 8 with Giant ready, when the 10-cost Luffy may come? Only a Luffy who really plays the combo can tell: the bot as it is, plus the combo in the right order and nothing else
def combo(first): # first: he comes down before any attack, so that Giant has nothing to answer to
    w = {"foeDon": 7, "hand": [NIKA, ROBIN], "don": {"min": 10}, "active": {"min": 10}}
    return [t("the DON!! of the Leader waits for the 10-cost Luffy", {"hand": [NIKA, ROBIN], "foeDon": 7, "don": {"min": 10}}, {"act:" + LEAD: -30}), t("against 7 or more DON!!, with Robin in hand: the 10-cost Luffy", dict(w, **({} if first else {"canAttack": False})), {"put:" + NIKA: 34}, **({} if first else {"save": dict(card=NIKA, don=10, by=30)})),
        t("then the DON!! of the Leader", {"hand": [ROBIN], "don": {"max": 0}}, {"act:" + LEAD: 30}), t("then Robin at once, before an attack lets Franky give DON!! back", {"hand": [ROBIN], "don": {"min": 1, "max": 4, "behind": 6}}, {"put:" + ROBIN: 34})]
own_giant = f("Never end on 9 or more DON!! with Giant in hand: on 8, with a DON!! active for it, and Giant on the first attack", {"foeDon": 7, "hand": ["OP09-078"]}, purse=dict(max=6, by=2, worth=0.1, rescue=dict(card="OP09-078", max=8, by=8)))
giants = {"-franky-sei-o-otto": [modes["giant-a"]], "-franky-giant-pronto": [modes["giant-r"]], "-franky-solo-con-giant": [own_giant]}
# the combo without attacking first lost to the bot as it is in development (38% v 50% on 80 games), after the attacks it did not (51%): the Luffy of the trial attacks first
fourth_trial = {"oggi": {}, "combo": {"plan": combo(False)}, **{"combo" + k: {"plan": combo(False), "foePlan": v} for k, v in giants.items()}}
if __name__ == "__main__": json.dump(fourth_trial, open(os.path.splitext(os.path.abspath(__file__))[0] + ".4.json", "w"), indent=1, ensure_ascii=False)
# fifth trial, from the user: Franky comes down with his Stages, by giving DON!! back and choosing not to take them again. The bot always takes them
def down(only, by=20, near=None, **w): return [f("When the 10-cost Luffy may come next turn: DON!! given back to a Stage or to the Leader are not taken again above 6, or above 8 with Giant and an active DON!!", dict({"foeDon": 7}, **w), purse=dict(max=6, by=by, worth=0, only=only, **({"near": True} if near else {}), rescue=dict(card="OP09-078", max=8, by=8)))]
STAGES = ["OP18-075", "OP18-076", "OP18-077", "OP18-078"]
# not tried: only 7 draws in 480 games were thrown away while the DON!! were enough to come down and still play it
draw = [f("Sanji & Pudding in hand and one or more DON!! too many to draw with it: down to the opponent's DON!! first, with a Stage or the Leader, then play it", {"hand": ["EB02-035"], "don": {"min": 6}, "active": {"min": 5}}, purse=dict(max=10, even=True, by=12, worth=0, only="turn", **{"with": STAGES + ["OP18-021"]}))]
fifth_trial = {"combo": {"plan": combo(False)}, **{"combo-" + k: {"plan": combo(False), "foePlan": v} for k, v in {"non-riprende": down("refuse"), "non-riprende-se-basta": down("refuse", near=True)}.items()}}
if __name__ == "__main__": json.dump(fifth_trial, open(os.path.splitext(os.path.abspath(__file__))[0] + ".5.json", "w"), indent=1, ensure_ascii=False)
# sixth trial, asked by the user: does the Zoro-Juurou plan win more now that the combo is played in the right order? The same plan without the three rules that spoiled it, with the combo in their place
def right(rules):
    gone = ("the ramp of the Leader", "against 7 or more DON!!: the 10-cost", "everybody attacks first, then he")
    return [r for r in rules if not r["say"].startswith(gone)] + combo(False) + [t("the ramp of the Leader pays the curve, below 10 DON!!", {"don": {"min": 1, "max": 9}}, {"act:" + LEAD: 25}), t("but on 9 DON!! with the combo in hand it waits: the combo needs it after the 10-cost Luffy", {"hand": [NIKA, ROBIN], "foeDon": 7, "don": {"min": 9, "max": 9}}, {"act:" + LEAD: -60})]
sixth_trial = {"oggi": {}, "piano": {"plan": plan()}, "piano-combo-giusta": {"plan": right(plan())}, "corretto-combo-giusta": {"plan": right(corrected(False))}}
if __name__ == "__main__": json.dump(sixth_trial, open(os.path.splitext(os.path.abspath(__file__))[0] + ".6.json", "w"), indent=1, ensure_ascii=False)
# the plan as it stands after going through a match with the user, move by move: in the first turns the Leader attacks first, so that Franky decides without knowing where the DON!! go; from the fourth turn the curve; the combo in the right order
def new_plan():
    early = ("turn 2: 6000 at the Leader", "turn 2: then Zoro-Juurou", "DON!! on the attackers", "turn 3: ")
    out = [r for r in right(corrected(False)) if not r["say"].startswith(early) and not r["say"].startswith(("against 7 or more DON!!, with Robin", "the DON!! of the Leader waits"))]
    for x in (False, True):
        out += [t("turn 2: the Leader attacks for 6000 first", at(2, x), arm=dict(cards=["leader"], power=6000, by=26)), t("turn 2: Zoro-Juurou after the attack, never before", dict(at(2, x), canAttack=False), {"put:" + JUUROU: 20, "put:" + YAMATO: 6}), t("turn 2: Zoro-Juurou waits for the attack", dict(at(2, x), canAttack=True), {"put:" + JUUROU: -20})]
    order = ["leader", JUUROU, NAMI, BONNEY, ZORO, ROGER, NIKA, YAMATO, ROBIN]
    load = lambda w: t("turn 3: 6000 each: the Leader, then Zoro-Juurou, then the others", w, arm=dict(cards=order, power=6000, least=5000, by=22))
    out += [load(at(3, False)), t("turn 3, going second: the Leader, then Zoro-Juurou without DON!!, for the seventh DON!!", dict(at(3, True), hand=[ZORO], active={"min": 6}), arm=dict(cards=["leader", JUUROU], power=0, by=24)), t("then the 7-cost Zoro", at(3, True), {"put:" + ZORO: 18}), load(dict(at(3, True), active={"max": 5})), load(dict(at(3, True), lacks=[ZORO]))]
    w = {"hand": [NIKA, ROBIN], "don": {"min": 10}, "active": {"min": 10}}
    out += [t("the DON!! of the Leader waits for the 10-cost Luffy", {"hand": [NIKA, ROBIN], "foeDon": 7, "don": {"min": 10}}, {"act:" + LEAD: -60}),
        t("Franky on 7 or 8 DON!!: the 10-cost Luffy before any attack, or Giant takes Franky to 6 and Robin is off", dict(w, foeDon=7, foeDonMax=8), {"put:" + NIKA: 60}),
        t("Franky on 9 or 10 DON!!: everybody attacks first, Giant is not enough", dict(w, foeDon=9), save=dict(card=NIKA, don=10, by=40)), t("then the 10-cost Luffy", dict(w, foeDon=9, canAttack=False), {"put:" + NIKA: 60})]
    return out
if __name__ == "__main__": json.dump({"piano-nuovo": {"plan": new_plan()}}, open(os.path.splitext(os.path.abspath(__file__))[0] + ".nuovo.json", "w"), indent=1, ensure_ascii=False)
# from the user: the 10-cost Luffy before or after the attacks, Robin or Giant from a search, Robin as a counter are risks to weigh, not rules. Only for the bot that plans whole turns: the curve and the searchers of the plan lean its ideas, everything about the 10-cost Luffy, Robin and the DON!! they need is left to it
def weighed():
    left = lambda r: any(k in r["say"] for k in ("10-cost Luffy", "Robin", "then the DON!! of the Leader", "everybody attacks first"))
    return free([r for r in new_plan() if not left(r)])
if __name__ == "__main__": json.dump({"piano-pesato": {"plan": weighed()}}, open(os.path.splitext(os.path.abspath(__file__))[0] + ".pesato.json", "w"), indent=1, ensure_ascii=False)
# from the user: the combo is the base of the deck. The first thing to ask in every turn, and from the turn before, is when it can come down; the curve is for the turns in which it cannot. Whether everybody attacks before it stays a risk to weigh
GIANT = "OP09-078"
CLOSE = {"hand": [NIKA], "foeLifeMax": 1, "don": {"min": 10}, "active": {"min": 10}}
def combo_first():
    both, ready = {"hand": [NIKA, ROBIN]}, {"hand": [NIKA, ROBIN], "foeDon": 7, "don": {"min": 10}, "active": {"min": 10}}
    return weighed() + [t("half of the combo in hand: a searcher takes the other half, Robin", {"hand": [NIKA], "lacks": [ROBIN]}, {"take:" + ROBIN: 22}), t("half of the combo in hand: a searcher takes the other half, the 10-cost Luffy", {"hand": [ROBIN], "lacks": [NIKA]}, {"take:" + NIKA: 22}),
        t("with both in hand Robin is not a counter, unless there is no Life left", dict(both, life=1), {"burn:" + ROBIN: -14}), t("with both in hand and fewer than 10 DON!! OP09-078 would put the combo off by a turn (its cost is DON!! -2): not while a hit can be taken", dict(both, don={"max": 9}, life=2), {"cast:" + GIANT: -18}),
        t("the combo can come down: nothing else is paid for", ready, {"put:" + NIKA: 6}, save=dict(card=NIKA, don=10, by=40)), t("the combo, at the latest when nobody can attack any more", dict(ready, canAttack=False), {"put:" + NIKA: 60}),
        t("the DON!! of the Leader waits for the combo", dict(both, foeDon=7, don={"min": 10}), {"act:" + LEAD: -60}), t("after the 10-cost Luffy, the DON!! of the Leader", {"hand": [ROBIN], "don": {"max": 0}}, {"act:" + LEAD: 30}), t("then Robin at once, before an attack lets Franky give DON!! back", {"hand": [ROBIN], "don": {"min": 1, "max": 4, "behind": 6}}, {"put:" + ROBIN: 34}),
        # on 9 DON!! the ramp of the Leader is what would pay for Robin afterwards: spent before, the 10-cost Luffy comes down alone (seen in two matches of lab-studio-4)
        t("on 9 DON!! the combo is for the next turn: the DON!! of the Leader does not pay the 10-cost Luffy", dict(both, foeDon=7, foeDonMax=8, don={"min": 9, "max": 9}), {"act:" + LEAD: -60}),
        # from the user, match 2 of lab-studio-5: with Franky on 1 Life everybody attacks the Leader, then the 10-cost Luffy for one more turn, Robin or not (4 of 40 against 0 of 40 with P-107)
        t("to close: nothing else is paid for before the 10-cost Luffy", CLOSE, {"board": -6}, save=dict(card=NIKA, don=10, by=40)), t("to close: the 10-cost Luffy when nobody can attack any more", dict(CLOSE, canAttack=False), {"put:" + NIKA: 60}), t("to close: the DON!! of the Leader waits", CLOSE, {"act:" + LEAD: -60}),
        t("no 10-cost Luffy while Franky is on 6 DON!! or fewer, unless it is to close: Robin would do nothing", {"foeLife": 2, "foeDonMax": 6}, {"put:" + NIKA: -30})]
if __name__ == "__main__": json.dump({"combo-prima": {"plan": combo_first()}}, open(os.path.splitext(os.path.abspath(__file__))[0] + ".combo-prima.json", "w"), indent=1, ensure_ascii=False)
