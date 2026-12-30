"""swap.py LAB WHAT: small jobs of cycle.sh. to-play, to-learn: hand the weights over between learn.py (train/) and ppo.py (play/); rounds: self-play rounds so far; ready FROM: is the last look at the progress good enough for an exam?; crown DIR ID: a new champion."""
import json, os, sys
import numpy as np
L, what = sys.argv[1], sys.argv[2]; T, P = L + "/train/state.npz", L + "/play/state.npz"
def put(path, **new): z = np.load(path, allow_pickle=True); d = {k: z[k] for k in z.files} | new; np.savez(path + ".part.npz", **d); os.replace(path + ".part.npz", path)
if what == "rounds": print(int(np.load(P, allow_pickle=True)["it"]) if os.path.exists(P) else 0)
elif what in ("to-play", "to-learn"):
    a, b = (T, P) if what == "to-play" else (P, T)
    if os.path.exists(a) and os.path.exists(b):
        z = np.load(a, allow_pickle=True); put(b, w=z["mean"], mean=z["mean"])
        if what == "to-play": import fast; p = fast.Pack(L + "/play/last/scorer-model.json"); p.w[:] = z["mean"]; p.save(L + "/play/last/scorer-model.json")
    if what == "to-learn" and os.path.exists(a):
        mean = np.load(a, allow_pickle=True)["mean"]
        if not os.path.exists(b): np.savez(b, w=mean, m=mean * 0, v=mean * 0, mean=mean, steps=0, used="{}") # the first lessons go on from the first self-play
        import fast; os.makedirs(L + "/train/mean", exist_ok=True); p = fast.Pack(L + "/play/last/scorer-model.json"); p.w[:] = mean; p.save(L + "/train/mean/scorer-model.json")
elif what == "ready": r = json.loads(open(L + "/gauge.txt").read().split("JSON ")[1]); sys.exit(0 if r["all"][0] >= float(sys.argv[3]) and r["passed"] else 1)
elif what == "crown": json.dump(dict(id=sys.argv[4], dir=os.path.abspath(sys.argv[3])), open(L + "/champion.json", "w"))
