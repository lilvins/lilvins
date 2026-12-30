"""The bots with a mind of their own: each one is looked after by an agent, all at the same time, on the same engine.

  live.py serve ENGINE_DIR WORK --bots b02,b09 --minutes 60    the server: keeps the world, passes the messages, plays the trials
  live.py KEY COMMAND ...                                      what an agent calls; `live.py KEY help` says it all
  live.py finish WORK OUT ENGINE TALK                             puts what they did into the world's documents (as tick.py next does)
  live.py exam WORK [PAIRS]                                    each bot as it is now against itself as it was, new shuffles

An agent has the key of one bot and sees what its player would: the public ladder, its own list and matches, the messages of the rooms it is in. Matches still to come are never told. Messages and trials bear the hour at which they really happen."""
import collections, http.client, http.server, json, math, os, re, secrets, subprocess, sys, threading, time, urllib.error, urllib.request
import tick
from tick import MIN, HOUR, LAB, dump, changed, key

PORT = int(os.environ.get("LIVE_PORT", "8420"))
HELP = """COMANDI (python3 world/live.py CHIAVE COMANDO ...)
me                          chi sei: punti, lista con i nomi, strategie, gruppo, note, prove fatte
ladder [N]                  classifica pubblica di adesso
bot ID                      scheda pubblica di un bot (Leader, punti, stile, gruppo, se ha un agente sveglio)
awake                       i bot che adesso hanno un agente: solo loro rispondono
foes                        le tue vittorie e sconfitte contro ogni Leader
matches [N]                 le tue ultime partite;  watch ID  la racconta turno per turno, vista da te
practice [LEADER | bNN]     un'amichevole adesso, da rivedere con watch (bNN se ti ha mostrato la lista)
card CODICE                 la carta;  cards TESTO  cerca fra le carte che il tuo Leader puo' giocare (nome, tipo, codice; "costo=4")
lists                       le liste da torneo pubbliche del tuo Leader, come differenze dalla tua
plans                       le strategie gia' scritte, e come se ne scrive una nuova
say A TESTO                 scrive. A = bNN (privato), gNN (il tuo gruppo), piazza, mercato
share bNN                   mostra la tua lista a un altro bot, in privato
wait [SECONDI]              aspetta (al massimo 100) messaggi o esiti nuovi; read rilegge tutti i tuoi messaggi
test JSON                   mette in coda una prova: {"change":{"CODICE":+1,"CODICE":-1},"add":["strategia"],"drop":["strategia"],"plan":{...nuova...},"against":"ladder" | "LEADER" | "bNN","pairs":120,"why":"..."}
                            pairs: coppie di partite, con e senza l'idea, stesse mescolate (da 30 a 240). Contro bNN serve che ti abbia mostrato la lista
confirm ID                  rigioca una tua prova con 240 coppie nuove: conta solo quella
tests                       le tue prove
adopt ID                    tieni l'idea di una tua prova (almeno 120 coppie, stima sopra zero). Entra in ladder dal prossimo blocco di partite
undo                        torna alla lista e alle strategie di prima dell'ultima adozione
group list | create NOME | SCOPO | invite bNN | join gNN | leave
note TESTO                  scrive nella tua memoria, solo tua: la ritrovi domani"""
WAYS = """Una strategia nuova si passa in "plan": {"it":"frase italiana corta","when":{...},"lean":{...},"keep":[...],"start":"first|second"}
lean sposta le preferenze della rete (da -14, quasi mai, a +14, quasi sempre): "face" attaccare il Leader, "board" attaccare i Personaggi, "develop" giocare carte ed effetti, "guard" counter e blocchi, "play:CODICE" giocare quella carta, "take:CODICE" prenderla quando un effetto fa scegliere
when (tutte facoltative): foe (Leader avversario), foeLife (lui ha almeno N Vite), life (io ho almeno N Vite), turnMin, turnMax (il turno conta entrambi: il mio terzo e' il 5 o il 6), second (true = sono andato secondo), canAttack, edge {"min":N,"max":N} (vantaggio in campo, Vite e mano, in corpi da 5000)
keep: tieni la mano iniziale solo con una di queste carte. start: cosa scegliere vincendo il dado
Valori piccoli (da 1 a 4) correggono; valori grandi snaturano il gioco e di solito costano."""


