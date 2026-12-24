/* ---------------------------------------------------------------------------
   Finery: a face, a frame and a title.

   Every other sink in this game runs dry. The roster fills, resonance caps,
   the upgrades complete, the shop weapons are all forged — and then gold,
   dust and seals keep arriving with nothing left to buy. Cosmetics are the
   honest answer: they cost real money-in-game, they are visibly yours, and
   they cannot unbalance a fight because they do nothing in one.

   The prices are spread deliberately across all four currencies so that none
   of them dies. Nothing here is ever sold for anything but what you earn
   playing, and nothing here is hidden behind a timer.
--------------------------------------------------------------------------- */

const FRAMES = [
  { id: 'none',   name: 'Unadorned',        cost: {},               note: 'No frame at all.' },
  { id: 'iron',   name: 'Iron Band',        cost: { ember: 250000 }, note: 'Plain, heavy, honest.' },
  { id: 'rose',   name: 'Rosewire',         cost: { star: 60000 },   note: 'Thin pink wire, twisted once.' },
  { id: 'bronze', name: 'Watchman\u2019s Bronze', cost: { ember: 1200000 }, note: 'What the old watch wore.' },
  { id: 'jade',   name: 'Jade Thread',      cost: { dust: 2500 },    note: 'Spun from echoes.' },
  { id: 'gilt',   name: 'Gilded Watch',     cost: { ember: 6000000 }, anim: true, note: 'Light runs round the rim.' },
  { id: 'ember',  name: 'Emberflow',        cost: { star: 400000 },  anim: true, note: 'A slow turn of fire.' },
  { id: 'tide',   name: 'Tidecrest',        cost: { dust: 9000 },    anim: true, note: 'It breathes, like water.' },
  { id: 'warden', name: 'Warden\u2019s Seal', cost: { seals: 45 },    anim: true, note: 'Only the wardens pay for this one.' },
  { id: 'crown',  name: 'Nightfold Crown',  cost: { star: 3000000 }, anim: true,
    need: s => (s.depth || 0) >= 100, needText: 'Stand at stage 100',
    note: 'The one thing in this game you cannot buy early.' }
];
const FRAME = Object.fromEntries(FRAMES.map(f => [f.id, f]));

/* A title with `need` is earned, not sold: meet the condition and it is
   yours. A title with `cost` is bought. Nothing has both. */
const TITLES = [
  { id: 'none',    text: '\u2014',                     cost: {} },
  { id: 'watcher', text: 'Watcher of the Fold',   need: () => true, needText: 'Yours from the start' },
  { id: 'deep50',  text: 'Fiftyfold',             need: s => (s.depth || 0) >= 50,  needText: 'Stand at stage 50' },
  { id: 'deep100', text: 'Hundredfold',           need: s => (s.depth || 0) >= 100, needText: 'Stand at stage 100' },
  { id: 'roster',  text: 'Keeper of the Roster',  need: s => Object.keys(s.owned).length >= CHARACTERS.length,
    needText: 'Find every character' },
  { id: 'forge',   text: 'Master of the Forge',   need: s => WEAPONS.some(w => (s.armRef || {})[w.id] >= ARM_REF_MAX),
    needText: 'Refine any weapon to V' },
  { id: 'star',    text: 'Starcalled',            need: s => (s.stats.five || 0) + (s.stats.wfive || 0) >= 25,
    needText: 'Draw 25 five-stars' },
  { id: 'long',    text: 'The Long Watch',        need: s => (s.up.vigil || 0) >= 60, needText: 'Long Vigil to 60' },
  { id: 'gilded',  text: 'Gilded',                cost: { ember: 12000000 } },
  { id: 'sworn',   text: 'Warden-Sworn',          cost: { seals: 60 } }
];
const TITLE = Object.fromEntries(TITLES.map(t => [t.id, t]));

/* Banners sit behind your name on the profile. The third thing worth
   owning, and the only one anybody else would notice at a glance. They are
   priced across all four currencies on purpose: gold alone would make the
   whole shelf a single afternoon's idling. */
