"""diario-d.py OUT_DIR rows=DIR key=value ...: network D (NOTTE2.md): G taught by the diary of the planner that played with it (`diario-righe.ts`). NET is the network to start from.
What a studied choice teaches: the odds G gave, moved towards the options the planner found better than its favourite, by as much as the measure can be trusted.
  - The luck of few positions is shrunk away as learn.py does: the spread between positions says how much of a difference is noise. True differences are of two kinds, many small and a few large (`kinds`), so a small one measured on few positions is mostly luck and a large one mostly true.
  - The best-looking option of a choice is the best of several noisy ones, and it is the one that got played: before shrinking, `curse` times the luck one expects of the best of that many is taken off it.
  - tell=1 prints the check of all this on the real results and trains nothing.
Rows that hold: the choices the planner did not work out, with G's odds as they are; half of each batch (`teach_share`). The value learns the result of the match for who moves; value_mix<1 mixes in the starting network's own forecast (0: the forecasts are only held where they were).
Held out: 15 blocks of shuffles in 100 (`game` is the block, i >> 2), never trained on. Every `every` steps the running average of the weights is marked on them: `worth` is what the network's favourite is worth there against G's,
in points of winning chance a studied choice, by the shrunk measures (an option never tried counts zero, `third` says how often); `miss` the distance from the target; `moved` and `kept` how far it went from G where nothing was to learn.
OUT_DIR/best keeps the best `worth` (stop=miss: the smallest `miss`) among the marks where the value's error is not above the starting network's by more than `value_slack`, OUT_DIR/at/STEP every mark. lead=CODE: only the rows of one Leader teach and mark (a network for that Leader). only=head: only the head that chooses among the options learns, so the forecasts are exactly the starting network's."""
import glob, json, os, sys, time
import numpy as np
import fast
from learn import load, join, per
from maratona import batches, subset
MAXK = np.array([0, 0, 0.5642, 0.8463, 1.0294, 1.1630, 1.2672, 1.3522, 1.4236, 1.4850, 1.5388, 1.5864, 1.6292, 1.6680, 1.7034, 1.7359, 1.7660])  # expected largest of k standard normals
def kinds(q, v, rounds=80):
    """True differences come in two kinds, small ones and large ones, both around zero: their shares and sizes, from differences `q` measured with variance `v`."""
    w, t = np.array([0.7, 0.3]), np.array([float(np.median(q * q)) + 1e-6, float((q * q).mean()) + 1e-5])
    for _ in range(rounds):
        var = t[:, None] + v[None]; L = w[:, None] * np.exp(-0.5 * q[None] ** 2 / var) / np.sqrt(var); r = L / np.maximum(L.sum(0), 1e-300); w = r.mean(1)
        t = np.maximum((r * ((t[:, None] / var) ** 2 * q[None] ** 2 + t[:, None] * v[None] / var)).sum(1) / np.maximum(r.sum(1), 1e-9), 1e-7)
    return w, t
def left(q, v, w, t):
    """What is left of a measured difference once its luck is taken off: its expected true size, given the two kinds."""
    var = t[:, None] + v[None]; L = w[:, None] * np.exp(-0.5 * q[None] ** 2 / var) / np.sqrt(var); r = L / np.maximum(L.sum(0), 1e-300); return (r * q[None] * t[:, None] / var).sum(0)
