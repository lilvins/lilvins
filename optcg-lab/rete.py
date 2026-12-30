#!/usr/bin/env python3
"""rete.py: a network that is only being tried, passed between chats through the private site as W is, in pieces small enough to download. Never in the repository.
  rete.py pack NET_DIR OUT          OUT/net.json and OUT/0.bin, 1.bin ...: publish them under nets/NAME/ of the site, touching nothing else
  rete.py unpack DOWNLOADS NET_DIR  puts the pieces back, whatever the names of the downloaded files, and checks that the weights are the same"""
import base64, hashlib, json, os, sys
MOST = 4_000_000; sha = lambda b: hashlib.sha256(b).hexdigest(); read = lambda p: open(p, "rb").read()
def pack(net, out):
    os.makedirs(out, exist_ok=True); m = json.loads(read(net + "/scorer-model.json")); w = base64.b64decode(m.pop("data")); parts = [w[i:i + MOST] for i in range(0, len(w), MOST)]
    for i, b in enumerate(parts): open(f"{out}/{i}.bin", "wb").write(b)
    json.dump({"rete": 1, "model": m, "hands": json.loads(read(net + "/hands.json")), "parts": [sha(b) for b in parts], "sha": sha(w)}, open(out + "/net.json", "w"), separators=(",", ":")); print(len(parts), "pieces, weights", sha(w)[:16])
def unpack(down, net):
    got = {sha(b): b for b in (read(os.path.join(r, f)) for r, _, fs in os.walk(down) for f in fs)}; h = [j for b in got.values() if b[:9] == b'{"rete":1' for j in [json.loads(b)]]; assert len(h) == 1, f"{len(h)} net.json among the files"
    h = h[0]; assert all(p in got for p in h["parts"]), "pieces missing"; w = b"".join(got[p] for p in h["parts"]); assert sha(w) == h["sha"]; os.makedirs(net, exist_ok=True)
    json.dump({**h["model"], "data": base64.b64encode(w).decode()}, open(net + "/scorer-model.json", "w")); json.dump(h["hands"], open(net + "/hands.json", "w")); print("ready, weights", h["sha"][:16])
if __name__ == "__main__":
    if len(sys.argv) != 4 or sys.argv[1] not in ("pack", "unpack"): sys.exit(__doc__)
    globals()[sys.argv[1]](*sys.argv[2:])
