"""occhio.py OUT_DIR rows=DIR[,DIR] key=value ...: a second network that only says who is winning, for the planner: W, trained on the results of the matches of occhio.ts and on nothing else. Its moves are never read, so what it forgets about them does not matter.
A tenth of the matches is never trained on: every `every` steps the running average of the weights is marked on them (mean square error on the result, beside W's own), OUT_DIR/best/ keeps the best, and it stops after `patience` marks without a better one. `init=DIR` goes on from another judge, on matches it has never seen. The last line gives the difference from W with its 95% interval over matches."""
import glob, json, os, sys, time
import numpy as np
import fast
from learn import load, join
C = dict(rows="", init=os.environ.get("NET", ""), minibatch=512, micro=64, lr=5e-5, max_grad=0.5, slow=0.99, steps=4000, every=100, patience=5, threads=4, seed=1, marks=20000)
out = os.path.abspath(sys.argv[1]); os.makedirs(out, exist_ok=True)
for a in sys.argv[2:]: k, v = a.split("=", 1); assert k in C, k; C[k] = type(C[k])(v)
log = lambda x: (print(x, flush=True), open(out + "/log.txt", "a").write(x + "\n")); t0 = time.time(); f4 = lambda a: np.ascontiguousarray(a.astype(np.float32))
def gather(D, ix):
    ro, rc = (np.concatenate([np.arange(D[a][i], D[a][i] + D[b][i]) for i in ix]) for a, b in (("o0", "no"), ("c0", "nc"))); m = len(ix); z = np.zeros(m, np.float32)
    return dict(glob=f4(D["glob"][ix]), nc=np.ascontiguousarray(D["nc"][ix]), ci=np.ascontiguousarray(D["ci"][rc]), cn=f4(D["cn"][rc]), no=np.ascontiguousarray(D["no"][ix]), oi=np.ascontiguousarray(D["oi"][ro]), on=f4(D["on"][ro]), pick=np.zeros(m, np.int32), old=z, adv=z, ret=f4(D["z"][ix]), wp=z, wv=np.ones(m, np.float32), wt=z, teach=np.zeros(len(ro), np.float32))
def batches(D, ix, micro): ix = ix[np.argsort((D["nc"] + D["no"])[ix], kind="stable")]; return [gather(D, ix[b:b + micro]) for b in range(0, len(ix), micro)], ix
files = sorted(f for d in C["rows"].split(",") for f in glob.glob(d + "/rows-*.json")); D = join([load(f) for f in files]); n = len(D["nc"]); held = (D["game"].astype(np.uint32) * np.uint32(2654435761) >> np.uint32(8)) % 1000 < 100
tr_ix, te = np.flatnonzero(~held), np.flatnonzero(held)[:C["marks"]]; log(f"{n} positions of {len(np.unique(D['game']))} matches read in {time.time() - t0:.0f}s, {int(held.sum())} held out, {len(te)} marked | {json.dumps(C)}")
pack = fast.Pack(C["init"] + "/scorer-model.json"); tr = fast.Trainer(pack, C["threads"]); w0 = pack.w.copy(); m, v, mean = np.zeros_like(pack.w), np.zeros_like(pack.w), pack.w.copy(); rng = np.random.default_rng(C["seed"]); B, order = batches(D, te, 128)
def values(): return np.concatenate([x[1] for x in tr.eval(B)])
z, W = D["z"][order], values(); assert C["init"] != os.environ.get("NET", "") or np.abs(W - D["root"][order]).max() < 0.2, "the network reads the rows differently"; err = lambda x: float(((x - z) ** 2).mean()); early = D["turn"][order] <= 4; late = D["turn"][order] >= 9
log(f"W here is where the training starts from, {C['init']}; the network that played makes {err(D['root'][order]):.4f}"); log(f"W: {err(W):.4f} on the matches held out (turns 1-4 {err_:.4f}, from turn 9 {late_:.4f})" if (err_ := float(((W - z) ** 2)[early].mean())) and (late_ := float(((W - z) ** 2)[late].mean())) else "")
best, bad, keep, S = (err(W), 0), 0, W, 0.0
for i in range(1, C["steps"] + 1):
    g, st = tr.grad(batches(D, rng.choice(tr_ix, C["minibatch"], replace=False), C["micro"])[0], [0.2, 1.0, 0.0, 1 / C["minibatch"]]); S += st[1]; norm = float(np.linalg.norm(g)); g *= min(1, C["max_grad"] / (norm + 1e-9)); m += 0.1 * (g - m); v += 0.001 * (g * g - v)
    pack.w -= C["lr"] * min(1, i / 50) * (m / (1 - 0.9 ** i)) / (np.sqrt(v / (1 - 0.999 ** i)) + 1e-8); mean += (1 - min(C["slow"], i / (i + 10))) * (pack.w - mean); tr.refresh()
    if i % C["every"] == 0:
        now = pack.w.copy(); pack.w[:] = mean; tr.refresh(); x = values(); e = err(x); log(f"step {i} | training {S / C['every'] / C['minibatch']:.4f} | held out {e:.4f} (W {err(W):.4f}) turns 1-4 {float(((x - z) ** 2)[early].mean()):.4f} from 9 {float(((x - z) ** 2)[late].mean()):.4f} | {np.linalg.norm(mean - w0):.2f} from W | {time.time() - t0:.0f}s"); S = 0.0
        if e < best[0] - 1e-5:
            best, bad, keep = (e, i), 0, x; pack.save(out + "/best/scorer-model.json")
            if os.path.exists(C["init"] + "/hands.json"): open(out + "/best/hands.json", "wb").write(open(C["init"] + "/hands.json", "rb").read())
        else: bad += 1
        pack.w[:] = now; tr.refresh()
        if bad >= C["patience"]: break
d = (W - z) ** 2 - (keep - z) ** 2; u, at = np.unique(D["game"][order], return_inverse=True); s = np.bincount(at, d) / len(d); se = float(np.sqrt(((s - s.mean()) ** 2).sum())); base = float((z ** 2).mean())
log(f"best at step {best[1]}: error {best[0]:.4f} against {err(W):.4f} of W, {d.mean():+.4f} [{d.mean() - 1.96 * se:+.4f}, {d.mean() + 1.96 * se:+.4f}] on {len(u)} matches; explains {100 * (1 - best[0] / base):.1f}% instead of {100 * (1 - err(W) / base):.1f}%")
