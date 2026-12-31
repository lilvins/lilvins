#!/usr/bin/env python3
"""curve_check.py [FOLDER]: the cards of misure/curve (NOTTE2.md), one for each Leader against each of the twelve: which are missing, which break the format, name a card that no list of that Leader has, or hold a plan the bot could not follow. Leaves with an error if anything is wrong; missing ones are only told."""
import glob, json, os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); at = sys.argv[1] if len(sys.argv) > 1 else here + "/misure/curve"; F = json.load(open(here + "/field.json"))
TWELVE = "OP09-042 OP17-039 OP18-021 ST10-002 OP15-058 OP18-060 OP13-001 OP14-001 EB05-010 OP18-079 OP05-098 ST38-001".split(); CODE = re.compile(r"\b(?:(?:OP|EB|ST|PRB)\d\d|P)-\d{3}\b"); NAMES = {"face", "board", "develop", "guard", "leader-face"}
WHEN = {"leader", "foe", "foeLife", "life", "turnMin", "turnMax", "second", "canAttack", "active", "hand", "lacks", "lifeMax", "foeLifeMax", "edge", "mine", "don", "theirs", "foeDon", "foeDonMax", "foeShort", "noKill", "foeCards", "foeBoard"} # those of When in tactics.ts
own = {l: {c for x in F[l] for c in x[1]} for l in TWELVE}; bad, have, sure, plans = [], set(), {}, 0
for f in sorted(glob.glob(at + "/*_*.json")):
    name = os.path.basename(f)[:-5]
    try: p = json.load(open(f))
    except ValueError as e: bad.append(f"{name}: not JSON, {e}"); continue
    say = lambda x: bad.append(f"{name}: {x}"); h, o = p.get("hero"), p.get("foe")
    if f"{h}_{o}" != name or h not in own or o not in own: say(f"is about {h} and {o}"); continue
    have.add((h, o)); sure[p.get("sure")] = sure.get(p.get("sure"), 0) + 1
    if p.get("sure") not in ("provato", "indizio", "idea"): say(f"sure = {p.get('sure')}")
    if (p.get("start") or {}).get("go") not in ("first", "second"): say("does not say who begins")
    for k in ("role", "idea", "close", "avoid", "from"):
        if not isinstance(p.get(k), str) or len(p[k]) < 8: say(f"{k} is missing")
    for k in ("first", "second"):
        s = p.get(k) or {}
        if not isinstance((p.get("keep") or {}).get(k), str): say(f"keep.{k} is missing")
        if not s.get("say"): say(f"{k}.say is missing")
        if not 1 <= len(s.get("curves") or []) <= 3: say(f"{len(s.get('curves') or [])} curves in {k}")
        for c in s.get("curves") or []:
            plans += 1
            if not c.get("plan"): say(f"{k}: {c.get('say')} has no plan"); continue
            for t in c["plan"]:
                w = t.get("when") or {}; extra = set(w) - WHEN
                if extra: say(f"{k}: unknown conditions {sorted(extra)}")
                if w.get("leader") != h or w.get("foe") != o or w.get("second") not in (k == "second", None): say(f"{k}: {c.get('say')} holds in another match or seat")
                if not isinstance(t.get("lean"), dict) or "say" not in t or "source" not in t: say(f"{k}: an entry without lean, say or source")
                for x, v in (t.get("lean") or {}).items():
                    code = x.split(":")[-1]
                    if x not in NAMES and code not in own[h] and not (code == h and x.startswith(("act:", "use:"))) and not (x.startswith("aim:") and code in own[o]): say(f"{k}: {x} is in no list of {h}")
                    if not isinstance(v, (int, float)) or abs(v) > 20: say(f"{k}: weight {v}")
                for x in t.get("keep") or []:
                    if x not in own[h]: say(f"{k}: keeps {x}, in no list of {h}")
missing = [f"{a}_{b}" for a in TWELVE for b in TWELVE if (a, b) not in have]
print(f"{len(have)} cards of 144, {plans} curves, {sure}; missing {len(missing)}: {' '.join(missing[:12])}{' ...' if len(missing) > 12 else ''}"); print("\n".join(bad[:60]) or "all right"); sys.exit(bool(bad))
