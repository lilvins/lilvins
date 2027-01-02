"""una.py CASES.jsonl RESULT.jsonl ...: reads una.ts (CHIUSURE.md, last part). The position is the unit: its games are averaged first. Prints the difference in wins between "una volta" and "com'è" with the 95% interval, then splits that decide nothing."""
import collections, glob, json, math, sys
C = {r["id"]: r for r in map(json.loads, open(sys.argv[1]))}; R = {}
for f in (g for a in sys.argv[2:] for g in sorted(glob.glob(a))):
    for r in map(json.loads, open(f)): R[r["id"], r["arm"], r["time"]] = r
bad = collections.Counter(r["arm"] for r in R.values() if "won" not in r); D = {}; A = ("una volta", "com'è")
for i in C:
    d = [R[i, A[0], t]["won"] - R[i, A[1], t]["won"] for t in range(9) if all("won" in R.get((i, a, t), {}) for a in A)]
    if d: D[i] = sum(d) / len(d)
def say(name, ids):
    d = [D[i] for i in ids if i in D]; n = len(d)
    if n < 2: return
    m = sum(d) / n; h = 1.96 * math.sqrt(sum((x - m) ** 2 for x in d) / (n - 1) / n); w = [[r["won"] for (i, b, _), r in R.items() if b == a and "won" in r and i in ids] for a in A]
    print(f"{name}: {n} posizioni, una volta {100*sum(w[0])/len(w[0]):.1f}% ({sum(w[0])}/{len(w[0])}) contro {100*sum(w[1])/len(w[1]):.1f}% ({sum(w[1])}/{len(w[1])}), differenza {100*m:+.1f} [{100*(m-h):+.1f}, {100*(m+h):+.1f}]")
print(f"{len(C)} posizioni, {len(D)} con le partite appaiate, {len(R)} partite, errori {dict(bad) or 0}"); say("TUTTE", set(C)); print("\nnon decidono:")
for a in A: r = [x for (_, b, _), x in R.items() if b == a]; print(f"{a}: usi in più nello stesso turno {sum(x['more'] for x in r)/max(1,len(r)):.2f} a partita (permessi perché la vittoria era certa {sum(x['sure'] for x in r)}), piani rifatti {sum(x['again'] for x in r)}, mosse forzate {sum(x['forced'] for x in r)}, turni giocati {sum(x['turns'] for x in r)/max(1,len(r)):.1f}")
say("nella partita vera vinta in quel turno", {i for i, c in C.items() if c["real"]}); say("nella partita vera non vinta in quel turno", {i for i, c in C.items() if not c["real"]}); say("da 3 carte in mano in su", {i for i, c in C.items() if c["hand"] >= 3}); say("con 1 o 2 carte", {i for i, c in C.items() if c["hand"] < 3})
