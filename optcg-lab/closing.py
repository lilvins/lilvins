# closing.py ENGINE OUT.jsonl play|count: Spritz against the rest of the top ten, on the same shuffles: its network, the common one, and two ways to close (CHIUSURA.md). Goes on from where OUT stops
import sys,json,os,math;sys.path.insert(0,'world')
import tick
FOES="b72 b146 b06 b12 b10 b129 b139 b150 b60".split();N=int(os.environ.get('N','20'));SEED=os.environ.get('SEED','spritz-chiusura')
END={"foeLifeMax":0,"turnMin":3}
WAYS={"unito":dict(say="Closing: all DON!! on the biggest attacker, at the Leader",source="CHIUSURA.md",when=END,lean={},arm=dict(cards=["OP17-112","OP16-119","EB04-058","OP07-107","leader","OP17-114","OP17-102","OP17-107","OP17-109","OP15-103","OP11-106","OP17-113"],power=99000,least=5000,by=9)),
      "leader":dict(say="Closing: every attack at the Leader",source="CHIUSURA.md",when=END,lean={"face":9,"board":-9})}
def reached(m): # was the opponent ever at zero Life in a turn of Spritz's?
    t=m['tape'] if isinstance(m['tape'],list) else json.loads(m['tape']); return any(x[3]==0 and x[1]>=3 and x[1]%2==(1 if m['first']==0 else 0) for x in t)
def load(): return {(x['arm'],x['foe'],x['i']):x for x in map(json.loads,open(sys.argv[2]))} if os.path.exists(sys.argv[2]) else {}
def play():
    W=tick.World(tick.engine(sys.argv[1]));me=W.side(W.by['b164']);assert me.get('net');old={k:v for k,v in me.items() if k!='net'};had=load();B=tick.Bench(4);out=open(sys.argv[2],'a')
    arms={"S2":me,"G":old,**{k:dict(me,tactics=[*me['tactics'],t]) for k,t in WAYS.items()}}
    def go(todo):
        todo=[x for x in todo if x not in had]
        for q in range(0,len(todo),24):
            jobs=[dict(id="/".join(map(str,x)),seed=f"{SEED}/{x[1]}/{x[2]}",a=arms[x[0]],b=W.side(W.by[x[1]]),first=x[2]%2,pilot=tick.PILOT) for x in todo[q:q+24]]
            for x,m in zip(todo[q:q+24],B.play(jobs)):
                assert 'error' not in m,m; r=dict(arm=x[0],foe=x[1],i=x[2],won=m['won'],first=m['first'],turns=m['turns'],zero=reached(m),moves=m['moves']); had[x]=r; out.write(json.dumps(r)+"\n")
            out.flush()
    for block in range(0,N,4): # one block of every arm at a time, so that what is there can always be compared
        S=[(f,i) for i in range(block,min(N,block+4)) for f in FOES]; go([(a,*s) for s in S for a in ("S2","G")])
        go([(a,*s) for s in S if had[("S2",*s)]['zero'] for a in WAYS]); still=[s for s in S if not had[("S2",*s)]['zero']][:1]; go([("unito",*s) for s in still])
        for s in still: assert had[("unito",*s)]['moves']==had[("S2",*s)]['moves'],("not the same match where the way never comes up",s)
    B.close()
def count():
    h=load();S=sorted({k[1:] for k in h if k[0]=='S2'});v=lambda x:0.5 if x['won'] is None else 1-x['won'];base=[v(h[("S2",*s)]) for s in S];print(len(S),"S2",round(100*sum(base)/len(base),1),"zero reached in",sum(h[("S2",*s)]['zero'] for s in S))
    for a,z in (("G",1.96),("unito",2.2414),("leader",2.2414)):
        D=[]
        for s in S:
            x=h.get((a,*s)); 
            if x is None:
                if a=="G" or h[("S2",*s)]['zero']: continue
                x=h[("S2",*s)]
            D.append(v(x)-v(h[("S2",*s)]))
        n=len(D);m=sum(D)/n;sd=math.sqrt(sum((d-m)**2 for d in D)/(n-1));print(a,"minus S2",n,"pairs",round(100*m,1),[round(100*(m-z*sd/n**.5),1),round(100*(m+z*sd/n**.5),1)],"changed",sum(d!=0 for d in D),"better",sum(d>0 for d in D),"worse",sum(d<0 for d in D))
play() if sys.argv[3]=='play' else count()
