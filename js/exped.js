/* ──────────────────────────────────────────────────────────── expeditions

   A player holds twenty-two characters and fights with four. The other
   eighteen have nothing to do, which quietly makes every pull after the
   fourth good one feel like nothing. Expeditions give the bench work:
   send them out, they come back with the two currencies idling does not
   pay — dust and seals — and a modest cut of ember besides.

   Three rules keep it honest. The Vigil cannot go, so this never competes
   with the fight. Nobody can be in two places. And what a posting asks for
   is a bonus, never a gate: a thin roster earns less, it is never locked
   out.                                                                    */

const EXPED_SLOTS = 3;

/* hours: how long it runs. party: how many go. ask: what it pays extra for,
   by element, by role, or both. A posting with no ask pays the flat rate. */
const EXPED_POSTS = [
  { id: 'leafcount', name: 'Leaf-Count at the Glade', hours: 1, party: 1,
    ask: { element: 'verdant' }, text: 'Somebody has to know how many there are.' },
  { id: 'quiethours', name: 'Quiet Hours', hours: 1, party: 1,
    ask: {}, text: 'Sit with the lamps. Report nothing. That is the job.' },
  { id: 'tideline', name: 'Tideline Survey', hours: 4, party: 2,
    ask: { element: 'tide' }, text: 'The water has moved again and nobody wrote it down.' },
  { id: 'cinderwatch', name: 'Cinder Watch', hours: 4, party: 2,
    ask: { element: 'ember' }, text: 'Watch the embers. Do not let them become a reach.' },
  { id: 'ledger', name: 'Ledger Work at the Keep', hours: 2, party: 2,
    ask: { role: 'mender' }, text: 'Dull, warm, and somebody will be thanked for it.' },
  { id: 'escort', name: 'Escort the Quartermaster', hours: 4, party: 2,
    ask: { role: 'guard' }, text: 'She is not worried. She would simply rather not be alone.' },
  { id: 'longlisten', name: 'The Long Listen', hours: 8, party: 3,
    ask: { element: 'gale' }, text: 'Something up the pass has a rhythm to it.' },
  { id: 'foldpatrol', name: 'Fold Patrol', hours: 8, party: 3,
    ask: { element: 'umbra' }, text: 'Walk the dark edge and come back by morning.' },
  { id: 'lamplight', name: 'Lamp-Lighting', hours: 2, party: 1,
    ask: { element: 'lumen' }, text: 'Every lamp, every night, or the road forgets itself.' },
  { id: 'saltrun', name: 'The Salt Run', hours: 8, party: 3,
    ask: { role: 'striker' }, text: 'Fast there, faster back, and nothing lost on the way.' }
];

const EXPED_BY_ID = {};
EXPED_POSTS.forEach(p => { EXPED_BY_ID[p.id] = p; });

/* ----------------------------------------------------------------- state */

/* Shape: state.exped is an array of EXPED_SLOTS entries, each
   { post: id, ids: [charId], end: ms }. ids empty means the slot is an
   offer nobody has taken. Built here rather than in freshState so an old
   save grows one on its first load without adopt() needing to know. */
function expedSlots() {
  if (!Array.isArray(state.exped)) state.exped = [];
  while (state.exped.length < EXPED_SLOTS) state.exped.push(null);
  state.exped.length = EXPED_SLOTS;
  for (let i = 0; i < EXPED_SLOTS; i++) {
    const s = state.exped[i];
    if (!s || typeof s !== 'object' || !EXPED_BY_ID[s.post]) {
      state.exped[i] = { post: expedRoll(i), ids: [], end: 0 };
      continue;
    }
    if (!Array.isArray(s.ids)) s.ids = [];
    /* A character sold, renamed out, or lost with a save must not strand a
       slot forever holding somebody who no longer exists. */
    s.ids = s.ids.filter(id => BY_ID[id] && state.owned[id]);
    if (typeof s.end !== 'number' || !isFinite(s.end)) s.end = 0;
    if (!s.ids.length) s.end = 0;
  }
  return state.exped;
}

/* A slot never offers what another slot is already offering, so the board
   reads as three choices rather than the same errand three times. */
