#!/usr/bin/env python3
"""site.py: the central site (one private claude.ai artifact) and the kit that lets any chat rebuild it and run the bot. SITO.md says how to use it.
  site.py build KIT OUT [--front] [--over=SITE.json]   makes the site's files in OUT from KIT (and this checkout); --front leaves the sparring table as it is in OUT; --over keeps, as they are online, the art, weights and kit files that are not in OUT: no need to download the pictures, neither for the front pages nor for the sparring table: without KIT/art, OUT must hold the site's art.json
  site.py batches SITE.json [bot|art|world|all]   the files to ask the artifact for, in groups a chat can read in one call
  site.py unpack DOWNLOADS KIT      puts the files a chat has downloaded, whatever their names, back into KIT
  site.py check SITE.json           is what is online already inside this checkout? If not, says what to merge first
  site.py changes SITE.json OUT     which files to send, and which to take away
KIT holds net/ (scorer-model.json, hands.json), net.wasm, printed.json, art/ and world/ (world.json, cups/). It never goes in the repository."""
import base64, hashlib, json, os, shutil, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__)); MOST = 4_000_000
load = lambda p: json.load(open(p, encoding="utf8")); git = lambda *a: subprocess.run(["git", "-C", here, *a], capture_output=True, text=True)
def save(p, x):
    os.makedirs(os.path.dirname(p) or ".", exist_ok=True); open(p, "wb" if isinstance(x, bytes) else "w").write(x if isinstance(x, (bytes, str)) else json.dumps(x, ensure_ascii=False, separators=(",", ":")))
def files(d): return sorted(os.path.relpath(os.path.join(r, f), d) for r, _, fs in os.walk(d) for f in fs if f != "site.json")
def facts(d): return {f: [os.path.getsize(f"{d}/{f}"), hashlib.sha256(open(f"{d}/{f}", "rb").read()).hexdigest()] for f in files(d)}
def current():
    """The engine in the working folder must have exactly the rules of patches/rules.patch: a site built with older ones cannot replay the matches the world plays."""
    e = os.path.join(os.environ.get("LAB_WORK", here + "/.work"), "open-optcg"); r = subprocess.run(["git", "apply", "--reverse", "--check", here + "/patches/rules.patch"], cwd=e, capture_output=True, text=True)
    if r.returncode: sys.exit(f"{e} does not have the rules of patches/rules.patch: run ./setup.sh, then build again")
def build(kit, out, *flags):
    current()
    if git("status", "--porcelain", "--", here).stdout.strip(): sys.exit("commit first: the site remembers which commit it was made from")
    os.makedirs(out, exist_ok=True); kit, out = map(os.path.abspath, (kit, out)); text = f"--text={kit}/printed.json"; run = lambda *a: subprocess.run([here + "/run.sh", *a], check=True)
    if "--front" not in flags:
        pics = os.path.isdir(kit + "/art"); [shutil.rmtree(f"{out}/{d}", ignore_errors=True) for d in ("weights", "art")[:1 + pics]]
        run("page/build.ts", kit + "/net", kit + "/net.wasm", out + "/sparring.html", "--online", text, f"--art={kit}/art" if pics else f"--art-index={out}/art.json", f"--nets={kit}/nets")
        for n, x in (load(here + "/world/nets.json") if os.path.exists(here + "/world/nets.json") else {}).items(): # networks of their own: the weights must be the ones that passed the exam
            w = base64.b64decode(load(f"{kit}/nets/{n}/scorer-model.json")["data"]); assert hashlib.sha256(w).hexdigest()[:16] == x["weights"], f"{n} in {kit}/nets is another network"; shutil.rmtree(f"{out}/nets/{n}", ignore_errors=True); subprocess.run([sys.executable, here + "/rete.py", "pack", f"{kit}/nets/{n}", f"{out}/nets/{n}", kit + "/net"], check=True)
        m = load(kit + "/net/scorer-model.json"); m.pop("data"); save(out + "/kit/model.json", m); save(out + "/kit/hands.json", open(kit + "/net/hands.json", "rb").read()); save(out + "/kit/net.wasm", open(kit + "/net.wasm", "rb").read()); save(out + "/kit/printed.json", open(kit + "/printed.json", "rb").read())
    shutil.rmtree(out + "/cups", ignore_errors=True); shutil.copytree(kit + "/world/cups", out + "/cups"); shutil.copy(kit + "/world/world.json", out); shutil.copy(here + "/lavori.json", out); shutil.copy(here + "/tabellone.json", out); shutil.copy(here + "/piani.json", out); run("page/world-build.ts", out, text)
    over = next((x[7:] for x in flags if x.startswith("--over=")), None); kept = {f: v for f, v in load(over)["files"].items() if f.startswith(("art", "weights/", "kit/", "sparring.html") + (("nets/",) if "--front" in flags else ()))} if over else {} # the networks have just been packed anew: an old piece must not stay
    commit = git("rev-parse", "HEAD").stdout.strip(); save(out + "/site.json", {"commit": commit, "files": {**kept, **facts(out)}}); print(len(files(out)) + 1, "files, from", commit[:7])
