"""learn.py OUT_DIR key=value ...: trains the network on the lessons of lessons.ts (and on verified corrections, fixes.ts). Stop it at any time: the same command goes on from OUT_DIR/state.npz.
OUT_DIR/mean/ is the running average of the weights, which is what plays; OUT_DIR/log.txt has the marks on positions of games that are never trained on.
What a lesson asks: the odds the network gave, moved towards the moves that did better in the teacher's deals, by as much as the teacher can be trusted. The luck of few deals is shrunk away first: from the spread between deals we know how much of a difference is noise."""
import glob, json, os, sys, time
import numpy as np
import fast
INTS = {"nc", "ci", "no", "oi", "lead", "foe", "game", "turn", "why"}
def load(path):
    """One file of lessons.ts as arrays; the inputs in half precision, which is all the network reads."""
    j = json.load(open(path)); G, CN, ON = j["widths"]; wide = dict(glob=G, cn=CN, on=ON, ci=2, oi=6); at, D = 0, {}; raw = np.memmap(path[:-5] + ".bin", np.uint8, "r")
    for k, n, kind in j["sizes"]:
        a = np.frombuffer(raw[at:at + 4 * n].tobytes(), "<i4" if kind == "i4" else "<f4"); at += 4 * n
        if k in ("glob", "cn", "on"): a = a.astype("<f2")
        D[k] = a.reshape(-1, wide[k]) if k in wide else a
    return D
def join(Ds):
    D = {k: np.concatenate([d[k] for d in Ds]) for k in Ds[0]}; D["c0"], D["o0"] = np.concatenate([[0], np.cumsum(D["nc"])[:-1]]), np.concatenate([[0], np.cumsum(D["no"])[:-1]]); D["row"] = np.repeat(np.arange(len(D["nc"])), D["no"]); return D
def held(D, share): return (D["game"].astype(np.uint32) * np.uint32(2654435761) >> np.uint32(8)) % 1000 < share * 1000
per = lambda D, x: np.bincount(D["row"], x, len(D["nc"]))
def study(D, tau, trust=1.0, noise=None):
    """The targets. Adds: tgt (one odds per option), adv (shrunk advantage over the network's own mixture), and returns what was found out about the noise."""
    n = len(D["nc"]); ok = np.isfinite(D["q"]) & (D["seen"] > 0); q = np.where(ok, D["q"], 0); p = np.maximum(D["prior"], 1e-6) * ok; mass = per(D, p); some = mass > 0; mass = np.where(some, mass, 1)
    mid = per(D, p * q) / mass; a = np.where(ok, q - mid[D["row"]], 0); first = np.zeros(len(p), bool)  # the first move tried has no spread of its own: the others are measured against it
    two = ok & (D["sd"] > 0) & (D["seen"] > 1)
    if noise is None:
        s2 = float((D["sd"][two] ** 2 * (D["seen"][two] - 1)).sum() / max((D["seen"][two] - 1).sum(), 1)); base = np.zeros(n); order = np.lexsort((-p, D["row"])); top = order[np.unique(D["row"][order], return_index=True)[1]]; base[:] = q[top]
        diff = q - base[D["row"]]; t2 = max(float((diff[two] ** 2 - s2 / D["seen"][two]).mean()), 1e-5); noise = (s2, t2)
    s2, t2 = noise; own = np.where(two, (s2 * 4 + D["sd"] ** 2 * (D["seen"] - 1)) / (4 + np.maximum(D["seen"] - 1, 0)), s2); trustful = t2 / (t2 + own / np.maximum(D["seen"], 1)); D["adv"] = (a * trustful).astype(np.float32)
    w = (p ** trust + np.where(D["why"][D["row"]] == 3, 0.1, 0.003)) * np.exp(np.clip(D["adv"] / tau, -6, 6)); w = np.where(ok, w, 0); D["tgt"] = np.where(ok, w / np.maximum(per(D, w), 1e-30)[D["row"]] * mass[D["row"]], D["prior"]).astype(np.float32); D["taught"] = some
    top = lambda x: (lambda o: o[np.unique(D["row"][o], return_index=True)[1]])(np.lexsort((-x, D["row"]))); D["turned"] = some & (top(D["tgt"] * ok) != top(D["prior"] * ok)) # the teacher, once its luck is taken off, would play something else
    # The odds of the tried moves are shared out again; those of the rest stay. A little is added to each, more for a verified correction: it must be able to win over a move the network is sure of.
    s = per(D, D["tgt"]); D["tgt"] = (D["tgt"] / s[D["row"]]).astype(np.float32); return noise
