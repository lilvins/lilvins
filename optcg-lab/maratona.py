"""maratona.py OUT_DIR variant=A|B|C rows=DIR [judge=DIR lessons=DIR] key=value ...: trains W on the choices of the marathon (the rows of `maratona.ts scan`; `judge` for B and C). STATO.md says what the variants are.
Rows that teach: the target is `alpha` on the move to learn and the rest on W's own odds. Rows that hold: W's odds as they are, so that the network stays W where there is nothing to learn. Half of each batch is of either kind.
The value learns the result of the match for the mover; the move never does. The matches held out (a tenth, by id) only say when to stop: every `every` steps the running average of the weights is marked on them, and OUT_DIR/best/ keeps the best mark (and OUT_DIR/at/STEP/ every one, unless keep=0).
plans=DIR adds the matches played with the plans of the matchups on both sides (`piani-partite.ts`; DIR/scan and DIR/judge as `maratona.sh piani` leaves them). There only the plan's own moves teach: where the bot played the move its plan leans to against W's favourite, and the judge confirms it; with hands=1 the opening hands the plan kept or changed against W's advice too, all of them (one hand cannot be judged alone: `maratona.py OUT plans=DIR hands=tell` gives the verdict on all together). study=0: the marathon's choices only hold. plan_share: the part of the rows that teach drawn from the plans. defence=2: a choice in the opponent's turn is drawn twice as often.
maratona.py OUT_DIR memorize=200 ...: the check before any long run: 200 choices learnt by heart.
maratona.py OUT_DIR score=NET_DIR,NET_DIR rows=DIR judge=DIR: on the matches held out, how often each network plays the planner's move where the judge calls it better and where it does not (`follows`). Trains nothing."""
import glob, json, os, sys, time
import numpy as np
import fast
from learn import load, join, per

def gather(D, ix, C, teach, wt):
    ro, rc = (np.concatenate([np.arange(D[a][i], D[a][i] + D[b][i]) for i in ix]) for a, b in (("o0", "no"), ("c0", "nc"))); m = len(ix); z = np.zeros(m, np.float32); f = lambda a: np.ascontiguousarray(a.astype(np.float32))
    return dict(glob=f(D["glob"][ix]), nc=np.ascontiguousarray(D["nc"][ix]), ci=np.ascontiguousarray(D["ci"][rc]), cn=f(D["cn"][rc]), no=np.ascontiguousarray(D["no"][ix]), oi=np.ascontiguousarray(D["oi"][ro]), on=f(D["on"][ro]), pick=np.zeros(m, np.int32), old=z, adv=z, ret=f(D["z"][ix]), wp=z, wv=f(np.full(m, C["value_on"])), wt=f(wt), teach=f(teach[ro]))
def batches(D, ix, C, teach, wt, micro=64):
    o = np.argsort((D["nc"] + D["no"])[ix], kind="stable"); ix, wt = ix[o], wt[o]; return [gather(D, ix[b:b + micro], C, teach, wt[b:b + micro]) for b in range(0, len(ix), micro)], ix
