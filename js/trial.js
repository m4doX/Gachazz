/* ──────────────────────────────────────────────────────────────── trials

   The fight has elements, roles and skills, and a single ladder never
   once asks you to use any of it: find four good characters, equip them,
   never think again. Trials ask. Each one is a single hard foe with a
   standing condition — one element strikes true and nothing else does, or
   nobody heals unless you brought a Mender — so clearing all three in a
   day means fielding three different fours out of the roster you have
   been hoarding.

   A trial borrows the arena for one fight. It never touches your depth,
   your stage, or the ladder's rewards; win or lose, the Vigil goes back
   to where it was.                                                       */

const TRIALS = [
  { id: 'green', name: 'The Choking Green', el: 'verdant',
    text: 'Roots to the knee. Nothing but Verdant can find it.' },
  { id: 'undertow', name: 'The Undertow', el: 'tide',
    text: 'Everything is wet and heavy. Only Tide moves properly.' },
  { id: 'forgeheat', name: 'Forge-Heat', el: 'ember',
    text: 'The air bends. Only Ember is at home in it.' },
  { id: 'keening', name: 'The Keening', el: 'gale',
    text: 'A note under everything. Only Gale can hear past it.' },
  { id: 'glare', name: 'The Glare', el: 'lumen',
    text: 'Too bright to aim. Only Lumen keeps its eyes open.' },
  { id: 'unlit', name: 'The Unlit Hour', el: 'umbra',
    text: 'No light at all. Only Umbra knows the way.' }
];
const TRIAL_BY_ID = {};
TRIALS.forEach(t => { TRIAL_BY_ID[t.id] = t; });

const TRIAL_PICKS = 3;
/* Nothing, not "less". A penalty only slows a wrong party down: measured
   across five depths, an off-element Vigil still won every trial it could
   reach, just more slowly, so the condition decided nothing. At zero the
   trial asks a question with one answer — bring who it named — which is
   the entire reason it exists. */
const TRIAL_OFF = 0;

/* The run in progress, if any. Deliberately not in state: a trial that
   was halfway through when the tab shut is simply not taken. */
let trialRun = null;

function trialKey() {
  const t = new Date();
  return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate();
}

function trialBoard() {
  const key = trialKey();
  let b = state.trials;
  const stale = !b || typeof b !== 'object' || b.day !== key
    || !Array.isArray(b.picks) || b.picks.length !== TRIAL_PICKS
    || b.picks.some(id => !TRIAL_BY_ID[id]);
  if (stale) {
    const pool = TRIALS.slice(), picks = [];
    while (picks.length < TRIAL_PICKS && pool.length) {
      picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0].id);
    }
    b = state.trials = { day: key, picks, won: [] };
  }
  if (!Array.isArray(b.won)) b.won = [];
  return b;
}

function trialBeaten(id) { return trialBoard().won.indexOf(id) >= 0; }
function trialLeft() { return trialBoard().picks.filter(id => !trialBeaten(id)).length; }

/* Tuned off the ladder the player has actually cleared, so a trial is a
   real fight at every depth rather than a wall early and a nuisance late.
   A shade above a boss of their deepest stage, which they can beat with
   the right four and cannot with the wrong ones. */
/* The last warden they actually beat, not their current stage. Bosses
   stand every tenth stage, so a player at 58 has beaten stage 50's and not
   stage 60's; scaling to a boss at 58 made trials unwinnable for anyone
   mid-decade, at any multiplier I tried. */
function trialStage() {
  return Math.max(10, Math.floor(Math.max(1, state.depth || 1) / 10) * 10);
}
function trialFoe(t) {
  const d = trialStage();
  return prepFoe({
    key: 'tb', name: t.name, shape: 'boss', element: t.el, boss: true,
    maxHp: F.foeHp(d, 'boss') * 1.15,
    atk: F.foeAtk(d, 'boss') * 1.05,
    def: F.foeDef(d) * 1.10,
    spd: F.foeSpd('boss')
  });
}

function trialReward() {
  const d = Math.max(1, state.depth || 1);
  return { dust: Math.round(30 + 1.1 * d), seals: 2 };
}

/* How much of a hit lands. The whole point of the restriction. */
function trialDamageScale(src) {
  if (!battle || !battle.trial || src.side !== 'ally') return 1;
  return src.element === battle.trial.el ? 1 : TRIAL_OFF;
}

/* What the panel should say about the Vigil as it stands. */
function trialFit(t) {
  return state.team.filter(Boolean).filter(c => BY_ID[c] && BY_ID[c].element === t.el).length;
}

function trialStart(id) {
  if (!TRIAL_BY_ID[id] || trialBeaten(id)) return false;
  if (!state.team.some(Boolean)) { toast('Stand someone in the Vigil first.', 'bad'); return false; }
  const t = TRIAL_BY_ID[id];
  trialRun = { id, at: Date.now() };
  startBattle(state.stage, t);
  buildArena();
  show('vigil');
  toast(t.name + '. Only ' + ELEMENTS[t.el].name + ' can hurt it.', 'gold');
  renderTrials();
  return true;
}

/* Called by finishBattle when the fight that ended was a trial. */
function trialFinish(won) {
  const run = trialRun; trialRun = null;
  if (!run) return null;
  const t = TRIAL_BY_ID[run.id];
  if (!won) { toast('Held off at ' + t.name + '.', 'bad'); renderTrials(); return null; }
  const pay = trialReward();
  state.dust += pay.dust; state.seals += pay.seals;
  trialBoard().won.push(run.id);
  save();
  if (typeof cloudPush === 'function') cloudPush();
  toast(t.name + ' broken. ' + pay.dust + ' shards, ' + pay.seals + ' medals.', 'gold');
  renderTrials();
  return pay;
}

function trialActive() { return !!trialRun; }

/* ------------------------------------------------------------------ view */

function renderTrials() {
  const box = $('trials');
  if (!box) return;
  const b = trialBoard(), pay = trialReward();

  box.innerHTML = `<div class="dayhead"><span>Trials</span>
      <span class="hint">each pays ${pay.dust} \u25c7 \u00b7 ${pay.seals} \u2736</span></div>`
    + b.picks.map(id => {
      const t = TRIAL_BY_ID[id], done = trialBeaten(id), here = trialRun && trialRun.id === id;
      const fit = trialFit(t);
      return `<div class="trow${done ? ' got' : ''}">
        <div class="ttext">
          <span class="tname" style="color:${ELEMENTS[t.el].hue}">${esc(t.name)}</span>
          <span class="tflav">${esc(t.text)}</span>
          <span class="tfit">${done ? 'Broken today'
            : fit ? fit + ' of your Vigil can hurt it'
            : 'Nobody in your Vigil can hurt it \u2014 this one is unwinnable as you stand'}</span>
        </div>
        <div class="tact">${
          done ? '<span class="daytick" aria-label="beaten">\u2713</span>'
          : here ? '<span class="daynum num">fighting</span>'
          : `<button class="btn tiny${fit ? ' gold' : ''}" data-trial="${id}">Face it</button>`}</div>
      </div>`;
    }).join('')
    + (trialLeft() === 0 ? '<div class="daybonus got">All three broken. Again tomorrow.</div>' : '');
}

function wireTrials() {
  const box = $('trials');
  if (!box) return;
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-trial]');
    if (b) trialStart(b.dataset.trial);
  });
}
