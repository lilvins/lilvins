# duels.py ENGINE OUT HERO FOE...: best of 3 of one bot against each of the others, all with the planner; who lost the last one chooses who begins
import sys,json,random;sys.path.insert(0,'world')
import tick
W=tick.World(tick.engine(sys.argv[1]));hero=W.by[sys.argv[3]];S=[dict(foe=W.by[x],won=[0,0],games=[],lost=None) for x in sys.argv[4:] if x[:2]!='--']
side={x['foe']['id']:W.side(x['foe']) for x in S};side[hero['id']]=W.side(hero);B=tick.Bench(4)
if '--common' in sys.argv: sys.argv.remove('--common');side[hero['id']].pop('net',None) # the common network instead of its own, on the same shuffles
def first(x,y): return not any(k.get("start")=="second" and (k.get("when") or {}).get("foe",y["leader"])==y["leader"] and (k.get("when") or {}).get("leader",x["leader"])==x["leader"] for p in side[x["id"]]["tactics"] for k in [tick.BOOK[p] if isinstance(p,str) else p])
out=open(sys.argv[2],'w');n=0
while (go:=[s for s in S if max(s['won'])<2]):
    jobs=[]
    for s in go:
        x=s['lost'];p=(hero,s['foe']);n+=1;jobs.append(dict(id=f"spritz-bo3/{s['foe']['id']}/{len(s['games'])+1}",a=side[hero['id']],b=side[s['foe']['id']],pilot=tick.PILOT,**({} if x is None else dict(first=x if first(p[x],p[1-x]) else 1-x))))
    for s,m in zip(go,B.play(jobs)):
        s['games'].append(m)
        if m['won'] is not None: s['won'][m['won']]+=1;s['lost']=1-m['won']
        out.write(json.dumps(dict(m,foe=s['foe']['id']))+'\n');out.flush()
        print(s['foe']['name'],s['won'],{k:m[k] for k in m if k not in('moves','tape','id','slips','did')},flush=True)
B.close()
