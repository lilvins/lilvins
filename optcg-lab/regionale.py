"""regionale.py: how one of our lists would do at a big regional (1000 players, 11 Swiss rounds), seen from its chair.

  regionale.py play LIST.json RESULTS.jsonl --seed S --pairs N     LIST: {leader, cards}. Plays the matches that matter: every opponent is drawn from the field
      (misure/regionale-campo.json), with a real tournament list of that Leader as often as it was played (field.json). Both sides plan whole turns, as in the world.
      Each opponent is met twice with the same shuffles, going first and second. Leaders come in proportion to the field, not by luck of the draw. Goes on from where it was.
  regionale.py swiss LIST.json RESULTS.jsonl --world PLAY_DECKS.json [--events 4000 --players 1000 --rounds 11 --seed S]
      The tournament: the other 999 are drawn from the field and play each other with the strength their Leader showed in the world's matches (Bradley-Terry); ours wins as often as it did
      in RESULTS, opponent by opponent. Pairings by record. The uncertainty of the strengths is drawn again at every event, so the interval on the mean holds it too.
      PLAY_DECKS: [[leader a, leader b, 1 if a won], ...] of matches played by the planner.

Decided before playing (30 December 2026): Spritz (Enel OP05-098), 320 pairs, a seed drawn on the spot, one time only; no look at the results before the end.
Its win rate against a Leader is pulled towards what its general strength says there, as if that were worth 12 matches: with few matches a Leader a raw share means nothing."""
import collections, json, math, os, queue, random, sys, threading, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + "/world"); opt = lambda n, d=None: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
SHARE = json.load(open(HERE + "/misure/regionale-campo.json"))["field"]; LISTS = json.load(open(HERE + "/field.json"))

def opponents(n, seed):
    """n of them, each Leader as close as whole numbers allow to its share; the rest by chance."""
    r = random.Random(seed); t = sum(SHARE.values()); want = {l: n * k / t for l, k in SHARE.items()}; out = [l for l, x in want.items() for _ in range(int(x))]; left = {l: x - int(x) for l, x in want.items()}
    while len(out) < n: l = r.choices(list(left), list(left.values()))[0]; out.append(l); left[l] = 0
    r.shuffle(out); return [(l, r.choices([c for _, c in LISTS[l]], [k for k, _ in LISTS[l]])[0]) for l in out]
def play():
    import tick
    me = json.load(open(sys.argv[2])); out = sys.argv[3]; seed, n = opt("--seed"), int(opt("--pairs")); have = {x["k"] for x in map(json.loads, open(out)) if x["seed"] == seed} if os.path.exists(out) else set(); todo = queue.SimpleQueue(); left = 0
    side = lambda i, l, c: dict(id=i, leader=l, cards=dict(sorted(c.items())), tactics=[], taste=[], level="forte", faults=[])
    for q, (l, c) in enumerate(opponents(n, seed)):
        for f in (0, 1):
            if 2 * q + f not in have: todo.put((2 * q + f, l, dict(id=str(2 * q + f), seed=f"{seed}/{q}", a=side("me", me["leader"], me["cards"]), b=side("foe", l, c), first=f, lean=True, pilot=""))); left += 1
    B = tick.Bench(); lock = threading.Lock(); done = [0]; t0 = time.time(); F = open(out, "a")
    def go(w):
        on = {}
        while True:
            while len(on) < 3:
                try: j = todo.get_nowait()
                except queue.Empty: break
                on[j[2]["id"]] = j; w.stdin.write(json.dumps(j[2]) + "\n"); w.stdin.flush()
            if not on: return
            x = json.loads(w.stdout.readline()); k, l, _ = on.pop(x["id"])
            with lock:
                if "error" in x: print("broken", x, flush=True); continue
                F.write(json.dumps(dict(k=k, l=l, w=0.5 if x["won"] is None else 1 - x["won"], t=x["turns"], seed=seed)) + "\n"); F.flush(); done[0] += 1
                if done[0] % 40 == 0: print(f"{done[0]} of {left}, {time.time() - t0:.0f} s", flush=True)
    t = [threading.Thread(target=go, args=(w,)) for w in B.w]; [x.start() for x in t]; [x.join() for x in t]; B.close(); print(f"{done[0]} matches in {time.time() - t0:.0f} s")

