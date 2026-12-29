"""Does a taste cost matches? Every bot of bots.json that has one plays the same shuffles with and without it, against opponents drawn from all the bots, half going first.
python3 world/taste.py PAIRS SEED [PILOT]: NET and MODEL as for tick.py; without PILOT the network alone plays, with it (even empty) the bot that plans whole turns. Criterion in MATCHUP.md: the low end above -1.5 points on 6000 matches."""
import collections, json, math, random, sys
import tick
pairs, seed, pilot = int(sys.argv[1]), sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else None; r = random.Random(seed); bots = tick.load(tick.HERE + "/bots.json")["bots"]; bench = tick.Bench()
def side(b, who, taste): l = tick.FIELD[b["leader"]]; sure = [t for t in b["tactics"] if tick.BOOK[t].get("sure")]; return dict(id=who, leader=b["leader"], cards=l[b["list"] % len(l)][1], tactics=sure, taste=[t for t in b["tactics"] if t not in sure] if taste else [], level="forte", faults=[])
fond = [b for b in bots if any(not tick.BOOK[t].get("sure") for t in b["tactics"])]; rows = collections.defaultdict(list); CHUNK = 200
for at in range(0, pairs, CHUNK):
    jobs, who = [], []
    for i in range(at, min(at + CHUNK, pairs)):
        b, f = fond[i % len(fond)], r.choice(bots); who.append(b)
        for w in (0, 1): jobs.append(dict(id=f"{seed}/{i}/{w}", seed=f"{seed}/{i}", a=side(b, "me", w == 1), b=side(f, "foe", True), first=(i // len(fond)) % 2, lean=True, **({} if pilot is None else dict(pilot=pilot))))
    won = [0.5 if m["won"] is None else 1 - m["won"] for m in bench.play(jobs)]
    for k, b in enumerate(who):
        for t in ["all", *b["tactics"]]: rows[t].append(won[2 * k + 1] - won[2 * k])
    n = len(rows["all"]); print(f"{2 * n} matches", *(f"{t}: {100 * sum(d) / len(d):+.1f} ±{196 * math.sqrt(sum((x - sum(d) / len(d)) ** 2 for x in d) / max(1, len(d) - 1) / len(d)):.1f} ({len(d)})" for t, d in rows.items()), sep=" | ", flush=True)
bench.close()