def aim(D, C, noise=None):
    """Adds adv (shrunk difference from the planner's favourite, per option), tgt (the odds to learn) and taught (rows with a lesson). Returns what was found out about the noise: (s2, shares, sizes)."""
    n = len(D["nc"]); row = D["row"]; fav = np.zeros(len(row), bool); st = D["studied"] == 1; fav[(D["o0"] + np.maximum(D["dfav"], 0))[st]] = True
    tried = np.isfinite(D["q"]) & (D["seen"] > 0) & st[row]; alt = tried & ~fav; two = alt & (D["seen"] > 1) & (D["sd"] > 0); q = np.where(tried, D["q"], 0).astype(np.float64); k = per(D, alt).astype(int)
    s2 = noise[0] if noise else float((D["sd"][two] ** 2 * (D["seen"][two] - 1)).sum() / max((D["seen"][two] - 1).sum(), 1))
    # the spread of few positions is itself uncertain: it is drawn towards the spread of all, as much as four positions would
    own = np.where(two, (s2 * 4 + D["sd"] ** 2 * (D["seen"] - 1)) / (4 + np.maximum(D["seen"] - 1, 0)), 0); se = np.sqrt(own / np.maximum(D["seen"], 1))
    best = np.full(n, -9.0); np.maximum.at(best, row[alt], q[alt]); top = alt & (q >= best[row] - 1e-12)  # the best-looking alternative: the one the planner plays if it leaves its favourite
    q = q - np.where(top & two, C["curse"] * MAXK[np.minimum(k + 1, 16)][row] * se, 0)
    if noise is None: noise = (s2, *kinds(q[two], se[two] ** 2))
    a = np.zeros(len(row)); a[two] = left(q[two], se[two] ** 2, noise[1], noise[2]); D["adv"] = (a * C["trust"]).astype(np.float32); D["tried"] = tried  # an alternative that came out the same in every position (sd 0) is the same move: 0
    p = np.maximum(D["prior"], 1e-6); mass = per(D, p * tried); w = np.where(tried, (p + C["floor"]) * np.exp(np.clip(D["adv"] / C["tau"], -6, 6)), 0); D["tgt"] = np.where(tried, w / np.maximum(per(D, w), 1e-30)[row] * mass[row], D["prior"]).astype(np.float32)
    D["tgt"] = (D["tgt"] / per(D, D["tgt"])[row]).astype(np.float32); D["taught"] = st & (per(D, two) > 0); return noise
def tops(D, x): o = np.lexsort((-x, D["row"])); return o[np.unique(D["row"][o], return_index=True)[1]]  # the place, among all options, of each row's largest
def odds(tr, D, C):
    n = len(D["nc"]); B, ix = batches(D, np.arange(n), C, D["prior"], np.ones(n, np.float32), 128); lp = np.zeros(len(D["prior"])); val = np.zeros(n); at = 0
    for (l, v), b in zip(tr.eval(B), B): i = ix[at:at + len(v)]; at += len(v); val[i] = v; lp[np.concatenate([np.arange(D["o0"][j], D["o0"][j] + D["no"][j]) for j in i])] = l
    top = np.full(n, -1e30); np.maximum.at(top, D["row"], lp); e = np.exp(lp - top[D["row"]]); return e / per(D, e)[D["row"]], val
def marks(tr, D, C):
    pi, val = odds(tr, D, C); T = D["taught"]; H = ~T; b = tops(D, pi); g = tops(D, D["prior"]); a = D["adv"][b]; un = ~D["tried"][b]; r = {}
    ce = per(D, -D["tgt"] * np.log(np.maximum(pi, 1e-9))); kl = per(D, np.where(D["prior"] > 1e-9, D["prior"] * (np.log(np.maximum(D["prior"], 1e-9)) - np.log(np.maximum(pi, 1e-9))), 0))
    if T.any(): r.update(n=int(T.sum()), worth=round(50 * float(a[T].mean()), 4), worth_g=round(50 * float(D["adv"][g][T].mean()), 4), third=round(float(un[T].mean()), 4), turned=round(float((b != g)[T].mean()), 4), miss=round(float(ce[T].mean()), 4))
    if H.any(): r.update(held=int(H.sum()), moved=round(float(kl[H].mean()), 5), kept=round(float((b == g)[H].mean()), 4))
    r.update(value=round(float(((val - D["z"]) ** 2).mean()), 4), value_g=round(float(((D["root"] - D["z"]) ** 2).mean()), 4)); return r
def tell(D, C, log):
    """The check on the real results. Where the planner left its favourite for another move, the match went on from that move: the result, less what the network forecast before the choice, is an honest if noisy measure of the difference."""
    st = (D["studied"] == 1) & np.isfinite(D["base"]); pk = D["o0"] + D["pick"]; left = st & (D["pick"] != D["dfav"]) & D["tried"][pk] & (D["dbest"] == D["pick"]); stay = st & (D["pick"] == D["dfav"])
    # against the network's own forecast of the position, not the planner's worth of its favourite: that one is low by luck exactly where another move looked better
    raw = D["q"][pk]; adv = D["adv"][pk]; res = D["z"] - D["root"]; g = D["gid"].astype(np.int64)
    log(f"studied {int(st.sum())}: favourite played {int(stay.sum())}, another move {int(left.sum())} | result less the network's forecast: {res[stay].mean():+.4f} where it stayed, {res[left].mean():+.4f} where it left; the diary promised {raw[left].mean():+.4f} raw, {adv[left].mean():+.4f} once shrunk")
    for name, x in (("raw", raw), ("shrunk", adv)):
        y = res[left] - res[stay].mean(); xs = x[left]; slope = float((xs * y).sum() / max((xs * xs).sum(), 1e-12)); ids = g[left]; u = np.unique(ids); rs = np.random.default_rng(1); bs = []
        for _ in range(200): pickg = rs.choice(u, len(u)); cnt = np.bincount(np.searchsorted(u, pickg), minlength=len(u))[np.searchsorted(u, ids)]; bs.append(float((cnt * xs * y).sum() / max((cnt * xs * xs).sum(), 1e-12)))
        log(f"  result on the {name} promise, through zero: {slope:.2f} (95% over matches {np.percentile(bs, 2.5):.2f} to {np.percentile(bs, 97.5):.2f}); 1 = the promise is kept in full")
