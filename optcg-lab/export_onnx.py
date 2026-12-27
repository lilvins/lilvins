"""Rebuilds open-optcg's CompactScorer (scorer-model.json, MIT) as a padded-batch ONNX graph.

usage: python3 export_onnx.py scorer-model.json out.onnx
Inputs per batch: glob, card_id, card_zone, card_num, seq, opt_i (type, kind, ptr1, ptr2, card, searched), opt_num.
Absent cards have card_zone -1, absent options have opt_i[..., 0] = -1.
seq holds the positions of the cards that are tokens of their own (-1 = none): the unseen cards are summed into one token each and stay out of the blocks.
"""
import base64, json, sys
import numpy as np, onnx
from onnx import helper as h, numpy_helper as nh, TensorProto as T

POOLED = json.loads(sys.argv[3]) if len(sys.argv) > 3 else None
pack = json.load(open(sys.argv[1])); cfg = pack["config"]
half = np.frombuffer(base64.b64decode(pack["data"]), dtype="<f2")
W = {k: half[t["offset"]:t["offset"] + int(np.prod(t["shape"]))].reshape(t["shape"]).astype(np.float32) for k, t in pack["tensors"].items()}
assert cfg["leaderAdaln"] and cfg["oppLeaderAdaln"] and "pool.w" in W and POOLED, "unsupported pack"
d, H = cfg["d"], cfg["heads"]
nodes, inits, n = [], [], 0

def const(a, dtype=None):
    global n; n += 1; name = f"c{n}"; inits.append(nh.from_array(np.asarray(a, dtype=dtype), name)); return name
for k, v in W.items(): inits.append(nh.from_array(v, k))
def op(t, *a, **kw):
    global n; n += 1; name = f"n{n}"; nodes.append(h.make_node(t, list(a), [name], **kw)); return name
I = lambda *v: const(list(v), np.int64)
F = lambda v: const(v, np.float32)
add, mul = lambda a, b: op("Add", a, b), lambda a, b: op("Mul", a, b)
lin = lambda name, x: add(op("MatMul", x, name + ".w"), name + ".b")
gelu = lambda x: mul(mul(x, F(0.5)), add(F(1), op("Erf", mul(x, F(1 / np.sqrt(2))))))
def mlp(name, x): return gelu_lin(name, x)
def gelu_lin(name, x): return lin(name + ".layers.2", gelu(lin(name + ".layers.0", x)))
fl = lambda x: op("Cast", x, to=T.FLOAT)
un = lambda x, ax: op("Unsqueeze", x, I(ax))
norm = lambda name, x: op("LayerNormalization", x, name + ".weight", name + ".bias", axis=-1, epsilon=1e-5)
relu0 = lambda x: op("Max", x, I(0))
def table(row):  # -1 means "unknown card": the last row of the table
    return op("Gather", "card.weight", op("Where", op("Less", row, I(0)), I(cfg["cards"]), row))

optc = [op("Gather", "opt_i", const(i, np.int64), axis=2) for i in range(6)]
present = op("GreaterOrEqual", "card_zone", I(0)); pf = un(fl(present), 2)
names = table("card_id")
cards = mul(add(add(mlp("card_num", "card_num"), names), op("Gather", "zone.weight", relu0("card_zone"))), pf)
glob = un(mlp("glob", "glob"), 1)

def point(ptr):
    has = un(fl(op("GreaterOrEqual", ptr, I(0))), 2)
    ix = op("Expand", un(relu0(ptr), 2), op("Concat", op("Shape", ptr), I(d), axis=0))
    return mul(op("GatherElements", cards, ix, axis=1), has)
only = lambda x, row: mul(x, un(fl(op("GreaterOrEqual", row, I(0))), 2))
options = add(op("Gather", "type.weight", relu0(optc[0])), op("Gather", "kind.weight", relu0(optc[1])))
options = add(options, mlp("option_num", "opt_num"))
options = add(options, add(lin("ptr1", point(optc[2])), lin("ptr2", point(optc[3]))))
options = add(options, add(only(lin("option_card", table(optc[4])), optc[4]), only(lin("searched_card", table(optc[5])), optc[5])))