def onehot(D): t = np.zeros(len(D["prior"]), np.float32); t[D["o0"] + D["pick"]] = 1; return t
def marks(tr, D, C, T, H):
    """On matches never trained on. T: rows that teach, H: rows that hold. `miss`: cross-entropy of the move to learn; `hit`: how often it is the favourite; `moved`: KL from W where nothing is to be learnt; `kept`: how often W's favourite is still the favourite there; `value`: squared error on the result (and W's own)."""
    n = len(D["nc"]); B, ix = batches(D, np.arange(n), C, D["prior"], np.ones(n, np.float32), 128); out = tr.eval(B); lp = np.zeros(len(D["prior"])); val = np.zeros(n); at = 0
    for (l, v), b in zip(out, B): i = ix[at:at + len(v)]; at += len(v); val[i] = v; lp[np.concatenate([np.arange(D["o0"][j], D["o0"][j] + D["no"][j]) for j in i])] = l
    top = np.full(n, -1e30); np.maximum.at(top, D["row"], lp); e = np.exp(lp - top[D["row"]]); pi = e / per(D, e)[D["row"]]; best = lambda p: (lambda o: o[np.unique(D["row"][o], return_index=True)[1]] - D["o0"])(np.lexsort((-p, D["row"])))
    b1 = best(pi); pm = pi[D["o0"] + D["pick"]]; kl = per(D, np.where(D["prior"] > 1e-9, D["prior"] * (np.log(np.maximum(D["prior"], 1e-9)) - np.log(np.maximum(pi, 1e-9))), 0)); r = {}
    if T.any(): r.update(n=int(T.sum()), miss=round(float(-np.log(np.maximum(pm[T], 1e-9)).mean()), 4), hit=round(float((b1 == D["pick"])[T].mean()), 4))
    if H.any(): r.update(held=int(H.sum()), moved=round(float(kl[H].mean()), 5), kept=round(float((b1 == D["fav"])[H].mean()), 4))
    if "jd" in D and D["jd"].any(): j = D["jd"] == 1; f = b1 == D["pick"]; r.update(judged=int(j.sum()), worth=round(50 * float((f * D["gain"])[j].mean()), 4), wrong=round(float(f[j & (D["gain"] < 0)].mean()), 4))
    r.update(value=round(float(((val - D["z"]) ** 2).mean()), 4), value_w=round(float(((D["root"] - D["z"]) ** 2).mean()), 4), same=round(float(np.abs(val - D["root"]).mean()), 4)); return r
def subset(D, keep):
    n = len(D["nc"]); return join([{k: (x[keep] if len(x) == n else x[np.repeat(keep, D["no"])] if len(x) == len(D["row"]) else x[np.repeat(keep, D["nc"])]) for k, x in D.items() if k not in ("c0", "o0", "row")}])
def verdicts(D, folder):
    """Match, move -> mean difference in new deals (`maratona.ts judge`); the last line of a pair counts."""
    J = {}
    for f in sorted(glob.glob(folder + "/judge-*.jsonl")):
        for l in open(f):
            if l.startswith("["): x = json.loads(l); J[(x[0], x[1])] = x[3] if x[2] >= 2 else np.nan
    return np.array([J.get((g, k), np.nan) for g, k in zip(D["gid"].tolist(), D["k"].tolist())])
def follows(D, C, md, nets, log):
    """On the matches held out, the choices where the planner changed W's move and the judge has a verdict: how often each network now plays the planner's move, and what the judge says of what it would play (the planner's move: the verdict; W's old favourite: zero; a third move: not known, counted apart)."""
    S = subset(D, (D["held"] == 1) & (D["pick"] != D["fav"]) & (D["phase"] != 0) & np.isfinite(md)); d = md[(D["held"] == 1) & (D["pick"] != D["fav"]) & (D["phase"] != 0) & np.isfinite(md)]; n = len(d); good = d > 0
    log(f"{n} changed choices held out with a verdict; the planner's move is better in {100 * good.mean():.1f}%; following it always is worth {50 * d.mean():+.3f} points a choice, following it only where it is better {50 * (d * good).mean():+.3f}")
    for name in nets:
        tr = fast.Trainer(fast.Pack(name + "/scorer-model.json"), C["threads"]); B, ix = batches(S, np.arange(n), C, S["prior"], np.ones(n, np.float32), 128); lp = np.zeros(len(S["prior"])); at = 0
        for (l, v), b in zip(tr.eval(B), B): i = ix[at:at + len(v)]; at += len(v); lp[np.concatenate([np.arange(S["o0"][j], S["o0"][j] + S["no"][j]) for j in i])] = l
        o = np.lexsort((-lp, S["row"])); b1 = o[np.unique(S["row"][o], return_index=True)[1]] - S["o0"]; f = b1 == S["pick"]; third = ~f & (b1 != S["fav"]); g = f * d; se = 50 * g.std() / np.sqrt(n)
        log(f"  {name}: plays the planner's move in {100 * f.mean():.1f}% ({100 * f[good].mean():.1f}% where it is better, {100 * f[~good].mean():.1f}% where it is not), a third move in {100 * third.mean():.1f}%; worth {50 * g.mean():+.3f} points a choice (±{1.96 * se:.3f})")
