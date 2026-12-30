"""average.py OUT_DIR NET_DIR[*weight] ...: the average of several networks' weights. Along one training run the noise of the single steps cancels out and what was learnt remains."""
import sys, fast
ps = [a.split("*") for a in sys.argv[2:]]; ws = [float(p[1]) if len(p) > 1 else 1. for p in ps]; pack = fast.Pack(ps[0][0] + "/scorer-model.json"); w = sum(fast.Pack(p[0] + "/scorer-model.json").w.astype("f8") * k for p, k in zip(ps, ws)) / sum(ws); pack.w[:] = w; pack.save(sys.argv[1] + "/scorer-model.json")
