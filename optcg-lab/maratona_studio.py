"""maratona_studio.py SCAN_DIR [JUDGE_DIR] [OUT.json]: the counts of misure/maratona.md, from what `maratona.ts scan` and `judge` wrote. The questions and their definitions were written before this was run.
Intervals are 95%; where choices of the same match are not independent the unit is the match. Many comparisons at once (one per Leader): Benjamini-Hochberg at 5%."""
import collections, glob, json, math, os, re, sys
import numpy as np
scan, judge, out = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "", sys.argv[3] if len(sys.argv) > 3 else ""
TYPES = ["mulligan", "carta", "effetto", "DON!!", "attiva", "attacco", "blocco", "counter", "evento counter", "trigger", "passa"]
G, R = {}, []
for f in sorted(glob.glob(scan + "/scan-*.jsonl")):
    for l in open(f):
        x = json.loads(l)
        if isinstance(x, dict): G[x["gid"]] = x
        else: R.append(x)
N = len(G); assert all(g["same"] for g in G.values()); print(f"{N} matches, {len(R)} lines of choices, held out {sum(g['held'] for g in G.values())}")
asked = [r for r in R if r[8] >= 0]; A = np.array([[(-9 if v is None else v) if not isinstance(v, str) else 0 for v in r[:20]] for r in asked], float); ab = [r for r in R if r[20]]
gid, k, turn, side, phase, pend, own, tc, tf, chg, pF, pC, val, nOff, likeC, likeF, myL, foeL, faceC, faceF = A.T; gid = gid.astype(int); side = side.astype(int)
z = 1.96; phi = lambda x: 0.5 * (1 + math.erf(x / math.sqrt(2)))
def wilson(w, n): p = w / n; d = 1 + z * z / n; c = (p + z * z / 2 / n) / d; h = z * math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / d; return 100 * p, 100 * (c - h), 100 * (c + h)
def ratio(x, m):
    """Share Σx/Σ1 over the choices in mask m, interval by match."""
    xs = np.bincount(gid[m], x[m], N); ns = np.bincount(gid[m], None, N); T = ns.sum(); r = xs.sum() / T; se = math.sqrt(((xs - r * ns) ** 2).sum() / T ** 2 * N / (N - 1)); return 100 * r, 100 * (r - z * se), 100 * (r + z * se), int(T)
def bh(ps, q=0.05):
    """Which of the p-values pass Benjamini-Hochberg."""
    o = np.argsort(ps); m = len(ps); ok = np.zeros(m, bool); last = -1
    for i, j in enumerate(o):
        if ps[j] <= q * (i + 1) / m: last = i
    ok[o[:last + 1]] = True; return ok
fmt = lambda t: f"{t[0]:.1f}% ({t[1]:.1f}–{t[2]:.1f})"
res = {}

# ---- 1. where the planner changes the network's move
taste = (likeC > likeF) & (likeC > -9) & (likeF > -9) & (chg == 1); free = (phase == 1) & (pend == 0) & (tf != 2) & (tf != 9)
cat = np.where(phase == 0, 0, np.where((phase == 2) | (phase == 3), 1, np.where(~free, 2, np.where(tf == 3, 3, np.where(tf == 10, 4, np.where(tf == 5, 5, np.where((tf == 1) | (tf == 4), 6, 7)))))))
CATS = ["mulligan", "difesa (blocco e counter)", "effetti e Trigger", "W vuole dare un DON!!", "W vuole chiudere il turno", "W vuole attaccare", "W vuole giocare una carta", "altro"]
print("\n1. Share of choices where the move made is not W's favourite, by what W wanted to do")
q1 = []
for c, name in enumerate(CATS):
    m = cat == c
    if m.sum() < 50: continue
    a = ratio(chg, m); b = ratio((chg == 1) & ~taste, m); q1.append([name, int(m.sum()), *a[:3], *b[:3]]); print(f"  {name:28s} {int(m.sum()):7d} choices  changed {fmt(a)}  without those a taste may have decided {fmt(b)}")
