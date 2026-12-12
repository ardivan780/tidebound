// 15 relics (12 found in the tower + 3 boss relics with a trade-off),
// 4 potion types in 2 slots, and 8 events whose odds are stated honestly
// before you commit. Relics multiply archetypes instead of adding flat
// numbers: Burn that doubles, Thorns that feed Strength, a tide that
// starts where your deck wants it.
'use strict';
const RELICS = [
  { id: 'compass', n: 'Brass Compass', i: '🧭', x: '+1 Energy on the first turn of each fight.' },
  { id: 'lantern', n: 'Salt Lantern', i: '🏮', x: 'Foes start each fight with 3 Burn.' },
  { id: 'tideglass', n: 'Tide Glass', i: '🔮', x: 'Every fight starts at High Tide.' },
  { id: 'quill', n: 'Cartographer’s Quill', i: '🪶', x: 'Draw 1 extra card on the first turn of each fight.' },
  { id: 'anchor', n: 'Drowned Anchor', i: '⚓', x: 'Gain 5 Block at the start of each fight.' },
  { id: 'emberoil', n: 'Ember Oil', i: '🛢️', x: 'Your Burn deals +1 damage each tick.' },
  { id: 'briarband', n: 'Briar Band', i: '🌿', x: 'Start each fight with 3 Thorns.' },
  { id: 'coinpurse', n: 'Ferryman’s Purse', i: '👛', x: 'Gain 25% more gold from fights.' },
  { id: 'shell', n: 'Echo Shell', i: '🐚', x: 'The first card you play each fight costs 0.' },
  { id: 'heart', n: 'Pickled Heart', i: '🫀', x: '+12 Max HP. Heal 12 now.' },
  { id: 'lens', n: 'Storm Lens', i: '🔭', x: 'Draft choices offer 4 cards instead of 3.' },
  { id: 'key', n: 'Sunken Key', i: '🗝️', x: 'Shop card removal is free, once per shop.' },
  { id: 'ledger', n: 'The Deep’s Ledger', i: '📒', boss: 1, x: 'BOSS RELIC: draw 1 extra card each turn, but start each fight at −4 HP.' },
  { id: 'crown', n: 'Crown of Currents', i: '👑', boss: 1, x: 'BOSS RELIC: +1 Energy each turn, but foes start with +2 Strength.' },
  { id: 'heartdeep', n: 'Heart of the Deep', i: '💙', boss: 1, x: 'BOSS RELIC: heal 4 HP after every fight, but the tide never rests at Low.' },
];
const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));
const POTIONS = [
  { id: 'heal', n: 'Brine Tonic', i: '🧪', x: 'Heal 30% of Max HP.' },
  { id: 'block', n: 'Barnacle Draught', i: '🫙', x: 'Gain 14 Block.' },
  { id: 'bomb', n: 'Powder Flask', i: '🍶', x: 'Deal 16 damage to ALL foes.' },
  { id: 'draw', n: 'Chartmaker’s Ink', i: '🖋️', x: 'Draw 3 cards. Gain 1 Energy.' },
];
const POTION_BY_ID = Object.fromEntries(POTIONS.map((p) => [p.id, p]));
// Event choices: fx applied by the engine; odds text is shown verbatim.
const EVENTS = [
  { id: 'ferryman', n: 'The Stranded Ferryman', i: '🚣',
    story: 'His boat is wedged on a drowned stair. “Coin for the crossing, chart-maker — or clear my deck of eels.”',
    choices: [
      { label: 'Pay 40 gold', odds: 'remove a card from your deck', fx: { gold: -40, remove: 1 } },
      { label: 'Fight the eels', odds: 'a fight, then a guaranteed relic', fx: { fight: 'eel', relicAfter: 1 } },
      { label: 'Walk away', odds: 'nothing happens', fx: {} },
    ] },
  { id: 'well', n: 'The Offering Well', i: '⛲',
    story: 'Coins glitter far below, arranged in a spiral too perfect to be chance.',
    choices: [
      { label: 'Reach in', odds: 'lose 6 HP, gain a random relic', fx: { hp: -6, relic: 1 } },
      { label: 'Toss a coin', odds: 'pay 15 gold, 50% to gain 60 gold', fx: { gold: -15, gambleGold: 60 } },
      { label: 'Walk away', odds: 'nothing happens', fx: {} },
    ] },
  { id: 'library', n: 'The Drowned Library', i: '📚',
    story: 'Waterlogged charts drift between the shelves. One still shows a route that does not exist yet.',
    choices: [
      { label: 'Study the charts', odds: 'upgrade a random card', fx: { upgradeRandom: 1 } },
      { label: 'Rest among shelves', odds: 'heal 12 HP', fx: { hp: 12 } },
      { label: 'Take the brass fittings', odds: 'gain 45 gold', fx: { gold: 45 } },
    ] },
  { id: 'shrine', n: 'Shrine of the Ebb', i: '⛩️',
    story: 'The shrine only answers when the water is leaving. Something here trades in futures.',
    choices: [
      { label: 'Offer your blood', odds: 'lose 8 HP, gain a rare card', fx: { hp: -8, rareCard: 1 } },
      { label: 'Offer your gold', odds: 'pay 50 gold, heal to full', fx: { gold: -50, healFull: 1 } },
      { label: 'Walk away', odds: 'nothing happens', fx: {} },
    ] },
  { id: 'gambler', n: 'The Drowned Gambler', i: '🎲',
    story: 'He deals cards face-down on the water. “One turn of the tide, friend. Double or drown.”',
    choices: [
      { label: 'Bet 30 gold', odds: '50% to win 75 gold, else lose the bet', fx: { gold: -30, gambleGold: 75 } },
      { label: 'Bet your health', odds: '50% to heal 20, else lose 10 HP', fx: { gambleHp: 1 } },
      { label: 'Walk away', odds: 'nothing happens', fx: {} },
    ] },
  { id: 'garden', n: 'The Sunken Garden', i: '🌺',
    story: 'Coral roses bloom in the stairwell. Their thorns remember every hand that picked them.',
    choices: [
      { label: 'Pick a rose', odds: 'add Thorn Lash+ to your deck, lose 4 HP', fx: { hp: -4, card: 'thornlash', upg: 1 } },
      { label: 'Rest in the garden', odds: 'heal 15 HP', fx: { hp: 15 } },
      { label: 'Harvest coral', odds: 'gain 35 gold', fx: { gold: 35 } },
    ] },
  { id: 'forge', n: 'The Boiler Room', i: '⚒️',
    story: 'The tower’s heart still burns below the waterline. The stoker never left his post.',
    choices: [
      { label: 'Stoke the boiler', odds: 'upgrade a card of your choice', fx: { upgradeChoice: 1 } },
      { label: 'Take the ember', odds: 'add Detonate to your deck', fx: { card: 'detonate' } },
      { label: 'Warm your hands', odds: 'heal 10 HP', fx: { hp: 10 } },
    ] },
  { id: 'mirror', n: 'The Still Mirror', i: '🪞',
    story: 'The water here does not move. Your reflection is charting a tower that stands above the sea.',
    choices: [
      { label: 'Step through', odds: 'duplicate a card of your choice', fx: { duplicate: 1 } },
      { label: 'Shatter it', odds: 'gain 50 gold, lose 5 HP', fx: { gold: 50, hp: -5 } },
      { label: 'Walk away', odds: 'nothing happens', fx: {} },
    ] },
];
const ACHIEVEMENTS = [
  ['first-chart', 'First Chart — clear Act I'],
  ['deep-chart', 'Deep Chart — clear Act II'],
  ['tidebound', 'Tidebound — clear the tower'],
  ['lean-deck', 'Lean Deck — win with 15 or fewer cards'],
  ['pyromancer', 'Pyromancer — a foe dies with 12+ Burn'],
  ['untouchable', 'Untouchable — win a fight taking no damage'],
  ['rich', 'Ferryman’s Friend — hold 300 gold at once'],
  ['collector', 'Collector — hold 8 relics at once'],
  ['elite-hunter', 'Elite Hunter — defeat 3 elites in one run'],
  ['storm', 'Storm Charted — win on Storm difficulty'],
  ['endless', 'Beyond the Chart — reach Endless floor 40'],
  ['daily', 'Daily Cartographer — finish a Daily Seed run'],
];
