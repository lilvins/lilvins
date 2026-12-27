"""hands.py TRAIN.bin TEST.bin scorer-model.json out.json: learns how much likelier each hidden card is to be in the opponent's hand than in the deck or life, from the network's view of the position (hands.ts).
Reports how much better than "every hidden card is equally likely" it guesses on games it has not seen."""
import json, sys, numpy as np, torch
import fast
LR, WD = float(sys.argv[5]) if len(sys.argv) > 5 else 2e-3, float(sys.argv[6]) if len(sys.argv) > 6 else 1e-2
def read(p): x = np.fromfile(p, np.float32).reshape(-1, 318); return torch.from_numpy(x[:, :256].copy()), torch.from_numpy(x[:, 256:258].copy()), torch.from_numpy(x[:, 258:].astype(np.int64))
pk = fast.Pack(sys.argv[3]); card = torch.from_numpy(pk.w[pk.at("card.weight")].reshape(-1, 256).copy()); (F, N, C), (F2, N2, C2) = read(sys.argv[1]), read(sys.argv[2]); torch.manual_seed(0); R, E = 16, 12
K = 1 / F.pow(2).mean().sqrt(); A, B, b = torch.nn.Parameter(torch.randn(256, R) * .01), torch.nn.Parameter(torch.randn(256, R) * .01), torch.nn.Parameter(torch.zeros(len(card)))
def loss(F, N, C):
    hid = torch.arange(60)[None] < N[:, :1]; inh = C < 0; ids = torch.where(inh, -1 - C, C); f, e = (F * K) @ A, card @ B; l = (f[:, None] * e[ids]).sum(-1) + b[ids]; base = torch.log(N[:, 1:] / (N[:, :1] - N[:, 1:])).expand_as(l)
    # The number in hand is known: shift every position so that the expected number is right.
    s = torch.zeros(len(F), 1)
    with torch.no_grad():
        for _ in range(12): p = torch.sigmoid(l + base + s) * hid; s -= (p.sum(1, keepdim=True) - N[:, 1:]) / (p * (1 - p)).sum(1, keepdim=True).clamp(min=.2)
    ce = lambda z: (torch.nn.functional.binary_cross_entropy_with_logits(z, inh.float(), reduction="none") * hid).sum(1); return ce(l + base + s), ce(base), (l, inh, hid)
opt = torch.optim.AdamW([A, B, b], lr=LR, weight_decay=WD); sch = torch.optim.lr_scheduler.OneCycleLR(opt, LR, total_steps=E * -(-len(F) // 512)); print(len(F), "positions to learn from,", len(F2), "to check")
for ep in range(E):
    for ix in torch.randperm(len(F)).split(512): x, *_ = loss(F[ix], N[ix], C[ix]); opt.zero_grad(); x.mean().backward(); opt.step(); sch.step()
    with torch.no_grad(): x, y, _ = loss(F2, N2, C2); d = y - x; print(f"pass {ep+1}: {x.mean()/np.log(2):.2f} bits a hand, {y.mean()/np.log(2):.2f} without; gain {d.mean()/np.log(2):.2f} ±{1.96*d.std()/len(d)**.5/np.log(2):.2f}")
r = lambda t: [round(float(v), 5) for v in t.detach().flatten()]; json.dump({"rank": R, "view": r(A * K), "cards": {c: [r((card @ B)[i]), round(float(b[i]), 4)] for i, c in enumerate(pk.p["cards"]) if (torch.cat([C, -1 - C]) == i).any()}}, open(sys.argv[4], "w"))