a = ratio(chg, np.ones(len(chg), bool)); b = ratio((chg == 1) & ~taste, np.ones(len(chg), bool)); print(f"  {'all':28s} {len(chg):7d}          changed {fmt(a)}  without taste {fmt(b)}"); q1.append(["tutte", len(chg), *a[:3], *b[:3]])
close = (own == 1) & (phase == 1) & (foeL == 0); a = ratio(chg, close); b = ratio((chg == 1) & ~taste, close); print(f"  {'closing (foe at 0 Life)':28s} {int(close.sum()):7d}          changed {fmt(a)}  without taste {fmt(b)}"); q1.append(["chiusura (avversario a 0 Vite)", int(close.sum()), *a[:3], *b[:3]])
print("  among the changed choices of the main phase (taste apart): what W wanted -> what was played")
M = collections.Counter(); mm = (chg == 1) & ~taste & free & (own == 1); kind = lambda t: "DON!!" if t == 3 else "fine turno" if t == 10 else "attacco" if t == 5 else "carta" if t in (1, 4) else "altro"
for a_, b_ in zip(tf[mm], tc[mm]): M[(kind(a_), kind(b_))] += 1
tot = sum(M.values()); q1m = [[a_, b_, n, round(100 * n / tot, 1)] for (a_, b_), n in M.most_common(14)]
for a_, b_, n, s in q1m: print(f"    {a_:10s} -> {b_:10s} {n:6d} {s:5.1f}%")
print(f"  how sure W was of its favourite where the move was changed: median {np.median(pF[chg == 1]):.2f}; where not: {np.median(pF[chg == 0]):.2f}; share of all choices with W below 0.97: {100 * (pF < 0.97).mean():.1f}%")
res["q1"] = dict(rows=q1, matrix=q1m, taste=int(taste.sum()), changed=int(chg.sum()))

# ---- 2. Leaders and pairs
print("\n2. Leaders")
W, P, F = collections.Counter(), collections.Counter(), collections.defaultdict(lambda: [0, 0, 0, 0]); pair = collections.defaultdict(lambda: [0, 0]); bots = collections.defaultdict(set)
for g in G.values():
    if g["won"] is None: continue
    for i, (me, foe, b) in enumerate(((g["la"], g["lb"], g["a"]), (g["lb"], g["la"], g["b"]))):
        w = int(g["won"] == i); P[me] += 1; W[me] += w; bots[me].add(b); f = F[me]; st = 0 if g["first"] == i else 2; f[st] += w; f[st + 1] += 1
        if me < foe or (me == foe and i == 0): pair[(me, foe)][0] += w; pair[(me, foe)][1] += 1
none = sum(g["won"] is None for g in G.values()); L = sorted(P); pv = np.array([2 * (1 - phi(abs(W[l] - P[l] / 2) / math.sqrt(P[l] / 4))) for l in L]); ok = bh(pv)
rows = sorted(([l, len(bots[l]), P[l], *wilson(W[l], P[l]), bool(o)] for l, o in zip(L, ok)), key=lambda r: -r[3]); res["q2"] = dict(leaders=rows, no_winner=none)
print(f"  {len(L)} Leaders, {none} matches without a winner; after the correction {int(ok.sum())} differ from 50%")
for r in rows[:12] + rows[-12:]: print(f"    {r[0]:10s} bots {r[1]} games {r[2]:4d} {fmt(r[3:6])} {'*' if r[6] else ''}")
big = sorted(((a_, b_, w, n) for (a_, b_), (w, n) in pair.items() if n >= 8 and a_ != b_), key=lambda x: -x[3]); print(f"  pairs of different Leaders: {sum(1 for (a_, b_) in pair if a_ != b_)}, with 8 matches or more: {len(big)}")
for a_, b_, w, n in big[:12]: print(f"    {a_} against {b_}: {w} of {n}, {fmt(wilson(w, n))}")
res["q2"]["pairs"] = [[a_, b_, w, n, *wilson(w, n)] for a_, b_, w, n in big]; res["q2"]["pairs_all"] = sum(1 for (a_, b_) in pair if a_ != b_)

