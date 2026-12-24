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
