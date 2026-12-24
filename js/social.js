/* Nightfold Vigil — friends and feedback.

   Both need an account, and both are entirely optional: with no account the
   buttons say so and nothing else changes. Kept out of cloud.js because that
   file has one job, which is not losing anybody's save.

   The trust rule is the same as everywhere else here. Nothing below decides
   anything. Every call is an RPC or a policied table, and Postgres decides
   against auth.uid(). This file can ask to see a stranger's profile all it
   likes; it will get a row back only if the two of you are friends. */

const SOCIAL = { tag: '', name: '', friends: [], loaded: false, busy: false, err: '' };

function socialOn() {
  return !!(typeof CLOUD === 'object' && CLOUD.client && CLOUD.user);
}

/* ------------------------------------------------------------- publishing */

/* Your card is a snapshot, not a live read: a friend seeing figures an hour
   old is fine, and the alternative is letting one account read another's
   save, which is a far bigger door to open for a much smaller prize. */
async function socialPublish() {
  if (!socialOn()) return;
  try {
    const look = typeof lookOf === 'function' ? lookOf() : {};
    const card = myCard();
    card.frame = look.frame || 'none';
    card.title = look.title || 'watcher';
    card.plate = look.plate || 'none';
    card.face  = typeof lookFace === 'function' ? lookFace() : null;
    await CLOUD.client.rpc('publish_card', {
      p_name: (look.name || '').slice(0, 24),
      p_card: card
    });
  } catch (e) { /* a card that fails to publish is not worth a word to anyone */ }
}

/* ---------------------------------------------------------------- reading */

async function socialLoad(quiet) {
  if (!socialOn()) { SOCIAL.loaded = true; renderFriends(); return; }
  SOCIAL.busy = true; SOCIAL.err = ''; if (!quiet) renderFriends();
  try {
    const [me, list] = await Promise.all([
      CLOUD.client.rpc('my_tag'),
      CLOUD.client.rpc('my_friends')
    ]);
    if (me.data && me.data[0]) { SOCIAL.tag = me.data[0].tag || ''; SOCIAL.name = me.data[0].name || ''; }
    SOCIAL.friends = Array.isArray(list.data) ? list.data : [];
    SOCIAL.loaded = true;
  } catch (e) {
    SOCIAL.err = 'Could not reach the roll. Try again in a moment.';
  }
  SOCIAL.busy = false;
  renderFriends();
}

/* ----------------------------------------------------------------- asking */

async function socialAsk(tag) {
  if (!socialOn()) return;
  const want = String(tag || '').trim().toUpperCase();
  if (!want) return;
  if (want === SOCIAL.tag) { toast('That is your own tag.'); return; }
  SOCIAL.busy = true; renderFriends();
  try {
    const { data } = await CLOUD.client.rpc('find_player', { p_tag: want });
    const who = data && data[0];
    if (!who) { SOCIAL.busy = false; toast('No watcher with that tag.'); renderFriends(); return; }
    if (SOCIAL.friends.some(f => f.user_id === who.user_id)) {
      SOCIAL.busy = false; toast('You already have a tie with them.'); renderFriends(); return;
    }
    const { error } = await CLOUD.client.from('friends')
      .insert({ asker: CLOUD.user.id, friend: who.user_id });
    SOCIAL.busy = false;
    if (error) { toast('Could not send that request.'); renderFriends(); return; }
    toast('Request sent to ' + (who.name || who.tag) + '.', 'good');
    const box = $('fr-tag'); if (box) box.value = '';
    socialLoad(true);
  } catch (e) { SOCIAL.busy = false; toast('Could not send that request.'); renderFriends(); }
}

async function socialAccept(id) {
  if (!socialOn()) return;
  SOCIAL.busy = true; renderFriends();
  const { error } = await CLOUD.client.from('friends')
    .update({ status: 'accepted' }).eq('asker', id).eq('friend', CLOUD.user.id);
  SOCIAL.busy = false;
  if (error) { toast('Could not accept that.'); renderFriends(); return; }
  toast('Friend added.', 'good');
  socialLoad(true);
}

