/* Nightfold Vigil — accounts and cloud saves.
   An account is optional. With none, the game saves to this browser as before;
   signing in adds a copy in the cloud so progress follows you between devices.
   The local save is never thrown away, so losing the network loses nothing. */

const CLOUD = { client: null, user: null, ready: false, busy: false, lastPushed: '', error: '' };

function cloudConfigured() {
  return typeof SUPABASE_URL === 'string' && SUPABASE_URL.length > 0
      && typeof SUPABASE_ANON_KEY === 'string' && SUPABASE_ANON_KEY.length > 0;
}

/* The artifact build runs under a policy that forbids calling other hosts, so
   there is no point offering an account there. */
function cloudPossible() { return cloudConfigured() && !!window.supabase; }

async function cloudInit() {
  if (!cloudPossible()) { renderAccount(); return; }
  try {
    CLOUD.client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'nightfold.auth' }
    });
    const { data } = await CLOUD.client.auth.getSession();
    CLOUD.user = data && data.session ? data.session.user : null;
    CLOUD.ready = true;
    CLOUD.client.auth.onAuthStateChange((_evt, session) => {
      CLOUD.user = session ? session.user : null;
      renderAccount();
      /* Standing and admin rights belong to the account, not the browser, so
         they are re-read on every change of who is signed in — including the
         sign-out that clears them. */
      if (typeof adminLoad === 'function') adminLoad().then(() => {
        if (CLOUD.user && typeof claimGrants === 'function') claimGrants();
      });
    });
    if (CLOUD.user) await cloudArrive();
    if (CLOUD.user && typeof adminLoad === 'function') {
      await adminLoad();
      await claimGrants();
    }
  } catch (e) {
    CLOUD.ready = false;
    CLOUD.error = 'Could not reach the save server.';
  }
  renderAccount();
}

/* ------------------------------------------------------------- transport */

async function cloudPull() {
  const { data, error } = await CLOUD.client
    .from('saves').select('data, updated_at').eq('user_id', CLOUD.user.id).maybeSingle();
  if (error) throw error;
  return data;
}

async function cloudPush(force) {
  if (!CLOUD.user || !CLOUD.client) return false;
  /* A banned account is refused by the policy anyway. Stopping here keeps the
     game from firing a request every ten seconds that it knows will fail. */
  if (typeof ADMIN === 'object' && ADMIN.banned) return false;
  state.lastTick = Date.now();
  const body = JSON.stringify(state);
  if (!force && body === CLOUD.lastPushed) return false;
  const { error } = await CLOUD.client.from('saves').upsert({
    user_id: CLOUD.user.id, data: JSON.parse(body), updated_at: new Date().toISOString()
  });
  if (error) { CLOUD.error = error.message; return false; }
  CLOUD.lastPushed = body;
  CLOUD.error = '';
  return true;
}

/* ------------------------------------------------- arriving with a session */

function saveScore(s) {
  return (s.depth || 0) * 1000 + ((s.stats && s.stats.pulls) || 0) + Object.keys(s.owned || {}).length * 10;
}
function saveSummary(s, when) {
  return {
    depth: s.depth || 0,
    chars: Object.keys(s.owned || {}).length,
    pulls: (s.stats && s.stats.pulls) || 0,
    when: when ? new Date(when).toLocaleString() : 'just now'
  };
}

/* Called once a session exists. Decides between what is here and what is stored. */
async function cloudArrive() {
  let remote = null;
  try { remote = await cloudPull(); }
  catch (e) { CLOUD.error = 'Could not read your cloud save.'; renderAccount(); return; }

  if (!remote || !remote.data || !remote.data.owned) {   /* first sign-in: adopt this device */
    await cloudPush(true);
    toast('Account linked. This save is now backed up.', 'good');
    return;
  }

  const here = saveScore(state), there = saveScore(remote.data);
  if (there === here) { CLOUD.lastPushed = JSON.stringify(state); return; }

  /* Never silently discard progress — let the player pick. */
  askWhichSave(saveSummary(state, null), saveSummary(remote.data, remote.updated_at), remote.data);
}

function askWhichSave(local, cloud, cloudData) {
  const row = s => `<div class="haul">
      <div><span>Deepest stage</span><strong>${s.depth || '—'}</strong></div>
      <div><span>Characters found</span><strong>${s.chars}</strong></div>
      <div><span>Summons</span><strong>${s.pulls}</strong></div>
      <div><span>Saved</span><strong>${esc(s.when)}</strong></div>
    </div>`;
  $('pick-local').innerHTML = row(local);
  $('pick-cloud').innerHTML = row(cloud);
  window.__cloudPending = cloudData;
  $('picksave').hidden = false;
}

function takeCloudSave() {
  const d = window.__cloudPending;
  $('picksave').hidden = true;
  if (!d) return;
  adopt(d);
  CLOUD.lastPushed = JSON.stringify(state);
  save();
  rebootViews();
  toast('Cloud save loaded.', 'good');
}
function keepLocalSave() {
  $('picksave').hidden = true;
  cloudPush(true).then(() => toast('This device\u2019s save is now the one in the cloud.', 'good'));
}

