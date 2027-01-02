"""quote.py: a round of the ladder in which everybody plays a number of ranked matches fixed beforehand, split among many machines. Asked for by the user on 31 December 2026: 5 each, 15 for the first 50, 50 for three new bots.

  quote.py jobs ENGINE OUT --new b167,b168,b169 [--each 50 --top 50 --best 15 --rest 5 --parts 12 --slot 5]   the pairs: OUT/quote.json and OUT/part-N.jsonl (Leaders, lists and numbers of bots, no names)
  quote.py jobs ENGINE OUT --even 50 [--late OP09-042] [--slot 10]   the same number of matches for everybody, right after a reset: OUT/part-tutti.jsonl and OUT/part-dopo.jsonl in the order of the turns, to be divided with split.py
  quote.py jobs ENGINE OUT --first 30 [--slot 10]                  the first 30 of the ladder only, each against every other once; the others play nothing. OUT/part-tutti.jsonl, to be divided with split.py (user, 2 January 2027)
  tick.py event play PART RESULTS                                 plays a part, on any machine with the same code and networks; run again, it goes on from where it was
  quote.py join ENGINE OUT QUOTE.json RESULTS... [--late LEADER]   points, times and documents, as after any round (GIRO.md, from point 3)

  quote.py live ENGINE OUT QUOTE.json RESULTS... --site SITE.json [--late LEADER]   the ladder as it stands with the matches played so far, counted again from the start each time: OUT/live-N.json, only people, matches and clock, never the engine. SITE.json keeps the versions the site has; once OUT/live-N.json are loaded, OUT/site.json takes its place. The final join gets --site too

ENGINE as in tick.py. Between jobs and join the ladder waits: the top 50 are those of the moment of jobs. Nobody meets the same opponent twice; opponents are near in points, except for the new bots, who have none yet and meet half the best and half the others. In this round the new bots play no mirror and do not meet each other; everybody else may play mirrors. The matches count for the ladder like any other."""
import collections, glob, hashlib, json, os, random, secrets, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tick as T
MIN, load, dump = T.MIN, T.load, T.dump