if __name__ == "__main__":
    out = os.path.abspath(sys.argv[1]); C = dict(init=os.environ.get("NET", ""), rows="", tau=0.03, trust=1.0, curse=1.0, floor=0.003, teach_share=0.5, only="", hold=15, thin=0.35, lead="", defence=1.0, stop="worth", tell=0, minibatch=512, micro=64, lr=3e-5, max_grad=0.5, slow=0.01, value=0.25, value_on=1.0, value_mix=1.0, value_slack=0.001, steps=1000, every=50, patience=4, threads=2, seed=1, files=0, keep=1, note="")
    for a in sys.argv[2:]: k, v = a.split("=", 1); assert k in C, k; C[k] = type(C[k])(v)
    os.makedirs(out, exist_ok=True); log = lambda x: (print(x, flush=True), open(out + "/log.txt", "a").write(x + "\n")); rng = np.random.default_rng(C["seed"]); t0 = time.time(); thin = np.random.default_rng(11)
    files = sorted(glob.glob(C["rows"] + "/rows-*.json")); files = files[:C["files"]] if C["files"] else files; Ds = []
    for f in files: d = join([load(f)]); Ds.append(subset(d, (d["studied"] == 1) | (thin.random(len(d["nc"])) < C["thin"])))  # every studied choice, and a part of the others: they only hold
    D = join([{k: x for k, x in d.items() if k not in ("c0", "o0", "row")} for d in Ds]); del Ds; n = len(D["nc"]); held = (D["game"].astype(np.uint32) * np.uint32(2654435761) >> np.uint32(8)) % 100 < C["hold"]
    noise = aim(subset(D, ~held), C); aim(D, C, noise); T = D["taught"]; one = np.ones(n, bool)  # what the noise is like is found out on the matches that teach, and used as it is on those held out
    if C["lead"]: code = json.load(open(C["rows"] + "/leaders.json")).index(C["lead"]); one = D["lead"] == code
    log(f"{n} choices of {len(np.unique(D['gid']))} matches in {len(np.unique(D['game']))} blocks, read in {time.time()-t0:.0f}s | studied {int((D['studied'] == 1).sum())}, with a lesson {int(T.sum())} | noise s2 {noise[0]:.5f}; true differences: {100 * noise[1][0]:.0f}% small (sd {np.sqrt(noise[2][0]):.4f}), {100 * noise[1][1]:.0f}% large (sd {np.sqrt(noise[2][1]):.4f}) | {json.dumps({k: v for k, v in C.items() if k != 'init'})}")
    if C["tell"]: tell(D, C, log); sys.exit(0)
    tr_T, tr_H = np.flatnonzero(T & ~held & one), np.flatnonzero(~T & ~held & one); V = subset(D, held & one); aim(V, C, noise); D["z"] = (C["value_mix"] * D["z"] + (1 - C["value_mix"]) * D["root"]).astype(np.float32)  # the marks keep the real result
    cnt = np.bincount(D["lead"][tr_T], minlength=400).astype(float); med = np.median(cnt[cnt > 0]); p = 1 / np.clip(cnt[D["lead"][tr_T]], med / 3, med * 3); p = p * np.where(D["own"][tr_T] == 0, C["defence"], 1.0); p /= p.sum()
    log(f"{len(tr_T)} rows teach and {len(tr_H)} hold; held out {int(V['taught'].sum())} and {int((~V['taught']).sum())} in {len(np.unique(V['game']))} blocks | turned by the target {100 * float((tops(D, D['tgt']) != tops(D, D['prior']))[T].mean()):.1f}% of the lessons")
    pack = fast.Pack(C["init"] + "/scorer-model.json"); base = pack.w.copy(); m, v, mean, steps = np.zeros_like(pack.w), np.zeros_like(pack.w), pack.w.copy(), 0; tr = fast.Trainer(pack, C["threads"]); free = np.ones(len(pack.w), np.float32)
    if C["only"] == "head":  # only the part that chooses among the options learns: everything the forecast is made of stays the starting network's, weight for weight
        free[:] = 0
        for name in pack.t:
            if name.startswith("policy"): free[pack.at(name)] = 1
    def spread(r):  # 95% of `worth` over the blocks held out
        pi, _ = odds(tr, V, C); a = V["adv"][tops(V, pi)] * V["taught"]; g = np.unique(V["game"], return_inverse=True)[1]; sa, sn = np.bincount(g, a), np.bincount(g, V["taught"]); rs = np.random.default_rng(3); b = [50 * sa[i].sum() / max(sn[i].sum(), 1) for i in (rs.integers(0, len(sa), len(sa)) for _ in range(400))]; return [round(float(np.percentile(b, 2.5)), 4), round(float(np.percentile(b, 97.5)), 4)]
    def mark(tag): r = marks(tr, V, C); r["worth95"] = spread(r) if tag == "mark" and "worth" in r else None; log(f"step {steps} {tag} {json.dumps(r)} | {np.linalg.norm(mean - base):.2f} from the start | {time.time()-t0:.0f}s"); return r
    r0 = mark("before"); fair = lambda r: r["value"] <= r["value_g"] + C["value_slack"]  # a network whose forecasts got worse on the matches held out is never the best, whatever its moves: the planner leans on the forecasts
    key = (lambda r: r.get("miss", 9e9) if fair(r) else 9e9) if C["stop"] == "miss" else (lambda r: -r.get("worth", -9e9) if fair(r) else 9e9); best, bad, half = (key(r0), 0), 0, int(C["minibatch"] * C["teach_share"]); S6 = np.zeros(6); norms = []
    for i in range(C["steps"]):
        it = rng.choice(tr_T, half, p=p); ih = rng.choice(tr_H, C["minibatch"] - half, replace=False); ix = np.concatenate([it, ih]); B = batches(D, ix, C, D["tgt"], np.ones(len(ix), np.float32), C["micro"])[0]; g, st = tr.grad(B, [0.2, C["value"], 0.0, 1 / C["minibatch"]]); steps += 1
        g *= free; norm = float(np.linalg.norm(g)); norms.append(norm); g *= min(1, C["max_grad"] / (norm + 1e-9)); m += 0.1 * (g - m); v += 0.001 * (g * g - v); pack.w -= C["lr"] * min(1, steps / 20) * (m / (1 - 0.9 ** steps)) / (np.sqrt(v / (1 - 0.999 ** steps)) + 1e-8); tr.refresh(); mean += max(C["slow"], 1 / (steps + 1)) * (pack.w - mean); S6 += st
        if steps % C["every"] == 0:
            log(f"step {steps} | teacher {S6[5]/C['every']/C['minibatch']:.4f} value {S6[1]/C['every']/C['minibatch']:.4f} grad {np.mean(norms[-C['every']:]):.2f}"); S6[:] = 0; now = pack.w.copy(); pack.w[:] = mean; tr.refresh(); r = mark("mark")
            if C["keep"]: pack.save(f"{out}/at/{steps:05d}/scorer-model.json"); json.dump(dict(step=steps, **r), open(f"{out}/at/{steps:05d}/mark.json", "w"))
            if key(r) < best[0] - 1e-4: best, bad = (key(r), steps), 0; pack.save(out + "/best/scorer-model.json"); os.path.exists(C["init"] + "/hands.json") and open(out + "/best/hands.json", "wb").write(open(C["init"] + "/hands.json", "rb").read()); json.dump(dict(step=steps, **r), open(out + "/best/mark.json", "w"))
            else:
                bad += 1
                if bad >= C["patience"]: log(f"stopped: no better for {bad} marks; best at step {best[1]}, {C['stop']} {abs(best[0])}"); break
            pack.w[:] = now; tr.refresh()
    log(f"done in {time.time()-t0:.0f}s; best at step {best[1]}")