/* --------------------------------------------------------------- the form */

function openAuth(mode) {
  /* Sign-in is reached from the menu, and the menu sits on top of it. Closing
     it here rather than asking the player to close it themselves. */
  $('menu').hidden = true;
  $('auth-mode').value = mode || 'in';
  $('auth-err').textContent = '';
  $('auth-email').value = '';
  $('auth-pass').value = '';
  paintAuth();
  $('authbox').hidden = false;
  setTimeout(() => $('auth-email').focus(), 30);
}

function paintAuth() {
  const up = $('auth-mode').value === 'up';
  $('auth-title').textContent = up ? 'Create an account' : 'Sign in';
  $('auth-go').textContent = up ? 'Create account' : 'Sign in';
  $('auth-swap').textContent = up ? 'I already have an account' : 'Create an account instead';
  $('auth-note').textContent = up
    ? 'Your current progress is kept and becomes this account\u2019s save.'
    : 'Signing in on a new device will offer you the cloud save.';
}

async function submitAuth() {
  const email = $('auth-email').value.trim();
  const pass = $('auth-pass').value;
  const up = $('auth-mode').value === 'up';
  const err = $('auth-err');

  if (!email || email.indexOf('@') < 1) { err.textContent = 'That does not look like an email address.'; return; }
  if (pass.length < 8) { err.textContent = 'Use a password of at least 8 characters.'; return; }

  $('auth-go').disabled = true;
  $('auth-go').textContent = up ? 'Creating…' : 'Signing in…';
  try {
    const fn = up ? 'signUp' : 'signInWithPassword';
    const { data, error } = await CLOUD.client.auth[fn]({ email: email, password: pass });
    if (error) { err.textContent = error.message; return; }
    if (up && !data.session) {
      err.textContent = 'Account made. Confirm the link in your email, then sign in.';
      $('auth-mode').value = 'in'; paintAuth();
      return;
    }
    CLOUD.user = data.user;
    $('authbox').hidden = true;
    await cloudArrive();
    renderAccount();
  } catch (e) {
    err.textContent = 'Could not reach the save server. Your progress is still safe in this browser.';
  } finally {
    $('auth-go').disabled = false;
    paintAuth();
  }
}

async function signOutCloud() {
  const el = $('account');
  if (CLOUD.busy) return;                 /* a second click must not race the first */
  CLOUD.busy = true;
  if (el) { el.disabled = true; el.textContent = 'Saving\u2026'; }
  /* Push one last time, and remember whether it landed: whether this device
     may be cleared afterwards depends entirely on the answer. */
  let pushed = false;
  try { pushed = await cloudPush(true); } catch (e) { pushed = false; }
  try { await CLOUD.client.auth.signOut(); } catch (e) {}
  CLOUD.user = null; CLOUD.lastPushed = ''; CLOUD.busy = false;
  if (el) el.disabled = false;

  if (pushed) {
    /* The progress belongs to the account, not to the browser. Leaving it
       behind meant the next person to sign up on this machine inherited it
       whole — somebody else's vigil, their characters, their depth. Clearing
       is safe here and only here, because the push above is known to have
       landed: signing back in brings every bit of it down again. */
    wipe();
    rebootViews();
    renderAccount();
    toast('Signed out. Your progress is in your account; this device starts fresh.');
  } else {
    /* Offline, or refused. Erasing now would erase the only copy. */
    renderAccount();
    toast('Signed out, but the last save did not reach the server — this device '
        + 'keeps your progress so none of it is lost.', 'bad');
  }
}

/* --------------------------------------------------------------- the chip */

function renderAccount() {
  const el = $('account');
  if (!el) return;

  /* Sign-in now lives a tap deeper, inside the menu, so the menu button has to
     carry the fact that the save is not backed up anywhere. A dot only when
     there is something to do about it: never when accounts are unavailable. */
  const dot = $('menu-dot');
  if (dot) dot.hidden = !(cloudPossible() && !CLOUD.user);
  if (!cloudPossible()) {
    el.hidden = false;
    el.className = 'btn quiet';
    el.textContent = 'Saved on this device';
    el.disabled = true;
    el.title = 'Accounts need the hosted build; this copy saves to your browser only.';
    return;
  }
  el.hidden = false;
  el.disabled = false;
  if (CLOUD.user) {
    el.className = 'btn quiet on';
    el.textContent = CLOUD.user.email ? CLOUD.user.email.split('@')[0] : 'Signed in';
    el.title = 'Signed in as ' + (CLOUD.user.email || '') + ' — click to sign out';
  } else {
    el.className = 'btn quiet';
    el.textContent = 'Sign in to save';
    el.title = 'Keep your progress across devices';
  }
}
