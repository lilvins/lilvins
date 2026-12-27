"""grad_test.py scorer-model.json: the hand-written gradient against PyTorch's, on random decisions."""
import sys, time, numpy as np, torch
import model, fast
B = int(sys.argv[2]) if len(sys.argv) > 2 else 24; r = np.random.default_rng(1); torch.set_num_threads(4); m = model.load(sys.argv[1]); pk = fast.Pack(sys.argv[1]); G, CN, ON = pk.widths; f = lambda *s: r.random(s, dtype=np.float32).astype(np.float16).astype(np.float32)
ds = []
for b in range(B):
    own, un, K = r.integers(10, 40), r.integers(0, 25, 2), r.integers(2, 25); z = np.concatenate([[0], r.choice([1, 2, 5, 7], own), [4], np.full(un[0], 16), np.full(un[1], 17)]); C = len(z); p = lambda n: np.where(r.random(K) < .4, -1, r.integers(0, n, K))
    ds.append(dict(glob=f(G), ci=np.stack([np.where(r.random(C) < .05, -1, r.integers(0, 2396, C)), z], 1), cn=f(C, CN), oi=np.stack([r.integers(0, 11, K), r.integers(0, 13, K), p(own), p(own), p(2396), p(2396)], 1), on=f(K, ON), pick=r.integers(K), teach=r.dirichlet(np.ones(K))))
cat = lambda k, t: np.ascontiguousarray(np.concatenate([d[k] for d in ds]).astype(t)); one = lambda v: np.array(v, np.float32)
b = dict(glob=np.stack([d["glob"] for d in ds]).ravel().astype(np.float32), nc=np.array([len(d["ci"]) for d in ds], np.int32), ci=cat("ci", np.int32), cn=cat("cn", np.float32), no=np.array([len(d["oi"]) for d in ds], np.int32), oi=cat("oi", np.int32), on=cat("on", np.float32), teach=cat("teach", np.float32), pick=np.array([d["pick"] for d in ds], np.int32),
         old=one(-r.random(B) * 3), adv=one(r.normal(size=B)), ret=one(r.uniform(-1, 1, B)), wp=one(r.random(B) < .7), wv=one(r.random(B)), wt=one((r.random(B) < .5) * .7))
C, K = b["nc"].max(), b["no"].max(); T = {k: np.zeros((B, *s), t) for k, s, t in [("card_id", (C,), int), ("card_num", (C, CN), np.float32), ("opt_num", (K, ON), np.float32)]}; T["glob"] = b["glob"].reshape(B, G); T["card_zone"] = np.full((B, C), -1); T["seq"] = np.full((B, C), -1); T["opt_i"] = np.full((B, K, 6), -1); T["teach"] = np.zeros((B, K), np.float32)
for i, d in enumerate(ds): c, k = len(d["ci"]), len(d["oi"]); T["card_id"][i, :c], T["card_zone"][i, :c], T["card_num"][i, :c] = d["ci"][:, 0], d["ci"][:, 1], d["cn"]; q = np.flatnonzero(d["ci"][:, 1] < 16); T["seq"][i, :len(q)] = q; T["opt_i"][i, :k], T["opt_num"][i, :k], T["teach"][i, :k] = d["oi"], d["on"], d["teach"]
T = {k: torch.from_numpy(v) for k, v in T.items()}; t = {k: torch.from_numpy(b[k]) for k in ("old", "adv", "ret", "wp", "wv", "wt")}; clip, cv, ce, sc = .2, .5, .01, 1 / B
def loss():
    l, v = m(T); lp = torch.log_softmax(l, -1); lp = torch.where(T["opt_i"][..., 0] < 0, 0., lp); p = torch.exp(lp) * (T["opt_i"][..., 0] >= 0); a = lp[torch.arange(B), torch.from_numpy(b["pick"]).long()]; ra = torch.exp(a - t["old"]); H = -(p * lp).sum(-1)
    return sc * (t["wp"] * (-torch.minimum(ra * t["adv"], ra.clamp(1 - clip, 1 + clip) * t["adv"]) - ce * H) + cv * t["wv"] * (v - t["ret"]) ** 2 - t["wt"] * (T["teach"] * lp).sum(-1)).sum()
q = time.time(); L = loss(); L.backward(); tt = time.time() - q; tr = fast.Trainer(pk, 1); tr.grad([b], [clip, cv, ce, sc]); q = time.time(); g, st = tr.grad([b], [clip, cv, ce, sc]); tf = time.time() - q
print("loss", float(L.detach()), sc * (st[0] + cv * st[1] - ce * st[2] + st[5])); bad = 0; tot = [0, 0, 0]
for n, p in m.named_parameters():
    k, tn = model.theirs(n); a = p.grad.numpy() if p.grad is not None else np.zeros(p.shape); a = (a.T if tn else a).ravel(); h = g[pk.at(k)]; na, nh = np.linalg.norm(a), np.linalg.norm(h); cos = a @ h / max(na * nh, 1e-30); tot[0] += a @ h; tot[1] += na**2; tot[2] += nh**2
    if na < 1e-7 and nh < 1e-7: continue  # the softmax does not see a bias common to all the options
    if cos < .995 or abs(nh / max(na, 1e-30) - 1) > .02: bad += 1; print(f"  {k:28s} cos {cos:.5f} size {nh/max(na,1e-30):.4f} norm {na:.2e}")
cos = tot[0] / (tot[1] * tot[2]) ** .5; print(f"whole gradient: cosine {cos:.6f}, size {(tot[2]/tot[1])**.5:.5f}; {bad} tensors off; torch {tt/B*1000:.1f} ms, ours {tf/B*1000:.2f} ms per decision"); sys.exit(int(bad > 0 or cos < .999))
