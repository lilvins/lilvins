// A card drawn from its numbers: cost, power, Counter, name, type, and the effect text when the reader brings it. Stands in for the picture.
import { requireKnownCard } from "@one-piece-sim/cards";
const TINT: Record<string, [string, string]> = { Red: ["#8f2f2c", "#2a1312"], Green: ["#2f6f49", "#10231a"], Blue: ["#2b5f91", "#101e2c"], Purple: ["#6a4390", "#1f152b"], Black: ["#4a4f58", "#15171a"], Yellow: ["#8d7422", "#282110"] };
const esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Rough width of a text in ems, wide enough for any plain sans. */
const wide = (x: string) => [...x].reduce((a, c) => a + (/[ilI.,:;'!|()[\]]/.test(c) ? 0.3 : /[MWmw@—−]/.test(c) ? 0.86 : /[A-Z0-9+]/.test(c) ? 0.63 : c === " " ? 0.27 : 0.53), 0);
type Word = { t: string; key: boolean };
function lines(text: string, size: number, room: number): Word[][] {
  const out: Word[][] = [];
  for (const part of text.split("\n")) {
    let row: Word[] = [], used = 0; const words = part.split(/(\[[^\]]+\])/).flatMap((x) => (x[0] === "[" ? [{ t: x, key: true }] : x.split(/\s+/).filter(Boolean).map((t) => ({ t, key: false }))));
    for (const w of words) { const n = (wide(w.t) + 0.3) * size; if (used + n > room && row.length) { out.push(row); row = []; used = 0; } row.push(w); used += n; } if (row.length) out.push(row);
  }
  return out;
}
export function proxy(id: string, text?: { effect: string; trigger: string }): string {
  const c = requireKnownCard(id) as any, [a, b] = [TINT[c.colors?.[0]] ?? ["#5d6b80", "#15181d"], TINT[c.colors?.[1] ?? c.colors?.[0]] ?? ["#5d6b80", "#15181d"]], lead = c.category === "leader", body = [text?.effect, text?.trigger].filter((x) => x && x !== "-").join("\n");
  let big = 58; while (lines(c.name, big, 450).length > 2 && big > 30) big -= 2; const name = lines(c.name, big, 450).slice(0, 2), top = 178 + name.length * big, kind = (c.types ?? []).join(" / "), room = 700 - 28 - (top + 62);
  let size = 27, rows = lines(body, size, 452); while (rows.length * size * 1.24 > room && size > 13) rows = lines(body, (size -= 0.5), 452);
  const say = (row: Word[], y: number, s: number, fill: string) => `<text x="24" y="${y.toFixed(1)}" font-size="${s}" fill="${fill}">${row.map((w) => (w.key ? `<tspan font-weight="700" fill="#ffd98a">${esc(w.t)}</tspan>` : esc(w.t))).join(" ").replace(/<\/tspan> (?=[.,:;)])/g, "</tspan>")}</text>`;
  const label = (x: number, y: number, t: string, anchor = "start") => `<text x="${x}" y="${y}" font-size="19" letter-spacing="2" fill="#fff" fill-opacity=".62" text-anchor="${anchor}">${t}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 700" width="500" height="700" font-family="system-ui,Segoe UI,Roboto,Helvetica,Arial,sans-serif"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset=".35" stop-color="${a[0]}"/><stop offset=".65" stop-color="${b[0]}"/></linearGradient></defs>
<rect width="500" height="700" fill="${a[1]}"/><rect width="500" height="${top + 6}" fill="url(#g)"/>
<text x="24" y="112" font-size="112" font-weight="800" fill="#fff">${(lead ? c.life : undefined) ?? c.cost ?? ""}</text>${label(26, 142, lead ? "LIFE" : "COST")}
${c.power === null || c.power === undefined ? `<text x="476" y="84" font-size="46" font-weight="700" fill="#fff" text-anchor="end">${esc(String(c.category).toUpperCase())}</text>` : `<text x="476" y="92" font-size="84" font-weight="800" fill="#fff" text-anchor="end">${c.power}</text>`}${c.counter ? `<text x="476" y="142" font-size="38" font-weight="700" fill="#ffd98a" text-anchor="end">Counter +${c.counter}</text>` : ""}
${name.map((r, i) => `<text x="24" y="${178 + (i + 0.72) * big}" font-size="${big}" font-weight="800" fill="#fff">${esc(r.map((w) => w.t).join(" "))}</text>`).join("")}
<text x="24" y="${top + 38}" font-size="${Math.min(22, 450 / Math.max(1, wide(kind + id) + 1.5))}" fill="#fff" fill-opacity=".62">${esc(kind)}</text><text x="476" y="${top + 38}" font-size="19" fill="#fff" fill-opacity=".62" text-anchor="end">${id}</text>
${rows.map((r, i) => say(r, top + 62 + (i + 0.9) * size * 1.24, size, "#f2efe8")).join("")}</svg>`;
  return `data:image/svg+xml;base64,${btoa(String.fromCharCode(...new TextEncoder().encode(svg)))}`;
}
