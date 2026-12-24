/* Nightfold Vigil — the admin screen.
   ---------------------------------------------------------------------------
   Everything here is a convenience, not a control. This file ships to every
   player, the publishable key beside it is public, and anyone can call the
   same endpoints this screen calls. So nothing below is trusted: the rules
   live in supabase/migrations/0002_admin.sql as row-level policies, which
   Postgres applies against auth.uid() from a signed token. A player who
   reads this file and tries the same requests gets told no by the database.

   The one thing worth saying plainly: a ban stops cloud saving, not playing.
   The game runs entirely in the browser off a localStorage save, and no
   static site can take that away. What a ban does is end the account's hold
   on its cloud slot and tell them why.
--------------------------------------------------------------------------- */

const ADMIN = { on: false, banned: false, reason: '', users: [], pick: null, busy: false, note: '' };

/* ------------------------------------------------------------------ status */

async function adminLoad() {
  ADMIN.on = false; ADMIN.banned = false; ADMIN.reason = '';
  if (!CLOUD.user || !CLOUD.client) { paintAdminEntry(); return; }
  const { data, error } = await CLOUD.client
    .from('profiles').select('is_admin, banned, ban_reason')
    .eq('user_id', CLOUD.user.id).maybeSingle();
  /* An error here means the migration has not been run yet. That is not worth
     an alarm: the game is perfectly playable without any of this. */
  if (!error && data) {
    ADMIN.on = !!data.is_admin;
    ADMIN.banned = !!data.banned;
    ADMIN.reason = data.ban_reason || '';
  }
  paintAdminEntry();
  paintBan();
}

function paintAdminEntry() {
  const b = $('admin-open');
  if (b) b.hidden = !ADMIN.on;
  const sec = $('menusec-admin');
  if (sec) sec.hidden = !ADMIN.on;
  /* Signing out revokes it: the screen must not be left standing open. */
  if (!ADMIN.on && $('adminbox')) $('adminbox').hidden = true;
}

function paintBan() {
  const box = $('banbox');
  if (!box) return;
  box.hidden = !ADMIN.banned;
  if (!ADMIN.banned) return;
  $('ban-why').textContent = ADMIN.reason
    ? ADMIN.reason
    : 'No reason was recorded.';
}

/* ------------------------------------------------------------------ grants */

/* An admin never writes into somebody else's save. Their browser pushes its
   whole state every ten seconds, so a direct edit would be overwritten within
   ten seconds of being made, silently, whenever they happened to be playing.
   A grant waits in a table instead and is claimed here. */
async function claimGrants() {
  if (!CLOUD.user || !CLOUD.client || ADMIN.busy) return;
  const { data, error } = await CLOUD.client
    .from('grants').select('id, kind, payload, note')
    .eq('user_id', CLOUD.user.id).is('applied_at', null).limit(50);
  if (error || !data || !data.length) return;

  const done = [], said = [];
  data.forEach(g => { const what = applyGrant(g); if (what) { done.push(g.id); said.push(what); } });
  if (!done.length) return;

  const { error: e2 } = await CLOUD.client
    .from('grants').update({ applied_at: new Date().toISOString() }).in('id', done);
  if (e2) return;                        /* leave them unclaimed; try again later */

  save();
  if (typeof cloudPush === 'function') cloudPush(true);
  rebootViews();
  said.forEach(s => toast(s, 'gold'));
}

function applyGrant(g) {
  const p = g.payload || {};
  if (g.kind === 'currency') {
    const add = (k, v) => { if (v) state[k] += Number(v) || 0; };
    add('starlight', p.gems); add('ember', p.gold);
    add('dust', p.shards);    add('seals', p.medals);
    const bits = [];
    if (p.gems)   bits.push(fmt(p.gems) + ' gems');
    if (p.gold)   bits.push(fmt(p.gold) + ' gold');
    if (p.shards) bits.push(fmt(p.shards) + ' shards');
    if (p.medals) bits.push(fmt(p.medals) + ' medals');
    if (!bits.length) return '';
    return 'A gift arrives: ' + bits.join(', ') + '.';
  }
  if (g.kind === 'weapon') {
    const w = WEAP[p.id];
    if (!w) return '';
    const n = Math.max(1, Number(p.n) || 1);
    state.arms[p.id] = armsOwned(p.id) + n;
    return 'A gift arrives: ' + w.name + (n > 1 ? ' \u00d7' + n : '') + '.';
  }
  if (g.kind === 'character') {
    const ch = BY_ID[p.id];
    if (!ch) return '';
    const got = grant(p.id);
    return 'A gift arrives: ' + ch.name + (got.fresh ? ' joins the vigil.' : ' resonates deeper.');
  }
  return '';
}

