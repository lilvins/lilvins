#!/usr/bin/env python3
"""arc_pack.py WORK OUT [--from MS] [--verdict FILE]: Spritz's training arc as documents of the site's store (page/arc.ts). WORK holds out-* (bench.ts) and looks.jsonl (hindsight.ts); the times already given to matches stay in WORK/air.json, so that what is on air never moves.
Writes OUT/state.json, gK.json (ten matches each) and aK.json (five analyses each), and prints which ones changed since they were last sent (`arc_pack.py sent WORK OUT NAME VERSION ...` takes note of it)."""
import glob, hashlib, json, os, sys, time
here = os.path.dirname(os.path.abspath(__file__)); PACE, TABLES, REST = 700, 4, 20_000
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")); lines = lambda f: [json.loads(l) for l in open(f, encoding="utf8") if l[0] == "{" and l.endswith("\n")] if os.path.exists(f) else []
load = lambda p, d: json.load(open(p, encoding="utf8")) if os.path.exists(p) else d
def pack(work, out, *a):
    opt = dict(zip(a[::2], a[1::2])); plan = load(here + "/arc/plan.json", None); air = load(work + "/air.json", {}); sent = load(work + "/sent.json", {}); os.makedirs(out, exist_ok=True)
    got = {g["id"]: g for f in sorted(glob.glob(work + "/out-*")) for g in lines(f) if g.get("moves")}; now = max(int(time.time() * 1000), int(opt.get("--from", 0))); free = [0] * TABLES
    for x in air.values(): free[x["table"]] = max(free[x["table"]], x["end"] + REST)
    for g in plan["games"]:
        if g["id"] in air or g["id"] not in got: continue
        t = min(range(TABLES), key=lambda i: free[i]); start = max(free[t], now + 45_000 + (6000 * t if not free[t] else 0)); end = start + PACE * len(got[g["id"]]["moves"]) + 5000; free[t] = end + REST; air[g["id"]] = dict(start=start, end=end, table=t)
    json.dump(air, open(work + "/air.json", "w")); docs = {}
    for k in range(10):
        x = [got[g["id"]] for g in plan["games"][10 * k:10 * k + 10] if g["id"] in air]
        if x: docs[f"g{k}"] = dict(v=1, games=[dict(id=g["id"], won=g["won"], turns=g["turns"], moves=dump(g["moves"]), tape=dump(g["tape"])) for g in x])
    looks = {l["id"]: l for l in lines(work + "/looks.jsonl")}
    for k in range(20):
        x = [{**{q: v for q, v in looks[g["id"]].items() if q not in ("secs", "foe")}} for g in plan["games"][5 * k:5 * k + 5] if g["id"] in looks]
        if x: docs[f"a{k}"] = dict(v=1, list=x)
    rev = lambda d: int(hashlib.sha256(dump(d).encode()).hexdigest()[:8], 16); of = lambda c, n: [rev(docs[f"{c}{k}"]) if f"{c}{k}" in docs else 0 for k in range(n)]; rules = hashlib.sha1(open(here + "/patches/rules.patch", "rb").read()).hexdigest()[:6]
    players = {k: dict(name=s["name"], leader=s["leader"], cards=s["cards"], order=" ".join(s["cards"])) for k, s in plan["sides"].items()}; v = opt.get("--verdict")
    docs["state"] = dict(v=1, title="Training arc di Spritz", total=len(plan["games"]), pace=PACE, rules=rules, me=plan["me"], packs=of("g", 10), looks=of("a", 20), names=dict(rocks="Rocks", franky="Franky"), players=players, games=[dict(id=g["id"], n=g["n"], vs=g["vs"], foe=g["foe"], first=g["first"], **air[g["id"]]) for g in plan["games"] if g["id"] in air], **(dict(verdict=[x.strip() for x in open(v, encoding="utf8") if x.strip()]) if v else {}))
    send = []
    for n, d in docs.items():
        b = dump(d).encode(); assert len(b) < 250_000, (n, len(b)); open(f"{out}/{n}.json", "wb").write(b); h = hashlib.sha256(b).hexdigest()
        if sent.get(n, {}).get("hash") != h: send.append(dict(op="set", path="arc/" + n, file_path=os.path.abspath(f"{out}/{n}.json"), **({"ifVersion": sent[n]["version"]} if n in sent else {})))
    print(dump(sorted(send, key=lambda x: x["path"] == "arc/state"))); print(len(got), "matches,", len(air), "on air or over,", len(looks), "looked at; the last ends in", round((max(x["end"] for x in air.values()) - time.time() * 1000) / 60000) if air else "-", "min; biggest", max(os.path.getsize(f"{out}/{n}.json") for n in docs))
def sent(work, out, *a):
    s = load(work + "/sent.json", {})
    for n, v in zip(a[::2], a[1::2]): s[n] = dict(version=int(v), hash=hashlib.sha256(open(f"{out}/{n}.json", "rb").read()).hexdigest())
    json.dump(s, open(work + "/sent.json", "w"))
if __name__ == "__main__": (sent if sys.argv[1] == "sent" else pack)(*sys.argv[2 if sys.argv[1] == "sent" else 1:])