function expedRoll(slot) {
  const taken = (state.exped || []).map(s => s && s.post);
  const open = EXPED_POSTS.filter(p => taken.indexOf(p.id) < 0);
  const pool = open.length ? open : EXPED_POSTS;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

/* ------------------------------------------------------------------- pay */

/* Who may go: owned, not in the Vigil, not already out. */
function expedFree(exceptSlot) {
  const slots = expedSlots();
  const out = {};
  slots.forEach((s, i) => { if (i !== exceptSlot) s.ids.forEach(id => { out[id] = 1; }); });
  return CHARACTERS.filter(c => state.owned[c.id]
    && state.team.indexOf(c.id) < 0
    && !out[c.id]);
}

/* Is this character out on a posting right now? */
function expedAway(id) {
  return expedSlots().some(s => s.ids.indexOf(id) >= 0);
}

function expedMatches(post, id) {
  const c = BY_ID[id];
  if (!c) return 0;
  let n = 0;
  if (post.ask.element && c.element === post.ask.element) n++;
  if (post.ask.role && c.role === post.ask.role) n++;
  return n;
}

/* The bonus for sending who was asked for, and for having bothered to level
   the bench. Both are gentle: the point is that breadth pays, not that a
   wrong party is worthless. */
function expedBonus(post, ids) {
  if (!ids.length) return 1;
  let hits = 0, lv = 0;
  ids.forEach(id => {
    hits += expedMatches(post, id);
    lv += (state.owned[id] && state.owned[id].level) || 1;
  });
  const match = 1 + 0.20 * (hits / post.party);
  const level = 1 + 0.004 * (lv / ids.length);
  const full = ids.length >= post.party ? 1 : ids.length / post.party;
  return match * level * full;
}

/* Three slots run in parallel, so whatever one posting pays is paid three
   times over a day. The first numbers here were set per posting and came
   out at 56% of a day's idling once that was counted — a side activity
   quietly worth more than the game. The ember rate is a third of what it
   was; the draw is meant to be the dust and the seals, which idling pays
   none of at all. Measured, not guessed: see the day-long sim. */
function expedPay(post, ids) {
  const d = Math.max(1, state.depth || 1);
  const b = expedBonus(post, ids);
  return {
    ember: Math.round(F.idleEmber(d) * 3600 * post.hours * 0.040 * b),
    dust:  Math.round((1.2 + 0.08 * d) * post.hours * b),
    seals: post.hours >= 8 ? 1 : 0
  };
}

/* --------------------------------------------------------------- the acts */

function expedSend(slot, ids) {
  const s = expedSlots()[slot];
  if (!s || s.ids.length) return false;
  const post = EXPED_BY_ID[s.post];
  ids = ids.filter(id => state.owned[id] && state.team.indexOf(id) < 0).slice(0, post.party);
  if (!ids.length) return false;
  s.ids = ids;
  s.end = Date.now() + post.hours * 3600 * 1000;
  save();
  if (typeof cloudPush === 'function') cloudPush();
  return true;
}

function expedReady(s) { return s.ids.length > 0 && Date.now() >= s.end; }

function expedClaim(slot) {
  const s = expedSlots()[slot];
  if (!s || !expedReady(s)) return null;
  const post = EXPED_BY_ID[s.post];
  const pay = expedPay(post, s.ids);
  state.ember += pay.ember;
  state.dust += pay.dust;
  state.seals += pay.seals;
  state.stats.exped = (state.stats.exped || 0) + 1;
  s.ids = []; s.end = 0;
  s.post = expedRoll(slot);
  save();
  if (typeof cloudPush === 'function') cloudPush();
  return pay;
}

function expedDone() {
  return expedSlots().filter(expedReady).length;
}

/* ------------------------------------------------------------------- view */

function expedAskLine(post) {
  const bits = [];
  if (post.ask.element) bits.push(ELEMENTS[post.ask.element].name);
  if (post.ask.role) bits.push(ROLES[post.ask.role].name + 's');
  return bits.length ? 'Asks for ' + bits.join(' and ') : 'Asks for nobody in particular';
}

function expedPayLine(pay) {
  const bits = [`<span class="emb">${fmt(pay.ember)} \u2726</span>`,
                `<span class="dust">${fmt(pay.dust)} dust</span>`];
  if (pay.seals) bits.push(`<span class="seal">${pay.seals} \u2736</span>`);
  return bits.join(' &nbsp;');
}

function renderExped() {
  const box = $('exped');
  if (!box) return;
  const slots = expedSlots();
  const now = Date.now();

  box.innerHTML = slots.map((s, i) => {
    const post = EXPED_BY_ID[s.post];
    const out = s.ids.length > 0;
    const ready = expedReady(s);
    const pay = expedPay(post, out ? s.ids : []);

    const faces = out
      ? `<div class="expparty">${s.ids.map(id =>
          `<span class="av mini" title="${esc(BY_ID[id].name)}">${art(BY_ID[id])}</span>`).join('')}</div>`
      : '';

    const foot = !out
      ? `<button class="btn" data-exped-pick="${i}">Send ${post.party === 1 ? 'one' : post.party}</button>`
      : ready
        ? `<button class="btn gold" data-exped-claim="${i}">They are back</button>`
        : `<span class="expclock num" data-exped-end="${s.end}">${fmtTime(Math.max(0, (s.end - now) / 1000))}</span>`;

    return `<div class="exprow${ready ? ' ready' : ''}">
      <div class="exphead">
        <span class="expname">${esc(post.name)}</span>
        <span class="exphrs num">${post.hours}h \u00b7 ${post.party}</span>
      </div>
      <div class="expflav">${esc(post.text)}</div>
      <div class="expask">${expedAskLine(post)}</div>
      ${faces}
      <div class="exppay">${out ? 'Brings back' : 'Pays about'} ${expedPayLine(out ? pay : expedPay(post, []))}</div>
      <div class="expfoot">${foot}</div>
    </div>`;
  }).join('');
}

/* Only the clocks, every second, so a countdown does not need the whole
   board rebuilt under the player's finger while they are choosing. */
function tickExped() {
  const now = Date.now();
  let anyReady = false;
  document.querySelectorAll('[data-exped-end]').forEach(n => {
    const left = (+n.dataset.expedEnd - now) / 1000;
    if (left <= 0) anyReady = true;
    else n.textContent = fmtTime(left);
  });
  if (anyReady && view === 'keep' && keepTab === 'away') renderExped();
}

/* ------------------------------------------------------------ the picker */

let expedPickSlot = -1, expedPicked = [];

function openExpedPick(slot) {
  expedPickSlot = slot;
  expedPicked = [];
  renderExpedPick();
  $('expedpick').hidden = false;
}

function renderExpedPick() {
  const s = expedSlots()[expedPickSlot];
  if (!s) return;
  const post = EXPED_BY_ID[s.post];
  const free = expedFree(expedPickSlot);

  $('ep-title').textContent = post.name;
  $('ep-sub').textContent = expedAskLine(post) + ' \u00b7 ' + post.hours + ' hours';

  $('ep-list').innerHTML = free.length ? free.map(c => {
    const on = expedPicked.indexOf(c.id) >= 0;
    const m = expedMatches(post, c.id);
    return `<button class="eppick${on ? ' on' : ''}" data-ep="${c.id}" aria-pressed="${on}">
      <span class="av mini">${art(c)}</span>
      <span class="epmeta">
        <span class="epnm">${esc(c.name)}</span>
        <span class="eprole" style="color:${ELEMENTS[c.element].hue}">${ELEMENTS[c.element].name} ${ROLES[c.role].name}</span>
      </span>
      ${m ? `<span class="epmatch">asked for</span>` : ''}
      <span class="eplv num">Lv ${state.owned[c.id].level}</span>
    </button>`;
  }).join('')
    : `<div class="frempty">Everyone you have is either in the Vigil or already out.
       Summon someone, or bring the Vigil home.</div>`;

  expedPickFoot();
}

/* Patched in place rather than redrawn. The list scrolls, and rebuilding
   its innerHTML sets scrollTop back to 0, so choosing the eighteenth
   character threw the list back to the first. */
function toggleExpedPick(id) {
  const s = expedSlots()[expedPickSlot];
  const post = EXPED_BY_ID[s.post];
  const at = expedPicked.indexOf(id);
  if (at >= 0) expedPicked.splice(at, 1);
  else if (expedPicked.length < post.party) expedPicked.push(id);
  else { toast('That posting takes ' + post.party + '.', 'bad'); return; }

  const btn = document.querySelector('.eppick[data-ep="' + id + '"]');
  if (btn) {
    const on = expedPicked.indexOf(id) >= 0;
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-pressed', on);
  }
  expedPickFoot();
}

/* The pay line and the send button, which are the only other things a
   choice changes. */
function expedPickFoot() {
  const s = expedSlots()[expedPickSlot];
  if (!s) return;
  const post = EXPED_BY_ID[s.post];
  $('ep-pay').innerHTML = expedPicked.length
    ? 'They would bring back ' + expedPayLine(expedPay(post, expedPicked))
    : 'Choose up to ' + post.party + '.';
  const go = $('ep-go');
  go.disabled = !expedPicked.length;
  go.textContent = expedPicked.length ? 'Send ' + expedPicked.length : 'Send';
}

function wireExped() {
  const board = $('exped');
  if (board) board.addEventListener('click', e => {
    const pick = e.target.closest('[data-exped-pick]');
    if (pick) { openExpedPick(+pick.dataset.expedPick); return; }
    const claim = e.target.closest('[data-exped-claim]');
    if (claim) {
      const pay = expedClaim(+claim.dataset.expedClaim);
      if (pay) {
        toast('Back safe. ' + fmt(pay.ember) + ' ember, ' + fmt(pay.dust) + ' dust'
              + (pay.seals ? ', ' + pay.seals + ' seals' : '') + '.', 'gold');
        renderExped(); renderBar(); renderTabs();
      }
    }
  });

  const list = $('ep-list');
  if (list) list.addEventListener('click', e => {
    const b = e.target.closest('[data-ep]');
    if (b) toggleExpedPick(b.dataset.ep);
  });

  const go = $('ep-go');
  if (go) go.addEventListener('click', () => {
    if (expedSend(expedPickSlot, expedPicked)) {
      $('expedpick').hidden = true;
      renderExped(); renderKeep();
      toast('Away they go.', '');
    }
  });

  const close = $('ep-close');
  if (close) close.addEventListener('click', () => { $('expedpick').hidden = true; });
}
