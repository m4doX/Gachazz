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

/* The character gate keeps its own numbers for the same reason the forge
   does: TIER is shared between the two and moving a five-star there would
   change both. A five-star is not a louder three-star, it is a longer one.
   The sky gathers before anything falls, and the star does not land the
   moment it arrives — it hangs, and you get a beat to realise what colour
   it is, which is the part worth paying for. */
const STAR = {
  5: { gather: 600, fall: 560, hang: 380, hold: 2400, rings: 6, sparks: 320 },
  4: { gather: 0, fall: FALL, hang: 0 },
  3: { gather: 0, fall: FALL, hang: 0 }
};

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
  const S = STAR[tier] || STAR[3];
  const HOLD = S.hold || T.hold, RINGS = S.rings || T.rings, NSPARK = S.sparks || T.sparks;
  const ctx = cv.getContext('2d');
  let over = false;

  function finish() {
    if (over) return;
    over = true;
    cancelAnimationFrame(GATE.raf);
    GATE.stop = null;
    wrap.hidden = true;
    delete wrap.dataset.tier;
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

  /* Points of light drawn in from every edge while the sky makes up its mind. */
  const comers = [];
  for (let i = 0; i < (S.gather ? 56 : 0); i++) {
    comers.push({ a: Math.random() * 6.2832, d: 0.55 + Math.random() * 0.8,
                  r: 0.6 + Math.random() * 1.7, lag: Math.random() * 0.3 });
  }

  const sparks = [];
  for (let i = 0; i < NSPARK; i++) {
    const a = Math.random() * 6.2832, s = 90 + Math.random() * 520;
    sparks.push({ vx: Math.cos(a) * s, vy: Math.sin(a) * s,
                  r: 0.7 + Math.random() * 1.9, life: 0.55 + Math.random() * 0.75 });
  }
  const motes = [];
  for (let i = 0; i < T.motes; i++) {
    motes.push({ x: Math.random() * W, y: Math.random() * H, vy: 14 + Math.random() * 34,
                 r: 0.6 + Math.random() * 1.5, ph: Math.random() * 6.2832 });
  }

  const DROP = S.gather;                  /* when the star starts to fall */
  const LAND = DROP + S.fall + S.hang;    /* and when it finally breaks */
  const total = LAND + HOLD;
  const t0 = performance.now();

  function frame(now) {
    try { return draw(now); }
    catch (err) { console.error('[gate] frame failed', err); finish(); }
  }
  function draw(now) {
    /* A rAF callback's `now` is the frame's start time, which can predate
       the performance.now() taken when it was scheduled, so the first frame
       can arrive with a negative t. Below, that put tiers 3 and 4 — whose
       first phase has zero length — into a branch that divides by it. */
    const t = Math.max(0, now - t0);
    ctx.clearRect(0, 0, W, H);

    /* Light adds, it does not cover. Everything from here is drawn additively,
       which is the whole difference between a burst of light and a drawing of
       one — the first attempt stroked flat lines and looked like a diagram. */
    ctx.globalCompositeOperation = 'lighter';

    if (DROP > 0 && t < DROP) {                       /* -------- the gathering */
      const k = t / DROP, e = k * k * (3 - 2 * k);    /* in, and slowing as it comes */
      ctx.fillStyle = T.hue[1];
      for (const c of comers) {
        const p = Math.max(0, (e - c.lag) / (1 - c.lag));
        const d = maxR * c.d * (1 - p * 0.92);
        ctx.globalAlpha = p * p * 0.9;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(c.a) * d, cy + Math.sin(c.a) * d, c.r * (0.6 + 1.2 * p), 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      halo(cx, cy, 10 + 40 * e * e);

    } else if (t < DROP + S.fall) {                   /* ---------- the fall */
      const k = (t - DROP) / S.fall, e = k * k;       /* accelerating, not linear */
      const x = sx + (cx - sx) * e, y = sy + (cy - sy) * e;

      /* The star starts off-screen and accelerates, so for the first third
         of the fall there was nothing on screen at all: the gathering had
         ended and the star had not arrived. Half a second of blank canvas in
         the middle of the build-up reads as a hang, not as suspense. What
         the gathering drew in stays lit, and brightens as the thing it is
         waiting for comes down. */
      if (S.gather) {
        /* Picks up exactly where the gathering left off — 50px at full
           alpha — and grows from there. A hand-off that starts dimmer than
           it ended is a dip, and the eye reads a dip as something having
           gone wrong. */
        ctx.globalAlpha = 1;
        halo(cx, cy, 50 + 16 * e);
      }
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

    } else if (t < LAND) {                            /* ---------- held, burning */
      /* The star has arrived and has not broken yet. It swells, it shakes,
         and the light it is about to throw is already the colour it will be.
         This is the beat that tells you what you have before the cards do. */
      const k = (t - DROP - S.fall) / S.hang;
      for (let i = trail.length - 1; i >= 0; i--) {
        const p = trail[i], f = i / trail.length;
        ctx.globalAlpha = f * f * 0.75 * (1 - k);
        ctx.fillStyle = T.hue[1];
        ctx.beginPath();
        ctx.arc(p.x + (cx - p.x) * k, p.y + (cy - p.y) * k, (1 + f * 7) * (1 - k * 0.6), 0, 6.2832);
        ctx.fill();
      }
      ctx.globalAlpha = (1 - k) * 0.45;               /* a ring closing on it */
      ctx.strokeStyle = T.hue[1];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, maxR * 0.34 * (1 - k * k) + 46, 0, 6.2832);
      ctx.stroke();

      ctx.globalAlpha = 1;
      /* 62, not 40: the fall ends with the landing glow and the star's own
         halo both lit, so a hang that opens at 40 is a step down at exactly
         the beat that is meant to be building. */
      const shake = Math.sin(t / 26) * 2.4 * k;
      halo(cx + shake, cy, 72 + 30 * k * k);

    } else {                                          /* ------- and the landing */
      const a = t - LAND;
      const fade = Math.max(0, 1 - a / HOLD);         /* everything dies together */

      /* A five-star takes the screen for a tenth of a second. Nothing else does. */
      if (S.gather && a < 120) {
        ctx.globalAlpha = (1 - a / 120) * 0.62;
        ctx.fillStyle = T.hue[0];
        ctx.fillRect(0, 0, W, H);
      }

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
      for (let i = 0; i < RINGS; i++) {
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

/* The forge keeps its own numbers. TIER is shared with playGate, and moving
   a five-star's `hold` there would quietly lengthen the character animation
   too. A five-star here is a different event from a three-star rather than a
   louder one: the smith works the metal first, three ringing taps that build,
   and only then swings properly. */
const FORGE = {
  5: { strike: 620, taps: [0, 250, 480], work: 760, hold: 2500, rings: 5, sparks: 300, rays: 20 },
  4: { strike: STRIKE, taps: [], work: 0 },
  3: { strike: STRIKE, taps: [], work: 0 }
};
const TAP = 300;                     /* ms a single working tap rings for */

function playForge(tier, done) {
  const wrap = $('gate'), cv = $('gate-fx');
  if (!gateOn() || calmMotion() || !wrap || !cv || !cv.getContext) { done(); return; }

  const T = TIER[tier] || TIER[3];
  const F = FORGE[tier] || FORGE[3];
  const HOLD = F.hold || T.hold, RINGS = F.rings || T.rings, NSPARK = F.sparks || T.sparks;
  const ctx = cv.getContext('2d');
  let over = false;

  function finish() {
    if (over) return;
    over = true;
    cancelAnimationFrame(GATE.raf);
    GATE.stop = null;
    wrap.hidden = true;
    delete wrap.dataset.mode;
    delete wrap.dataset.tier;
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
  for (let i = 0; i < NSPARK * 1.2; i++) {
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

  /* Each working tap throws its own, smaller handful. */
  const taps = F.taps.map((at, i) => ({
    at,
    sparks: Array.from({ length: 22 + i * 12 }, () => {
      const a = -Math.PI + Math.random() * Math.PI;
      const sp = 80 + Math.random() * 380;
      return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
               r: 0.6 + Math.random() * 1.5, life: 0.42 + Math.random() * 0.38 };
    })
  }));

  const BLOW = F.strike + F.work;          /* when the real swing lands */
  const total = BLOW + HOLD;
  const t0 = performance.now();

  function frame(now) {
    try { return draw(now); }
    catch (err) { console.error('[gate] frame failed', err); finish(); }
  }
  function draw(now) {
    /* A rAF callback's `now` is the frame's start time, which can predate
       the performance.now() taken when it was scheduled, so the first frame
       can arrive with a negative t. Below, that put tiers 3 and 4 — whose
       first phase has zero length — into a branch that divides by it. */
    const t = Math.max(0, now - t0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    if (t < F.strike) {                          /* ------------- the closing */
      const k = t / F.strike, e = k * k * k;     /* slow, then sudden */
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

    } else if (t < BLOW) {                       /* ------------ working it */
      /* The metal is held in the fire and tapped. Each tap is the real thing
         in miniature, and each one is brighter, so the swing that follows has
         something to be bigger than. */
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t / 60);
      ctx.fillStyle = T.hue[0];
      ctx.fillRect(cx - 30, cy - 2, 60, 4);

      taps.forEach((tp, i) => {
        const age = t - F.strike - tp.at;
        if (age < 0 || age > TAP) return;
        const k = age / TAP, grow = 0.6 + 0.2 * i;

        ctx.globalAlpha = (1 - k) * (1 - k) * 0.55 * grow;
        const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.22 * grow * (0.4 + k * 2));
        fg.addColorStop(0, T.hue[0]);
        fg.addColorStop(0.45, T.hue[1]);
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, W, H);

        ctx.globalAlpha = (1 - k) * 0.5;
        ctx.strokeStyle = T.hue[1];
        ctx.lineWidth = 1.8 * (1 - k) + 0.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, W * 0.34 * grow * k, H * 0.05 * grow * k, 0, 0, 6.2832);
        ctx.stroke();

        const ss = age / 1000;
        for (const p of tp.sparks) {
          const a2 = ss / p.life;
          if (a2 > 1) continue;
          const x = cx + p.vx * ss, y = cy + p.vy * ss + 0.5 * G * ss * ss;
          if (y > H + 10) continue;
          ctx.globalAlpha = (1 - a2) * (1 - a2) * 0.9;
          ctx.fillStyle = a2 > 0.55 ? T.hue[2] : T.hue[1];
          ctx.beginPath();
          ctx.arc(x, y, p.r * (1 - a2 * 0.4), 0, 6.2832);
          ctx.fill();
        }
      });

    } else {                                     /* -------------- the strike */
      const u = (t - BLOW) / HOLD;               /* 0 -> 1 across the hold */
      const s = (t - BLOW) / 1000;               /* seconds, for the physics */

      /* A five-star whites the screen out for a tenth of a second. Nothing
         else in the game does this, which is the whole point of it. */
      if (F.rays && u < 0.1) {
        ctx.globalAlpha = (1 - u / 0.1) * 0.6;
        ctx.fillStyle = T.hue[0];
        ctx.fillRect(0, 0, W, H);
      }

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

      /* light thrown off the metal, turning slowly as it goes */
      if (F.rays && u < 0.8) {
        const spin = s * 0.38, fade = 1 - u / 0.8;
        const len = Math.max(W, H) * (0.22 + 0.85 * u);
        ctx.fillStyle = T.hue[1];
        for (let i = 0; i < F.rays; i++) {
          const ang = spin + i * 6.2832 / F.rays;
          const wd = 0.028 + 0.022 * Math.abs(Math.sin(i * 2.3));
          ctx.globalAlpha = fade * fade * 0.30;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang - wd) * len, cy + Math.sin(ang - wd) * len);
          ctx.lineTo(cx + Math.cos(ang + wd) * len, cy + Math.sin(ang + wd) * len);
          ctx.closePath();
          ctx.fill();
        }
      }

      /* shockwaves along the anvil, flat and wide rather than round */
      for (let i = 0; i < RINGS; i++) {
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
