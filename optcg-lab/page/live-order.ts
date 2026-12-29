// The Swiss table: points, then the points of the opponents met. Shared by live.ts, which checks it against the cup, and by the page.
export interface Played { a: string; b: string; won: number }
export function orderOf(ids: string[], ms: Played[]) {
  const pts = new Map(ids.map((x) => [x, 0])), foes = new Map(ids.map((x) => [x, [] as string[]])); for (const m of ms) { const w = m.won ? m.b : m.a; pts.set(w, pts.get(w)! + 1); foes.get(m.a)!.push(m.b); foes.get(m.b)!.push(m.a); }
  const rows = ids.map((id) => ({ id, pts: pts.get(id)!, n: foes.get(id)!.length, help: foes.get(id)!.reduce((q, y) => q + pts.get(y)!, 0) })); return rows.sort((x, y) => y.pts - x.pts || y.help - x.help);
}
