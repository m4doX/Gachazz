/* Nightfold Vigil — friends and feedback.

   Both need an account, and both are entirely optional: with no account the
   buttons say so and nothing else changes. Kept out of cloud.js because that
   file has one job, which is not losing anybody's save.

   The trust rule is the same as everywhere else here. Nothing below decides
   anything. Every call is an RPC or a policied table, and Postgres decides
   against auth.uid(). This file can ask to see a stranger's profile all it
   likes; it will get a row back only if the two of you are friends. */

const SOCIAL = { tag: '', name: '', friends: [], loaded: false, busy: false, err: '', tab: 'list' };

/* A generic "could not" told nobody anything, least of all me: the first
   friend request ever sent failed on a missing table grant and the toast
   said only that it had not worked. The server's own words go to the
   console every time, and as much of them as is useful goes on screen. */
function socialFail(what, error) {
  if (error) console.error('[social] ' + what, error);
  const m = error && error.message ? String(error.message) : '';
  if (/permission denied|violates row-level security/i.test(m)) {
    return what + ': the server refused it. The friends migration may not have been run.';
  }
  if (/duplicate key/i.test(m)) return 'You already have a tie with them.';
  if (/Failed to fetch|NetworkError/i.test(m)) return what + ': no answer from the server.';
  return m ? what + ': ' + m : what + '.';
}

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
    const { error } = await CLOUD.client.rpc('publish_card', {
      p_name: (look.name || '').slice(0, 24),
      p_card: card
    });
    /* Nothing on screen: a stale card is not worth interrupting anybody for.
       The console still gets it, so it is findable when something is wrong. */
    if (error) console.error('[social] publish_card', error);
  } catch (e) { console.error('[social] publish_card', e); }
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
    /* An RPC that fails comes back as data:null, not a throw, so without
       this the roll just looked empty and said nothing was wrong. */
    if (me.error || list.error) throw (me.error || list.error);
    if (me.data && me.data[0]) { SOCIAL.tag = me.data[0].tag || ''; SOCIAL.name = me.data[0].name || ''; }
    SOCIAL.friends = Array.isArray(list.data) ? list.data : [];
    SOCIAL.loaded = true;
  } catch (e) {
    SOCIAL.err = socialFail('Could not reach the roll', e);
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
    /* Checked separately from the empty case: a lookup that failed and a tag
       that does not exist are different news, and saying "no watcher with
       that tag" when the server never answered sends people hunting for a
       typo that is not there. */
    const { data, error: lookErr } = await CLOUD.client.rpc('find_player', { p_tag: want });
    if (lookErr) { SOCIAL.busy = false; toast(socialFail('Could not look that up', lookErr)); renderFriends(); return; }
    const who = data && data[0];
    if (!who) { SOCIAL.busy = false; toast('No watcher with that tag.'); renderFriends(); return; }
    if (SOCIAL.friends.some(f => f.user_id === who.user_id)) {
      SOCIAL.busy = false; toast('You already have a tie with them.'); renderFriends(); return;
    }
    const { error } = await CLOUD.client.from('friends')
      .insert({ asker: CLOUD.user.id, friend: who.user_id });
    SOCIAL.busy = false;
    if (error) { toast(socialFail('Could not send that request', error)); renderFriends(); return; }
    toast('Request sent to ' + (who.name || who.tag) + '.', 'good');
    const box = $('fr-tag'); if (box) box.value = '';
    SOCIAL.tab = 'wait';
    socialLoad(true);
  } catch (e) { SOCIAL.busy = false; toast(socialFail('Could not send that request', e)); renderFriends(); }
}

async function socialAccept(id) {
  if (!socialOn()) return;
  SOCIAL.busy = true; renderFriends();
  const { error } = await CLOUD.client.from('friends')
    .update({ status: 'accepted' }).eq('asker', id).eq('friend', CLOUD.user.id);
  SOCIAL.busy = false;
  if (error) { toast(socialFail('Could not accept that', error)); renderFriends(); return; }
  toast('Friend added.', 'good');
  SOCIAL.tab = 'list';
  socialLoad(true);
}

