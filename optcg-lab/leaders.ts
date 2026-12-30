// Every leader of the Standard pool that can be played. The ten of META come first: they are the ones the bot was trained and measured on.
import { LEADERS, META } from "./meta.js"; import { FIELD } from "./imagine.js";
export { BUILT } from "./built.js";
export const ALL: string[] = [...LEADERS, ...Object.keys(FIELD).filter((l) => !LEADERS.includes(l))];
export const usual = (l: string): Record<string, number> => META[l]?.list ?? FIELD[l]![0]![1];