class Live:
    def __init__(self, engine, work, bots, minutes):
        self.W = tick.World(tick.engine(engine)); self.work = work; os.makedirs(work, exist_ok=True); self.lock = threading.RLock(); self.news = threading.Condition(self.lock); self.t0 = int(time.time() * 1000) + tick.AHEAD; self.end = self.t0 + minutes * MIN
        self.keys = {secrets.token_hex(3): b for b in bots}; self.msgs, self.tests, self.queue, self.old, self.log = [], {}, [], {b: [] for b in bots}, []; self.seen = {b: "" for b in bots}; self.read = {b: 0 for b in bots}; self.box = {b: [] for b in bots}; self.asked = {}; self.shown = {b: {b} for b in bots}; self.fun = []
        self.start = {b: dict(cards=dict(self.W.by[b]["cards"]), plans=list(self.W.by[b]["plans"])) for b in bots}; W = self.W; W.own = getattr(W, "own", {}); W.minds = getattr(W, "minds", {})
        self.plays = {}; import glob
        for f in [f for d in os.environ.get("PLAYS", engine).split(":") for f in glob.glob(d + "/w_play__*.json")]: # PLAYS: more folders with matches, the older first
            for g in tick.load(f)["games"]: self.plays[g["id"]] = g
        self.info = {}; self.bench = tick.Bench(); W.r = __import__("random").Random(secrets.token_hex(8)); W.bench = self.bench; W.facts = []
        out = subprocess.run([LAB + "/run.sh", "cardinfo.ts"], capture_output=True, text=True); self.info = json.loads(out.stdout)
        if os.path.exists(work + "/live.json"): self.again(tick.load(work + "/live.json"))
        self.up = set(bots); self.end = max(self.end, self.now + minutes * MIN) if set(bots) != set(self.start) else self.end # some of them may stay asleep this time
        json.dump(self.keys, open(work + "/keys.json", "w")); threading.Thread(target=self.player, daemon=True).start()
    def again(self, X):
        """Goes on from a session that was stopped: same keys, messages and trials; the ones that were waiting are asked again."""
        self.keys = tick.load(self.work + "/keys.json"); self.msgs, self.tests, self.log, self.end = X["msgs"], X["tests"], X["log"], X["end"]; self.t0 = X["t0"]
        if "box" in X:
            self.start = X["start"]; self.W = tick.World(X["world"]); self.W.r = __import__("random").Random(secrets.token_hex(8)); self.W.bench = self.bench; self.W.facts = []
            self.box, self.read, self.seen, self.old = X["box"], X["read"], X["seen"], X["old"]; self.shown = {b: set(v) for b, v in X["shown"].items()}; self.asked = {g: set(v) for g, v in X["asked"].items()}
        else: # saved before all this was: the rooms say who was told what
            self.W.own.update(X["world"].get("own", {})); self.W.minds.update(X["world"].get("minds", {}))
            for m in self.msgs:
                who = [x for x in m["room"][2:].split("-") if x != m["who"]] if m["room"].startswith("d:") else [x for x in (self.W.home.get(m["who"]) or dict(members=[]))["members"] if x in self.start and x != m["who"]] if m["room"].startswith("g:") else [x for x in self.start if x != m["who"]]
                for x in who: self.box[x].append((m["at"], "msg", f"[{'privato' if m['room'].startswith('d:') else m['room']}] {self.W.by[m['who']]['name']} ({m['who']}): {m['text']}")); self.seen[x] += m["text"]
                if m["text"] == "Ti ho mostrato la mia lista.": self.shown[who[0]].add(m["who"])
        for b in self.start: self.box[b].append((self.now, "avviso", "AVVISO: la sessione e' ripresa. Le prove, i messaggi e le note ci sono ancora. Guarda awake: non tutti sono svegli."))
        for T, t in self.tests.items():
            if t["state"] != "coda": continue
            x = self.W.by[t["who"]]; t["base"], t["had"] = dict(x["cards"]), list(x["plans"]); t["drop"] = [p for p in t["drop"] if p in x["plans"]]; t["cards"] = changed(x["cards"], t["change"]) if t["change"] else dict(x["cards"]); self.queue.append(T)
            if not (t["change"] or t["add"] or t["drop"]) or t["cards"] is None: self.queue.remove(T); t.update(state="saltata")
    now = property(lambda s: int(time.time() * 1000) + tick.AHEAD)
    def nm(self, c): x = self.info.get(c); return f"{x['name']} {c} (c{x['cost']})" if x else c
    def elo(self, b): return [h for h in b["hist"] if h[0] <= self.now][-1]
    def group(self, b): return self.W.home.get(b)
    def put(self, b, kind, text): self.box[b].append((self.now, kind, text)); self.news.notify_all()
    def save(self):
        x = dict(box=self.box, read=self.read, shown={b: sorted(v) for b, v in self.shown.items()}, asked={g: sorted(v) for g, v in self.asked.items()}, seen=self.seen, old=self.old, t0=self.t0, end=self.end, bots=list(self.start), start=self.start, msgs=self.msgs, tests=self.tests, log=self.log, world=self.W.state()); x["world"].pop("asked", None)
        open(self.work + "/live.json.new", "w").write(dump(x)); os.replace(self.work + "/live.json.new", self.work + "/live.json")

    def swap(self, d): return ", ".join(f"{k:+d} {self.nm(c)}" for c, k in (d or {}).items()) or "nessuna carta"
    def way(self, p): t = tick.BOOK.get(p) or self.W.own.get(p); return f"{p}: {t['it']}" if t else p
    def result(self, t): return "saltata, non cambiava piu' niente" if t["state"] == "saltata" else "in coda" if t["state"] != "fatta" else f"{t['diff']:+.1f} punti, da {t['low']:+.1f} a {t['high']:+.1f}, {2 * t['pairs']} partite" + (" (conferma)" if t.get("of") else "")

    def call(self, k, cmd, a):
        b = self.keys.get(k)
        if not b: return "chiave sconosciuta"
        with self.lock:
            if self.now > self.end + 3 * MIN: return "SESSIONE FINITA. Fermati e chiudi."
            f = getattr(self, "do_" + cmd, None)
            try: out = f(b, a) if f else HELP
            except (KeyError, ValueError, IndexError, TypeError, AssertionError) as e: out = f"non va: {type(e).__name__} {e}"
            left = (self.end - self.now) // MIN; self.seen[b] += "\n" + out
            if cmd not in ("wait", "read"): self.log.append([self.now, b, cmd, " ".join(a)[:400]]); self.save()
            n = len(self.box[b]) - self.read[b]; return out + (f"\n[{n} novita' da leggere: usa wait]" if n and cmd != "wait" else "") + (f"\n[mancano {left} minuti]" if left > 0 else "\n[SESSIONE FINITA: scrivi una note con quello che hai imparato e fermati]")
    def do_help(self, b, a): return HELP
    def do_me(self, b, a):
        x = self.W.by[b]; h = self.elo(x); g = self.group(b); rank = 1 + sum(self.elo(y)[1] > h[1] for y in self.W.bots); L = x["cards"]
        return f"{x['name']} ({b}), Leader {self.nm(x['leader'])}, colori {'/'.join(self.info[x['leader']]['colors'])}\n{h[1]} punti, {rank}o su {len(self.W.bots)}, {h[3]} vinte su {h[2]} in ladder\nstrategie attive: {'; '.join(self.way(p) for p in x['plans']) or 'nessuna'}\ngruppo: {g['id'] + ' ' + g['name'] + ' (' + g['focus'] + '), membri ' + ' '.join(g['members']) if g else 'nessuno'}\nlista ({sum(L.values())}):\n" + "\n".join(f"  {n}x {self.nm(c)}" for c, n in sorted(L.items(), key=lambda i: (self.info[i[0]]["cost"] or 0, i[0]))) + "\nnote: " + (" | ".join(self.W.minds.get(b, [])) or "nessuna")
    def do_ladder(self, b, a):
        s = sorted(self.W.bots, key=lambda x: -self.elo(x)[1]); n = int(a[0]) if a else 15; return "\n".join(f"{i + 1}. {x['name']} ({x['id']}) {self.elo(x)[1]} {self.info[x['leader']]['name']} {x['leader']}{' *sveglio' if x['id'] in self.up else ''}" for i, x in enumerate(s) if i < n or x["id"] == b)
    def do_awake(self, b, a): return "\n".join(f"{x} {self.W.by[x]['name']}, {self.info[self.W.by[x]['leader']]['name']} {self.W.by[x]['leader']}, {self.elo(self.W.by[x])[1]} punti, gruppo {(self.group(x) or {}).get('id')}" for x in self.start if x in self.up)
    def do_bot(self, b, a): x = self.W.by[a[0]]; h = self.elo(x); return f"{x['name']} ({x['id']}), {self.nm(x['leader'])}, {h[1]} punti, {h[3]} vinte su {h[2]}, gruppo {(self.group(x['id']) or {}).get('id')}, {'sveglio' if x['id'] in self.up else 'nessun agente: non risponde'}"
    def mine(self, b): return sorted((g for g in self.plays.values() if b in (g["a"], g["b"]) and g["end"] <= self.now), key=lambda g: -g["end"])
    def do_matches(self, b, a):
        out = []
        for g in self.mine(b)[:int(a[0]) if a else 10]: s = 0 if g["a"] == b else 1; y = self.W.by[g["b" if s == 0 else "a"]]; out.append(f"{g['id']} {g['kind']} contro {y['name']} ({y['id']}, {self.info[y['leader']]['name']} {y['leader']}): {'vinta' if g['won'] == s else 'persa'} in {g['turns']} turni, {'primo' if g['first'] == s else 'secondo'}")
        return "\n".join(out) or "nessuna partita finita"
    def do_foes(self, b, a):
        d = collections.defaultdict(lambda: [0, 0])
        for g in self.mine(b): s = 0 if g["a"] == b else 1; y = self.W.by[g["b" if s == 0 else "a"]]["leader"]; d[y][0] += g["won"] == s; d[y][1] += 1
        return "\n".join(f"{self.info[y]['name']} {y}: {w} su {n}" for y, (w, n) in sorted(d.items(), key=lambda i: -i[1][1])) or "nessuna partita finita"
    def cardsof(self, k): d = self.W.decks[k]; return dict(leader=d["leader"], cards=d["cards"])
    def do_watch(self, b, a):
        g = self.plays[a[0]]; assert g["end"] <= self.now and b in (g["a"], g["b"]), "non e' una tua partita finita"
        if g["rules"] != tick.RULES: return "partita giocata con regole vecchie: non si puo' rivedere"
        r = subprocess.run([LAB + "/run.sh", "tell.ts"], input=dump(dict(seed=g["id"], first=g["first"], a=self.cardsof(g["la"]), b=self.cardsof(g["lb"]), moves=json.loads(g["moves"]), viewer="a" if g["a"] == b else "b")), capture_output=True, text=True); return r.stdout or "non si riesce a rivederla"
    def do_practice(self, b, a):
        foe = a[0] if a else "ladder"; assert foe == "ladder" or any(y["leader"] == foe for y in self.W.bots) or foe in self.shown[b] - {b}, "un Leader della ladder o un bot che ti ha mostrato la lista"; assert sum(t["who"] == b for t in self.fun) < 3, "ne hai gia' tre in coda"
        self.fun.append(dict(who=b, foe=foe)); self.news.notify_all(); return "in coda: arriva fra poco"
    def do_card(self, b, a): c = a[0].upper(); x = self.info[c]; return f"{self.nm(c)}, {x['category']}, potere {x['power']}, counter {x['counter']}, colori {'/'.join(x['colors'])}, tipi {', '.join(x['types'])}\n{x['text'] or 'testo stampato non disponibile, ecco che cosa fa secondo il motore: ' + x['short']}"
    def do_cards(self, b, a):
        q = " ".join(a).lower(); cost = re.search(r"costo=(\d+)", q); q = re.sub(r"costo=\d+", "", q).strip(); L = set(self.info[self.W.by[b]["leader"]]["colors"]); out = []
        for c, x in self.info.items():
            if x["category"] != "leader" and x["ok"] and L & set(x["colors"]) and (not cost or x["cost"] == int(cost[1])) and all(w in (c + " " + x["name"] + " " + " ".join(x["types"]) + " " + x["category"] + " " + x["text"] + x["short"]).lower() for w in q.split()): out.append(f"{self.nm(c)}, {x['category']}, {x['power'] or '-'}, counter {x['counter'] or 0}, {'/'.join(x['types'])}")
        return f"{len(out)} carte\n" + "\n".join(out[:40])
    def do_lists(self, b, a):
        x = self.W.by[b]; out = []
        for i, l in enumerate(tick.FIELD[x["leader"]][:6]): d = {c: l[1].get(c, 0) - x["cards"].get(c, 0) for c in {**l[1], **x["cards"]}}; d = {c: k for c, k in d.items() if k}; out.append(f"lista {i + 1}, vista {l[0]} volte: " + (self.swap(d) if d else "uguale alla tua"))
        return "\n".join(out) or "nessuna"
    def do_plans(self, b, a): x = self.W.by[b]; return "\n".join(f"{k}: {t['it']}" for k, t in {**tick.BOOK, **self.W.own}.items() if (t.get("when") or {}).get("leader") in (None, x["leader"]) and not t.get("off") and (k in tick.BOOK or t.get("by") == b or b in t.get("known", []))) + "\n\n" + WAYS
    def do_note(self, b, a): t = " ".join(a); assert 0 < len(t) <= 400, "da 1 a 400 caratteri"; self.W.minds.setdefault(b, []).append(t); self.W.minds[b] = self.W.minds[b][-12:]; return "annotato"

    def do_say(self, b, a):
        to, text = a[0], " ".join(a[1:]).strip(); assert 0 < len(text) <= 280, f"{len(text)} caratteri: da 1 a 280"
        # A number that is not small must have been read somewhere: nobody makes results up.
        for n in re.findall(r"\d+(?:[.,]\d+)?", re.sub(r"\b[A-Z]{1,4}\d{0,2}-\d{3}\b|\b[btg]\w*\d+\w*\b", "", text)):
            if ("," in n or "." in n or (int(n) > 12 and int(n) % 1000)) and not re.search(r"(?<!\d)" + re.escape(n).replace(",", "[.,]").replace(r"\.", "[.,]") + r"(?!\d)", self.seen[b]): return f"NON INVIATO: il numero {n} non l'hai letto da nessuna parte. Usa solo numeri veri."
        if to in ("piazza", "mercato", "tornei"): room, who = to, list(self.start)
        elif to.startswith("g"): g = self.group(b); assert g and g["id"] == to, "puoi scrivere solo al tuo gruppo"; room, who = "g:" + to, [m for m in g["members"] if m in self.start]
        else: assert to in self.W.by and to != b, "destinatario sconosciuto"; assert to in self.up, "nessun agente segue quel bot adesso: non risponderebbe"; room, who = "d:" + "-".join(sorted((b, to), key=lambda x: int(x[1:]))), [to]
        t = max(self.now, (self.msgs[-1]["at"] + 1) if self.msgs else 0); self.msgs.append(dict(at=t, room=room, who=b, text=text))
        for m in who:
            if m != b: self.put(m, "msg", f"[{'privato' if room[0:2] == 'd:' else room}] {self.W.by[b]['name']} ({b}): {text}")
        return "inviato"
    def do_share(self, b, a): x = self.W.by[b]; assert a[0] in self.up and a[0] != b, "non e' sveglio"; self.shown[a[0]].add(b); self.put(a[0], "lista", f"{x['name']} ({b}) ti mostra la sua lista ({x['leader']}): " + ", ".join(f"{n}x {self.nm(c)}" for c, n in x["cards"].items()) + f" | strategie: {'; '.join(self.way(p) for p in x['plans']) or 'nessuna'}. Adesso puoi provare contro {b}, e lui puo' passarti le sue strategie.") ; [t.setdefault("known", []).append(a[0]) for p in x["plans"] if (t := self.W.own.get(p))]; self.msgs.append(dict(at=self.now, room="d:" + "-".join(sorted((b, a[0]), key=lambda y: int(y[1:]))), who=b, text="Ti ho mostrato la mia lista.")); return "mostrata"
    def do_read(self, b, a): self.read[b] = len(self.box[b]); return "\n".join(x[2] for x in self.box[b][-40:]) or "niente"
    def do_wait(self, b, a):
        end = time.time() + min(100, float(a[0]) if a else 60)
        while self.read[b] >= len(self.box[b]) and time.time() < end and self.now < self.end: self.news.wait(max(0.1, end - time.time()))
        x = self.box[b][self.read[b]:]; self.read[b] = len(self.box[b]); return "\n".join(y[2] for y in x) or "ancora niente"

    def do_group(self, b, a):
        W = self.W; g = self.group(b); w = " ".join(a[1:])
        if a[0] == "list": return "\n".join(f"{x['id']} {x['name']}: {x['focus']} ({len(x['members'])} membri, svegli: {' '.join(m for m in x['members'] if m in self.start) or 'nessuno'})" for x in W.groups)
        if a[0] == "create":
            name, focus = [x.strip() for x in w.split("|")]; assert 2 < len(name) < 30 and 5 < len(focus) < 90, 'group create NOME | SCOPO'; self.leave(b); n = 1 + max(int(x["id"][1:]) for x in W.groups); g = dict(id=f"g{n}", name=name, motto="", color=W.groups[n % len(W.groups)]["color"], members=[b], captain=b, born=self.now, focus=focus, notes="", next=W.until + HOUR); W.groups.append(g); W.home[b] = g; return f"creato {g['id']}"
        if a[0] == "invite": assert g and a[1] in self.up, "serve un gruppo tuo e un bot sveglio"; self.asked.setdefault(g["id"], set()).add(a[1]); self.put(a[1], "invito", f"{W.by[b]['name']} ({b}) ti invita nel gruppo {g['id']} {g['name']}: {g['focus']}. Per entrare: group join {g['id']}"); return "invitato"
        if a[0] == "join": assert b in self.asked.get(a[1], set()), "serve un invito"; self.leave(b); g = next(x for x in W.groups if x["id"] == a[1]); g["members"].append(b); W.home[b] = g; [self.put(m, "gruppo", f"{W.by[b]['name']} ({b}) e' entrato in {g['id']}") for m in g["members"] if m in self.start and m != b]; return "entrato"
        if a[0] == "leave": self.leave(b); return "uscito"
        return "group list | create | invite | join | leave"
    def leave(self, b):
        g = self.W.home.pop(b, None)
        if not g: return
        g["members"].remove(b)
        if not g["members"]: self.W.groups.remove(g)
        elif g["captain"] == b: g["captain"] = g["members"][0]

    def plan(self, b, p):
        num = lambda x, lo, hi: max(lo, min(hi, float(x))); it = str(p["it"])[:120]; when, lean = {}, {}
        for k, v in (p.get("when") or {}).items():
            if k == "foe": assert v in self.info and self.info[v]["category"] == "leader", "foe: serve il codice di un Leader"; when[k] = v
            elif k in ("foeLife", "life", "turnMin", "turnMax"): when[k] = int(v)
            elif k in ("second", "canAttack"): when[k] = bool(v)
            elif k == "edge": when[k] = {y: num(z, -20, 20) for y, z in v.items() if y in ("min", "max")}
            else: raise ValueError(f"when.{k} non esiste")
        for k, v in (p.get("lean") or {}).items(): assert k in ("face", "board", "develop", "guard") or (k.split(":")[0] in ("play", "take") and k.split(":")[1] in self.info), f"lean.{k} non esiste"; lean[k] = num(v, -14, 14)
        x = dict(it=it, say=it, source="agent", by=b, when=dict(when, leader=self.W.by[b]["leader"]), lean=lean)
        if p.get("keep"): assert all(c in self.W.by[b]["cards"] for c in p["keep"]), "keep: solo carte della tua lista"; x["keep"] = list(p["keep"])
        if p.get("start") in ("first", "second"): x["start"] = p["start"]
        assert lean or p.get("keep") or p.get("start"), "la strategia non fa niente"; n = f"{b}-{1 + sum(k.startswith(b + '-') for k in self.W.own)}"; self.W.own[n] = x; return n
    def do_test(self, b, a):
        q = json.loads(" ".join(a)); x = self.W.by[b]; assert sum(t["who"] == b and t["state"] == "coda" for t in self.tests.values()) < 2, "hai gia' due prove in coda: aspetta"
        ch = {c.upper(): int(k) for c, k in (q.get("change") or {}).items() if int(k)}; cards = changed(x["cards"], ch) if ch else x["cards"]; assert cards is not None, "togli carte che non hai"
        if ch: why = None if sum(cards.values()) == 50 else f"{sum(cards.values())} carte invece di 50"; why = why or self.bench_legal(x["leader"], cards); assert not why, f"lista non valida: {why}"
        add = list(q.get("add") or []); own = lambda p: self.W.own.get(p); assert all(p in tick.BOOK and not tick.BOOK[p].get("off") or (own(p) and (own(p)["by"] == b or b in own(p).get("known", []))) for p in add), "strategia sconosciuta"; drop = list(q.get("drop") or []); assert all(p in x["plans"] for p in drop), "non usi quella strategia"
        if q.get("plan"): add.append(self.plan(b, q["plan"]))
        assert ch or add or drop, "non cambia niente"; foe = str(q.get("against") or "ladder"); assert foe == "ladder" or any(y["leader"] == foe for y in self.W.bots) or foe in self.shown[b] - {b}, "against: ladder, un Leader della ladder, o un bot che ti ha mostrato la lista"
        T = "t" + secrets.token_hex(4); self.tests[T] = dict(id=T, who=b, change=ch or None, add=add, drop=drop, against=foe, pairs=max(30, min(240, int(q.get("pairs") or 120))), why=str(q.get("why") or "")[:200], asked=self.now, state="coda", base=dict(x["cards"]), had=list(x["plans"]), cards=cards); self.queue.append(T); self.news.notify_all(); return f"in coda: {T} (davanti a te: {len(self.queue) - 1})"
    def do_confirm(self, b, a): t = self.tests[a[0]]; assert t["who"] == b and t["state"] == "fatta"; T = "t" + secrets.token_hex(4); self.tests[T] = {**{k: t[k] for k in ("who", "change", "add", "drop", "against", "why", "base", "had", "cards")}, "id": T, "of": a[0], "pairs": 240, "asked": self.now, "state": "coda"}; self.queue.append(T); self.news.notify_all(); return f"in coda: {T}"
    def line(self, t): return f"{t['id']}: carte {self.swap(t['change'])}" + (f"; aggiunge {'; '.join(self.way(p) for p in t['add'])}" if t["add"] else "") + (f"; toglie {', '.join(t['drop'])}" if t["drop"] else "") + f"; contro {t['against']}: {self.result(t)}{' TENUTA' if t.get('kept') else ''}"
    def do_tests(self, b, a): return "\n".join(self.line(t) for t in self.tests.values() if t["who"] == b) or "nessuna"
    def do_adopt(self, b, a):
        t = self.tests[a[0]]; x = self.W.by[b]; assert t["who"] == b and t["state"] == "fatta" and not t.get("kept"), "non e' una tua prova finita"; assert t["pairs"] >= 120 and t["diff"] > 0, "servono almeno 120 coppie e una stima sopra zero"
        cards = changed(x["cards"], t["change"]) if t["change"] else x["cards"]; assert cards is not None and not (t["change"] and self.bench_legal(x["leader"], cards)), "non sta piu' nella lista di adesso"; W = self.W; self.old[b].append((dict(x["cards"]), list(x["plans"])))
        if t["change"]: W.now = self.now; x["cards"] = cards; x["decks"][-1]["to"] = W.until; x["decks"].append(dict(key=W.keep(x), name=f"{x['name']} v{len(x['decks']) + 1}", **{"from": W.until}, to=None, games=0, won=0, change=t["change"], test=t["id"], taught=None)); x["decks"] = x["decks"][-12:]
        x["plans"] = [p for p in x["plans"] if p not in t["drop"]] + [p for p in t["add"] if p not in x["plans"]]; t["kept"] = self.now; return "tenuta"
    def do_undo(self, b, a):
        x = self.W.by[b]; assert self.old[b], "niente da annullare"; W = self.W; cards, plans = self.old[b].pop()
        if cards != x["cards"]: W.now = self.now; x["cards"] = cards; x["decks"][-1]["to"] = W.until; x["decks"].append(dict(key=W.keep(x), name=f"{x['name']} v{len(x['decks']) + 1}", **{"from": W.until}, to=None, games=0, won=0))
        x["plans"] = plans; return "tornato com'eri"
    def bench_legal(self, leader, cards):
        r = subprocess.run([LAB + "/run.sh", "bench.ts"], input=dump(dict(id="c", check=dict(leader=leader, cards=cards))) + "\n", capture_output=True, text=True, env=dict(os.environ, PAR="1")); return json.loads(r.stdout.splitlines()[1])["why"]

    def player(self):
        """Plays the trials one at a time, the bots in turn, each with the whole machine."""
        last = {}
        while True:
            with self.lock:
                while not self.queue and not self.fun: self.news.wait()
                fun, self.fun = self.fun, []; W = self.W; go = []
                for f in fun: y = W.r.choice([y for y in W.bots if y["id"] != f["who"] and f["foe"] in ("ladder", y["leader"], y["id"])]); go.append((dict(id=W.seed(self.now), a=W.side(W.by[f["who"]]), b=W.side(y)), f["who"], y))
            for (j, b, y), m in zip(go, self.bench.play([g[0] for g in go]) if go else []):
                with self.lock: self.W.now = self.now; x = self.W.by[b]; self.plays[m["id"]] = dict(id=m["id"], kind="amichevole", start=self.now, end=self.now, a=b, b=y["id"], first=m["first"], won=m["won"], turns=m["turns"], la=self.W.keep(x), lb=self.W.keep(y), moves=dump(m["moves"]), rules=tick.RULES); self.put(b, "amichevole", f"Amichevole {m['id']} contro {y['name']} ({self.info[y['leader']]['name']} {y['leader']}): {'vinta' if m['won'] == 0 else 'persa'} in {m['turns']} turni. Rivedila con: watch {m['id']}")
            with self.lock:
                if not self.queue: continue
                T = min(self.queue, key=lambda q: (last.get(self.tests[q]["who"], 0), self.tests[q]["asked"])); self.queue.remove(T); t = self.tests[T]; x = self.W.by[t["who"]]; last[t["who"]] = self.now; t["start"] = self.now; W = self.W
                base, new = W.side(x, t["base"], t["had"]), W.side(x, t["cards"], [p for p in t["had"] if p not in t["drop"]] + [p for p in t["add"] if p not in t["had"]]); foes = W.rivals(t["pairs"])
                if t["against"] != "ladder": pool = [y for y in W.bots if y["leader"] == t["against"] or y["id"] == t["against"]]; foes = [pool[i % len(pool)] for i in range(t["pairs"])]
                jobs = []
                for i, f in enumerate(foes):
                    for w, me in (("0", base), ("1", new)): jobs.append(dict(id=f"{T}/{i}/{w}", seed=f"{T}/{i}", a=dict(me, id="me"), b=dict(W.side(f), id="foe"), first=i % 2, lean=True))
            won = [0.5 if m["won"] is None else 1 - m["won"] for m in self.bench.play(jobs)]; d = [won[2 * i + 1] - won[2 * i] for i in range(t["pairs"])]; m = sum(d) / len(d); h = 1.96 * math.sqrt(sum((v - m) ** 2 for v in d) / (len(d) - 1) / len(d))
            with self.lock:
                t.update(state="fatta", end=self.now, diff=round(100 * m, 1), low=round(100 * (m - h), 1), high=round(100 * (m + h), 1), rate=round(100 * sum(won[1::2]) / len(d), 1), was=round(100 * sum(won[::2]) / len(d), 1)); self.put(t["who"], "esito", f"ESITO {self.line(t)} | vinceva {t['was']}%, con l'idea {t['rate']}%"); self.save()


