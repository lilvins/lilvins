# seat_spritz.py ENGINE OUT.jsonl play|count: Spritz first and second on the same shuffles, against the top ten (SECONDO.md). Goes on from where OUT stops
import sys,json,os,math;sys.path.insert(0,'world')
import tick
FOES="b146 b06 b12 b10 b129 b139 b150 b60".split();had={(x['foe'],x['i'],x['first']):x for x in map(json.loads,open(sys.argv[2]))} if os.path.exists(sys.argv[2]) else {}
if sys.argv[3]=='play':
    assert 'turns=2' in tick.PILOT; W=tick.World(tick.engine(sys.argv[1]));me=W.side(W.by['b164']);assert me.get('net');B=tick.Bench(4);out=open(sys.argv[2],'a')
    todo=[(f,i,k) for i in range(20) for f in FOES for k in(0,1) if (f,i,k) not in had]
    for q in range(0,len(todo),32):
        now=todo[q:q+32]
        for x,m in zip(now,B.play([dict(id="/".join(map(str,x)),seed=f"spritz-secondo/{x[0]}/{x[1]}",a=me,b=W.side(W.by[x[0]]),first=x[2],pilot=tick.PILOT) for x in now])): assert m['first']==x[2]; out.write(json.dumps(dict(foe=x[0],i=x[1],first=x[2],won=m['won'],turns=m['turns'],moves=m['moves']))+"\n")
        out.flush()
    B.close()
else:
    v=lambda x:0.5 if x['won'] is None else 1-x['won'];P=[(f,v(had[f,i,0]),v(had[f,i,1])) for f,i,k in had if k==0 and (f,i,1) in had];D=[b-a for _,a,b in P];n=len(D);m=sum(D)/n;h=1.96*math.sqrt(sum((d-m)**2 for d in D)/(n-1)/n)
    print(n,"shuffles; first",sum(a for _,a,_ in P),"second",sum(b for *_,b in P),"second minus first",round(100*m,1),[round(100*(m-h),1),round(100*(m+h),1)]);print({f:(sum(a for g,a,_ in P if g==f),sum(b for g,_,b in P if g==f),sum(g==f for g,*_ in P)) for f in FOES})
