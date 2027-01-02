/** A network of its own travels as what differs from the common one (rete.py pack NET OUT BASE): the whole network again, or an error if it is not the one that was packed. */
export async function grow(base: Uint8Array, packed: Uint8Array, want?: string): Promise<Uint8Array> {
  const d = new Uint8Array(await new Response(new Blob([packed as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer()), h = d.length / 2; if (d.length !== base.length) throw new Error("rete di un'altra forma");
  const w = new Uint16Array(base.slice().buffer); for (let i = 0; i < h; i++) { const z = d[i]! | (d[h + i]! << 8); w[i] = w[i]! + ((z >>> 1) ^ -(z & 1)); } const out = new Uint8Array(w.buffer);
  if (want && globalThis.crypto?.subtle) { const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", out as BufferSource))].map((x) => x.toString(16).padStart(2, "0")).join(""); if (sum !== want) throw new Error("file della rete non valido"); } return out;
}