async function socialDrop(id) {
  if (!socialOn()) return;
  SOCIAL.busy = true; renderFriends();
  /* Either direction, because this one button refuses, cancels and removes. */
  await CLOUD.client.from('friends').delete()
    .or('and(asker.eq.' + CLOUD.user.id + ',friend.eq.' + id + '),' +
        'and(asker.eq.' + id + ',friend.eq.' + CLOUD.user.id + ')');
  SOCIAL.busy = false;
  socialLoad(true);
}

/* ---------------------------------------------------------------- drawing */

function openFriends() {
  $('menu').hidden = true;
  $('friends').hidden = false;
  renderFriends();
  if (!SOCIAL.loaded) socialLoad();
  else socialLoad(true);
  socialPublish();
}
function closeFriends() { $('friends').hidden = true; }

function friendRow(f) {
  const who = esc(f.name || 'A watcher');
  const tag = esc(f.tag || '');
  const av = typeof avatarHTML === 'function' && f.card
    ? avatarHTML(f.card.frame || 'none', f.card.face || null, 'tiny')
    : '<div class="av tiny blank"></div>';
  if (f.status === 'accepted') {
    return `<div class="frrow" data-fr="${f.user_id}">
      ${av}
      <div class="frwho"><b>${who}</b><span>${tag}${f.card && f.card.depth != null
        ? ' \u00b7 stage ' + fmt(f.card.depth) : ''}</span></div>
      <button class="btn quiet" data-frsee="${f.user_id}">View</button>
      <button class="btn quiet danger" data-frdrop="${f.user_id}" aria-label="Remove ${who}">Remove</button>
    </div>`;
  }
  if (f.direction === 'got') {
    return `<div class="frrow pending">
      ${av}
      <div class="frwho"><b>${who}</b><span>${tag} \u00b7 wants to be friends</span></div>
      <button class="btn gold" data-fryes="${f.user_id}">Accept</button>
      <button class="btn quiet" data-frdrop="${f.user_id}">Refuse</button>
    </div>`;
  }
  return `<div class="frrow pending">
    ${av}
    <div class="frwho"><b>${who}</b><span>${tag} \u00b7 asked, waiting</span></div>
    <button class="btn quiet" data-frdrop="${f.user_id}">Cancel</button>
  </div>`;
}

function renderFriends() {
  const box = $('fr-body'); if (!box) return;
  if (!socialOn()) {
    box.innerHTML = `<p class="savewhen">Friends need an account, so there is something
      for a friend to find. Sign in from the menu and this fills in.</p>`;
    $('fr-mytag').textContent = '';
    return;
  }
  $('fr-mytag').innerHTML = SOCIAL.tag
    ? `Your tag is <b class="num">${esc(SOCIAL.tag)}</b> \u2014 give it to someone to be found.`
    : 'Fetching your tag\u2026';

  const yours = SOCIAL.friends.filter(f => f.status === 'accepted');
  const asked = SOCIAL.friends.filter(f => f.status !== 'accepted' && f.direction === 'got');
  const sent  = SOCIAL.friends.filter(f => f.status !== 'accepted' && f.direction === 'sent');

  let html = '';
  if (SOCIAL.err) html += `<p class="savewhen bad">${esc(SOCIAL.err)}</p>`;
  if (asked.length) html += `<div class="frsec"><h3>Asking for you</h3>${asked.map(friendRow).join('')}</div>`;
  html += `<div class="frsec"><h3>Your friends${yours.length ? ' \u00b7 ' + yours.length : ''}</h3>`
        + (yours.length ? yours.map(friendRow).join('')
           : `<p class="savewhen">Nobody yet. Ask for someone by their tag above.</p>`)
        + `</div>`;
  if (sent.length) html += `<div class="frsec"><h3>Waiting on them</h3>${sent.map(friendRow).join('')}</div>`;
  box.innerHTML = html;
}

