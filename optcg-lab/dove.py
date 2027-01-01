"""dove.py FILE.jsonl...: reads pair.ts by opposing Leader, going first (pari) and second (dispari): won with the new network and with the old one, difference in points with its 95% margin."""
import json,sys,collections as C
N={'OP09-042':'Buggy','OP17-039':'Rocks','OP18-021':'Franky','ST10-002':'Luffy RP','OP15-058':'Enel P','OP18-060':'Gunko','OP13-001':'Luffy RG','OP14-001':'Law','EB05-010':'Robin','OP18-079':'Spandam','OP05-098':'Enel Y','ST38-001':'Mr. 0','OP09-081':'Teach'}
r=[json.loads(l) for f in sys.argv[1:] for l in open(f)]; g=C.defaultdict(list)
for x in r: g[N.get(x['foe'],x['foe'])].append(x); g['pari' if x['i']%2==0 else 'dispari'].append(x); g['TUTTE'].append(x)
for k,v in sorted(g.items(),key=lambda a:-len(a[1])):
    n=len(v); d=[x['new']-x['old'] for x in v]; m=sum(d)/n; s=(sum((y-m)**2 for y in d)/n/n)**.5; print(f"{k:9} {n:5} nuova {100*sum(x['new'] for x in v)/n:5.1f} G {100*sum(x['old'] for x in v)/n:5.1f}  {100*m:+6.1f} ±{196*s:4.1f}  durata {sum(x['t'][0] for x in v)/n:.1f}/{sum(x['t'][1] for x in v)/n:.1f}")