const PLATES = [
  { id: 'none',    name: 'Bare',          note: 'No banner at all.' },
  { id: 'stars',   name: 'The Deep Field', note: 'The sky the vigil was named for.', cost: { star: 400000 } },
  { id: 'sakura',  name: 'Petalfall',      note: 'A still lake, and something drifting on it.', cost: { ember: 120000 } },
  { id: 'aurora',  name: 'Cold Light',     note: 'The pass, on a night the sky bothered.', cost: { dust: 3500 } },
  { id: 'ice',     name: 'Black Ice',      note: 'The tideway, frozen over and holding.', cost: { star: 2000000 } },
  { id: 'ember',   name: 'Forge Wall',     note: 'Sparks off the anvil, caught mid-air.', cost: { ember: 250000 } },
  { id: 'neon',    name: 'Rainglass',      note: 'Somewhere warm, seen through a wet window.', cost: { seals: 55 } },
  { id: 'lacquer', name: 'Gold Leaf',      note: 'Black lacquer and gold. Nothing cheap about it.', cost: { star: 8000000 } }
];
const PLATE = {}; PLATES.forEach(p => PLATE[p.id] = p);

const PURSE = {
  star:  { key: 'starlight', mark: '\u27e1', name: 'gems' },
  ember: { key: 'ember',     mark: '\u2726', name: 'gold' },
  dust:  { key: 'dust',      mark: '\u25c7', name: 'Echo Dust' },
  seals: { key: 'seals',     mark: '\u25c8', name: 'Warden Seals' }
};

function lookOf() {
  if (!state.look) state.look = freshLook();
  return state.look;
}
function freshLook() {
  return { name: '', face: null, frame: 'none', title: 'watcher', plate: 'none',
           frames: ['none'], titles: ['none'], plates: ['none'], told: [] };
}

function lookName() {
  const n = (lookOf().name || '').trim();
  return n || 'Watcher';
}
/* Falls back to whoever is actually standing in the vigil, so a new player
   has a face before they have chosen one. */
function lookFace() {
  const L = lookOf();
  if (L.face && state.owned[L.face]) return L.face;
  return state.team.find(id => id && state.owned[id]) || Object.keys(state.owned)[0] || null;
}
function lookFrame() {
  const f = lookOf().frame;
  return FRAME[f] && hasFinery('frame', f) ? f : 'none';
}
function lookPlate() {
  const p = lookOf().plate;
  return PLATE[p] && hasFinery('plate', p) ? p : 'none';
}
/* One place decides what a banner looks like, so the profile and the shelf
   can never drift apart. */
function plateStyle(id) {
  return id && id !== 'none' ? 'background-image:url(img/plate/' + id + '.webp)' : '';
}
function lookTitle() {
  const t = lookOf().title;
  return TITLE[t] && hasFinery('title', t) ? t : 'none';
}

const KINDS = {
  frame: { map: FRAME, list: FRAMES, bag: 'frames', slot: 'frame' },
  title: { map: TITLE, list: TITLES, bag: 'titles', slot: 'title' },
  plate: { map: PLATE, list: PLATES, bag: 'plates', slot: 'plate' }
};
function fineryItem(kind, id) { return KINDS[kind] ? KINDS[kind].map[id] : null; }
function fineryList(kind) { return KINDS[kind] ? KINDS[kind].list : []; }
function fineryBag(kind) {
  const L = lookOf(), k = KINDS[kind].bag;
  if (!Array.isArray(L[k])) L[k] = ['none'];
  return L[k];
}

