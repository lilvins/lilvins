"""matrix.py results.jsonl [bot]: how the two decks fare when the same bot plays both (arena.py BOT BOT n with PAIRS=all OUT=results.jsonl), next to human ladder games (ladder.json).
Prints the average distance over the 45 matchups, and how much of it is only our sampling noise."""
import collections, json, math, os, sys
here = os.path.dirname(os.path.abspath(__file__)); L = json.load(open(here + "/ladder.json")); names, human = L["leaders"], L["win"]; ids = list(names)
G = [json.loads(l) for l in open(sys.argv[1])]; G = [g for g in G if len(sys.argv) < 3 or g[0] == g[1] == sys.argv[2]]
b = collections.defaultdict(lambda: collections.defaultdict(list))  # pair -> block -> points of the first leader
for _, _, block, a, c, _, w in G: 
    if a == c: continue
    x, y = (a, c) if ids.index(a) < ids.index(c) else (c, a); b[x, y][block].append(w if a == x else 1 - w)
R = {}
for k, v in b.items():
    n = sum(map(len, v.values())); m = sum(map(sum, v.values())) / n; se = math.sqrt(sum((sum(x) - m * len(x)) ** 2 for x in v.values()) * len(v) / max(len(v) - 1, 1)) / n; R[k] = (100 * m, 100 * se, n)
print(f"{'':10}" + "".join(f"{names[c][:9]:>10}" for c in ids) + "      all")
for r in ids:
    row, tot = [], []
    for c in ids:
        if r == c: row.append("      -   "); continue
        k = (r, c) if (r, c) in R else (c, r)
        if k not in R: row.append("      .   "); continue
        m = R[k][0] if k == (r, c) else 100 - R[k][0]; h = human[ids.index(r)][ids.index(c)]; tot.append((m, h)); row.append(f"{m:5.0f}/{h:3.0f} ")
    print(f"{names[r][:9]:10}" + "".join(row) + (f" {sum(x for x, _ in tot)/len(tot):5.0f}/{sum(y for _, y in tot)/len(tot):.0f}" if tot else ""))
D = [abs(m - human[ids.index(a)][ids.index(c)]) for (a, c), (m, _, _) in R.items()]; S = sum(m - human[ids.index(a)][ids.index(c)] > 0 for (a, c), (m, _, _) in R.items())
sq = sum((m - human[ids.index(a)][ids.index(c)]) ** 2 for (a, c), (m, _, _) in R.items()) / len(R); ns = sum(s * s for _, s, _ in R.values()) / len(R)
print(f"ours/human, row's win rate. {len(R)} matchups, {sum(n for *_, n in R.values())} games: average distance {sum(D)/len(D):.1f} points, worst {max(D):.0f}; our sampling noise alone gives about {0.8*math.sqrt(ns):.1f}; root mean square without it {math.sqrt(max(0, sq-ns)):.1f}")
x = [m for m, *_ in R.values()]; y = [human[ids.index(a)][ids.index(c)] for a, c in R]; mx, my = sum(x) / len(x), sum(y) / len(y); print(f"always answering 50% would give {sum(abs(50-h) for h in y)/len(y):.1f}; correlation {sum((p-mx)*(q-my) for p, q in zip(x, y))/math.sqrt(sum((p-mx)**2 for p in x)*sum((q-my)**2 for q in y)):.2f}")
import random  # do the matchups that come out right do so by more than luck? the human numbers dealt out again among the matchups, each from either side
z = random.Random(0); ok = sum(d <= 5 for d in D); luck = [sum(abs(p - 50 - z.choice((-1, 1)) * (q - 50)) <= 5 for p, q in zip(x, z.sample(y, len(y)))) for _ in range(5000)]
sd = lambda v: math.sqrt(sum((p - 50) ** 2 for p in v) / len(v)); xy = [((p - 50) * (q - 50), (p - 50) ** 2, p - 50, q - 50) for p, q in zip(x, y)]; A, B = sum(t[0] for t in xy), sum(t[1] for t in xy)
print(f"within 5 points: {ok} matchups, by luck alone {sum(luck)/len(luck):.1f} ({ok} or more in {100*sum(l >= ok for l in luck)/len(luck):.0f}% of the shuffles); typical distance from 50%: ours {sd(x):.1f}, human {sd(y):.1f}; our matrix pulled toward 50% (by {A/B:.2f}, each matchup judged by the others) would be {sum(abs((A-a)/(B-b)*p - q) for a, b, p, q in xy)/len(xy):.1f} points away")
