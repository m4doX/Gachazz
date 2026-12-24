/* ---------------------------------------------------------------------------
   The summon animation.

   The shape this genre has settled on: a star falls, lands, and breaks into
   colour — and the colour tells you what you pulled a beat before the cards
   arrive. Gold is a five-star, violet a four, blue everything else. Spoiling
   the rarity early is not a mistake, it IS the payoff; holding it back until
   the cards land throws away the only moment of tension a pull has.

   One canvas, no images, no libraries. Everything about it is skippable: the
   Skip button, a click anywhere, Escape or Enter, and a remembered toggle on
   the summon panel. A player who has set the system to reduce motion never
   sees it and is never asked.
--------------------------------------------------------------------------- */

const FALL = 420;                    /* ms the star takes to come down */

const TIER = {
  5: { hold: 1850, rings: 3, sparks: 170, rays: 18, motes: 38,
       hue: ['#fff6da', '#ffd98a', '#e8a53f'] },
  4: { hold: 1150, rings: 2, sparks:  85, rays: 10, motes: 0,
       hue: ['#f2eaff', '#c9a9ff', '#7d5ae6'] },
  3: { hold:  780, rings: 1, sparks:  45, rays:  0, motes: 0,
       hue: ['#e6f4ff', '#a6d8ff', '#4e9ad8'] }
};

const GATE = { raf: 0, stop: null };

function gateOn() {
  try { return localStorage.getItem('nightfold.gate') !== 'off'; } catch (e) { return true; }
}
function setGateOn(v) {
  try { localStorage.setItem('nightfold.gate', v ? 'on' : 'off'); } catch (e) {}
  paintGateToggle();
}
function paintGateToggle() {
  const b = $('gate-toggle');
  if (!b) return;
  const on = gateOn();
  b.setAttribute('aria-pressed', on);
  b.textContent = on ? 'Animation on' : 'Animation off';
}
function calmMotion() {
  return !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

/* Play the animation for `tier`, then call `done`. `done` runs exactly once
   however this ends — skipped, finished, or unable to start. A pull that got
   stuck behind an overlay would cost the player the thing they just paid for,
   so every path out of here leads to the cards. */
function playGate(tier, done) {
  const wrap = $('gate'), cv = $('gate-fx');
  if (!gateOn() || calmMotion() || !wrap || !cv || !cv.getContext) { done(); return; }

  const T = TIER[tier] || TIER[3];
  const ctx = cv.getContext('2d');
  let over = false;

  function finish() {
    if (over) return;
    over = true;
    cancelAnimationFrame(GATE.raf);
    GATE.stop = null;
    wrap.hidden = true;
    window.removeEventListener('keydown', onKey);
    done();
  }
  function onKey(e) {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); }
  }
  GATE.stop = finish;
  window.addEventListener('keydown', onKey);
  wrap.hidden = false;
  wrap.dataset.tier = tier;

  /* Match the device, or the streak climbs the screen as a staircase. */
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = wrap.clientWidth, H = wrap.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.scale(dpr, dpr);

  const cx = W / 2, cy = H * 0.46;
  const sx = cx - W * 0.42, sy = -H * 0.12;        /* the star starts off-screen */
  const maxR = Math.max(W, H) * 0.62;
  const trail = [];

  const sparks = [];
  for (let i = 0; i < T.sparks; i++) {
    const a = Math.random() * 6.2832, s = 90 + Math.random() * 520;
    sparks.push({ vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                  r: 0.7 + Math.random() * 1.9, life: 0.55 + Math.random() * 0.75 });
  }
  const motes = [];
  for (let i = 0; i < T.motes; i++) {
    motes.push({ x: Math.random() * W, y: Math.random() * H, vy: 14 + Math.random() * 34,
                 r: 0.6 + Math.random() * 1.5, ph: Math.random() * 6.2832 });
  }

  const total = FALL + T.hold;
  const t0 = performance.now();

  function frame(now) {
    const t = now - t0;
    ctx.clearRect(0, 0, W, H);

    /* Light adds, it does not cover. Everything from here is drawn additively,
       which is the whole difference between a burst of light and a drawing of
       one — the first attempt stroked flat lines and looked like a diagram. */
    ctx.globalCompositeOperation = 'lighter';

    if (t < FALL) {                                   /* ---------- the fall */
      const k = t / FALL, e = k * k;                  /* accelerating, not linear */
      const x = sx + (cx - sx) * e, y = sy + (cy - sy) * e;
      trail.push({ x, y });
      if (trail.length > 20) trail.shift();
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i], f = i / trail.length;
        ctx.globalAlpha = f * f * 0.75;
        ctx.fillStyle = T.hue[1];
        ctx.beginPath(); ctx.arc(p.x, p.y, 1 + f * 7, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
      halo(x, y, 40);

    } else {                                          /* ------- and the landing */
      const a = t - FALL;
      const fade = Math.max(0, 1 - a / T.hold);       /* everything dies together */

      const fl = Math.max(0, 1 - a / 420);            /* the flash of arrival */
      if (fl > 0) {
        ctx.globalAlpha = fl * fl * 0.9;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, T.hue[0]);
        g.addColorStop(0.45, T.hue[1]); g.addColorStop(1, 'transparent');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }

      if (T.rays) {                                   /* wedges, not hairlines */
        const spin = a / 2600;
        ctx.globalAlpha = fade * 0.5;
        for (let i = 0; i < T.rays; i++) {
          const ang = spin + i * 6.2832 / T.rays;
          const len = maxR * (0.40 + 0.34 * Math.abs(Math.sin(a / 500 + i)));
          const w = i % 2 ? 0.006 : 0.018;
          const g = ctx.createLinearGradient(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
          g.addColorStop(0, T.hue[0]); g.addColorStop(0.35, T.hue[1]); g.addColorStop(1, 'transparent');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang - w) * 20, cy + Math.sin(ang - w) * 20);
          ctx.lineTo(cx + Math.cos(ang) * len,    cy + Math.sin(ang) * len);
          ctx.lineTo(cx + Math.cos(ang + w) * 20, cy + Math.sin(ang + w) * 20);
          ctx.closePath(); ctx.fill();
        }
      }

      ctx.shadowColor = T.hue[1];                     /* shock rings */
      for (let i = 0; i < T.rings; i++) {
        const ra = a - i * 230;
        if (ra <= 0) continue;
        const k = Math.min(1, ra / 900);
        ctx.globalAlpha = (1 - k) * (1 - k) * 0.95;
        ctx.strokeStyle = T.hue[i % 2 ? 2 : 0];
        ctx.lineWidth = 9 * (1 - k) + 0.8;
        ctx.shadowBlur = 26 * (1 - k);
        ctx.beginPath(); ctx.arc(cx, cy, k * maxR, 0, 6.2832); ctx.stroke();
      }
      ctx.shadowBlur = 0;

      const s = a / 1000;                             /* sparks, thrown and falling */
      ctx.fillStyle = T.hue[0];
      for (const p of sparks) {
        if (s > p.life) continue;
        const k = 1 - s / p.life;
        ctx.globalAlpha = k * k;
        ctx.beginPath();
        ctx.arc(cx + p.vx * s, cy + p.vy * s + 150 * s * s, p.r * (0.6 + k), 0, 6.2832);
        ctx.fill();
      }

      ctx.globalAlpha = fade;                         /* the core, still burning */
      halo(cx, cy, (54 + 14 * Math.sin(a / 220)) * (0.45 + 0.55 * fade));

      ctx.fillStyle = T.hue[1];                       /* slow dust, five stars only */
      for (const m of motes) {
        m.y += m.vy / 60; if (m.y > H) m.y -= H;
        ctx.globalAlpha = (0.30 + 0.25 * Math.sin(a / 300 + m.ph)) * fade;
        ctx.beginPath();
        ctx.arc(m.x + Math.sin(a / 700 + m.ph) * 9, m.y, m.r, 0, 6.2832);
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (t >= total) { finish(); return; }
    GATE.raf = requestAnimationFrame(frame);
  }

  /* A soft ball of light: white at the heart, the tier's colour around it. */
  function halo(x, y, r) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.22, T.hue[0]);
    g.addColorStop(0.55, T.hue[1]); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }

  GATE.raf = requestAnimationFrame(frame);
}

