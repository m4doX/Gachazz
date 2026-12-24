/* Nightfold Vigil — engine.
   Save state, idle income, the summon pool and the auto-battle.
   Nothing here touches the DOM; ui.js reads from here. */

const UP = Object.fromEntries(UPGRADES.map(u => [u.id, u]));
const SAVE_KEY = 'nightfold.vigil.v1';
const IDLE_CAP_H = 8;

const STARTER = ['hana', 'akane', 'umi', 'kasumi'];

/* Upgrade levels are built from the upgrade list, never written out by hand.
   A list that gains an entry would otherwise leave old saves — and, as it
   turned out, new games — without a level for it, and `UP.x.per * undefined`
   is NaN, which multiplies silently through every stat it touches instead of
   failing where you could see it. */
function upZero() {
  const o = {};
  UPGRADES.forEach(u => { o[u.id] = 0; });
  return o;
}

function freshState() {
  const s = {
    v: 1,
    starlight: 2400, ember: 700, dust: 0, seals: 0,
    arms: {}, rites: {}, look: freshLook(),
    /* Kept beside the counts rather than inside them. state.arms has always
       been a plain tally of copies and a dozen places read it that way; two
       more maps migrate from any old save without touching one of them. */
    armLv: {}, armRef: {}, armBought: {},
    owned: {}, team: STARTER.slice(), depth: 0, stage: 1, advance: true,
    pity5: 0, pity4: 0, guaranteed: false, focus: 'kagari',
    /* The armoury gate keeps its own count of everything. Sharing pity between
       two banners would mean a run of weapon pulls quietly paying for a
       character, which is not a gate either of them agreed to. */
    wpity5: 0, wpity4: 0, wguar: false, wfocus: 'foxfire',
    up: upZero(),
    stats: { pulls: 0, five: 0, clears: 0, best: 0, taps: 0, wpulls: 0, wfive: 0, exped: 0, ups: 0 },
    lastTick: Date.now(), firstRun: true
  };
  STARTER.forEach(id => { s.owned[id] = { level: 1, res: 0, copies: 1, arm: null }; });
  return s;
}

let state = freshState();

/* ------------------------------------------------------------ persistence */

/* The save runs every ten seconds by itself and there is no save button, so
   the only thing a player can go on is being told. These two stamps are what
   the menu reads to say so. */
let savedAt = 0, savedFail = false;

function save() {
  state.lastTick = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    savedAt = Date.now(); savedFail = false;
  } catch (e) {
    savedFail = true;            /* private mode, or the quota is full */
  }
}