def draw(bots, new, each, top, best, rest, r):
    """Pairs of ids with the number of matches asked for each bot."""
    by = {b["id"]: b for b in bots}; old = sorted((b for b in bots if b["id"] not in new), key=lambda b: -b["elo"]); first = {b["id"] for b in old[:top]}
    want = {b["id"]: each if b["id"] in new else best if b["id"] in first else rest for b in bots}; left = dict(want); had, out = set(), []
    assert sum(want.values()) % 2 == 0, "an odd number of places: one bot has to play one more"
    def take(a, b): out.append([a, b]); had.add(frozenset((a, b))); left[a] -= 1; left[b] -= 1
    for a in new: # half from the first, half from the others, each time whoever has the largest share of matches still free, so that three new bots do not fall on the same ones
        for pool, n in ((first, each // 2), (set(by) - first - set(new), each - each // 2)):
            free = [i for i in pool if by[i]["leader"] != by[a]["leader"]]; r.shuffle(free); free.sort(key=lambda i: -left[i] / want[i])
            assert len(free) >= n and left[free[n - 1]] > 0, "too few opponents"; [take(a, i) for i in free[:n]]
    q = [i for i, n in left.items() for _ in range(n)]; r.shuffle(q); q.sort(key=lambda i: -by[i]["elo"] + r.gauss(0, 15)); ps = [[q[i], q[i + 1]] for i in range(0, len(q), 2)]
    count = collections.Counter(frozenset(p) for p in ps)
    def cost(a, b, extra): return 1e6 if a == b or frozenset((a, b)) in had or count[frozenset((a, b))] + extra > 1 else abs(by[a]["elo"] - by[b]["elo"])
    better = True
    while better:
        better = False
        for i in range(len(ps)):
            for j in range(i):
                (a, b), (c, d) = ps[i], ps[j]; now = cost(a, b, 0) + cost(c, d, 0)
                if now < 1: continue
                for x, y in (([a, c], [b, d]), ([a, d], [b, c])):
                    if frozenset(x) == frozenset(y) or frozenset(x) in (frozenset((a, b)), frozenset((c, d))): continue
                    if cost(*x, 1) + cost(*y, 1) < now - 1e-9:
                        count[frozenset((a, b))] -= 1; count[frozenset((c, d))] -= 1; ps[i], ps[j] = x, y; count[frozenset(x)] += 1; count[frozenset(y)] += 1; better = True; break
    [take(*p) for p in ps]; return out, want


def even(bots, each, r):
    """The same number of matches for everybody, as at the start of a season when nobody has points to be matched by: a round robin in an order drawn now, EACH of its turns, and with an odd number of bots one more turn for those who sat out. Nobody meets the same opponent twice, nobody plays twice in a turn, mirrors come as they come."""
    ids = [b["id"] for b in bots]; r.shuffle(ids); odd = len(ids) % 2; ring = ids + [None] * odd; n = len(ring); assert each < n - 1 and len(ids) * each % 2 == 0, "too many matches each, or an odd number of places"; out, out_ = [], []
    for k, s in enumerate(r.sample(range(n - 1), each)):
        row = ring[:1] + ring[1 + s:] + ring[1:1 + s]; ps = [(row[i], row[n - 1 - i]) for i in range(n // 2)]; out += [(k, a, b) for a, b in ps if a and b]; out_ += [a or b for a, b in ps if not (a and b)]
    had = {frozenset(x[1:]) for x in out}
    while out_: # those who sat out a turn meet each other
        r.shuffle(out_); ps = [(out_[i], out_[i + 1]) for i in range(0, len(out_), 2)]
        if not any(frozenset(p) in had for p in ps): out += [(each, a, b) for a, b in ps]; break
    return out, {i: each for i in ids}


def everyone(bots, top, r):
    """The first TOP of the ladder at this moment, each against every other once: TOP - 1 turns, nobody twice in a turn, mirrors included. The others play nothing in this round."""
    ring = [b["id"] for b in sorted(bots, key=lambda b: -b["elo"])[:top]]; assert top % 2 == 0 and len(ring) == top; r.shuffle(ring); out = []
    for k, s in enumerate(r.sample(range(top - 1), top - 1)):
        row = ring[:1] + ring[1 + s:] + ring[1:1 + s]; out += [(k, row[i], row[top - 1 - i]) for i in range(top // 2)]
    return out, {b["id"]: (top - 1) * (b["id"] in ring) for b in bots}


def check(bots, new, pairs, want):
    by = {b["id"]: b for b in bots}; n = collections.Counter(i for p in pairs for i in p); assert all(n[i] == want[i] for i in want) and sum(n.values()) == sum(want.values())
    assert len({frozenset(p) for p in pairs}) == len(pairs) and all(a != b for a, b in pairs), "a pair twice"
    for a, b in pairs: assert not (a in new and b in new) and not ((a in new or b in new) and by[a]["leader"] == by[b]["leader"]), "a new bot in a mirror"


def turns(pairs, r):
    """Every match gets a turn in which neither player has another. Who plays most is placed first; the others fall anywhere in the round."""
    n = collections.Counter(i for p in pairs for i in p); many = max(n.values()); busy = collections.defaultdict(set); at = []
    for a, b in sorted(pairs, key=lambda p: (-max(n[p[0]], n[p[1]]), r.random())):
        free = [k for k in range(many) if k not in busy[a] and k not in busy[b]]
        if not free: free = [next(k for k in range(many, 2 * many) if k not in busy[a] and k not in busy[b])]
        k = r.choice(free); busy[a].add(k); busy[b].add(k); at.append((k, a, b))
    return sorted(at, key=lambda x: x[0])


def main():
    mode, a = sys.argv[1], sys.argv[2:]; opt = lambda n, d: a[a.index(n) + 1] if n in a else d; W = T.World(T.engine(a[0])); out = a[1]; os.makedirs(out, exist_ok=True); r = random.Random(secrets.token_hex(8))
    assert not W.event or W.event["played"] == W.event["turns"], "a marathon is on"
    if mode == "jobs":
        assert not os.path.exists(out + "/quote.json"), "this round has its pairs already: a new draw goes in a new folder"
        new = [x for x in opt("--new", "").split(",") if x]; assert all(i in W.by and W.by[i]["games"] == 0 for i in new), "the new bots have to be in the world, with no match played"
        first = int(opt("--first", "0")); flat = "--even" in a or first > 0; at, want = everyone(W.bots, first, r) if first else even(W.bots, int(opt("--even", "50")), r) if flat else (None, None); pairs, want = ([list(x[1:]) for x in at], want) if flat else draw(W.bots, new, *(int(opt(k, d)) for k, d in (("--each", "50"), ("--top", "50"), ("--best", "15"), ("--rest", "5"))), r); check(W.bots, new, pairs, want); at = at or turns(pairs, r); [T.SEEN.add(os.path.abspath(os.path.join(os.environ["NETS"], n))) for n, x in T.NETS.items() if set(x["leaders"]) & set(opt("--late", "").split(","))]; sides = {b["id"]: W.side(b) for b in W.bots}; [x.update(net=os.path.basename(x["net"])) for x in sides.values() if x.get("net")]; games, jobs = [], [] # the folder of a network is found again on the machine that plays
        real, slot = int(time.time() * 1000) // MIN * MIN, int(opt("--slot", "5")) * MIN; t0 = max(W.until, real + T.AHEAD) // MIN * MIN + MIN # the id of a match holds its quarter of an hour and is the seed of its shuffles: its place in time is chosen before it is played
        for k, x, y in at:
            if r.random() < 0.5: x, y = y, x
            t = t0 + k * slot + r.randint(0, 20) * 1000; games.append([W.seed(t), t, x, y]); jobs.append(dict(id=games[-1][0], a=sides[x], b=sides[y]))
        assert len({g[0] for g in games}) == len(games); both = [(k, i) for k, x, y in at for i in (x, y)]; assert len(set(both)) == len(both), "a bot twice in a turn"; parts = int(opt("--parts", "12")); r.shuffle(jobs) if not flat else None; json.dump(dict(count=W.count, new=new, slot=slot, end=t0 + (1 + at[-1][0]) * slot, want=want, games=games, keys={b["id"]: T.key(b["leader"], b["cards"]) for b in W.bots}), open(out + "/quote.json", "w"))
        if flat: # in the order of the turns, so that the ladder moves as in a season; the matches of Leaders whose network comes later (--late) in parts of their own
            slow = set(opt("--late", "").split(",")) - {""}; cut = [[j for j in jobs if bool({j["a"]["leader"], j["b"]["leader"]} & slow) == q] for q in (False, True)]
            for name, js in zip(("tutti", "dopo"), cut): open(f"{out}/part-{name}.jsonl", "w").writelines(dump(j) + "\n" for j in js)
            parts = 0; print(len(cut[0]), "matches now,", len(cut[1]), "with", sorted(slow))
        for k in range(parts): open(f"{out}/part-{k + 1}.jsonl", "w").writelines(dump(j) + "\n" for j in jobs[k::parts])
        gap = sorted(abs(W.by[p]["elo"] - W.by[q]["elo"]) for p, q in pairs if p not in new and q not in new); mirrors = sum(W.by[p]["leader"] == W.by[q]["leader"] for p, q in pairs)
        print(f"{len(jobs)} matches in {parts} parts, {1 + at[-1][0]} turns; {collections.Counter(want.values())} bots by number of matches; points apart: median {gap[len(gap) // 2]}, at most {gap[-1]}; {mirrors} mirrors, none of the new bots"); return
    assert mode in ("join", "live"), "jobs, live or join"; site = load(opt("--site", "")) if os.path.exists(opt("--site", "")) else {}
    Q = load(a[2]); assert Q["count"] == W.count, "the ladder has gone on since the pairs were drawn: join on the engine they were drawn from"; assert all(T.key(b["leader"], b["cards"]) == Q["keys"][b["id"]] for b in W.bots), "a list has changed since"
    files = [[json.loads(l) for l in open(p)] for p in a[3:] if p.endswith(".jsonl")]; marks = collections.Counter(dump(x) for f in files for x in f if "id" not in x); usual = json.loads(marks.most_common(1)[0][0]); late = opt("--late", ""); lead = {b["id"]: b["leader"] for b in W.bots}
    # the bots this round may be played by, if it was corrected half way: stamp.json now, stamp-prima.json before
    here = os.path.dirname(os.path.abspath(a[2])); known = [usual] + ([load(here + "/stamp.json")] + load(here + "/stamp-prima.json") if os.path.exists(here + "/stamp-prima.json") else []); heads = [[x for x in f if "id" not in x] for f in files]; files = [[x for x in f if "id" in x] for f in files]
    # with --late LEADER, the matches of that Leader may have been played later, when it had got a network of its own: same rules, same pilot, and nobody else's matches in those files
    assert usual["rules"] == T.RULES and all(h and all(x in known for x in h) or late and len(h) == 1 and {**h[0], "code": 0} == {**usual, "code": 0} and all(late in (lead[x["a"]], lead[x["b"]]) for x in f) for h, f in zip(heads, files)), f"the parts were not played by the same bot: {marks}"
    got = {}; [got.setdefault(x["id"], x) for f in files for x in f if "error" not in x]; miss = [g[0] for g in Q["games"] if g[0] not in got]; assert mode == "live" or not miss, f"{len(miss)} matches missing, {miss[:3]}: nothing written"
    W.r, W.facts, W.t0 = r, [], min(g[1] for g in Q["games"]); n0 = {b["id"]: b["games"] for b in W.bots}
    for id_, t, p, q in sorted(Q["games"], key=lambda g: g[1]):
        if id_ not in got: continue
        W.r = random.Random(id_); W.now = t; x = got[id_]; assert [x["a"], x["b"]] == [p, q]; W.ranked(t, W.by[p], W.by[q], x, fit=Q["slot"] - 40_000); W.count += 1
    assert mode == "live" or all(b["games"] - n0[b["id"]] == Q["want"][b["id"]] for b in W.bots); W.until = max([Q["end"]] + [b["busy"] for b in W.bots])
    # as fast as the computer (tick.py, main): everything just written is over for whoever reads
    real = int(time.time() * 1000); ahead = site.get("ahead") or max(T.AHEAD, -(-(W.until + MIN - real) // MIN) * MIN); T.leap(W, ahead, W.t0); now = real + T.AHEAD; f, u = W.facts, W.t0; del W.r; was = dict(W.docs)
    if site and mode == "join": W.docs.update(site["docs"]); [W.marks.pop(p, None) for p in site["docs"]] # what the live ladder wrote is written again, on the versions it left
    T.write(W, out, now); W.facts, W.t0 = f, u; T.facts(W, out)
    if mode == "live":
        docs, marks, calls, size = site.get("docs", {}), site.get("marks", {}), [[]], 0; [os.remove(x) for x in glob.glob(out + "/writes-*.json") + glob.glob(out + "/live-*.json") + glob.glob(out + "/delete.json")]
        for x in sorted(glob.glob(out + "/w_*.json"), key=lambda x: "w_now__" in x): # the clock last: it is what tells an open page to read again
            path = os.path.basename(x)[:-5].replace("__", "/", 1); d = load(x); h = hashlib.sha256(dump({k: v for k, v in d.items() if k != "at"}).encode()).hexdigest()[:12]
            if path.split("/")[0] not in ("w_people", "w_play", "w_cups", "w_now") or (path != "w_now/state" and marks.get(path) == h): continue
            n = os.path.getsize(x); v = docs.get(path, was.get(path, 0)); docs[path], marks[path] = v + 1, h
            if len(calls[-1]) == 45 or size + n > 800_000: calls.append([]); size = 0
            calls[-1].append(dict(op="set", path=path, file_path=os.path.abspath(x), **({"ifVersion": v} if v else {}))); size += n
        [open(f"{out}/live-{i}.json", "w").write(json.dumps(c)) for i, c in enumerate(calls)]; json.dump(dict(ahead=ahead, docs=docs, marks=marks, games=len(got)), open(out + "/site.json", "w")); print(sum(map(len, calls)), "documents in", len(calls), "calls")
    top = sorted(W.bots, key=lambda b: -b["elo"]); print(len(got), "ranked of", len(Q["games"]), ";", "; ".join(f"{i} {1 + top.index(W.by[i])}th, {W.by[i]['elo']} points" for i in Q["new"]))


if __name__ == "__main__": main()
