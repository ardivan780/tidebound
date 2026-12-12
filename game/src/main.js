// Boot, screen flow, keyboard, and deterministic screenshot states.
// ?shot=cover|map|draft|boss&seed=7 renders a fixed mid-run frame —
// real game state through the real renderer, never a mockup.
'use strict';
function startRunWith(difficulty) {
  const mode = UI.pendingMode || 'normal';
  const seed = mode === 'daily' ? dailySeed() : seedFromText('tide-' + Math.floor(performance.now()) + '-' + difficulty);
  newRun(seed, difficulty, mode);
  G.screen = 'map';
  UI.log('Act I · The Flooded Steps. Choose your first room — the whole chart is visible.');
  UI.render();
}
function afterDraftOrSkip() {
  G.screen = 'map';
  UI.render();
}
function advanceAct() {
  if (G.act >= 3 && !G.endless) return;
  healPlayer(Math.round(G.maxHp * 0.3));
  G.act++;
  G.currentNode = null;
  if (G.endless || G.act > 3) {
    G.endless = true;
    G.maps = generateRunMaps(G.seed ^ (G.act * 31337));
    if (G.floor >= 40) unlockAchievement('endless');
  }
  G.screen = 'map';
  UI.log(ACT_NAMES[Math.min(3, G.act)] + ' — new rooms, deeper water.');
  UI.render();
}
function finishRun(won) {
  G.won = won;
  if (won) {
    unlockAchievement('tidebound');
    if (G.deck.length <= 15) unlockAchievement('lean-deck');
    if (G.difficulty === 'storm') unlockAchievement('storm');
    Sound.win();
  }
  if (G.mode === 'daily') unlockAchievement('daily');
  G.screen = 'end';
  UI.render();
}
function applyEventFx(fx) {
  const rng = G.rng;
  if (fx.gold) {
    if (fx.gold < 0 && G.gold < -fx.gold) { UI.toast('Not enough gold.'); return; }
    gainGold(fx.gold);
  }
  if (fx.hp) { G.hp += fx.hp; if (G.hp <= 0) { G.hp = 0; UI.onDefeat(); return; } }
  if (fx.healFull) G.hp = G.maxHp;
  if (fx.gambleGold && rng.chance(0.5)) { gainGold(fx.gambleGold); UI.toast('🎲 The tide favours you: +' + fx.gambleGold + ' gold!'); }
  else if (fx.gambleGold) UI.toast('🎲 The tide takes its cut.');
  if (fx.gambleHp) {
    if (rng.chance(0.5)) { healPlayer(20); UI.toast('🎲 You win: +20 HP.'); }
    else { G.hp -= 10; UI.toast('🎲 You lose: −10 HP.'); if (G.hp <= 0) { UI.onDefeat(); return; } }
  }
  if (fx.relic) { const id = randomRelic(rng, false); if (id) gainRelic(id); }
  if (fx.rareCard) {
    const rares = DRAFT_POOL.filter((c) => c.r === 'rare');
    G.deck.push({ id: rng.pick(rares).id, upg: false }); G.stats.drafted++;
  }
  if (fx.card) { G.deck.push({ id: fx.card, upg: !!fx.upg }); G.stats.drafted++; }
  if (fx.upgradeRandom) {
    const plain = G.deck.filter((c) => !c.upg);
    if (plain.length) rng.pick(plain).upg = true;
  }
  if (fx.fight) {
    G.pendingRelicAfterFight = !!fx.relicAfter;
    startCombat([fx.fight], 'battle');
    G.screen = 'combat';
    UI.render();
    return;
  }
  if (fx.remove) { UI.pickFromDeck('REMOVE A CARD FOREVER', (i) => { G.deck.splice(i, 1); G.screen = 'map'; UI.render(); }); return; }
  if (fx.upgradeChoice) { UI.pickFromDeck('UPGRADE A CARD', (i) => { G.deck[i].upg = true; G.screen = 'map'; UI.render(); }); return; }
  if (fx.duplicate) { UI.pickFromDeck('DUPLICATE A CARD', (i) => { G.deck.push({ ...G.deck[i] }); G.screen = 'map'; UI.render(); }); return; }
  G.screen = 'map';
  UI.render();
}
function bindScreens(ui) {
  const on = (id, fn) => { const n = document.getElementById(id); if (n) n.onclick = fn; };
  document.querySelectorAll('[data-diff]').forEach((n) => {
    n.onclick = () => startRunWith(n.dataset.diff);
  });
  const seedLabel = document.getElementById('seed-label');
  if (seedLabel) seedLabel.textContent = UI.pendingMode === 'daily' ? String(dailySeed()) + ' (today)' : 'drawn at departure';
  document.querySelectorAll('[data-draft]').forEach((n) => {
    n.onclick = () => {
      const id = G.draft[Number(n.dataset.draft)];
      G.deck.push({ id, upg: false });
      G.stats.drafted++;
      Sound.card();
      ui.toast(CARD_BY_ID[id].n + ' added to your deck (' + G.deck.length + ' cards).');
      afterDraftOrSkip();
    };
  });
  on('btn-skip', () => { ui.toast('Skipped. The deck stays lean at ' + G.deck.length + ' cards.'); afterDraftOrSkip(); });
  document.querySelectorAll('[data-buy-card]').forEach((n) => {
    n.onclick = () => {
      const item = G.shop.cards[Number(n.dataset.buyCard)];
      if (item.sold || G.gold < item.price) { ui.toast('Not enough gold.'); return; }
      G.gold -= item.price; item.sold = true;
      G.deck.push({ id: item.id, upg: false }); G.stats.drafted++;
      Sound.coin(); ui.render();
    };
  });
  on('buy-relic', () => {
    const item = G.shop.relic;
    if (!item || G.gold < item.price) { ui.toast('Not enough gold.'); return; }
    G.gold -= item.price; item.sold = true; gainRelic(item.id); ui.render();
  });
  on('buy-potion', () => {
    const item = G.shop.potion;
    if (!item || G.gold < item.price) { ui.toast('Not enough gold.'); return; }
    if (!G.potions.includes(null)) { ui.toast('Both potion slots are full.'); return; }
    G.gold -= item.price; item.sold = true;
    G.potions[G.potions.indexOf(null)] = item.id;
    Sound.coin(); ui.render();
  });
  on('buy-removal', () => {
    const free = hasRelic('key') && !G.shop.freeRemovalUsed;
    const price = free ? 0 : 75 + G.removals * 25;
    if (G.gold < price) { ui.toast('Not enough gold for removal.'); return; }
    ui.pickFromDeck('REMOVE A CARD — 🪙 ' + price, (i) => {
      G.gold -= price;
      if (free) G.shop.freeRemovalUsed = true; else G.removals++;
      G.deck.splice(i, 1);
      Sound.coin(); ui.render();
    });
  });
  on('btn-leave', () => { G.screen = 'map'; ui.render(); });
  document.querySelectorAll('[data-event]').forEach((n) => {
    n.onclick = () => applyEventFx(G.event.choices[Number(n.dataset.event)].fx);
  });
  on('rest-heal', () => { healPlayer(Math.round(G.maxHp * 0.3)); G.screen = 'map'; ui.render(); });
  on('rest-upgrade', () => ui.pickFromDeck('UPGRADE A CARD', (i) => {
    G.deck[i].upg = true; G.screen = 'map'; ui.render();
  }));
  document.querySelectorAll('[data-boss-relic]').forEach((n) => {
    n.onclick = () => {
      gainRelic(n.dataset.bossRelic);
      if (G.act >= 3 && !G.endless) { /* stay: choose endless or finish */ ui.render(); }
      else advanceAct();
    };
  });
  on('btn-endless', () => { G.endless = true; advanceAct(); });
  on('btn-finish', () => finishRun(true));
  on('btn-again', () => { G = null; C = null; ui.render(); });
  on('btn-deck-end', () => ui.showDeck());
}
function bindKeyboard() {
  document.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === 'escape') { UI.hideOverlay(); return; }
    if (!G) return;
    if (key === 'm') { Sound.toggleMute(); UI.render(); return; }
    if (key === 'd') { UI.showDeck(); return; }
    if (key === 'h') { UI.showHelp(); return; }
    if (G.screen !== 'combat' || !C || C.over) return;
    if (key === 'e' || key === ' ') { e.preventDefault(); endTurn(); return; }
    const idx = Number(key) - 1;
    if (idx >= 0 && idx < C.hand.length) UI.clickCard(idx);
  });
}
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  document.getElementById('stage').style.transform = `translate(-50%, -50%) scale(${scale})`;
}
// Fixed mid-run frames for screenshots: rich, honest game states.
function setupShot(name, seed) {
  newRun(seed, 'rising');
  const addCards = (ids) => ids.forEach((id) => G.deck.push({ id, upg: false }));
  if (name === 'cover') {
    G.act = 2; G.floor = 13; G.hp = 54; G.maxHp = 84; G.gold = 187;
    addCards(['cinder', 'detonate', 'riptide', 'bramble', 'surge', 'breakwater', 'stoke', 'thornlash']);
    ['compass', 'lantern', 'tideglass', 'emberoil', 'briarband'].forEach((id) => G.relics.push(id));
    G.potions = ['heal', 'bomb'];
    startCombat(['tidecaller', 'wraith'], 'battle');
    C.tide = 2; C.energy = 3; C.block = 9; C.thorns = 3; C.powers = ['emberheart', 'anchor'];
    C.foes[0].hp = 31; C.foes[0].burn = 5; C.foes[0].exp = 2;
    C.foes[1].hp = 38; C.foes[1].burn = 3;
    C.hand = [{ id: 'riptide', upg: true }, { id: 'detonate', upg: false }, { id: 'breakwater', upg: false },
      { id: 'surge', upg: false }, { id: 'kindle', upg: true }];
    UI.log('High Tide — Riptide costs 1 less. Detonate the Burning Tidecaller?');
    G.screen = 'combat';
  } else if (name === 'map') {
    G.act = 1; G.floor = 4; G.hp = 63; G.gold = 142;
    addCards(['cinder', 'riptide', 'bramble']);
    ['compass', 'lantern'].forEach((id) => G.relics.push(id));
    G.potions = ['block', null];
    const map = G.maps[0];
    let node = map.byRow[0][1];
    for (let step = 0; step < 4 && node; step++) {
      node.done = true; G.currentNode = node.id;
      node = nodeById(map, node.edges[0]);
    }
    G.showAllActs = true;
    G.screen = 'map';
  } else if (name === 'draft') {
    G.act = 2; G.floor = 11; G.hp = 58; G.maxHp = 84; G.gold = 203;
    addCards(['cinder', 'stoke', 'bramble', 'surge', 'breakwater', 'thornlash']);
    ['compass', 'lantern', 'emberoil', 'quill'].forEach((id) => G.relics.push(id));
    G.potions = ['draw', null];
    G.draft = ['emberheart', 'whirlpool', 'thorncrown'];
    G.rewardGold = 24;
    G.rewardNote = ' Potion: 🍶 Powder Flask.';
    G.screen = 'draft';
  } else if (name === 'boss') {
    G.act = 3; G.floor = 26; G.hp = 47; G.maxHp = 96; G.gold = 264;
    addCards(['cinder', 'detonate', 'riptide', 'bramble', 'surge', 'breakwater', 'stoke', 'thornlash', 'overgrow', 'wildfire']);
    ['compass', 'lantern', 'tideglass', 'emberoil', 'briarband', 'lens', 'ledger'].forEach((id) => G.relics.push(id));
    G.potions = ['heal', 'draw'];
    startCombat(['maw', 'squid'], 'boss');
    C.tide = 2; C.energy = 3; C.block = 12; C.thorns = 6; C.str = 2;
    C.powers = ['emberheart', 'thorncrown', 'ledger'];
    C.foes[0].hp = 96; C.foes[0].burn = 9; C.foes[0].exp = 2; C.foes[0].phase = 2;
    C.foes[1].hp = 41; C.foes[1].burn = 4;
    C.hand = [{ id: 'detonate', upg: true }, { id: 'pyre', upg: false }, { id: 'whirlpool', upg: true },
      { id: 'breakwater', upg: true }, { id: 'wildfire', upg: false }];
    UI.log('The Maw is Burning (9) and Exposed — Detonate+ ends the chart.');
    G.screen = 'combat';
  }
  UI.render();
}
function boot() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  fitStage();
  window.addEventListener('resize', fitStage);
  Sea.init(document.getElementById('sea'), !!shot);
  bindKeyboard();
  if (shot) setupShot(shot, Number(params.get('seed') || 7));
  else UI.render();
  document.addEventListener('pointerdown', () => { Sound.ensure(); }, { once: true });
}
boot();