function adopt(raw) {
  if (!raw || typeof raw !== 'object' || !raw.owned) return false;
  const base = freshState();
  /* Hold on to the fresh tallies before the merge. `Object.assign(base, raw)`
     replaces base.stats with raw's OBJECT, so the later line that looked like
     it was filling in missing counters was in fact assigning raw.stats onto
     itself: a no-op that quietly dropped every default. Harmless while the
     keys never changed, and NaN the moment one was added. */
  const freshStats = base.stats;
  state = Object.assign(base, raw);
  state.up = Object.assign(upZero(), raw.up || {});
  for (const k in state.up) {                  /* a stray null would poison every stat */
    if (typeof state.up[k] !== 'number' || !isFinite(state.up[k])) state.up[k] = 0;
  }
  state.stats = Object.assign({}, freshStats, raw.stats || {});
  for (const k in state.stats) {               /* the same guard the upgrades get */
    if (typeof state.stats[k] !== 'number' || !isFinite(state.stats[k])) state.stats[k] = 0;
  }
  state.arms = raw.arms || {};
  state.armLv = raw.armLv || {};
  state.armRef = raw.armRef || {};
  /* A save from before the forge counted its own output: assume everything
     held was forged, which leaves every price exactly where it stands today. */
  state.armBought = raw.armBought || Object.assign({}, state.arms);
  state.look = Object.assign(freshLook(), raw.look || {});
  ['frames', 'titles', 'plates', 'told'].forEach(k => {
    if (!Array.isArray(state.look[k])) state.look[k] = [];
  });
  /* a frame or title that left the game must not leave a dead id behind */
  state.look.frames = state.look.frames.filter(id => FRAME[id]);
  state.look.titles = state.look.titles.filter(id => TITLE[id]);
  state.look.plates = state.look.plates.filter(id => PLATE[id]);
  /* A weapon sold or renamed out of the game must not leave numbers behind,
     and a level past a cap that moved must come back down. */
  for (const k in state.armLv) {
    if (!WEAP[k]) { delete state.armLv[k]; continue; }
    const v = Math.floor(state.armLv[k]);
    state.armLv[k] = (isFinite(v) && v >= 1) ? Math.min(v, RARITY[WEAP[k].rarity].cap) : 1;
  }
  for (const k in state.armRef) {
    if (!WEAP[k]) { delete state.armRef[k]; continue; }
    const v = Math.floor(state.armRef[k]);
    state.armRef[k] = (isFinite(v) && v >= 0) ? Math.min(v, ARM_REF_MAX) : 0;
  }
  for (const k in state.armBought) {
    if (!WEAP[k]) { delete state.armBought[k]; continue; }
    const v = Math.floor(state.armBought[k]);
    state.armBought[k] = (isFinite(v) && v >= 0) ? v : 0;
  }
  state.rites = raw.rites || {};
  state.seals = raw.seals || 0;
  /* saves written before the armoury existed carry no arm field */
  for (const id in state.owned) {
    const o = state.owned[id];
    if (!('arm' in o)) o.arm = null;
    if (o.arm && !WEAP[o.arm]) o.arm = null;
  }
  /* A save written before the armoury gate has no vow, and one written
     against a signature that later changed name would point at nothing. */
  if (!WEAP[state.wfocus] || !WEAP[state.wfocus].sig) state.wfocus = WPOOL[5][0];
  state.team = (raw.team || []).slice(0, 4);
  while (state.team.length < 4) state.team.push(null);
  state.team = state.team.map(id => (id && state.owned[id]) ? id : null);
  if (!state.team.some(Boolean)) state.team = Object.keys(state.owned).slice(0, 4);
  return true;
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return adopt(JSON.parse(raw));
  } catch (e) { /* unreadable save: start clean rather than fail */ }
  return false;
}

function wipe() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
  state = freshState();
}

/* ---------------------------------------------------------------- rites */
/* Bought with gems, so every rite is a summon you chose not to take. */

function riteLeft(id) {
  const end = state.rites[id];
  return end && end > Date.now() ? (end - Date.now()) / 1000 : 0;
}
function activeRites() { return RITES.filter(r => riteLeft(r.id) > 0); }
function riteMod(key) {
  return activeRites().reduce((n, r) => n + (r.mods[key] || 0), 0);
}
function buyRite(id) {
  const r = RITE[id];
  if (!r || state.starlight < r.cost) return false;
  state.starlight -= r.cost;
  const from = Math.max(Date.now(), state.rites[id] || 0);
  state.rites[id] = from + r.mins * 60000;   /* buying again extends it */
  return true;
}

/* ------------------------------------------------------------- economy */

function rates() {
  const d = state.depth, boon = 1 + riteMod('income');
  return {
    star: F.idleStarlight(d) * (1 + UP.starwell.per * state.up.starwell) * boon,
    ember: F.idleEmber(d) * (1 + UP.emberforge.per * state.up.emberforge) * boon
  };
}

/* Returns what was earned while the tab was shut, or null if it was moments. */
function collectOffline() {
  const gap = Math.min((Date.now() - (state.lastTick || Date.now())) / 1000, IDLE_CAP_H * 3600);
  if (gap < 60) { state.lastTick = Date.now(); return null; }
  const r = rates();
  const star = Math.floor(r.star * gap), ember = Math.floor(r.ember * gap);
  state.starlight += star; state.ember += ember; state.lastTick = Date.now();
  return { seconds: gap, star, ember, capped: gap >= IDLE_CAP_H * 3600 - 2 };
}

function accrue(dt) {
  const r = rates();
  state.starlight += r.star * dt;
  state.ember += r.ember * dt;
}

/* The tap. A short combo window rewards actually being here. */
let comboCount = 0, comboUntil = 0;
function channel() {
  const now = performance.now();
  comboCount = now < comboUntil ? Math.min(comboCount + 1, 24) : 1;
  comboUntil = now + 1400;
  const mult = 1 + Math.min(comboCount, 24) * 0.085;        /* up to about x3 */
  const gain = (3 + rates().star * 2.2) * mult;
  state.starlight += gain;
  state.stats.taps++;
  return { gain, mult, combo: comboCount };
}
function comboNow() { return performance.now() < comboUntil ? comboCount : 0; }

