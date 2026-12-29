"""don.py FILE.jsonl...: adds up don.ts. How often a DON!! goes to a card while another attacks first, and for each variant the difference in win rate over ALL games; intervals over shuffles (a pair of games shares lists and shuffles)."""
import json,sys,math,collections
R=[json.loads(l) for f in sys.argv[1:] for l in open(f)]; e=[r['error'] for r in R if 'error' in r]; print(len(R),'righe',len(e),'errori',e[:1]); R=[r for r in R if 'did' in r]; N=len(R)
print({k:round(sum(r['did'][k] for r in R)/N,2) for k in ('don','jump','idle','turns')},'partite con jump',round(sum(r['did']['jump']>0 for r in R)/N,2),'idle',round(sum(r['did']['idle']>0 for r in R)/N,2),'vince',round(sum(r['w'] for r in R)/N,3))
for n in ('defer','commit','idle','both'):
    d=collections.defaultdict(list)
    for r in R: d[r['i']//2].append(r['v'][n]['w']-r['w'] if n in r['v'] else 0)
    x=[sum(v)/len(v) for v in d.values()]; m=sum(x)/len(x); se=math.sqrt(sum((a-m)**2 for a in x)/len(x)/(len(x)-1)) if len(x)>1 else 0
    z=1.96 if n=='both' else 2.39; c=sum(n in r['v'] for r in R); print(f"{n:7} cambia {100*c/N:.0f}%  {100*m:+.2f} [{100*(m-z*se):+.2f}, {100*(m+z*se):+.2f}]  dove cambia {100*m*N/max(1,c):+.1f}")
