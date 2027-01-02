"""renew.py: puts bots of one Leader on today's list, in the middle of a season. Asked for by the user on 1 January 2027 for the six Black Teach that still played the list without OP18-080.

  renew.py ENGINE OUT LEADER:CARD ... [--seed S]

ENGINE as in tick.py. For each pair, every bot of LEADER whose list has no CARD takes one that has it (lists of switch.py: recent well placed ones first), each to as few bots as possible. Nothing else changes: rating, matches, plans, name, voice; the old list stays in the bot's history. Only between two rounds of ranked: a round is played with the lists written in its parts. Every list goes through the rules of the engine. Needs NET, as tick.py."""
import collections, os, random, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import switch, tick as T


def main():
    a = sys.argv[1:]; opt = lambda n, d: a[a.index(n) + 1] if n in a else d; pairs = [x.split(":") for x in a[2:] if ":" in x]; assert pairs, "LEADER:CARD"
    W = T.World(T.engine(a[0])); W.now = now = int(time.time() * 1000) + T.AHEAD; W.facts, W.r = [], random.Random(opt("--seed", "renew-1")); B = T.Bench(1); before = {b["id"]: (b["games"], b["elo"], b["cards"]) for b in W.bots}; gone = set()
    for leader, card in pairs:
        pool = [c for c in switch.lists(leader) if c.get(card, 0) >= 3 and sum(c.values()) == 50 and not B.legal(leader, c)]; assert pool, f"no legal list of {leader} with {card}"
        mine = [b for b in W.bots if b["leader"] == leader]; old = sorted((b for b in mine if not b["cards"].get(card)), key=lambda b: int(b["id"][1:])); used = collections.Counter(b["decks"][-1]["key"] for b in mine if b not in old); W.r.shuffle(old)
        for b in old:
            c = min(pool, key=lambda c: (used[T.key(leader, c)], pool.index(c))); used[T.key(leader, c)] += 1; b["decks"][-1]["to"] = now; b.update(cards=dict(c), tests=0)
            b["decks"].append(dict(key=W.keep(b), name=f"{b['name']} v{len(b['decks']) + 1}", **{"from": now}, to=None, games=0, won=0, change=None, test=None, taught=None, why="Passa alla lista che si gioca oggi")); b["decks"] = b["decks"][-12:]
        gone |= {b["id"] for b in old}; print(f"{leader}: {len(old)} of {len(mine)} bots change list, {sorted((b['id'] for b in old), key=lambda i: int(i[1:]))}; lists with {card}: {len(pool)}, bots on each {sorted(used.values())}")
    B.close(); W.asks = [x for x in W.asks if x["who"] not in gone]; W.equip(); del W.r
    assert all((b["games"], b["elo"]) == before[b["id"]][:2] and (b["id"] in gone or b["cards"] == before[b["id"]][2]) for b in W.bots), "something else moved"; T.write(W, a[1], now)


if __name__ == "__main__": main()