function upgradeCost(id) { return F.upgradeCost(UP[id], state.up[id]); }
function buyUpgrade(id) {
  const u = UP[id];
  if (state.up[id] >= u.max) return false;
  const c = upgradeCost(id);
  const gems = u.pay === 'gems';                /* only the Long Vigil, so far */
  if ((gems ? state.starlight : state.ember) < c) return false;
  if (gems) state.starlight -= c; else state.ember -= c;
  state.up[id]++; return true;
}

/* Gems outrun their only sink once the roster fills out, while gold stays
   tight for the whole game — levels and five-star arms eat it. The font turns
   the surplus into the shortage at a deliberate loss, so it is a release valve
   and never a better way to earn than simply playing. Both sides are priced
   off current income, so the offer keeps its meaning at any depth. */
/* Echo Dust is earned forever — every duplicate past resonance VI, every
   weapon melted down — but everything it buys is a duplicate, so a finished
   roster earns it with nowhere to put it. This is that nowhere. */
function dustOffer() {
  return { give: 2500, cost: 40 };
}
function grindDust() {
  const d = dustOffer();
  if (state.dust < d.cost) return 0;
  state.dust -= d.cost;
  state.starlight += d.give;
  return d.give;
}

function fontOffer() {
  const r = rates(), mins = 30;
  return {
    mins,
    give: Math.max(900, Math.round(r.ember * 60 * mins / 100) * 100),
    cost: Math.max(750, Math.round(r.star * 60 * mins * 1.3 / 50) * 50)
  };
}
function buyFont() {
  const o = fontOffer();
  if (state.starlight < o.cost) return false;
  state.starlight -= o.cost; state.ember += o.give;
  return o;
}

/* -------------------------------------------------------------- roster */

function unitStats(id) {
  const o = state.owned[id], ch = BY_ID[id];
  if (!o || !ch) return null;
  const R = RARITY[ch.rarity], ro = ROLES[ch.role], rm = F.resonanceMult(o.res);
  const w = (o.arm && WEAP[o.arm]) ? armMods(o.arm) : {};
  return {
    atk: F.statAt(R.atk * ro.atk, o.level) * rm
         * (1 + UP.prism.per * state.up.prism + UP.vigil.per * state.up.vigil
            + UP.deepwatch.per * state.up.deepwatch
            + (w.atk || 0) + riteMod('atk')),
    hp:  F.statAt(R.hp  * ro.hp,  o.level) * rm
         * (1 + UP.sigil.per * state.up.sigil + UP.vigil.per * state.up.vigil
            + UP.deepwatch.per * state.up.deepwatch
            + (w.hp || 0) + riteMod('hp')),
    def: F.statAt(R.def * ro.def, o.level) * rm * (1 + (w.def || 0)),
    spd: ro.spd * (1 + UP.chrono.per * state.up.chrono + (w.spd || 0) + riteMod('spd')),
    crit: w.crit || 0,
    cdCut: w.cd || 0
  };
}

/* --------------------------------------------------------------- armoury */

function armsOwned(wid) { return state.arms[wid] || 0; }
function armLevel(wid) { return state.armLv[wid] || 1; }
function armRefine(wid) { return state.armRef[wid] || 0; }
function armCap(wid) { return WEAP[wid] ? RARITY[WEAP[wid].rarity].cap : 1; }
function armLevelCost(wid) { return F.armLevelCost(armLevel(wid), WEAP[wid].rarity); }

/* What the weapon actually gives, once its level and refinement are counted.
   `cd` is deliberately left alone: it is a whole turn off a cooldown, and
   multiplying it would hand a fully refined staff twelve free turns. */
function armMods(wid) {
  const w = WEAP[wid];
  if (!w) return {};
  const k = F.armGain(armLevel(wid), armRefine(wid));
  const out = {};
  for (const key in w.mods) out[key] = key === 'cd' ? w.mods[key] : w.mods[key] * k;
  return out;
}

