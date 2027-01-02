"""switch.py: closes the season and changes what the ladder plays. Asked for by the user on 1 January 2027: fewer rogue decks, more of the decks people bring.

  switch.py ENGINE OUT CHANGES.json [--name "Seconda season"] [--seed S]

ENGINE as in tick.py. CHANGES.json: id -> [new Leader, bio, goal]; those bots keep name, group, voice and habits of the clock and take another Leader, a list and the standard plans of that Leader. The old lists stay in their history. Lists: the recent well placed ones (misure/scuola/liste*.json) first, then the tournament lists of field.json, each to as few bots as possible; a list the user does not want (WITHOUT) is never given. Every list goes through the rules of the engine. Needs NET, as tick.py."""
import collections, glob, os, random, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tick as T
WITHOUT = {"ST30-001": {"OP14-037", "OP15-032"}} # the user, 31 December 2026: not the Luffy & Ace lists with these two


def lists(leader):
    out = []
    for f in sorted(glob.glob(T.LAB + "/misure/scuola/liste*.json")): d = T.load(f).get(leader); out += [d["exam"]["cards"]] + [x["cards"] for x in d["recent"]] if isinstance(d, dict) else []
    out += [c for _, c in sorted(T.FIELD.get(leader, []), key=lambda x: -x[0])]; seen, kept = set(), []
    out = [c for c in out if any(k.split("-")[0] != leader.split("-")[0] for k in c)] # never the deck as it comes in the box: on 1 January 2027 two bots got it and won 0 and 5 of 50
    for c in out:
        k = T.key(leader, c)
        if k not in seen and not WITHOUT.get(leader, set()) & set(c): seen.add(k); kept.append(c)
    return kept


def main():
    a = sys.argv[1:]; opt = lambda n, d: a[a.index(n) + 1] if n in a else d; W = T.World(T.engine(a[0])); now = int(time.time() * 1000) + T.AHEAD; todo = {k: v for k, v in T.load(a[2]).items() if k != "about"}; before = collections.Counter(b["leader"] for b in W.bots)
    T.season(W, now, opt("--name", "Seconda season")); W.now, W.facts, W.r = now, [], random.Random(opt("--seed", "switch-1")); B = T.Bench(1); used = collections.Counter(b["decks"][-1]["key"] for b in W.bots if b["id"] not in todo); pool = {l: lists(l) for l in {v[0] for v in todo.values()}}; bad = []
    for l, cs in pool.items():
        why = [(c, B.legal(l, c)) for c in cs]; bad += [(l, T.key(l, c), w) for c, w in why if w]; pool[l] = [c for c, w in why if not w and sum(c.values()) == 50]; assert pool[l], f"no legal list for {l}"
    B.close(); ids = sorted(todo, key=lambda i: int(i[1:])); W.r.shuffle(ids)
    for i in ids:
        leader, bio, goal = todo[i]; b = W.by[i]; assert b["leader"] != leader, f"{i} plays {leader} already"; c = min(pool[leader], key=lambda c: (used[T.key(leader, c)], pool[leader].index(c))); used[T.key(leader, c)] += 1
        b["decks"][-1]["to"] = now; b.update(leader=leader, cards=dict(c), plans=[], bio=bio, goal=goal, tests=0); b["decks"].append(dict(key=W.keep(b), name=f"{b['name']} v{len(b['decks']) + 1}", **{"from": now}, to=None, games=0, won=0, change=None, test=None, taught=None, why="Cambio di mazzo a inizio season")); b["decks"] = b["decks"][-12:]
    W.asks = [x for x in W.asks if x["who"] not in todo]; W.equip(); del W.r; T.write(W, a[1], now); after = collections.Counter(b["leader"] for b in W.bots)
    print(len(todo), "bots change deck; lists given", {l: f"{len({b['decks'][-1]['key'] for b in W.bots if b['leader'] == l})} for {after[l]}" for l in sorted(pool)}); print("refused lists:", len(bad), bad[:4]); print("the ladder now:", after.most_common()); print("before:", before.most_common(14))


if __name__ == "__main__": main()
