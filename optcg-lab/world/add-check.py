"""add-check.py ENGINE FILE.json [WORK]: does `tick.py add` leave the others alone? Writes the same world at the same moment with and without the new bots and compares document by document."""
import json, os, sys, glob, shutil, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); import tick
eng, new = sys.argv[1:3]; work = sys.argv[3] if len(sys.argv) > 3 and not sys.argv[3].startswith("--") else "/tmp/add-check"; W = tick.World(tick.engine(eng)); now = (int(sys.argv[sys.argv.index("--at") + 1]) if "--at" in sys.argv else W.until) // tick.MIN * tick.MIN
A, B = work + "/without", work + "/with"; [shutil.rmtree(d, ignore_errors=True) for d in (A, B)]; tick.write(W, A, now)
subprocess.run([sys.executable, HERE + "/tick.py", "add", eng, B, new, "--at", str(now)], check=True); docs = lambda d: {os.path.basename(f)[:-5]: json.load(open(f)) for f in glob.glob(d + "/w_*.json") if "w_engine" not in f}
a, b = docs(A), docs(B); bots = lambda d: {x["id"]: x for k, v in d.items() if k.startswith("w_people__") for x in v["bots"]}; p, q = bots(a), bots(b); bad = []
for i, x in p.items():
    for k in x:
        if x[k] != q[i][k] and not (k in ("force", "off") and abs(x[k] - q[i][k]) <= 2): bad.append((i, k, x[k], q[i][k]))
print(len(p), "bots before,", len(q), "after; new:", [(x["id"], x["name"], x["elo"], x["games"]) for i, x in q.items() if i not in p]); print("largest move of `force` (it is measured from the average bot):", max(abs(p[i]["force"] - q[i]["force"]) for i in p), "; of its margin:", max(abs(p[i]["off"] - q[i]["off"]) for i in p))
for k in sorted(a.keys() | b.keys()):
    if k.startswith("w_people__"): continue
    if k.startswith("w_decks__"): gone = {h: d for h, d in a[k]["decks"].items() if b[k]["decks"].get(h) != d}; bad += [(k, h) for h in gone]; continue
    if a.get(k) != b.get(k): (bad.append(k) if k != "w_now__state" else print("w_now/state:", {x: (a[k][x], b[k][x]) for x in a[k] if a[k][x] != b[k][x]}))
assert [x["id"] for x in tick.World(tick.engine(B)).bots][:len(p)] == [x["id"] for x in W.bots]; big = max((os.path.getsize(f), f) for f in glob.glob(B + "/w_*.json")); print("largest document:", big[0], os.path.basename(big[1]))
if bad: sys.exit(f"{len(bad)} differences: {bad[:5]}")
print("ok: nothing else changes")