function armLevelUp(wid, times) {
  const cap = armCap(wid);
  let n = 0;
  while (n < times && armLevel(wid) < cap) {
    const c = armLevelCost(wid);
    if (state.ember < c) break;
    state.ember -= c;
    state.armLv[wid] = armLevel(wid) + 1;
    n++;
  }
  return n;
}

function armLevelsAfford(wid) {
  const cap = armCap(wid);
  let lv = armLevel(wid), purse = state.ember, n = 0;
  while (lv < cap) {
    const c = F.armLevelCost(lv, WEAP[wid].rarity);
    if (purse < c) break;
    purse -= c; lv++; n++;
  }
  return n;
}

/* Refining eats a spare copy. That is the whole decision: a duplicate is
   either a second weapon for a second character or a deeper version of the
   one you have, and it cannot be both. Characters do not face this because a
   character cannot stand in two posts at once. */
function armCanRefine(wid) {
  return armRefine(wid) < ARM_REF_MAX && armsFree(wid) >= 1 && armsOwned(wid) >= 2;
}
/* How many copies could go to the pot: the spare ones, never the last one you
   hold. A carried copy is not spare, so nobody loses a weapon off a character. */
function armMeltable(wid) { return Math.max(0, Math.min(armsFree(wid), armsOwned(wid) - 1)); }
function armMeltValue(wid) { return (ARM_DUST[WEAP[wid].rarity] || 0) * armMeltable(wid); }
function armMelt(wid) {
  const n = armMeltable(wid);
  if (!n) return 0;
  const dust = (ARM_DUST[WEAP[wid].rarity] || 0) * n;
  state.arms[wid] = armsOwned(wid) - n;
  state.dust += dust;
  return dust;
}

function armRefineUp(wid) {
  if (!armCanRefine(wid)) return false;
  state.arms[wid] = armsOwned(wid) - 1;
  state.armRef[wid] = armRefine(wid) + 1;
  return true;
}
function armsEquipped(wid) {
  return Object.keys(state.owned).filter(id => state.owned[id].arm === wid).length;
}
function armsFree(wid) { return armsOwned(wid) - armsEquipped(wid); }

/* The forge charges by how many it has ALREADY made you, not by how many you
   are holding. Keying it to the current count meant anything that consumed a
   copy — refining, and now melting — quietly reset the price, so a weapon
   could be bought, melted and bought again at the base rate forever. */
function armPrice(wid) {
  const w = WEAP[wid], n = state.armBought[wid] || 0;
  return {
    ember: Math.round(w.ember * Math.pow(ARM_PRICE_GROWTH, n)),
    seals: w.seals ? Math.round(w.seals * Math.pow(1.45, n)) : 0
  };
}
function buyWeapon(wid) {
  const p = armPrice(wid);
  if (state.ember < p.ember || state.seals < p.seals) return false;
  state.ember -= p.ember; state.seals -= p.seals;
  state.arms[wid] = armsOwned(wid) + 1;
  state.armBought[wid] = (state.armBought[wid] || 0) + 1;
  return true;
}
function equipWeapon(charId, wid) {
  const o = state.owned[charId];
  if (!o) return false;
  if (!wid) { o.arm = null; return true; }
  if (o.arm === wid) return true;
  if (armsFree(wid) < 1) return false;
  o.arm = wid;
  return true;
}

/* ------------------------------------------------------- bought duplicates */

function dupePriceFor(id) {
  const o = state.owned[id];
  return o && o.res < 6 ? F.dupePrice(BY_ID[id].rarity, o.res) : null;
}
function buyDupe(id) {
  const price = dupePriceFor(id);
  if (price === null || state.dust < price) return null;
  state.dust -= price;
  return grant(id);
}

function unitPower(id) {
  const s = unitStats(id);
  return s ? Math.round(s.atk * 2.2 + s.hp * 0.28 + s.def * 1.6) : 0;
}
function teamPower() {
  return state.team.filter(Boolean).reduce((n, id) => n + unitPower(id), 0);
}

function levelCost(id) {
  const o = state.owned[id], ch = BY_ID[id];
  return F.levelCost(o.level, ch.rarity);
}
function maxLevel(id) { return RARITY[BY_ID[id].rarity].cap; }

