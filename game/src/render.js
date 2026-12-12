// Screens and HUD. Screenshot-first design: every system the game has —
// hand, Energy, tide, intents, relics, potions, deck/gold counters, the
// branching map — is visible in one frame, readable at a glance.
'use strict';
const UI = {
  logText: '', toastTimer: null,
  el(html) { const d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; },
  esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); },
  log(text) { this.logText = text; const n = document.getElementById('combat-log'); if (n) n.textContent = text; },
  toast(text) {
    const n = document.getElementById('combat-log');
    if (n) { n.textContent = text; }
    this.logText = text;
  },
  floater(x, y, text, color) {
    const box = document.getElementById('floaters');
    if (!box) return;
    const f = this.el(`<div class="floater" style="left:${x}px;top:${y}px;color:${color}">${text}</div>`);
    box.appendChild(f);
    setTimeout(() => f.remove(), 1100);
  },
  foePos(foe) {
    const idx = C.foes.indexOf(foe);
    const alive = C.foes.length;
    const base = alive === 1 ? 820 : alive === 2 ? 660 : 560;
    return { x: base + idx * 265, y: 300 };
  },
  floaterAtFoe(foe, text, color) { const p = this.foePos(foe); this.floater(p.x + 70, p.y, text, color); Sea.burst(p.x + 120, p.y + 90, '#ffd9cf', 14); },
  floaterAtPlayer(text, color) { this.floater(180, 300, text, color); },
  shakeFoe(foe) {
    const idx = C.foes.indexOf(foe);
    const node = document.querySelectorAll('.fighter.foe')[idx];
    if (node) { node.classList.remove('hit'); void node.offsetWidth; node.classList.add('hit'); }
  },
  render() {
    const app = document.getElementById('app');
    if (!G) { app.innerHTML = this.titleHtml(); this.bindTitle(); return; }
    const screens = {
      map: () => this.mapHtml(), combat: () => this.combatHtml(),
      draft: () => this.draftHtml(), shop: () => this.shopHtml(),
      event: () => this.eventHtml(), rest: () => this.restHtml(),
      bossRelic: () => this.bossRelicHtml(), end: () => this.endHtml(),
      difficulty: () => this.difficultyHtml(),
    };
    app.innerHTML = (screens[G.screen] || screens.map)();
    this.bindCommon();
    if (G.screen === 'combat') this.bindCombat();
    if (G.screen === 'map') this.bindMap();
    bindScreens(this);
  },
  hudHtml() {
    const relics = G.relics.map((id) => {
      const r = RELIC_BY_ID[id];
      return `<div class="relic-chip" title="${this.esc(r.n)} — ${this.esc(r.x)}">${r.i}</div>`;
    }).join('');
    const potions = G.potions.map((id, i) => id
      ? `<div class="potion-slot full" data-potion="${i}" title="${POTION_BY_ID[id].n} — ${POTION_BY_ID[id].x} (click in combat)">${POTION_BY_ID[id].i}</div>`
      : '<div class="potion-slot" title="Empty potion slot">·</div>').join('');
    const actLabel = G.endless ? `Endless · Floor ${G.floor}` : `${ACT_NAMES[Math.min(3, G.act)]} · Floor ${G.floor}`;
    return `<div id="hud">
      <span class="hp">❤️ ${G.hp}/${G.maxHp}</span>
      <span class="gold">🪙 ${G.gold}</span>
      <span class="where">${actLabel}</span>
      <div class="relic-bar">${relics || '<span style="color:#7fa8ba;font-size:15px">no relics yet</span>'}</div>
      <div class="spacer"></div>
      ${potions}
      <span class="pile" title="Cards in your deck">🂠 Deck ${G.deck.length}</span>
      ${C && G.screen === 'combat' ? `<span class="pile">Draw ${C.drawPile.length}</span><span class="pile">Discard ${C.discard.length}</span><span class="pile">Exhaust ${C.exhaust.length}</span>` : ''}
      <button class="icon-btn" id="btn-deck" title="View deck (D)">🂡</button>
      <button class="icon-btn" id="btn-help" title="How to play (H)">?</button>
      <button class="icon-btn" id="btn-mute" title="Mute (M)">${Sound.muted ? '🔇' : '🔊'}</button>
    </div>`;
  },
  bindCommon() {
    const deck = document.getElementById('btn-deck');
    if (deck) deck.onclick = () => this.showDeck();
    const help = document.getElementById('btn-help');
    if (help) help.onclick = () => this.showHelp();
    const mute = document.getElementById('btn-mute');
    if (mute) mute.onclick = () => { Sound.toggleMute(); this.render(); };
    document.querySelectorAll('[data-potion]').forEach((n) => {
      n.onclick = () => { if (G.screen === 'combat') usePotion(Number(n.dataset.potion)); };
    });
  },
  cardHtml(inst, opts) {
    const card = CARD_BY_ID[inst.id];
    const upg = inst.upg;
    const tideTag = card.tide !== undefined
      ? `<div class="tide-tag">🌊 ${TIDES[card.tide]}: −1 cost</div>` : '';
    const cost = opts && opts.cost !== undefined ? opts.cost : card.c;
    const cheap = cost < card.c ? ' tide-cheap' : '';
    return `<div class="card arch-${card.a} rarity-${card.r} ${opts && opts.cls ? opts.cls : ''}"
      ${opts && opts.data ? opts.data : ''} title="${this.esc(card.n)}">
      <div class="cost${cheap}">${cost}</div>
      <div class="cname">${card.n}${upg ? ' <span class="upg">+</span>' : ''}</div>
      <div class="art">${card.i}</div>
      <div class="ctype">${card.t} · ${card.r} · ${card.a}</div>
      <div class="ctext">${upg ? card.ux : card.x}</div>${tideTag}</div>`;
  },
  // ---------- title & difficulty ----------
  titleHtml() {
    const ach = loadAchievements();
    return `<div class="center-col">
      <div style="font-size:54px">🧭 🌊 🗼</div>
      <h1 class="logo">TIDEBOUND</h1>
      <div class="tagline">Chart the drowned tower with a deck of currents — the tide rises and falls
        every turn, and changes what every card costs and does.</div>
      <div style="font-size:19px;color:#f4e3b2;letter-spacing:1px">
        48 cards · 15 relics · 18 foes · 3 act bosses · 8 events · 3 tides + endless</div>
      <div style="display:flex;gap:16px">
        <button class="btn big" id="btn-play">▶ Chart the Tower</button>
        <button class="btn big ghost" id="btn-daily">📅 Daily Seed</button>
        <button class="btn big ghost" id="btn-how">How to Play</button>
      </div>
      <div style="color:#a9d8cf;font-size:16px">Mouse + keyboard · 1–5 play cards · E ends turn · D deck · M mute
        ${ach.length ? ` · 🏆 ${ach.length}/${ACHIEVEMENTS.length} achievements` : ''}</div>
    </div>`;
  },
  bindTitle() {
    document.getElementById('btn-play').onclick = () => { Sound.ensure(); Sound.startMusic(); this.pendingMode = 'normal'; this.showDifficulty(); };
    document.getElementById('btn-daily').onclick = () => { Sound.ensure(); Sound.startMusic(); this.pendingMode = 'daily'; this.showDifficulty(); };
    document.getElementById('btn-how').onclick = () => this.showHelp();
  },
  showDifficulty() {
    if (!G) newRun(1, 'rising');
    G.screen = 'difficulty';
    this.render();
  },
  difficultyHtml() {
    const bosses = [1, 2, 3].map((act) => {
      const b = bossForAct(act);
      return `<div style="text-align:center;width:300px"><div style="font-size:64px">${b.i}</div>
        <div style="font-size:19px;color:#ffd9cf">${b.n}</div>
        <div style="color:#a9d8cf;font-style:italic">${b.sub}</div></div>`;
    }).join('');
    const cards = Object.entries(DIFFICULTIES).map(([key, d]) => `
      <div class="panel diff-card" data-diff="${key}"><h3>${key === 'calm' ? '🌤️' : key === 'rising' ? '🌊' : '⛈️'} ${d.n}</h3>
      <p>${d.x}</p><p style="color:#ffd968">Gold ×${d.goldMul}</p></div>`).join('');
    return `<div class="center-col" style="gap:14px">
      <div class="screen-title">CHOOSE YOUR TIDE</div>
      <div class="screen-sub">Three acts, charted in full. These bosses wait at the top of each — plan from floor one.</div>
      <div style="display:flex;gap:26px">${bosses}</div>
      <div style="display:flex;gap:26px">${cards}</div>
      <div style="color:#a9d8cf">Seed <b id="seed-label" style="color:#fdf6dd"></b> · same seed, same tower · starter deck: 10 tide-charts</div>
    </div>`;
  },
  // ---------- map ----------
  mapHtml() {
    const showAll = G.showAllActs;
    const acts = showAll ? [0, 1, 2] : [Math.min(3, G.act) - 1];
    const cols = acts.map((ai) => this.actMapHtml(G.maps[ai], ai, showAll)).join('');
    return `${this.hudHtml()}
      <div id="map-wrap">
        <div style="text-align:center;padding-top:12px">
          <span class="screen-title" style="font-size:32px">${showAll ? 'THE WHOLE CHART — 3 ACTS' : ACT_NAMES[Math.min(3, G.act)].toUpperCase()}</span>
          ${showAll ? '' : `<span class="screen-sub" style="margin-left:16px">boss: ${bossForAct(Math.min(3, G.act)).n.replace('BOSS · ', '')} ${bossForAct(Math.min(3, G.act)).i}</span>`}
          <button class="btn ghost" id="btn-acts" style="margin-left:18px;padding:6px 18px;font-size:16px">${showAll ? 'This act' : 'All 3 acts'}</button>
        </div>
        <div style="position:absolute;inset:64px 30px 16px;display:flex;gap:20px">${cols}</div>
      </div>`;
  },
  actMapHtml(map, ai, compact) {
    const W = compact ? 390 : 1180, H = 560;
    const pos = (n) => ({ x: n.x * W, y: H - 44 - n.y * (H - 110) });
    let edges = '';
    for (const node of map.nodes) for (const eid of node.edges) {
      const a = pos(node), b = pos(nodeById(map, eid));
      edges += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${node.done ? '#7fe0a8' : '#2b7a99'}" stroke-width="3" stroke-dasharray="7 6" opacity="0.8"/>`;
    }
    const reachable = ai === Math.min(3, G.act) - 1 && !G.endless || ai === 2
      ? reachableNodes(map, G.currentNode).map((n) => n.id) : [];
    const nodes = map.nodes.map((n) => {
      const p = pos(n);
      const cls = ['map-node', n.type === 'boss' ? 'boss-node' : '', n.done ? 'done' : '',
        G.currentNode === n.id ? 'here' : '', reachable.includes(n.id) ? 'reachable' : ''].join(' ');
      const scale = compact ? 'transform:translate(-50%,-50%) scale(0.72);' : '';
      return `<div class="${cls}" style="left:${p.x}px;top:${p.y}px;${scale}" data-node="${n.id}" data-act="${ai}"
        title="${NODE_LABELS[n.type]}">${NODE_ICONS[n.type]}<span class="node-label">${NODE_LABELS[n.type]}</span></div>`;
    }).join('');
    const title = compact ? `<div style="text-align:center;font-size:19px;color:#f4e3b2;letter-spacing:2px">${ACT_NAMES[ai + 1].toUpperCase()}</div>` : '';
    return `<div style="position:relative;width:${W}px;height:${H + 30}px;margin:0 auto">${title}
      <svg width="${W}" height="${H}" style="position:absolute;left:0;top:26px">${edges}</svg>
      <div style="position:absolute;left:0;top:26px;width:${W}px;height:${H}px">${nodes}</div></div>`;
  },
  bindMap() {
    const actsBtn = document.getElementById('btn-acts');
    if (actsBtn) actsBtn.onclick = () => { G.showAllActs = !G.showAllActs; this.render(); };
    document.querySelectorAll('.map-node.reachable').forEach((n) => {
      n.onclick = () => this.enterNode(n.dataset.node);
    });
  },
  enterNode(nodeId) {
    const map = G.maps[Math.min(3, G.act) - 1];
    const node = nodeById(map, nodeId);
    if (!node) return;
    G.currentNode = nodeId;
    G.floor++;
    G.stats.rooms++;
    node.done = true;
    Sound.card();
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
      this.log(node.type === 'boss' ? bossForAct(Math.min(3, G.act)).n + ' rises from the deep!'
        : node.type === 'elite' ? 'An elite guards this room — a relic if you win.' : 'Something stirs in the flooded dark…');
      startCombat(encounterFor(node, G.rng), node.type);
      G.screen = 'combat';
    } else if (node.type === 'shop') { this.makeShop(); G.screen = 'shop'; }
    else if (node.type === 'event') { G.event = G.rng.pick(EVENTS); G.screen = 'event'; }
    else if (node.type === 'rest') { G.screen = 'rest'; }
    else if (node.type === 'treasure') {
      const relicId = randomRelic(G.rng, false);
      const gold = G.rng.range(35, 60);
      gainGold(gold);
      if (relicId) gainRelic(relicId);
      G.treasureNote = `💎 Treasure: +${gold} gold${relicId ? ' and the ' + RELIC_BY_ID[relicId].n + ' ' + RELIC_BY_ID[relicId].i : ''}.`;
      G.screen = 'map';
      this.toast(G.treasureNote);
    }
    this.render();
  },
  // ---------- combat ----------
  combatHtml() {
    const foes = C.foes.map((foe, i) => {
      const p = this.foePos(foe);
      const move = currentMove(foe);
      const status = [
        foe.block ? `<span class="status-chip">🛡 ${foe.block}</span>` : '',
        foe.burn ? `<span class="status-chip">🔥 Burn ${foe.burn}</span>` : '',
        foe.exp ? `<span class="status-chip">🎯 Exposed ${foe.exp}</span>` : '',
        foe.wk ? `<span class="status-chip">🌀 Weak ${foe.wk}</span>` : '',
        foe.str ? `<span class="status-chip">💪 Str +${foe.str}</span>` : '',
      ].join('');
      return `<div class="fighter foe ${foe.def.boss ? 'boss' : ''} ${foe.dead ? 'dead' : ''} ${C.selected >= 0 && !foe.dead ? 'targetable' : ''}"
        style="left:${p.x}px" data-foe="${i}">
        ${foe.dead ? '' : `<div class="intent ${intentClass(move)}" title="Next move">${intentText(move, foe, C.tide)}</div>`}
        <div class="body">${foe.def.i}</div>
        <div class="name">${foe.def.n}</div>
        <div class="sub">${foe.def.sub}</div>
        <div class="hpbar"><div class="fill" style="width:${Math.max(0, foe.hp / foe.maxHp * 100)}%"></div>
          <div class="num">❤️ ${foe.hp}/${foe.maxHp}</div></div>
        <div class="status-row">${status}</div></div>`;
    }).join('');
    const playerStatus = [
      C.block ? `<span class="status-chip">🛡 Block ${C.block}</span>` : '',
      C.str ? `<span class="status-chip">💪 Str +${C.str}</span>` : '',
      C.thorns ? `<span class="status-chip">🌵 Thorns ${C.thorns}</span>` : '',
      C.playerWk ? `<span class="status-chip">🌀 Weak ${C.playerWk}</span>` : '',
      C.playerExp ? `<span class="status-chip">🎯 Exposed ${C.playerExp}</span>` : '',
    ].join('');
    const powers = C.powers.map((pid) => {
      const card = CARDS.find((c) => c.f.pow === pid || c.uf.pow === pid);
      return `<span class="power-chip">${card ? card.i + ' ' + card.n : pid}</span>`;
    }).join('');
    const hand = C.hand.map((inst, i) => {
      const cost = effectiveCost(inst);
      const cls = (cost > C.energy ? 'unplayable ' : '') + (C.selected === i ? 'selected' : '');
      return this.cardHtml(inst, { cost, cls, data: `data-hand="${i}"` });
    }).join('');
    const orbs = Array.from({ length: Math.max(C.maxEnergy, C.energy) }, (_, i) =>
      `<div class="orb ${i < C.energy ? '' : 'spent'}">${i < C.energy ? '◆' : '·'}</div>`).join('');
    const pips = TIDES.map((_, i) => `<div class="tide-pip ${i === C.tide ? 'on' : ''}"></div>`).join('');
    return `${this.hudHtml()}
      <div id="combat-log">${this.esc(this.logText || 'Your move, cartographer.')}</div>
      <div id="powers-row">${powers}</div>
      <div id="arena">
        <div class="fighter" style="left:70px">
          <div class="body">🧑‍✈️</div>
          <div class="name">The Cartographer</div>
          <div class="sub">last chart-maker of the sunken city</div>
          <div class="hpbar"><div class="fill player" style="width:${Math.max(0, G.hp / G.maxHp * 100)}%"></div>
            <div class="num">❤️ ${G.hp}/${G.maxHp}</div></div>
          <div class="status-row">${playerStatus}</div>
        </div>
        ${foes}
      </div>
      <div id="hand-zone">
        <div id="energy-tide">
          <div id="energy-orbs">${orbs}</div>
          <div id="tide-meter"><span class="tide-name">🌊 ${TIDES[C.tide]}</span>
            <div class="tide-pips">${pips}</div>
            <div class="tide-next">next: ${TIDES[(C.tide + 1) % 4]} · tide cards −1 cost</div></div>
        </div>
        <div id="hand">${hand}</div>
        <div id="end-turn"><button class="btn" id="btn-end">End Turn ⏭</button>
          <div style="text-align:center;color:#a9d8cf;margin-top:6px">turn ${C.turn} · press E</div></div>
      </div>`;
  },
  bindCombat() {
    document.getElementById('btn-end').onclick = () => endTurn();
    document.querySelectorAll('[data-hand]').forEach((n) => {
      n.onclick = () => this.clickCard(Number(n.dataset.hand));
    });
    document.querySelectorAll('[data-foe]').forEach((n) => {
      n.onclick = () => {
        if (C.selected >= 0) playCard(C.selected, Number(n.dataset.foe));
      };
    });
  },
  clickCard(index) {
    const inst = C.hand[index];
    if (!inst) return;
    const card = CARD_BY_ID[inst.id];
    const needsTarget = !card.f.all && (card.f.d || card.f.burn || card.f.exp || card.f.wk || card.f.detonate) && card.t !== 'Power';
    const alive = C.foes.filter((f) => !f.dead);
    if (needsTarget && alive.length > 1 && C.selected !== index) {
      C.selected = index;
      this.log('Choose a target for ' + card.n + '.');
      this.render();
      return;
    }
    playCard(index, C.foes.findIndex((f) => !f.dead));
  },
  onVictory() {
    G.stats.fights++;
    const nodeType = C.nodeType;
    const gold = combatGoldReward(nodeType);
    gainGold(gold);
    Sound.coin();
    if (hasRelic('heartdeep')) healPlayer(4);
    let relicNote = '';
    if (nodeType === 'elite') {
      G.stats.elites++;
      if (G.stats.elites >= 3) unlockAchievement('elite-hunter');
      const relicId = randomRelic(G.rng, false);
      if (relicId && gainRelic(relicId)) relicNote = ` Relic: ${RELIC_BY_ID[relicId].i} ${RELIC_BY_ID[relicId].n}.`;
    }
    if (G.pendingRelicAfterFight) {
      G.pendingRelicAfterFight = false;
      const relicId = randomRelic(G.rng, false);
      if (relicId && gainRelic(relicId)) relicNote += ` Relic: ${RELIC_BY_ID[relicId].i} ${RELIC_BY_ID[relicId].n}.`;
    }
    const potionDrop = G.rng.chance(0.35) && G.potions.includes(null);
    if (potionDrop) {
      const pid = G.rng.pick(POTIONS).id;
      G.potions[G.potions.indexOf(null)] = pid;
      relicNote += ` Potion: ${POTION_BY_ID[pid].i} ${POTION_BY_ID[pid].n}.`;
    }
    G.rewardGold = gold;
    G.rewardNote = relicNote;
    if (nodeType === 'boss') {
      if (G.act === 1) unlockAchievement('first-chart');
      if (G.act === 2) unlockAchievement('deep-chart');
      G.bossChoices = RELICS.filter((r) => r.boss && !hasRelic(r.id)).map((r) => r.id);
      G.screen = 'bossRelic';
    } else {
      G.draft = draftChoices(G.rng, hasRelic('lens') ? 4 : 3);
      G.screen = 'draft';
    }
    this.render();
  },
  onDefeat() {
    Sound.lose();
    G.won = false;
    if (G.mode === 'daily') unlockAchievement('daily');
    G.screen = 'end';
    this.render();
  },
  // ---------- draft / shop / event / rest ----------
  draftHtml() {
    const cards = G.draft.map((id, i) =>
      `<div>${this.cardHtml({ id, upg: false }, { data: `data-draft="${i}"` })}</div>`).join('');
    return `${this.hudHtml()}<div class="center-col" style="padding-top:56px">
      <div class="screen-title">VICTORY — CHOOSE A CHART</div>
      <div class="screen-sub">+${G.rewardGold} gold.${this.esc(G.rewardNote || '')} A smaller deck draws its best cards more often — skipping is a strategy.</div>
      <div class="choice-row">${cards}</div>
      <button class="btn big ghost" id="btn-skip">Skip — keep the deck lean ⏭</button>
    </div>`;
  },
  shopHtml() {
    const s = G.shop;
    const cards = s.cards.map((item, i) => item.sold
      ? `<div class="sold">${this.cardHtml({ id: item.id, upg: false })}</div>`
      : `<div>${this.cardHtml({ id: item.id, upg: false }, { data: `data-buy-card="${i}"` })}
         <div class="price-tag">🪙 ${item.price}</div></div>`).join('');
    const relic = s.relic && !s.relic.sold
      ? `<button class="event-choice" id="buy-relic" style="width:520px">${RELIC_BY_ID[s.relic.id].i} <b>${RELIC_BY_ID[s.relic.id].n}</b> — ${RELIC_BY_ID[s.relic.id].x} <span class="odds">🪙 ${s.relic.price}</span></button>` : '';
    const potion = s.potion && !s.potion.sold
      ? `<button class="event-choice" id="buy-potion" style="width:520px">${POTION_BY_ID[s.potion.id].i} <b>${POTION_BY_ID[s.potion.id].n}</b> — ${POTION_BY_ID[s.potion.id].x} <span class="odds">🪙 ${s.potion.price}</span></button>` : '';
    const removalPrice = hasRelic('key') && !s.freeRemovalUsed ? 0 : 75 + G.removals * 25;
    return `${this.hudHtml()}<div class="center-col" style="padding-top:60px;gap:10px">
      <div class="screen-title" style="font-size:34px">🛒 THE FERRYMAN'S STALL</div>
      <div class="screen-sub">“Charts, relics, and one careful excision. You are always slightly too poor — that is the tide's joke.”</div>
      <div class="shop-grid">${cards}</div>
      <div style="display:flex;gap:18px">${relic}${potion}</div>
      <div style="display:flex;gap:16px">
        <button class="btn" id="buy-removal">✂️ Remove a card — 🪙 ${removalPrice}</button>
        <button class="btn ghost" id="btn-leave">Leave the stall ⏭</button>
      </div></div>`;
  },
  makeShop() {
    const rng = G.rng;
    const priceFor = (id) => CARD_BY_ID[id].r === 'rare' ? rng.range(140, 170)
      : CARD_BY_ID[id].r === 'uncommon' ? rng.range(70, 95) : rng.range(40, 60);
    G.shop = {
      cards: draftChoices(rng, 5).map((id) => ({ id, price: priceFor(id), sold: false })),
      relic: (() => { const id = randomRelic(rng, false); return id ? { id, price: rng.range(130, 170), sold: false } : null; })(),
      potion: { id: rng.pick(POTIONS).id, price: 45, sold: false },
      freeRemovalUsed: false,
    };
  },
  eventHtml() {
    const ev = G.event;
    const choices = ev.choices.map((choice, i) =>
      `<button class="event-choice" data-event="${i}"><b>${choice.label}</b> — <span class="odds">${choice.odds}</span></button>`).join('');
    return `${this.hudHtml()}<div class="center-col" style="padding-top:56px">
      <div style="font-size:84px">${ev.i}</div>
      <div class="screen-title">${ev.n.toUpperCase()}</div>
      <div style="max-width:760px;text-align:center;font-size:20px;line-height:1.5;color:#e8f7f1">${ev.story}</div>
      <div>${choices}</div></div>`;
  },
  restHtml() {
    const heal = Math.round(G.maxHp * 0.3);
    return `${this.hudHtml()}<div class="center-col" style="padding-top:56px">
      <div style="font-size:84px">🔥</div>
      <div class="screen-title">A DRY LANDING</div>
      <div class="screen-sub">The fire is small and the water is patient. Heal, or sharpen a chart — never both.</div>
      <div style="display:flex;gap:26px">
        <div class="panel diff-card" id="rest-heal"><h3>🛏️ Rest</h3><p>Heal ${heal} HP (30% of max).</p>
          <p style="color:#7fe0a8">❤️ ${G.hp} → ${Math.min(G.maxHp, G.hp + heal)}</p></div>
        <div class="panel diff-card" id="rest-upgrade"><h3>⚒️ Upgrade</h3><p>Upgrade a card in your deck forever.</p>
          <p style="color:#ffd968">Stronger charts, same deck.</p></div>
      </div></div>`;
  },
  bossRelicHtml() {
    const choices = (G.bossChoices || []).map((id) => {
      const r = RELIC_BY_ID[id];
      return `<div class="panel diff-card" data-boss-relic="${id}"><div style="font-size:64px">${r.i}</div>
        <h3 style="font-size:24px">${r.n}</h3><p>${r.x}</p></div>`;
    }).join('');
    const last = G.act >= 3 && !G.endless;
    return `${this.hudHtml()}<div class="center-col" style="padding-top:56px">
      <div class="screen-title">${last ? 'THE TOWER IS CHARTED!' : 'ACT CLEARED — CHOOSE A BOSS RELIC'}</div>
      <div class="screen-sub">+${G.rewardGold} gold. Power with a price — the deep always collects.</div>
      <div style="display:flex;gap:26px">${choices || '<div class="panel">No boss relics remain.</div>'}</div>
      ${last ? '<button class="btn big" id="btn-endless">♾️ Sail into Endless</button><button class="btn big ghost" id="btn-finish">Finish the chart 🏆</button>' : ''}
    </div>`;
  },
  endHtml() {
    const s = G.stats;
    const score = runScore() + (G.won ? 1000 : 0);
    let best = 0;
    try {
      best = Number(localStorage.getItem('tidebound-best') || 0);
      if (score > best) { best = score; localStorage.setItem('tidebound-best', String(best)); }
    } catch (e) { /* ignore */ }
    const ach = ACHIEVEMENTS.map(([id, label]) =>
      `<div class="ach-row ${G.achievements.includes(id) ? '' : 'locked'}">${G.achievements.includes(id) ? '🏆' : '🔒'} ${label}</div>`).join('');
    return `<div class="center-col" style="gap:10px">
      <div style="font-size:72px">${G.won ? '🏆' : '🌊'}</div>
      <div class="screen-title">${G.won ? 'THE CHART IS COMPLETE' : 'THE TIDE TAKES THE CHART'}</div>
      <div class="screen-sub">${G.won ? 'Above the water, a tower stands on your map that no one else can see.' : 'Your deck drifts down to join the archive. Chart again.'}</div>
      <div style="display:flex;gap:44px;align-items:flex-start">
        <table class="stats-table">
          <tr><td>Score</td><td>${score} (best ${best})</td></tr>
          <tr><td>Act / floor</td><td>${G.act} / ${G.floor}</td></tr>
          <tr><td>Rooms charted</td><td>${s.rooms}</td></tr>
          <tr><td>Fights won</td><td>${s.fights} (${s.elites} elites)</td></tr>
          <tr><td>Cards drafted</td><td>${s.drafted} · deck of ${G.deck.length}</td></tr>
          <tr><td>Relics</td><td>${G.relics.length}</td></tr>
          <tr><td>Gold earned</td><td>${s.goldEarned}</td></tr>
          <tr><td>Seed</td><td>${G.seed} · ${DIFFICULTIES[G.difficulty].n}${G.mode === 'daily' ? ' · Daily' : ''}</td></tr>
        </table>
        <div class="panel" style="padding:14px 22px">${ach}</div>
      </div>
      <div style="display:flex;gap:16px">
        <button class="btn big" id="btn-again">↻ Chart Again</button>
        <button class="btn big ghost" id="btn-deck-end">View Final Deck</button>
      </div></div>`;
  },
  // ---------- overlays ----------
  showOverlay(html) {
    const o = document.getElementById('overlay');
    o.innerHTML = html;
    o.classList.remove('hidden');
  },
  hideOverlay() { document.getElementById('overlay').classList.add('hidden'); },
  showDeck() {
    const cards = G.deck.map((inst) => this.cardHtml(inst)).join('');
    this.showOverlay(`<div class="panel" style="width:1120px;max-height:660px">
      <div class="screen-title" style="font-size:30px">YOUR DECK — ${G.deck.length} CHARTS</div>
      <div class="deck-grid">${cards}</div>
      <div style="text-align:center;margin-top:10px"><button class="btn" id="ov-close">Close</button></div></div>`);
    document.getElementById('ov-close').onclick = () => this.hideOverlay();
  },
  showHelp() {
    this.showOverlay(`<div class="panel" style="width:860px">
      <div class="screen-title" style="font-size:32px">HOW TO CHART</div>
      <div style="font-size:18px;line-height:1.55;color:#e8f7f1;margin-top:12px">
      <p>🌊 <b>The tide</b> advances every turn: Low → Rising → High → Ebbing. Cards with a tide tag cost 1 less at their tide, and some hit harder or draw. Hold a card one turn, or bend the tide with Call the Tide.</p>
      <p>⚔️ <b>Intents are exact.</b> Every foe shows its next move and number before you commit. Block resets each turn; Burn ticks before foes act; Exposed = +50% damage taken; Weak = −25% dealt.</p>
      <p>🂡 <b>Your deck is your character.</b> Draft 1 of 3 after fights — or skip and stay lean. Remove cards at shops (75g, +25 each time), upgrade at rest sites, chase relics from elites.</p>
      <p>🔥 <b>Three archetypes:</b> Ember burns then detonates, Tide blocks and draws, Thorn punishes every hit. Commit, and the tower opens.</p>
      <p>⌨️ Click a card, then a foe. Keys 1–5 play, E ends turn, D deck, H help, M mute, Esc closes.</p></div>
      <div style="text-align:center;margin-top:14px"><button class="btn" id="ov-close">Close</button></div></div>`);
    document.getElementById('ov-close').onclick = () => this.hideOverlay();
  },
  pickFromDeck(title, onPick) {
    const cards = G.deck.map((inst, i) => this.cardHtml(inst, { data: `data-pick="${i}"` })).join('');
    this.showOverlay(`<div class="panel" style="width:1120px;max-height:660px">
      <div class="screen-title" style="font-size:30px">${title}</div>
      <div class="deck-grid">${cards}</div>
      <div style="text-align:center;margin-top:10px"><button class="btn ghost" id="ov-close">Cancel</button></div></div>`);
    document.getElementById('ov-close').onclick = () => this.hideOverlay();
    document.querySelectorAll('[data-pick]').forEach((n) => {
      n.onclick = () => { this.hideOverlay(); onPick(Number(n.dataset.pick)); };
    });
  },
};
