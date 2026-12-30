"""school.py OUT_DIR key=value ...: trains the network on the rows of school-rows.ts (SPRITZ.md). OUT_DIR/best/ is the network to try.
A row teaches when the judge is sure (the whole 95% interval above zero) and the move is worth at least `least`: the target is `alpha` on the better move, the rest on the odds the network had. All the other rows ask it to stay as it was, and so does the value on every row. Matches held out by name (game numbers in rows, `test` in a hundred) say when to stop: `worth`, points of victory for each judged choice of theirs, by the judge's own measure, confirmed or not."""
import glob, json, os, shutil, sys, time
import numpy as np
import fast
from learn import load, join, per
from maratona import batches, subset
out = os.path.abspath(sys.argv[1]); C = dict(init=os.environ.get("NET", ""), rows="", least=2.5, alpha=0.8, teach_share=0.125, by_gain=1, minibatch=512, micro=64, lr=3e-5, max_grad=0.5, slow=0.01, value=0.25, value_on=1.0, steps=1000, every=50, patience=5, threads=4, test=15, fold=0, memorize=0, seed=1)
for a in sys.argv[2:]: k, v = a.split("=", 1); assert k in C, k; C[k] = type(C[k])(v)
os.makedirs(out, exist_ok=True); log = lambda x: (print(x, flush=True), open(out + "/log.txt", "a").write(x + "\n")); rng = np.random.default_rng(C["seed"]); t0 = time.time()
D = join([load(f) for f in sorted(glob.glob(C["rows"] + "/*.json"))]); n = len(D["nc"]); D["z"] = D["root"]
def first(x): o = np.lexsort((-x, D["row"])); return o[np.unique(D["row"][o], return_index=True)[1]] - D["o0"]
q = np.nan_to_num(D["q"], nan=0.0); better = np.isfinite(D["q"]) & (D["sd"] > 0); jd = per(D, better) > 0; D["fav"] = first(D["prior"]); D["pick"] = np.where(jd, first(np.where(better, 1.0, 0.0)), D["fav"]); at = D["o0"] + D["pick"]
D["gain"] = np.where(jd, 100 * q[at], 0).astype(np.float32); low = np.where(jd, D["gain"] - 196 * D["sd"][at], -1); sure = jd & (low > 0) & (D["gain"] >= C["least"]); held = np.random.default_rng(100 + C["fold"]).permutation(100)[D["game"] % 100] < C["test"]
one = np.zeros(len(D["prior"]), np.float32); one[at] = 1; a = np.where(sure, C["alpha"], 0.0)[D["row"]]; target = ((1 - a) * D["prior"] + a * one).astype(np.float32); looked = D["why"] == 1
log(f"{n} choices, {int(looked.sum())} judged, {int(jd.sum())} with a better move to measure, {int(sure.sum())} confirmed (mean {D['gain'][sure].mean():.1f} points; all measured {D['gain'][jd].mean():+.1f}) | held out: {len(np.unique(D['game'][held]))} matches, {int((held & jd).sum())} measured | {json.dumps({k: v for k, v in C.items() if k != 'init'})}")
T, H = np.flatnonzero(sure & ~held), np.flatnonzero(~sure & ~held); p = np.clip(D["gain"][T], C["least"], 15) if C["by_gain"] else np.ones(len(T)); p = p / p.sum()
if C["memorize"]: T = rng.choice(T, min(len(T), C["memorize"]), replace=False); p = None
S = subset(D, held); sj, sl, sg = jd[held], looked[held], D["gain"][held]; pack = fast.Pack(C["init"] + "/scorer-model.json"); base = pack.w.copy(); m, v, mean, steps = np.zeros_like(pack.w), np.zeros_like(pack.w), pack.w.copy(), 0; tr = fast.Trainer(pack, C["threads"])
def odds(D):
    k = len(D["nc"]); B, ix = batches(D, np.arange(k), C, D["prior"], np.ones(k, np.float32), 128); lp = np.zeros(len(D["prior"])); val = np.zeros(k); i0 = 0
    for l, v_ in tr.eval(B): i = ix[i0:i0 + len(v_)]; i0 += len(v_); val[i] = v_; lp[np.concatenate([np.arange(D["o0"][j], D["o0"][j] + D["no"][j]) for j in i])] = l
    top = np.full(k, -1e30); np.maximum.at(top, D["row"], lp); e = np.exp(lp - top[D["row"]]); pi = e / per(D, e)[D["row"]]; o = np.lexsort((-pi, D["row"])); return pi, o[np.unique(D["row"][o], return_index=True)[1]] - D["o0"], val
def mark(tag):
    if C["memorize"]: M = subset(D, np.isin(np.arange(n), T)); r = dict(hit=round(float((odds(M)[1] == M["pick"]).mean()), 3)); log(f"step {steps} {json.dumps(r)}"); return r
    if not held.any(): return dict(soft=float(steps))  # nothing held out: the last step is kept
    pi, b, val = odds(S); f = b == S["pick"]; soft = pi[S["o0"] + S["pick"]] - S["prior"][S["o0"] + S["pick"]]
    r = dict(worth=round(float((f * sg)[sj].sum() / sl.sum()), 3), soft=round(float((soft * sg)[sj].sum() / sl.sum()), 3), best=round(float((np.maximum(sg, 0))[sj].sum() / sl.sum()), 3), took_good=round(float(f[sj & (sg > 0)].mean()), 3), took_bad=round(float(f[sj & (sg <= 0)].mean()), 3), kept=round(float((b == S["fav"])[~sj].mean()), 4), value=round(float(np.abs(val - S["root"]).mean()), 4)); log(f"step {steps} {tag} {json.dumps(r)} | {np.linalg.norm(mean - base):.2f} from the start | {time.time()-t0:.0f}s"); return r
key = lambda r: r.get("soft", 0); best, bad = (key(mark("before")), 0), 0
for i in range(C["steps"]):
    it = rng.choice(T, C["minibatch"] if C["memorize"] else int(C["minibatch"] * C["teach_share"]), p=p); ix = it if C["memorize"] else np.concatenate([it, rng.choice(H, C["minibatch"] - len(it), replace=False)])
    g, st = tr.grad(batches(D, ix, C, one if C["memorize"] else target, np.ones(len(ix), np.float32), C["micro"])[0], [0.2, C["value"], 0.0, 1 / C["minibatch"]]); steps += 1
    norm = float(np.linalg.norm(g)); g *= min(1, C["max_grad"] / (norm + 1e-9)); m += 0.1 * (g - m); v += 0.001 * (g * g - v); pack.w -= C["lr"] * min(1, steps / 20) * (m / (1 - 0.9 ** steps)) / (np.sqrt(v / (1 - 0.999 ** steps)) + 1e-8); tr.refresh(); mean += max(C["slow"], 1 / (steps + 1)) * (pack.w - mean)
    if steps % C["every"]: continue
    now = pack.w.copy(); pack.w[:] = now if C["memorize"] else mean; tr.refresh(); r = mark("mark")
    if C["memorize"]:
        if r["hit"] >= 0.99: log("learnt by heart"); break
    else:
        pack.save(f"{out}/at/{steps:04d}/scorer-model.json")
        if key(r) > best[0] + 1e-4: best, bad = (key(r), steps), 0; pack.save(out + "/best/scorer-model.json"); shutil.copy(C["init"] + "/hands.json", out + "/best/hands.json")
        else: bad += 1
    pack.w[:] = now; tr.refresh()
    if bad >= C["patience"]: break
log(f"done in {time.time()-t0:.0f}s; best at step {best[1]}, {best[0]}")