# ---- 3. going first
print("\n3. Going first")
fw = sum(1 for g in G.values() if g["won"] is not None and g["won"] == g["first"]); fn = sum(1 for g in G.values() if g["won"] is not None); print(f"  who begins wins {fmt(wilson(fw, fn))} of {fn}")
rows = []
for l in L:
    w1, n1, w2, n2 = F[l]
    if n1 < 5 or n2 < 5: continue
    p1, p2 = w1 / n1, w2 / n2; pp = (w1 + w2) / (n1 + n2); se0 = math.sqrt(max(pp * (1 - pp), 1e-9) * (1 / n1 + 1 / n2)); se = math.sqrt(p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2); rows.append([l, n1, round(100 * p1, 1), n2, round(100 * p2, 1), round(100 * (p1 - p2), 1), round(100 * (p1 - p2 - z * se), 1), round(100 * (p1 - p2 + z * se), 1), 2 * (1 - phi(abs(p1 - p2) / se0))])
ok = bh(np.array([r[8] for r in rows])); rows = sorted(([*r[:8], bool(o)] for r, o in zip(rows, ok)), key=lambda r: -r[5]); print(f"  {len(rows)} Leaders with 5 or more matches each way; after the correction {int(ok.sum())} differ from zero")
for r in rows[:8] + rows[-8:]: print(f"    {r[0]:10s} first {r[2]:5.1f}% of {r[1]:3d}, second {r[4]:5.1f}% of {r[3]:3d}: {r[5]:+6.1f} ({r[6]:+.1f} to {r[7]:+.1f}) {'*' if r[8] else ''}")
res["q3"] = dict(first=[fw, fn, *wilson(fw, fn)], leaders=rows)

# ---- 4. absurd moves
print("\n4. Absurd moves (absurd.ts)")
kinds = collections.Counter(r[20] for r in ab); sides = collections.defaultdict(set)
for r in ab: sides[(r[0], r[3])].add(r[20])
tot_sides = 2 * N; lost = lambda g, i: g["won"] is not None and g["won"] != i; base = sum(lost(G[g], i) for g in G for i in (0, 1) if (g, i) not in sides) / max(1, tot_sides - len(sides))
print(f"  {len(ab)} absurd moves, {len(ab) / tot_sides:.3f} per player per match; {len(sides)} players of {tot_sides} made at least one; they lost {100 * sum(lost(G[g], i) for g, i in sides) / max(1, len(sides)):.1f}%, the others {100 * base:.1f}%")
q4 = []
for kd, n in kinds.most_common():
    ss = [(g, i) for (g, i), v in sides.items() if kd in v]; lo = sum(lost(G[g], i) for g, i in ss); q4.append([kd, n, len(ss), *wilson(lo, len(ss))]); print(f"    {kd:9s} {n:5d} moves in {len(ss):4d} players' matches; those lost {fmt(wilson(lo, len(ss)))}")
abc = sum(1 for r in ab if r[9] == 1); nchg = int(chg.sum()); print(f"  where the planner changed W's move: {abc} absurd in {nchg} choices, {100 * abc / nchg:.2f}%; where it did not: {len(ab) - abc} in {len(R) - nchg}, {100 * (len(ab) - abc) / (len(R) - nchg):.3f}%"); print("   ", {kd: sum(1 for r in ab if r[20] == kd and r[9] == 1) for kd in kinds})
byL = collections.Counter(); [byL.__setitem__(G[r[0]]["la" if r[3] == 0 else "lb"], byL[G[r[0]]["la" if r[3] == 0 else "lb"]] + 1) for r in ab]; rows = sorted(([l, byL[l], P[l], round(byL[l] / P[l], 3)] for l in L), key=lambda r: -r[3])
for r in rows[:10]: print(f"    {r[0]:10s} {r[1]:4d} in {r[2]:4d} matches, {r[3]:.2f} a match")
res["q4"] = dict(changed=[abc, nchg, len(ab) - abc, len(R) - nchg], by_kind_changed={kd: sum(1 for r in ab if r[20] == kd and r[9] == 1) for kd in kinds}, moves=len(ab), per=len(ab) / tot_sides, sides=len(sides), lost=100 * sum(lost(G[g], i) for g, i in sides) / max(1, len(sides)), lost_others=100 * base, kinds=q4, leaders=rows[:20])

