// The same two consensus lists as optcg-engine/src/cards.rs.
export const LISTS: Record<string, { leader: string; cards: Record<string, number> }> = {
  ROCKS: { leader: "OP17-039", cards: { "OP17-118": 4, "OP17-048": 4, "OP17-040": 4, "OP17-049": 4, "OP17-046": 4, "OP17-042": 3, "OP17-044": 2, "OP17-054": 4, "OP17-052": 4, "OP17-045": 4, "OP17-050": 2, "OP08-051": 3, "OP17-055": 4, "OP17-056": 4 } },
  BUGGY: { leader: "OP09-042", cards: { "OP09-051": 3, "EB05-021": 4, "ST25-003": 4, "OP09-048": 4, "OP16-051": 3, "OP16-056": 4, "ST25-005": 4, "ST25-002": 4, "OP18-051": 3, "OP18-047": 3, "OP09-056": 4, "OP09-057": 4, "OP18-059": 3, "OP16-058": 2, "OP17-054": 1 } },
};