async function socialDrop(id) {
  if (!socialOn()) return;
  SOCIAL.busy = true; renderFriends();
  /* Either direction, because this one button refuses, cancels and removes. */
  const { error } = await CLOUD.client.from('friends').delete()
    .or('and(asker.eq.' + CLOUD.user.id + ',friend.eq.' + id + '),' +
        'and(asker.eq.' + id + ',friend.eq.' + CLOUD.user.id + ')');
  SOCIAL.busy = false;
  if (error) { toast(socialFail('Could not do that', error)); renderFriends(); return; }
  socialLoad(true);
}

/* ---------------------------------------------------------------- drawing */

function openFriends() {
  $('menu').hidden = true;
  /* Land on whatever most wants answering: a request somebody has sent you
     beats the list, and an empty list beats both. */
  if (SOCIAL.friends.some(f => f.status !== 'accepted' && f.direction === 'got')) SOCIAL.tab = 'wait';
  else if (SOCIAL.loaded && !SOCIAL.friends.some(f => f.status === 'accepted')) SOCIAL.tab = 'find';
  $('friends').hidden = false;
  renderFriends();
  if (!SOCIAL.loaded) socialLoad();
  else socialLoad(true);
  socialPublish();
}
function closeFriends() { $('friends').hidden = true; }

function friendRow(f) {
  const who = esc(f.name || f.tag || 'A watcher');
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

function setFriendTab(t) {
  SOCIAL.tab = t;
  renderFriends();
}

/* The badge on the bar button, and on the Pending tab. Only requests sent TO
   you count: your own outgoing ones are not news. */
function frWaiting() {
  return SOCIAL.friends.filter(f => f.status !== 'accepted' && f.direction === 'got').length;
}

function paintFriendDot() {
  const d = $('fr-dot'); if (!d) return;
  d.hidden = !(socialOn() && frWaiting() > 0);
}

function renderFriends() {
  const box = $('fr-body'); if (!box) return;
  const tabs = $('fr-tabs');
  paintFriendDot();

  if (!socialOn()) {
    if (tabs) tabs.hidden = true;
    $('fr-sub').textContent = 'an account is needed';
    box.innerHTML = `<p class="frempty">Friends need an account, so there is
      something for a friend to find.<br><br>Sign in from the menu and this fills in.</p>`;
    return;
  }
  if (tabs) tabs.hidden = false;

  const yours = SOCIAL.friends.filter(f => f.status === 'accepted');
  const asked = SOCIAL.friends.filter(f => f.status !== 'accepted' && f.direction === 'got');
  const sent  = SOCIAL.friends.filter(f => f.status !== 'accepted' && f.direction === 'sent');

  $('fr-sub').textContent = yours.length
    ? yours.length + (yours.length === 1 ? ' friend' : ' friends')
    : 'who you watch with';

  /* The waiting count rides on the tab itself, so it is visible from the
     other two. */
  [...tabs.querySelectorAll('[data-frtab]')].forEach(b => {
    const on = b.dataset.frtab === SOCIAL.tab;
    b.setAttribute('aria-selected', on ? 'true' : 'false');
    if (b.dataset.frtab === 'wait') {
      const n = asked.length;
      b.innerHTML = 'Pending' + (n ? ' <span class="frpip">' + n + '</span>' : '');
    }
  });

  let html = '';
  if (SOCIAL.err) html += `<p class="savewhen bad">${esc(SOCIAL.err)}</p>`;

  if (SOCIAL.tab === 'list') {
    html += yours.length
      ? `<div class="frsec">${yours.map(friendRow).join('')}</div>`
      : `<p class="frempty">No friends here yet.<br><br>
           Open <b>Find</b>, give somebody your tag, and they will show up here.</p>`;

  } else if (SOCIAL.tab === 'wait') {
    if (!asked.length && !sent.length) {
      html += `<p class="frempty">Nothing waiting.<br><br>
        Requests sent to you, and requests you are still waiting on, both land here.</p>`;
    } else {
      if (asked.length) html += `<div class="frsec"><h3>Asking for you</h3>${asked.map(friendRow).join('')}</div>`;
      if (sent.length) html += `<div class="frsec"><h3>Waiting on them</h3>${sent.map(friendRow).join('')}</div>`;
    }

  } else {
    html += `<div class="frsec">
      <h3>Your tag</h3>
      <div class="frtag">
        <b class="num" id="fr-mytag">${esc(SOCIAL.tag || '\u2014')}</b>
        <button class="btn quiet" id="fr-copy">Copy</button>
      </div>
      <p class="frhint">Give this to somebody and they can add you. Five letters,
        no vowels, so it never spells anything by accident.</p>
      ${SOCIAL.name ? '' : `<p class="frhint warn">You have no name set, so friends see
        your tag where a name should be. Menu \u2192 Your profile fixes it.</p>`}
    </div>
    <div class="frsec">
      <h3>Add somebody</h3>
      <div class="fradd">
        <input id="fr-tag" maxlength="5" placeholder="THEIR TAG" aria-label="A watcher&rsquo;s tag"
               autocomplete="off" spellcheck="false" ${SOCIAL.busy ? 'disabled' : ''}>
        <button class="btn gold" id="fr-add" ${SOCIAL.busy ? 'disabled' : ''}>Ask</button>
      </div>
      <p class="frhint">They have to accept before either of you can see the other\u2019s record.</p>
    </div>`;
  }
  box.innerHTML = html;

  /* These two only exist on the Find tab, so they are wired each time it is
     drawn rather than once at startup. */
  const add = $('fr-add');
  if (add) add.addEventListener('click', () => socialAsk($('fr-tag').value));
  const tagbox = $('fr-tag');
  if (tagbox) tagbox.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); socialAsk(tagbox.value); }
  });
  const copy = $('fr-copy');
  if (copy) copy.addEventListener('click', () => {
    if (!SOCIAL.tag) return;
    try {
      navigator.clipboard.writeText(SOCIAL.tag);
      toast('Tag copied.', 'good');
    } catch (e) { toast('Your tag is ' + SOCIAL.tag + '.'); }
  });
}

