"""Bring the changes made to bots.json and people.json into a world already born: style, plans, trust, bio and goal.
python3 world/restyle.py ENGINE OLD OUT: ENGINE is a db_list of w_engine with those of w_people and w_lab beside it (same name, "people" and "lab" for "engine"), OLD the git revision the world was born from. A plan that a bot took up by itself since then stays.
Writes OUT/writes-0.json for db_write_files. The matches already written were played with the old plans; the new ones count from the next round."""
import base64, json, os, subprocess, sys, zlib
import tick
engine, old, out = sys.argv[1:]; here = os.path.dirname(os.path.abspath(__file__)); os.makedirs(out, exist_ok=True)
was = lambda f: json.loads(subprocess.check_output(["git", "show", f"{old}:./{f}"], cwd=here)); new = lambda f: json.load(open(f"{here}/{f}"))
rows = lambda g: ({b["id"]: b for b in g("bots.json")["bots"]}, g("people.json")["people"]); (B, P), (b1, p1) = rows(was), rows(new)
s = tick.engine(engine); changed = {}
for b in s["bots"]:
    i = b["id"]; x, y = B[i], b1[i]; before = json.dumps(b)
    if x["tactics"] != y["tactics"]: b["plans"] = y["tactics"] + [p for p in b["plans"] if p not in x["tactics"] + y["tactics"]]
    if x["style"] != y["style"]: b["style"] = y["style"]
    if x.get("trust") != y.get("trust"): b.pop("trust", None); b.update({"trust": y["trust"]} if "trust" in y else {})
    for k in ("bio", "goal"):
        if P[i][k] != p1[i][k]: b[k] = p1[i][k]
    if json.dumps(b) != before: changed[i] = b
people = {}
for l in open(engine.replace("engine", "people")):
    if '"bots"' in l: d = json.loads(l[l.index("{"):]); assert d["version"] == s["docs"]["w_people/" + d["id"]], "the site has other versions: read again"; people["w_people/" + d["id"]] = d["data"]
docs = {}
for p, d in people.items():
    for b in d["bots"]:
        if b["id"] in changed: b.update({k: changed[b["id"]][k] for k in ("style", "plans", "bio", "goal")}); docs[p] = d
for l in open(engine.replace("engine", "lab")): # the laboratory's strategies and running work
    if '"running"' in l: lab = json.load(open(here + "/lab.json")); docs["w_lab/now"] = dict(json.loads(l[l.index("{"):])["data"], plans=lab["plans"], running=lab["running"])
ver = {p: s["docs"][p] for p in docs}; n = sum(p.startswith("w_engine/") for p in s["docs"]); ver.update({f"w_engine/{i}": s["docs"][f"w_engine/{i}"] for i in range(n)})
s["docs"].update({p: v + 1 for p, v in ver.items()}); z = base64.b64encode(zlib.compress(tick.dump(s).encode(), 9)).decode(); size = -(-len(z) // n)
for i in range(n): docs[f"w_engine/{i}"] = dict(i=i, n=n, z=z[i * size:(i + 1) * size])
files = []
for p, d in docs.items(): t = tick.dump(d); assert len(t.encode()) < 255_000; f = os.path.abspath(f"{out}/{p.replace('/', '__')}.json"); open(f, "w").write(t); files.append(dict(op="set", path=p, file_path=f, ifVersion=ver[p]))
json.dump(dict(slug=tick.SLUG, files=files), open(out + "/writes-0.json", "w"), indent=0); print(len(changed), "bots changed,", len(docs), "documents:", *sorted(changed))