function levelUp(id, times) {
  let done = 0;
  for (let i = 0; i < (times || 1); i++) {
    const o = state.owned[id];
    if (o.level >= maxLevel(id)) break;
    const c = levelCost(id);
    if (state.ember < c) break;
    state.ember -= c; o.level++; done++;
  }
  return done;
}
/* How many levels the ember on hand would buy. */
function affordableLevels(id) {
  const o = state.owned[id], cap = maxLevel(id);
  let purse = state.ember, lv = o.level, n = 0;
  while (lv < cap) {
    const c = F.levelCost(lv, BY_ID[id].rarity);
    if (purse < c) break;
    purse -= c; lv++; n++;
  }
  return n;
}

/* --------------------------------------------------------------- summon */

function grant(id) {
  const ch = BY_ID[id];
  let fresh = false, res = 0, dust = 0;
  const o = state.owned[id];
  if (!o) { state.owned[id] = { level: 1, res: 0, copies: 1 }; fresh = true; }
  else {
    o.copies++;
    if (o.res < 6) { o.res++; res = o.res; }
    else { dust = RARITY[ch.rarity].dust; state.dust += dust; }
  }
  if (fresh) {
    const slot = state.team.indexOf(null);
    if (slot >= 0) state.team[slot] = id;
  }
  return { id, ch, fresh, res, dust };
}

function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

function rollOnce() {
  state.pity5++; state.pity4++;
  let p5 = PITY.base;
  if (state.pity5 >= PITY.hard) p5 = 1;
  else if (state.pity5 > PITY.soft) p5 += (state.pity5 - PITY.soft) * PITY.softStep;

  const r = Math.random();
  let id, rarity;
  if (r < p5) {
    rarity = 5;
    if (state.guaranteed) { id = state.focus; state.guaranteed = false; }
    else if (Math.random() < PITY.vow) { id = state.focus; }
    else { id = pick(POOL[5].filter(x => x !== state.focus)); state.guaranteed = true; }
    state.pity5 = 0; state.pity4 = 0; state.stats.five++;
  } else if (state.pity4 >= PITY.four || r < p5 + 0.085) {
    rarity = 4; id = pick(POOL[4]); state.pity4 = 0;
  } else {
    rarity = 3; id = pick(POOL[3]);
  }
  state.stats.pulls++;
  const g = grant(id);
  g.rarity = rarity;
  return g;
}

/* The armoury gate. Deliberately the same shape as rollOnce above, down to
   the vow and the certainty that follows a missed one: the player learned one
   set of odds and should not have to learn a second. Only the prize differs,
   and a duplicate weapon is a second copy to hang on a second character
   rather than a resonance, because a weapon is a thing and not a person. */
function rollWeaponOnce() {
  state.wpity5++; state.wpity4++;
  let p5 = PITY.base;
  if (state.wpity5 >= PITY.hard) p5 = 1;
  else if (state.wpity5 > PITY.soft) p5 += (state.wpity5 - PITY.soft) * PITY.softStep;

  const r = Math.random();
  let id, rarity;
  if (r < p5) {
    rarity = 5;
    if (state.wguar) { id = state.wfocus; state.wguar = false; }
    else if (Math.random() < PITY.vow) { id = state.wfocus; }
    else { id = pick(WPOOL[5].filter(x => x !== state.wfocus)); state.wguar = true; }
    state.wpity5 = 0; state.wpity4 = 0; state.stats.wfive++;
  } else if (state.wpity4 >= PITY.four || r < p5 + 0.085) {
    rarity = 4; id = pick(WPOOL[4]); state.wpity4 = 0;
  } else {
    rarity = 3; id = pick(WPOOL[3]);
  }
  state.stats.wpulls++;
  state.arms[id] = (state.arms[id] || 0) + 1;
  return { id, rarity, arm: true, copies: state.arms[id], fresh: state.arms[id] === 1 };
}

function summonWeapon(n) {
  const cost = n === 10 ? COST.ten : COST.one * n;
  if (state.starlight < cost) return null;
  state.starlight -= cost;
  const out = [];
  for (let i = 0; i < n; i++) out.push(rollWeaponOnce());
  return out;
}

function summon(n) {
  const cost = n === 10 ? COST.ten : COST.one * n;
  if (state.starlight < cost) return null;
  state.starlight -= cost;
  const out = [];
  for (let i = 0; i < n; i++) out.push(rollOnce());
  return out;
}

function exchange(id) {
  const ch = BY_ID[id];
  const price = EXCHANGE[ch.rarity];
  if (!price || state.dust < price) return null;
  state.dust -= price;
  return grant(id);
}

