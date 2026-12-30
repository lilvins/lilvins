import os;Z=float(os.environ.get("Z","1.96"))
import json,sys,glob
R=[json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip().endswith('}')];E=[r for r in R if 'error' in r];R=[r for r in R if 'w' in r];n=len(R);print(n,'partite,',len(E),'errori, Buggy vince',round(100*sum(r['w'] for r in R)/n,1))
N=sorted({k for r in R for k in r['v']})
for k in N:
  d=[100*(r['v'][k]['w']-r['w']) if k in r['v'] else 0 for r in R];m=sum(d)/n;s=(sum((x-m)**2 for x in d)/(n-1)/n)**.5;c=sum(k in r['v'] for r in R);print(f"{k:8} {m:+.1f} [{m-Z*s:+.1f}, {m+Z*s:+.1f}] cambia {100*c/n:.0f}% delle partite, primo turno {sum(r['v'][k]['from'] for r in R if k in r['v'])/max(1,c):.1f}")
