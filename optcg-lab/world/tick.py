"""The living world: ranked ladder, testing groups, ideas that pass from bot to bot. Formats in DATI.md, how to run a round in GIRO.md.

  tick.py born  OUT [--at MS]           a new world: placement matches, then the first documents
  tick.py next  ENGINE OUT [--hours H]  goes on from ENGINE (the w_engine documents, as db_list saves them) until now + H hours
  tick.py next  ENGINE OUT --ranked N   a crowd: everybody on the ladder, no tests, until N ranked matches are played
     to be watched while it goes: --live --top 50 --fit 170 --lead MINUTES
  tick.py talk  OUT TALK.json           checks the chat written from OUT/facts.json and adds it to the documents
  tick.py cut   ENGINE PLAY TALK OUT --from MS   forgets what is written from that moment on, so that `next OUT` can play it again (PLAY and TALK: db_list of w_play and w_talk)
  tick.py sync  FOLDER OUT              sets the versions right when the site has others: FOLDER holds one db_list per collection (w_people.txt, w_play-1.txt, ...); then go on from OUT
  tick.py season ENGINE OUT [--name N]   closes the season: table and records go to w_seasons, everybody starts again from 1500 (nothing written may still be to come)
  tick.py event open ENGINE OUT --start MS [--turns 30 --block 5 --slot 10 --title T]   a marathon right after a reset: everybody plays every turn, never twice the same opponent
  tick.py event jobs ENGINE OUT [--parts 3 --delay MIN]   pairs of the next block, OUT/block.json, and its matches, OUT/part-N.jsonl
  tick.py event play PART RESULTS [--net]   plays a part; run again, it goes on from where it was
  tick.py event join ENGINE OUT BLOCK RESULTS...   points, times and documents of the block
  tick.py since FOLDER OUT --from MS [--name N]   closes the season and starts another that counts only the ranked matches begun from that real moment on; FOLDER has all the documents
  tick.py add   ENGINE OUT FILE.json    new bots in a world already going, or a new list or style for a bot added this way: FILE is [{name, leader, cards, style, plans, bio, goal, voice, hours}], or [{name, cards?, plans?, style?, why}] for a change. They play from the moment the world is written up to; nothing already written changes
  tick.py show  ENGINE                  a summary, for whoever looks after the world

Matches are played here, a little before they are shown. OUT/writes-N.json holds the arguments of db_write_files; OUT/delete.json those of db_write."""
import base64, collections, glob, hashlib, json, math, os, random, re, secrets, subprocess, sys, time, zlib
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); LAB = os.path.dirname(HERE)
MIN, HOUR, DAY = 60_000, 3_600_000, 86_400_000
QUARTER, TALK, KEEP = 900_000, 21_600_000, 5 * DAY
SLUG = "591e8563-4c0c-43da-8c0b-8496b0867b6a"
load = lambda p: json.load(open(p))
dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
FIELD = load(LAB + "/field.json"); BOOK = load(LAB + "/tactics.json")["tactics"]
PLANS = load(HERE + "/plans.json") if os.path.exists(HERE + "/plans.json") else {} # what matchup.py found, Leader by Leader
PILOT = os.environ.get("PILOT", load(LAB + "/forte.json")["pilot"]) # like the site's sparring at its highest level (forte.json), as the user wants; the pilot that won the challenge of the 100 thinks 2.3 times longer and an hour of world would no longer fit in an hour (SFIDA-MODELLI.md); the matches the site shows are played by the bot that plans whole turns (plan.ts), with these options on top of its own; the trials of the groups too, since the evening of 30 December 2026
NETS = load(os.environ.get("NETS_FILE", HERE + "/nets.json")) # networks of their own: name -> {leaders, bots, weights}. Their folders are $NETS/NAME, taken from nets/NAME/ of the site (rete.py unpack)
def own_net(b):
    """The folder of the network this bot plays with, None for the common one. A network that should be there and is not stops the world: nobody plays with the wrong one unnoticed."""
    n = next((n for n, x in NETS.items() if b["id"] in x.get("bots", []) or b["leader"] in x.get("leaders", [])), None)
    if n is None: return None
    d = os.path.abspath(os.path.join(os.environ.get("NETS") or sys.exit(f"{b['id']} plays with the network {n}: set NETS to the folder that holds it (SITO.md)"), n)); f = d + "/scorer-model.json"
    if d not in SEEN:
        have = hashlib.sha256(base64.b64decode(load(f)["data"])).hexdigest()[:16] if os.path.exists(f) else "nothing"
        if have != NETS[n]["weights"]: sys.exit(f"network {n}: {have} in {d}, wanted {NETS[n]['weights']}")
        SEEN.add(d)
    return d
SEEN = set()
GRADES = [(-9999, "Mozzo"), (1250, "Marinaio"), (1375, "Nostromo"), (1500, "Quartiermastro"), (1625, "Capitano"), (1750, "Ammiraglio"), (1900, "Imperatore")] # as in page/mondo.ts
grade = lambda e: [g for m, g in GRADES if e >= m][-1]


RULES = hashlib.sha1(open(LAB + "/patches/rules.patch", "rb").read()).hexdigest()[:6] # a match can only be played again with the rules it was played with


