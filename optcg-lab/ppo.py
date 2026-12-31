"""ppo.py OUT_DIR key=value ...: improves the network by playing against itself and a league (proximal policy optimisation). Stop it at any time: the same command goes on from OUT_DIR/state.npz.
Workers (selfplay.ts) play; fastnet/train.so works out the gradient. OUT_DIR/iter-NNNN/scorer-model.json is written every `save` iterations and OUT_DIR/last/ after each one."""
import json, os, shutil, subprocess, sys, time
import numpy as np
import fast
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.abspath(sys.argv[1])
C = dict(init=os.environ.get("MODEL", here + "/.work/model"), iterations=100, decisions=65536, minibatch=4096, micro=64, epochs=1, lr=3e-5, lr_final=5e-6, warmup=4, clip=0.2, value=0.5, entropy=0.008, entropy_final=0.002, kl=0.02, max_grad=0.5, workers=4, par=32,
         league=0.3, league_every=10, league_size=8, rules=0.02, save=10, frozen="", gamma=0.995, lam=0.5, turnlam=0.95, vlam=0.95, field=0.5, twist=0.0, greedy=0.5, seed="ppo", leaders="", thin=0.3, anchor=0.0, habit=0.0, ways=1, side=0.3, world=0.0, ponder=0.0, tries=4, soft=0.03, trust=0.6, teach=1.0, lessons=512, replay=5, slow=0.0, pull=0.0, hero="", foes="", combo=0.0)
