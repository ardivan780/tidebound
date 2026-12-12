// 18 named foes: 12 regular, 3 elites, 3 act bosses.
// Every foe telegraphs its next move with the exact number — combat is a
// solvable puzzle, never a coin flip. Patterns are deterministic cycles;
// bosses change pattern (and summon help) at half health, telegraphed too.
// Move kinds: atk (v damage x h hits), block, buff (+Strength), hex
// (Weak/Exposed on you), summon, mend (heal self), tide (attack that
// grows at High Tide — the number shown already includes the tide).
'use strict';
const FOES = [
  // ---- Act 1: The Flooded Steps ----
  { id: 'eel', n: 'Gutter Eel', i: '🐍', act: 1, hp: 30, sub: 'it bites in pairs',
    moves: [{ k: 'atk', v: 4, h: 2 }, { k: 'atk', v: 7 }, { k: 'block', v: 6 }] },
  { id: 'crab', n: 'Ledger Crab', i: '🦀', act: 1, hp: 38, sub: 'armoured accountant',
    moves: [{ k: 'block', v: 9 }, { k: 'atk', v: 8 }, { k: 'atk', v: 5, h: 2 }] },
  { id: 'gull', n: 'Drowned Gull', i: '🕊️', act: 1, hp: 26, sub: 'it remembers the sky',
    moves: [{ k: 'atk', v: 6 }, { k: 'hex', wk: 1 }, { k: 'atk', v: 9 }] },
  { id: 'urchin', n: 'Penitent Urchin', i: '🦔', act: 1, hp: 34, sub: 'every spine a confession',
    moves: [{ k: 'buff', v: 2 }, { k: 'atk', v: 6 }, { k: 'atk', v: 6 }] },
  // ---- Act 2: The Sunken Arcade ----
  { id: 'wraith', n: 'Salt Wraith', i: '👻', act: 2, hp: 46, sub: 'weakens, then strikes',
    moves: [{ k: 'hex', wk: 2 }, { k: 'atk', v: 11 }, { k: 'atk', v: 7, h: 2 }] },
  { id: 'bell', n: 'Drowned Bell', i: '🔔', act: 2, hp: 58, sub: 'it tolls for the tide',
    moves: [{ k: 'buff', v: 3 }, { k: 'atk', v: 9 }, { k: 'atk', v: 16 }] },
  { id: 'tidecaller', n: 'Tidecaller', i: '🧜', act: 2, hp: 48, sub: 'stronger at High Tide',
    moves: [{ k: 'tide', v: 8 }, { k: 'block', v: 10 }, { k: 'tide', v: 8 }] },
  { id: 'angler', n: 'Lantern Angler', i: '🐡', act: 2, hp: 52, sub: 'the light is a lie',
    moves: [{ k: 'hex', exp: 2 }, { k: 'atk', v: 12 }, { k: 'mend', v: 8 }] },
  // ---- Act 3: The Deep Archive ----
  { id: 'archivist', n: 'Pale Archivist', i: '🦉', act: 3, hp: 66, sub: 'it files your name away',
    moves: [{ k: 'hex', wk: 1, exp: 1 }, { k: 'atk', v: 13 }, { k: 'atk', v: 8, h: 2 }] },
  { id: 'leviathan', n: 'Glass Leviathan', i: '🐋', act: 3, hp: 84, sub: 'a cathedral that swims',
    moves: [{ k: 'atk', v: 15 }, { k: 'block', v: 14 }, { k: 'atk', v: 9, h: 2 }] },
  { id: 'chorister', n: 'Hollow Chorister', i: '🎭', act: 3, hp: 60, sub: 'it sings your deck back',
    moves: [{ k: 'summon', who: 'eel' }, { k: 'atk', v: 11 }, { k: 'buff', v: 2 }] },
  { id: 'squid', n: 'Ink Squid', i: '🦑', act: 3, hp: 62, sub: 'ten arms, all signatures',
    moves: [{ k: 'atk', v: 4, h: 3 }, { k: 'hex', wk: 2 }, { k: 'atk', v: 14 }] },
  // ---- Elites: harder, guaranteed relic ----
  { id: 'harbormaster', n: 'ELITE · Harbormaster', i: '⚓', act: 1, hp: 72, elite: 1, sub: 'no ship leaves unpaid',
    moves: [{ k: 'atk', v: 10 }, { k: 'buff', v: 2 }, { k: 'atk', v: 7, h: 2 }, { k: 'block', v: 12 }] },
  { id: 'widow', n: 'ELITE · Widow of Wrecks', i: '🕷️', act: 2, hp: 92, elite: 1, sub: 'she collects figureheads',
    moves: [{ k: 'hex', exp: 2 }, { k: 'atk', v: 14 }, { k: 'summon', who: 'urchin' }, { k: 'atk', v: 9, h: 2 }] },
  { id: 'judge', n: 'ELITE · The Tide Judge', i: '⚖️', act: 3, hp: 118, elite: 1, sub: 'the verdict is drowning',
    moves: [{ k: 'tide', v: 12 }, { k: 'buff', v: 3 }, { k: 'atk', v: 18 }, { k: 'block', v: 16 }] },
  // ---- Bosses: multi-phase, previewed at run start ----
  { id: 'choir', n: 'BOSS · The Sunken Choir', i: '🎼', act: 1, hp: 110, boss: 1, sub: 'Act I — it harmonises with the water',
    moves: [{ k: 'atk', v: 10 }, { k: 'buff', v: 2 }, { k: 'atk', v: 7, h: 2 }],
    phase2: [{ k: 'summon', who: 'gull' }, { k: 'atk', v: 13 }, { k: 'atk', v: 8, h: 2 }] },
  { id: 'mirror', n: 'BOSS · The Drowned Cartographer', i: '🗺️', act: 2, hp: 150, boss: 1, sub: 'Act II — she charts you back',
    moves: [{ k: 'tide', v: 11 }, { k: 'block', v: 14 }, { k: 'atk', v: 15 }],
    phase2: [{ k: 'summon', who: 'wraith' }, { k: 'tide', v: 13 }, { k: 'atk', v: 10, h: 2 }] },
  { id: 'maw', n: 'BOSS · The Maw of the Deep', i: '🌌', act: 3, hp: 205, boss: 1, sub: 'Act III — the tower’s last mouth',
    moves: [{ k: 'atk', v: 16 }, { k: 'hex', wk: 2, exp: 1 }, { k: 'atk', v: 10, h: 2 }],
    phase2: [{ k: 'summon', who: 'squid' }, { k: 'atk', v: 20 }, { k: 'tide', v: 15 }, { k: 'buff', v: 3 }] },
];
const FOE_BY_ID = Object.fromEntries(FOES.map((f) => [f.id, f]));
const ACT_NAMES = ['', 'Act I · The Flooded Steps', 'Act II · The Sunken Arcade', 'Act III · The Deep Archive'];
function foesForAct(act) { return FOES.filter((f) => f.act === act && !f.elite && !f.boss); }
function eliteForAct(act) { return FOES.find((f) => f.act === act && f.elite); }
function bossForAct(act) { return FOES.find((f) => f.act === act && f.boss); }
function intentText(move, foe, tide) {
  if (!move) return '';
  const str = foe.str || 0;
  const dmgAdd = typeof G !== 'undefined' && G ? DIFFICULTIES[G.difficulty].dmgAdd : 0;
  const weakMul = foe.wk > 0 ? 0.75 : 1;
  if (move.k === 'atk') return `⚔ ${Math.floor((move.v + str + dmgAdd) * weakMul)}${move.h > 1 ? '×' + move.h : ''}`;
  if (move.k === 'tide') return `🌊 ${Math.floor((move.v + str + dmgAdd + (tide === 2 ? 6 : tide === 0 ? -3 : 0)) * weakMul)}`;
  if (move.k === 'block') return `🛡 ${move.v}`;
  if (move.k === 'buff') return `⬆ +${move.v} Str`;
  if (move.k === 'hex') return '🌀 Hex';
  if (move.k === 'summon') return '✨ Summon';
  if (move.k === 'mend') return `✚ ${move.v}`;
  return move.k;
}
function intentClass(move) {
  if (move.k === 'atk' || move.k === 'tide') return '';
  if (move.k === 'buff' || move.k === 'summon') return 'buff';
  return 'calm';
}
