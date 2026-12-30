"""registro.py [W_ENGINE.txt]: writes REGISTRO.md, the count of the different bots and plans we have. Bots, lists, styles and the plans tried in the pairings are counted from the files; networks, planners and the plans that got past a first test are in registro.json, changed by hand when a trial ends. W_ENGINE.txt: the w_engine documents of the site (db_list, as_file), to count the bots really online; without it those of the last count are kept."""
import base64, collections, datetime, glob, json, os, sys, zlib
R = json.load(open("registro.json")); T = json.load(open("tactics.json"))["tactics"]; M = json.load(open("modes.json"))["tactics"]
if len(sys.argv) > 1:
    p = {}
    for l in open(sys.argv[1]):
        d = json.loads(l) if l.startswith("{") else {}; d = d.get("data", d)
        if "z" in d: p[d["i"]] = d["z"]
    B = json.loads(zlib.decompress(base64.b64decode("".join(p[i] for i in range(len(p))))))["bots"]; key = lambda x: json.dumps(sorted(x["cards"].items()))
    R["online"] = {"quando": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), "bot": len(B), "leader": len({b["leader"] for b in B}), "liste": len({(b["leader"], key(b)) for b in B}), "diversi": len({(b["leader"], key(b), json.dumps(b["plans"])) for b in B}), "modi": dict(collections.Counter(t if isinstance(t, str) else "scritti dall'agente" for b in B for t in b["plans"]).most_common())}
    json.dump(R, open("registro.json", "w"), ensure_ascii=False, indent=1)
O = R.get("online"); P = [x for x in (json.load(open(f)) for f in sorted(glob.glob("misure/piani/*.json"))) if "hero" in x]; tried = {(x["hero"], x["foe"], t["name"]) for x in P for t in x.get("tried") or []}; conf = sum(x.get("state") == "conferma" for x in P)
order = ["nei bot", "in prova", "da provare col bot forte", "scartato"]; c = collections.Counter(x["stato"] for x in R["piani"]); bad = set(c) - set(order); assert not bad, bad
def rows(L, k): return ["| " + " | ".join(str(x.get(y, "")) for y in k) + " |" for x in L]
o = ["# Registro: quanti bot e quanti piani", "", "Scritto da `registro.py`: non modificarlo a mano. Il programma di ogni giorno è in `UNIFICAZIONE.md`.", "", "## In breve", "", "| | Quanti |", "|---|---|"]
if O: o += [f"| Bot online ({O['quando']}) | {O['bot']} |", f"| Leader diversi giocati | {O['leader']} |", f"| Liste diverse | {O['liste']} |", f"| Bot diversi per Leader, lista e modo di giocare | {O['diversi']} |"]
o += [f"| Cervelli: reti / piloti | {len(R['reti'])} / {len(R['piloti'])} |", f"| Piani di incrocio dimostrati, dati ai bot | {c['nei bot']} |", f"| Di questi, già arrivati online | {sum(x['stato'] == 'nei bot' and x['nome'] in O['modi'] for x in R['piani']) if O else 'non contati'} |", f"| Piani in prova | {c['in prova']} |", f"| Piani buoni con la rete sola, da provare col bot forte | {c['da provare col bot forte']} |", f"| Piani scartati dopo una prima conferma | {c['scartato']} |", f"| Dieci mazzi principali: lati studiati / idee provate / arrivate alla conferma / buone | {len(P)} / {len(tried)} / {conf} / 0 |", f"| Modi di giocare scritti: per i bot / da studio | {len(T)} / {len(M)} |", ""]
for t, k in (("Reti", "reti"), ("Piloti, cioè come il bot usa la rete per pensare", "piloti")): o += ["## " + t, "", "| Nome | Stato | Nota |", "|---|---|---|", *rows(R[k], ("nome", "stato", "nota")), ""]
o += ["## Piani di incrocio", "", "| Chi gioca | Contro | Piano | Stato | Numeri |", "|---|---|---|---|---|", *rows(sorted(R["piani"], key=lambda x: order.index(x["stato"])), ("chi", "contro", "nome", "stato", "nota")), ""]
if O: o += ["## Modi di giocare in uso online", "", "Sono stili, non piani dimostrati.", "", "| Modo | Bot |", "|---|---|", *[f"| {k} | {v} |" for k, v in O["modi"].items()], ""]
open("REGISTRO.md", "w").write("\n".join(o)); print("\n".join(o[4:22]))