KIND = {"bot": ("weights/", "kit/"), "nets": ("nets/",), "art": ("art/",), "world": ("world.json", "cups/"), "all": ("weights/", "kit/", "art/", "world.json", "cups/")}
def batches(site, what="all"):
    out, size = [[]], 0
    for f, (n, _) in load(site)["files"].items():
        if not f.startswith(KIND[what]): continue
        if size + n > 4_100_000 or len(out[-1]) == 32: out.append([]); size = 0
        out[-1].append(f); size += n
    for b in out: print(json.dumps(b))
def unpack(down, kit):
    got = {hashlib.sha256(b).hexdigest(): b for b in (open(os.path.join(r, f), "rb").read() for r, _, fs in os.walk(down) for f in fs)}; sites = []
    for b in got.values():
        if b[:10] == b'{"commit":':
            try: sites.append(json.loads(b))
            except ValueError: pass
    if not sites: sys.exit("site.json is not among the files: read it first, with paths")
    want = max((s["files"] for s in sites), key=lambda w: sum(h in got for _, h in w.values())); have = {f: got[h] for f, (_, h) in want.items() if h in got}; part = lambda p: [f for f in want if f.startswith(p)]; done = []
    full = lambda *ps: all(f in have for p in ps for f in part(p))
    if full("weights/", "kit/"):
        m = json.loads(have["kit/model.json"]); m["data"] = base64.b64encode(b"".join(have[f"weights/{i}.bin"] for i in range(len(part("weights/"))))).decode(); save(kit + "/net/scorer-model.json", m); save(kit + "/net/hands.json", have["kit/hands.json"]); save(kit + "/net.wasm", have["kit/net.wasm"]); save(kit + "/printed.json", have["kit/printed.json"]); done.append("bot")
    if full("art/"):
        for f in part("art/"):
            for k, v in json.loads(have[f]).items(): head, b = v.split(";base64,"); save(f"{kit}/art/{k}.{head.split('/')[1].replace('jpeg', 'jpg')}", base64.b64decode(b))
        done.append("art")
    if full("world.json", "cups/"):
        for f in part("world.json") + part("cups/"): save(f"{kit}/world/{f}", have[f])
        done.append("world")
    print("ready:", ", ".join(done) or "nothing"); left = [f for f in want if f.startswith(KIND["all"]) and f not in have]; print("still missing:", len(left), left[:12])
def check(site):
    c = load(site)["commit"]; known = git("cat-file", "-e", c + "^{commit}").returncode == 0
    if known and git("merge-base", "--is-ancestor", c, "HEAD").returncode == 0: print("ok: what is online,", c[:7] + ", is in this checkout"); return
    where = git("branch", "-r", "--contains", c).stdout.split() if known else []; sys.exit(f"STOP: the site was made from {c[:7]}, which is not in this checkout. Merge it first" + (f" (it is in {', '.join(where)})" if where else ": git fetch origin, then run this again"))
def changes(site, out):
    old, new = load(site)["files"], load(out + "/site.json")["files"]; send = [f for f in new if old.get(f, [0, 0])[1] != new[f][1]] + ["site.json"]
    print(json.dumps({"files": [{"as": f, "path": os.path.abspath(f"{out}/{f}")} for f in send], "remove": [f for f in old if f not in new]}))
if __name__ == "__main__":
    if len(sys.argv) < 3 or sys.argv[1] not in ("build", "batches", "unpack", "check", "changes"): sys.exit(__doc__)
    globals()[sys.argv[1]](*sys.argv[2:])
