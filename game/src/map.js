// The branching map: 3 acts, each a chart of rooms shown in full before
// you commit. Every route is a visible trade-off — an elite for a relic,
// a shop you cannot quite afford, a rest before the boss. Generated from
// the run seed, solvable by construction: every node reaches the boss.
'use strict';
const NODE_ICONS = { battle: '⚔️', elite: '💀', event: '❓', shop: '🛒', rest: '🔥', treasure: '💎', boss: '👁️' };
const NODE_LABELS = { battle: 'Battle', elite: 'ELITE', event: 'Event', shop: 'Shop', rest: 'Rest', treasure: 'Treasure', boss: 'BOSS' };
function generateActMap(rng, act) {
  const rows = 8;
  const nodes = [];
  const byRow = [];
  for (let row = 0; row < rows; row++) {
    const count = row === 0 ? 3 : rng.range(2, 4);
    const rowNodes = [];
    for (let col = 0; col < count; col++) {
      const node = {
        id: `a${act}r${row}c${col}`, act, row, col,
        x: count === 1 ? 0.5 : 0.16 + (0.68 * col) / (count - 1) + rng.range(-3, 3) / 100,
        y: row / rows, type: 'battle', edges: [], done: false,
      };
      rowNodes.push(node); nodes.push(node);
    }
    byRow.push(rowNodes);
  }
  const boss = { id: `a${act}boss`, act, row: rows, col: 0, x: 0.5, y: 1, type: 'boss', edges: [], done: false };
  nodes.push(boss); byRow.push([boss]);
  // Edges: each node links to the 1-2 nearest nodes on the next row.
  for (let row = 0; row < rows; row++) {
    const next = byRow[row + 1];
    for (const node of byRow[row]) {
      const sorted = next.slice().sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.edges = sorted.slice(0, next.length > 1 && rng.chance(0.55) ? 2 : 1).map((n) => n.id);
    }
    // No orphan rooms: every next-row node gets at least one incoming edge.
    for (const target of next) {
      if (!byRow[row].some((n) => n.edges.includes(target.id))) {
        const nearest = byRow[row].slice().sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.edges.push(target.id);
      }
    }
  }
  assignNodeTypes(rng, byRow, rows);
  return { act, nodes, byRow, bossId: boss.id };
}
function assignNodeTypes(rng, byRow, rows) {
  const flat = byRow.slice(1, rows).flat();
  const shuffled = rng.shuffle(flat);
  const forced = ['elite', 'elite', 'shop', 'shop', 'rest', 'rest', 'event', 'event', 'treasure'];
  forced.forEach((type, i) => { if (shuffled[i]) shuffled[i].type = type; });
  for (const node of flat) {
    if (node.type !== 'battle') continue;
    const roll = rng.next();
    node.type = roll < 0.52 ? 'battle' : roll < 0.68 ? 'event' : roll < 0.8 ? 'elite'
      : roll < 0.9 ? 'shop' : 'rest';
  }
  // The row before the boss always offers a rest: the classic fork.
  const preBoss = byRow[rows - 1];
  if (!preBoss.some((n) => n.type === 'rest')) preBoss[0].type = 'rest';
  for (const node of byRow[0]) node.type = 'battle';
}
function generateRunMaps(seed) {
  const rng = makeRng(seed, 0x4d4150);
  return [generateActMap(rng, 1), generateActMap(rng, 2), generateActMap(rng, 3)];
}
function nodeById(map, id) { return map.nodes.find((n) => n.id === id); }
function reachableNodes(map, currentId) {
  if (!currentId) return map.byRow[0];
  const current = nodeById(map, currentId);
  return current ? current.edges.map((id) => nodeById(map, id)) : [];
}
