"""scuola-liste.py LEADER OUT_DIR: writes OUT_DIR/field.json and OUT_DIR/heroes.json for the exam of one deck (SCUOLA.md), the same lists as scuola.sh: of each deck in misure/scuola/liste.json the exam list 45 times in 100, the other recent ones 35, the older tournament lists of field.json 20."""
import json, os, sys
os.chdir(os.path.dirname(os.path.abspath(__file__))); L, out = sys.argv[1:]; f = json.load(open("field.json")); x = json.load(open("misure/scuola/liste.json")); own = f"misure/scuola/liste-{L}.json"; x.update(json.load(open(own)) if os.path.exists(own) else {}); train = dict(f)
for l, d in x.items():
    if l == "about": continue
    e, r = d["exam"]["cards"], [y["cards"] for y in d["recent"]]; old = [c for _, c in f.get(l, []) if c != e and c not in r]; train[l] = [[w / len(c), y] for c, w in (([e], 45), (r, 35), (old, 20)) for y in c]
json.dump(train, open(out + "/field.json", "w")); json.dump([{"leader": L, "cards": x[L]["exam"]["cards"]}], open(out + "/heroes.json", "w"))