pool_tok, pool_mask = [], []
for z in POOLED:
    m = fl(op("Equal", "card_zone", I(z)))
    pool_tok.append(lin("pool", op("ReduceSum", mul(cards, un(m, 2)), I(1), keepdims=1)))
    pool_mask.append(op("ReduceMax", m, I(1), keepdims=1))
own = op("Shape", "seq"); seq_ix = op("Expand", un(relu0("seq"), 2), op("Concat", own, I(d), axis=0))
card_mask = fl(op("GreaterOrEqual", "seq", I(0))); tokens = mul(op("GatherElements", cards, seq_ix, axis=1), un(card_mask, 2))
opt_mask = fl(op("GreaterOrEqual", optc[0], I(0)))
g_mask = op("Slice", op("Add", mul(op("Slice", "glob", I(0), I(1), I(1)), F(0)), F(1)), I(0), I(1), I(1))
x = op("Concat", glob, *pool_tok, tokens, options, axis=1)
mask = op("Concat", g_mask, *pool_mask, card_mask, opt_mask, axis=1)
bias = mul(op("Sub", F(1), un(un(mask, 1), 1)), F(-1e9))  # B,1,1,T

lead = lambda z: op("ReduceSum", mul(names, un(fl(op("Equal", "card_zone", I(z))), 2)), I(1), keepdims=1)
cond = op("Concat", lead(0), lead(4), axis=2)
shape = op("Concat", op("Shape", x, start=0, end=2), I(H, d // H), axis=0)
for l in range(cfg["layers"]):
    p = f"blocks.{l}."
    s1, m1, s2, m2 = [f"{p}ad{i}" for i in range(4)]
    nodes.append(h.make_node("Split", [lin(p + "adaln", cond)], [s1, m1, s2, m2], axis=2, num_outputs=4))
    mod = lambda y, s, m: add(mul(y, add(m, F(1))), s)
    q, k, v = [f"{p}{c}" for c in "qkv"]
    nodes.append(h.make_node("Split", [lin(p + "qkv", mod(norm(p + "norm1", x), s1, m1))], [q, k, v], axis=2, num_outputs=3))
    hd = lambda y, perm: op("Transpose", op("Reshape", y, shape), perm=perm)
    att = op("Softmax", add(mul(op("MatMul", hd(q, [0, 2, 1, 3]), hd(k, [0, 2, 3, 1])), F(1 / np.sqrt(d // H))), bias), axis=-1)
    y = op("Reshape", op("Transpose", op("MatMul", att, hd(v, [0, 2, 1, 3])), perm=[0, 2, 1, 3]), I(0, 0, d))
    x = add(x, lin(p + "out", y))
    x = add(x, gelu_lin(p + "ff", mod(norm(p + "norm2", x), s2, m2)))
x = norm("norm", x)
g = op("Gather", x, const(0, np.int64), axis=1)
k = op("Shape", optc[0], start=1, end=2)
opts = op("Slice", x, op("Neg", k), I(2**31), I(1))
value = op("Tanh", op("Squeeze", lin("value_out", gelu_lin("value", g)), I(1)))
logits = op("Squeeze", lin("policy_out", gelu_lin("policy", opts)), I(2))
nodes += [h.make_node("Identity", [value], ["value"]), h.make_node("Identity", [logits], ["logits"])]
inp = lambda name, t, s: h.make_tensor_value_info(name, t, s)
G, CN, ON = W["glob.layers.0.w"].shape[0], W["card_num.layers.0.w"].shape[0], W["option_num.layers.0.w"].shape[0]
graph = h.make_graph(nodes, "compact", [inp("glob", T.FLOAT, ["B", G]), inp("card_id", T.INT64, ["B", "C"]), inp("card_zone", T.INT64, ["B", "C"]),
    inp("card_num", T.FLOAT, ["B", "C", CN]), inp("seq", T.INT64, ["B", "S"]), inp("opt_i", T.INT64, ["B", "K", 6]), inp("opt_num", T.FLOAT, ["B", "K", ON])],
    [inp("logits", T.FLOAT, ["B", "K"]), inp("value", T.FLOAT, ["B"])], inits)
m = h.make_model(graph, opset_imports=[h.make_opsetid("", 18)], ir_version=9)
onnx.checker.check_model(m); onnx.save(m, sys.argv[2]); print("saved", sys.argv[2], cfg)
