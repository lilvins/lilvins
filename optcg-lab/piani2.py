#!/usr/bin/env python3
"""piani2.py: runs the games of one group of pairings (PIANI-MATCHUP.md), in pieces that can be taken up again.
  piani2.py base                 phase A: 1000 games a pairing, no plan
  piani2.py prova [HERO/FOE...]  phase C: 400 games for every plan with candidates in misure/piani/candidati-2.json
  piani2.py conferma [HERO/FOE...]  phase D: 1000 games for the one chosen in misure/piani/scelti-2.json
  piani2.py tutto               C, G (answers to answers) and D against the plan of the opponent, one pairing after the other, and what is handed in
Needs NET and MODEL. A seed is drawn and written in misure/piani/semi-2.json before its games are played, and never used again. Four processes; a piece already complete is not played twice."""
import json, os, secrets, subprocess, sys, time
here = os.path.dirname(os.path.abspath(__file__)); out = here + "/misure/piani"; work = here + "/.work/piani"; os.makedirs(work, exist_ok=True); os.makedirs(out, exist_ok=True)
GROUP = [x.split("/") for x in "OP17-039/ST10-002 OP17-039/OP13-001 OP17-039/OP18-079 OP18-021/OP18-060 OP18-021/EB05-010 ST10-002/OP18-060 ST10-002/EB05-010 OP15-058/OP13-001 OP15-058/OP18-079 OP18-060/EB05-010 OP13-001/EB05-010 OP14-001/OP18-079".split()]
load = lambda p, d: json.load(open(p)) if os.path.exists(p) else d
def seed(key):
    p = out + "/semi-2.json"; s = load(p, {})
    if key not in s: s[key] = secrets.token_hex(6); json.dump(s, open(p, "w"), indent=1, sort_keys=True)
    return s[key]
def play(phase, h, f, n, variants, theirs=None):
    s = seed(f"{phase}/{h}/{f}"); v = f"{work}/{h}_{f}.{phase}.variants.json"; text = json.dumps(variants)
    if os.path.exists(v) and open(v).read() != text: sys.exit(f"{v} has changed after its games began: a changed plan needs a new phase name")
    open(v, "w").write(text); a = f"{work}/{h}_{f}.{phase}.theirs.json"; env = {**os.environ, "LOG": "1"}; env.pop("THEIRS", None)
    if theirs: open(a, "w").write(json.dumps(theirs)); env["THEIRS"] = a
    ps = []; t = time.time(); count = lambda k: len({json.loads(l)["i"] for l in open(f"{work}/{h}_{f}.{phase}.{k}.jsonl")}) if os.path.exists(f"{work}/{h}_{f}.{phase}.{k}.jsonl") else 0
    for k in range(4):
        if count(k) >= len(range(k, n, 4)): continue
        ps.append(subprocess.Popen([here + "/run.sh", "starve.ts", h, f, str(n), s, v], env={**env, "SHARD": f"{k}/4"}, stdout=open(f"{work}/{h}_{f}.{phase}.{k}.jsonl", "w"), stderr=open(f"{work}/{h}_{f}.{phase}.{k}.err", "w")))
    for p in ps: p.wait()
    got = [count(k) for k in range(4)]; print(phase, h, f, sum(got), "games", "OK" if sum(got) == n else "INCOMPLETE", f"{time.time() - t:.0f}s", flush=True)
if __name__ == "__main__":
    phase, only = sys.argv[1], sys.argv[2:]
    if phase == "base":
        for h, f in GROUP: play("base", h, f, 1000, {})
    elif phase == "tutto": # pairing by pairing: trials of both sets, answers to answers, confirmation, what is handed in
        import piani2_consegna as k
        for h, f in GROUP:
            if only and f"{h}/{f}" not in only: continue
            pair = [(h, f), (f, h)]; A = load(out + "/candidati-2.json", {}); B = load(out + "/cardini-2.json", {})
            for x, y in pair:
                play("prova", x, y, 400, {n: v["plan"] for n, v in A[x][y].items()})
                if B.get(x, {}).get(y): play("cardini", x, y, 400, {n: v["plan"] for n, v in B[x][y].items()})
            G = k.rounds(pair, play); print("scelti", h, f, G, flush=True)
            for x, y in pair:
                if G[f"{x}/{y}"]: play("risposta", x, y, 1000, {G[f"{x}/{y}"]: k.the(x, y, G[f"{x}/{y}"])}, G[f"{y}/{x}"] and k.the(y, x, G[f"{y}/{x}"]))
            k.deliver([f"{x}/{y}" for x, y in pair]); print("FINITO", h, f, flush=True)
    else:
        plans = load(out + ("/candidati-2.json" if phase.startswith("prova") else "/scelti-2.json"), {})
        for h, f in [p for g in GROUP for p in (g, g[::-1])]:
            v = plans.get(h, {}).get(f)
            if v and (not only or f"{h}/{f}" in only): play(phase, h, f, 400 if phase.startswith("prova") else 1000, {k: x["plan"] for k, x in v.items()})