/* ---------------------------------------------------------------------------
   The armoury gate.

   A weapon should not arrive the way a person does. The character gate is a
   star falling out of the sky and breaking; this is a forge: two bars of
   light close on the centre, strike, and throw embers that ARC — they have
   weight, they fall back — while a column of heat climbs out of the anvil
   line. Different direction, different physics, same promise, and the same
   rarity colour arriving a beat before the cards do.

   Everything below shares playGate's machinery deliberately: one canvas, one
   skip, one guarantee that `done` runs exactly once however this ends.
--------------------------------------------------------------------------- */

const STRIKE = 380;                  /* ms the two bars take to meet */

function playForge(tier, done) {
  const wrap = $('gate'), cv = $('gate-fx');
  if (!gateOn() || calmMotion() || !wrap || !cv || !cv.getContext) { done(); return; }

  const T = TIER[tier] || TIER[3];
  const ctx = cv.getContext('2d');
  let over = false;

  function finish() {
    if (over) return;
    over = true;
    cancelAnimationFrame(GATE.raf);
    GATE.stop = null;
    wrap.hidden = true;
    delete wrap.dataset.mode;
    window.removeEventListener('keydown', onKey);
    done();
  }
  function onKey(e) {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(); }
  }
  GATE.stop = finish;
  window.addEventListener('keydown', onKey);
  wrap.hidden = false;
  wrap.dataset.tier = tier;
  wrap.dataset.mode = 'forge';

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = wrap.clientWidth, H = wrap.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.scale(dpr, dpr);

  const cx = W / 2, cy = H * 0.52;              /* the anvil line */
  const G = 980;                                /* px/s^2, so embers fall back */

  /* Struck metal throws sparks upward and out, not evenly in a circle. */
  const sparks = [];
  for (let i = 0; i < T.sparks * 1.2; i++) {
    const a = -Math.PI + Math.random() * Math.PI;        /* the upper half only */
    const s = 120 + Math.random() * 780;
    sparks.push({ x: 0, y: 0, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                  r: 0.7 + Math.random() * 2.1, life: 0.7 + Math.random() * 0.9 });
  }
  /* Heat leaving the metal: slow, rising, wandering. */
  const heat = [];
  for (let i = 0; i < 30 + T.motes; i++) {
    heat.push({ x: cx + (Math.random() - 0.5) * W * 0.5, y: cy + Math.random() * 40,
                vy: 26 + Math.random() * 70, r: 0.8 + Math.random() * 2.2,
                ph: Math.random() * 6.2832, sw: 8 + Math.random() * 26 });
  }

  const total = STRIKE + T.hold;
  const t0 = performance.now();

  function frame(now) {
    const t = now - t0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    if (t < STRIKE) {                            /* ------------- the closing */
      const k = t / STRIKE, e = k * k * k;       /* slow, then sudden */
      const gap = (W * 0.55) * (1 - e);
      const h = 3 + 26 * e;
      [-1, 1].forEach(side => {
        const x = cx + side * gap;
        const g = ctx.createLinearGradient(x - side * 170, 0, x, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, T.hue[1]);
        ctx.globalAlpha = 0.25 + 0.65 * e;
        ctx.fillStyle = g;
        ctx.fillRect(Math.min(x, x - side * 170), cy - h / 2, 170, h);
      });
      /* the metal itself, waiting to be hit */
      ctx.globalAlpha = 0.20 + 0.5 * e;
      ctx.fillStyle = T.hue[0];
      ctx.fillRect(cx - 26, cy - 1.5, 52, 3);

    } else {                                     /* -------------- the strike */
      const u = (t - STRIKE) / T.hold;           /* 0 -> 1 across the hold */
      const s = (t - STRIKE) / 1000;             /* seconds, for the physics */

      /* the flash, gone almost at once */
      if (u < 0.18) {
        const f = 1 - u / 0.18;
        ctx.globalAlpha = f * f * 0.9;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.5 * (0.3 + u * 3));
        g.addColorStop(0, T.hue[0]);
        g.addColorStop(0.4, T.hue[1]);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      /* shockwaves along the anvil, flat and wide rather than round */
      for (let i = 0; i < T.rings; i++) {
        const d = u - i * 0.13;
        if (d <= 0 || d > 1) continue;
        ctx.globalAlpha = (1 - d) * 0.55;
        ctx.strokeStyle = T.hue[1];
        ctx.lineWidth = 2.6 * (1 - d) + 0.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, W * 0.70 * d, H * 0.085 * d, 0, 0, 6.2832);
        ctx.stroke();
      }

      /* the column of heat climbing out of the strike */
      const cw = 26 * (1 - u) + 4;
      const ch = H * (0.25 + 0.72 * Math.min(1, u * 1.6));
      const cg = ctx.createLinearGradient(0, cy, 0, cy - ch);
      cg.addColorStop(0, T.hue[0]);
      cg.addColorStop(0.35, T.hue[1]);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = (1 - u) * 0.75;
      ctx.fillStyle = cg;
      ctx.fillRect(cx - cw / 2, cy - ch, cw, ch);

      /* the embers, with weight */
      for (const p of sparks) {
        const age = s / p.life;
        if (age > 1) continue;
        const x = cx + p.vx * s, y = cy + p.vy * s + 0.5 * G * s * s;
        if (y > H + 10) continue;
        ctx.globalAlpha = (1 - age) * (1 - age);
        ctx.fillStyle = age > 0.55 ? T.hue[2] : T.hue[1];
        ctx.beginPath();
        ctx.arc(x, y, p.r * (1 - age * 0.45), 0, 6.2832);
        ctx.fill();
      }

      /* and the slow heat above it */
      if (T.motes || tier >= 4) {
        for (const m of heat) {
          const y = m.y - m.vy * s;
          if (y < -10) continue;
          ctx.globalAlpha = Math.max(0, (1 - u)) * 0.5;
          ctx.fillStyle = T.hue[1];
          ctx.beginPath();
          ctx.arc(m.x + Math.sin(s * 2.2 + m.ph) * m.sw, y, m.r, 0, 6.2832);
          ctx.fill();
        }
      }

      /* the anvil line cooling down */
      ctx.globalAlpha = (1 - u) * 0.8;
      ctx.fillStyle = T.hue[0];
      ctx.fillRect(cx - 40 - 90 * u, cy - 1.5, 80 + 180 * u, 3);
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (t >= total) { finish(); return; }
    GATE.raf = requestAnimationFrame(frame);
  }
  GATE.raf = requestAnimationFrame(frame);
}