/* Earned items need no purchase; bought ones are remembered on the save. */
function hasFinery(kind, id) {
  const it = fineryItem(kind, id);
  if (!it) return false;
  if (it.need && !it.cost) return !!it.need(state);
  if (!it.cost || !Object.keys(it.cost).length) return true;
  return fineryBag(kind).indexOf(id) >= 0;
}
function fineryAfford(it) {
  if (!it.cost) return true;
  return Object.keys(it.cost).every(k => (state[PURSE[k].key] || 0) >= it.cost[k]);
}
function fineryBuy(kind, id) {
  const it = fineryItem(kind, id);
  if (!it || hasFinery(kind, id) || !fineryAfford(it)) return false;
  if (it.need && !it.need(state)) return false;
  for (const k in it.cost) state[PURSE[k].key] -= it.cost[k];
  fineryBag(kind).push(id);
  return true;
}
function fineryEquip(kind, id) {
  if (!hasFinery(kind, id)) return false;
  lookOf()[KINDS[kind].slot] = id;
  return true;
}
function costText(it) {
  const parts = Object.keys(it.cost || {}).map(k => fmt(it.cost[k]) + ' ' + PURSE[k].mark);
  return parts.length ? parts.join(' + ') : 'Free';
}

/* ------------------------------------------------------------------ faces */

function avatarHTML(frameId, faceId, cls) {
  const ch = faceId && BY_ID[faceId];
  return `<span class="av ${cls || ''} fr-${frameId}">
    <span class="av-in">${ch ? art(ch) : '<span class="av-empty">\u2726</span>'}</span>
    <span class="av-ring" aria-hidden="true"></span></span>`;
}

/* The one place a frame is always visible: the button that opens the menu.
   A cosmetic nobody can see is not a reward. */
function syncAvatar() {
  const slot = $('menu-face');
  if (!slot) return;
  const face = lookFace(), frame = lookFrame();
  const sig = frame + '|' + face;
  if (slot.dataset.sig === sig) return;      /* portraits are expensive to redraw */
  slot.dataset.sig = sig;
  slot.innerHTML = avatarHTML(frame, face, 'tiny');
}

/* -------------------------------------------------------------- the shelf */

function fineryRow(kind, it) {
  const owned = hasFinery(kind, it.id);
  const locked = it.need && it.cost && !it.need(state);
  const on = lookOf()[KINDS[kind].slot] === it.id;
  const can = !owned && !locked && fineryAfford(it);
  return `<div class="item finery${on ? ' on' : ''}">
    ${kind === 'frame' ? avatarHTML(it.id, lookFace(), 'mini')
      : kind === 'plate' ? `<span class="plate-chip" style="${plateStyle(it.id)}"></span>`
      : `<span class="tt-chip">${esc(it.text)}</span>`}
    <div class="grow">
      <div class="nm">${esc(kind === 'title' ? it.text : it.name)}${it.anim ? ' <i class="live">moves</i>' : ''}</div>
      <div class="ep">${esc(it.note || (it.need ? it.needText : '') || '')}</div>
    </div>
    ${owned
      ? `<button class="btn ${on ? 'on' : ''}" data-wear="${kind}:${it.id}" ${on ? 'disabled' : ''}>
           ${on ? 'Worn' : 'Wear'}</button>`
      : locked
        ? `<button class="btn" disabled>Locked<span class="sub">${esc(it.needText)}</span></button>`
        : `<button class="btn ${can ? 'gold' : ''}" data-finery="${kind}:${it.id}" ${can ? '' : 'disabled'}>
             Buy<span class="sub">${costText(it)}</span></button>`}
  </div>`;
}

function renderFinery() {
  const box = $('shop-finery');
  if (!box) return;
  box.innerHTML =
    '<div class="subhead">Frames</div>'
    + FRAMES.map(f => fineryRow('frame', f)).join('')
    + '<div class="subhead">Banners</div>'
    + PLATES.filter(p => p.id !== 'none').map(p => fineryRow('plate', p)).join('')
    + '<div class="subhead">Titles</div>'
    + TITLES.filter(t => t.id !== 'none').map(t => fineryRow('title', t)).join('');
}

/* ------------------------------------------------------------- the person */

