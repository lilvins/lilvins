"""open-optcg's CompactScorer (MIT) in PyTorch: reads and writes the same scorer-model.json, so what is trained here plays through net.ts."""
import base64, json, sys
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F

class Mlp(nn.Module):
    def __init__(s, a, m, b): super().__init__(); s.a, s.b = nn.Linear(a, m), nn.Linear(m, b)
    def forward(s, x): return s.b(F.gelu(s.a(x)))
class Block(nn.Module):
    def __init__(s, d, h):
        super().__init__(); s.h = h; s.adaln, s.qkv, s.out = nn.Linear(2 * d, 4 * d), nn.Linear(d, 3 * d), nn.Linear(d, d); s.ff = Mlp(d, 4 * d, d); s.norm1, s.norm2 = nn.LayerNorm(d), nn.LayerNorm(d)
    def forward(s, x, mask, cond):
        B, T, d = x.shape; s1, m1, s2, m2 = s.adaln(cond)[:, None].chunk(4, -1)
        q, k, v = s.qkv(s.norm1(x) * (m1 + 1) + s1).view(B, T, 3, s.h, d // s.h).permute(2, 0, 3, 1, 4)
        x = x + s.out(F.scaled_dot_product_attention(q, k, v, attn_mask=mask).transpose(1, 2).reshape(B, T, d))
        return x + s.ff(s.norm2(x) * (m2 + 1) + s2)
class Scorer(nn.Module):
    POOLED = (16, 17)
    def __init__(s, cfg, G, CN, ON, cards, zones, types, kinds):
        super().__init__(); d = cfg["d"]; s.cfg = cfg
        s.card, s.zone, s.what, s.kind = nn.Embedding(cards, d), nn.Embedding(zones, d), nn.Embedding(types, d), nn.Embedding(kinds, d)
        s.glob, s.card_num, s.option_num = Mlp(G, d, d), Mlp(CN, d, d), Mlp(ON, d, d)
        s.ptr1, s.ptr2, s.option_card, s.searched_card, s.pool = (nn.Linear(d, d) for _ in range(5))
        s.blocks = nn.ModuleList(Block(d, cfg["heads"]) for _ in range(cfg["layers"])); s.norm = nn.LayerNorm(d)
        s.policy, s.value = Mlp(d, d, d), Mlp(d, d, d); s.policy_out, s.value_out = nn.Linear(d, 1), nn.Linear(d, 1)
    def body(s, b):
        """b: glob, card_id, card_zone (-1 none), card_num, seq (-1 none), opt_i (type -1 none), opt_num. Returns every token after the blocks and where the options start."""
        zone, ids, oi = b["card_zone"], b["card_id"], b["opt_i"]; names = s.look(ids)
        cards = (s.card_num(b["card_num"]) + names + s.zone(zone.clamp(min=0))) * (zone >= 0)[..., None]
        pt = lambda p: torch.gather(cards, 1, p.clamp(min=0)[..., None].expand(-1, -1, cards.shape[-1])) * (p >= 0)[..., None]
        only = lambda lin, r: lin(s.look(r)) * (r >= 0)[..., None]
        opts = s.what(oi[..., 0].clamp(min=0)) + s.kind(oi[..., 1].clamp(min=0)) + s.option_num(b["opt_num"]) + s.ptr1(pt(oi[..., 2])) + s.ptr2(pt(oi[..., 3])) + only(s.option_card, oi[..., 4]) + only(s.searched_card, oi[..., 5])
        ms = [(zone == z) for z in s.POOLED]; pools = [s.pool((cards * m[..., None]).sum(1, keepdim=True)) for m in ms]
        x = torch.cat([s.glob(b["glob"])[:, None], *pools, pt(b["seq"]), opts], 1)
        mask = torch.cat([torch.ones_like(zone[:, :1], dtype=torch.bool), *[m.any(1, keepdim=True) for m in ms], b["seq"] >= 0, oi[..., 0] >= 0], 1)
        lead = [(names * (zone == z)[..., None]).sum(1) for z in (0, 4)]; cond = torch.cat(lead, -1)
        for l in s.blocks: x = l(x, mask[:, None, None], cond)
        return s.norm(x), x.shape[1] - oi.shape[1]
    def look(s, r): return s.card(torch.where(r < 0, s.card.num_embeddings - 1, r))
    def forward(s, b):
        x, at = s.body(b); logits = s.policy_out(s.policy(x[:, at:])).squeeze(-1).float()
        return logits.masked_fill(b["opt_i"][..., 0] < 0, -1e9), torch.tanh(s.value_out(s.value(x[:, 0])).squeeze(-1).float())

def theirs(name):
    """Our parameter name -> theirs, and whether the matrix is turned (they store input x output)."""
    p = name.split("."); w = {"weight": "w", "bias": "b"}[p[-1]]
    if p[0] == "what": return "type.weight", False
    if p[0] in ("card", "zone", "kind") or p[-2].startswith("norm"): return name, False
    if p[-2] in ("a", "b"): p[-2] = "layers.0" if p[-2] == "a" else "layers.2"
    return ".".join([*p[:-1], w]), w == "w"
def load(path):
    pack = json.load(open(path)); half = np.frombuffer(base64.b64decode(pack["data"]), dtype="<f2"); T = pack["tensors"]
    get = lambda k: half[T[k]["offset"]:T[k]["offset"] + int(np.prod(T[k]["shape"]))].reshape(T[k]["shape"]).astype(np.float32); sh = lambda k: T[k]["shape"][0]
    m = Scorer(pack["config"], sh("glob.layers.0.w"), sh("card_num.layers.0.w"), sh("option_num.layers.0.w"), sh("card.weight"), sh("zone.weight"), sh("type.weight"), sh("kind.weight"))
    with torch.no_grad():
        for n, p in m.named_parameters(): k, t = theirs(n); a = get(k); p.copy_(torch.from_numpy((a.T if t else a).copy()))
    assert {theirs(n)[0] for n, _ in m.named_parameters()} == set(T), set(T) ^ {theirs(n)[0] for n, _ in m.named_parameters()}
    m.pack = {k: v for k, v in pack.items() if k not in ("data", "tensors")}; return m
def save(m, path):
    T, out, at = {}, [], 0
    for n, p in sorted(m.named_parameters(), key=lambda x: theirs(x[0])[0]):
        k, t = theirs(n); a = p.detach().float().numpy(); a = np.ascontiguousarray(a.T if t else a).astype("<f2"); T[k] = {"shape": list(a.shape), "offset": at}; at += a.size; out.append(a.tobytes())
    json.dump({**m.pack, "tensors": T, "data": base64.b64encode(b"".join(out)).decode()}, open(path, "w"))