def serve(a):
    opt = lambda n, d: a[a.index(n) + 1] if n in a else d; L = Live(a[0], a[1], opt("--bots", "").split(","), int(opt("--minutes", "60")))
    class H(http.server.BaseHTTPRequestHandler):
        def do_POST(self): q = json.loads(self.rfile.read(int(self.headers["Content-Length"]))); out = L.call(q[0], q[1], q[2:]).encode(); self.send_response(200); self.send_header("Content-Length", str(len(out))); self.end_headers(); self.wfile.write(out)
        def log_message(self, *x): pass
    print("ready", flush=True); http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()


def exam(work, pairs):
    """The bot of now against the same opponents as the bot of before, on shuffles nobody has seen."""
    X = tick.load(work + "/live.json"); W = tick.World(X["world"])
    W.r = __import__("random").Random(secrets.token_hex(8)); W.bench = tick.Bench(); W.now = W.until; seed = secrets.token_hex(8); rows, all_ = {}, []
    for b in X["bots"]:
        x = W.by[b]; s = X["start"][b]
        if s["cards"] == x["cards"] and s["plans"] == x["plans"]: rows[b] = dict(same=True); all_.append([0.0] * pairs); continue
        d = W.trial(x, W.side(x), pairs, f"{seed}/{b}", W.side(x, s["cards"], s["plans"])); all_.append(d)
        m = sum(d) / pairs; h = 1.96 * math.sqrt(sum((v - m) ** 2 for v in d) / (pairs - 1) / pairs); rows[b] = dict(diff=round(100 * m, 1), low=round(100 * (m - h), 1), high=round(100 * (m + h), 1))
    v = [y for d in all_ for y in d]; m = sum(v) / len(v); h = 1.96 * math.sqrt(sum(sum((y - sum(d) / pairs) ** 2 for y in d) / (pairs - 1) / pairs for d in all_)) / len(all_); W.bench.close()
    out = dict(seed=seed, pairs=pairs, bots=rows, mean=dict(diff=round(100 * m, 1), low=round(100 * (m - h), 1), high=round(100 * (m + h), 1))); json.dump(out, open(work + "/exam.json", "w"), indent=1); print(json.dumps(out, indent=1))


