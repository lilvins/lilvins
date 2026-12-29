"""gate.py CANDIDATE_DIR "what changed": the final exam of a new version of the network against the champion. One exam per candidate, on seeds drawn at that moment; every attempt is written in versions.json, also the failed ones.
gate.py dev CANDIDATE_DIR CHAMPION_DIR [games] [seed]: the same games on development seeds, as often as needed; nothing is written down.
Two groups of games, as many each: both Leaders among the ten main ones, both among the other 98. Passed if, over the two groups together, the interval of the share of games won is wholly above 50%, in neither group the share is below 49%, and no one of the ten main Leaders is significantly worse (95% interval wholly below 50%).
All attempts together may be wrong 5 times in 100: attempt k may use 0.05 * 6 / (pi^2 k^2), so its interval is always wider than a 95% one, and wider than that of the attempt before.
Games come in blocks of four with the same two real lists and the same shuffles: each bot plays both lists, first and second. The interval is taken over blocks. env LAB: where champion.json is kept; VERSIONS: another book, for trials of this script."""
import collections, hashlib, json, math, os, statistics, subprocess, sys, time
here = os.path.dirname(os.path.abspath(__file__)); EACH, FLOOR, BOOK = int(os.environ.get("EACH", "3000")), 49, os.environ.get("VERSIONS", here + "/versions.json"); J = int(os.environ.get("JOBS", "3"))
import re
TEN = re.findall(r'^  "([A-Z0-9-]+)": \{ list', open(here + "/meta.ts").read(), re.M); ALL = list(json.load(open(here + "/field.json"))); assert len(TEN) == 10
def play(a, b, each, seed):
    """Every game as [block, A's leader, B's leader, A first, A's points]; the blocks of the second group are numbered from a million."""
    G = []
    for base, name, use in ((0, "ten", TEN), (10 ** 6, "others", [l for l in ALL if l not in TEN])):
        env = {k: v for k, v in os.environ.items() if k not in ("HERO", "PAIRS", "OUT")} | {"LISTS": "field", "LEADERS": ",".join(use)}
        ps = [subprocess.Popen(["nice", "-n", "10", f"{here}/run.sh", "arena.ts", f"net:{a}", f"net:{b}", str(each), f"{seed}-{name}"], env={**env, "SHARD": f"{i}/{J}"}, stdout=subprocess.PIPE, text=True) for i in range(J)]
        outs = [p.communicate()[0] for p in ps]; assert all(p.returncode == 0 for p in ps), "a part of the games failed"; G += [[base + g[0], *g[1:]] for o in outs for g in json.loads(o.strip().splitlines()[-1])["out"]]
    return G
def share(blocks, z=1.96):
    """Mean over blocks and its interval, in points."""
    n = len(blocks); m = sum(blocks) / n; se = math.sqrt(sum((x - m) ** 2 for x in blocks) / max(n - 1, 1) / n); return round(100 * m, 2), round(100 * (m - z * se), 2), round(100 * (m + z * se), 2)
def judge(G, z=1.96):
    by = collections.defaultdict(list); who = {}
    for g in G: by[g[0]].append(g[4]); who[g[0]] = {g[1], g[2]}
    B = {k: sum(v) / len(v) for k, v in by.items()}; pick = lambda f: [v for k, v in B.items() if f(who[k])]
    # Within a block a Leader is played once by each bot against the same deck, so a block says of both its Leaders which bot plays them better.
    lead = {l: (*share(pick(lambda w: l in w)), len(pick(lambda w: l in w)) * 4) for l in TEN if len(pick(lambda w: l in w)) > 1}; group = lambda f: [v for k, v in B.items() if f(k)]
    parts = {n: (*share(x), len(x) * 4) for n, x in (("ten", group(lambda k: k < 10 ** 6)), ("others", group(lambda k: k >= 10 ** 6))) if len(x) > 1}; r = dict(all=share(list(B.values()), z), lead=lead, parts=parts, games=len(G), worse=[l for l, v in lead.items() if v[2] < 50])
    return r | dict(passed=r["all"][1] > 50 and all(v[0] >= FLOOR for v in parts.values()) and not r["worse"])
def tell(r): return "\n".join([f"{r['all'][0]}% (from {r['all'][1]} to {r['all'][2]}), {r['games']} games", *(f"  {k}: {v[0]}% ({v[1]} to {v[2]}), {v[3]}" for k, v in r["parts"].items() if v), "  " + " | ".join(f"{l} {v[0]} ({v[1]} to {v[2]})" for l, v in r["lead"].items())])
if __name__ == "__main__":
    if sys.argv[1] == "dev":
        a, b, n, seed = os.path.abspath(sys.argv[2]), os.path.abspath(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else 2000, "dev-" + (sys.argv[5] if len(sys.argv) > 5 else "a"); t = time.time(); r = judge(play(a, b, n // 2, seed)); print(f"dev {seed}: {tell(r)}\n  {time.time()-t:.0f}s"); print("JSON " + json.dumps(r)); sys.exit(0)
    cand, what = os.path.abspath(sys.argv[1]), sys.argv[2]; book = json.load(open(BOOK)) if os.path.exists(BOOK) else {"about": "Every exam of a new version of the network (gate.py), failed ones too.", "champion": "W", "versions": []}
    home = os.environ["LAB"]; champ = json.load(open(home + "/champion.json")); mark = hashlib.sha256(open(cand + "/scorer-model.json", "rb").read()).hexdigest()[:16]; assert all(v["mark"] != mark for v in book["versions"]), "this candidate has had its exam"
    k = len(book["versions"]) + 1; alpha = 0.05 * 6 / (math.pi ** 2 * k ** 2); z = statistics.NormalDist().inv_cdf(1 - alpha / 2); seed = "gate-" + subprocess.check_output(["openssl", "rand", "-hex", "8"], text=True).strip(); id = f"V{k}"
    entry = dict(id=id, **{"from": champ["id"]}, date=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), at=int(time.time() * 1000), mark=mark, seed=seed, planned=2 * EACH, z=round(z, 3), what=what, games=0, share=None, low=None, high=None, passed=None); book["versions"].append(entry)
    save = lambda: (json.dump(book, open(BOOK + ".part", "w"), indent=1, ensure_ascii=False), os.replace(BOOK + ".part", BOOK)); save()  # written down before the first game: an exam broken off counts as an attempt
    r = judge(play(cand, champ["dir"], EACH, seed), z); bad, passed = r["worse"], r["passed"]
    entry.update(games=r["games"], share=r["all"][0], low=r["all"][1], high=r["all"][2], passed=passed, worse=bad, leaders={l: v for l, v in r["lead"].items()}, parts=r["parts"])
    if passed: book["champion"] = id
    save(); print(f"{id} against {champ['id']}, attempt {k}, z {z:.2f}, seed {seed}: {'PASSED' if passed else 'not passed'}\n{tell(r)}" + (f"\n  worse with {bad}" if bad else "")); sys.exit(0 if passed else 3)
