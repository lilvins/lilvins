#!/usr/bin/env python3
"""cards.py: brings the cards of people's own lists into the site. It never puts texts or pictures in the repository: they go in KIT (see site.py).
  cards.py missing KIT LISTS.json   which cards of the lists lack a picture, the official text or the referee's tests. LISTS.json: what db_list of `lists` gives, any shape: every card number in it counts
  cards.py fetch KIT CARD…          takes the official picture and text of each card from en.onepiece-cardgame.com, and prints the text the tests are written from
Then: tests in arbitro/D-liste.test.ts written from the text, in a describe named after the card, tests.sh, SITO.md for the site."""
import html, io, json, os, re, sys, time, urllib.request
here = os.path.dirname(os.path.abspath(__file__)); SITE = "https://en.onepiece-cardgame.com/"; CARD = r"\b(?:OP|EB|ST|PRB)\d{2}-\d{3}\b|\bP-\d{3}\b"
get = lambda u: urllib.request.urlopen(u, timeout=30).read()
def missing(kit, lists):
    asked = sorted(set(re.findall(CARD, open(lists, encoding="utf8").read()))); art = {f.rsplit(".", 1)[0] for f in os.listdir(kit + "/art")}; text = json.load(open(kit + "/printed.json"))["cards"]
    tests = "".join(open(f"{here}/arbitro/{f}").read() for f in os.listdir(here + "/arbitro") if f.endswith(".test.ts")); bad = 0
    for c in asked:
        lack = [w for w, no in (("picture", c not in art), ("text", c not in text), ("tests", c not in tests)) if no]; bad += bool(lack)
        if lack: print(c, "lacks", ", ".join(lack))
    print(len(asked), "cards,", bad, "with something missing")
def fetch(kit, *cards):
    from PIL import Image
    p = kit + "/printed.json"; d = json.load(open(p))
    for c in cards:
        page = get(f"{SITE}cardlist/?freewords={c}").decode("utf8"); m = re.search(rf'<dl class="modalCol" id="{c}">.*?</dl>', page, re.S)
        if not m: print(c, "is not on the official site"); continue
        part = lambda k: (lambda x: re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"<(?!(?:Slash|Strike|Ranged|Special|Wisdom)>)[^>]+>", "", re.sub(r"<br[^>]*>", "\n", x.group(1))))).strip() if x else "")(re.search(rf'<div class="{k}">\s*<h3>.*?</h3>(.*?)</div>', m.group(0), re.S))
        effect, trigger = part("text"), part("trigger"); d["cards"][c] = {"effect": "" if effect == "-" else effect, "trigger": trigger}
        im = Image.open(io.BytesIO(get(f"{SITE}images/cardlist/card/{c}.png"))).convert("RGBA"); im.resize((420, round(420 * im.height / im.width)), Image.LANCZOS).save(f"{kit}/art/{c}.webp", quality=74, method=6)
        print(c, re.search(r'class="cardName">(.*?)<', m.group(0)).group(1), "| cost", part("cost"), "| power", part("power"), "| counter", part("counter"), "| type", part("feature"), "|", effect, "|", trigger); time.sleep(1)
    json.dump(d, open(p, "w"), ensure_ascii=False)
if __name__ == "__main__":
    if len(sys.argv) < 4 or sys.argv[1] not in ("missing", "fetch"): sys.exit(__doc__)
    globals()[sys.argv[1]](*sys.argv[2:])