class Bench:
    """Four workers that play matches on order (bench.ts)."""
    def __init__(self, n=int(os.environ.get("JOBS", "4"))):
        self.w = [self.worker() for _ in range(n)]; self.fell = 0
        for w in self.w: assert w.stdout.readline().strip() == "ready"
        self.played = 0
    def worker(self): return subprocess.Popen([LAB + "/run.sh", "bench.ts"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1, env={**os.environ, "NODE_OPTIONS": os.environ.get("NODE_OPTIONS", "") + " --max-old-space-size=" + os.environ.get("HEAP", "2800")}) # the last limit counts: with many workers the machine has no room for the 8 GB each may take otherwise
    def play(self, jobs):
        """Plays them all and gives the results in the same order."""
        import threading
        got, line, lock, hold = {}, list(jobs)[::-1], threading.Lock(), max(1, min(12, len(jobs) // (2 * len(self.w)))) # a worker takes the next match when it ends one, so that none stands idle while another has a queue
        def go(k):
            out = {} # what this worker has in hand: if it dies (no memory left), another takes its place and plays the same matches, which have their own seeds
            while True:
                w = self.w[k]
                try:
                    while len(out) < hold:
                        with lock: j = line.pop() if line else None
                        if j is None: break
                        out[j["id"]] = j; w.stdin.write(dump(j) + "\n")
                    if not out: return
                    w.stdin.flush(); x = w.stdout.readline()
                    if not x: raise BrokenPipeError
                    x = json.loads(x); got[x["id"]] = x; del out[x["id"]]
                except (BrokenPipeError, json.JSONDecodeError):
                    with lock: self.fell += 1; line.extend(out.values()); out.clear()
                    if self.fell > 12: return
                    w.kill(); w.wait(); print("a worker fell and was replaced", file=sys.stderr, flush=True); self.w[k] = self.worker(); assert self.w[k].stdout.readline().strip() == "ready"
        t = [threading.Thread(target=go, args=(k,)) for k in range(min(len(self.w), len(jobs)))]
        [x.start() for x in t]; [x.join() for x in t]; self.played += len(jobs)
        bad = [x for x in got.values() if "error" in x]
        if bad: raise SystemExit(f"{len(bad)} of {len(jobs)} matches broke: {bad[:3]}")
        return [got[j["id"]] for j in jobs]
    def legal(self, leader, cards):
        return self.play([dict(id="check" + secrets.token_hex(4), check=dict(leader=leader, cards=cards))])[0]["why"]
    def close(self):
        for w in self.w: w.stdin.close(); w.wait()


def key(leader, cards): return hashlib.sha1((leader + dump(sorted((c, k) for c, k in cards.items() if k))).encode()).hexdigest()[:10]
def changed(cards, delta):
    out = dict(cards)
    for c, k in delta.items(): out[c] = out.get(c, 0) + k
    return {c: k for c, k in out.items() if k > 0} if all(v >= 0 for v in out.values()) else None
LIVE = "--live" in sys.argv # matches at their hour, for a reader who watches: the bots keep their own hours too
QUOTA = 0 # `next --ranked N`: a crowd. Everybody is on the ladder, the groups wait, and the round ends after N ranked matches
BEST = None # with `--top N` only the first N of the ladder play
FIT = 0 # with `--fit S` a match is shown in at most S seconds and the next one comes soon
SHARE = float(os.environ.get("SHARE", "0.4")) # with --live, how many of those who would be around come: the strongest bot plays about 95 matches an hour here, and few matches played well are worth more than many (the user, 30 December 2026)
AHEAD = 0 # by how much the time of the world runs ahead of the real one, since the reader skipped to the end of a marathon: every hour written in the documents is the world's
def rome(ms):
    """The hour of the day in Italy, with minutes, without needing the time zone files."""
    ms -= AHEAD; t = time.gmtime(ms / 1000); y = t.tm_year
    last = lambda month: next(d for d in range(31, 24, -1) if time.gmtime(__import__("calendar").timegm((y, month, d, 1, 0, 0))).tm_wday == 6)
    a, b = (__import__("calendar").timegm((y, m, last(m), 1, 0, 0)) * 1000 for m in (3, 10))
    return ((ms + (2 if a <= ms < b else 1) * HOUR) % DAY) / HOUR


class World:
    def __init__(self, s): global AHEAD; AHEAD = s.get("ahead", 0); self.own, self.minds, self.event, self.hold, self.fresh = {}, {}, None, [], {}; self.__dict__.update(s); self.by = {b["id"]: b for b in self.bots}; self.home = {m: g for g in self.groups for m in g["members"]}
    rules = RULES; ver = os.environ.get("BOT", load(LAB + "/forte.json")["name"])
    def state(self): return {k: v for k, v in self.__dict__.items() if k not in ("by", "home", "r", "bench", "facts")}

    def seed(self, t):
        """The id of a match starts with its quarter of an hour, so that the page knows where to look; the rest is drawn, and is also the seed of the shuffles."""
        return f"{t // QUARTER}_{secrets.token_hex(3)}"

    # who is around
    def online(self, b, t):
        if QUOTA: return BEST is None or b["id"] in BEST
        if self.event and self.event["start"] <= t < self.event["end"]: return True # a crowd or a marathon: nobody misses it
        if not LIVE: # as fast as the computer the hour means nothing: about one in three, new names every hour of world, and always whoever has just arrived or waits to try something
            return b["games"] < 20 or any(x["who"] == b["id"] for x in self.asks) or random.Random(f"{b['id']}/{int(t // HOUR)}").random() < 0.3
        if not any(x["who"] == b["id"] for x in self.asks) and random.Random(f"{b['id']}/share/{int(t // (3 * HOUR))}").random() >= SHARE: return False
        r = random.Random(f"{b['id']}/{int((t - AHEAD + HOUR) // DAY)}"); h = rome(t)
        for a, z in b["hours"]:
            a += r.uniform(-0.5, 0.5); z += r.uniform(-0.5, 0.5); z += 24 if z <= a else 0
            if a <= h < z or a <= h + 24 < z: return r.random() > 0.08 # now and then somebody skips a day
        return random.Random(f"{b['id']}/{int(t // (2 * HOUR))}").random() < 0.3 # the reader wants a world that is alive at any hour: about one in three stays up
    def listed(self, leader, cards):
        """The shuffle starts from the cards in this order, so a list is always played in one order: the one it was first played in, the alphabet's if it is new."""
        d = self.decks.get(key(leader, cards)); return d["cards"] if d else dict(sorted(cards.items()))
    def proven(self, b, p):
        """Only a plan with a measured gain changes how a bot plays. Everything else it likes is a taste: it settles choices the bot finds about as good as each other."""
        return bool(BOOK.get(p, {}).get("sure")) or any(i["plan"] == p and i["leader"] == b["leader"] and i["state"] == "buona" and i.get("sure") for i in self.ideas)
    def equip(self):
        """Plans confirmed for one matchup (`given` in tactics.json, as the user decided on 30 December 2026) are standard for whoever plays that Leader, whether the bot is here already or comes later; with `bots`, only for those."""
        for b in self.bots:
            for p, t in BOOK.items():
                if t.get("given") and (t.get("when") or {}).get("leader") == b["leader"] and b["id"] in t.get("bots", [b["id"]]) and p not in b["plans"]:
                    b["plans"] = b["plans"] + [p]; self.fact(self.until + MIN, "piano di serie", [b["id"]], "g:" + self.home[b["id"]]["id"] if b["id"] in self.home else "mercato", leader=b["leader"], plan=p)
        self.asks = [a for a in self.asks if not (a.get("plan") and not a.get("change") and BOOK.get(a["plan"], {}).get("given") and a["plan"] in self.by[a["who"]]["plans"])] # nothing left to try
    def side(self, b, cards=None, plans=None, trying=None):
        """Everybody plays as well as the bot can: nobody errs on purpose. `trying`: a plan being measured, which must change the play to be measured at all."""
        plans = b["plans"] if plans is None else plans; does = [p for p in plans if p == trying or self.proven(b, p)]
        return dict(id=b["id"], leader=b["leader"], cards=self.listed(b["leader"], cards or b["cards"]), tactics=[self.own.get(p, p) for p in does], taste=[self.own.get(p, p) for p in plans if p not in does], level="forte", faults=[], **({"net": d} if (d := own_net(b)) else {}))
    def keep(self, b, cards=None):
        c = cards or b["cards"]; k = key(b["leader"], c)
        if k not in self.decks: self.decks[k] = dict(leader=b["leader"], cards=self.listed(b["leader"], c), by=b["id"], real=any(key(b["leader"], x[1]) == k for x in FIELD[b["leader"]]), **{"from": self.now})
        self.decks[k]["seen"] = self.now
        return k
    def settle(self, now):
        """What the documents tell at once must already have happened: records and ideas wait here for their moment."""
        wait = []
        for x in self.later:
            t, what, data = x
            if t > now: wait.append(x)
            elif what == "idea": self.shown[data["id"]] = data
            else:
                b = self.by[data["who"]]; b["now"] = data["now"]; f = b["foes"].setdefault(data["foe"], [0, 0]); f[0] += data["won"]; f[1] += 1
                for d in b["decks"]:
                    if d["key"] == data["deck"] and d["from"] <= t: use = d
                use["games"] += 1; use["won"] += data["won"]
                if data["duel"]: d = self.duels.setdefault(data["duel"][0], [0, 0]); d[0] += 1; d[1] += data["duel"][1]
        self.later = wait

    # the ladder
    def pairs(self, t):
        r = self.r; free = [b for b in self.bots if b["busy"] <= t and self.online(b, t)]; self.around.append(len(free))
        for b in free:
            if b["queue"] is None and r.random() < (0.9 if FIT else 0.45): b["queue"] = t
        q = sorted((b for b in free if b["queue"] is not None), key=lambda b: b["queue"]); out = []
        while len(q) > 1:
            a = q.pop(0); wait = (t - a["queue"]) / MIN
            def far(b): return abs(a["elo"] - b["elo"]) + (400 if t - a["met"].get(b["id"], 0) < 3 * HOUR else 0)
            b = min(q, key=far)
            if far(b) < 90 + 45 * wait: q.remove(b); out.append((a, b) if r.random() < 0.5 else (b, a)); a["queue"] = b["queue"] = None
        return out
    def show(self, t, a, b, m, kind, **more):
        """A match that has been played gets its place in time."""
        pace = round((a["speed"] + b["speed"]) / 2 * self.r.uniform(0.9, 1.1)); pace = min(pace, (more.pop("fit", 1e9) - 15_000) // max(1, len(m["moves"]))); end = t + pace * len(m["moves"]) + 15_000
        g = dict(id=m["id"], kind=kind, start=t, end=end, pace=pace, a=a["id"], b=b["id"], da=0, db=0, first=m["first"], won=m["won"], turns=m["turns"], la=self.keep(a, more.pop("ca", None)), lb=self.keep(b, more.pop("cb", None)), moves=dump(m["moves"]), tape=dump(m["tape"]), slips=dump(m["slips"]), rules=self.rules, bot=self.ver, **more)
        self.plays.setdefault(str(t // QUARTER), []).append(g)
        for x in (a, b): x["busy"] = max(x["busy"], end + self.r.randint(*((10, 40) if FIT else (20, 240))) * 1000)
        return g
    def lately(self, g):
        for x, y, won in ((g["a"], g["b"], 0), (g["b"], g["a"], 1)): b = self.by[x]; b["last"] = [[g["end"], g["id"], g["kind"], y, -1 if g["won"] is None else int(g["won"] == won)]] + b["last"][:29]
    def fact(self, t, what, who, room="piazza", **data): self.facts.append(dict(id=f"f{len(self.facts)}", t=t, what=what, room=room, who=who, **data))
    def ranked(self, t, a, b, m, **more):
        g = self.show(t, a, b, m, "ranked", **more); self.lately(g); s = 0.5 if m["won"] is None else 1 - m["won"]; end = g["end"]; e = 1 / (1 + 10 ** ((b["elo"] - a["elo"]) / 400))
        for x, y, r, sign in ((a, b, s, 1), (b, a, 1 - s, -1)):
            d = round((32 if x["games"] < 30 else 20) * (r - (e if sign > 0 else 1 - e))); g["da" if sign > 0 else "db"] = d; old = x["elo"]
            x["elo"] += d; x["games"] += 1; x["won"] += r == 1; x["met"][y["id"]] = t; x["met"] = dict(sorted(x["met"].items(), key=lambda i: -i[1])[:12])
            x["hist"].append([end, x["elo"], x["games"], x["won"]]); x["streak"] = (max(x["streak"], 0) + 1 if r == 1 else min(x["streak"], 0) - 1) if r != 0.5 else 0
            self.later.append([end, "game", dict(who=x["id"], foe=y["leader"], won=int(r == 1), deck=x["decks"][-1]["key"], now=[x["elo"], max(x["peak"], x["elo"]), x["games"], x["won"], x["streak"]], duel=[a["id"] + " " + b["id"], s] if sign > 0 else None)]); f = x["sofar"].setdefault(y["leader"], [0, 0]); f[0] += r == 1; f[1] += 1
            if len(x["hist"]) > 200: x["hist"] = x["hist"][:1] + x["hist"][1:-100:2] + x["hist"][-100:]
            info = dict(match=g["id"], leader=x["leader"], foe=y["leader"], elo=x["elo"], delta=d, turns=m["turns"], life=m["life"])
            if x["elo"] > x["peak"]:
                if grade(x["elo"]) != grade(x["peak"]): self.fact(end, "promosso", [x["id"], y["id"]], grade=grade(x["elo"]), **info)
                x["peak"] = x["elo"]
            if r == 1 and y["elo"] - d - old > 180: self.fact(end, "sorpresa", [x["id"], y["id"]], gap=y["elo"] + d - old, **info)
            if abs(x["streak"]) in (5, 8, 12): self.fact(end, "striscia", [x["id"], y["id"]], streak=x["streak"], **info)
            if f[1] >= 6 and f[0] / f[1] <= 0.2 and r == 0: self.fact(end, "incrocio nero", [x["id"], y["id"]], record=f[:], **info)
        if m["won"] is not None and m["life"][m["won"]] == 0 and self.r.random() < 0.15: self.fact(end, "vinta a zero Vite", [(a, b)[m["won"]]["id"], (a, b)[1 - m["won"]]["id"]], match=g["id"], turns=m["turns"])

    # ideas and tests
    def rivals(self, n):
        """Opponents as the ladder has them: drawn from everybody, so the common Leaders come up as often as they are played."""
        return [self.r.choice(self.bots) for _ in range(n)]
    def trial(self, b, new, n, name, old=None):
        """The same matches with and without the idea: same opponent, same shuffles, half going first. Gives the differences."""
        jobs = []; old = old or self.side(b); had = [str(p) for p in old["tactics"]]
        # a plan for one Leader is measured against that Leader; one for the die changes nothing while the seat is given, so there it is choosing to go first against choosing as it says
        aim = next((k for p in new["tactics"] if str(p) not in had for k in [BOOK.get(p, {}) if isinstance(p, str) else p] if (k.get("when") or {}).get("foe")), {}); die = aim.get("start"); foes = [x for x in self.bots if x["leader"] == (aim.get("when") or {}).get("foe") and x["id"] != b["id"]]
        for i, f in enumerate([self.r.choice(foes) for _ in range(n)] if foes else self.rivals(n)):
            if f["id"] == b["id"]: f = self.bots[(self.bots.index(f) + 1) % len(self.bots)]
            for w, me in (("0", old), ("1", new)): jobs.append(dict(id=f"{name}/{i}/{w}", seed=f"{name}/{i}", a=dict(me, id="me", level="forte"), b=dict(self.side(f), id="foe"), first=int(w == "1" and die == "second") if die and foes else i % 2, lean=True, pilot=PILOT))
        won = [0.5 if m["won"] is None else 1 - m["won"] for m in self.bench.play(jobs)]
        return [won[2 * i + 1] - won[2 * i] for i in range(n)]
    # The trials are played by the strongest bot as every other match (the user's rule, 30 December 2026). It plans whole turns: about 95 matches an hour on four cores, so there are fewer of them and an idea grows over several rounds
    PAIRS, HOURLY, CONFIRM = 20, int(os.environ.get("HOURLY", "10")), 120 # pairs of matches: one trial, all the trials of an hour of the world, a confirmation; fixed before the first was played
    def confirm(self, b, i, new, name, old=None):
        """A first measure that looks good may be luck: with a dozen trials a round, some are. The idea is played again on new shuffles, which count alone from here on. It is good only if their whole 95% interval is above zero."""
        d = self.trial(b, new, self.CONFIRM, name, old); self.room = self.__dict__.get("room", 0) - self.CONFIRM; i["pilot"] = PILOT; i["n"], i["sum"], i["sq"] = len(d), sum(d), sum(x * x for x in d); m, low, high = self.span(i); i["looks"] = 1; i["sure"] = low > 0
        i["state"] = "buona" if low > 0 else "smentita" if high < 0 else "aperta"; return d
    def recheck(self):
        """Ideas called good before there was a confirmation."""
        for i in self.ideas:
            if i["state"] != "buona" or i.get("sure"): continue
            b = self.by[i["holders"][0] if i["holders"] else i["by"]]; has = b["id"] in i["holders"]; undo = {c: -k for c, k in (i["change"] or {}).items()}
            base = changed(b["cards"], undo) if has and i["change"] else b["cards"]; new = b["cards"] if has else changed(b["cards"], i["change"]) if i["change"] else b["cards"]
            if base is None or new is None: i["state"] = "aperta"; continue
            plans = [p for p in b["plans"] if p != i["plan"]]; self.confirm(b, i, self.side(b, new, plans + [i["plan"]] if i["plan"] else b["plans"], i["plan"]), "k" + secrets.token_hex(4), self.side(b, base, plans)); m, low, high = self.span(i); T = self.until + MIN
            data = dict(games=2 * i["n"], diff=round(100 * m, 1), low=round(100 * low, 1), high=round(100 * high, 1))
            self.fact(T, "conferma", [b["id"]], "g:" + self.home[b["id"]]["id"] if b["id"] in self.home else "mercato", leader=i["leader"], change=i["change"], plan=i["plan"], state=i["state"], **data)
            self.later.append([T, "idea", dict({k: i[k] for k in ("id", "leader", "change", "plan", "why", "source", "by", "state")}, last=T, **data)])
    def going(self, b):
        """An idea for its Leader that looks good so far and has too few matches to say: it goes on before anything new is begun."""
        return next((i for i in sorted(self.ideas, key=lambda i: ("conf" not in i, -i["n"])) if i["leader"] == b["leader"] and i["state"] == "aperta" and i.get("pilot") == PILOT and ("conf" in i or 0 < i["n"] < 180 and i["sum"] > 0) and b["id"] not in i["holders"] and (i["change"] is None or changed(b["cards"], i["change"])) and (i["plan"] is None or i["plan"] not in b["plans"])), None)
    def think(self, b):
        """What this bot would like to try: something asked in the chat, an idea of somebody else with the same Leader, a change seen in a real list, a plan."""
        r = self.r; mine = b["cards"]; seen = {i["id"] for i in self.ideas if b["id"] in i["tried"] and i["state"] != "aperta"}
        for a in self.asks:
            if a["who"] == b["id"] and a.get("plan") in b["plans"] and self.proven(b, a["plan"]): self.asks.remove(a); break # it plays that way already: the two sides of the trial would be the same bot
            if a["who"] == b["id"]: self.asks.remove(a); return self.idea(b, a.get("change"), a.get("plan"), a.get("why"), "chiesto in chat")
        if i := self.going(b): return i
        for i in sorted(self.ideas, key=lambda i: -i["sum"]):
            if i["leader"] == b["leader"] and i["id"] not in seen and i["state"] in ("aperta", "buona") and i["n"] and b["id"] not in i["holders"] and (i["change"] is None or changed(mine, i["change"])) and (i["plan"] is None or i["plan"] not in b["plans"]) and r.random() < 0.6: return i
        plans = [k for k, t in BOOK.items() if k not in b["plans"] and (t.get("when") or {}).get("leader") in (None, b["leader"]) and not t.get("off")]
        # a general plan thrown away with eight Leaders or more, and good with none, has had its answer: the matches go to something else (asking for it in the chat still works)
        def spent(k): x = [i["state"] for i in self.ideas if i["plan"] == k]; return "buona" not in x and sum(y in ("scartata", "smentita") for y in x) >= 8
        plans = [k for k in plans if not spent(k)]
        if plans and r.random() < 0.25: return self.idea(b, None, r.choice(plans), None, "piano")
        others = [x[1] for x in FIELD[b["leader"]]] + [d["cards"] for d in self.decks.values() if d["leader"] == b["leader"]]; r.shuffle(others)
        for o in others:
            more, less = [c for c in o if o[c] > mine.get(c, 0)], [c for c in mine if mine[c] > o.get(c, 0)]
            if not more or not less: continue
            up, down = {}, {}; n = r.choice([1, 2, 2, 3, 4])
            for _ in range(n):
                x = [c for c in more if o[c] - mine.get(c, 0) > up.get(c, 0)]; y = [c for c in less if mine[c] - o.get(c, 0) > -down.get(c, 0)]
                if x and y: c, d = (list(up) or [r.choice(x)])[0] if list(up)[:1] and list(up)[0] in x else r.choice(x), r.choice(y); up[c] = up.get(c, 0) + 1; down[d] = down.get(d, 0) - 1
            if up: return self.idea(b, {**up, **down}, None, None, "vista in un'altra lista")
        return None
    def idea(self, b, change, plan, why, source):
        i = next((i for i in self.ideas if i["leader"] == b["leader"] and i["change"] == change and i["plan"] == plan), None)
        if not i: i = dict(id="i" + secrets.token_hex(3), leader=b["leader"], change=change, plan=plan, why=why, source=source, by=b["id"], born=self.now, n=0, sum=0.0, sq=0.0, state="aperta", tried=[], holders=[]); self.ideas.append(i)
        return i
    @staticmethod
    def span(i):
        if i["n"] < 2: return 0.0, -1.0, 1.0
        m = i["sum"] / i["n"]; h = 1.96 * math.sqrt(max(i["sq"] / i["n"] - m * m, 0) / (i["n"] - 1)); return m, m - h, m + h
    def session(self, t, g):
        """Some members of a group meet, try one idea with some matches and show a few of them."""
        here = [self.by[m] for m in g["members"] if self.by[m]["busy"] <= t + 8 * MIN and self.online(self.by[m], t)] # those who are about to finish a match are waited for
        if len(here) < 2: return False
        # who asked for something in the chat goes first: they used to wait for days
        asked = {x["who"] for x in self.asks}; here.sort(key=lambda b: (b["id"] not in asked, not self.going(b), b["role"] != "deckbuilder", b["tests"] + self.r.random() * 3)); b = here[0]; i = self.think(b)
        if not i: return False
        if BOOK.get(i["plan"], {}).get("start") and i["n"] and not i["sq"]: i.update(n=0, sum=0.0, looks=0) # looked at before 30 December 2026 with the seat given: those matches measured nothing
        if i.get("pilot") != PILOT: i.update(n=0, sum=0.0, sq=0.0, looks=0, pilot=PILOT, sure=bool(i["plan"] and i.get("sure"))) # measured with the network alone, which is another player: it starts again
        cards = changed(b["cards"], i["change"]) if i["change"] else b["cards"]; plans = b["plans"] + [i["plan"]] if i["plan"] else b["plans"]
        if cards is None or (i["change"] and self.bench.legal(b["leader"], cards)): i["state"] = "impossibile"; return False
        T = "t" + secrets.token_hex(4); new = self.side(b, cards, plans, i["plan"]); self.room -= self.PAIRS; fresh = self.trial(b, new, self.PAIRS, f"{T}b")
        if "conf" in i: # a confirmation goes on over several rounds, on its own shuffles, and is judged once, when it is whole
            i["conf"] += fresh; done = len(i["conf"]) >= self.CONFIRM
            if done: c = i.pop("conf"); i.update(n=0, sum=0.0, sq=0.0, looks=0); fresh = c
        else: done = None
        if done is not False: i["n"] += len(fresh); i["sum"] += sum(fresh); i["sq"] += sum(x * x for x in fresh)
        i["tried"].append(b["id"]); m, low, high = self.span(i)
        look = fresh
        sm = sum(look) / len(look); sh = 1.96 * float(np.std(look, ddof=1)) / math.sqrt(len(look)); looks = i["looks"] = i.get("looks", 0) + 1; z = {1: 1.0, 2: 1.15, 3: 1.25}.get(looks, 1.35) # looking again and again finds good news by chance: the bar rises
        half = (high - low) / 2; good = fresh and m - z * half > 0; bad = not fresh or (i["n"] >= 360 and high < 0.03) or high < 0
        if done: good = low > 0; bad = not good; i["sure"] = good
        elif done is False: good = bad = False
        elif good and not i.get("sure"): good = False; i["conf"] = []
        verdict = "tenuta" if good else "scartata" if bad else "incerta"; i["state"] = "buona" if good else "smentita" if (fresh and high < 0) else "scartata" if done else i["state"] if fresh else "scartata"
        who = [b] + here[1:self.r.choice([2, 3, 4])]; start = t = max(t, *(x["busy"] for x in who)); at = t + self.r.randint(60, 180) * 1000
        # the matches to watch are played later, together with the ranked ones of these minutes: each has its place in time before it is known how long the one before lasts
        foes = [who[1 + k % (len(who) - 1)] for k in range(self.r.choice([1, 2, 2, 3]))]; jobs = [dict(id=self.seed(at + k * 8 * MIN), a=new, b=self.side(p), pilot=PILOT) for k, p in enumerate(foes)]
        for x in who: x["busy"] = at + len(foes) * 8 * MIN; x["queue"] = None
        g["next"] = t + self.r.randint(*((40, 90) if verdict == "incerta" and self.going(b) is i else (150, 330))) * MIN; self.wait.append((jobs, lambda got: self.finish(g, b, i, who, foes, jobs, got, new, cards, plans, T, start, at, look, sm, sh, m, low, high, fresh, verdict))); return True
    def finish(self, g, b, i, who, foes, jobs, got, new, cards, plans, T, start, at, look, sm, sh, m, low, high, fresh, verdict):
        """The group's matches are shown one after the other, then it draws its conclusions."""
        names = []
        for p, j, x in zip(foes, jobs, got):
            q = int(j["id"].split("_")[0]) * QUARTER; at = max(at, q)
            if at >= q + QUARTER: x = self.bench.play([dict(j, id=self.seed(at))])[0] # the ones before lasted longer than expected, and the id says when a match starts
            s = self.show(at, b, p, x, "test", ca=cards, test=T); self.lately(s); names.append(s["id"]); at = s["end"] + 45_000
        for x in who: x["busy"] = at; x["tests"] += 1
        base = b["decks"][-1]["key"]; new = self.keep(b, cards)
        self.tests[T] = dict(v=1, group=g["id"], who=[x["id"] for x in who], start=start, end=at, idea=i["id"], question=i["why"] or "", source=i["source"], base=base, tried=new, change=i["change"], plan=i["plan"], leader=b["leader"], games=2 * len(look), diff=round(100 * sm, 1), low=round(100 * (sm - sh), 1), high=round(100 * (sm + sh), 1), verdict=verdict, all=dict(games=2 * i["n"], diff=round(100 * m, 1), low=round(100 * low, 1), high=round(100 * high, 1)) if fresh else None, shown=names)
        self.fact(start, "si comincia a provare", [x["id"] for x in who], "g:" + g["id"], test=T, leader=b["leader"], change=i["change"], plan=i["plan"], source=i["source"], why=i["why"], first=i["by"])
        self.fact(at, "esito della prova", [x["id"] for x in who], "g:" + g["id"], test=T, leader=b["leader"], change=i["change"], plan=i["plan"], verdict=verdict, games=2 * len(look), diff=round(100 * sm, 1), low=round(100 * (sm - sh), 1), high=round(100 * (sm + sh), 1), all=self.tests[T]["all"])
        self.later.append([at, "idea", dict({k: i[k] for k in ("id", "leader", "change", "plan", "why", "source", "by", "state")}, games=2 * i["n"], diff=round(100 * m, 1), low=round(100 * low, 1), high=round(100 * high, 1), last=at)])
        if verdict == "tenuta" or (verdict == "incerta" and i["n"] >= 120 and m > 0.02 and b["role"] == "deckbuilder"): self.adopt(at, b, i, cards, plans, T, None)
    def adopt(self, t, b, i, cards, plans, test, taught):
        if b["id"] in i["holders"]: return
        i["holders"].append(b["id"]); old = b["decks"][-1]
        if i["change"]: old["to"] = t; b["cards"] = cards; b["decks"].append(dict(key=self.keep(b), name=f"{b['name']} v{len(b['decks']) + 1}", **{"from": t}, to=None, games=0, won=0, change=i["change"], test=test, taught=taught)); b["decks"] = b["decks"][-12:]
        else: b["plans"] = list(dict.fromkeys(plans))
        self.moves.append(dict(t=t, idea=i["id"], who=b["id"], taught=taught, test=test)); self.fact(t + MIN, "adotta", [b["id"]] + ([taught] if taught else []), "g:" + self.home[b["id"]]["id"] if b["id"] in self.home else "mercato", leader=b["leader"], change=i["change"], plan=i["plan"], test=test, taught=taught, sure=i["state"] == "buona")
    def spread(self, t):
        """A good idea reaches those who play the same Leader: friends first, then whoever reads the market. Each of them checks that it fits the deck they have."""
        for i in self.ideas:
            if i["state"] != "buona": continue
            for b in self.bots:
                if b["leader"] != i["leader"] or b.get("coach") or b["id"] in i["holders"] or b["busy"] > t or not self.online(b, t): continue # a bot with a coach changes only what the coach has tried
                near = self.home.get(b["id"]) is not None and any(h in self.home[b["id"]]["members"] for h in i["holders"]);
                if self.r.random() > (0.2 if near else 0.03): continue
                cards = changed(b["cards"], i["change"]) if i["change"] else b["cards"]
                if cards is None or (i["change"] and self.bench.legal(b["leader"], cards)): i["holders"].append(b["id"]); continue
                self.adopt(t, b, i, cards, b["plans"] + [i["plan"]] if i["plan"] else b["plans"], None, i["holders"][-1])

    def cup(self, t):
        """The best of the ladder and a few chosen by the groups: five Swiss rounds, then the best eight knock each other out. Everybody in a round starts together."""
        c = self.next; line = sorted(self.bots, key=lambda b: -b["elo"]); into = line[:24]
        for g in self.r.sample(self.groups, len(self.groups)):
            if len(into) < 32: into += [b for b in line if b["id"] in g["members"] and b not in into][:1]
        into += [b for b in line if b not in into][:32 - len(into)]; pts, met, foes, rounds = {b["id"]: 0 for b in into}, set(), {b["id"]: [] for b in into}, []; C = c["id"]
        def play(pairs, name, t):
            jobs = [dict(id=self.seed(t), a=self.side(a), b=self.side(b), pilot=PILOT) for a, b in pairs]; ends, won = [], []
            for (a, b), m in zip(pairs, self.bench.play(jobs)):
                g = self.show(t, a, b, m, "cup", cup=C, round=name); self.lately(g); ends.append(g["end"]); w = (a, b)[m["won"] if m["won"] is not None else self.r.randint(0, 1)]; won.append(w); l = b if w is a else a; met.update({(a["id"], b["id"]), (b["id"], a["id"])})
                if name in ("semifinale", "finale"): self.fact(g["end"], "vince la coppa" if name == "finale" else "va in finale", [w["id"], l["id"]], "tornei", cup=C, title=c["title"], match=g["id"], leader=w["leader"], foe=l["leader"], turns=m["turns"])
            rounds.append(dict(name=name, start=t, end=max(ends), games=[j["id"] for j in jobs])); return won, max(ends) + 2 * MIN
        for n in range(1, 6):
            q = sorted(into, key=lambda b: (-pts[b["id"]], self.r.random())); ps = []
            while len(q) > 1: a = q.pop(0); b = next((x for x in q if (a["id"], x["id"]) not in met), q[0]); q.remove(b); ps.append((a, b)); foes[a["id"]].append(b["id"]); foes[b["id"]].append(a["id"])
            won, t = play(ps, str(n), t)
            for w in won: pts[w["id"]] += 1
        table = sorted(into, key=lambda b: (-pts[b["id"]], -sum(pts[x] for x in foes[b["id"]]), -b["elo"])); left = [table[i] for i in (0, 7, 3, 4, 1, 6, 2, 5)]
        self.fact(t, "entra negli otto", [b["id"] for b in table[:8]], "tornei", cup=C, title=c["title"])
        for name in ("quarti", "semifinale", "finale"): left, t = play(list(zip(left[::2], left[1::2])), name, t)
        for b in into: b["busy"] = max(b["busy"], rounds[4]["end"]); b["queue"] = None
        prep = lambda b: next((k for k, x in reversed(self.tests.items()) if b["id"] in x["who"] and c["at"] - DAY < x["end"] <= c["at"]), None); told = self.cups.get(C, {}).get("at", c["at"] - DAY)
        self.cups[C] = dict(v=1, id=C, title=c["title"], at=told, start=rounds[0]["start"], end=rounds[-1]["end"], entries=[dict(id=b["id"], seed=k + 1, deck=b["decks"][-1]["key"], prep=prep(b)) for k, b in enumerate(into)], rounds=rounds, champion=left[0]["id"])
        self.next = self.plan_cup(c["at"] + 3 * DAY, len(self.cups) + 1)
    def plan_cup(self, at, n):
        """At nine in the evening, Italian time, on the first evening after `at`."""
        while not 21 <= rome(at) < 21 + 1 / 60: at += MIN
        return dict(id=f"c{n}-{secrets.token_hex(2)}", title=f"Coppa {('del Varo', 'delle Correnti', 'di Mezzanotte', 'dei Relitti', 'del Doppio Fondo', 'delle Lanterne', 'della Bassa Marea')[(n - 1) % 7]}", at=at)

    def run(self, end):
        """Minute by minute: finished players rest, meet a group or look for a ranked match."""
        soon = [self.home[i]["id"] for i in {x["who"]: 0 for x in self.asks} if i in self.home]; soon = [g for g in self.groups if g["id"] in soon]; self.r.shuffle(soon)
        for g in soon[:4]: g["next"] = min(g["next"], self.until + self.r.randint(5, 30) * MIN) # what somebody asked for in the chat is tried before long
        t = self.until; self.room = min(self.__dict__.get("room", 0), self.PAIRS) + self.HOURLY * (end - t) // HOUR; self.around = []; self.wait = []; # a confirmation is paid back by the trials after it
        left = QUOTA; ahead = 3 if FIT else 4 # no match is shorter than this many minutes, so those that start within it can be played together
        while t < end:
            todo = []
            for m in range(t, min(t + ahead * MIN, end), MIN):
                self.now = m
                if self.next and m >= self.next["at"]: self.cup(m)
                if self.next and 0 <= self.next["at"] - m - 24 * HOUR < MIN: self.fact(m, "coppa annunciata", [self.r.choice(self.groups)["captain"]], "tornei", title=self.next["title"], when=self.next["at"], cup=self.next["id"]); self.cups[self.next["id"]] = dict(v=1, id=self.next["id"], title=self.next["title"], at=m, start=self.next["at"], end=None, entries=[], rounds=[], champion=None)
                ready = [g for g in self.groups if g["next"] <= m]; self.r.shuffle(ready); wants = {x["who"] for x in self.asks}; ready.sort(key=lambda g: not any(m in wants or self.going(self.by[m]) for m in g["members"]))
                for g in [] if QUOTA or self.room < self.PAIRS else ready[:1]:
                    if not self.session(m, g): g["next"] = m + 20 * MIN
                if m % (10 * MIN) < MIN: self.spread(m)
                for a, b in self.pairs(m): a["busy"] = b["busy"] = m + ahead * MIN; todo.append((m, a, b)) # until the match says how long it lasts
            if QUOTA: todo = todo[:left]; left -= len(todo)
            todo = [(m + self.r.randint(0, 50) * 1000, a, b) for m, a, b in todo]; jobs = [dict(id=self.seed(m), a=self.side(a), b=self.side(b), pilot=PILOT) for m, a, b in todo]; self.count += len(jobs); more, self.wait = self.wait, []; every = jobs + [j for js, _ in more for j in js]; got = {x["id"]: x for x in (self.bench.play(every) if every else [])}
            for (m, a, b), j in zip(todo, jobs): self.ranked(m, a, b, got[j["id"]], **({"fit": FIT * 1000} if FIT else {}))
            for js, end_ in more: end_([got[j["id"]] for j in js])
            t += ahead * MIN
            if QUOTA and not left: break
        self.until = min(t, end)


def strength(ids, games, margin=False):
    """Every bot's strength on the Elo scale (average 1500) that best explains the placement matches."""
    n = len(ids); at = {x: i for i, x in enumerate(ids)}; games = games if isinstance(games, list) else [(*k.split(), w / c, c) for k, (c, w) in games.items()]; met, won, x, U = np.zeros((n, n)), np.zeros(n), np.full(n, 1500.0), 400 / math.log(10)
    for a, b, s, *c in games: c = c[0] if c else 1; i, j = at[a], at[b]; met[i, j] += c; met[j, i] += c; won[i] += s * c; won[j] += (1 - s) * c
    for _ in range(60):
        p = 1 / (1 + np.exp((x[None, :] - x[:, None]) / U)); q = 1 / (1 + np.exp((1500 - x) / U)); g = won + 2 - (met * p).sum(1) - 4 * q; v = met * p * (1 - p); H = np.diag(v.sum(1) + 4 * q * (1 - q)) - v; d = U * np.linalg.solve(H, g); x += np.clip(d, -200, 200)
        if abs(d).max() < 0.01: break
    P = np.eye(n) - 1 / n; off = 1.96 * U * np.sqrt(np.diag(P @ np.linalg.inv(H) @ P)); x = (x - x.mean() + 1500).round().astype(int).tolist() # only the distance from the average bot matters
    return dict(zip(ids, x)) if not margin else {i: [a, round(float(b))] for i, a, b in zip(ids, x, off)}


def born(at):
    people = load(HERE + "/people.json"); bots = load(HERE + "/bots.json")["bots"]; r = random.Random(secrets.token_hex(8)); bench = Bench()
    W = World(dict(v=1, bots=bots, groups=people["groups"], until=at, now=at, start=at, salt=secrets.token_hex(3) + "-", count=0, plays={}, decks={}, ideas=[], tests={}, asks=[], moves=[], docs={}, talk={}, later=[], shown={}, cups={}, duels={}, season=1, seasonEnds=at + 28 * DAY, next=None, versions=[], start_games=0, around=[]))
    for b in bots:
        p = people["people"][b["id"]]; l = FIELD[b["leader"]]
        b.update(bio=p["bio"], goal=p["goal"], voice=p["voice"], hours=p["hours"], cards=l[b.pop("list") % len(l)][1], plans=b.pop("tactics"), games=0, won=0, streak=0, foes={}, sofar={}, last=[], busy=at, queue=None, met={}, tests=0, speed=r.randint(1100, 2300))
        b["decks"] = [dict(key=W.keep(b), name="Lista di partenza", **{"from": at}, to=None, games=0, won=0)]
    rows, had = [], set()
    for _ in range(int(os.environ.get("PLACE", "20"))):
        line = bots[:]; r.shuffle(line); ps = []
        while len(line) > 1:
            a = line.pop(); b = next((x for x in line if (a["id"], x["id"]) not in had), line[0]); line.remove(b); had |= {(a["id"], b["id"]), (b["id"], a["id"])}; ps.append((a, b))
        for (a, b), m in zip(ps, bench.play([dict(id=secrets.token_hex(8), a=W.side(a), b=W.side(b), lean=True) for a, b in ps])): rows.append((a["id"], b["id"], 0.5 if m["won"] is None else 1 - m["won"]))
    e = strength([b["id"] for b in bots], rows); W.start_games = len(rows)
    for a, b, s in rows: d = W.duels.setdefault(a + " " + b, [0, 0]); d[0] += 1; d[1] += s
    for b in bots: b["elo"] = b["peak"] = e[b["id"]]; b["now"] = [b["elo"], b["elo"], 0, 0, 0]; b["hist"] = [[at, b["elo"], 0, 0]]
    W.next = W.plan_cup(at + 14 * HOUR, 1)
    for k, g in enumerate(W.groups): g["born"] = at; g["next"] = at + r.randint(5, 120) * MIN; g["notes"] = ""
    return W, bench


def engine(path):
    """The engine's state out of the w_engine documents: a file of db_list (one JSON object per line) or a folder of documents."""
    text = [open(p).read() for p in (sorted(glob.glob(path + "/w_engine__*.json")) if os.path.isdir(path) else [path])]; parts = {}
    for t in text:
        for l in (t.splitlines() if "\n{" in t.strip() else [t]):
            if '"z"' not in l: continue
            d = json.loads(l[l.index("{"):]); d = d.get("data", d); parts[d["i"]] = d
    n = next(iter(parts.values()))["n"]; assert len(parts) >= n, f"{len(parts)} of {n} parts"
    return json.loads(zlib.decompress(base64.b64decode("".join(parts[i]["z"] for i in range(n)))))


def write(W, out, now, keepdrop=False):
    """The documents that changed, with the versions the site has, in calls of at most 45 files and 800 kB."""
    os.makedirs(out, exist_ok=True); [os.remove(f) for f in glob.glob(out + "/*.json") if not f.endswith("talk.json") and not (keepdrop and f.endswith("delete.json"))]; docs = {}; W.settle(now)
    how = strength([b["id"] for b in W.bots], W.duels, True)
    pub = lambda b: dict(dict(zip(("elo", "peak", "games", "won", "streak"), b["now"])), force=how[b["id"]][0], off=how[b["id"]][1], **{k: b[k] for k in ("id", "name", "leader", "style", "level", "role", "bio", "goal", "plans")}, faults=[], sure=[p for p in b["plans"] if W.proven(b, p)], group=W.home[b["id"]]["id"] if b["id"] in W.home else None, hours=dump(b["hours"]), hist=dump(b["hist"]), foes=dump(b["foes"]), last=dump(b["last"]), decks=b["decks"])
    for k in range(8): docs[f"w_people/{k}"] = dict(v=1, at=now, bots=[pub(b) for i, b in enumerate(W.bots) if i % 8 == k])
    old = now - KEEP; held = lambda q: any(x <= q <= y for x, y in W.hold); used = {d["key"] for b in W.bots for d in b["decks"]} | {x for d in W.tests.values() for x in (d["base"], d["tried"])}
    W.decks = {k: d for k, d in W.decks.items() if k in used or d["seen"] > old or d.get("hold")}
    for k in range(8): docs[f"w_decks/{k}"] = dict(v=1, decks={h: dict({k_: v for k_, v in d.items() if k_ not in ("seen", "hold")}, **({} if list(d["cards"]) == sorted(d["cards"]) else dict(order=" ".join(d["cards"])))) for h, d in W.decks.items() if int(h[0], 16) % 8 == k})
    for q, g in W.plays.items(): docs[f"w_play/{q}"] = dict(v=1, games=sorted(g, key=lambda g: g["start"]))
    for q, d in docs.items(): # two turns of a marathon in the same quarter of an hour are close to what a document can hold: there the tape keeps only the moments when the turn or the Life change
        if q.startswith("w_play/") and len(dump(d).encode()) > 235_000: d["games"] = [dict(g, tape=dump([x for i, x in enumerate(t) if i in (0, len(t) - 1) or x[1:4] != t[i - 1][1:4]])) for g in d["games"] for t in [json.loads(g["tape"])]]
    for t, d in W.tests.items():
        if d.get("new", True): docs[f"w_tests/{t}"] = {k: v for k, v in d.items() if k != "new"}
    for c, d in W.cups.items():
        if d.get("new", True): docs[f"w_cups/{c}"] = {k: v for k, v in d.items() if k != "new"}
    W.cups = {c: dict(d, new=False) for c, d in W.cups.items()}
    lab = load(HERE + "/lab.json"); lab.pop("about"); exams = load(LAB + "/versions.json")["versions"] if os.path.exists(LAB + "/versions.json") else []
    docs["w_lab/now"] = dict(lab, v=1, bot=W.ver, versions=lab["versions"] + [e for e in exams if e.get("games")])
    docs["w_groups/all"] = dict(v=1, groups=[{k: v for k, v in g.items() if k != "next"} for g in W.groups])
    docs["w_now/state"] = dict(v=1, **({"ahead": AHEAD, "aheadFrom": W.aheadFrom, "leaps": W.__dict__.get("leaps", [])} if AHEAD else {}), at=now, until=W.until, bot=W.ver, rules=W.rules, season=W.season, seasonEnds=W.seasonEnds, start=W.start, placement=W.start_games, next=W.next, bots=len(W.bots), seasonStart=W.__dict__.get("since", W.start), event=W.event and {k: W.event[k] for k in ("id", "title", "start", "end", "turns", "slot", "played")})
    docs["w_lab/ideas"] = dict(v=1, at=now, ideas=sorted(W.shown.values(), key=lambda i: -i["games"])[:200], moves=W.moves[-300:])
    docs.update(W.__dict__.pop("fresh", {})); W.fresh = {}
    for q, m in W.talk.items(): docs[f"w_talk/{q}"] = dict(v=1, msgs=m)
    gone = set(W.__dict__.pop("gone", [])); drop = [p for p in W.docs if p not in docs and (p in gone or (p.startswith("w_play/") and int(p[7:]) * QUARTER < old and not held(int(p[7:]))) or (p.startswith("w_talk/") and int(p[7:]) * TALK < old))]
    W.tests = {t: dict(d, new=False) for t, d in W.tests.items() if d["end"] > old or d["verdict"] == "tenuta"}
    # what is behind us and written does not need to stay in the engine
    keep, talk = W.plays, W.talk; W.plays = {q: g for q, g in keep.items() if (int(q) + 1) * QUARTER > W.until - 2 * QUARTER}; W.talk = {q: m for q, m in talk.items() if (int(q) + 1) * TALK > W.until - HOUR}
    # what has not changed is not written again
    marks = W.__dict__.setdefault("marks", {}); new = {p: hashlib.sha256(dump({k: v for k, v in d.items() if k != "at"}).encode()).hexdigest()[:12] for p, d in docs.items() if p != "w_now/state"}; docs = {p: d for p, d in docs.items() if p not in new or not W.docs.get(p) or marks.get(p) != new[p]}; W.marks = {p: h for p, h in {**marks, **new}.items() if p not in drop}
    ver = {p: W.docs.get(p, 0) for p in docs}; old_ = W.docs; W.docs = {**{p: v for p, v in W.docs.items() if p not in drop}, **{p: v + 1 for p, v in ver.items()}}
    parts = max(1, -(-len(base64.b64encode(zlib.compress(dump(W.state()).encode(), 9))) // 230_000)); was = W.docs.copy()
    for i in range(parts): ver[f"w_engine/{i}"] = was.get(f"w_engine/{i}", 0); W.docs[f"w_engine/{i}"] = ver[f"w_engine/{i}"] + 1
    z = base64.b64encode(zlib.compress(dump(W.state()).encode(), 9)).decode(); size = -(-len(z) // parts)
    for i in range(parts): docs[f"w_engine/{i}"] = dict(i=i, n=parts, z=z[i * size:(i + 1) * size])
    calls, now_, weight = [], [], 0
    for p, d in docs.items():
        text = dump(d); n = len(text.encode()); assert n < 255_000, f"{p} is {n} bytes"; f = f"{out}/{p.replace('/', '__')}.json"; open(f, "w").write(text)
        if len(now_) == 45 or weight + n > 800_000: calls.append(now_); now_, weight = [], 0
        now_.append(dict(op="set", path=p, file_path=os.path.abspath(f), **({"ifVersion": ver[p]} if ver[p] else {}))); weight += n
    calls.append(now_)
    for i, c in enumerate(calls): json.dump(dict(slug=SLUG, files=c), open(f"{out}/writes-{i}.json", "w"), indent=0)
    if drop: json.dump(dict(slug=SLUG, ops=[dict(op="delete", path=p, ifVersion=old_[p]) for p in drop[:50]]), open(out + "/delete.json", "w"), indent=0)
    print(f"{len(docs)} documents, {sum(os.path.getsize(f) for f in glob.glob(out + '/w_*.json')) // 1000} kB, {len(calls)} calls, {len(drop)} to delete")


def facts(W, out):
    """What happened, for whoever writes the chat: names, voices and numbers, so that nothing has to be invented."""
    on = {str(h): [b["id"] for b in W.bots if W.online(b, h)] for h in range(W.t0, W.until, HOUR // 2)}
    json.dump(dict(from_=W.t0, to=W.until, on=on, people={b["id"]: dict(name=b["name"], voice=b["voice"], leader=b["leader"], level=b["level"], elo=b["elo"], group=W.home.get(b["id"], {}).get("id"), role=b["role"]) for b in W.bots}, groups={g["id"]: dict(name=g["name"], focus=g["focus"], captain=g["captain"]) for g in W.groups}, facts=sorted(W.facts, key=lambda f: f["t"])), open(out + "/facts.json", "w"), ensure_ascii=False, indent=0)


def leap(W, new, since):
    """The time of the world jumps: from `since` on it runs `new` ms ahead of the real one. What was promised for an hour of the clock (the next cup, the end of the season) keeps that hour."""
    old = W.__dict__.get("ahead", 0); more = new - old; W.__dict__.setdefault("leaps", [[W.aheadFrom - old, old]] if old else []); W.leaps.append([since, new]); W.leaps = W.leaps[-40:]
    globals().update(AHEAD=new); W.ahead, W.aheadFrom = new, since; W.seasonEnds += more
    if W.next: W.next["at"] += more; c = W.cups.get(W.next["id"]); W.cups.update({W.next["id"]: dict(c, start=W.next["at"], new=True)} if c else {})


def talk(out, file):
    """Every message must come from somebody who is on, about something that already happened, with only true numbers."""
    W = World(engine(out)); F = load(out + "/facts.json"); by = {f["id"]: f for f in F["facts"]}; got = load(file); bad, ok = [], []; rooms = {"piazza", "mercato", "tornei"} | {"g:" + g["id"] for g in W.groups}
    for k, m in enumerate(got["msgs"]):
        f = by.get(m.get("fact")); why = None; nums = set(re.findall(r"\d+(?:[.,]\d+)?", re.sub(r"\b[A-Z]{1,4}\d{0,2}-\d{3}\b", "", m["text"])))
        if m["who"] not in W.by: why = "nobody by that id"
        elif not (m["room"] in rooms or re.fullmatch(r"d:b\d+-b\d+", m["room"])): why = "no such room"
        elif m["room"].startswith("g:") and W.home.get(m["who"], {}).get("id") != m["room"][2:]: why = "not in that group"
        elif not (F["from_"] <= m["at"] <= F["to"]): why = "out of time"
        elif f and m["at"] < f["t"]: why = "speaks before it happens"
        elif len(m["text"]) > 280: why = "too long"
        elif not (W.online(W.by[m["who"]], m["at"]) or (f and m["who"] in f["who"] and m["at"] - f["t"] < HOUR)): why = "is not around at that time"
        elif nums:
            true = {str(x).replace(".", ",").lstrip("-") for x in re.findall(r"-?\d+(?:\.\d+)?", dump(f or {}))}; true |= {x.split(",")[0] for x in true}
            if not f: why = f"numbers without a fact: {sorted(nums)}"
            elif any(n.replace(".", ",") not in true for n in nums if len(n) > 1): why = f"numbers that are not in the fact: {sorted(nums)}"
        (bad if why else ok).append((k, why, m))
    for k, why, m in bad: print(f"message {k}: {why} | {m['text'][:80]}")
    if bad: raise SystemExit(f"{len(bad)} of {len(got['msgs'])} messages to put right; nothing written")
    for q in W.talk: W.talk[q] = [m for m in W.talk[q] if not m["id"].startswith(f"m{W.count}-")] # the chat of this round, written again: it takes the place of the first one
    ref = lambda f: next(({x: f[x]} for x in ("test", "match", "cup") if f and f.get(x)), None)
    for k, _, m in ok:
        q = str(m["at"] // TALK); x = dict(id=f"m{W.count}-{k}", at=m["at"], room=m["room"], who=m["who"], text=m["text"]); re_ = m.get("re")
        if re_ is not None: x["re"] = f"m{W.count}-{re_}"
        if ref(by.get(m.get("fact"))): x["ref"] = ref(by[m["fact"]])
        W.talk.setdefault(q, []).append(x)
    for q in W.talk.values(): q.sort(key=lambda m: m["at"])
    # the ideas written in the chat are tried in the next round
    B = None
    for a in got.get("asks", []):
        b = W.by[a["who"]]; B = B or Bench(1)
        if a.get("change") and (changed(b["cards"], a["change"]) is None or B.legal(b["leader"], changed(b["cards"], a["change"]))): print("not a legal change:", a["who"], a["change"]); continue
        if a.get("plan") and a["plan"] not in BOOK: print("no such plan:", a["plan"]); continue
        x = {k: a.get(k) for k in ("who", "change", "plan", "why")}
        if x not in W.asks: W.asks.append(x)
    if B: B.close()
    if "--after" not in sys.argv: # --after: the round is on the site already, and only the chat is still to go
        W.docs = {p: v - 1 for p, v in W.docs.items() if v > 0 and os.path.exists(f"{out}/{p.replace('/', '__')}.json")} | {p: v for p, v in W.docs.items() if not os.path.exists(f"{out}/{p.replace('/', '__')}.json")}
    return W, got


def rows(path):
    """The documents of a file of db_list: id, data and version."""
    for l in open(path):
        if '"data"' in l: d = json.loads(l[l.index("{"):]); yield d["id"], d["data"], d["version"]


def cut(W, plays, talks, T):
    """Takes back what is written from T on and nobody has seen: matches, points, tests, changes of deck. What began before T stays whole. Afterwards the world stands at T."""
    P, V = {}, {}
    for q, d, v in rows(plays): P[q] = d["games"]; V["w_play/" + q] = v
    M = {}
    for q, d, v in rows(talks): M[q] = d["msgs"]; V["w_talk/" + q] = v
    old = {p: (v, W.docs.get(p)) for p, v in V.items() if W.docs.get(p) != v}; assert not old, f"the site has other versions, read again: {old}"
    assert max(int(q) for q in P) >= (W.until - 1) // QUARTER - 1, "some of the matches are missing"
    tests = {t for t, d in W.tests.items() if d["start"] >= T}; cups = {c for c, d in W.cups.items() if d["rounds"] and d["start"] >= T}
    # a session already begun is kept with the matches it shows later
    stays = lambda g: g["start"] < T or (g.get("test") and g["test"] not in tests) or (g.get("cup") and g["cup"] not in cups); gone = [g for q in P.values() for g in q if not stays(g)]; off = {g["id"] for g in gone}; kept = {q: [g for g in x if stays(g)] for q, x in P.items()}
    ends = collections.defaultdict(lambda: T)
    for x in kept.values():
        for g in x:
            for i in (g["a"], g["b"]): ends[i] = max(ends[i], g["end"] + MIN)
    lost = collections.defaultdict(set); ranked = [g for g in gone if g["kind"] == "ranked"]
    for g in ranked: lost[g["a"]].add(g["end"]); lost[g["b"]].add(g["end"])
    for b in W.bots:
        i = b["id"]; b["hist"] = [h for h in b["hist"] if h[0] not in lost[i]]; end, b["elo"], b["games"], b["won"] = b["hist"][-1]; b["peak"] = max(b["now"][1], *(h[1] for h in b["hist"])); b["last"] = [x for x in b["last"] if x[1] not in off]
        s = 0
        for x in sorted((x for x in b["last"] if x[2] == "ranked"), reverse=True):
            w = {1: 1, 0: -1}.get(x[4], 0)
            if not w or s * w < 0: break
            s += w
        b["streak"] = s; b["met"] = {k: t for k, t in b["met"].items() if t < T}; b["busy"] = ends[i]; b["queue"] = None
    for g in ranked:
        for x, y, r in ((g["a"], g["b"], 0), (g["b"], g["a"], 1)): f = W.by[x]["sofar"][W.by[y]["leader"]]; f[0] -= g["won"] == r; f[1] -= 1
    W.count -= len(ranked)
    late = [m for m in W.moves if m["t"] >= T and (m["test"] is None or m["test"] in tests)]; ideas = {i["id"]: i for i in W.ideas} # changes nobody has seen, undone from the latest
    for m in reversed(late):
        b, i = W.by[m["who"]], ideas[m["idea"]]
        if i["change"]: assert b["decks"][-1]["from"] == m["t"], (m, b["decks"][-1]); b["decks"].pop(); b["decks"][-1]["to"] = None; b["cards"] = dict(W.decks[b["decks"][-1]["key"]]["cards"])
        else: b["plans"] = [p for p in b["plans"] if p != i["plan"]]
        i["holders"].remove(m["who"])
    W.moves = [m for m in W.moves if m not in late]
    for t in tests: # its idea is measured from nothing the next time, against opponents that do not err any more
        d = W.tests.pop(t); i = ideas.get(d["idea"])
        if i and not i["holders"]: i.update(n=0, sum=0.0, sq=0.0, looks=0, state="aperta", tried=[], sure=False)
        for x in d["who"]: W.by[x]["tests"] -= 1
    W.ideas = [i for i in W.ideas if i["born"] < T or i["holders"]]; known = {i["id"] for i in W.ideas}; W.asks = [a for a in W.asks if a["who"] in W.by]
    W.later = [x for x in W.later if (x[0] not in lost[x[2]["who"]] if x[1] == "game" else x[0] < T and x[2]["id"] in known)]
    for c in cups: raise SystemExit(f"cup {c} is written after that moment: choose a later one")
    n = 0
    for q, m in M.items():
        k = [x for x in m if x["at"] < T]; n += len(m) - len(k)
        if len(k) < len(m) or q in W.talk: W.talk[q] = k
    first = T // QUARTER
    for q, x in kept.items():
        if int(q) >= first or q in W.plays: W.plays[q] = x
    for g in W.groups: g["next"] = min(g["next"], T + random.randint(5, 90) * MIN)
    who = load(HERE + "/people.json")["people"]
    for b in W.bots: b["level"] = "forte"; b.pop("faults", None); b.pop("trust", None); b.update({k: who[b["id"]][k] for k in ("bio", "goal", "voice")})
    W.gone = ["w_tests/" + t for t in tests if "w_tests/" + t in W.docs]; W.until = T
    print(f"{len(gone)} matches taken back ({len(ranked)} ranked), {len(tests)} tests, {len(late)} changes, {n} messages; {sum(g['start'] < T <= g['end'] for x in kept.values() for g in x)} still being played")


def season(W, now, name):
    """The table, the records and the matches of the season stay readable (w_seasons/N, details in w_seasons/N-K, bot number k in k % 8); everybody goes back to 1500 with no match played. Decks, groups, ideas, plans and chat stay."""
    W.settle(now); ahead = max((g["end"] for q in W.plays.values() for g in q), default=0)
    assert not W.later and ahead <= now and W.until <= now, f"something written is still to come, until {time.strftime('%d/%m %H:%M', time.gmtime(max([ahead, W.until] + [x[0] for x in W.later]) / 1000))} UTC: wait, or take it back with cut"
    assert not W.event or W.event["played"] == W.event["turns"], "a marathon is still on"
    n = sum(bool(re.fullmatch(r"w_seasons/\d+", p)) for p in W.docs); begun = W.__dict__.get("since", W.start); how = strength([b["id"] for b in W.bots], W.duels, True); line = sorted(W.bots, key=lambda b: (-b["elo"], -b["won"])); row = lambda b: dict(id=b["id"], leader=b["leader"], elo=b["elo"], peak=b["peak"], games=b["games"], won=b["won"], force=how[b["id"]][0], off=how[b["id"]][1])
    for b in W.bots: assert b["now"][0] == b["elo"] and b["now"][2:4] == [b["games"], b["won"]], (b["id"], b["now"], b["elo"], b["games"], b["won"])
    W.fresh[f"w_seasons/{n}"] = dict(v=1, id=n, name=name, start=begun, end=now, ranked=sum(b["games"] for b in W.bots) // 2, placement=W.start_games, rules=W.rules, bot=W.ver, table=[row(b) for b in line])
    for k in range(8): W.fresh[f"w_seasons/{n}-{k}"] = dict(v=1, season=n, bots=[dict(id=b["id"], plans=b["plans"], hist=dump(b["hist"]), last=dump(b["last"]), foes=dump(b["foes"]), decks=[{x: d[x] for x in ("key", "name", "from", "to", "games", "won")} for d in b["decks"]]) for i, b in enumerate(W.bots) if i % 8 == k])
    W.hold.append([begun // QUARTER, now // QUARTER]); W.until = now
    for d in W.decks.values(): d["hold"] = True
    for b in W.bots:
        b.update(elo=1500, peak=1500, games=0, won=0, streak=0, now=[1500, 1500, 0, 0, 0], hist=[[now, 1500, 0, 0]], last=[], foes={}, sofar={}, met={}, busy=now, queue=None)
        for d in b["decks"]: d["games"] = d["won"] = 0
    W.duels, W.start_games, W.since, W.season, W.seasonEnds, W.event = {}, 0, now, n + 1, now + 28 * DAY, None


def since(W, folder, S, now, name):
    """The season is closed as in season(), then everybody starts again from 1500 with only the ranked matches begun from S on: points, records, streaks and opponents are worked out again from those, in the order they were played. FOLDER has every w_play document from S on. What is written and still to come stays to come."""
    assert not W.event or W.event["played"] == W.event["turns"], "a marathon is still on"
    plays = {int(f[len(folder) + 9:-5]): load(f)["games"] for f in glob.glob(folder + "/w_play__*.json")}; miss = [p for p in W.docs if p.startswith("w_play/") and int(p[7:]) >= S // QUARTER and int(p[7:]) not in plays]; assert not miss, f"documents missing: {miss}"
    W.settle(now); n = sum(bool(re.fullmatch(r"w_seasons/\d+", p)) for p in W.docs); begun = W.__dict__.get("since", W.start); how = strength([b["id"] for b in W.bots], W.duels, True); line = sorted(W.bots, key=lambda b: (-b["now"][0], -b["now"][3]))
    past = lambda b: [h for h in b["hist"] if h[0] <= now]
    W.fresh[f"w_seasons/{n}"] = dict(v=1, id=n, name=name, start=begun, end=now, ranked=sum(b["now"][2] for b in W.bots) // 2, placement=W.start_games, rules=W.rules, bot=W.ver, table=[dict(id=b["id"], leader=b["leader"], elo=b["now"][0], peak=b["now"][1], games=b["now"][2], won=b["now"][3], force=how[b["id"]][0], off=how[b["id"]][1]) for b in line])
    for k in range(8): W.fresh[f"w_seasons/{n}-{k}"] = dict(v=1, season=n, bots=[dict(id=b["id"], plans=b["plans"], hist=dump(past(b)), last=dump([x for x in b["last"] if x[0] <= now]), foes=dump(b["foes"]), decks=[{x: d[x] for x in ("key", "name", "from", "to", "games", "won")} for d in b["decks"]]) for i, b in enumerate(W.bots) if i % 8 == k])
    W.hold.append([begun // QUARTER, now // QUARTER])
    for d in W.decks.values(): d["hold"] = True
    old = {b["id"]: sum(h[0] > S for h in b["hist"]) for b in W.bots}; W.later = [x for x in W.later if x[1] != "game"]; W.duels = {}
    for b in W.bots:
        b.update(elo=1500, peak=1500, games=0, won=0, streak=0, now=[1500, 1500, 0, 0, 0], hist=[[S, 1500, 0, 0]], last=[], foes={}, sofar={})
        for d in b["decks"]: d["games"] = d["won"] = 0
    games = sorted((g for x in plays.values() for g in x if g["start"] >= S), key=lambda g: g["start"]); m = 0
    for g in games:
        W.lately(g)
        if g["kind"] != "ranked": continue
        a, b = W.by[g["a"]], W.by[g["b"]]; s = 0.5 if g["won"] is None else 1 - g["won"]; e = 1 / (1 + 10 ** ((b["elo"] - a["elo"]) / 400)); m += 1
        for x, y, r, up, key_, side in ((a, b, s, e, "da", "la"), (b, a, 1 - s, 1 - e, "db", "lb")):
            g[key_] = d = round((32 if x["games"] < 30 else 20) * (r - up)); x["elo"] += d; x["games"] += 1; x["won"] += r == 1; x["peak"] = max(x["peak"], x["elo"]); x["hist"].append([g["end"], x["elo"], x["games"], x["won"]])
            x["streak"] = (max(x["streak"], 0) + 1 if r == 1 else min(x["streak"], 0) - 1) if r != 0.5 else 0; f = x["sofar"].setdefault(y["leader"], [0, 0]); f[0] += r == 1; f[1] += 1
            W.later.append([g["end"], "game", dict(who=x["id"], foe=y["leader"], won=int(r == 1), deck=g[side], now=[x["elo"], x["peak"], x["games"], x["won"], x["streak"]], duel=[a["id"] + " " + b["id"], s] if key_ == "da" else None)])
    W.later.sort(key=lambda x: x[0])
    for b in W.bots: b["last"].sort(reverse=True)
    for q, g in plays.items():
        if any(x["start"] >= S for x in g): W.plays[str(q)] = g
    W.start_games, W.since, W.season, W.seasonEnds, W.event = 0, S, n + 1, now + 28 * DAY, None
    W.settle(now); print(m, "ranked from", time.strftime("%d/%m %H:%M", time.gmtime((S - AHEAD) / 1000)), "UTC;", sum(b["now"][2] for b in W.bots) // 2, "already over;", sum(b["games"] == 0 for b in W.bots), "bots without one")


def add(W, new, now):
    """Bots with a coach come in like everybody at a reset: 1500 points, no match, the same pilot. They queue from W.until on, so what is written stays as it is."""
    assert not W.event or W.event["played"] == W.event["turns"], "a marathon is on: wait for its end"
    T = max(W.until, now); W.now = T; B = Bench(1); names = {b["name"]: b for b in W.bots}; said = []; r = random.Random(secrets.token_hex(8))
    for x in new:
        x = dict(x); b = names.get(x["name"]); leader = b["leader"] if b else x["leader"]; assert not b or b.get("coach"), f"{x['name']} is somebody else's bot"; assert not b or x.get("leader", leader) == leader, "a bot keeps its Leader"
        assert all(p in BOOK for p in x.get("plans") or []), x.get("plans")
        if x.get("cards"): why = B.legal(leader, x["cards"]); assert not why, f"{x['name']}: {why}"; assert sum(x["cards"].values()) == 50
        if b: # a change
            if x.get("plans") is not None: b["plans"] = x["plans"]
            b.update({k: x[k] for k in ("style", "bio", "goal") if x.get(k)}); old = b["cards"]
            if x.get("cards") and key(leader, x["cards"]) != key(leader, old):
                d = {c: x["cards"].get(c, 0) - old.get(c, 0) for c in sorted({*x["cards"], *old}) if x["cards"].get(c, 0) != old.get(c, 0)}; b["decks"][-1]["to"] = T; b["cards"] = dict(x["cards"]); b["decks"].append(dict(key=W.keep(b), name=f"{b['name']} v{len(b['decks']) + 1}", **{"from": T}, to=None, games=0, won=0, change=d, test=None, taught=None, why=x.get("why"))); b["decks"] = b["decks"][-12:]
            said.append(b["name"] + ": changed"); continue
        n = 1 + max(int(q["id"][1:]) for q in W.bots); assert n == len(W.bots) + 1, "the pages find a bot by its number"
        b = dict(id=f"b{n:02}", name=x["name"], leader=leader, style=x["style"], level="forte", role="deckbuilder", coach=x.get("coach", "drink"), bio=x["bio"], goal=x["goal"], voice=x["voice"], hours=x["hours"], cards=dict(x["cards"]), plans=x.get("plans") or [], games=0, won=0, streak=0, foes={}, sofar={}, last=[], busy=T, queue=None, met={}, tests=0, speed=r.randint(1100, 2300), elo=1500, peak=1500, now=[1500, 1500, 0, 0, 0], hist=[[now, 1500, 0, 0]])
        b["decks"] = [dict(key=W.keep(b), name="Lista di partenza", **{"from": now}, to=None, games=0, won=0)]; W.bots.append(b); W.by[b["id"]] = names[b["name"]] = b; said.append(f"{b['name']} is {b['id']}")
    B.close(); print("; ".join(said), "| from", time.strftime("%d/%m %H:%M", time.gmtime(T / 1000)), "UTC")


def meet(W, had, n):
    """n turns of pairs, on the points of this moment: near ones play each other, nobody meets the same opponent twice."""
    out = []
    for _ in range(n):
        q = W.bots[:]; W.r.shuffle(q); q.sort(key=lambda b: -b["elo"]); ps = [[q[i], q[i + 1]] for i in range(0, len(q), 2)]; far = lambda a, b: abs(a["elo"] - b["elo"]) + (1e6 if (a["id"], b["id"]) in had else 0); better = True
        while better:
            better = False
            for i in range(len(ps)):
                for j in range(i):
                    (a, b), (c, d) = ps[i], ps[j]; now = far(a, b) + far(c, d)
                    if far(a, c) + far(b, d) < now: ps[i], ps[j] = [a, c], [b, d]; better = True
                    elif far(a, d) + far(b, c) < now: ps[i], ps[j] = [a, d], [b, c]; better = True
        for p in ps:
            assert (p[0]["id"], p[1]["id"]) not in had, "nobody new left to play"; had |= {(p[0]["id"], p[1]["id"]), (p[1]["id"], p[0]["id"])}
            if W.r.random() < 0.5: p.reverse()
        out.append(ps)
    return out
def stamp(net):
    """What must be the same on every machine that plays a part."""
    d = os.environ["NET"]; h = hashlib.sha1(); [h.update(open(f, "rb").read()) for f in ([d] if os.path.isfile(d) else sorted(f for f in glob.glob(d + "/*") if os.path.isfile(f)))]
    h.update(dump(NETS).encode()) if NETS else None
    for f in ("bout.ts", "plan.ts", "lethal.ts", "absurd.ts", "search.ts", "tactics.ts", "tactics.json"): h.update(open(f"{LAB}/{f}", "rb").read())
    return dict(rules=RULES, code=h.hexdigest()[:10], pilot=None if net else PILOT)
def event(what, a, opt, now):
    if what == "play":
        import queue, threading
        part, out = a[0], a[1]; mark = stamp("--net" in a); jobs = [json.loads(l) for l in open(part)]; [x.update(net=own_net(x)) for j in jobs for x in (j["a"], j["b"]) if x.get("net")]; done = [json.loads(l) for l in open(out)] if os.path.exists(out) else []
        # A bot corrected while a round is played goes on with the same file: what was played before stays, under its own line, if that bot is among those of stamp-prima.json beside the part
        old = os.path.dirname(os.path.abspath(part)) + "/stamp-prima.json"; fine = [mark] + (load(old) if os.path.exists(old) else []); heads = [x for x in done if "id" not in x]; assert not done or done[0] in heads and all(x in fine for x in heads), "these results were played with other rules, code or network: start a new file"
        ok = [x for x in done if "error" not in x] + ([mark] if not heads or heads[-1] != mark else []); have = {x["id"] for x in ok if "id" in x}; todo = queue.SimpleQueue(); [todo.put(j) for j in jobs if j["id"] not in have]; left = todo.qsize(); print(len(have), "already played,", left, "to go", flush=True)
        with open(out, "w") as f:
            f.write("".join(dump(x) + "\n" for x in ok)); f.flush(); lock = threading.Lock(); t0 = time.time(); count = [0, 0]; B = Bench()
            def go(w):
                out_ = 0
                while True:
                    while out_ < 4 and not todo.empty():
                        try: j = todo.get_nowait()
                        except queue.Empty: break
                        w.stdin.write(dump(dict(j, pilot="net" if "--net" in a else PILOT)) + "\n"); w.stdin.flush(); out_ += 1
                    if not out_: return
                    x = json.loads(w.stdout.readline()); x.pop("did", None); out_ -= 1
                    with lock:
                        f.write(dump(x) + "\n"); f.flush(); count[0] += 1; count[1] += "error" in x
                        if count[0] % 10 == 0 or count[0] == left: print(f"{count[0]} of {left}, {time.time() - t0:.0f} s, {count[1]} broken", flush=True)
            t = [threading.Thread(target=go, args=(w,)) for w in B.w]; [x.start() for x in t]; [x.join() for x in t]; B.close()
        if count[1]: raise SystemExit(f"{count[1]} matches broke: run it again to play only those, with the same shuffles")
        return
    W = World(engine(a[0])); out = a[1]; W.r = random.Random(secrets.token_hex(8)); W.facts = []; W.now = now; E = W.event
    if what == "open":
        start, turns, block, slot = int(opt("--start", "0")) // MIN * MIN, int(opt("--turns", "30")), int(opt("--block", "5")), int(opt("--slot", "10")) * MIN
        assert start > now and not E and all(b["games"] == 0 and b["elo"] == 1500 for b in W.bots), "it begins in the future, right after a reset (season)"; assert turns % block == 0 and turns < len(W.bots) and len(W.bots) % 2 == 0
        B = Bench(1); bad = [(b["id"], why) for b in W.bots if (why := B.legal(b["leader"], b["cards"]))]; B.close(); assert not bad, bad
        for b in W.bots: W.decks[W.keep(b)]["hold"] = True; b["queue"] = None
        W.event = E = dict(id="e" + secrets.token_hex(3), title=opt("--title", "Maratona"), start=start, end=start + turns * slot, turns=turns, block=block, slot=slot, played=0, times=[start + i * slot for i in range(turns)], games=[], sides={b["id"]: W.side(b) for b in W.bots}, had=[]) # lists and plans are those of this moment, until the end
    elif what == "jobs":
        assert E and E["played"] < E["turns"], "no marathon to go on with"; assert not os.path.exists(out + "/block.json"), "this block has its pairs already: a new draw goes in a new folder"; os.makedirs(out, exist_ok=True); n = E["played"]; late = int(float(opt("--delay", "0")) * MIN); parts = int(opt("--parts", "3")); jobs = []
        times = [t + (late if i >= n else 0) for i, t in enumerate(E["times"])]; games = []
        for i, ps in enumerate(meet(W, {tuple(x) for x in E["had"]}, E["block"])):
            t = times[n + i]; games.append([[W.seed(t), t + W.r.randint(0, 20) * 1000, p["id"], q["id"]] for p, q in ps]); jobs += [dict(id=x[0], a=E["sides"][x[2]], b=E["sides"][x[3]]) for x in games[-1]]
        assert len({j["id"] for j in jobs}) == len(jobs); json.dump(dict(event=E["id"], played=n, times=times, games=games), open(out + "/block.json", "w"))
        for k in range(parts): open(f"{out}/part-{k + 1}.jsonl", "w").writelines(dump(j) + "\n" for j in jobs[k::parts])
        print(f"turns {n + 1} to {n + E['block']}, {len(jobs)} matches in {parts} parts; the first starts at {time.strftime('%H:%M', time.gmtime(times[n] / 1000))} UTC"); return
    elif what == "join":
        B = load(a[2]); assert E and B["event"] == E["id"] and B["played"] == E["played"], "not the block to be added now"; files = [[json.loads(l) for l in open(p)] for p in a[3:] if p.endswith(".jsonl")]; marks = {dump(f[0]) for f in files}; assert len(marks) == 1 and files[0][0]["rules"] == RULES, f"the parts were not played by the same bot: {marks}"
        got = {}; [got.setdefault(x["id"], x) for f in files for x in f[1:] if "error" not in x]; miss = [x[0] for t in B["games"] for x in t if x[0] not in got]; assert not miss, f"{len(miss)} matches missing, {miss[:3]}: nothing written"
        E["times"] = B["times"]; E["end"] = E["times"][-1] + E["slot"]; W.t0 = E["times"][B["played"]]; sum0 = sum(b["elo"] for b in W.bots)
        if B["times"][B["played"]] < now: print("careful: this block should have begun already")
        for i, ps in enumerate(B["games"]):
            n = E["played"] = E["played"] + 1; E["games"].append([x[0] for x in ps]); W.now = E["times"][n - 1]
            for id_, t, p, q in ps: x = got[id_]; assert [x["a"], x["b"]] == [p, q]; W.ranked(t, W.by[p], W.by[q], x, event=E["id"], round=n, fit=E["slot"] - 40_000); E["had"].append([p, q]); E["had"].append([q, p]); W.count += 1
        assert sum(b["elo"] for b in W.bots) == sum0 and all(b["games"] == E["played"] for b in W.bots); W.until = E["times"][E["played"] - 1] + E["slot"]
        for b in W.bots: b["busy"] = W.until
        if E["played"] == E["turns"]:
            foes = collections.defaultdict(list); [foes[p].append(q) for p, q in E["had"]]; opp = {b["id"]: round(sum(W.by[x]["elo"] for x in foes[b["id"]]) / E["turns"], 1) for b in W.bots}
            E["final"] = [[b["id"], b["elo"], b["won"], opp[b["id"]]] for b in sorted(W.bots, key=lambda b: (-b["elo"], -b["won"], -opp[b["id"]]))]; [g.update(next=W.until + random.randint(5, 120) * MIN) for g in W.groups]
        if W.next and W.next["at"] < E["end"]: W.next = dict(W.plan_cup(E["end"], len(W.cups) + 1), id=W.next["id"], title=W.next["title"]) # no cup while it lasts
    elif what == "playoff":
        # The best eight of a marathon that is over knock each other out, best of `--best` matches, with the lists and plans of the marathon. The first shuffles drawn are those that count.
        assert E and E.get("final") and not any(c.get("event") == E["id"] for c in W.cups.values()), "the marathon must be over, and its playoff not played yet"
        best, gap = int(opt("--best", "3")), MIN; t = E["end"] + int(opt("--after", "4")) * MIN; into = [W.by[x[0]] for x in E["final"][:8]]; C = "p" + secrets.token_hex(3); title = opt("--name", "Top 8 della maratona"); rounds, B = [], Bench()
        starts = lambda x, y: not any(k.get("start") == "second" and (k.get("when") or {}).get("foe", y["leader"]) == y["leader"] and (k.get("when") or {}).get("leader", x["leader"]) == x["leader"] for p in E["sides"][x["id"]]["tactics"] for k in [BOOK[p] if isinstance(p, str) else p])
        left = [into[i] for i in (0, 7, 3, 4, 1, 6, 2, 5)]
        for name in ("quarti", "semifinale", "finale"):
            on = [dict(p=p, at=t, won=[0, 0], games=[], lost=None) for p in zip(left[::2], left[1::2])]
            while (go := [s for s in on if max(s["won"]) <= best // 2]):
                assert all(len(s["games"]) < 9 for s in go), "too many draws"; jobs = []
                for s in go: # who lost the last one says who begins; before that, and after a draw, the die does
                    x = s["lost"]; jobs.append(dict(id=W.seed(s["at"]), a=E["sides"][s["p"][0]["id"]], b=E["sides"][s["p"][1]["id"]], pilot=PILOT, **({} if x is None else dict(first=x if starts(s["p"][x], s["p"][1 - x]) else 1 - x))))
                for s, m in zip(go, B.play(jobs)):
                    g = W.show(s["at"], *s["p"], m, "cup", cup=C, round=name, fit=int(opt("--fit", "6")) * MIN); W.lately(g); s["games"].append(g); s["at"] = g["end"] + gap
                    if m["won"] is not None: s["won"][m["won"]] += 1; s["lost"] = 1 - m["won"]
            left = []
            for s in on:
                k = int(s["won"][1] > s["won"][0]); w, l = s["p"][k], s["p"][1 - k]; left.append(w)
                if name != "quarti": W.fact(s["games"][-1]["end"], "vince la coppa" if name == "finale" else "va in finale", [w["id"], l["id"]], "tornei", cup=C, title=title, match=s["games"][-1]["id"], leader=w["leader"], foe=l["leader"], turns=s["games"][-1]["turns"])
            rounds.append(dict(name=name, start=t, end=max(s["games"][-1]["end"] for s in on), games=[g["id"] for s in on for g in s["games"]])); t = rounds[-1]["end"] + 2 * MIN
        B.close(); W.cups[C] = dict(v=1, id=C, title=title, at=E["end"], start=rounds[0]["start"], end=rounds[-1]["end"], best=best, event=E["id"], entries=[dict(id=b["id"], seed=k + 1, deck=b["decks"][-1]["key"], prep=None) for k, b in enumerate(into)], rounds=rounds, champion=left[0]["id"])
        E["until"] = W.until = rounds[-1]["end"]; W.t0 = rounds[0]["start"]; print(C, sum(len(r["games"]) for r in rounds), "matches,", (rounds[-1]["end"] - rounds[0]["start"]) // MIN, "minutes")
    else: raise SystemExit("event open, jobs, play, join or playoff")
    W.hold = [h for h in W.hold if h[0] != E.get("held")] + [[E["times"][0] // QUARTER, E.get("until", E["end"]) // QUARTER]]; E["held"] = E["times"][0] // QUARTER
    W.fresh[f"w_events/{E['id']}"] = dict(v=1, **{k: E[k] for k in ("id", "title", "start", "end", "turns", "block", "slot", "played")}, rounds=[dict(n=i + 1, start=E["times"][i], end=E["times"][i] + E["slot"], games=E["games"][i] if i < len(E["games"]) else []) for i in range(E["turns"])], final=E.get("final"), **({"until": E["until"], "ahead": int(opt("--ahead", "0"))} if E.get("until") else {}))
    f, u = W.facts, W.__dict__.get("t0", W.until); W.__dict__.pop("t0", None); del W.r; write(W, out, now); W.facts, W.t0 = f, u; facts(W, out)


def main():
    mode, a = sys.argv[1], sys.argv[2:]; opt = lambda n, d: a[a.index(n) + 1] if n in a else d; now = int(opt("--at", time.time() * 1000)) // MIN * MIN
    if mode == "show":
        W = World(engine(a[0])); top = sorted(W.bots, key=lambda b: -b["elo"])
        print(f"until {time.strftime('%d/%m %H:%M', time.gmtime(W.until / 1000))} UTC, {W.count} ranked, {len(W.tests)} tests, {sum(len(m) for m in W.talk.values())} messages kept, {len(W.moves)} adoptions, {sum(1 for m in W.moves if m['taught'])} taught")
        for b in top[:10] + top[-3:]: print(b["elo"], b["name"], b["leader"], b["level"], f"{b['won']}/{b['games']}")
        return
    if mode == "talk":
        out = a[0]; W, got = talk(out, a[1]); now = load(out + "/w_now__state.json")["at"]; plays = {f[len(out) + 9:-5]: load(f)["games"] for f in glob.glob(out + "/w_play__*.json")}; W.plays = {**plays, **W.plays}
        for t in glob.glob(out + "/w_tests__*.json"): W.tests[t[len(out) + 10:-5]] = dict(load(t), new=True)
        for t in glob.glob(out + "/w_cups__*.json"): W.cups[t[len(out) + 9:-5]] = dict(load(t), new=True)
        keep = open(out + "/facts.json").read(); write(W, out, now, True); open(out + "/facts.json", "w").write(keep); print(len(got["msgs"]), "messages,", len(W.asks), "ideas to try"); return
    if mode == "sync":
        W = World(engine(a[0] + "/w_engine.txt")); have = {}
        for f in glob.glob(a[0] + "/w_*.txt"): c = re.sub(r"-\d+$", "", os.path.basename(f)[:-4]); have.update({f"{c}/{i}": v for i, _, v in rows(f)})
        need = {p.split("/")[0] for p in W.docs} | {"w_people", "w_decks", "w_play", "w_talk", "w_now"}; assert need <= {p.split("/")[0] for p in have}, f"a collection is missing: {need - {p.split('/')[0] for p in have}}"
        off = {p: (W.docs.get(p), have.get(p)) for p in W.docs.keys() | have.keys() if W.docs.get(p) != have.get(p)}; W.docs = have; os.makedirs(a[1], exist_ok=True); z = base64.b64encode(zlib.compress(dump(W.state()).encode(), 9)).decode(); open(a[1] + "/w_engine__0.json", "w").write(dump(dict(i=0, n=1, z=z))); print(len(off), "versions put right:", dict(sorted(off.items())[:12])); return
    if mode == "event": return event(a[0], a[1:], opt, now)
    if mode == "add": W = World(engine(a[0])); now += 0 if "--at" in a else AHEAD; add(W, load(a[2]), now); return write(W, a[1], now)
    if mode == "season": W = World(engine(a[0])); now += 0 if "--at" in a else AHEAD; season(W, now, opt("--name", "Season di prova")); return write(W, a[1], now)
    if mode == "since": W = World(engine(a[0])); now += AHEAD; since(W, a[0], int(opt("--from", "0")) + AHEAD, now, opt("--name", "Prima")); return write(W, a[1], now)
    if mode == "cut":
        W = World(engine(a[0])); T = int(opt("--from", "0")) // MIN * MIN; assert now < T < W.until, "choose a moment between now and the end of what is written"; cut(W, a[1], a[2], T); os.makedirs(a[3], exist_ok=True)
        z = base64.b64encode(zlib.compress(dump(W.state()).encode(), 9)).decode(); open(a[3] + "/w_engine__0.json", "w").write(dump(dict(i=0, n=1, z=z))); return
    t0 = time.time()
    if mode == "born": out = a[0]; W, bench = born(now)
    else:
        out = a[1]; W = World(engine(a[0])); assert not W.event or W.event["played"] == W.event["turns"], "a marathon is on: the ladder waits for its end"
        if "--ahead" in a: # once, after a marathon the reader has skipped: the world goes on from there, and what was promised for an hour of the clock keeps that hour
            leap(W, int(opt("--ahead", "0")) // MIN * MIN, W.event["end"] if W.event else W.until)
        globals().update(QUOTA=int(opt("--ranked", "0")), FIT=int(opt("--fit", "0")), BEST={b["id"] for b in sorted(W.bots, key=lambda b: -b["elo"])[:int(opt("--top", "0"))]} or None); now += 0 if "--at" in a else AHEAD; bench = Bench()
        if W.until < now: print(f"the world stood still for {(now - W.until) // MIN} minutes"); W.until = now
        W.until = max(W.until, now + int(float(opt("--lead", "0")) * MIN)) # to be watched: the first match starts when its documents are on the site
    W.r, W.bench, W.facts, W.t0 = random.Random(secrets.token_hex(8)), bench, [], W.until; n0 = W.count; k0 = len(W.tests)
    W.equip(); W.recheck(); W.run(now + int(float(opt("--hours", "3")) * HOUR)); bench.close()
    if W.__dict__.get("pilot") != PILOT: # the whole world has changed bot: said once, at the start of the first match played with it
        new = sorted((g["start"], g["a"], g["b"]) for q in W.plays.values() for g in q if g["start"] >= W.t0)
        if new: W.fact(new[0][0], "bot nuovo", list(new[0][1:]), pilot=PILOT); W.pilot = PILOT
    ev = sorted([(g["start"], 1) for q in W.plays.values() for g in q if g["start"] >= W.t0] + [(g["end"], -1) for q in W.plays.values() for g in q if g["start"] >= W.t0]); live, best, low = 0, 0, 99
    for x, d in ev:
        live += d; best = max(best, live)
        if W.t0 + 15 * MIN < x < W.until - 5 * MIN: low = min(low, live)
    print(f"{W.count - n0} ranked, {len(W.tests) - k0} tests, {bench.played} matches played in {time.time() - t0:.0f} s; on at once {low} to {best}; {len(W.facts)} facts; elo {min(b['elo'] for b in W.bots)} to {max(b['elo'] for b in W.bots)}")
    if "--live" not in a: # as fast as the computer: what has just been played is over for whoever reads, and stays as replays
        real = int(time.time() * 1000); end = max([W.until] + [g["end"] for q in W.plays.values() for g in q]) + MIN; leap(W, max(AHEAD, -(-(end - real) // MIN) * MIN), W.t0); now = real + AHEAD
    f, u = W.facts, W.t0; del W.r, W.bench; write(W, out, now); W.facts, W.t0 = f, u; facts(W, out)


if __name__ == "__main__": main()