/* -------------------------------------------------------------- own account */

function adminSetPurse() {
  const n = id => { const v = $(id).value.trim(); return v === '' ? null : Math.max(0, Math.floor(Number(v) || 0)); };
  const g = n('adm-gems'), o = n('adm-gold'), s = n('adm-shards'), m = n('adm-medals');
  if (g !== null) state.starlight = g;
  if (o !== null) state.ember = o;
  if (s !== null) state.dust = s;
  if (m !== null) state.seals = m;
  save(); if (typeof cloudPush === 'function') cloudPush(true);
  rebootViews(); renderAdmin();
  toast('Purse set.', 'gold');
}

/* "Everything" has to mean everything, and this function has been wrong
   twice by omission: once when it left characters at level 1 while maxing
   their weapons, and again when the cosmetics shop arrived and nothing
   taught this about it. Anything ownable that is added to the game belongs
   in here on the same day. */
function adminUnlockAll() {
  CHARACTERS.forEach(c => {
    const cap = RARITY[c.rarity].cap;
    const o = state.owned[c.id];
    if (!o) state.owned[c.id] = { level: cap, res: 6, copies: 7, arm: null };
    else { o.res = 6; o.copies = Math.max(o.copies, 7); o.level = Math.max(o.level, cap); }
  });
  WEAPONS.forEach(w => {
    state.arms[w.id] = Math.max(armsOwned(w.id), 6);   /* enough to refine AND carry */
    state.armLv[w.id] = RARITY[w.rarity].cap;
    state.armRef[w.id] = ARM_REF_MAX;
  });
  /* Every upgrade, gems included. The Long Vigil was skipped here on the
     grounds that it has no ceiling; it has had a max of 120 for a while. */
  UPGRADES.forEach(u => { state.up[u.id] = u.max; });

  /* Frames, banners and titles. The faces need nothing: a face is a
     character you own, and the loop above owns all of them. */
  if (typeof fineryList === 'function' && typeof lookOf === 'function') {
    const L = lookOf();
    [['frame', 'frames'], ['title', 'titles'], ['plate', 'plates']].forEach(([kind, bag]) => {
      if (!Array.isArray(L[bag])) L[bag] = ['none'];
      fineryList(kind).forEach(it => {
        if (L[bag].indexOf(it.id) < 0) L[bag].push(it.id);
      });
    });
  }

  save(); if (typeof cloudPush === 'function') cloudPush(true);
  rebootViews(); renderAdmin();
  toast('Everything unlocked.', 'gold');
}

function adminSetDepth() {
  const v = Math.max(0, Math.floor(Number($('adm-depth').value) || 0));
  state.depth = v;
  state.stage = Math.max(1, v);
  startBattle(state.stage); buildArena();
  save(); if (typeof cloudPush === 'function') cloudPush(true);
  rebootViews(); renderAdmin();
  toast('Depth set to ' + v + '.', 'gold');
}

/* ------------------------------------------------------------- the players */

async function adminLoadUsers() {
  if (!CLOUD.client || !CLOUD.user) { ADMIN.note = 'Not signed in.'; renderAdmin(); return; }
  ADMIN.busy = true; renderAdmin();
  const a = await CLOUD.client.from('profiles')
    .select('user_id, email, created_at, is_admin, banned, ban_reason')
    .order('created_at', { ascending: true });
  /* profiles and saves both hang off auth.users but not off each other, so
     PostgREST cannot embed one in the other. Two reads, joined here. */
  const b = await CLOUD.client.from('saves').select('user_id, updated_at');
  ADMIN.busy = false;
  if (a.error) { ADMIN.note = 'Could not read the player list: ' + a.error.message; renderAdmin(); return; }
  const seen = {};
  (b.data || []).forEach(r => { seen[r.user_id] = r.updated_at; });
  ADMIN.users = (a.data || []).map(u => Object.assign({}, u, { saved: seen[u.user_id] || null }));
  ADMIN.note = '';
  renderAdmin();
}

async function adminWrite(userId, patch, said) {
  const { error } = await CLOUD.client.from('profiles').update(patch).eq('user_id', userId);
  if (error) { toast('Refused: ' + error.message, 'bad'); return; }
  toast(said, 'good');
  adminLoadUsers();
}

