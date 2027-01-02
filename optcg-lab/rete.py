#!/usr/bin/env python3
"""rete.py: a network passed between chats, and read by the sparring page, through the private site, in pieces small enough to download. Never in the repository.
  rete.py pack NET_DIR OUT [BASE]          OUT/net.json and OUT/0.bin, 1.bin ...: publish them under nets/NAME/ of the site, touching nothing else. With BASE (the folder of network G, the one in weights/ of the site) only what differs from it is written: 11 MB and not 18
  rete.py unpack DOWNLOADS NET_DIR [BASE]  puts the pieces back, whatever the names of the downloaded files, and checks that the weights are the same. BASE only for the networks packed with one"""
import base64, hashlib, json, os, sys, zlib
MOST = 4_000_000; sha = lambda b: hashlib.sha256(b).hexdigest(); read = lambda p: open(p, "rb").read(); weights = lambda net: base64.b64decode(json.loads(read(net + "/scorer-model.json"))["data"])
def less(w, g): # the numbers are two bytes each: the difference as a small number (0, -1, 1, -2 ...), all the low bytes before all the high ones. page/grow.ts turns it back
    import numpy as np
    d = (np.frombuffer(w, "<u2") - np.frombuffer(g, "<u2")).astype(np.int16); z = ((d.astype(np.int32) << 1) ^ (d >> 15)).astype("<u2").view(np.uint8); return zlib.compress(z[::2].tobytes() + z[1::2].tobytes(), 9)
def more(b, g):
    import numpy as np
    b = np.frombuffer(zlib.decompress(b), np.uint8); h = len(b) // 2; z = b[:h].astype(np.uint16) | b[h:].astype(np.uint16) << 8; return (np.frombuffer(g, "<u2") + ((z >> 1) ^ (0 - (z & 1)).astype(np.uint16))).astype("<u2").tobytes()
def pack(net, out, base=None):
    os.makedirs(out, exist_ok=True); m = json.loads(read(net + "/scorer-model.json")); w = b = base64.b64decode(m.pop("data")); extra = {}
    if base: g = weights(base); assert len(g) == len(w), "another shape: pack it without BASE"; b = less(w, g); assert more(b, g) == w; extra = {"from": sha(g), "size": len(b)}
    parts = [b[i:i + MOST] for i in range(0, len(b), MOST)]
    for i, x in enumerate(parts): open(f"{out}/{i}.bin", "wb").write(x)
    json.dump({"rete": 1, "model": m, "hands": json.loads(read(net + "/hands.json")), "parts": [sha(x) for x in parts], "sha": sha(w), **extra}, open(out + "/net.json", "w"), separators=(",", ":")); print(len(parts), "pieces,", round(len(b) / 1e6, 1), "MB, weights", sha(w)[:16])
def unpack(down, net, base=None):
    got = {sha(b): b for b in (read(os.path.join(r, f)) for r, _, fs in os.walk(down) for f in fs)}; h = [j for b in got.values() if b[:9] == b'{"rete":1' for j in [json.loads(b)]]; assert len(h) == 1, f"{len(h)} net.json among the files"
    h = h[0]; assert all(p in got for p in h["parts"]), "pieces missing"; w = b"".join(got[p] for p in h["parts"])
    if "from" in h: base or sys.exit(f"only the difference from network {h['from'][:16]} is here: give its folder as BASE"); g = weights(base); assert sha(g) == h["from"], "BASE is another network"; w = more(w, g)
    assert sha(w) == h["sha"]; os.makedirs(net, exist_ok=True)
    json.dump({**h["model"], "data": base64.b64encode(w).decode()}, open(net + "/scorer-model.json", "w")); json.dump(h["hands"], open(net + "/hands.json", "w")); print("ready, weights", h["sha"][:16])
if __name__ == "__main__":
    if len(sys.argv) not in (4, 5) or sys.argv[1] not in ("pack", "unpack"): sys.exit(__doc__)
    globals()[sys.argv[1]](*sys.argv[2:])