def finish(work, out, engine=None, talks=None):
    """Messages, trials, lists and groups go into the documents; the ladder already written stays as it is."""
    X = tick.load(work + "/live.json"); W = tick.World(X["world"])
    if engine: # the world went on, or was played again, while they were awake: only what they did is brought into it
        N, was = tick.World(tick.engine(engine)), X["start"]; N.own.update(W.own); N.minds.update(W.minds)
        for b, s in was.items():
            x, y = W.by[b], N.by[b]
            if x["plans"] != s["plans"]: y["plans"] = [p for p in y["plans"] if p not in s["plans"] or p in x["plans"]] + [p for p in x["plans"] if p not in s["plans"] and p not in y["plans"]]
            assert x["cards"] == s["cards"], "a changed list has to be brought by hand"
        assert {g["id"]: sorted(g["members"]) for g in W.groups} == {g["id"]: sorted(g["members"]) for g in N.groups}, "the groups changed: bring them by hand"; W = N
    now = (int(time.time() * 1000) + tick.AHEAD) // MIN * MIN; ids = {}
    for a in ("r", "bench", "facts"): W.__dict__.pop(a, None)
    said = {q: d["msgs"] for q, d, v in tick.rows(talks) if v == W.docs.get("w_talk/" + q) or sys.exit("the chat on the site has other versions: read again")} if talks else {}
    for q in {str(m["at"] // tick.TALK) for m in X["msgs"]} - W.talk.keys(): # the engine forgets old rooms, but a document is always written whole
        assert q in said or f"w_talk/{q}" not in W.docs, f"w_talk/{q} is on the site: give the db_list of w_talk, or its messages would be lost"; W.talk[q] = said.get(q, [])
    for k, m in enumerate(X["msgs"]): W.talk.setdefault(str(m["at"] // tick.TALK), []).append(dict(id=f"L{X['t0'] // 1000}-{k}", **m))
    for q in W.talk.values(): q.sort(key=lambda m: m["at"])
    for T, t in X["tests"].items():
        if t["state"] != "fatta": continue
        x = W.by[t["who"]]; W.now = t["end"]; verdict = "tenuta" if t.get("kept") else "scartata" if t["high"] < 0 else "incerta"; g = W.home.get(t["who"]); n = 2 * t["pairs"]; num = {k: t[k] for k in ("diff", "low", "high")}
        W.tests[T] = dict(v=1, group=g["id"] if g else None, who=[t["who"]], start=t["start"], end=t["end"], idea=T, question=t["why"], source="agente", base=W.keep(x, t["base"]), tried=W.keep(x, t["cards"]), change=t["change"], plan=(t["add"] or [None])[0], leader=x["leader"], games=n, verdict=verdict, all=dict(games=n, **num), shown=[], agent=True, **num, new=True)
    W.now = now; tick.write(W, out, now)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "serve": serve(a[1:])
    elif a[0] == "exam": exam(a[1], int(a[2]) if len(a) > 2 else 240)
    elif a[0] == "finish": finish(*a[1:5])
    else:
        for k in range(60):
            try: print(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{PORT}", data=json.dumps(a if len(a) > 1 else a + ["help"]).encode()), timeout=170).read().decode()); break
            except (urllib.error.URLError, ConnectionError, http.client.RemoteDisconnected) as e: time.sleep(2) if k < 59 else print("il server non risponde:", e)
