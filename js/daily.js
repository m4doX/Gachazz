/* ──────────────────────────────────────────────────────── daily objectives

   Three small goals a day, so there is a reason to open the game that is
   not "watch a number go up". Each is measured against a counter the game
   already keeps: a snapshot is taken at the start of the day and the goal
   is the difference since. That means no new hooks scattered through the
   fight, the summon and the forge, and no way for a counter to be bumped
   twice by two systems disagreeing about what an event was.

   Rewards scale with depth, or they would be worth having on day one and
   worth nothing by stage fifty.                                          */

/* Each goal names a counter in state.stats and how many of it. `n` is a
   function of depth so the ask grows a little with the player. */
const DAILY_GOALS = [
  { id: 'clears', stat: 'clears', n: () => 5,  text: d => 'Hold ' + d + ' more stages' },
  { id: 'pulls',  stat: 'pulls',  n: () => 5,  text: d => 'Open the gate ' + d + ' times' },
  { id: 'forge',  stat: 'wpulls', n: () => 3,  text: d => 'Work the forge ' + d + ' times' },
  { id: 'taps',   stat: 'taps',   n: () => 80, text: d => 'Strike the well ' + d + ' times' },
  { id: 'exped',  stat: 'exped',  n: () => 2,  text: d => 'Bring back ' + d + ' expeditions' },
  { id: 'ups',    stat: 'ups',    n: () => 3,  text: d => 'Raise an upgrade ' + d + ' times' }
];
const DAILY_BY_ID = {};
DAILY_GOALS.forEach(g => { DAILY_BY_ID[g.id] = g; });

const DAILY_PICKS = 3;

/* Local date, not UTC: a day should turn over at the player's midnight,
   not at some hour that depends on where they happen to live. */
function dailyKey() {
  const t = new Date();
  return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate();
}

/* The two counters no existing stat covered. Added here rather than in
   freshState so an old save grows them quietly on first load. */
function dailyStat(k) {
  if (typeof state.stats[k] !== 'number' || !isFinite(state.stats[k])) state.stats[k] = 0;
  return state.stats[k];
}

function dailyBoard() {
  const key = dailyKey();
  let d = state.daily;
  const stale = !d || typeof d !== 'object' || d.day !== key
    || !Array.isArray(d.picks) || d.picks.length !== DAILY_PICKS
    || d.picks.some(id => !DAILY_BY_ID[id]);

  if (stale) {
    const pool = DAILY_GOALS.slice();
    const picks = [];
    while (picks.length < DAILY_PICKS && pool.length) {
      picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
    }
    const base = {};
    picks.forEach(id => { base[id] = dailyStat(DAILY_BY_ID[id].stat); });
    d = state.daily = { day: key, picks, base, claimed: [], bonus: false };
  }
  if (!Array.isArray(d.claimed)) d.claimed = [];
  if (!d.base || typeof d.base !== 'object') d.base = {};
  d.picks.forEach(id => {
    if (typeof d.base[id] !== 'number' || !isFinite(d.base[id])) d.base[id] = dailyStat(DAILY_BY_ID[id].stat);
  });
  return d;
}

function dailyProgress(id) {
  const d = dailyBoard(), g = DAILY_BY_ID[id];
  /* A counter that went backwards (a fresh save adopted over an old one)
     must not leave a goal impossible; the floor re-bases it. */
  const now = dailyStat(g.stat);
  if (now < d.base[id]) d.base[id] = now;
  return Math.min(g.n(), now - d.base[id]);
}

function dailyDone(id) { return dailyProgress(id) >= DAILY_BY_ID[id].n(); }
function dailyClaimed(id) { return dailyBoard().claimed.indexOf(id) >= 0; }

function dailyReward() {
  const d = Math.max(1, state.depth || 1);
  return {
    star: Math.round(F.idleStarlight(d) * 1800),      /* half an hour of gems */
    dust: Math.round(8 + 0.25 * d)
  };
}
function dailyBonusReward() {
  const d = Math.max(1, state.depth || 1);
  return { star: Math.round(F.idleStarlight(d) * 2700), dust: Math.round(14 + 0.4 * d), seals: 1 };
}

function dailyClaim(id) {
  const d = dailyBoard();
  if (d.picks.indexOf(id) < 0 || !dailyDone(id) || dailyClaimed(id)) return null;
  const pay = dailyReward();
  state.starlight += pay.star; state.dust += pay.dust;
  d.claimed.push(id);
  save();
  if (typeof cloudPush === 'function') cloudPush();
  return pay;
}

function dailyClaimBonus() {
  const d = dailyBoard();
  if (d.bonus || d.claimed.length < d.picks.length) return null;
  const pay = dailyBonusReward();
  state.starlight += pay.star; state.dust += pay.dust; state.seals += pay.seals;
  d.bonus = true;
  save();
  if (typeof cloudPush === 'function') cloudPush();
  return pay;
}

/* How many are sitting there waiting to be collected, for the dot. */
function dailyWaiting() {
  const d = dailyBoard();
  let n = d.picks.filter(id => dailyDone(id) && !dailyClaimed(id)).length;
  if (!d.bonus && d.claimed.length >= d.picks.length) n++;
  return n;
}

/* ------------------------------------------------------------------- view */

function renderDaily() {
  const box = $('daily');
  if (!box) return;
  const d = dailyBoard();
  const pay = dailyReward(), bpay = dailyBonusReward();

  const rows = d.picks.map(id => {
    const g = DAILY_BY_ID[id], want = g.n(), got = dailyProgress(id);
    const done = got >= want, claimed = dailyClaimed(id);
    return `<div class="dayrow${claimed ? ' got' : done ? ' ready' : ''}">
      <div class="daytext">
        <span class="daygoal">${esc(g.text(want))}</span>
        <span class="daybar"><i style="width:${Math.round(got / want * 100)}%"></i></span>
      </div>
      <div class="dayact">${
        claimed ? '<span class="daytick" aria-label="collected">\u2713</span>'
        : done ? `<button class="btn gold tiny" data-daily="${id}">Collect</button>`
        : `<span class="daynum num">${got}/${want}</span>`}</div>
    </div>`;
  }).join('');

  const allDone = d.claimed.length >= d.picks.length;
  const foot = d.bonus
    ? '<div class="daybonus got">All three done. Come back tomorrow.</div>'
    : allDone
      ? `<div class="daybonus"><button class="btn gold" data-daily-bonus="1">Collect the day</button></div>`
      : `<div class="daybonus muted">All three pays a further ${fmt(bpay.star)} \u27e1, ${bpay.dust} \u25c7 and a medal.</div>`;

  box.innerHTML = `<div class="dayhead"><span>Today</span>
      <span class="hint">each pays ${fmt(pay.star)} \u27e1 \u00b7 ${pay.dust} \u25c7</span></div>
    ${rows}${foot}`;
}

function wireDaily() {
  const box = $('daily');
  if (!box) return;
  box.addEventListener('click', e => {
    const one = e.target.closest('[data-daily]');
    if (one) {
      const pay = dailyClaim(one.dataset.daily);
      if (pay) { toast('Collected. ' + fmt(pay.star) + ' gems, ' + pay.dust + ' shards.', 'gold');
                 renderDaily(); renderBar(); renderTabs(); }
      return;
    }
    if (e.target.closest('[data-daily-bonus]')) {
      const pay = dailyClaimBonus();
      if (pay) { toast('The day is yours. ' + fmt(pay.star) + ' gems, ' + pay.dust + ' shards, a medal.', 'gold');
                 renderDaily(); renderBar(); renderTabs(); }
    }
  });
}
