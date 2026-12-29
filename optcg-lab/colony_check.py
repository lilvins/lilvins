"""colony_check.py FILES: reads colony.ts check. For each style and strength: how its habit and its wins move against the same bot without it, on the same shuffles."""
import json, sys, math
R=[json.loads(l) for f in sys.argv[1:] for l in open(f)]; R.sort(key=lambda r:(r["l"],r["g"])); P=list(zip(R[::2],R[1::2])); assert all(a["l"]==b["l"] and a["g"]+1==b["g"] for a,b in P)
def diff(name,key,z):
    d=[sum(r[name][key]-r["istintivo"][key] for r in p)/2 for p in P]; m=sum(d)/len(d); s=math.sqrt(sum((x-m)**2 for x in d)/(len(d)-1)/len(d)); return m,m-z*s,m+z*s
def mean(name,key): return sum(r[name][key] for r in R)/len(R)
print(len(R),"games each,",len(P),"pairs of starts")
for n,k,s in (("aggressivo","board",-1),("controllo","board",1),("paziente","early",-1),("incassatore","soon",-1),("muro","soon",1)):
    if n not in R[0]: continue
    m,a,b=diff(n,k,2.58); w=diff(n,"won",1.96); print(f"{n:12} {k:6} {mean('istintivo',k):5.2f} -> {mean(n,k):5.2f}  {m:+.2f} ({a:+.2f} to {b:+.2f}) {'PASSED' if s*a>0 and s*b>0 else 'NOT PASSED'}   wins {100*mean(n,'won'):.1f}%, {100*w[0]:+.1f} ({100*w[1]:+.1f} to {100*w[2]:+.1f})")
print(f"plain strong wins {100*mean('istintivo','won'):.1f}%")
for n in [k for k in R[0] if k not in ("l","g","istintivo","aggressivo","controllo","paziente","incassatore","muro")]: w=diff(n,"won",1.96); print(f"{n:12} wins {100*mean(n,'won'):.1f}%, {100*w[0]:+.1f} ({100*w[1]:+.1f} to {100*w[2]:+.1f})")
