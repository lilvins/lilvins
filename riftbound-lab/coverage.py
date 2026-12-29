"""Copertura dei motori candidati, letta dai file senza eseguirli.

Uso: python3 -I coverage.py CARTELLA_CLONI CARTELLA_RIFTCODEX
Stampa solo conteggi: nessun testo, nessun nome di giocatore.
"""
import csv, glob, json, re, sys, unicodedata

base, codex = sys.argv[1:3]
SNOW = f"{base}/snowball7241/riftbound-sim"
ELB = f"{base}/m-ahmed-elbeskeri/riftbound-simulator"
HEB = f"{base}/heben750-prog/riftbound-engine"
LAW = f"{base}/lawliet-ai/riftbound-automation-engine"


def key(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]", "", re.sub(r"\(.*?\)|, starter", "", s))


def read(paths):
    return "\n".join(open(p, encoding="utf-8", errors="ignore").read() for p in paths)


rows = list(csv.DictReader(open(f"{SNOW}/data/cards.tsv", encoding="utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE))
name_of = {r["id"]: key(r["name"]) for r in rows}
every = {name_of[r["id"]] for r in rows if r["supertype"] != "token" and r["type"] != "rune" and r["type"] != "token"}
legends = {name_of[r["id"]] for r in rows if r["type"] == "legend"}
# "Tibbers, Annie" in un elenco è "Tibbers" in un altro; "Nine-Tailed Fox" è "Ahri, Nine-Tailed Fox".
short = {name_of[r["id"]]: key(r["name"].split(",")[0]) for r in rows if r["supertype"] == "signature"}


def known(have):
    """I nomi ufficiali riconosciuti in un elenco scritto con altre convenzioni."""
    return {n for n in every if n in have or short.get(n) in have or (n in legends and any(h.endswith(n) for h in have))}


elb_cards = {key(c["name"]): c for c in json.load(open(f"{ELB}/port/cards.json"))["cards"]}
heb_src = read(p for p in glob.glob(f"{HEB}/packages/core/src/**/*.ts", recursive=True))
heb = {key(m) for m in re.findall(r"[\"'`]([^\"'`:\n]+)::(?:Unit|Spell|Gear|Legend|Battlefield)[\"'`]", heb_src)}
law_ids = set(re.findall(r"\b(?:OGN|OGS|SFD|UNL|VEN|RAD)-\d{3}", read(glob.glob(f"{LAW}/engine/data/**/*.ts", recursive=True))))
law = {name_of[i] for i in law_ids if i in name_of}
engines = {n: known(h) for n, h in {"snowball7241": every, "m-ahmed-elbeskeri": set(elb_cards), "heben750-prog": heb, "Lawliet-ai": law}.items()}

decks = []
for block in open(f"{SNOW}/data/decks.txt", encoding="utf-8").read().split("\n---"):
    names = {key(m) for m in re.findall(r"^\d+ (.+)$", block, re.M) if not m.endswith(" Rune")}
    if names:
        decks.append(names)
used = set().union(*decks)
print(f"carte ufficiali nei dati: {len(every)}; mazzi da torneo: {len(decks)}, carte diverse: {len(used)}")
print(f"nomi dei mazzi assenti dai dati ufficiali: {len(used - every)}")
for n, have in engines.items():
    full = sum(d & every <= have for d in decks)
    print(f"{n:18} carte nominate {len(have & every):4}/{len(every)}  usate nei tornei {len(have & used & every):3}/{len(used & every)}  mazzi interi {full}/{len(decks)}")

cod = {key(c["name"]): c for f in glob.glob(f"{codex}/*.json") for c in json.load(open(f)).get("items", [])}
print(f"riftcodex: {len(set(cod) & every)}/{len(every)} carte")


def num(x):
    return int(x) if x not in (None, "") else 0


seen = both = 0
diff = []
for r in rows:
    k = key(r["name"])
    if k in elb_cards and r["type"] == elb_cards[k]["type"]:
        seen += 1
        e = elb_cards[k]
        if num(r["energy"]) != e["cost"]["energy"] or (r["type"] == "unit" and num(r["might"]) != (e.get("might") or 0)):
            both += 1
            diff.append(r["id"])
print("diverse:", diff)
print(f"costo e might, snowball7241 contro m-ahmed-elbeskeri: {seen} carte confrontate, {both} diverse")
