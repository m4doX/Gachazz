/* Nightfold Vigil — boot and the clock.
   One interval drives income, the auto-battle and the repaint. */

/* ------------------------------------------------------------- starfield */

function startSky() {
  const cv = document.getElementById('sky');
  const ctx = cv.getContext('2d');
  let stars = [], w = 0, h = 0, dpr = Math.min(devicePixelRatio || 1, 2);

  function size() {
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round((w * h) / 11000);
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: Math.random() * 1.3 + 0.25,
      a: Math.random() * 0.5 + 0.12,
      s: Math.random() * 0.012 + 0.002,
      p: Math.random() * Math.PI * 2
    }));
  }

  function draw(t) {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    g.addColorStop(0, 'rgba(31,26,70,.55)');
    g.addColorStop(0.55, 'rgba(12,13,30,.35)');
    g.addColorStop(1, 'rgba(8,9,18,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (const s of stars) {
      const tw = 0.6 + 0.4 * Math.sin(t * s.s + s.p);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = s.r > 1.1 ? '#ffe6b8' : '#dfe4ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }

  addEventListener('resize', size);
  size();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(draw);
  else draw(0);
}

/* ------------------------------------------------------------------ clock */

let holdUntil = 0, barTick = 0, saveTick = 0, shopTick = 0, grantTick = 0;
let expedTick = 0;

function loop() {
  const dt = TICK / 1000;
  accrue(dt);

  if (battle && !battle.over) {
    const out = stepBattle(dt);
    if (out) {
      showOutcome(out);
      holdUntil = performance.now() + (out.won ? 1300 : 2200);
      if (out.won && out.stage % 10 === 0) {
        const a = document.getElementById('arena');
        a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake');
      }
      renderVigilChrome();
      save();
    }
  } else if (battle && battle.over && !battle.empty && performance.now() > holdUntil) {
    /* Always back to the ladder. A trial is one attempt, not a loop: left
       to restart itself it would farm its own reward on repeat. */
    startBattle(state.stage);
    buildArena();
  } else if (battle && battle.empty && state.team.some(Boolean)) {
    startBattle(state.stage);
    buildArena();
  }

  paintArena();
  paintCombo();

  if (++barTick >= 3) {
    barTick = 0;
    renderBar(); renderTabs();
    if (view === 'vigil') {
      renderWell();
      if (typeof renderDaily === 'function') renderDaily();
      if (typeof renderTrials === 'function') renderTrials();
    }
  }
  /* Only the clocks move every second; the board itself is left alone so a
     rebuild never lands under a finger that is mid-choice. */
  if (typeof tickExped === 'function' && ++expedTick >= 10) { expedTick = 0; tickExped(); }
  /* the shop's prices and rite timers go stale otherwise; slow enough not to fight clicks */
  if (view === 'store' && ++shopTick >= 30) { shopTick = 0; renderStore(); }
  if (++saveTick >= 100) {
    saveTick = 0;
    save();
    if (typeof cloudPush === 'function') cloudPush();   /* no-op unless signed in */
  }
  /* A gift an admin leaves for you lands within the minute rather than
     waiting for a reload, so it still arrives mid-session. */
  if (++grantTick >= 600) {
    grantTick = 0;
    if (typeof claimGrants === 'function') claimGrants();
  }
  /* Ten seconds is often enough to notice a title you just earned, and
     cheap: syncAvatar does nothing unless the face or frame actually moved. */
  if (grantTick % 100 === 0 && typeof checkTitles === 'function') { checkTitles(); syncAvatar(); }
}

/* Redraw every view against whatever is now in `state` — used after a cloud
   save replaces the local one. */
function rebootViews() {
  renderBar(); renderTabs(); renderWell(); renderVigilChrome();
  renderSummon(); renderKeep(); renderStore(); renderObservatory();
  if (typeof renderDaily === 'function') renderDaily();
  if (typeof renderTrials === 'function') renderTrials();
  startBattle(state.stage); buildArena();
}

/* ------------------------------------------------------------------- boot */

function start(hot) {
  if (hot && hot.owned) adopt(hot);
  else load();

  const away = collectOffline();

  document.getElementById('crystal').innerHTML = crystalSVG();
  wire();
  placeFeed();
  renderBar();
  renderTabs();
  renderWell();
  renderVigilChrome();
  renderSummon();
  renderKeep();
  renderStore();
  renderObservatory();
  loadSkin();
  show('vigil');
  startBattle(state.stage);
  buildArena();
  startSky();

  const brandNew = !!state.firstRun;
  if (away) {
    document.getElementById('welcome').hidden = false;
    document.getElementById('away-time').textContent = fmtTime(away.seconds);
    document.getElementById('away-star').textContent = '+' + fmt(away.star) + ' ⟡';
    document.getElementById('away-ember').textContent = '+' + fmt(away.ember) + ' ✦';
    document.getElementById('away-cap').hidden = !away.capped;
  } else if (state.firstRun) {
    state.firstRun = false;
    toast('Four recruits are already on watch. Two summons are paid for.', 'gold');
  }

  setInterval(loop, TICK);
  addEventListener('beforeunload', save);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { save(); if (typeof cloudPush === 'function') cloudPush(); }
  });
  if (typeof cloudInit === 'function') cloudInit();

  if (typeof wireFinery === 'function') { wireFinery(); checkTitles(); syncAvatar(); }

  /* Friends and feedback. The card goes up every ten minutes rather than on
     every save: a friend reading figures ten minutes old is fine, and the
     alternative is a write to the server every time anybody taps the well. */
  if (typeof wireExped === 'function') wireExped();
  if (typeof wireDaily === 'function') wireDaily();
  if (typeof wireTrials === 'function') wireTrials();
  if (typeof wireSocial === 'function') {
    wireSocial();
    setInterval(() => { if (typeof socialPublish === 'function') socialPublish(); }, 600000);
    /* The roll is fetched once at startup even though nobody has asked to see
       it, so the dot on the Friends button can be right before it is opened.
       A request you have not noticed is the only thing in here that is
       time-sensitive. */
    setTimeout(() => {
      if (typeof socialPublish === 'function') socialPublish();
      if (typeof socialLoad === 'function') socialLoad(true);
    }, 8000);
  }

  if (typeof wireWhatsNew === 'function') {
    $('menu-vnum').textContent = 'v' + APP_VERSION;
    wireWhatsNew();
    bootWhatsNew(brandNew, !!away);
  }

  if (window.claude && window.claude.hot && window.claude.hot.snapshot) {
    window.claude.hot.snapshot(() => JSON.parse(JSON.stringify(state)));
  }
}

if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
else start(null);