/* --------------------------------------------------------------- battle */

const TICK = 100;            /* ms between engine steps */
const GAUGE = 1000;
const CRIT_MULT = 1.65;

function zoneOf(stage) { return ZONES[Math.floor((stage - 1) / 10) % ZONES.length]; }
function zoneTier(stage) { return Math.floor((stage - 1) / (10 * ZONES.length)); }
function zoneName(stage) {
  const t = zoneTier(stage);
  return zoneOf(stage).name + (t ? ' ' + ['', 'II', 'III', 'IV', 'V', 'VI'][Math.min(t, 5)] : '');
}
function isBossStage(stage) { return stage % 10 === 0; }

function makeFoes(stage) {
  const z = zoneOf(stage), boss = isBossStage(stage);
  if (boss) return [{
    key: 'b', name: z.boss, shape: 'boss', element: z.element, boss: true,
    maxHp: F.foeHp(stage, 'boss'), atk: F.foeAtk(stage, 'boss'), def: F.foeDef(stage) * 1.15,
    spd: F.foeSpd('boss')
  }].map(prepFoe);
  return FOE_SHAPES.map((shape, i) => prepFoe({
    key: 'f' + i, name: z.foes[i], shape, element: z.element, boss: false,
    maxHp: F.foeHp(stage, shape), atk: F.foeAtk(stage, shape), def: F.foeDef(stage),
    spd: F.foeSpd(shape)
  }));
}
function prepFoe(f) {
  f.side = 'foe'; f.hp = f.maxHp; f.gauge = 120 + Math.random() * 280;
  f.shield = 0; f.buffs = []; f.energy = 0; f.alive = true; f.art = foeSVG(f.shape, f.element, f.boss);
  return f;
}

function makeAllies() {
  return state.team.filter(Boolean).map((id, i) => {
    const ch = BY_ID[id], s = unitStats(id);
    return {
      side: 'ally', key: 'a' + i, id, ch, name: ch.name, element: ch.element, role: ch.role,
      maxHp: Math.round(s.hp), hp: Math.round(s.hp), atk: s.atk, def: s.def, spd: s.spd,
      critBonus: s.crit, cdCut: s.cdCut, arm: state.owned[id].arm,
      gauge: 420 + i * 55, energy: 1, shield: 0, buffs: [], alive: true
    };
  });
}

let battle = null;

function startBattle(stage, trial) {
  battle = {
    stage, zone: trial ? trial.name : zoneName(stage), boss: trial ? true : isBossStage(stage),
    trial: trial || null,
    allies: makeAllies(),
    foes: trial ? [trialFoe(trial)] : makeFoes(stage),
    over: false, won: false, elapsed: 0, pops: [], log: [], holdUntil: 0
  };
  if (!battle.allies.length) { battle.over = true; battle.won = false; battle.empty = true; }
  return battle;
}

function living(list) { return list.filter(u => u.alive); }

function buffValue(u, type) {
  return u.buffs.reduce((n, b) => b.type === type ? n + b.value : n, 0);
}
function tickBuffs(u) {
  u.buffs = u.buffs.filter(b => --b.turns > 0);
}

function pop(u, text, kind) {
  battle.pops.push({ key: u.key, text, kind, born: performance.now() });
  if (battle.pops.length > 26) battle.pops.shift();
}
function say(text) {
  battle.log.push(text);
  if (battle.log.length > 40) battle.log.shift();
}

