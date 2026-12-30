"""school-keep.py FILE ...: rows of school.ts made before the fix of 30 December (no `v`): in the main phase a pass was looked at two turns later than the other moves. Those rows go and are judged again; the others stay."""
import json, os, sys
for f in filter(os.path.exists, sys.argv[1:]):
    keep = []
    for l in open(f):
        try: r = json.loads(l)
        except ValueError: continue
        if r.get("v") == 2 or ("move" in r and "error" not in r and r["phase"] != "main"): keep.append(l)
    open(f, "w").writelines(keep); print(f, len(keep), "kept")