if __name__ == "__main__":
    out = os.path.abspath(sys.argv[1]); C = dict(init=os.environ.get("NET", ""), rows="", judge="", lessons="", variant="A", score="", only98=0, least=0.0, by_gain=0, teach_share=0.5, stop="miss", part=1.0, mulligan=0, plans="", study=1, hands="0", plan_share=0.25, defence=1.0, minibatch=512, micro=64, lr=3e-5, max_grad=0.5, slow=0.01, alpha=0.8, value=0.25, value_on=1.0, steps=2000, every=100, patience=3, threads=3, memorize=0, seed=1, lesson_share=0.25, tau=0.03, files=0, note="", keep=1)
    for a in sys.argv[2:]: k, v = a.split("=", 1); assert k in C, k; C[k] = type(C[k])(v)
    os.makedirs(out, exist_ok=True); log = lambda x: (print(x, flush=True), open(out + "/log.txt", "a").write(x + "\n")); rng = np.random.default_rng(C["seed"]); t0 = time.time()
    files = sorted(glob.glob(C["rows"] + "/rows-*.json")); files = files[:C["files"]] if C["files"] else files; Ds = [load(f) for f in files]; Ps = [load(f) for f in sorted(glob.glob(C["plans"] + "/scan/rows-*.json"))] if C["plans"] else []
    for k, d in enumerate(Ds + Ps): d.setdefault("lean", np.zeros(len(d["nc"]), np.int32)); d["src"] = np.full(len(d["nc"]), int(k >= len(Ds)), np.int32)  # src 1: a match played with the plans
    D = join(Ds + Ps); del Ds, Ps; n = len(D["nc"]); log(f"{n} choices of {len(np.unique(D['gid'] + 1000000 * D['src']))} matches read in {time.time()-t0:.0f}s | {json.dumps({k: v for k, v in C.items() if k != 'init'})}")
    changed = D["pick"] != D["fav"]; mull = D["phase"] == 0; held = D["held"] == 1; V = C["variant"]; plan = D["src"] == 1; ours = plan & changed & (D["lean"] == 1)  # ours: the bot played the move its plan leans to, against W's favourite
    if C["score"]: follows(D, C, verdicts(D, C["judge"]), C["score"].split(","), log); sys.exit(0)
    if V == "A": teach = changed & ~mull & (D["taste"] != 1); drop = changed & ~mull & (D["taste"] == 1)
    else:
        md = verdicts(D, C["judge"]); md = np.where(plan, verdicts(D, C["plans"] + "/judge"), md) if C["plans"] else md; judged = np.isfinite(md); teach = changed & ~mull & judged & (md > C["least"]) & ~plan; drop = np.zeros(n, bool); D["gain"] = np.where(judged & changed & ~mull, md, 0).astype(np.float32); D["jd"] = (judged & changed & ~mull).astype(np.int32)
        if C["only98"]: teach &= D["lead"] >= 10  # the ten main Leaders come first in leaders.ts: with them nothing is taught
        if not C["study"]: teach[:] = False
        if C["plans"]:
            tp = ours & ~mull & judged & (md > C["least"]); th = ours & mull; hd = md[th & judged]; se = 50 * hd.std() / np.sqrt(max(1, len(hd)))
            log(f"matches with the plans: {int(plan.sum())} choices, {int((plan & changed).sum())} changed, {int((ours & ~mull).sum())} of them the plan's own moves, judged {int((ours & ~mull & judged).sum())}, confirmed {int(tp.sum())} | opening hands: {int((plan & mull).sum())}, the plan's own {int(th.sum())}, all together worth {50 * hd.mean() if len(hd) else 0:+.2f} points (±{1.96 * se:.2f}) on {len(hd)} judged")
            if C["hands"] == "tell": sys.exit(0)
            teach |= tp | (th if C["hands"] == "1" else False)
        log(f"judged {int((judged & changed).sum())} of {int((changed & ~mull).sum())} changed choices; the planner's move stays better in {int(teach.sum())} ({100 * teach.sum() / max(1, (judged & changed).sum()):.1f}%), mean difference {50 * np.nanmean(md[changed & judged]):.2f} points")
    if not C["mulligan"]: drop = drop | (mull & ~plan)  # with the marathon's rules the opening hand was judged without seeing it (fixed in 3c2b58): those choices carry no weight, not even to hold the network still. mulligan=1: as the attempts of 30 December were trained
    hold = ~teach & ~drop; one = onehot(D); a = np.where(teach, C["alpha"], 0.0)[D["row"]]; target = ((1 - a) * D["prior"] + a * one).astype(np.float32)
    some = (D["game"] // 10) % 1000 < 1000 * C["part"]  # part<1: fewer matches to learn from, to see what more matches would give
    tr_T, tr_H, te_T, te_H = np.flatnonzero(teach & ~held & some), np.flatnonzero(hold & ~held & some), teach & held, hold & held
    if C["memorize"]: tr_T = rng.choice(tr_T, C["memorize"], replace=False); tr_H = tr_T[:0]; target = one  # by heart: the move itself, nothing held
    cnt = np.bincount(D["lead"][tr_T], minlength=200).astype(float); med = np.median(cnt[cnt > 0]); p = 1 / np.clip(cnt[D["lead"][tr_T]], med / 3, med * 3); p = p * np.clip(np.where(mull[tr_T], C["least"], md[tr_T]), max(C["least"], 1e-3), 0.3) if C["by_gain"] else p; p = p * np.where(D["own"][tr_T] == 0, C["defence"], 1.0); ip = plan[tr_T]
    if ip.any() and not ip.all(): p[ip] *= C["plan_share"] / p[ip].sum(); p[~ip] *= (1 - C["plan_share"]) / p[~ip].sum()
    p /= p.sum()
    log(f"variant {V}: {len(tr_T)} rows teach and {len(tr_H)} hold, of {int((~held).sum())}; held out {int(te_T.sum())} and {int(te_H.sum())} of {int(held.sum())} | {int((cnt > 0).sum())} Leaders, median {med:.0f} rows that teach, most {cnt.max():.0f}")
    L = None
    if V == "C":  # the lessons of lessons.ts, with the target of learn.py
        import learn; L = join([load(f) for f in sorted(glob.glob(C["lessons"] + "/*.json"))]); learn.study(L, C["tau"]); L["z"] = np.where(np.isfinite(L["far"]), L["far"], np.where(np.isfinite(L["v"]), L["v"], 0)).astype(np.float32); lt = np.flatnonzero(L["taught"] & ~learn.held(L, 0.1)); log(f"{len(lt)} lessons that teach, of {len(L['nc'])}")
    pack = fast.Pack(C["init"] + "/scorer-model.json"); base = pack.w.copy(); m, v, mean, steps = np.zeros_like(pack.w), np.zeros_like(pack.w), pack.w.copy(), 0; tr = fast.Trainer(pack, C["threads"])
    T = {k: (x[held] if len(x) == n else x[np.repeat(held, D["no"])] if len(x) == len(D["row"]) else x[np.repeat(held, D["nc"])]) for k, x in D.items() if k not in ("c0", "o0", "row")}; T = join([T]); TT, TH = te_T[held], te_H[held]
    # the marks read every held-out row that teaches and 8,000 of those that hold, always the same ones
    keep = TT.copy() | (T["jd"] == 1 if "jd" in T else False); keep[np.random.default_rng(7).choice(np.flatnonzero(TH), min(8000, int(TH.sum())), replace=False)] = True; nT = len(T["nc"]); T = join([{k: (x[keep] if len(x) == nT else x[np.repeat(keep, T["no"])] if len(x) == len(T["row"]) else x[np.repeat(keep, T["nc"])]) for k, x in T.items() if k not in ("c0", "o0", "row")}]); TT, TH = TT[keep], TH[keep]
    def mark(tag):
        if C["memorize"]: sub = {k: (x[S] if len(x) == n else x[np.repeat(S, D["no"])] if len(x) == len(D["row"]) else x[np.repeat(S, D["nc"])]) for k, x in D.items() if k not in ("c0", "o0", "row")}; r = marks(tr, join([sub]), C, np.ones(len(tr_T), bool), np.zeros(len(tr_T), bool))
        else: r = marks(tr, T, C, TT, TH)
        log(f"step {steps} {tag} {json.dumps(r)} | {np.linalg.norm(mean - base):.2f} from W | {time.time()-t0:.0f}s"); return r
    if C["memorize"]: S = np.zeros(n, bool); S[tr_T] = True
    r0 = mark("before"); key = (lambda r: r.get("miss", 9e9)) if C["stop"] == "miss" else (lambda r: -r.get("worth", -9e9)); best, bad, half = (key(r0), 0), 0, int(C["minibatch"] * C["teach_share"]); S6 = np.zeros(6); norms = []
    for i in range(C["steps"]):
        it = rng.choice(tr_T, C["minibatch"] if not len(tr_H) else half, p=None if C["memorize"] else p); ih = rng.choice(tr_H, C["minibatch"] - len(it), replace=False) if len(tr_H) else tr_H; ix = np.concatenate([it, ih]); B = []
        if L is not None: k = int(len(it) * C["lesson_share"]); ix = np.concatenate([it[k:], ih]); il = rng.choice(lt, k); import learn; B = learn.batches(L, il, dict(far=0.5, value_far=1.0, value=1.0, fix=1.0, turned=1.0, hold=1.0), C["micro"])[0]
        B += batches(D, ix, C, target, np.ones(len(ix), np.float32), C["micro"])[0]; g, st = tr.grad(B, [0.2, C["value"], 0.0, 1 / C["minibatch"]]); steps += 1
        norm = float(np.linalg.norm(g)); norms.append(norm); g *= min(1, C["max_grad"] / (norm + 1e-9)); m += 0.1 * (g - m); v += 0.001 * (g * g - v); pack.w -= C["lr"] * min(1, steps / 20) * (m / (1 - 0.9 ** steps)) / (np.sqrt(v / (1 - 0.999 ** steps)) + 1e-8); tr.refresh(); mean += max(C["slow"], 1 / (steps + 1)) * (pack.w - mean); S6 += st
        if steps % C["every"] == 0:
            log(f"step {steps} | teacher {S6[5]/C['every']/C['minibatch']:.4f} value {S6[1]/C['every']/C['minibatch']:.4f} grad {np.mean(norms[-C['every']:]):.2f}"); S6[:] = 0; now = pack.w.copy(); pack.w[:] = mean; tr.refresh(); r = mark("mark")
            if C["keep"]: pack.save(f"{out}/at/{steps:05d}/scorer-model.json"); json.dump(dict(step=steps, variant=V, **r), open(f"{out}/at/{steps:05d}/mark.json", "w"))
            if C["memorize"]:
                if r["hit"] >= 0.995: log("learnt by heart"); break
            elif key(r) < best[0] - 1e-4: best, bad = (key(r), steps), 0; pack.save(out + "/best/scorer-model.json"); os.path.exists(C["init"] + "/hands.json") and open(out + "/best/hands.json", "wb").write(open(C["init"] + "/hands.json", "rb").read()); json.dump(dict(step=steps, variant=V, **r), open(out + "/best/mark.json", "w"))
            else:
                bad += 1
                if bad >= C["patience"]: log(f"stopped: no better for {bad} marks; best at step {best[1]}, {C['stop']} {abs(best[0])}"); break
            pack.w[:] = now; tr.refresh()
    log(f"done in {time.time()-t0:.0f}s; best at step {best[1]}")