function dealDamage(src, tgt, mult, opts) {
  opts = opts || {};
  const atk = src.atk * (1 + buffValue(src, 'atk'));
  const def = tgt.def * (1 - Math.min(0.5, buffValue(tgt, 'defDown'))) * (1 + buffValue(tgt, 'def'));
  const em = F.elementMult(src.element, tgt.element);
  const critRate = 0.05 + buffValue(src, 'crit') + (src.critBonus || 0) + (opts.crit || 0);
  const crit = Math.random() < critRate;
  let dmg = F.damage(atk, mult, def, em, crit ? CRIT_MULT : 1);

  /* A trial's standing condition: the element it names strikes true and
     nothing else does. Applied here rather than to the attacker's stats so
     it covers every skill, every hit of a multi, and never leaks into the
     ladder. */
  if (typeof trialDamageScale === 'function') {
    const ts = trialDamageScale(src);
    /* No Math.max(1) here. F.damage floors at 1 so that a hit always does
       something, which is right on the ladder and wrong here: a floor of 1
       times four allies times a hundred swings is a win by attrition, and
       the condition would mean nothing again. */
    if (ts !== 1) dmg = Math.floor(dmg * ts);
  }

  if (tgt.shield > 0) {
    const used = Math.min(tgt.shield, dmg);
    tgt.shield -= used; dmg -= used;
    if (used) pop(tgt, '-' + fmt(used), 'shield');
  }
  if (dmg > 0) {
    tgt.hp -= dmg;
    pop(tgt, (crit ? '✦' : '') + fmt(dmg), crit ? 'crit' : (em > 1 ? 'strong' : em < 1 ? 'weak' : 'hit'));
  }
  if (tgt.hp <= 0) { tgt.hp = 0; tgt.alive = false; pop(tgt, 'down', 'down'); }
  return dmg;
}

function healTarget(src, tgt, amount) {
  const before = tgt.hp;
  tgt.hp = Math.min(tgt.maxHp, tgt.hp + amount);
  const got = Math.round(tgt.hp - before);
  if (got > 0) pop(tgt, '+' + fmt(got), 'heal');
}