/* A friend's profile, drawn from the snapshot they published. */
function openFriendCard(id) {
  const f = SOCIAL.friends.find(x => x.user_id === id && x.status === 'accepted');
  if (!f) return;
  const c = f.card || null;
  const title = c && typeof fineryItem === 'function' && fineryItem('title', c.title);
  /* Somebody who never set a name is not "a watcher" — that names nobody.
     Their tag at least tells the two of you apart. */
  const when = f.card_at ? 'as of ' + new Date(f.card_at).toLocaleDateString() : '';
  $('fc-who').textContent = f.name || f.tag || 'A watcher';
  $('fc-sub').textContent = f.name ? [f.tag, when].filter(Boolean).join(' \u00b7 ') : when;
  const head = $('fc-head');
  head.style.cssText = c && typeof plateStyle === 'function' ? plateStyle(c.plate) : '';
  head.classList.toggle('plated', !!(c && c.plate && c.plate !== 'none'));
  /* 'big', not ''. .av carries no size of its own — tiny, mini and big are
     the only three that set one — so an empty class collapsed the whole
     avatar to a dot beside the title. */
  $('fc-av').innerHTML = typeof avatarHTML === 'function'
    ? avatarHTML(c ? c.frame || 'none' : 'none', c ? c.face : null, 'big')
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
  if (error) { toast(socialFail('That did not send', error)); return; }
  closeFeedback();
  toast('Sent \u2014 thank you. It is read.', 'good');
}

/* ----------------------------------------------------------------- wiring */

function wireSocial() {
  const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };

  /* The artifact build cannot reach any other host, so an account is
     impossible there and a Friends button would be a door onto a wall. */
  const btn = $('friends-btn');
  if (btn && typeof cloudPossible === 'function' && !cloudPossible()) btn.hidden = true;
  on('friends-btn', openFriends);
  on('fr-close', closeFriends);
  on('fc-close', closeFriendCard);

  const tabs = $('fr-tabs');
  if (tabs) tabs.addEventListener('click', e => {
    const t = e.target.closest('[data-frtab]');
    if (t) setFriendTab(t.dataset.frtab);
  });
  on('menu-feedback', openFeedback);
  on('fb-close', closeFeedback);
  on('fb-send', sendFeedback);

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