/* A friend's profile, drawn from the snapshot they published. */
function openFriendCard(id) {
  const f = SOCIAL.friends.find(x => x.user_id === id && x.status === 'accepted');
  if (!f) return;
  const c = f.card || null;
  const title = c && typeof fineryItem === 'function' && fineryItem('title', c.title);
  $('fc-who').textContent = f.name || 'A watcher';
  $('fc-sub').textContent = (f.tag || '') + (f.card_at
    ? ' \u00b7 as of ' + new Date(f.card_at).toLocaleDateString() : '');
  const head = $('fc-head');
  head.style.cssText = c && typeof plateStyle === 'function' ? plateStyle(c.plate) : '';
  head.classList.toggle('plated', !!(c && c.plate && c.plate !== 'none'));
  $('fc-av').innerHTML = typeof avatarHTML === 'function'
    ? avatarHTML(c ? c.frame || 'none' : 'none', c ? c.face : null, '')
    : '';
  $('fc-title').textContent = title ? title.text : '';
  $('fc-stats').innerHTML = statTiles(c);
  $('friendcard').hidden = false;
}
function closeFriendCard() { $('friendcard').hidden = true; }

/* --------------------------------------------------------------- feedback */

function openFeedback() {
  $('menu').hidden = true;
  const f = $('feedback'); if (!f) return;
  $('fb-body').value = '';
  $('fb-note').textContent = socialOn()
    ? 'It reaches the person who makes this game, and nobody else.'
    : 'Feedback needs an account, so there is somebody to reply to. Sign in from the menu.';
  $('fb-send').disabled = !socialOn();
  f.hidden = false;
  if (socialOn()) setTimeout(() => $('fb-body').focus(), 60);
}
function closeFeedback() { $('feedback').hidden = true; }

async function sendFeedback() {
  if (!socialOn()) return;
  const body = $('fb-body').value.trim();
  const kind = $('fb-kind').value;
  if (body.length < 4) { toast('A few more words than that.'); return; }
  if (body.length > 2000) { toast('That is longer than the box allows.'); return; }
  $('fb-send').disabled = true;
  const { error } = await CLOUD.client.from('feedback').insert({
    user_id: CLOUD.user.id, kind, body,
    version: typeof APP_VERSION === 'string' ? APP_VERSION : null
  });
  $('fb-send').disabled = false;
  if (error) { toast('That did not send. Try again in a moment.'); return; }
  closeFeedback();
  toast('Sent \u2014 thank you. It is read.', 'good');
}

/* ----------------------------------------------------------------- wiring */

function wireSocial() {
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
  on('menu-friends', openFriends);
  on('fr-close', closeFriends);
  on('fr-add', () => socialAsk($('fr-tag').value));
  on('fc-close', closeFriendCard);
  on('menu-feedback', openFeedback);
  on('fb-close', closeFeedback);
  on('fb-send', sendFeedback);

  const tagbox = $('fr-tag');
  if (tagbox) tagbox.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); socialAsk(tagbox.value); }
  });

  const body = $('fr-body');
  if (body) body.addEventListener('click', e => {
    const t = e.target.closest('[data-frsee],[data-fryes],[data-frdrop]');
    if (!t) return;
    if (t.dataset.frsee) openFriendCard(t.dataset.frsee);
    else if (t.dataset.fryes) socialAccept(t.dataset.fryes);
    else if (t.dataset.frdrop) socialDrop(t.dataset.frdrop);
  });

  /* Click the backdrop to leave, the same as every other overlay here. */
  ['friends', 'friendcard', 'feedback'].forEach(id => {
    const el = $(id);
    if (el) el.addEventListener('click', e => { if (e.target.id === id) el.hidden = true; });
  });
}