def gather(D, ix, C):
    ro, rc = (np.concatenate([np.arange(D[a][i], D[a][i] + D[b][i]) for i in ix]) for a, b in (("o0", "no"), ("c0", "nc"))); m = len(ix); z = np.zeros(m, np.float32); f = lambda a: np.ascontiguousarray(a.astype(np.float32))
    far = np.isfinite(D["far"][ix]); v = np.where(np.isfinite(D["v"][ix]), D["v"][ix], 0); goal = np.where(far, (1 - C["far"]) * v + C["far"] * np.nan_to_num(D["far"][ix]), v)
    wv = np.where(far, C["value_far"], np.isfinite(D["v"][ix])) * C["value"]; wt = np.where(D["taught"][ix], np.where(D["why"][ix] == 3, C["fix"], np.where(D["turned"][ix], C["turned"], 1.0)), C["hold"])
    return dict(glob=f(D["glob"][ix]), nc=np.ascontiguousarray(D["nc"][ix]), ci=np.ascontiguousarray(D["ci"][rc]), cn=f(D["cn"][rc]), no=np.ascontiguousarray(D["no"][ix]), oi=np.ascontiguousarray(D["oi"][ro]), on=f(D["on"][ro]), pick=np.zeros(m, np.int32), old=z, adv=z, ret=f(goal), wp=z, wv=f(wv), wt=f(wt), teach=f(D["tgt"][ro]))
def batches(D, ix, C, micro=64): ix = ix[np.argsort((D["nc"] + D["no"])[ix], kind="stable")]; return [gather(D, ix[b:b + micro], C) for b in range(0, len(ix), micro)], ix
def marks(tr, D, C, ten=10):
    """How the network does on lessons it has not seen. `gain`: points of win rate per decision that its odds are worth more than those of the network the lesson was made with, judged by deals that had no say in either (so luck cannot flatter it). `calm`: the same with no move counted as more than 10 points better or worse than the rest, because a few lessons with huge differences make `gain` jump about."""
    B, ix = batches(D, np.arange(len(D["nc"])), C, 128); out = tr.eval(B); lp = np.zeros(len(D["prior"]), np.float64); val = np.zeros(len(ix)); at = 0
    for (l, v), b in zip(out, B): i = ix[at:at + len(v)]; at += len(v); val[i] = v; lp[np.concatenate([np.arange(D["o0"][j], D["o0"][j] + D["no"][j]) for j in i])] = l
    top = np.full(len(ix), -1e30); np.maximum.at(top, D["row"], lp); e = np.exp(lp - top[D["row"]]); pi = e / per(D, e)[D["row"]]; ok = np.isfinite(D["q"]) & (D["seen"] > 0); q = np.where(ok, D["q"], 0); T = D["taught"]
    def worth(p): p = p * ok; m = np.maximum(per(D, p), 1e-12); return per(D, p * q) / m
    def best(p): o = np.lexsort((-(p * ok + ok * 1e-9), D["row"])); return o[np.unique(D["row"][o], return_index=True)[1]]
    b0, b1, bt = best(D["prior"]), best(pi), best(np.where(ok, np.exp(np.clip(D["adv"] * 50, -20, 20)), 0)); soft, hard, r = 50 * (worth(pi) - worth(D["prior"])), 50 * (q[b1] - q[b0]), {}; q = np.clip(q - worth(D["prior"])[D["row"]], -0.2, 0.2); calm = 50 * (worth(pi) - worth(D["prior"]))
    far = np.isfinite(D["far"]); hold = ~T; kl = per(D, np.where(D["prior"] > 1e-9, D["prior"] * (np.log(np.maximum(D["prior"], 1e-9)) - np.log(np.maximum(pi, 1e-9))), 0))
    for name, w in (("all", T), ("ten", T & (D["lead"] < ten)), ("others", T & (D["lead"] >= ten))):
        if w.sum() > 20: k = w.sum() ** .5; r[name] = dict(n=int(w.sum()), gain=round(float(soft[w].mean()), 3), pm=round(float(1.96 * soft[w].std() / k), 3), calm=round(float(calm[w].mean()), 3), calm_pm=round(float(1.96 * calm[w].std() / k), 3), first=round(float(hard[w].mean()), 3), first_pm=round(float(1.96 * hard[w].std() / k), 3), agrees=round(float((b1 == bt)[w].mean()), 4), changed=round(float((b1 != b0)[w].mean()), 4), value=round(float(np.sqrt(np.nanmean((val - D["v"])[w] ** 2))), 4), value_far=round(float(np.sqrt(np.mean((val - D["far"])[w & far] ** 2))), 4) if (w & far).any() else None)
    r["moved"] = round(float(kl[hold].mean()), 5) if hold.any() else None; return r