# ---- 5. where the network is furthest from the planner
print("\n5. Leaders the network plays worst, next to the planner")
lead = np.array([G[g]["la" if s == 0 else "lb"] for g, s in zip(gid, side)]); real = (chg == 1) & ~taste & (phase != 0); J = {}
if judge:
    for f in sorted(glob.glob(judge + "/judge-*.jsonl")):
        for l in open(f):
            if l.startswith("["): x = json.loads(l); J[(x[0], x[1])] = x
md = np.array([J[(g, int(kk))][3] if (g, int(kk)) in J and J[(g, int(kk))][2] >= 2 else np.nan for g, kk in zip(gid, k)]); has = np.isfinite(md) & (chg == 1)
if has.any():
    print(f"  judged {int(has.sum())} changed choices of {int(((chg == 1) & (phase != 0)).sum())}: the planner's move is better in {100 * (md[has] > 0).mean():.1f}%, equal in {100 * (md[has] == 0).mean():.1f}%, worse in {100 * (md[has] < 0).mean():.1f}%; mean {50 * md[has].mean():+.2f} points of win rate a choice, spread between deals {50 * np.mean([J[(g, int(kk))][4] for g, kk in zip(gid[has], k[has])]):.1f}")
    for name, m in (("own turn", has & (own == 1)), ("opponent's turn", has & (own == 0)), ("a taste may have decided", has & taste), ("no taste", has & ~taste)): print(f"    {name:24s} {int(m.sum()):6d}  mean {50 * md[m].mean():+.2f} ±{50 * z * md[m].std() / math.sqrt(m.sum()):.2f}  better in {100 * (md[m] > 0).mean():.1f}%")
    # the first changed choice of each turn of each player: later ones in the same turn are inside its plan already
    key = gid * 4096 + turn.astype(int) * 2 + side; o = np.lexsort((k, key)); firsts = np.zeros(len(key), bool); hk = has[o]; kk_ = key[o]; seen = set()
    for j, i in enumerate(o):
        if hk[j] and kk_[j] not in seen: seen.add(kk_[j]); firsts[i] = True
    gs = gid * 2 + side; per_game = np.bincount(gs[firsts], md[firsts], 2 * N) * 50; cnt_chg = np.bincount(gs[real], None, 2 * N); cnt_all = np.bincount(gs, None, 2 * N); gl = np.array([G[g // 2]["la" if g % 2 == 0 else "lb"] for g in range(2 * N)])
    print(f"  per player per match, the first changed choice of each turn summed: {per_game.mean():+.2f} points ±{z * per_game.std() / math.sqrt(2 * N):.2f}")
    print("  by what W wanted to do: changed choices, mean points a choice, how often the planner's move is better, share of the whole gain"); tot = md[has].sum(); kinds5 = []
    for c, name in enumerate(CATS):
        m = has & (cat == c)
        if m.sum() < 50: continue
        kinds5.append([name, int(m.sum()), round(50 * float(md[m].mean()), 2), round(50 * z * float(md[m].std()) / math.sqrt(m.sum()), 2), round(100 * float((md[m] > 0).mean()), 1), round(100 * float(md[m].sum() / tot), 1)]); print(f"    {name:28s} {kinds5[-1][1]:6d}  {kinds5[-1][2]:+.2f} ±{kinds5[-1][3]:.2f}  better in {kinds5[-1][4]:.1f}%  {kinds5[-1][5]:.1f}% of the gain")
    TEN = re.findall(r'^  "([A-Z0-9-]+)": \{ list', open(os.path.dirname(os.path.abspath(__file__)) + "/meta.ts").read(), re.M); ten = np.isin(gl, TEN); groups5 = []
    for name, m in (("the ten main Leaders", ten), ("the other 98", ~ten)): x = per_game[m]; groups5.append([name, int(m.sum()), round(float(x.mean()), 2), round(z * float(x.std()) / math.sqrt(m.sum()), 2)]); print(f"    {name:24s} {int(m.sum()):5d} players' matches  worth {x.mean():+.2f} ±{groups5[-1][3]:.2f} points a match")
    rows = []
    for l in L: m = gl == l; x = per_game[m]; rows.append([l, int(m.sum()), round(100 * cnt_chg[m].sum() / cnt_all[m].sum(), 1), round(float(x.mean()), 2), round(float(x.mean() - z * x.std() / math.sqrt(m.sum())), 2), round(float(x.mean() + z * x.std() / math.sqrt(m.sum())), 2)])
    rows.sort(key=lambda r: -r[3]); res["q5"] = dict(judged=int(has.sum()), better=100 * float((md[has] > 0).mean()), mean=50 * float(md[has].mean()), per_game=float(per_game.mean()), kinds=kinds5, groups=groups5, leaders=rows)
    for r in rows[:12] + rows[-6:]: print(f"    {r[0]:10s} matches {r[1]:4d} changed {r[2]:4.1f}%  worth {r[3]:+.2f} points a match ({r[4]:+.2f} to {r[5]:+.2f})")
else:
    rows = sorted(([l, int((lead == l).sum()), *ratio(real, lead == l)[:3]] for l in L), key=lambda r: -r[2])
    for r in rows[:12]: print(f"    {r[0]:10s} choices {r[1]:6d} changed {fmt(r[2:5])}")
    res["q5"] = dict(leaders=rows)

# ---- 6. not attacking the Leader
print("\n6. Turns with an attack on the Leader on offer and none made")
S = [(g["la" if i == 0 else "lb"], g["lb" if i == 0 else "la"], (g["offered"][i] - g["faceTurns"][i]) / g["offered"][i], int(g["won"] == i)) for g in G.values() if g["won"] is not None for i in (0, 1) if g["offered"][i] >= 3]
sk = np.array([s[2] for s in S]); w = np.array([s[3] for s in S]); print(f"  {len(S)} players' matches; mean share of such turns {100 * sk.mean():.1f}%; winners {100 * sk[w == 1].mean():.1f}%, losers {100 * sk[w == 0].mean():.1f}%; correlation with winning {np.corrcoef(sk, w)[0, 1]:+.3f}")
def split(idx, what):
    rows = []
    for l in sorted({s[idx] for s in S}):
        m = np.array([s[idx] == l for s in S]); x, y = sk[m], w[m]
        if len(x) < 30: continue
        hi = x > np.median(x); lo = ~hi
        if hi.sum() < 8 or lo.sum() < 8: continue
        p1, p2 = y[hi].mean(), y[lo].mean(); se = math.sqrt(p1 * (1 - p1) / hi.sum() + p2 * (1 - p2) / lo.sum()) or 1e-9; rows.append([l, int(hi.sum()), int(lo.sum()), round(100 * (p1 - p2), 1), round(100 * (p1 - p2 - z * se), 1), round(100 * (p1 - p2 + z * se), 1), 2 * (1 - phi(abs(p1 - p2) / se))])
    ok = bh(np.array([r[6] for r in rows])) if rows else []; rows = sorted(([*r[:6], bool(o)] for r, o in zip(rows, ok)), key=lambda r: -r[3]); print(f"  by {what}: {len(rows)} Leaders with enough matches; after the correction {sum(r[6] for r in rows)} differ from zero")
    for r in rows[:6] + rows[-6:]: print(f"    {r[0]:10s} more such turns {r[1]:3d}, fewer {r[2]:3d}: {r[3]:+6.1f} ({r[4]:+.1f} to {r[5]:+.1f}) {'*' if r[6] else ''}")
    return rows
res["q6"] = dict(n=len(S), mean=100 * float(sk.mean()), winners=100 * float(sk[w == 1].mean()), losers=100 * float(sk[w == 0].mean()), corr=float(np.corrcoef(sk, w)[0, 1]), mine=split(0, "the player's Leader"), foe=split(1, "the opponent's Leader"))
tn = np.array([g["turns"] for g in G.values()]); res["games"] = dict(n=N, turns=float(tn.mean()), moves=float(np.mean([g["moves"] for g in G.values()])), held=sum(g["held"] for g in G.values()))
print(f"\nmatches last {tn.mean():.1f} turns and {res['games']['moves']:.0f} moves on average")
if out: json.dump(res, open(out, "w"), ensure_ascii=False)