for a in sys.argv[2:]: k, v = a.split("=", 1); assert k in C, k; C[k] = type(C[k])(v)
os.makedirs(out, exist_ok=True); json.dump(C, open(out + "/config.json", "w"), indent=1); state = out + "/state.npz"; tmp = f"/dev/shm/{os.path.basename(out)}-{os.getpid()}"; os.makedirs(tmp)
log = lambda x: (print(x, flush=True), open(out + "/log.txt", "a").write(x + "\n"))
pack = fast.Pack((out + "/last" if os.path.exists(state) else C["init"]) + "/scorer-model.json"); m, v, it, pool = np.zeros_like(pack.w), np.zeros_like(pack.w), 0, {}; steps = 0
if os.path.exists(state): z = np.load(state, allow_pickle=True); pack.w[:] = z["w"]; m[:], v[:], it, steps = z["m"], z["v"], int(z["it"]), int(z["steps"]); pool = json.loads(str(z["pool"]))
else: pool = {os.path.abspath(C["init"]): [0, 0]}
# The steps are mostly noise: the average of the weights along the way plays better than any of them. With slow > 0 the average is what is saved, measured and put in the league; each iteration it moves by `slow` towards the weights in training, and they by `pull` towards it.
mean = pack.w.copy()
if os.path.exists(state) and "mean" in z: mean[:] = z["mean"]
calm = fast.Pack(out + "/last/scorer-model.json" if os.path.exists(state) else C["init"] + "/scorer-model.json")
fixed = [os.path.abspath(x) for x in C["frozen"].split(",") if x]
for d in fixed: pool.setdefault(d, [0, 0])
if not os.path.exists(out + "/last/scorer-model.json"): pack.save(out + "/last/scorer-model.json")
arg = json.dumps({k: C[k] for k in ("par", "gamma", "lam", "turnlam", "vlam", "field", "twist", "greedy", "habit", "ways", "side", "world", "ponder", "tries", "soft", "trust", "hero", "combo")} | {"foes": {k: float(v) for k, v in (x.split(":") for x in C["foes"].split(",") if x)}} | ({"leaders": C["leaders"].split(",")} if C["leaders"] else {}))
crew = [subprocess.Popen([here + "/run.sh", "selfplay.ts", arg], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(C["workers"])]
tr = fast.Trainer(pack, int(os.environ.get("THREADS", "4"))); G, CN, ON = pack.widths; rng = np.random.default_rng(it + 1)
KIND = dict(glob=("n", G), nc=("n", 1), ci=("C", 2), cn=("C", CN), no=("n", 1), oi=("K", 6), on=("K", ON), pick=("n", 1), old=("n", 1), adv=("n", 1), ret=("n", 1), value=("n", 1), lead=("n", 1), foe=("n", 1), teach=("K", 1), wt=("n", 1), use=("n", 1), vw=("n", 1)); INTS = {"nc", "ci", "no", "oi", "pick", "lead", "foe"}
def read(path, sizes):
    r, at = {}, 0
    for k in KIND: r[k] = np.fromfile(path, np.int32 if k in INTS else np.float32, sizes[k], offset=at).reshape(-1, *([KIND[k][1]] if KIND[k][1] > 1 else [])); at += sizes[k] * 4
    os.remove(path); return r
def gather(D, ix):
    """The decisions `ix` as one batch."""
    ro, rc = np.concatenate([np.arange(D["o0"][i], D["o0"][i] + D["no"][i]) for i in ix]), np.concatenate([np.arange(D["c0"][i], D["c0"][i] + D["nc"][i]) for i in ix]); pick = {"n": ix, "C": rc, "K": ro}; n = len(ix)
    return {k: np.ascontiguousarray(D[k][pick[KIND[k][0]]]) for k in KIND} | dict(wp=np.ascontiguousarray(D["w"][ix] * D["use"][ix]), wv=np.ascontiguousarray(D["w"][ix] * D["vw"][ix]), wt=np.zeros(n, np.float32))
def index(D): D["c0"], D["o0"] = np.concatenate([[0], np.cumsum(D["nc"])[:-1]]), np.concatenate([[0], np.cumsum(D["no"])[:-1]]); return D
book = []  # the lessons of the last iterations: positions looked at with care, and how likely each move should be
base = pack.w.copy() if C["anchor"] else None
while it < C["iterations"]:
    it += 1; t0 = time.time(); names = [d for d in pool if not (C["frozen"] and d not in fixed)] if C["frozen"] else list(pool)
    # Harder opponents are met more often.
    hard = np.array([(1 - pool[d][0] / pool[d][1] if pool[d][1] >= 20 else 0.5) ** 2 + 0.02 for d in names]); share = C["league"] * hard / hard.sum()
    for i, p in enumerate(crew): p.stdin.write(json.dumps(dict(net=out + "/last", league=list(zip(names, share.tolist())), rules=C["rules"], decisions=C["decisions"] // len(crew), out=f"{tmp}/{i}.bin", seed=f"{C['seed']}-{it}-{i}")) + "\n"); p.stdin.flush()
    rs = []
    for i, p in enumerate(crew): l = p.stdout.readline(); assert l, "a worker stopped"; rs.append(json.loads(l))
    t1 = time.time(); parts = [read(f"{tmp}/{i}.bin", r["sizes"]) for i, r in enumerate(rs)]; D = {k: np.concatenate([p[k] for p in parts]) for k in KIND}; del parts
    index(D); n = len(D["nc"])
    k = D["use"] > 0; ev = 1 - np.var((D["ret"] - D["value"])[D["vw"] == 1]) / np.var(D["ret"][D["vw"] == 1]); spread = D["adv"][k].std(); D["adv"] = (D["adv"] - D["adv"][k].mean()) / (spread + 1e-6); size = D["nc"] + D["no"]; res, meet = {}, {}
    for r in rs:
        for k, (a, b) in r["results"].items(): x = res.setdefault(k, [0, 0]); x[0] += a; x[1] += b
    for k, (a, b) in res.items():
        if k in pool: pool[k][0] = pool[k][0] * 0.8 + a; pool[k][1] = pool[k][1] * 0.8 + b
    f = (it - 1) / max(1, C["iterations"] - 1); lr = (C["lr"] + (C["lr_final"] - C["lr"]) * f) * min(1, it / max(1, C["warmup"])); ent = C["entropy"] + (C["entropy_final"] - C["entropy"]) * f; S = np.zeros(6); seen = 0; stop = False; norms = []
    # Where one move was all but certain there is little to learn: only a share `thin` of those decisions is used, each counting for more.
    sure = D["old"] > np.log(0.97); D["w"] = np.where(sure, 1 / C["thin"], 1).astype(np.float32)
    if D["wt"].any():
        L = index(gather(D | {"w": np.ones(n, np.float32)}, np.flatnonzero(D["wt"]))); L["w"] = np.ones(len(L["nc"]), np.float32); book = [*book, L][-C["replay"]:]
    if book: B = index({k: np.concatenate([x[k] for x in book]) for k in [*KIND, "w"]})
    for e in range(C["epochs"]):
        order = rng.permutation(np.flatnonzero(~sure | (rng.random(n) < C["thin"]))); used = len(order)
        for a in range(0, used - C["minibatch"] // 2, C["minibatch"]):
            ix = order[a:a + C["minibatch"]]; ix = ix[np.argsort(size[ix])]; tot = float(D["w"][ix].sum()); todo = [gather(D, ix[b:b + C["micro"]]) for b in range(0, len(ix), C["micro"])]
            if book:
                les = np.sort(rng.choice(len(B["nc"]), min(C["lessons"], len(B["nc"])), replace=False)); les = les[np.argsort((B["nc"] + B["no"])[les])]
                for b in range(0, len(les), C["micro"]): x = gather(B, les[b:b + C["micro"]]); x["wp"], x["wv"], x["wt"] = np.zeros_like(x["wp"]), np.zeros_like(x["wv"]), np.full(len(x["nc"]), C["teach"] * tot / len(les), np.float32); todo.append(x)
            g, st = tr.grad(todo, [C["clip"], C["value"], ent, 1 / tot])
            if st[3] / tot > 3 * C["kl"]: stop = True; break
            if base is not None: g += C["anchor"] * (pack.w - base)
            norm = float(np.linalg.norm(g)); norms.append(norm); g *= min(1, C["max_grad"] / (norm + 1e-9)); steps += 1
            m += 0.1 * (g - m); v += 0.001 * (g * g - v); pack.w -= lr * (m / (1 - 0.9 ** steps)) / (np.sqrt(v / (1 - 0.999 ** steps)) + 1e-8); tr.refresh(); S += st; seen += tot
        if stop or S[3] / max(seen, 1) > C["kl"]: break
    if C["slow"]: mean += C["slow"] * (pack.w - mean); pack.w += C["pull"] * (mean - pack.w); tr.refresh()
    else: mean[:] = pack.w
    calm.w[:] = mean; pack.save(out + "/last/scorer-model.json"); games = sum(r["games"] for r in rs); lw = {os.path.basename(k) or k: f"{100*a/b:.0f}%/{b}" for k, (a, b) in res.items()}
    told = f" | {sum(r['lessons'] for r in rs)} lessons, {sum(r['changed'] for r in rs)} with another move first, loss {S[5]/max(C['teach'],1e-9)/seen:.3f}" if book else ""
    if C["hero"]: t = {k: sum(r[k] for r in rs) for k in ("plain", "chains", "chainedGames", "chainedWon", "plainWon", "idea", "ideaChains", "ideaWon")}; told += f" | {C['hero']} by itself: {t['plain']} games, won {100*t['plainWon']/max(1, t['plain']):.1f}%, {t['chains']/max(1, t['plain']):.2f} combos a game, won {100*t['chainedWon']/max(1, t['chainedGames']):.0f}% of the {t['chainedGames']} with one; trying the combo: {t['idea']} games, won {100*t['ideaWon']/max(1, t['idea']):.1f}%, {t['ideaChains']/max(1, t['idea']):.2f} a game"
    log(f"it {it} | {n} decisions ({used} used), {games} games, {sum(r['turns'] for r in rs)/max(games,1):.1f} turns, {sum(r['unfinished'] for r in rs)} unfinished | policy {S[0]/seen:+.4f} value {S[1]/seen:.3f} (explains {ev:.2f}) entropy {S[2]/seen:.3f} kl {S[3]/seen:.4f} spread {spread:.3f} clipped {S[4]/seen:.3f} grad {np.mean(norms):.2f}{' stopped early' if stop else ''}{told}{f' | {np.linalg.norm(pack.w - mean):.2f} from the average' if C['slow'] else ''} | league {lw} | play {t1-t0:.0f}s learn {time.time()-t1:.0f}s")
    if C["save"] and it % C["save"] == 0: calm.save(f"{out}/iter-{it:04d}/scorer-model.json")
    if C["league_every"] and it % C["league_every"] == 0 and not C["frozen"]:
        d = f"{out}/iter-{it:04d}"; calm.save(d + "/scorer-model.json"); pool[d] = [0, 0]
        while len(pool) > C["league_size"]: easy = max((k for k in list(pool)[1:-1]), key=lambda k: pool[k][0] / max(pool[k][1], 1)); del pool[easy]
    np.savez(state + ".part.npz", w=pack.w, m=m, v=v, mean=mean, it=it, steps=steps, pool=json.dumps(pool)); os.replace(state + ".part.npz", state)
for p in crew: p.stdin.close()
shutil.rmtree(tmp, ignore_errors=True)