async function adminGive(userId, kind, payload, said) {
  const { error } = await CLOUD.client.from('grants')
    .insert({ user_id: userId, kind: kind, payload: payload, created_by: CLOUD.user.id });
  if (error) { toast('Refused: ' + error.message, 'bad'); return; }
  toast(said, 'gold');
}

async function adminWipe(userId) {
  const { error } = await CLOUD.client.from('saves').delete().eq('user_id', userId);
  if (error) { toast('Refused: ' + error.message, 'bad'); return; }
  toast('Save erased. They start again on their next sign-in.', 'good');
  adminLoadUsers();
}

/* ------------------------------------------------------------------ screen */

function adminWhen(ts) {
  if (!ts) return 'never';
  const mins = Math.round((Date.now() - new Date(ts).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return mins + 'm ago';
  if (mins < 60 * 24) return Math.round(mins / 60) + 'h ago';
  return Math.round(mins / 1440) + 'd ago';
}

function renderAdmin() {
  const box = $('adminbox');
  if (!box || box.hidden) return;

  const q = ($('adm-search') ? $('adm-search').value : '').trim().toLowerCase();
  const list = ADMIN.users.filter(u => !q || (u.email || '').toLowerCase().includes(q));
  const me = CLOUD.user ? CLOUD.user.id : '';
  const pick = ADMIN.users.find(u => u.user_id === ADMIN.pick) || null;

  $('adm-count').textContent = ADMIN.busy
    ? 'reading\u2026'
    : ADMIN.users.length + (ADMIN.users.length === 1 ? ' account' : ' accounts');
  $('adm-note').textContent = ADMIN.note || '';
  $('adm-note').hidden = !ADMIN.note;

  $('adm-users').innerHTML = list.length ? list.map(u => `
    <button class="admrow${u.user_id === ADMIN.pick ? ' on' : ''}" data-adm="pick" data-uid="${u.user_id}">
      <span class="who">${esc(u.email || '(no address)')}${u.user_id === me ? ' <em>you</em>' : ''}</span>
      <span class="when">joined ${adminWhen(u.created_at)} \u00b7 saved ${adminWhen(u.saved)}</span>
      <span class="flags">
        ${u.is_admin ? '<span class="flag adm">admin</span>' : ''}
        ${u.banned ? '<span class="flag ban">banned</span>' : ''}
      </span>
    </button>`).join('')
    : `<p class="hint" style="margin:0">${ADMIN.busy ? '' : 'No accounts match.'}</p>`;

  $('adm-acts').hidden = !pick;
  if (!pick) return;

  const self = pick.user_id === me;
  $('adm-acts').innerHTML = `
    <div class="subhead rowline"><span>${esc(pick.email || pick.user_id)}</span>
      <span class="hint">${pick.banned ? 'banned \u2014 ' + esc(pick.ban_reason || 'no reason given') : 'in good standing'}</span></div>

    <div class="admgrid">
      <label class="fld"><span>Gems</span><input type="number" id="adm-g-gems" min="0" placeholder="0"></label>
      <label class="fld"><span>Gold</span><input type="number" id="adm-g-gold" min="0" placeholder="0"></label>
      <label class="fld"><span>Shards</span><input type="number" id="adm-g-shards" min="0" placeholder="0"></label>
      <label class="fld"><span>Medals</span><input type="number" id="adm-g-medals" min="0" placeholder="0"></label>
    </div>
    <button class="btn gold" data-adm="give-cash" data-uid="${pick.user_id}">Send the currency</button>

    <div class="admgrid two">
      <label class="fld"><span>Armament</span>
        <select id="adm-g-weapon">${WEAPONS.map(w =>
          `<option value="${w.id}">${esc(w.name)} \u00b7 ${RARITY[w.rarity].stars}</option>`).join('')}</select></label>
      <label class="fld"><span>Character</span>
        <select id="adm-g-char">${CHARACTERS.filter(c => c.rarity >= 4).map(c =>
          `<option value="${c.id}">${esc(c.name)} \u00b7 ${RARITY[c.rarity].stars}</option>`).join('')}</select></label>
    </div>
    <div class="admrowbtns">
      <button class="btn" data-adm="give-weapon" data-uid="${pick.user_id}">Send the armament</button>
      <button class="btn" data-adm="give-char" data-uid="${pick.user_id}">Send the character</button>
    </div>

    <div class="subhead" style="margin-top:14px">Standing</div>
    ${pick.banned
      ? `<button class="btn" data-adm="unban" data-uid="${pick.user_id}">Lift the ban</button>`
      : `<label class="fld"><span>Reason the player will be shown</span>
           <input type="text" id="adm-reason" placeholder="why this account is banned"></label>
         <button class="btn" data-adm="ban" data-uid="${pick.user_id}" ${self ? 'disabled' : ''}>
           ${self ? 'You cannot ban yourself' : 'Ban this account'}</button>`}

    <div class="admrowbtns" style="margin-top:10px">
      <button class="btn quiet" data-adm="${pick.is_admin ? 'unadmin' : 'admin'}" data-uid="${pick.user_id}" ${self ? 'disabled' : ''}>
        ${pick.is_admin ? 'Remove admin' : 'Make admin'}</button>
      <button class="btn quiet danger" data-adm="wipe" data-uid="${pick.user_id}" ${self ? 'disabled' : ''}>Erase their save</button>
    </div>
    <p class="hint">A gift waits until their game next loads or polls, so it survives
       them being mid-session. Erasing a save cannot be undone.</p>`;
}

function openAdmin() {
  if (!ADMIN.on) return;
  $('adminbox').hidden = false;
  $('adm-gems').value = Math.floor(state.starlight);
  $('adm-gold').value = Math.floor(state.ember);
  $('adm-shards').value = Math.floor(state.dust);
  $('adm-medals').value = Math.floor(state.seals);
  $('adm-depth').value = state.depth;
  renderAdmin();
  adminLoadUsers();
}

/* ------------------------------------------------------------------ wiring */

function wireAdmin() {
  const box = $('adminbox');
  if (!box) return;
  const num = id => Math.max(0, Math.floor(Number($(id) && $(id).value) || 0));

  $('admin-open').addEventListener('click', () => { $('menu').hidden = true; openAdmin(); });
  $('adm-close').addEventListener('click', () => { box.hidden = true; });
  box.addEventListener('click', e => { if (e.target.id === 'adminbox') box.hidden = true; });
  $('adm-refresh').addEventListener('click', adminLoadUsers);
  $('adm-search').addEventListener('input', renderAdmin);
  $('adm-apply').addEventListener('click', adminSetPurse);
  $('adm-unlock').addEventListener('click', adminUnlockAll);
  $('adm-depth-go').addEventListener('click', adminSetDepth);

  box.addEventListener('click', e => {
    const t = e.target.closest('[data-adm]');
    if (!t) return;
    const uid = t.dataset.uid, who = ADMIN.users.find(u => u.user_id === uid);
    switch (t.dataset.adm) {
      case 'pick':
        ADMIN.pick = ADMIN.pick === uid ? null : uid; renderAdmin(); break;
      case 'give-cash': {
        const p = { gems: num('adm-g-gems'), gold: num('adm-g-gold'),
                    shards: num('adm-g-shards'), medals: num('adm-g-medals') };
        if (!p.gems && !p.gold && !p.shards && !p.medals) { toast('Nothing to send.', 'bad'); return; }
        adminGive(uid, 'currency', p, 'Currency is waiting for them.');
        break;
      }
      case 'give-weapon':
        adminGive(uid, 'weapon', { id: $('adm-g-weapon').value, n: 1 }, 'The armament is waiting for them.');
        break;
      case 'give-char':
        adminGive(uid, 'character', { id: $('adm-g-char').value }, 'The character is waiting for them.');
        break;
      case 'ban': {
        const r = ($('adm-reason') && $('adm-reason').value.trim()) || '';
        adminWrite(uid, { banned: true, ban_reason: r }, 'Banned.');
        break;
      }
      case 'unban':  adminWrite(uid, { banned: false, ban_reason: null }, 'Ban lifted.'); break;
      case 'admin':  adminWrite(uid, { is_admin: true },  'They are an admin now.'); break;
      case 'unadmin':adminWrite(uid, { is_admin: false }, 'Admin removed.'); break;
      case 'wipe':
        /* two-step, like the erase on your own save */
        if (t.dataset.armed) { adminWipe(uid); return; }
        t.dataset.armed = '1';
        t.textContent = 'Really erase ' + ((who && who.email) || 'this save') + '?';
        setTimeout(() => { if (t.isConnected) { delete t.dataset.armed; t.textContent = 'Erase their save'; } }, 4000);
        break;
    }
  });
}