function chooseFoeTarget(foes) {
  const alive = living(foes);
  if (!alive.length) return null;
  /* finish what is nearly down, otherwise the sturdiest thing on the field */
  alive.sort((a, b) => a.hp - b.hp);
  return alive[0].hp / alive[0].maxHp < 0.3 ? alive[0] : alive[alive.length - 1];
}
function chooseAllyTarget(allies) {
  const taunting = living(allies).filter(u => buffValue(u, 'taunt') > 0);
  const pool = taunting.length ? taunting : living(allies);
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

function act(u, mine, theirs) {
  tickBuffs(u);
  if (!u.alive) return;

  /* burn resolves on the burning unit's own turn */
  const burn = u.buffs.find(b => b.type === 'burn');
  if (burn) {
    u.hp -= burn.value;
    pop(u, fmt(burn.value), 'burn');
    if (u.hp <= 0) { u.hp = 0; u.alive = false; pop(u, 'down', 'down'); return; }
  }

  if (u.side === 'foe') {
    const t = chooseAllyTarget(theirs);
    if (t) dealDamage(u, t, u.boss && u.energy >= 3 ? 1.75 : 1, {});
    if (u.boss) { u.energy = u.energy >= 3 ? 0 : u.energy + 1; }
    return;
  }

  const sk = u.ch.skill;
  const cd = Math.max(2, sk.cd - (u.cdCut || 0));
  const hurt = living(mine).filter(a => a.hp < a.maxHp * 0.92);
  const wantsHeal = (sk.kind === 'heal') && hurt.length > 0;
  const ready = u.energy >= cd && (sk.kind !== 'heal' || wantsHeal);

  if (!ready) {
    const t = chooseFoeTarget(theirs);
    if (t) dealDamage(u, t, 1, {});
    u.energy++;
    return;
  }

  u.energy = 0;
  say(u.name + ' — ' + sk.name);
  pop(u, sk.name, 'skill');

  if (sk.kind === 'single' || sk.kind === 'multi') {
    const hits = sk.hits || 1;
    for (let i = 0; i < hits; i++) {
      const t = chooseFoeTarget(theirs);
      if (!t) break;
      dealDamage(u, t, sk.mult, { crit: sk.crit || 0 });
      if (sk.burn) t.buffs.push({ type: 'burn', value: Math.round(u.atk * sk.burn), turns: 3 });
      if (sk.defDown) t.buffs.push({ type: 'defDown', value: sk.defDown, turns: 4 });
    }
    if (sk.self) u.buffs.push({ type: 'atk', value: sk.self.atk, turns: sk.self.turns });
  } else if (sk.kind === 'aoe') {
    living(theirs).forEach(t => {
      dealDamage(u, t, sk.mult, { crit: sk.crit || 0 });
      if (sk.burn) t.buffs.push({ type: 'burn', value: Math.round(u.atk * sk.burn), turns: 3 });
      if (sk.defDown) t.buffs.push({ type: 'defDown', value: sk.defDown, turns: 4 });
      if (sk.freeze) { t.gauge = Math.max(0, t.gauge - GAUGE * sk.freeze); pop(t, 'slowed', 'cold'); }
    });
    if (sk.haste) living(mine).forEach(a => { if (a !== u) a.gauge += GAUGE * sk.haste; });
  } else if (sk.kind === 'heal') {
    const amount = u.atk * sk.mult;
    living(mine).forEach(a => {
      healTarget(u, a, amount);
      if (sk.shield) a.shield += Math.round(u.atk * sk.shield);
    });
  } else if (sk.kind === 'shield') {
    const targets = sk.selfOnly ? [u] : living(mine);
    targets.forEach(a => { a.shield += Math.round(u.atk * sk.mult); pop(a, 'ward', 'shield'); });
    if (sk.def) targets.forEach(a => a.buffs.push({ type: 'def', value: sk.def, turns: 4 }));
    if (sk.taunt) u.buffs.push({ type: 'taunt', value: 1, turns: sk.taunt });
  }
}

/* One engine step. Returns an outcome object on the step the fight ends. */
function stepBattle(dt) {
  if (!battle || battle.over) return null;
  battle.elapsed += dt;

  const all = battle.allies.concat(battle.foes);
  all.forEach(u => { if (u.alive) u.gauge += u.spd * dt * 5; });

  /* act in gauge order so the fastest resolves first within a step */
  all.filter(u => u.alive && u.gauge >= GAUGE)
     .sort((a, b) => b.gauge - a.gauge)
     .forEach(u => {
       if (!u.alive || battle.over) return;
       u.gauge -= GAUGE;
       act(u, u.side === 'ally' ? battle.allies : battle.foes,
              u.side === 'ally' ? battle.foes : battle.allies);
       if (!living(battle.foes).length || !living(battle.allies).length) battle.over = true;
     });

  if (!battle.over && battle.elapsed > 150) { battle.over = true; }  /* stalemate guard */

  if (battle.over) {
    battle.won = living(battle.foes).length === 0 && living(battle.allies).length > 0;
    return finishBattle();
  }
  return null;
}

function finishBattle() {
  /* A trial borrows the arena and nothing else: no depth, no stage, none
     of the ladder's pay. The Vigil goes back to exactly where it stood. */
  if (battle.trial) {
    const out = { won: battle.won, stage: battle.stage, star: 0, ember: 0,
                  firstClear: false, next: state.stage, trial: battle.trial };
    say(battle.won ? battle.trial.name + ' gives way.' : 'The Vigil withdraws.');
    if (typeof trialFinish === 'function') trialFinish(battle.won);
    return out;
  }
  const st = battle.stage, boss = battle.boss;
  const out = { won: battle.won, stage: st, star: 0, ember: 0, firstClear: false, next: st };

  if (battle.won) {
    out.star = F.clearStarlight(st, boss);
    out.ember = F.clearEmber(st, boss);
    state.starlight += out.star;
    state.ember += out.ember;
    state.stats.clears++;
    if (boss) {
      out.seals = SEALS.perWarden + (st > state.depth ? SEALS.firstWarden : 0);
      state.seals += out.seals;
    }
    if (st > state.depth) {
      state.depth = st;
      state.stats.best = Math.max(state.stats.best, st);
      out.firstClear = true;
      out.star += 60 + 20 * st;
      state.starlight += 60 + 20 * st;
    }
    out.next = state.advance ? Math.min(st + 1, state.depth + 1) : st;
    say('Cleared ' + zoneName(st) + ' · stage ' + st);
  } else {
    out.next = Math.max(1, Math.min(st, state.depth));
    say('The vigil falls back to stage ' + out.next + '.');
  }
  state.stage = out.next;
  return out;
}

/* -------------------------------------------------------------- helpers */

function fmt(n) {
  n = Math.floor(n);
  if (n < 1000) return String(n);
  const units = ['K', 'M', 'B', 'T', 'Qa', 'Qi'];
  let i = -1;
  while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
  return (n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : Math.floor(n)) + units[i];
}
function fmtRate(n) { return (n < 10 ? n.toFixed(1) : fmt(n)); }
function fmtTime(s) {
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h) return h + 'h ' + m + 'm';
  if (m) return m + 'm ' + (s % 60) + 's';
  return s + 's';
}
