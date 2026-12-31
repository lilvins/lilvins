"""curve_pagina.py OUT.json [FOLDER]: the sheets of the page "Piani per incrocio" in one file, from misure/curve/HERO_FOE.json (format in NOTTE2.md). What the bot reads (`plan`) becomes the cards of each turn; a broken sheet is left out and named. page/world-build.ts calls it."""
import glob, json, os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); SURE = ("provato", "indizio", "idea")
LEADERS = {"OP09-042": "Buggy", "OP17-039": "Rocks", "OP18-021": "Franky", "ST10-002": "Luffy ST10", "OP15-058": "Enel viola", "OP18-060": "Gunko", "OP13-001": "Luffy OP13", "OP14-001": "Law", "EB05-010": "Robin", "OP18-079": "Spandam", "OP05-098": "Enel giallo", "ST38-001": "Crocodile"}
STEP = re.compile(r"(?:\ba )?(?:\d+ DON!!|\bturno \d+|\bT\d+)\s*:", re.I)
def short(x):
    """What a sentence says before it lists the cards turn by turn: the page shows those as pictures."""
    m = list(STEP.finditer(x)); return x if len(m) < 2 else x[:m[0].start()].rstrip(" .:;,(→-")
def told(x):
    """The line of a seat, unless it only repeats the pictures: cards and turns, joined by "o", "se no"..."""
    rest = re.sub(r"«[^»]*»|\b(?:(?:OP|EB|ST|PRB)\d\d|P)-\d{3}\b|\b(?:turno|don|o|e|a|se|no|poi|dal|in|alternativa|altrimenti|oppure)\b|[\W\d_]", "", x, flags=re.I); return x if len(STEP.findall(x)) < 2 or len(rest) > 5 else ""
def turns(plan):
    """[[turn, last turn, [cards, the preferred first]], ...]: only cards to play, only entries tied to a turn."""
    out = {}
    for p in plan:
        w = p.get("when", {}); a = w.get("turnMin"); z = w.get("turnMax")
        if a is None: a = z
        if a is None: continue
        for k, v in p.get("lean", {}).items():
            if k.startswith("put:") and v > 0: t = out.setdefault((a, z or 0), {}); t[k[4:]] = max(v, t.get(k[4:], 0))
    return [[a, z, sorted(c, key=lambda x: -c[x])[:3]] for (a, z), c in sorted(out.items())]
def sheet(d):
    text = lambda x, what, need=True: x.strip() if isinstance(x, str) and (x.strip() or not need) else fail(what)
    def fail(what): raise ValueError(what)
    if d["hero"] not in LEADERS or d["foe"] not in LEADERS: fail("a Leader that is not one of the twelve")
    if d["sure"] not in SURE: fail(f"sure: {d['sure']}")
    if d["start"]["go"] not in ("first", "second"): fail(f"start: {d['start']['go']}")
    side = lambda s: {"keep": text(d["keep"][s], "keep"), **(lambda say, curves: {"say": told(say) if curves and curves[0]["turns"] else say, "curves": [{**c, "say": short(c["say"]) if c["turns"] else c["say"]} for c in curves]})(text(d[s]["say"], s + ".say"), [{"say": text(c["say"], "curve"), "turns": turns(c.get("plan", []))} for c in d[s]["curves"]])}
    return {"sure": d["sure"], "go": d["start"]["go"], "why": text(d["start"].get("why", ""), "why", False), **{k: text(d[k], k) for k in ("role", "idea", "close", "avoid")}, "from": text(d.get("from", ""), "from", False), "first": side("first"), "second": side("second")}
def pack(folder):
    out, bad = {}, []
    for f in sorted(glob.glob(folder + "/*_*.json")):
        name = os.path.basename(f)[:-5]
        try:
            d = json.load(open(f))
            if f"{d['hero']}_{d['foe']}" != name: raise ValueError("the name is of another pairing")
            out[f"{d['hero']} {d['foe']}"] = sheet(d)
        except (KeyError, ValueError, TypeError, AttributeError) as e: bad.append(f"{name}: {type(e).__name__} {e}")
    return {"leaders": LEADERS, "sheets": out}, bad
if __name__ == "__main__":
    d, bad = pack(sys.argv[2] if len(sys.argv) > 2 else here + "/misure/curve"); json.dump(d, open(sys.argv[1], "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"{len(d['sheets'])} of {len(LEADERS) ** 2} sheets"); [print("LEFT OUT", b) for b in bad]