def swiss():
    import numpy as np
    me = json.load(open(sys.argv[2])); R = [json.loads(l) for l in open(sys.argv[3])]; G = json.load(open(opt("--world"))); E, N, T = int(opt("--events", 4000)), int(opt("--players", 1000)), int(opt("--rounds", 11)); r = np.random.default_rng(int(opt("--seed", 1)))
    L = sorted(set(SHARE) | {x for a, b, _ in G for x in (a, b)}); I = {l: i for i, l in enumerate(L)}; m = len(L); a = np.array([I[g[0]] for g in G]); b = np.array([I[g[1]] for g in G]); w = np.array([float(g[2]) for g in G]); keep = a != b; a, b, w = a[keep], b[keep], w[keep]
    s = np.zeros(m); sd = 0.7 # a Leader nobody knows is average
    for _ in range(50):
        p = 1 / (1 + np.exp(s[b] - s[a])); g = -s / sd ** 2; np.add.at(g, a, w - p); np.add.at(g, b, p - w); v = p * (1 - p); H = np.eye(m) / sd ** 2; np.add.at(H, (a, a), v); np.add.at(H, (b, b), v); np.add.at(H, (a, b), -v); np.add.at(H, (b, a), -v); d = np.linalg.solve(H, g); s += d
        if abs(d).max() < 1e-9: break
    C = np.linalg.cholesky(np.linalg.inv(H)); share = np.array([SHARE.get(l, 0) for l in L], float); share /= share.sum(); won, cnt = np.zeros(m), np.zeros(m)
    for x in R: won[I[x["l"]]] += x["w"]; cnt[I[x["l"]]] += 1
    def ours(s, won):
        """Its general strength on this scale, then opponent by opponent."""
        z = 0.0
        for _ in range(60): q = 1 / (1 + np.exp(s - z)); z += np.clip((won - cnt * q).sum() / max(1e-9, (cnt * q * (1 - q)).sum()), -1, 1)
        return z, (won + 12 / (1 + np.exp(s - z))) / (cnt + 12)
    z, p0 = ours(s, won); score, met, hits = np.zeros(E, int), np.zeros((T, m)), np.zeros((T, m)); every = np.zeros(T + 1); means = []
    pairs = collections.defaultdict(list); [pairs[x["k"] // 2].append(x) for x in R]; pairs = [v for v in pairs.values()]
    for e in range(E):
        if e % 20 == 0: # another world as likely as ours: strengths, and our matches drawn again by pairs
            ss = s + C @ r.standard_normal(m); won, cnt = np.zeros(m), np.zeros(m)
            for i in r.integers(len(pairs), size=len(pairs)):
                for x in pairs[i]: won[I[x["l"]]] += x["w"]; cnt[I[x["l"]]] += 1
            _, p = ours(ss, won)
        who = r.choice(m, size=N, p=share); pts = np.zeros(N, int); who[0] = -1
        for t in range(T):
            o = np.lexsort((r.random(N), -pts)); x, y = o[0::2], o[1::2]; i = np.where((x == 0) | (y == 0))[0][0]; foe = who[y[i] if x[i] == 0 else x[i]]
            q = 1 / (1 + np.exp(ss[who[y]] - ss[who[x]])); up = r.random(len(x)) < q; mine = r.random() < p[foe]; up[i] = mine if x[i] == 0 else not mine; met[t, foe] += 1; hits[t, foe] += mine; pts[np.where(up, x, y)] += 1
        score[e] = pts[0]; every += np.bincount(pts, minlength=T + 1) / N
    blocks = score[: E // 20 * 20].reshape(-1, 20); mean = score.mean(); noise = blocks.var(axis=1, ddof=1).mean() / 20; spread = math.sqrt(max(0, blocks.mean(axis=1).var(ddof=1) - noise))
    k = sum(x["w"] for x in R); y = [sum(x["w"] for x in v) / len(v) for v in pairs]; h = 1.96 * np.std(y, ddof=1) / math.sqrt(len(y)); print(f"played: {k:g} of {len(R)}, {100 * k / len(R):.1f}% [{100 * (np.mean(y) - h):.1f}, {100 * (np.mean(y) + h):.1f}]; first {100 * np.mean([x['w'] for x in R if x['k'] % 2 == 0]):.0f}%, second {100 * np.mean([x['w'] for x in R if x['k'] % 2]):.0f}%")
    print(f"{E} events of {N} players, {T} rounds: {mean:.2f} wins on average [{mean - 1.96 * spread:.2f}, {mean + 1.96 * spread:.2f}]; typical {int(np.median(score))}-{T - int(np.median(score))}; middle 80% of events {int(np.quantile(score, .1))} to {int(np.quantile(score, .9))}")
    print("wins      ours   anybody"); [print(f"{q:2}-{T - q:<2}  {100 * np.mean(score == q):6.1f}%  {100 * every[q] / E:6.1f}%") for q in range(T, -1, -1)]
    for q in (T, T - 1, T - 2, T - 3): print(f"at least {q} wins: {100 * np.mean(score >= q):.1f}% (anybody {100 * every[q:].sum() / E:.1f}%)")
    print("round by round, wins:", " ".join(f"{100 * hits[t].sum() / met[t].sum():.0f}%" for t in range(T))); M = met.sum(0); raw = collections.defaultdict(list); [raw[x["l"]].append(x["w"]) for x in R]
    for i in np.argsort(-M)[:24]: l = L[i]; print(f"{l:9} in the field {100 * share[i]:4.1f}%  met {100 * M[i] / M.sum():4.1f}%  matches {sum(raw[l]):g}/{len(raw[l])}  used {100 * p0[i]:.0f}%")
if __name__ == "__main__":
    if len(sys.argv) < 4 or sys.argv[1] not in ("play", "swiss"): sys.exit(__doc__)
    if "--share" in sys.argv: # OP17-039=13.7,...: other shares, in %, for some Leaders; the rest keep their proportions
        new = {k: float(v) for k, v in (x.split("=") for x in opt("--share").split(","))}; rest = sum(v for k, v in SHARE.items() if k not in new); SHARE = {k: new.get(k, v * (100 - sum(new.values())) / rest) for k, v in SHARE.items()}
    globals()[sys.argv[1]]()