if __name__ == "__main__":
    out = os.path.abspath(sys.argv[1]); C = dict(init=os.environ.get("NET", ""), lessons="", minibatch=512, micro=64, lr=3e-5, epochs=1.0, tau=0.03, trust=1.0, value=1.0, value_far=2.0, far=0.5, fix=2.0, turned=2.0, hold=1.0, anchor=0.0, max_grad=0.5, slow=0.01, test=0.12, window=200000, threads=3, marks=1, note="", mark_every=0)
    for a in sys.argv[2:]: k, v = a.split("=", 1); assert k in C, k; C[k] = type(C[k])(v)
    os.makedirs(out, exist_ok=True); state = out + "/state.npz"; log = lambda x: (print(x, flush=True), open(out + "/log.txt", "a").write(x + "\n"))
    # `init` is the champion: where the training starts, and what `anchor` pulls towards.
    pack = fast.Pack(C["init"] + "/scorer-model.json"); base = pack.w.copy(); m, v, mean, steps, used = np.zeros_like(pack.w), np.zeros_like(pack.w), pack.w.copy(), 0, {}
    if os.path.exists(state): z = np.load(state, allow_pickle=True); pack.w[:], m[:], v[:], mean[:], steps, used = z["w"], z["m"], z["v"], z["mean"], int(z["steps"]), json.loads(str(z["used"]))
    files = sorted((f for d in C["lessons"].split(",") for f in glob.glob(d + "/*.json")), key=os.path.getmtime); got, n = [], 0
    for f in reversed(files): # the newest `window` decisions: older lessons were given with older networks and older rules
        if n < C["window"] or "/fix-" in f: d = load(f); got.append((f, d)); n += len(d["nc"])
    got = got[::-1]; D = join([d for _, d in got]); test = held(D, C["test"]); noise = study(D, C["tau"], C["trust"])
    sub = lambda w: join([{k: (x[w] if len(x) == len(D["nc"]) else x[np.repeat(w, D["no"])] if len(x) == len(D["row"]) else x[np.repeat(w, D["nc"])]) for k, x in D.items() if k not in ("c0", "o0", "row")}])
    T, D = sub(test), sub(~test); N = len(D["nc"]); tr = fast.Trainer(pack, C["threads"]); rng = np.random.default_rng(steps + 1)
    log(f"{N} decisions to learn from ({int(D['taught'].sum())} lessons, {int((D['why'] == 3).sum())} corrections), {len(T['nc'])} held out | between deals a difference varies by {noise[0]**.5*50:.1f} points, the true ones by {noise[1]**.5*50:.1f}")
    if C["marks"]: log(f"step {steps} before {json.dumps(marks(tr, T, C))}")
    F = [load(f) for d in C["lessons"].split(",") for f in glob.glob(d + "/held/*.json")]; F = join(F) if F else None
    if F is not None: study(F, C["tau"], C["trust"], noise)
    def fixes(when):
        """Verified corrections of games never trained on: how often the network now likes the better move best."""
        if F is None: return
        B, ix = batches(F, np.arange(len(F["nc"])), C, 128); at = hit = 0
        for (l, _), b in zip(tr.eval(B), B):
            k = 0
            for n in b["no"]: i = ix[at]; o = F["o0"][i]; hit += int(np.nanargmax(np.where(F["seen"][o:o + n] > 0, F["q"][o:o + n], np.nan)) == np.argmax(l[k:k + n])); k += n; at += 1
        log(f"step {steps} {when}: {hit} of {at} held-out corrections played as they should")
    if C["marks"]: fixes("before")
    todo = int(N * C["epochs"] / C["minibatch"]); order = np.concatenate([rng.permutation(N) for _ in range(int(C["epochs"]) + 1)]); t0 = time.time(); S = np.zeros(6); norms = []
    def save(): np.savez(state + ".part.npz", w=pack.w, m=m, v=v, mean=mean, steps=steps, used=json.dumps(used)); os.replace(state + ".part.npz", state); now = pack.w.copy(); pack.w[:] = mean; pack.save(out + "/mean/scorer-model.json"); pack.w[:] = now
    for i in range(todo):
        ix = order[i * C["minibatch"]:(i + 1) * C["minibatch"]]; g, st = tr.grad(batches(D, ix, C, C["micro"])[0], [0.2, 0.5, 0.0, 1 / len(ix)]); steps += 1
        if C["anchor"]: g += C["anchor"] * (pack.w - base)
        norm = float(np.linalg.norm(g)); norms.append(norm); g *= min(1, C["max_grad"] / (norm + 1e-9)); m += 0.1 * (g - m); v += 0.001 * (g * g - v); pack.w -= C["lr"] * min(1, steps / 20) * (m / (1 - 0.9 ** steps)) / (np.sqrt(v / (1 - 0.999 ** steps)) + 1e-8); tr.refresh(); mean += max(C["slow"], 1 / (steps + 1)) * (pack.w - mean); S += st
        if C["mark_every"] and i % C["mark_every"] == C["mark_every"] - 1: now = pack.w.copy(); pack.w[:] = mean; tr.refresh(); log(f"step {steps} mark {json.dumps(marks(tr, T, C))}"); pack.w[:] = now; tr.refresh()
        if i % 200 == 199: save(); log(f"step {steps} ({i+1}/{todo}) | policy {S[5]/200/C['minibatch']:.4f} value {S[1]/200/C['minibatch']:.4f} grad {np.mean(norms[-200:]):.2f} | {np.linalg.norm(mean-base):.2f} from the champion | {time.time()-t0:.0f}s"); S[:] = 0
    save(); now = pack.w.copy(); pack.w[:] = mean; tr.refresh()
    if C["marks"]: log(f"step {steps} after {json.dumps(marks(tr, T, C))} | {np.linalg.norm(mean-base):.2f} from the champion | {time.time()-t0:.0f}s {C['note']}"); fixes("after")
