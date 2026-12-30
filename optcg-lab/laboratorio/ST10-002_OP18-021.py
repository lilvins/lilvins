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
plan = lambda **k: always + curve(False) + curve(True, **k)
save = lambda by: [t("Zoro-Juurou attacked: " + ("saved" if by > 0 else "let go"), None, rescue=dict(card=JUUROU, by=by))]
arms = {"oggi": {}, "piano": {"plan": plan()}, "piano-salva": {"plan": plan() + save(10)}, "piano-lascia": {"plan": plan() + save(-16)}, "piano-tutti-attacchi": {"plan": plan(sixth="attack")}}
json.dump(arms, open(os.path.splitext(os.path.abspath(__file__))[0] + ".json", "w"), indent=1, ensure_ascii=False)
