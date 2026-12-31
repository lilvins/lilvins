#!/usr/bin/env python3
"""monta.py: puts together the files of the second night (NOTTE2.md) from what passed, so that no option is copied by hand.
monta.py giro2 --in difesa,idee,... [--d] [--leaders OP05-098,...]    writes misure/notte2/giro2.json: the base is the bot that came out of round one
monta.py esame --in difesa,... --in2 D,leader,curve [--leaders ...]   writes misure/notte2/esame.json: the new bot (a) against today's (b)
monta.py forte --in ... --in2 ... [--leaders ...] --name NAME --weights SUM   writes forte.json and forte-idee.json: only after the exam
Networks are named by a variable each machine sets to a folder: $NETD for D, $NETS2 for S2, $NET_OP05_098 for the network of a Leader."""
import argparse, json, os
here = os.path.dirname(os.path.abspath(__file__)); at = here + "/misure/notte2/"
A = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); A.add_argument("what", choices=("giro2", "esame", "forte")); A.add_argument("--in", dest="one", default=""); A.add_argument("--in2", dest="two", default=""); A.add_argument("--d", action="store_true"); A.add_argument("--leaders", default=""); A.add_argument("--name", default=""); A.add_argument("--weights", default=""); a = A.parse_args()
G1 = json.load(open(at + "giro1.json")); LEV = {l["name"]: l for l in G1["levers"]}; one, two, own = ([x for x in s.split(",") if x] for s in (a.one, a.two, a.leaders))
assert set(one) <= set(LEV), f"unknown: {set(one) - set(LEV)}"; assert set(two) <= {"D", "leader", "curve", "cautela", "difesa", "coraggio"}
def flat(pilot): # later options win over earlier ones, as in sfida.ts
    o = {}
    for x in pilot.split(","): k, v = x.split("="); o[k] = v
    return ",".join(f"{k}={v}" for k, v in o.items())
base = {"pilot": flat(",".join([G1["base"]["pilot"]] + [LEV[n]["pilot"] for n in one])), "die": G1["base"]["die"], **({"hints": LEV["idee"]["hints"]} if "idee" in one else {})}
nets = {l: "$NET_" + l.replace("-", "_") for l in own}
more = {"D": {"net": "$NETD"}, "leader": {"nets": "reti-leader.json"}, "curve": {"pilot": "hints=3", "hints": "curve.json"}, "cautela": {"pilot": "doubt=1"}, "difesa": {"pilot": "gworlds=16"}, "coraggio": {"pilot": "beta=80,gbeta=40"}}
if a.what == "giro2":
    levers = [{"name": n, **more[n]} for n in (["D"] if a.d else []) + (["leader"] if own else []) + ["curve", "cautela", "coraggio"] + ([] if "difesa" in one else ["difesa"])]
    if own: json.dump(nets, open(at + "reti-leader.json", "w"))
    out = {"base": base, "levers": levers}
else:
    new = dict(base)
    for n in two: x = more[n]; new = {**new, **x, "pilot": flat(new["pilot"] + ("," + x["pilot"] if "pilot" in x else ""))}
    out = {"a": new, "b": {"pilot": "ways=16,second=3,third=6,worlds=4,turns=2"}}
if a.what == "forte":
    die = {k: v for k, v in json.load(open(at + new["die"])).items() if v < 0}; idee = ""
    if "hints" in new: idee = "forte-idee.json"; open(f"{here}/{idee}", "w").write(open(at + new["hints"]).read())
    out = {"name": a.name, "pilot": new["pilot"], "net": "D" if "D" in two else "G", "weights": a.weights, "die": die, "ideas": idee, **({"nets": own} if "leader" in two else {})}
to = here + "/forte.json" if a.what == "forte" else f"{at}{a.what}.json"; json.dump(out, open(to, "w"), indent=2, ensure_ascii=False); open(to, "a").write("\n"); print(to); print(json.dumps(out)[:900])
