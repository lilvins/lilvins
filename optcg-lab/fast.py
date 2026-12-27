"""fastnet/train.so from Python: the network and its gradient, spread over threads. Weights are one flat float32 array laid out as in scorer-model.json."""
import base64, ctypes, json, os, threading
import numpy as np
here = os.path.dirname(os.path.abspath(__file__)); P = ctypes.c_void_p; ptr = lambda a: a.ctypes.data_as(P) if a is not None else None
lin = lambda x: [f"{x}.w", f"{x}.b"]; mlp = lambda x: [*lin(x + ".layers.0"), *lin(x + ".layers.2")]
def order(layers):  # as ORDER in net.ts
    return ["card.weight", "zone.weight", "type.weight", "kind.weight", "norm.weight", "norm.bias", *sum(map(mlp, ["glob", "card_num", "option_num"]), []), *sum(map(lin, ["ptr1", "ptr2", "option_card", "searched_card", "pool"]), []), *mlp("policy"), *lin("policy_out"), *mlp("value"), *lin("value_out"),
        *sum([[f"{b}norm1.weight", f"{b}norm1.bias", f"{b}norm2.weight", f"{b}norm2.bias", *lin(b + "adaln"), *lin(b + "qkv"), *lin(b + "out"), *mlp(b + "ff")] for b in (f"blocks.{i}." for i in range(layers))], [])]
def aligned(n): a = np.zeros(n + 16, np.float32); k = (-a.ctypes.data % 64) // 4; return a[k:k + n]
class Pack:
    """scorer-model.json, read and written; the weights are in .w"""
    def __init__(s, path):
        s.p = json.load(open(path)); h = np.frombuffer(base64.b64decode(s.p.pop("data")), "<f2"); s.w = aligned(len(h)); s.w[:] = h; s.t = s.p["tensors"]
        sh = lambda k: s.t[k]["shape"][0]; c = s.p["config"]; s.widths = [sh(f"{k}.layers.0.w") for k in ("glob", "card_num", "option_num")]
        s.shapes = np.array([*s.widths, sh("card.weight"), c["layers"], c["heads"]], np.int32); s.offsets = np.array([s.t[k]["offset"] for k in order(c["layers"])], np.int32)
    def save(s, path): os.makedirs(os.path.dirname(path), exist_ok=True); tmp = path + ".part"; json.dump({**s.p, "data": base64.b64encode(s.w.astype("<f2").tobytes()).decode()}, open(tmp, "w")); os.replace(tmp, path)
    def at(s, name): t = s.t[name]; return slice(t["offset"], t["offset"] + int(np.prod(t["shape"])))
class Trainer:
    def __init__(s, pack, threads=4):
        s.lib = ctypes.CDLL(here + "/fastnet/train.so"); s.lib.net_new.restype = P; s.pack = pack; s.g = [aligned(len(pack.w)) for _ in range(threads)]
        s.nets = [P(s.lib.net_new(ptr(pack.w), ptr(g), ptr(pack.shapes), ptr(pack.offsets))) for g in s.g]; assert all(n.value for n in s.nets), "no AMX here"; s.refresh()
    def refresh(s): s.lib.net_refresh(s.nets[0], None); [s.lib.net_refresh(n, s.nets[0]) for n in s.nets[1:]]
    def grad(s, batches, coef):
        """batches: dicts of arrays (see COLS); returns the summed gradient and the statistics."""
        for g in s.g: g[:] = 0
        coef = np.array(coef, np.float32); stats = np.zeros((len(s.nets), 6)); todo = list(batches); lock = threading.Lock()
        def work(i):
            while True:
                with lock:
                    if not todo: return
                    b = todo.pop()
                s.lib.net_train(s.nets[i], len(b["nc"]), *[ptr(b[k]) for k in COLS], ptr(coef), ptr(stats[i]))
        ts = [threading.Thread(target=work, args=(i,)) for i in range(len(s.nets))]; [t.start() for t in ts]; [t.join() for t in ts]
        for g in s.g[1:]: s.g[0] += g
        return s.g[0], stats.sum(0)
    def eval(s, batches):
        out = [None] * len(batches); todo = list(enumerate(batches)); lock = threading.Lock()
        def work(i):
            while True:
                with lock:
                    if not todo: return
                    j, b = todo.pop()
                l, v = np.zeros(int(b["no"].sum()), np.float32), np.zeros(len(b["nc"]), np.float32); s.lib.net_eval(s.nets[i], len(b["nc"]), *[ptr(b[k]) for k in COLS[:7]], ptr(l), ptr(v)); out[j] = (l, v)
        ts = [threading.Thread(target=work, args=(i,)) for i in range(len(s.nets))]; [t.start() for t in ts]; [t.join() for t in ts]; return out
COLS = ["glob", "nc", "ci", "cn", "no", "oi", "on", "pick", "old", "adv", "ret", "wp", "wv", "wt", "teach"]