function renderProfile() {
  const L = lookOf(), face = lookFace();
  const head = document.querySelector('#profile .pfhead');
  if (head) {
    const pl = lookPlate();
    head.style.backgroundImage = pl === 'none' ? '' : 'url(img/plate/' + pl + '.webp)';
    head.classList.toggle('plated', pl !== 'none');
  }
  $('pf-av').innerHTML = avatarHTML(lookFrame(), face, 'big');
  $('pf-name').value = L.name || '';
  $('pf-title').textContent = lookTitle() === 'none' ? '' : TITLE[lookTitle()].text;
  const st = state.stats;
  $('pf-stats').innerHTML = [
    ['Deepest stage', state.depth || 0],
    ['Characters', Object.keys(state.owned).length + ' / ' + CHARACTERS.length],
    ['Weapons', WEAPONS.filter(w => armsOwned(w.id)).length + ' / ' + WEAPONS.length],
    ['\u26055 drawn', (st.five || 0) + (st.wfive || 0)],
    ['Summons', (st.pulls || 0) + (st.wpulls || 0)],
    ['Stages cleared', st.clears || 0]
  ].map(([k, v]) => `<div class="stat-tile"><div class="k">${k}</div><div class="v num">${v}</div></div>`).join('');

  const faces = Object.keys(state.owned);
  $('pf-faces').innerHTML = faces.length
    ? faces.map(id => `<button class="facepick${id === face ? ' on' : ''}" data-face="${id}"
        title="${esc(BY_ID[id].name)}">${art(BY_ID[id])}</button>`).join('')
    : '<p class="hint">Summon somebody first.</p>';

  const mine = k => fineryList(k).filter(it => hasFinery(k, it.id));
  $('pf-frames').innerHTML = mine('frame').map(f =>
    `<button class="facepick ring${f.id === lookFrame() ? ' on' : ''}" data-wear="frame:${f.id}"
       title="${esc(f.name)}">${avatarHTML(f.id, face, 'mini')}</button>`).join('');
  $('pf-plates').innerHTML = mine('plate').map(pl =>
    `<button class="platepick${pl.id === lookPlate() ? ' on' : ''}" data-wear="plate:${pl.id}"
       style="${plateStyle(pl.id)}" title="${esc(pl.name)}"><span>${esc(pl.name)}</span></button>`).join('');
  $('pf-titles').innerHTML = mine('title').map(t =>
    `<button class="tt-chip pick${t.id === lookTitle() ? ' on' : ''}" data-wear="title:${t.id}">${esc(t.text)}</button>`).join('');
  /* Two different kinds of "not yours yet", and telling a player to go
     shopping for a title they have to earn would send them somewhere it
     is not sold. */
  const unsold = k => fineryList(k).filter(it => it.cost && Object.keys(it.cost).length && !hasFinery(k, it.id)).length;
  const unearned = k => fineryList(k).filter(it => it.need && !it.cost && !hasFinery(k, it.id)).length;
  const buy = unsold('frame') + unsold('title') + unsold('plate'), earn = unearned('title');
  const bits = [];
  if (buy) bits.push(buy + (buy > 1 ? ' pieces are' : ' piece is') + ' for sale in the Store, under Finery');
  if (earn) bits.push(earn + (earn > 1 ? ' titles are' : ' title is') + ' still out there to be earned');
  $('pf-more').textContent = bits.length
    ? bits.join('. ').replace(/^./, c => c.toUpperCase()) + '.'
    : 'You own every piece of finery there is, and have earned every title.';
}

function openProfile() { $('menu').hidden = true; renderProfile(); $('profile').hidden = false; }
function closeProfile() { $('profile').hidden = true; save(); }

/* A title you earned and were never told about is not a reward. */
function checkTitles() {
  const L = lookOf();
  if (!L.told) L.told = [];
  for (const t of TITLES) {
    if (!t.need || t.cost || L.told.indexOf(t.id) >= 0) continue;
    if (!t.need(state)) continue;
    L.told.push(t.id);
    if (t.id !== 'watcher') toast('Title earned: ' + t.text + '. Wear it from your profile.', 'gold');
  }
}

function wireFinery() {
  $('pf-close').addEventListener('click', closeProfile);
  $('profile').addEventListener('click', e => { if (e.target.id === 'profile') closeProfile(); });
  $('menu-profile').addEventListener('click', openProfile);
  $('pf-name').addEventListener('input', e => {
    lookOf().name = e.target.value.slice(0, 18);
    $('pf-who').textContent = lookName();
  });
  $('pf-name').addEventListener('change', save);
}
