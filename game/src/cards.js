// The 48-card pool: 10 starter cards + 38 collectible, in 3 archetypes.
// Ember burns and detonates. Tide blocks, draws and bends the tide itself.
// Thorn punishes every hit and scales Strength. Neutral cards glue runs.
// Priced on one exchange rate: 1 energy ~= 6 damage, 5 Block, or 1 draw.
// Nine cards carry a tide affinity: at their tide they cost 1 less and
// their bonus fires. Six are Powers that reshape the whole fight.
// fx keys: d damage, h hits, b block, dr draw, e energy, burn, exp Exposed,
// wk Weak, str Strength, th Thorns, heal, all hits every foe, exh exhaust,
// self damage to you, gold, pow power id, shift advance the tide.
'use strict';
const TIDES = ['Low Tide', 'Rising Tide', 'High Tide', 'Ebbing Tide'];
const CARDS = [
  // ---- 10 starter cards: the deck you chart with on floor one ----
  { id: 'cut', n: 'Cut Current', c: 1, t: 'Attack', r: 'starter', a: 'tide', i: '🌊',
    x: 'Deal 6 damage.', f: { d: 6 }, ux: 'Deal 9 damage.', uf: { d: 9 } },
  { id: 'second', n: 'Second Current', c: 1, t: 'Attack', r: 'starter', a: 'tide', i: '🌀',
    x: 'Deal 3 damage twice.', f: { d: 3, h: 2 }, ux: 'Deal 4 damage twice.', uf: { d: 4, h: 2 } },
  { id: 'brace', n: 'Brace the Hull', c: 1, t: 'Skill', r: 'starter', a: 'tide', i: '🛡️',
    x: 'Gain 5 Block.', f: { b: 5 }, ux: 'Gain 8 Block.', uf: { b: 8 } },
  { id: 'kindle', n: 'Kindle', c: 1, t: 'Skill', r: 'starter', a: 'ember', i: '🔥',
    x: 'Apply 3 Burn.', f: { burn: 3 }, ux: 'Apply 5 Burn.', uf: { burn: 5 } },
  { id: 'splash', n: 'Salt Splash', c: 0, t: 'Attack', r: 'starter', a: 'tide', i: '💦',
    x: 'Deal 3 damage. Draw 1 card.', f: { d: 3, dr: 1 }, ux: 'Deal 5 damage. Draw 1 card.', uf: { d: 5, dr: 1 } },
  { id: 'chart', n: 'Read the Chart', c: 1, t: 'Skill', r: 'starter', a: 'neutral', i: '🧭',
    x: 'Draw 2 cards.', f: { dr: 2 }, ux: 'Draw 3 cards.', uf: { dr: 3 } },
  { id: 'prickle', n: 'Prickle', c: 1, t: 'Skill', r: 'starter', a: 'thorn', i: '🌵',
    x: 'Gain 3 Thorns.', f: { th: 3 }, ux: 'Gain 5 Thorns.', uf: { th: 5 } },
  { id: 'harpoon', n: 'Harpoon Throw', c: 2, t: 'Attack', r: 'starter', a: 'neutral', i: '🔱',
    x: 'Deal 11 damage.', f: { d: 11 }, ux: 'Deal 15 damage.', uf: { d: 15 } },
  { id: 'mend', n: 'Mend the Sails', c: 1, t: 'Skill', r: 'starter', a: 'neutral', i: '⛵',
    x: 'Gain 4 Block. Draw 1 card.', f: { b: 4, dr: 1 }, ux: 'Gain 6 Block. Draw 1 card.', uf: { b: 6, dr: 1 } },
  { id: 'flare', n: 'Signal Flare', c: 1, t: 'Skill', r: 'starter', a: 'ember', i: '🎆',
    x: 'Apply 2 Exposed. Gain 1 Energy.', f: { exp: 2, e: 1 }, ux: 'Apply 3 Exposed. Gain 1 Energy.', uf: { exp: 3, e: 1 } },
  // ---- Ember: setup Burn, then detonate it ----
  { id: 'cinder', n: 'Cinder Spray', c: 1, t: 'Attack', r: 'common', a: 'ember', i: '✨',
    x: 'Deal 4 damage. Apply 2 Burn.', f: { d: 4, burn: 2 }, ux: 'Deal 6 damage. Apply 3 Burn.', uf: { d: 6, burn: 3 } },
  { id: 'oil', n: 'Lamp Oil', c: 0, t: 'Skill', r: 'common', a: 'ember', i: '🪔',
    x: 'Apply 3 Burn. Exhaust.', f: { burn: 3, exh: 1 }, ux: 'Apply 5 Burn. Exhaust.', uf: { burn: 5, exh: 1 } },
  { id: 'stoke', n: 'Stoke the Boiler', c: 1, t: 'Skill', r: 'common', a: 'ember', i: '♨️',
    x: 'Apply 2 Burn to ALL foes.', f: { burn: 2, all: 1 }, ux: 'Apply 4 Burn to ALL foes.', uf: { burn: 4, all: 1 } },
  { id: 'detonate', n: 'Detonate', c: 1, t: 'Attack', r: 'uncommon', a: 'ember', i: '💥',
    x: 'Deal damage equal to 3× the foe’s Burn. Remove its Burn.', f: { detonate: 3 },
    ux: 'Deal damage equal to 4× the foe’s Burn. Remove its Burn.', uf: { detonate: 4 } },
  { id: 'emberheart', n: 'Ember Heart', c: 2, t: 'Power', r: 'uncommon', a: 'ember', i: '❤️‍🔥',
    x: 'Power: at the start of your turn, apply 2 Burn to ALL foes.', f: { pow: 'emberheart' },
    ux: 'Power: at the start of your turn, apply 3 Burn to ALL foes.', uf: { pow: 'emberheart2' } },
  { id: 'backdraft', n: 'Backdraft', c: 2, t: 'Attack', r: 'uncommon', a: 'ember', i: '🌋',
    x: 'Deal 8 damage to ALL foes. Apply 2 Burn to ALL.', f: { d: 8, burn: 2, all: 1 },
    ux: 'Deal 11 damage to ALL foes. Apply 3 Burn to ALL.', uf: { d: 11, burn: 3, all: 1 } },
  { id: 'pyre', n: 'Funeral Pyre', c: 3, t: 'Attack', r: 'rare', a: 'ember', i: '🔥',
    x: 'Deal 16 damage. Apply 6 Burn. Exhaust.', f: { d: 16, burn: 6, exh: 1 },
    ux: 'Deal 22 damage. Apply 8 Burn. Exhaust.', uf: { d: 22, burn: 8, exh: 1 } },
  { id: 'lowflame', n: 'Low-Tide Flame', c: 2, t: 'Attack', r: 'uncommon', a: 'ember', i: '🕯️', tide: 0,
    x: 'Deal 13 damage. At Low Tide: costs 1 less, +6 damage.', f: { d: 13, tideBonus: { d: 6 } },
    ux: 'Deal 17 damage. At Low Tide: costs 1 less, +8 damage.', uf: { d: 17, tideBonus: { d: 8 } } },
  { id: 'wildfire', n: 'Wildfire Chart', c: 1, t: 'Skill', r: 'rare', a: 'ember', i: '🗺️',
    x: 'Double the Burn on ALL foes. Exhaust.', f: { doubleBurn: 1, exh: 1 },
    ux: 'Double the Burn on ALL foes. Draw 1. Exhaust.', uf: { doubleBurn: 1, dr: 1, exh: 1 } },
  { id: 'spark', n: 'Spark Catcher', c: 0, t: 'Attack', r: 'common', a: 'ember', i: '⚡',
    x: 'Deal 3 damage. If the foe is Burning, draw 1.', f: { d: 3, drawIfBurn: 1 },
    ux: 'Deal 5 damage. If the foe is Burning, draw 1.', uf: { d: 5, drawIfBurn: 1 } },
  { id: 'crucible', n: 'Crucible', c: 1, t: 'Skill', r: 'uncommon', a: 'ember', i: '🏺',
    x: 'Gain 2 Strength. Take 2 damage.', f: { str: 2, self: 2 }, ux: 'Gain 3 Strength. Take 2 damage.', uf: { str: 3, self: 2 } },
  // ---- Tide: Block, draw, and bend the tide ----
  { id: 'undertow', n: 'Undertow', c: 1, t: 'Attack', r: 'common', a: 'tide', i: '🌊',
    x: 'Deal 5 damage. Apply 1 Weak.', f: { d: 5, wk: 1 }, ux: 'Deal 8 damage. Apply 1 Weak.', uf: { d: 8, wk: 1 } },
  { id: 'breakwater', n: 'Breakwater', c: 2, t: 'Skill', r: 'common', a: 'tide', i: '🧱',
    x: 'Gain 12 Block.', f: { b: 12 }, ux: 'Gain 16 Block.', uf: { b: 16 } },
  { id: 'riptide', n: 'Riptide', c: 2, t: 'Attack', r: 'uncommon', a: 'tide', i: '🌀', tide: 2,
    x: 'Deal 12 damage. At High Tide: costs 1 less, draw 1.', f: { d: 12, tideBonus: { dr: 1 } },
    ux: 'Deal 16 damage. At High Tide: costs 1 less, draw 1.', uf: { d: 16, tideBonus: { dr: 1 } } },
  { id: 'deepcurrent', n: 'Deep Current', c: 2, t: 'Power', r: 'rare', a: 'tide', i: '🐚',
    x: 'Power: draw 1 extra card each turn.', f: { pow: 'deepcurrent' },
    ux: 'Power: draw 1 extra card and gain 1 Energy each turn.', uf: { pow: 'deepcurrent2' } },
  { id: 'tidecall', n: 'Call the Tide', c: 0, t: 'Skill', r: 'uncommon', a: 'tide', i: '🔔',
    x: 'Advance the tide. Draw 1 card.', f: { shift: 1, dr: 1 }, ux: 'Advance the tide. Draw 2 cards.', uf: { shift: 1, dr: 2 } },
  { id: 'holdbreath', n: 'Hold Your Breath', c: 1, t: 'Skill', r: 'common', a: 'tide', i: '🫧', tide: 3,
    x: 'Gain 7 Block. At Ebbing Tide: costs 1 less.', f: { b: 7 }, ux: 'Gain 10 Block. At Ebbing Tide: costs 1 less.', uf: { b: 10 } },
  { id: 'mausoleum', n: 'Flooded Mausoleum', c: 2, t: 'Skill', r: 'uncommon', a: 'tide', i: '🏛️',
    x: 'Gain 8 Block. Apply 2 Exposed to ALL foes.', f: { b: 8, exp: 2, all: 1 },
    ux: 'Gain 11 Block. Apply 3 Exposed to ALL foes.', uf: { b: 11, exp: 3, all: 1 } },
  { id: 'surge', n: 'Surge', c: 1, t: 'Attack', r: 'common', a: 'tide', i: '🌊', tide: 1,
    x: 'Deal 7 damage. At Rising Tide: costs 1 less, +4 damage.', f: { d: 7, tideBonus: { d: 4 } },
    ux: 'Deal 10 damage. At Rising Tide: costs 1 less, +5 damage.', uf: { d: 10, tideBonus: { d: 5 } } },
  { id: 'anchor', n: 'Drop Anchor', c: 2, t: 'Power', r: 'uncommon', a: 'tide', i: '⚓',
    x: 'Power: gain 4 Block at the start of each turn.', f: { pow: 'anchor' },
    ux: 'Power: gain 7 Block at the start of each turn.', uf: { pow: 'anchor2' } },
  { id: 'secondwind', n: 'Second Wind', c: 1, t: 'Skill', r: 'rare', a: 'tide', i: '🍃',
    x: 'Heal 6 HP. Draw 1 card. Exhaust.', f: { heal: 6, dr: 1, exh: 1 },
    ux: 'Heal 10 HP. Draw 1 card. Exhaust.', uf: { heal: 10, dr: 1, exh: 1 } },
  { id: 'whirlpool', n: 'Whirlpool', c: 2, t: 'Attack', r: 'rare', a: 'tide', i: '🌀', tide: 2,
    x: 'Deal 9 damage to ALL foes. At High Tide: costs 1 less.', f: { d: 9, all: 1 },
    ux: 'Deal 13 damage to ALL foes. At High Tide: costs 1 less.', uf: { d: 13, all: 1 } },
  // ---- Thorn: retaliation and Strength scaling ----
  { id: 'bramble', n: 'Bramble Coat', c: 1, t: 'Skill', r: 'common', a: 'thorn', i: '🌿',
    x: 'Gain 4 Thorns.', f: { th: 4 }, ux: 'Gain 6 Thorns.', uf: { th: 6 } },
  { id: 'thornlash', n: 'Thorn Lash', c: 1, t: 'Attack', r: 'common', a: 'thorn', i: '🌵',
    x: 'Deal 5 damage. Gain 2 Thorns.', f: { d: 5, th: 2 }, ux: 'Deal 7 damage. Gain 3 Thorns.', uf: { d: 7, th: 3 } },
  { id: 'thorncrown', n: 'Thorn Crown', c: 2, t: 'Power', r: 'uncommon', a: 'thorn', i: '👑',
    x: 'Power: gain 3 Thorns now and at the start of each turn.', f: { pow: 'thorncrown', th: 3 },
    ux: 'Power: gain 5 Thorns now and at the start of each turn.', uf: { pow: 'thorncrown2', th: 5 } },
  { id: 'photosyn', n: 'Sunken Garden', c: 1, t: 'Skill', r: 'uncommon', a: 'thorn', i: '🌸',
    x: 'Gain 1 Strength. Gain 5 Block.', f: { str: 1, b: 5 }, ux: 'Gain 2 Strength. Gain 5 Block.', uf: { str: 2, b: 5 } },
  { id: 'barrage', n: 'Seed Barrage', c: 1, t: 'Attack', r: 'uncommon', a: 'thorn', i: '🌰',
    x: 'Deal 2 damage 4 times.', f: { d: 2, h: 4 }, ux: 'Deal 3 damage 4 times.', uf: { d: 3, h: 4 } },
  { id: 'overgrow', n: 'Overgrow', c: 2, t: 'Attack', r: 'uncommon', a: 'thorn', i: '🌳',
    x: 'Deal 10 damage. Gain 3 Thorns.', f: { d: 10, th: 3 }, ux: 'Deal 14 damage. Gain 4 Thorns.', uf: { d: 14, th: 4 } },
  { id: 'briarheart', n: 'Briar Heart', c: 3, t: 'Power', r: 'rare', a: 'thorn', i: '💚',
    x: 'Power: your Thorns deal double damage.', f: { pow: 'briarheart' },
    ux: 'Power: your Thorns deal double damage. Gain 6 Thorns.', uf: { pow: 'briarheart', th: 6 } },
  { id: 'nettle', n: 'Nettle Sting', c: 0, t: 'Attack', r: 'common', a: 'thorn', i: '🍃', tide: 0,
    x: 'Deal 4 damage. At Low Tide: +4 damage.', f: { d: 4, tideBonus: { d: 4 } },
    ux: 'Deal 6 damage. At Low Tide: +5 damage.', uf: { d: 6, tideBonus: { d: 5 } } },
  { id: 'rootwall', n: 'Root Wall', c: 2, t: 'Skill', r: 'common', a: 'thorn', i: '🪵',
    x: 'Gain 9 Block. Gain 2 Thorns.', f: { b: 9, th: 2 }, ux: 'Gain 13 Block. Gain 3 Thorns.', uf: { b: 13, th: 3 } },
  { id: 'harvest', n: 'Harvest', c: 1, t: 'Attack', r: 'rare', a: 'thorn', i: '🌾',
    x: 'Deal 6 damage. Gain 1 Strength if this kills.', f: { d: 6, strOnKill: 1 },
    ux: 'Deal 9 damage. Gain 1 Strength if this kills.', uf: { d: 9, strOnKill: 1 } },
  { id: 'spore', n: 'Spore Cloud', c: 1, t: 'Skill', r: 'common', a: 'thorn', i: '🍄',
    x: 'Apply 2 Weak to ALL foes.', f: { wk: 2, all: 1 }, ux: 'Apply 3 Weak to ALL foes.', uf: { wk: 3, all: 1 } },
  // ---- Neutral glue: energy, gold, answers ----
  { id: 'salvage', n: 'Salvage', c: 1, t: 'Skill', r: 'common', a: 'neutral', i: '🪙',
    x: 'Gain 12 gold. Draw 1 card.', f: { gold: 12, dr: 1 }, ux: 'Gain 20 gold. Draw 1 card.', uf: { gold: 20, dr: 1 } },
  { id: 'overcharge', n: 'Overcharge', c: 0, t: 'Skill', r: 'uncommon', a: 'neutral', i: '🔋',
    x: 'Gain 2 Energy. Exhaust.', f: { e: 2, exh: 1 }, ux: 'Gain 2 Energy. Draw 1. Exhaust.', uf: { e: 2, dr: 1, exh: 1 } },
  { id: 'ledger', n: 'Storm Ledger', c: 1, t: 'Power', r: 'rare', a: 'neutral', i: '📒',
    x: 'Power: your first Attack each turn deals +5 damage.', f: { pow: 'ledger' },
    ux: 'Power: your first Attack each turn deals +8 damage.', uf: { pow: 'ledger2' } },
  { id: 'compass', n: 'Brass Compass', c: 1, t: 'Skill', r: 'uncommon', a: 'neutral', i: '🧭', tide: 3,
    x: 'Draw 2 cards. At Ebbing Tide: costs 1 less.', f: { dr: 2 }, ux: 'Draw 3 cards. At Ebbing Tide: costs 1 less.', uf: { dr: 3 } },
  { id: 'broadside', n: 'Broadside', c: 3, t: 'Attack', r: 'rare', a: 'neutral', i: '💣',
    x: 'Deal 14 damage to ALL foes. Exhaust.', f: { d: 14, all: 1, exh: 1 },
    ux: 'Deal 19 damage to ALL foes. Exhaust.', uf: { d: 19, all: 1, exh: 1 } },
];
const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
const STARTER_DECK = ['cut', 'second', 'brace', 'kindle', 'splash', 'chart', 'prickle', 'harpoon', 'mend', 'flare'];
const DRAFT_POOL = CARDS.filter((c) => c.r !== 'starter');
function cardCost(card, tide) {
  return Math.max(0, card.c - (card.tide === tide ? 1 : 0));
}
function draftChoices(rng, count) {
  const out = [];
  const used = new Set();
  while (out.length < count) {
    const roll = rng.next();
    const rarity = roll < 0.6 ? 'common' : roll < 0.94 ? 'uncommon' : 'rare';
    const pool = DRAFT_POOL.filter((c) => c.r === rarity && !used.has(c.id));
    const card = pool.length ? rng.pick(pool) : rng.pick(DRAFT_POOL);
    used.add(card.id);
    out.push(card.id);
  }
  return out;
}
