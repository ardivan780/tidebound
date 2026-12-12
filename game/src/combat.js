// Run state and the combat engine. Turn-based, perfect information:
// draw 5, 3 Energy, the tide advances each turn, every foe shows its
// exact intent before you commit. Block resets at turn start; Burn ticks
// at foe turn start; Exposed is +50% damage taken; Weak is -25% dealt.
'use strict';
let G = null; // the whole run
let C = null; // the current combat
const DIFFICULTIES = {
  calm: { n: 'Calm', hpMul: 0.62, dmgAdd: -3, goldMul: 1, x: 'A gentle current. Foes are frailer and hit softer. Learn the charts.' },
  rising: { n: 'Rising', hpMul: 0.75, dmgAdd: -2, goldMul: 1.15, x: 'The intended chart. The tower as it was drowned.' },
  storm: { n: 'Storm', hpMul: 0.92, dmgAdd: 0, goldMul: 1.4, x: 'Foes are hardier and hit harder. For cartographers who fear nothing.' },
};
function newRun(seed, difficulty, mode) {
  const rng = makeRng(seed, 0x52554e);
  G = {
    seed, difficulty, mode: mode || 'normal', rng,
    hp: 80, maxHp: 80, gold: 99, act: 1, floor: 0, currentNode: null,
    deck: STARTER_DECK.map((id) => ({ id, upg: false })),
    relics: [], potions: [null, null], removals: 0,
    maps: generateRunMaps(seed), screen: 'map', endless: false,
    stats: { rooms: 0, drafted: 0, goldEarned: 0, fights: 0, elites: 0, turns: 0, score: 0 },
    achievements: loadAchievements(), pendingRelicAfterFight: false,
  };
  C = null;
  return G;
}
function hasRelic(id) { return G.relics.includes(id); }
function gainRelic(id) {
  if (hasRelic(id)) return false;
  G.relics.push(id);
  if (id === 'heart') { G.maxHp += 12; G.hp = Math.min(G.maxHp, G.hp + 12); }
  if (G.relics.length >= 8) unlockAchievement('collector');
  Sound.relic();
  return true;
}
function randomRelic(rng, bossOnly) {
  const pool = RELICS.filter((r) => !hasRelic(r.id) && (bossOnly ? r.boss : !r.boss));
  return pool.length ? rng.pick(pool).id : null;
}
function gainGold(amount) {
  G.gold += amount;
  if (amount > 0) G.stats.goldEarned += amount;
  if (G.gold >= 300) unlockAchievement('rich');
}
function healPlayer(amount) { G.hp = Math.min(G.maxHp, G.hp + amount); }
function loadAchievements() {
  try { return JSON.parse(localStorage.getItem('tidebound-ach') || '[]'); } catch (e) { return []; }
}
function unlockAchievement(id) {
  if (!G || G.achievements.includes(id)) return;
  G.achievements.push(id);
  try { localStorage.setItem('tidebound-ach', JSON.stringify(G.achievements)); } catch (e) { /* private mode */ }
  const found = ACHIEVEMENTS.find((a) => a[0] === id);
  if (found && typeof UI !== 'undefined') UI.toast('🏆 ' + found[1]);
}
function makeFoe(defId, act, rng) {
  const def = FOE_BY_ID[defId];
  const diff = DIFFICULTIES[G.difficulty];
  const actScale = 1 + Math.max(0, act - def.act) * 0.35 + (G.endless ? (G.act - 3) * 0.18 : 0);
  const hp = Math.round(def.hp * diff.hpMul * actScale * (0.92 + rng.next() * 0.16));
  return { def, hp, maxHp: hp, block: 0, burn: 0, exp: 0, wk: 0, str: hasRelic('crown') ? 2 : 0,
    moveIdx: rng.int(def.moves.length), phase: 1, dead: false };
}
function encounterFor(node, rng) {
  const act = Math.min(3, G.act);
  if (node.type === 'boss') return [bossForAct(act).id];
  if (node.type === 'elite') return [eliteForAct(act).id];
  const pool = foesForAct(act);
  const first = rng.pick(pool).id;
  if (G.floor >= 2 && rng.chance(0.55)) {
    let second = rng.pick(pool).id;
    if (second === first) second = pool[(pool.findIndex((f) => f.id === first) + 1) % pool.length].id;
    return [first, second];
  }
  return [first];
}
function startCombat(foeIds, nodeType) {
  const rng = makeRng(G.seed ^ (G.floor * 7919 + G.act * 104729), 0x434f4d);
  C = {
    foes: foeIds.map((id) => makeFoe(id, G.act, rng)), rng, nodeType,
    drawPile: rng.shuffle(G.deck.map((c) => ({ ...c }))), hand: [], discard: [], exhaust: [],
    energy: 3, maxEnergy: 3 + (hasRelic('crown') ? 1 : 0), tide: hasRelic('tideglass') ? 2 : 1,
    block: hasRelic('anchor') ? 5 : 0, str: 0, thorns: hasRelic('briarband') ? 3 : 0,
    powers: [], turn: 0, firstAtkUsed: false, selected: -1, over: false, damageTaken: 0,
    firstCardFree: hasRelic('shell'),
  };
  if (hasRelic('ledger')) G.hp = Math.max(1, G.hp - 4);
  if (hasRelic('lantern')) for (const foe of C.foes) foe.burn += 3;
  if (foeIds.some((id) => FOE_BY_ID[id].boss)) Sound.boss();
  startPlayerTurn(true);
}
function drawCards(count) {
  for (let i = 0; i < count; i++) {
    if (C.hand.length >= 10) return;
    if (!C.drawPile.length) {
      if (!C.discard.length) return;
      C.drawPile = C.rng.shuffle(C.discard); C.discard = [];
    }
    C.hand.push(C.drawPile.pop());
  }
}
function powerCount(id) { return C.powers.filter((p) => p === id).length; }
function startPlayerTurn(first) {
  C.turn++; G.stats.turns++;
  C.block = first ? C.block : 0;
  C.energy = C.maxEnergy + (first && hasRelic('compass') ? 1 : 0)
    + powerCount('deepcurrent2');
  C.firstAtkUsed = false;
  if (powerCount('anchor')) C.block += 4 * powerCount('anchor');
  if (powerCount('anchor2')) C.block += 7 * powerCount('anchor2');
  if (powerCount('thorncrown')) C.thorns += 3;
  if (powerCount('thorncrown2')) C.thorns += 5;
  const burnAll = powerCount('emberheart') * 2 + powerCount('emberheart2') * 3;
  if (burnAll) for (const foe of C.foes) if (!foe.dead) foe.burn += burnAll;
  drawCards(5 + powerCount('deepcurrent') + powerCount('deepcurrent2') + powerCount('ledger') * 0
    + (hasRelic('ledger') ? 1 : 0) + (first && hasRelic('quill') ? 1 : 0));
  checkCombatEnd();
}
function effectiveCost(inst) {
  const card = CARD_BY_ID[inst.id];
  if (C.firstCardFree) return 0;
  return cardCost(card, C.tide);
}
function damageFoe(foe, amount, opts) {
  if (foe.dead) return 0;
  let dmg = Math.max(0, Math.round(amount));
  if (foe.exp > 0 && !(opts && opts.raw)) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(foe.block, dmg);
  foe.block -= blocked;
  const dealt = dmg - blocked;
  foe.hp -= dealt;
  UI.floaterAtFoe(foe, dealt > 0 ? '-' + dealt : 'Blocked', dealt > 0 ? '#ffd9cf' : '#9fe8ff');
  if (dealt > 0) { Sound.hit(); UI.shakeFoe(foe); }
  if (foe.hp <= 0 && !foe.dead) {
    foe.dead = true; foe.hp = 0;
    if (foe.burn >= 12) unlockAchievement('pyromancer');
    UI.log(foe.def.n.replace(/^(ELITE|BOSS) · /, '') + ' sinks beneath the chart.');
  } else if (foe.def.boss && foe.phase === 1 && foe.hp <= foe.maxHp / 2) {
    foe.phase = 2; foe.moveIdx = 0;
    UI.log(foe.def.n.replace('BOSS · ', '') + ' changes — the water darkens!');
    Sound.boss();
  }
  return dealt;
}
function damagePlayer(amount) {
  let dmg = Math.max(0, Math.round(amount * (C.playerExp > 0 ? 1.5 : 1)));
  const blocked = Math.min(C.block, dmg);
  C.block -= blocked;
  const dealt = dmg - blocked;
  G.hp -= dealt; C.damageTaken += dealt;
  UI.floaterAtPlayer(dealt > 0 ? '-' + dealt : 'Blocked', dealt > 0 ? '#ff9d8a' : '#9fe8ff');
  if (dealt > 0) Sound.hurt(); else Sound.block();
  return dealt;
}
function applyCardFx(inst, target) {
  const card = CARD_BY_ID[inst.id];
  const fx = { ...(inst.upg ? card.uf : card.f) };
  if (card.tide === C.tide && fx.tideBonus) {
    for (const [k, v] of Object.entries(fx.tideBonus)) fx[k] = (fx[k] || 0) + v;
  }
  const foes = fx.all ? C.foes.filter((f) => !f.dead) : [target].filter(Boolean);
  if (fx.shift) { C.tide = (C.tide + fx.shift) % 4; Sound.tideShift(); UI.log('The tide turns: ' + TIDES[C.tide] + '.'); }
  if (fx.pow) { C.powers.push(fx.pow); UI.log(card.n + ' takes hold for the fight.'); }
  if (fx.b) { C.block += fx.b; Sound.block(); UI.floaterAtPlayer('+' + fx.b + ' Block', '#9fe8ff'); }
  if (fx.th) C.thorns += fx.th;
  if (fx.str) C.str += fx.str;
  if (fx.heal) { healPlayer(fx.heal); UI.floaterAtPlayer('+' + fx.heal + ' HP', '#7fe0a8'); }
  if (fx.e) C.energy += fx.e;
  if (fx.gold) { gainGold(fx.gold); Sound.coin(); }
  if (fx.self) damagePlayer(fx.self);
  if (fx.doubleBurn) for (const foe of C.foes) foe.burn *= 2;
  for (const foe of foes) {
    if (fx.burn) { foe.burn += fx.burn; Sound.burn(); UI.floaterAtFoe(foe, '🔥' + foe.burn, '#ffb26b'); }
    if (fx.exp) foe.exp += fx.exp;
    if (fx.wk) foe.wk += fx.wk;
  }
  if (fx.detonate && target) {
    const dmg = target.burn * fx.detonate;
    target.burn = 0;
    damageFoe(target, dmg);
  }
  if (fx.d) {
    let per = fx.d + C.str;
    if (C.playerWk > 0) per = Math.floor(per * 0.75);
    if (card.t === 'Attack' && !C.firstAtkUsed && (powerCount('ledger') || powerCount('ledger2'))) {
      per += powerCount('ledger') * 5 + powerCount('ledger2') * 8;
    }
    if (card.t === 'Attack') C.firstAtkUsed = true;
    for (const foe of foes) {
      let killed = false;
      for (let hit = 0; hit < (fx.h || 1); hit++) {
        if (foe.dead) break;
        damageFoe(foe, per);
        if (foe.dead) killed = true;
      }
      if (killed && fx.strOnKill) C.str += fx.strOnKill;
    }
  }
  if (fx.drawIfBurn && target && target.burn > 0) drawCards(fx.drawIfBurn);
  if (fx.dr) drawCards(fx.dr);
  return fx;
}
function playCard(handIndex, targetIdx) {
  const inst = C.hand[handIndex];
  if (!inst || C.over) return false;
  const card = CARD_BY_ID[inst.id];
  const cost = effectiveCost(inst);
  if (cost > C.energy) { UI.log('Not enough Energy for ' + card.n + '.'); return false; }
  const needsTarget = !card.f.all && (card.f.d || card.f.burn || card.f.exp || card.f.wk || card.f.detonate)
    && card.t !== 'Power';
  let target = null;
  if (needsTarget) {
    target = C.foes[targetIdx] && !C.foes[targetIdx].dead
      ? C.foes[targetIdx] : C.foes.find((f) => !f.dead);
    if (!target) return false;
  }
  C.energy -= cost;
  C.firstCardFree = false;
  C.hand.splice(handIndex, 1);
  C.selected = -1;
  Sound.card();
  const fx = applyCardFx(inst, target);
  if (card.t === 'Power' || fx.exh) C.exhaust.push(inst); else C.discard.push(inst);
  checkCombatEnd();
  UI.render();
  return true;
}
function currentMove(foe) {
  const pattern = foe.phase === 2 && foe.def.phase2 ? foe.def.phase2 : foe.def.moves;
  return pattern[foe.moveIdx % pattern.length];
}
function foeAct(foe) {
  const move = currentMove(foe);
  foe.moveIdx++;
  foe.block = 0;
  const diff = DIFFICULTIES[G.difficulty];
  const name = foe.def.n.replace(/^(ELITE|BOSS) · /, '');
  if (move.k === 'atk' || move.k === 'tide') {
    let per = move.v + foe.str + diff.dmgAdd;
    if (move.k === 'tide') per += C.tide === 2 ? 6 : C.tide === 0 ? -3 : 0;
    if (foe.wk > 0) per = Math.floor(per * 0.75);
    for (let hit = 0; hit < (move.h || 1); hit++) {
      if (G.hp <= 0) break;
      damagePlayer(per);
      if (C.thorns > 0 && !foe.dead) {
        const thornDmg = C.thorns * (powerCount('briarheart') ? 2 : 1);
        foe.hp -= thornDmg;
        UI.floaterAtFoe(foe, '🌵-' + thornDmg, '#b7e39a');
        if (foe.hp <= 0) { foe.dead = true; foe.hp = 0; UI.log(name + ' is torn apart by thorns.'); }
      }
    }
    UI.log(name + ' strikes for ' + per + (move.h > 1 ? '×' + move.h : '') + '.');
  } else if (move.k === 'block') { foe.block += move.v; UI.log(name + ' braces (+' + move.v + ' Block).'); }
  else if (move.k === 'buff') { foe.str += move.v; UI.log(name + ' grows stronger (+' + move.v + ' Strength).'); }
  else if (move.k === 'hex') {
    C.playerWk = (C.playerWk || 0) + (move.wk || 0);
    C.playerExp = (C.playerExp || 0) + (move.exp || 0);
    UI.log(name + ' hexes you' + (move.wk ? ' (Weak ' + move.wk + ')' : '') + (move.exp ? ' (Exposed ' + move.exp + ')' : '') + '.');
  } else if (move.k === 'summon') {
    if (C.foes.filter((f) => !f.dead).length < 3) {
      C.foes.push(makeFoe(move.who, G.act, C.rng));
      UI.log(name + ' calls ' + FOE_BY_ID[move.who].n + ' from the deep!');
    }
  } else if (move.k === 'mend') {
    foe.hp = Math.min(foe.maxHp, foe.hp + move.v);
    UI.floaterAtFoe(foe, '+' + move.v, '#7fe0a8');
    UI.log(name + ' mends itself.');
  }
  if (foe.exp > 0) foe.exp--;
  if (foe.wk > 0) foe.wk--;
}
function endTurn() {
  if (!C || C.over) return;
  C.discard.push(...C.hand); C.hand = [];
  C.selected = -1;
  // Burn ticks before foes act; then each foe takes its telegraphed move.
  for (const foe of C.foes) {
    if (foe.dead || foe.burn <= 0) continue;
    const tick = foe.burn + (hasRelic('emberoil') ? 1 : 0);
    foe.hp -= tick;
    UI.floaterAtFoe(foe, '🔥-' + tick, '#ffb26b');
    foe.burn = Math.max(0, foe.burn - 1);
    if (foe.hp <= 0) { foe.dead = true; foe.hp = 0; UI.log(foe.def.n + ' burns away.'); }
  }
  if (checkCombatEnd()) { UI.render(); return; }
  for (const foe of C.foes.slice()) {
    if (!foe.dead && G.hp > 0) foeAct(foe);
  }
  if (G.hp <= 0) { C.over = true; UI.onDefeat(); return; }
  if (checkCombatEnd()) { UI.render(); return; }
  if (C.playerWk > 0) C.playerWk--;
  if (C.playerExp > 0) C.playerExp--;
  // The tide advances; Heart of the Deep refuses to rest at Low.
  C.tide = (C.tide + 1) % 4;
  if (hasRelic('heartdeep') && C.tide === 0) C.tide = 1;
  Sound.tide = C.tide;
  startPlayerTurn(false);
  UI.log(TIDES[C.tide] + ' — turn ' + C.turn + '.');
  UI.render();
}
function checkCombatEnd() {
  if (!C || C.over) return true;
  if (G.hp <= 0) { C.over = true; UI.onDefeat(); return true; }
  if (C.foes.every((f) => f.dead)) {
    C.over = true;
    if (C.damageTaken === 0) unlockAchievement('untouchable');
    UI.onVictory();
    return true;
  }
  return false;
}
function usePotion(slot, targetIdx) {
  const id = G.potions[slot];
  if (!id || !C || C.over) return;
  G.potions[slot] = null;
  if (id === 'heal') { const amt = Math.round(G.maxHp * 0.3); healPlayer(amt); UI.floaterAtPlayer('+' + amt + ' HP', '#7fe0a8'); }
  if (id === 'block') { C.block += 14; Sound.block(); }
  if (id === 'bomb') for (const foe of C.foes) damageFoe(foe, 16);
  if (id === 'draw') { drawCards(3); C.energy += 1; }
  Sound.card();
  checkCombatEnd();
  UI.render();
}
function combatGoldReward(nodeType) {
  const diff = DIFFICULTIES[G.difficulty];
  let gold = nodeType === 'boss' ? 90 : nodeType === 'elite' ? 55 : C.rng.range(15, 25);
  gold = Math.round(gold * diff.goldMul * (hasRelic('coinpurse') ? 1.25 : 1));
  return gold;
}
function runScore() {
  const s = G.stats;
  return s.rooms * 40 + s.fights * 25 + s.elites * 120 + s.drafted * 10
    + Math.floor(s.goldEarned / 2) + (G.act - 1) * 400 + G.relics.length * 60;
}
