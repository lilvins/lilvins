"""credit.py NET_DIR STATE.npz [rounds]: how much of the policy gradient is signal, for several ways of sharing the credit among moves: lambda from one move to the next within a turn, and across turns.
Gradients from separate games are compared: noise does not agree with itself, signal does. Each lambda is judged against the others' halves at 0.95 and 1."""
import json, os, subprocess, sys, time, numpy as np
import fast
here = os.path.dirname(os.path.abspath(__file__)); net, state = os.path.abspath(sys.argv[1]), sys.argv[2]; rounds = int(sys.argv[3]) if len(sys.argv) > 3 else 4; LAM = [(1., 1.), (.95, .95), (.8, .8), (.5, .5), (0., 0.), (1., 0.), (1., .5), (.9, .3), (.95, .8)]
src = open(here + "/ppo.py").read(); a, b = src.index("KIND = dict("), src.index("base = pack.w.copy()"); pack = fast.Pack(net + "/scorer-model.json"); G, CN, ON = pack.widths; exec(src[a:b])
cfg = json.dumps(dict(par=32, gamma=.995, lam=1.0, vlam=1.0, field=.7, twist=.15, greedy=.5)); crew = [subprocess.Popen([here + "/run.sh", "selfplay.ts", cfg], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(4)]
tr = fast.Trainer(pack, 4); rng = np.random.default_rng(0); vv = np.load(state)["v"]; W = 1 / np.sqrt(np.sqrt(vv / vv.mean()) + 1e-3); H = [[] for _ in LAM]
for r in range(rounds):
    for i, p in enumerate(crew): p.stdin.write(json.dumps(dict(net=net, league=[], rules=0, decisions=16384, out=f"/dev/shm/sig-{i}.bin", seed=f"sig-{r}-{i}")) + "\n"); p.stdin.flush()
    rs = [json.loads(p.stdout.readline()) for p in crew]; parts = [read(f"/dev/shm/sig-{i}.bin", x["sizes"]) for i, x in enumerate(rs)]
    for h in (0, 1):
        D = {k: np.concatenate([p[k] for p in parts[2 * h:2 * h + 2]]) for k in KIND}; n = len(D["nc"]); D["c0"], D["o0"] = np.concatenate([[0], np.cumsum(D["nc"])[:-1]]), np.concatenate([[0], np.cumsum(D["no"])[:-1]])
        # The advantages came with lambda 1: back to single steps, then forward again with each lambda. A seat's last decision is where the return is exactly the result.
        end = np.abs(np.abs(D["ret"]) - 1) < 1e-7
        delta = np.where(end, D["adv"], D["adv"] - .995 * np.append(D["adv"][1:], 0)); sure = D["old"] > np.log(.97); D["w"] = np.where(sure, 1 / .3, 1).astype(np.float32); ix = np.flatnonzero(~sure | (rng.random(n) < .3)); size = D["nc"] + D["no"]; ix = ix[np.argsort(size[ix])]; same = np.append(np.abs(np.diff(D["glob"][:, 0])) < 1e-6, False); tot = float(D["w"][ix].sum())
        for j, l in enumerate(LAM):
            g, out = 0., np.zeros(n, np.float32)
            for i in range(n - 1, -1, -1): g = delta[i] + (0 if end[i] else .995 * l[0 if same[i] else 1] * g); out[i] = g
            D["adv"] = ((out - out.mean()) / out.std()).astype(np.float32); x, _ = tr.grad([gather(D, ix[b:b + 64]) for b in range(0, len(ix), 64)], [.2, 0., 0., 1 / tot]); H[j].append((x * W).astype(np.float32))
            if j == 1: print(f"round {r} half {h}: {n} decisions, {end.sum()} ends, spread of one step {delta.std():.3f}, of the whole {D["ret"].__sub__(D["value"]).std():.3f}", flush=True)
    k = len(H[0]); 
    for j, l in enumerate(LAM):
        # agreement of a direction found with this lambda with the gradient of games it has not seen
        c = {ref: [float(H[j][a] @ H[ref][b] / np.linalg.norm(H[j][a])) for a in range(k) for b in range(k) if a != b] for ref in (0, 1)}; same = [float(H[j][a] @ H[j][b] / np.linalg.norm(H[j][a]) / np.linalg.norm(H[j][b])) for a in range(k) for b in range(a)]
        print(f"lambda {l}: gain per step {np.mean(c[0])*1e3:.3f} (judge 1), {np.mean(c[1])*1e3:.3f} (judge .95) thousandths; agrees with itself {np.mean(same):.4f} ±{np.std(same)/max(1,len(same))**.5:.4f}; size {np.mean([np.linalg.norm(x) for x in H[j]]):.3f}", flush=True)
for p in crew: p.stdin.close()
