"""combo.py DIR: reads DIR/prova4/*.jsonl of the fourth trial: wins, how often the 10-cost Luffy and Robin land in one turn, and the DON!! Franky ended on just before the first turn of 10 DON!!. Run from optcg-lab."""
import json,glob,sys,collections
sys.path.insert(0,"."); import piano
D=collections.defaultdict(dict); err=0
for f in glob.glob(sys.argv[1]+"/prova4/*.jsonl"):
    for l in open(f):
        r=json.loads(l); r.pop("moves",0)
        if "error" in r: err+=1; continue
        D[r["arm"]][r["i"]]=r
print("errori",err)
N,B="+OP05-119","+EB05-033"
W={a:{i:r["w"] for i,r in d.items()} for a,d in D.items()}
def combo(r):
    for j,x in enumerate(r["log"]):
        if x["me"] and N in x["a"] and B in x["a"][x["a"].index(N):]: return j
for a,d in D.items():
    c=[r for r in d.values() if combo(r) is not None]; n=sum(any(x["me"] and N in x["a"] for x in r["log"]) for r in d.values())
    s=f"{a:32} {len(d)} L vince {100*sum(W[a].values())/len(d):.1f} nika {n} combo {len(c)} (vince {100*sum(r['w'] for r in c)/max(1,len(c)):.0f}%), senza {100*(sum(W[a].values())-sum(r['w'] for r in c))/(len(d)-len(c)):.0f}%"
    for b in ("oggi","combo"):
        if a!=b and (b=="oggi")==(a=="combo"):
            m,e=piano.diff(W[a],W[b]); s+=f" | vs {b} {m:+.1f} [{m-e:+.1f},{m+e:+.1f}] largo ±{e*2.394/1.96:.1f}"
            for side in (0,1): m,e=piano.diff(W[a],W[b],side); s+=f" {'primo' if side==0 else 'secondo'} {m:+.1f}±{e:.1f}"
    print(s)
print("\nprimo turno di Luffy da 10 DON (ne aveva 8+): DON di Franky alla fine del suo turno")
for a,d in D.items():
    K=collections.defaultdict(lambda:[0,0,0])
    for r in d.values():
        L=r["log"]
        if any(x["me"] and N in x["a"] for x in L[:1]): continue
        for j in range(2,len(L)):
            if L[j]["me"] and not L[j-1]["me"] and L[j-1]["don"][0]>=8:
                k=L[j-1]["don"][1]; k="<=6" if k<=6 else str(k); K[k][0]+=1; K[k][1]+=r["w"]; K[k][2]+=combo(r)==j; break
    print(f"{a:32}"," | ".join(f"{k}: n {v[0]} vince {100*v[1]/v[0]:.0f}% combo lì {v[2]}" for k,v in sorted(K.items(),key=lambda x:(x[0]!="<=6",int(x[0].strip('<='))))))
