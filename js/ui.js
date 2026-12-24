/* Nightfold Vigil — interface.
   Reads from engine.js, writes the DOM. Four views on one deck. */

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let view = 'vigil';
let rosterFilter = 'all';
let sheetId = null, sheetArm = null;
let arenaBuilt = null;      /* the battle object whose DOM is on screen */
let newSince = {};          /* ids summoned this session, for the badge */
let lastTabSig = '';        /* tab markup only rebuilds when the badges change */

/* ------------------------------------------------------------------ chrome */

/* Hold-to-upgrade fires once per level, and the old toast appended a node
   every time: fourteen identical slips covering the screen, each saying the
   same four words. The same message now lands on the one slip and counts
   itself, and there is a hard ceiling on how many can ever be up at once. */
const TOASTS = new Map();
const TOAST_LIFE = 3200, TOAST_MAX = 4;

function toast(text, kind) {
  const box = $('toasts'); if (!box) return;
  const key = (kind || '') + '\u0000' + text;
  const live = TOASTS.get(key);

  if (live) {
    live.n++;
    live.cnt.textContent = '\u00d7' + live.n;
    live.cnt.hidden = false;
    /* restart the nudge, so a run of them visibly ticks rather than sitting
       there looking like one message that has not moved */
    live.el.classList.remove('bump'); void live.el.offsetWidth; live.el.classList.add('bump');
    clearTimeout(live.timer);
    live.timer = setTimeout(() => { live.el.remove(); TOASTS.delete(key); }, TOAST_LIFE);
    return;
  }

  const d = document.createElement('div');
  d.className = 'toast ' + (kind || '');
  const body = document.createElement('span');
  body.textContent = text;
  const cnt = document.createElement('b');
  cnt.className = 'tn';
  cnt.hidden = true;
  d.append(body, cnt);
  box.appendChild(d);

  const rec = { el: d, n: 1, cnt, timer: 0 };
  rec.timer = setTimeout(() => { d.remove(); TOASTS.delete(key); }, TOAST_LIFE);
  TOASTS.set(key, rec);

  /* Different messages can still pile up, so the stack itself is capped. */
  while (box.children.length > TOAST_MAX) {
    const oldest = box.firstElementChild;
    for (const [k, v] of TOASTS) if (v.el === oldest) { clearTimeout(v.timer); TOASTS.delete(k); }
    oldest.remove();
  }
}

function renderBar() {
  const r = rates();
  $('purse').innerHTML = `
    <div class="chip star"><span class="glyph">⟡</span><span>
      <span class="k">Gems</span>
      <span class="v num">${fmt(state.starlight)}<span class="rate">+${fmtRate(r.star)}/s</span></span></span></div>
    <div class="chip ember"><span class="glyph">✦</span><span>
      <span class="k">Gold</span>
      <span class="v num">${fmt(state.ember)}<span class="rate">+${fmtRate(r.ember)}/s</span></span></span></div>
    <div class="chip dust"><span class="glyph">◇</span><span>
      <span class="k">Shards</span><span class="v num">${fmt(state.dust)}</span></span></div>
    <div class="chip seal"><span class="glyph">✶</span><span>
      <span class="k">Medals</span><span class="v num">${fmt(state.seals)}</span></span></div>
    <div class="chip power"><span class="glyph">◈</span><span>
      <span class="k">Power</span><span class="v num">${fmt(teamPower())}</span></span></div>`;

  const live = activeRites();
  $('boons').innerHTML = live.map(r =>
    `<span class="boon">${esc(r.name)} <b>${fmtTime(riteLeft(r.id))}</b></span>`).join('');
}

/* Three visual directions over one layout; the choice outlives the tab. */
function setSkin(name) {
  document.documentElement.dataset.skin = name;
  try { localStorage.setItem('nightfold.skin', name); } catch (e) {}
  [...$('skins').children].forEach(b =>
    b.setAttribute('aria-pressed', b.dataset.skin === name));
}
function loadSkin() {
  let s = 'midnight';
  try { s = localStorage.getItem('nightfold.skin') || 'midnight'; } catch (e) {}
  setSkin(s);
}

/* ★5 breathes, ★4 is lit, ★3 and below stay plain. */
function glow(rarity) { return rarity >= 5 ? ' rar-5' : rarity === 4 ? ' rar-4' : ' rar-3'; }

function renderTabs() {
  const canPull = state.starlight >= COST.one;
  const canShop = WEAPONS.some(w => {
    const p = armPrice(w.id);
    return state.ember >= p.ember && state.seals >= p.seals;
  }) || RITES.some(r => state.starlight >= r.cost);
  const tabs = [
    ['vigil', 'Battle', 'fight stages'],
    ['summon', 'Summon', 'pull with gems', canPull],
    ['keep', 'Characters', 'level & equip'],
    ['store', 'Store', 'weapons & buffs', canShop],
    ['observatory', 'Upgrades', 'permanent boosts']
  ];
  const sig = view + '|' + tabs.map(t => t[3] ? 1 : 0).join('');
  if (sig === lastTabSig) return;      /* rebuilding steals keyboard focus */
  lastTabSig = sig;
  $('tabs').innerHTML = tabs.map(([id, label, sub, dot]) =>
    `<button role="tab" aria-selected="${view === id}" data-tab="${id}"${id === 'summon' ? ' class="lift"' : ''}>
       <span class="lab">${label}<span class="n">${sub}</span></span>${dot ? '<span class="dot"></span>' : ''}
     </button>`).join('');
}

function show(id) {
  view = id;
  ['vigil', 'summon', 'keep', 'store', 'observatory'].forEach(v => { $('v-' + v).hidden = v !== id; });
  /* The layout keys off this: which chips the bar shows, whether the stage is
     at full height or collapsed to a strip, how wide the dock runs. */
  document.documentElement.dataset.view = id;
  $('tapback').hidden = id === 'vigil';
  $('dock').scrollTop = 0;
  renderTabs();
  if (id === 'summon') renderSummon();
  if (id === 'keep') renderKeep();
  if (id === 'store') renderStore();
  if (id === 'observatory') renderObservatory();
  if (id === 'vigil') { renderWell(); renderVigilChrome(); }
}

/* The battle log has one home on a wide screen (under the stage, where there
   is room) and another on a phone (the foot of the Battle dock, because the
   stage has none to spare). One element, moved, so the id stays single. */
function placeFeed() {
  const host = $(matchMedia('(min-width: 880px)').matches ? 'feed-stage' : 'feed-dock');
  if ($('feed').parentNode !== host) host.appendChild($('feed'));
}

/* ------------------------------------------------------------------- vigil */

/* ------------------------------------------------------- the zone backdrop

   Two stacked layers, so walking from one zone into the next cross-fades
   rather than snapping. Only the zone you are standing in is ever fetched:
   six backdrops at once would be most of a megabyte on a phone for five
   pictures nobody is looking at. */
let artOn = 'a', artNow = '';

function setStageArt(zone) {
  const want = zone && zone.art ? zone.art : '';
  if (want === artNow) return;
  artNow = want;
  const next = artOn === 'a' ? 'b' : 'a';
  const inc = $('stage-art-' + next), out = $('stage-art-' + artOn);
  if (!inc || !out) return;
  inc.style.backgroundImage = want ? 'url(img/zone/' + want + '.webp)' : 'none';
  inc.classList.add('on');
  out.classList.remove('on');
  artOn = next;
}

function renderVigilChrome() {
  const s = state.stage, demand = F.stageDemand(s), power = teamPower();
  setStageArt(zoneOf(s));
  const ready = power >= demand * 0.78;
  /* The power comparison reads beside the zone rather than under it: the head
     is one line on a phone, and the empty middle of that line was the only
     spare room on the whole stage. */
  $('stagehead').innerHTML = `
    <div>
      <div class="stage-id">${esc(zoneName(s))} · <em>Stage ${s}</em>
        ${isBossStage(s) ? '<span class="boss-flag">Warden</span>' : ''}</div>
      <div class="stage-sub">${state.depth ? 'Deepest held: stage ' + state.depth : 'Nothing held yet'}</div>
    </div>
    <div class="stage-pow">
      <span class="${ready ? 'ok' : 'low'}">${ready ? 'ready' : 'under-powered'}</span><br>
      <b>${fmt(power)}</b> vs <b>${fmt(demand)}</b> needed
    </div>
    <div style="display:flex;gap:6px;align-items:center">
      <button class="btn quiet" id="stage-down" ${s <= 1 ? 'disabled' : ''} aria-label="Previous stage">◀</button>
      <button class="btn quiet" id="stage-up" ${s >= state.depth + 1 ? 'disabled' : ''} aria-label="Next stage">▶</button>
    </div>`;
  $('advance').className = 'btn ' + (state.advance ? 'on' : 'quiet');
  $('advance').innerHTML = state.advance
    ? 'Pushing deeper<span class="sub">clears move you on</span>'
    : 'Holding this stage<span class="sub">farming for drops</span>';
}

function unitMarkup(u) {
  const art = u.side === 'ally' ? window.art(u.ch) : u.art;
  const el = ELEMENTS[u.element];
  const ring = u.side === 'ally' ? glow(u.ch.rarity) : '';
  return `<div class="unit ${u.side}" data-key="${u.key}">
      <div class="frame${ring}">${art}</div>
      <div class="pops"></div>
      <div class="nm">${esc(u.name)}</div>
      <div class="el" style="color:${el.hue}">${el.name} ${u.side === 'ally' ? ROLES[u.role].name : (u.boss ? 'Warden' : 'Foe')}</div>
      <div class="meter hpm"><i style="width:100%"></i></div>
      <div class="hpn num"></div>
      <div class="meter atbm"><i style="width:0%"></i></div>
      <div class="meter shieldm"><i style="width:0%"></i></div>
    </div>`;
}

function buildArena() {
  if (!battle) return;
  $('foes').innerHTML = battle.foes.map(unitMarkup).join('');
  $('allies').innerHTML = battle.allies.length
    ? battle.allies.map(unitMarkup).join('')
    : '<p style="color:var(--muted);font-size:13px;padding:18px">No one is standing watch. Put a character in your team from the Characters tab.</p>';
  $('arena-banner').hidden = true;
  arenaBuilt = battle;
}

function paintArena() {
  if (!battle || arenaBuilt !== battle) return;
  battle.allies.concat(battle.foes).forEach(u => {
    const node = $('arena').querySelector('.unit[data-key="' + u.key + '"]');
    if (!node) return;
    node.classList.toggle('gone', !u.alive);
    node.classList.toggle('acting', u.alive && u.gauge > 880);
    const hp = Math.max(0, Math.round(u.hp));
    node.querySelector('.hpm > i').style.width = (100 * hp / u.maxHp) + '%';
    node.querySelector('.hpn').textContent = u.alive ? fmt(hp) + ' / ' + fmt(Math.round(u.maxHp)) : '';
    node.querySelector('.atbm > i').style.width = Math.min(100, 100 * u.gauge / 1000) + '%';
    const sh = node.querySelector('.shieldm');
    sh.classList.toggle('on', u.shield > 0);
    sh.firstElementChild.style.width = Math.min(100, 100 * u.shield / u.maxHp) + '%';
  });

  const fresh = battle.pops.splice(0);
  fresh.forEach(p => {
    const node = $('arena').querySelector('.unit[data-key="' + p.key + '"] .pops');
    if (!node) return;
    const d = document.createElement('div');
    d.className = 'pop ' + p.kind;
    d.textContent = p.text;
    d.style.left = (8 + Math.random() * 44) + '%';
    d.style.top = (p.kind === 'skill' ? -6 : 2 + Math.random() * 20) + '%';
    node.appendChild(d);
    setTimeout(() => d.remove(), 1050);
  });

  if (battle.log.length) {
    const last = battle.log.slice(-2);
    $('feed').innerHTML = last.map(t => '<div>' + esc(t) + '</div>').join('');
  }
}

function showOutcome(out) {
  const b = $('arena-banner');
  b.hidden = false;
  b.className = 'banner' + (out.won ? '' : ' lost');
  if (battle && battle.empty) {
    b.innerHTML = '<div class="big">No vigil</div><div class="small">Assign characters under Characters.</div>';
    return;
  }
  b.innerHTML = out.won
    ? `<div class="big">Stage ${out.stage} cleared</div>
       <div class="small">+${fmt(out.star)} ⟡ &nbsp; +${fmt(out.ember)} ✦${out.seals ? ' &nbsp; +' + out.seals + ' ✶' : ''}${out.firstClear ? ' &nbsp;· first clear bonus' : ''}</div>`
    : `<div class="big">The vigil falls</div>
       <div class="small">Falling back to stage ${out.next}. Level up, or buy Upgrades.</div>`;
  if (out.firstClear) toast('Stage ' + out.stage + ' held. Idle income is up.', 'gold');
  if (out.seals) toast('The warden yields ' + out.seals + ' medals.', 'gold');
  if (!out.won) toast('Wiped on stage ' + out.stage + '. Farming stage ' + out.next + '.', 'bad');
}

/* ---------------------------------------------------------------- starwell */

function crystalSVG() {
  return `<svg viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <radialGradient id="cg" cx=".5" cy=".42" r=".58">
        <stop offset="0" stop-color="#ffe9b8" stop-opacity=".9"/>
        <stop offset="1" stop-color="#e3b163" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="cf" x1=".2" y1="0" x2=".8" y2="1">
        <stop offset="0" stop-color="#ffe4ad"/><stop offset=".5" stop-color="#e0a84f"/>
        <stop offset="1" stop-color="#8d5f1f"/>
      </linearGradient>
    </defs>
    <circle cx="60" cy="60" r="56" fill="url(#cg)"/>
    <g class="core">
      <path d="M60,10 L88,44 L78,100 L42,100 L32,44 Z" fill="url(#cf)" stroke="#ffeec4" stroke-width="1.4"/>
      <path d="M60,10 L32,44 L42,100 Z" fill="#ffffff" opacity=".2"/>
      <path d="M60,10 L60,100" stroke="#5b3a0d" stroke-width="1" opacity=".5"/>
      <path d="M32,44 L88,44" stroke="#5b3a0d" stroke-width="1" opacity=".4"/>
    </g>
  </svg>`;
}

function renderWell() {
  const r = rates();
  $('rateline').innerHTML =
    `The well yields <b>${fmtRate(r.star * 60)}</b> ⟡ and <b>${fmtRate(r.ember * 60)}</b> ✦ a minute,
     awake or not. Hold a deeper stage and it pours faster.`;
}

function paintCombo() {
  const c = comboNow();
  $('combo').innerHTML = c > 1
    ? `<b>×${(1 + Math.min(c, 24) * 0.085).toFixed(2)}</b> resonance — keep tapping`
    : 'Tap the well. A quick rhythm pays more.';
}

/* ------------------------------------------------------------------ summon */

function renderSummon() {
  const one = state.starlight >= COST.one, ten = state.starlight >= COST.ten;
  const toPity = Math.max(0, PITY.hard - state.pity5);
  const warm = state.pity5 >= PITY.soft;
  const hero = BY_ID[state.focus];

  /* A banner, not a radio group: the character you are chasing is the point of
     the screen, so they are the thing you see. The other five are thumbnails
     and still carry data-vow, which is what the click handler reads. */
  $('vow').innerHTML = `
    <div class="vowhero">
      ${art(hero)}
      <div class="cap">
        <h3>${esc(hero.name)}</h3>
        <div class="ep">${esc(hero.epithet)} &middot; your vow</div>
      </div>
    </div>
    <div class="vowthumbs">
      ${POOL[5].filter(id => id !== state.focus).map(id => {
        const c = BY_ID[id];
        return `<button data-vow="${id}" aria-pressed="false"
                  aria-label="Vow to ${esc(c.name)} instead"
                  title="Vow to ${esc(c.name)} instead">${art(c)}</button>`;
      }).join('')}
    </div>`;

  /* Two different promises, and the old wording ran them together: one is WHEN
     a 5-star arrives, the other is WHICH 5-star it is. Reading "your vow,
     certain" as "a 5-star is due" is the obvious mistake, so each line now
     names which of the two it answers. The bar carries the first. */
  $('pityline').innerHTML = pityMarkup(state.pity5, state.guaranteed, hero.name, state.stats.pulls);

  renderWeaponGate();
  ['char', 'arm'].forEach(k => { $('pane-gate-' + k).hidden = k !== gateTab; });
  document.querySelectorAll('#gate-tabs [data-gate]').forEach(b =>
    b.setAttribute('aria-selected', b.dataset.gate === gateTab));

  const armGate = gateTab === 'arm';
  $('pull-1').disabled = !one;
  $('pull-10').disabled = !ten;
  $('pull-1').innerHTML = `Summon once<span class="sub">${COST.one} \u27e1</span>`;
  $('pull-10').innerHTML = `Summon ten<span class="sub">${COST.ten} \u27e1 &middot; a \u26054 at least</span>`;
  $('pull-1').classList.toggle('arm', armGate);
  $('pull-10').classList.toggle('arm', armGate);
}

/* Both gates print the same two promises in the same order, because they run
   the same odds. One function, so they cannot drift apart. */
function pityMarkup(pity, guar, vowName, pulls) {
  const toPity = Math.max(0, PITY.hard - pity);
  const warm = pity >= PITY.soft;
  const pct = Math.min(100, pity / PITY.hard * 100);
  const softAt = PITY.soft / PITY.hard * 100;
  const nm = esc(vowName);
  return `
    <div class="pitywrap">
      <div class="lbl">
        <span>Pulls since a &#9733;5: <b class="num">${pity}</b></span>
        <span class="${warm ? 'warm' : ''}">${warm ? 'the gate is warm &middot; ' : ''}certain within <b class="num">${toPity}</b></span>
      </div>
      <div class="pitybar${warm ? ' warm' : ''}" role="progressbar"
           aria-valuemin="0" aria-valuemax="${PITY.hard}" aria-valuenow="${pity}"
           aria-label="Pulls towards a certain 5-star">
        <i style="width:${pct}%"></i>
        <div class="mark" style="left:${softAt}%" title="the odds start climbing here"></div>
      </div>
      <div class="lbl">
        <span>When a &#9733;5 lands: <b>${guar ? nm + ', certain' : '2 in 3 it is ' + nm}</b></span>
        <span>${fmt(pulls)} summoned</span>
      </div>
    </div>`;
}

/* The armoury banner. The same furniture as the character one — a hero, five
   thumbnails, the same bar — because it runs the same odds and should not
   pretend to be a different kind of promise. The caption names the owner,
   since a signature without its character is just a sword. */
function renderWeaponGate() {
  const w = WEAP[state.wfocus] || WEAP[WPOOL[5][0]];
  const owner = w.sig && BY_ID[w.sig] ? BY_ID[w.sig] : null;
  $('wvow').innerHTML = `
    <div class="vowhero arm">
      ${armArt(w)}
      <div class="cap">
        <h3>${esc(w.name)}</h3>
        <div class="ep">${owner ? esc(owner.name) + '&rsquo;s signature' : 'a signature'} &middot; your vow</div>
      </div>
    </div>
    <div class="vowthumbs">
      ${WPOOL[5].filter(id => id !== state.wfocus).map(id => {
        const o = WEAP[id];
        return `<button data-wvow="${id}" aria-pressed="false"
                  aria-label="Vow to ${esc(o.name)} instead"
                  title="Vow to ${esc(o.name)} instead">${armArt(o)}</button>`;
      }).join('')}
    </div>`;
  $('wpityline').innerHTML = pityMarkup(state.wpity5, state.wguar, w.name, state.stats.wpulls || 0);
}

/* Which gate is open. Outside the markup for the same reason the store's
   section is: the panel is re-rendered on every pull and must not throw you
   back to the other banner in the middle of a session. */
let gateTab = 'char';
function setGateTab(id) { gateTab = id; renderSummon(); $('dock').scrollTop = 0; }

/* One pull path for both gates. Which one is open decides where the roll
   comes from, what the cards show and which animation plays; everything
   else — banking before the curtain, the header, the skip — is shared,
   because a player should not have to learn the screen twice. */
function doSummon(n) {
  const arm = gateTab === 'arm';
  const res = arm ? summonWeapon(n) : summon(n);
  if (!res) { toast('Not enough gems.', 'bad'); return; }

  const best = Math.max.apply(null, res.map(r => r.rarity));
  let sheet;

  if (arm) {
    sheet = res.map((r, i) => {
      const w = WEAP[r.id];
      /* The ring and the sheen are real elements rather than pseudo-elements
         because both have to spin and sweep inside the card's rounded clip,
         and a pseudo-element cannot carry its own overflow. */
      return `<div class="card r${r.rarity}${glow(r.rarity)}" style="animation-delay:${i * 90}ms">
        ${armArt(w)}
        ${r.rarity === 5 ? '<i class="r5ring" aria-hidden="true"></i><i class="r5sheen" aria-hidden="true"></i>' : ''}
        <div class="tag">
          <span class="pip">${RARITY[r.rarity].stars}</span>
          <span class="nm">${esc(w.name)}</span>
          <span class="flag">${r.fresh ? 'new' : 'copy ' + r.copies}</span>
        </div></div>`;
    }).join('');
  } else {
    res.forEach(r => { if (r.fresh) newSince[r.id] = true; });
    sheet = res.map((r, i) => {
      const c = r.ch;
      return `<div class="card r${r.rarity}${glow(r.rarity)}" style="animation-delay:${i * 90}ms">
        ${art(c)}
        ${r.rarity === 5 ? '<i class="r5ring" aria-hidden="true"></i><i class="r5sheen" aria-hidden="true"></i>' : ''}
        <div class="tag">
          <span class="pip">${RARITY[r.rarity].stars}</span>
          <span class="nm">${esc(c.name)}</span>
          <span class="flag">${r.fresh ? 'new' : r.res ? 'resonance ' + roman(r.res) : '+' + r.dust + ' ◇'}</span>
        </div></div>`;
    }).join('');
  }

  /* Bank the pull before the animation, not after. The curtain is only a
     curtain: a reload or a crash halfway through it must not cost the player
     the summon they already paid for. */
  renderBar(); renderSummon(); renderTabs();
  if (arm) renderKeep();
  save();

  const show = () => {
    $('reveal-sheet').innerHTML = sheet;
    $('reveal-hdr').textContent = arm
      ? (best === 5 ? 'The forge gives up its best' : best === 4 ? 'Good steel' : 'The forge cools')
      : (best === 5 ? 'The gate opens wide' : best === 4 ? 'Someone answers' : 'The gate murmurs');
    $('reveal').hidden = false;
  };
  (arm ? playForge : playGate)(best, show);
}

function roman(n) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][n] || n; }

/* -------------------------------------------------------------------- keep */

/* Resonance on the card, so a maxed character can be told from a fresh one
   without opening them. Six is the ceiling: past it a duplicate stops
   deepening anyone and turns into shards, which is a different decision
   about whether to keep summoning, so it gets a word rather than a number. */
function resBadge(res) {
  if (res >= 6) return '<span class="res max" title="Fully resonated \u2014 more copies become shards">MAX</span>';
  if (res > 0)  return '<span class="res">R' + roman(res) + '</span>';
  return '';
}

function cardMarkup(id, owned) {
  const c = BY_ID[id], o = state.owned[id];
  const inTeam = state.team.indexOf(id) >= 0;
  return `<button class="rc ${owned ? 'own-' + c.rarity : 'locked'}${glow(c.rarity)}" data-char="${id}">
    <span class="stars">${RARITY[c.rarity].stars}</span>
    ${owned ? resBadge(o.res) : ''}
    ${art(c)}
    <span class="meta">
      <span class="top">
        <span class="nm">${esc(c.name)}</span>
        ${inTeam ? '<span class="inteam">VIGIL</span>' : ''}
      </span>
      <span class="ep">${esc(c.epithet)}</span>
      <span class="row">
        <span class="role" style="color:${ELEMENTS[c.element].hue}">${ELEMENTS[c.element].name} ${ROLES[c.role].name}</span>${zoneEdge(c.element)}
        <span class="lv num">${owned ? 'Lv ' + o.level : '—'}</span>
      </span>
    </span></button>`;
}

/* Who an element eats and who eats it. Derived from the same function the
   fight uses, never from a second copy of the table, so the sheet can never
   quietly disagree with the damage. A wheel nobody can see changes nobody's
   mind, which is most of why Gale sitting outside it went unnoticed. */
function matchup(e) {
  const ks = Object.keys(ELEMENTS);
  return { strong: ks.filter(o => F.elementMult(e, o) > 1),
           weak:   ks.filter(o => F.elementMult(e, o) < 1) };
}
function matchupLine(e) {
  const m = matchup(e), bit = [];
  if (m.strong.length) bit.push('Strong against ' + m.strong.map(k => ELEMENTS[k].name).join(' and '));
  if (m.weak.length)   bit.push('weak to ' + m.weak.map(k => ELEMENTS[k].name).join(' and '));
  return bit.length ? bit.join(' \u00b7 ') : 'Even against everything';
}
/* How a character fares in the zone the player is actually standing in. */
function zoneEdge(el) {
  if (typeof zoneOf !== 'function') return '';
  const z = zoneOf(Math.max(1, state.depth || 1));
  if (!z) return '';
  const m = F.elementMult(el, z.element);
  /* edge-hi / edge-lo, not up / down: `.up` is already the upgrade card in
     game.css, a grid with a border and a background, and a bare `.up` here
     inherited the lot — a 9px triangle came out as a 57x37 panel. */
  if (m > 1) return '<span class="edge edge-hi" title="Strong in ' + esc(z.name) + '">\u25b2</span>';
  if (m < 1) return '<span class="edge edge-lo" title="Weak in ' + esc(z.name) + '">\u25bc</span>';
  return '';
}

function renderKeep() {
  $('team').innerHTML = [0, 1, 2, 3].map(i => {
    const id = state.team[i];
    if (!id) return `<button class="slot" data-slot="${i}"><span class="empty">Empty post<br>tap to fill</span></button>`;
    const c = BY_ID[id];
    return `<button class="slot filled${glow(c.rarity)}" data-slot="${i}">
      ${art(c)}<div class="nm">${esc(c.name)} · ${fmt(unitPower(id))}</div></button>`;
  }).join('');

  const owned = Object.keys(state.owned);
  let list = CHARACTERS.slice();
  if (rosterFilter === 'owned') list = list.filter(c => state.owned[c.id]);
  else if (rosterFilter === 'missing') list = list.filter(c => !state.owned[c.id]);
  else if (rosterFilter === 'maxed') list = list.filter(c => state.owned[c.id] && state.owned[c.id].res >= 6);
  else if (ELEMENTS[rosterFilter]) list = list.filter(c => c.element === rosterFilter);
  list.sort((a, b) => (!!state.owned[b.id] - !!state.owned[a.id]) || (b.rarity - a.rarity)
    || (unitPower(b.id) - unitPower(a.id)) || a.name.localeCompare(b.name));

  $('roster').innerHTML = list.map(c => cardMarkup(c.id, !!state.owned[c.id])).join('');
  const maxed = owned.filter(id => state.owned[id].res >= 6).length;
  $('keep-count').textContent = owned.length + ' of ' + CHARACTERS.length + ' found'
    + (maxed ? ' \u00b7 ' + maxed + ' maxed' : '');

  renderArmoury();
  if (typeof renderExped === 'function') {
    renderExped();
    const dot = $('exped-dot');
    if (dot) dot.hidden = expedDone() === 0;
  }
  ['chars', 'arms', 'away'].forEach(k => { $('pane-keep-' + k).hidden = k !== keepTab; });
  document.querySelectorAll('#keep-tabs [data-keep]').forEach(b =>
    b.setAttribute('aria-selected', b.dataset.keep === keepTab));

  $('filters').innerHTML = [['all', 'Everyone'], ['owned', 'Found'], ['maxed', 'Maxed'], ['missing', 'Unfound']]
    .concat(Object.keys(ELEMENTS).map(k => [k, ELEMENTS[k].name]))
    .map(([k, label]) => `<button data-filter="${k}" aria-pressed="${rosterFilter === k}">${label}</button>`).join('');
}


/* -------------------------------------------------------------- the armoury

   The same screen as the roster, for the other half of the collection. A
   weapon levels on gold exactly as a character does, and a duplicate deepens
   it exactly as a duplicate deepens a character — except that refining EATS
   the spare copy, because a weapon can be in two places at once in a way a
   person cannot. That is the only real difference between the two panes and
   the sheet says so out loud. */

let keepTab = 'chars', armFilter = 'all', meltArmed = null;

function setKeepTab(id) { keepTab = id; renderKeep(); $('dock').scrollTop = 0; }

function refBadge(ref) {
  if (ref >= ARM_REF_MAX) return '<span class="res max" title="Fully refined">MAX</span>';
  if (ref > 0) return '<span class="res">R' + roman(ref) + '</span>';
  return '';
}

function armCardMarkup(wid) {
  const w = WEAP[wid], n = armsOwned(wid), owned = n > 0;
  const on = armsEquipped(wid);
  const owner = w.sig && BY_ID[w.sig] ? BY_ID[w.sig] : null;
  return `<button class="rc arm ${owned ? 'own-' + w.rarity : 'locked'}${glow(w.rarity)}" data-armch="${wid}">
    <span class="stars">${RARITY[w.rarity].stars}</span>
    ${owned ? refBadge(armRefine(wid)) : ''}
    ${armArt(w)}
    <span class="meta">
      <span class="top">
        <span class="nm">${esc(w.name)}</span>
        ${on ? `<span class="inteam">${on > 1 ? on + '&times;' : 'carried'}</span>` : ''}
      </span>
      <span class="ep">${owner ? esc(owner.name) + '&rsquo;s signature' : esc(w.kind)}</span>
      <span class="row">
        <span class="role">${owned ? '&times;' + n + ' held' : w.gate ? 'at the gate' : 'in the forge'}</span>
        <span class="lv num">${owned ? 'Lv ' + armLevel(wid) : '\u2014'}</span>
      </span>
    </span></button>`;
}

function renderArmoury() {
  let list = WEAPONS.slice();
  if (armFilter === 'owned') list = list.filter(w => armsOwned(w.id));
  else if (armFilter === 'missing') list = list.filter(w => !armsOwned(w.id));
  else if (armFilter === 'sig') list = list.filter(w => w.sig);
  else if (armFilter === 'maxed') list = list.filter(w => armRefine(w.id) >= ARM_REF_MAX);
  list.sort((a, b) => (!!armsOwned(b.id) - !!armsOwned(a.id)) || (b.rarity - a.rarity)
    || (armLevel(b.id) - armLevel(a.id)) || a.name.localeCompare(b.name));

  $('armgrid').innerHTML = list.length
    ? list.map(w => armCardMarkup(w.id)).join('')
    : '<p class="hint" style="grid-column:1/-1;margin:0">Nothing here yet.</p>';

  const held = WEAPONS.filter(w => armsOwned(w.id)).length;
  const refined = WEAPONS.filter(w => armRefine(w.id) >= ARM_REF_MAX).length;
  $('arm-count').textContent = held + ' of ' + WEAPONS.length + ' held'
    + (refined ? ' \u00b7 ' + refined + ' refined' : '');

  $('armfilters').innerHTML = [['all', 'Everything'], ['owned', 'Held'], ['sig', 'Signatures'],
                               ['maxed', 'Refined'], ['missing', 'Missing']]
    .map(([k, label]) => `<button data-armfilter="${k}" aria-pressed="${armFilter === k}">${label}</button>`).join('');
}

function openArmSheet(wid) {
  if (meltArmed && meltArmed !== wid) meltArmed = null;
  sheetId = null; sheetArm = wid;
  const w = WEAP[wid], box = $('sheetbox');
  const n = armsOwned(wid), owner = w.sig && BY_ID[w.sig] ? BY_ID[w.sig] : null;

  if (!n) {
    box.innerHTML = `
      <div class="top"><div class="art">${armArt(w)}</div>
        <div style="min-width:0">
          <h3>${esc(w.name)}</h3>
          <div class="ep">${owner ? esc(owner.name) + '&rsquo;s signature' : esc(w.kind)} \u00b7 ${RARITY[w.rarity].stars}</div>
          <div class="line">${esc(w.text)}</div>
          <div class="line">Not yet held. ${w.gate
            ? 'The armoury gate is the only place it turns up \u2014 the forge does not stock the signatures.'
            : 'The forge will make one, in the Store.'}</div>
        </div>
      </div>
      <div class="skillbox"><div class="sn">At level 1</div><div class="sd">${modLines(w.mods)}</div></div>
      <div class="acts"><button class="btn quiet" data-close="1">Close</button></div>`;
    $('sheet').hidden = false;
    return;
  }

  const lv = armLevel(wid), cap = armCap(wid), ref = armRefine(wid);
  const maxed = lv >= cap, cost = armLevelCost(wid), afford = armLevelsAfford(wid);
  const mods = armMods(wid);
  const carriers = Object.keys(state.owned).filter(id => state.owned[id].arm === wid).map(id => BY_ID[id].name);
  const spare = armsFree(wid);
  const refFull = ref >= ARM_REF_MAX;
  const melt = armMeltable(wid), worth = armMeltValue(wid);

  box.innerHTML = `
    <div class="top"><div class="art">${armArt(w)}</div>
      <div style="min-width:0">
        <h3>${esc(w.name)}</h3>
        <div class="ep">${owner ? esc(owner.name) + '&rsquo;s signature' : esc(w.kind)} \u00b7 ${RARITY[w.rarity].stars}</div>
        <div class="resbar" title="Refinement ${ref} of ${ARM_REF_MAX}">
          ${[1, 2, 3, 4, 5].map(i => `<i class="${ref >= i ? 'on' : ''}"></i>`).join('')}
        </div>
        <div class="line">&ldquo;${esc(w.text)}&rdquo;</div>
      </div>
    </div>
    <div class="statgrid num">
      <div><span>Level</span><span>${lv} / ${cap}</span></div>
      <div><span>Copies held</span><span>${n}</span></div>
      <div><span>Refinement</span><span>${ref ? roman(ref) : '\u2014'} ${ref ? '(\u00d7' + F.armGain(1, ref).toFixed(2) + ')' : ''}</span></div>
      <div><span>Spare</span><span>${spare}</span></div>
    </div>
    <div class="skillbox">
      <div class="sn">What it gives <span style="color:var(--muted);font-size:11.5px">\u00b7 at level ${lv}${ref ? ', refinement ' + roman(ref) : ''}</span></div>
      <div class="sd">${modLines(mods)}</div>
    </div>
    ${refFull && melt ? `<div class="armrow">
      <div class="lab">Spare copies</div>
      <div class="cur">Refinement is full, so a spare does nothing on the shelf. The pot turns
        each one into ${ARM_DUST[w.rarity]} Echo Dust, which buys character duplicates in the
        Store \u2014 but keep one back for every character you want carrying it.</div>
    </div>` : ''}
    <div class="armrow">
      <div class="lab">Carried by</div>
      <div class="cur ${carriers.length ? '' : 'none'}">${carriers.length ? esc(carriers.join(', ')) : 'Nobody \u2014 equip it from a character\u2019s sheet'}</div>
    </div>
    <div class="acts">
      <button class="btn gold" data-armlv="1" ${maxed || state.ember < cost ? 'disabled' : ''}>
        Level up<span class="sub">${maxed ? 'at cap' : fmt(cost) + ' \u2726'}</span></button>
      <button class="btn" data-armlv="max" ${afford < 1 ? 'disabled' : ''}>
        Level \u00d7${afford}<span class="sub">spend what you have</span></button>
      <button class="btn" data-armref="1" ${armCanRefine(wid) ? '' : 'disabled'}>
        ${refFull ? 'Fully refined' : 'Refine'}<span class="sub">${refFull
          ? 'nothing left to deepen'
          : n < 2 ? 'your last copy stays whole'
          : spare < 1 ? 'every copy is carried'
          : 'consumes one spare copy'}</span></button>
      <button class="btn ${melt && meltArmed === wid ? 'danger' : ''}" data-armmelt="1" ${melt ? '' : 'disabled'}>
        ${melt && meltArmed === wid ? 'Melt \u2014 sure?' : 'Melt spare'}<span class="sub">${melt
          ? (meltArmed === wid ? 'tap again, this cannot be undone'
             : melt + (melt > 1 ? ' copies' : ' copy') + ' \u2192 ' + fmt(worth) + ' \u25c7')
          : n < 2 ? 'your last copy stays whole' : 'every copy is carried'}</span></button>
      <button class="btn quiet" data-close="1">Close</button>
    </div>`;
  $('sheet').hidden = false;
}

function openSheet(id) {
  sheetId = id;
  const c = BY_ID[id], o = state.owned[id], el = ELEMENTS[c.element];
  const box = $('sheetbox');

  if (!o) {
    box.innerHTML = `
      <div class="top"><div class="art">${art(c)}</div>
        <div><h3>${esc(c.name)}</h3><div class="ep">${esc(c.epithet)} · ${RARITY[c.rarity].stars}</div>
        <div class="tags">
          <span class="tag-el" style="color:${el.hue};border-color:${el.hue}66">${el.name}</span>
          <span class="tag-el" style="color:var(--muted);border-color:var(--line)">${ROLES[c.role].mark} ${ROLES[c.role].name}</span>
        </div>
        <div class="matchup">${matchupLine(c.element)}</div>
        <div class="line">Not yet found. ${c.rarity >= 4 ? EXCHANGE[c.rarity] + ' shards buys them outright at the Starforge.' : 'They turn up often at the gate.'}</div></div>
      </div>
      <div class="skillbox"><div class="sn">${esc(c.skill.name)}</div><div class="sd">${esc(c.skill.text)}</div></div>
      <div class="acts"><button class="btn quiet" data-close="1">Close</button></div>`;
    $('sheet').hidden = false;
    return;
  }

  const s = unitStats(id), cap = maxLevel(id), maxed = o.level >= cap;
  const cost = maxed ? 0 : levelCost(id);
  const afford = affordableLevels(id);
  const inTeam = state.team.indexOf(id) >= 0;

  box.innerHTML = `
    <div class="top">
      <div class="art">${art(c)}</div>
      <div style="min-width:0">
        <h3>${esc(c.name)}</h3>
        <div class="ep">${esc(c.epithet)} · ${RARITY[c.rarity].stars}</div>
        <div class="tags">
          <span class="tag-el" style="color:${el.hue};border-color:${el.hue}66">${el.name}</span>
          <span class="tag-el" style="color:var(--muted);border-color:var(--line)">${ROLES[c.role].mark} ${ROLES[c.role].name}</span>
        </div>
        <div class="matchup">${matchupLine(c.element)}</div>
        <div class="resbar" title="Resonance ${o.res} of 6">
          ${[1,2,3,4,5,6].map(i => `<i class="${o.res >= i ? 'on' : ''}"></i>`).join('')}
        </div>
        <div class="line">“${esc(c.line)}”</div>
      </div>
    </div>
    <div class="statgrid num">
      <div><span>Level</span><span>${o.level} / ${cap}</span></div>
      <div><span>Power</span><span>${fmt(unitPower(id))}</span></div>
      <div><span>Attack</span><span>${fmt(s.atk)}</span></div>
      <div><span>Health</span><span>${fmt(s.hp)}</span></div>
      <div><span>Defence</span><span>${fmt(s.def)}</span></div>
      <div><span>Speed</span><span>${Math.round(s.spd)}</span></div>
      <div><span>Copies</span><span>${o.copies}</span></div>
      <div><span>Resonance</span><span>${o.res ? roman(o.res) : '—'} ${o.res ? '(+' + Math.round((F.resonanceMult(o.res) - 1) * 100) + '%)' : ''}</span></div>
    </div>
    <div class="skillbox">
      <div class="sn">${esc(c.skill.name)} <span style="color:var(--muted);font-size:11.5px">· every ${Math.max(2, c.skill.cd - (s.cdCut || 0))} turns</span></div>
      <div class="sd">${esc(c.skill.text)}</div>
    </div>
    ${armRow(id, o)}
    <div class="acts">
      <button class="btn gold" data-lv="1" ${maxed || state.ember < cost ? 'disabled' : ''}>
        Level up<span class="sub">${maxed ? 'at cap' : fmt(cost) + ' ✦'}</span></button>
      <button class="btn" data-lv="max" ${afford < 1 ? 'disabled' : ''}>
        Level ×${afford}<span class="sub">spend what you have</span></button>
      <button class="btn ${inTeam ? 'on' : ''}" data-team="${id}"${
        !inTeam && typeof expedAway === 'function' && expedAway(id) ? ' disabled title="Out on an expedition"' : ''
      }>${inTeam ? 'Stand down' : (typeof expedAway === 'function' && expedAway(id) ? 'Away' : 'Add to vigil')}</button>
      <button class="btn quiet" data-close="1">Close</button>
    </div>`;
  $('sheet').hidden = false;
}

function armRow(id, o) {
  const equipped = o.arm && WEAP[o.arm] ? WEAP[o.arm] : null;
  /* Her own weapon goes first and says so. Six characters have one and the
     only way to know which was to have memorised the pairing. */
  const options = WEAPONS.filter(w => armsFree(w.id) > 0 || o.arm === w.id)
    .sort((a, b) => (b.sig === id) - (a.sig === id));
  /* The printed mods are level-1 figures. Showing them here while the sheet's
     stats use the levelled ones would have the two disagree on the same row. */
  return `<div class="armrow">
    <div class="lab">Armament</div>
    <div class="cur ${equipped ? '' : 'none'}">
      ${equipped
        ? esc(equipped.name) + ' <span class="armlv">Lv ' + armLevel(o.arm)
          + (armRefine(o.arm) ? ' · R' + roman(armRefine(o.arm)) : '') + '</span> — '
          + modLines(armMods(o.arm))
        : 'None carried'}
    </div>
    <div class="armpick">
      ${options.map(w => `<button data-equip="${id}:${w.id}" aria-pressed="${o.arm === w.id}"
          class="${w.sig === id ? 'sig' : ''}"
          title="${w.sig === id ? 'Her signature \u2014 ' : ''}${esc(modLines(w.mods))}">${
          w.sig === id ? '<span class="sigmark" aria-hidden="true">\u2605</span>' : ''
        }${esc(w.name)}</button>`).join('')}
      ${o.arm ? `<button data-equip="${id}:">Take it back</button>` : ''}
      ${options.length ? '' : '<span style="font-size:11.5px;color:var(--muted)">Nothing spare in the armoury. Forge one in the Store.</span>'}
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ store */

function priceTag(p) {
  const bits = [];
  if (p.ember) bits.push(`<span class="emb">${fmt(p.ember)} ✦</span>`);
  if (p.seals) bits.push(`<span class="seal">${p.seals} ✶</span>`);
  return `<span class="price">${bits.join(' &nbsp;')}</span>`;
}

/* Which section of the store is open. It lives here rather than in the markup
   because main.js re-renders the store every three seconds to keep prices and
   rite timers honest, and a re-render must not throw you back to the Armoury
   or lose your place in a long list. Only the open section is built. */
let storeTab = 'arms';

function setStoreTab(id) {
  storeTab = id;
  renderStore();
  $('dock').scrollTop = 0;
}

function renderStore() {
  ['arms', 'rites', 'font', 'forge', 'finery'].forEach(k => {
    $('pane-' + k).hidden = k !== storeTab;
    const t = document.querySelector(`[data-shop="${k}"]`);
    if (t) t.setAttribute('aria-selected', k === storeTab);
  });

  if (storeTab === 'finery') { renderFinery(); return; }

  if (storeTab === 'arms') {
    /* armoury */
    /* The signatures are gate-only. Shelving them here would make the
       armoury banner pointless, which is the whole reason it exists. */
    $('shop-arms').innerHTML = WEAPONS.filter(w => !w.gate).map(w => {
      const p = armPrice(w.id), have = armsOwned(w.id), free = armsFree(w.id);
      const can = state.ember >= p.ember && state.seals >= p.seals;
      return `<div class="item rar-${w.rarity}">
        <div class="icon">${armArt(w)}</div>
        <div>
          <span class="pip">${RARITY[w.rarity].stars}</span>
          <h3>${esc(w.name)}</h3>
          <span class="eff">${modLines(w.mods)}</span>
          <p>${esc(w.text)}</p>
          ${have ? `<p class="held">You own ${have} · ${free} unassigned</p>` : ''}
        </div>
        <button class="btn buy ${can ? 'gold' : ''}" data-arm="${w.id}" ${can ? '' : 'disabled'}>
          ${have ? 'Forge another' : 'Forge'}<span class="sub">${priceTag(p)}</span></button>
      </div>`;
    }).join('');
  }

  if (storeTab === 'rites') {
    /* rites */
    $('shop-rites').innerHTML = RITES.map(r => {
      const left = riteLeft(r.id), can = state.starlight >= r.cost;
      return `<div class="item rar-3" style="grid-template-columns:1fr">
        <div>
          <h3>${esc(r.name)}</h3>
          <span class="eff">${r.mins} minutes${left ? ' · ' + fmtTime(left) + ' still running' : ''}</span>
          <p>${esc(r.text)}</p>
        </div>
        <button class="btn buy ${can ? 'gold' : ''}" data-rite="${r.id}" ${can ? '' : 'disabled'}>
          ${left ? 'Extend' : 'Observe'}<span class="sub"><span class="price">${fmt(r.cost)} ⟡</span></span></button>
      </div>`;
    }).join('');
  }

  if (storeTab === 'font') {
    /* the font: gems into gold */
    const fo = fontOffer(), canPour = state.starlight >= fo.cost;
    const du = dustOffer(), canGrind = state.dust >= du.cost;
    $('shop-font').innerHTML = `<div class="item rar-3" style="grid-template-columns:1fr">
      <div>
        <h3>A draught of gold</h3>
        <span class="eff">${fmt(fo.give)} gold</span>
        <p>About ${fo.mins} minutes of the forge, poured in one go and paid for out of the well.</p>
      </div>
      <button class="btn buy ${canPour ? 'gold' : ''}" data-font="1" ${canPour ? '' : 'disabled'}>
        Pour<span class="sub"><span class="price">${fmt(fo.cost)} ⟡</span></span></button>
    </div>
    <div class="item rar-3" style="grid-template-columns:1fr">
      <div>
        <h3>Grind the dust</h3>
        <span class="eff">${fmt(du.give)} gems</span>
        <p>Echo Dust keeps arriving long after every resonance is full. This is where
           the leftovers go.</p>
      </div>
      <button class="btn buy ${canGrind ? 'gold' : ''}" data-grind="1" ${canGrind ? '' : 'disabled'}>
        Grind<span class="sub"><span class="price">${fmt(du.cost)} ◇</span></span></button>
    </div>`;
  }

  if (storeTab === 'forge') {
    /* starforge: deepen what you have, or recruit what you do not */
    const mine = Object.keys(state.owned).sort((a, b) =>
      BY_ID[b].rarity - BY_ID[a].rarity || BY_ID[a].name.localeCompare(BY_ID[b].name));
    $('forge-dupes').innerHTML = mine.map(id => {
      const c = BY_ID[id], o = state.owned[id], price = dupePriceFor(id);
      if (price === null) return `<button class="btn quiet" disabled>${esc(c.name)} · resonance VI</button>`;
      return `<button class="btn quiet" data-dupe="${id}" ${state.dust < price ? 'disabled' : ''}>
        ${esc(c.name)} <span style="color:var(--muted)">R${o.res} → R${o.res + 1}</span>
        <span class="dst">${fmt(price)} ◇</span></button>`;
    }).join('');

    const missing = CHARACTERS.filter(c => c.rarity >= 4 && !state.owned[c.id]);
    $('forge-list').innerHTML = missing.length
      ? missing.map(c => {
          const price = EXCHANGE[c.rarity];
          return `<button class="btn quiet" data-forge="${c.id}" ${state.dust < price ? 'disabled' : ''}>
            ${esc(c.name)} <span style="color:var(--r${c.rarity})">${RARITY[c.rarity].stars}</span>
            <span class="dst">${fmt(price)} ◇</span></button>`;
        }).join('')
      : '<p class="hint" style="margin:0">Every ★4 and ★5 is already yours. Spend shards on resonance instead.</p>';

    $('forge-note').textContent = state.dust
      ? `You hold ${fmt(state.dust)} shards.`
      : 'Duplicates raise resonance to VI. Past that they melt into shards, which is spent here.';
  }
}

/* ------------------------------------------------------------- observatory */

function renderObservatory() {
  const row = u => {
    const lv = state.up[u.id], maxed = lv >= u.max, cost = F.upgradeCost(u, lv);
    const gems = u.pay === 'gems';
    const purse = gems ? state.starlight : state.ember, glyph = gems ? '⟡' : '✦';
    const can = purse >= cost && !maxed;
    return `<div class="up">
      <div>
        <h3>${u.name} <span class="lv">${maxed ? 'COMPLETE' : 'LEVEL ' + lv}</span></h3>
        <p>${u.text}</p>
        <p style="color:var(--jade)">Now: +${Math.round(u.per * lv * 100)}%</p>
        <div class="bar"><i style="width:${100 * lv / u.max}%"></i></div>
      </div>
      <button class="btn ${can ? 'gold' : ''}" data-up="${u.id}" ${can ? '' : 'disabled'}>
        ${maxed ? 'Done' : 'Raise'}<span class="sub">${maxed ? '' : fmt(cost) + ' ' + glyph}</span></button>
    </div>`;
  };

  /* The gold-paid upgrades all finish; the gem-paid one does not. Mixing them
     in one list made the Long Vigil look like the sixth of six rather than the
     place gems go once everything else is bought, so it gets its own heading
     and is told apart by more than its price. */
  const gold = UPGRADES.filter(u => u.pay !== 'gems');
  const gems = UPGRADES.filter(u => u.pay === 'gems');
  $('ups').innerHTML =
    `<div class="upsec"><h3>Paid in gold &mdash; each one finishes</h3>${gold.map(row).join('')}</div>` +
    (gems.length
      ? `<div class="upsec gems"><h3>Paid in gems &mdash; no ceiling</h3>${gems.map(row).join('')}</div>`
      : '');

  $('stats-list').innerHTML = statTiles(myCard());
}

/* The record, as eight plain numbers. Pulled out of renderUpgrades because a
   friend's profile shows exactly the same eight, read out of the snapshot
   they published instead of out of state. One shape, one renderer, so the two
   can never come to disagree about what a stat is called. */
function myCard() {
  const st = state.stats;
  return {
    depth: state.depth || 0, clears: st.clears, pulls: st.pulls, five: st.five,
    chars: Object.keys(state.owned).length, charsOf: CHARACTERS.length,
    wpulls: st.wpulls || 0,
    sigs: WPOOL[5].filter(id => armsOwned(id)).length, sigsOf: WPOOL[5].length,
    taps: st.taps, power: Math.round(teamPower() || 0)
  };
}

function statTiles(c) {
  if (!c) return '<p class="savewhen">Nothing published yet.</p>';
  const n = v => (v == null ? '\u2014' : fmt(v));
  return [
    ['Deepest stage', n(c.depth)],
    ['Stages cleared', n(c.clears)],
    ['Summons spent', n(c.pulls)],
    ['\u26055 found', n(c.five)],
    ['Characters found', c.chars == null ? '\u2014' : c.chars + ' / ' + (c.charsOf || CHARACTERS.length)],
    ['Armoury pulls', n(c.wpulls)],
    ['Signatures found', c.sigs == null ? '\u2014' : c.sigs + ' / ' + (c.sigsOf || WPOOL[5].length)],
    ['Well taps', n(c.taps)]
  ].map(([k, v]) => `<div class="stat-tile"><div class="k">${k}</div><div class="v num">${v}</div></div>`).join('');
}

/* ------------------------------------------------------------------ events */

/* The arena is built once when a fight starts, so a post filled or emptied
   mid-fight used to change the Characters tab and nothing else: you could be
   looking at a team of four while three of them fought. That was survivable
   when the battle lived behind a tab. Now it is always on screen, and the
   two disagreeing is the first thing you see — so changing the line-up
   reforms it. The fight restarts, which is the honest cost of swapping
   someone in: no bringing a fresh character into a fight already half lost. */
function reformVigil() {
  startBattle(state.stage);
  buildArena();
  renderVigilChrome();
}

/* ------------------------------------------------------- press and hold */

/* Levelling a character to 60 was sixty taps. Hold the button instead and it
   repeats, faster the longer you hold, and stops the moment it cannot buy
   again.

   Two things make this harder than a setInterval. Every purchase re-renders
   its panel, so the button being held is destroyed and rebuilt between
   repeats — the hold therefore remembers the SELECTOR, not the element, and
   looks it up again each time. And a tap must still buy exactly once: the
   repeat only starts after a held pause, the native click handles the single
   tap, and when the repeat did run its click is swallowed in the capture
   phase so the release does not buy one extra. */
const HOLD_SELECTORS = '[data-up],[data-lv],[data-arm],[data-font],[data-armlv],[data-grind]';

function wireHold() {
  let timer = null, sel = '', gap = 0, fired = false, ox = 0, oy = 0;

  const stop = () => { clearTimeout(timer); timer = null; sel = ''; };

  const step = () => {
    const el = sel && document.querySelector(sel);
    if (!el || el.disabled) { stop(); return; }      /* maxed out, or out of money */
    fired = true;
    el.click();
    gap = Math.max(60, gap * 0.78);                  /* it accelerates as you hold */
    timer = setTimeout(step, gap);
  };

  document.addEventListener('pointerdown', e => {
    const t = e.target.closest(HOLD_SELECTORS);
    if (!t || t.disabled) return;
    const key = ['up', 'lv', 'armlv', 'arm', 'font', 'grind'].find(k => t.dataset[k] !== undefined);
    sel = '[data-' + (key === 'armlv' ? 'armlv' : key) + '="' + CSS.escape(t.dataset[key]) + '"]';
    gap = 190; ox = e.clientX; oy = e.clientY;
    timer = setTimeout(step, 420);                   /* a tap is under this */
  });

  /* A finger that starts on a button and then travels is scrolling the panel,
     not holding the button. Twelve pixels of slop, then the hold is off. */
  document.addEventListener('pointermove', e => {
    if (timer && Math.hypot(e.clientX - ox, e.clientY - oy) > 12) stop();
  }, { passive: true });

  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, stop));
  addEventListener('blur', stop);

  /* Capture, so this beats the delegated handler that does the buying.
     isTrusted is the whole trick: the repeat's own synthetic clicks must pass
     straight through, and only the real click the finger makes on release —
     the one that would buy a bonus level — is swallowed. */
  document.addEventListener('click', e => {
    if (!e.isTrusted || !fired) return;
    fired = false;
    if (e.target.closest(HOLD_SELECTORS)) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}

/* ---------------------------------------------------------- saved, when? */

/* There is no save button and there never was one: the game writes itself to
   this browser every ten seconds and, when signed in, pushes to the account
   on the same beat. What it never did was SAY so, which is why it felt like
   something you could forget to do. */
function renderSaveWhen() {
  const el = $('save-when');
  if (!el) return;
  if (savedFail) {
    el.className = 'savewhen bad';
    el.textContent = 'This browser is refusing to store the save \u2014 private mode, or no room left. Sign in to keep it safe.';
    return;
  }
  const secs = savedAt ? Math.round((Date.now() - savedAt) / 1000) : null;
  const when = secs === null ? 'not yet' : secs < 5 ? 'just now' : secs < 60 ? secs + 's ago' : Math.round(secs / 60) + 'm ago';
  const cloud = (typeof CLOUD === 'object' && CLOUD.user)
    ? ' and copied to your account'
    : '';
  el.className = 'savewhen';
  el.textContent = 'Saved to this device ' + when + cloud + '. It saves itself every 10 seconds \u2014 there is nothing to press.';
}

function wire() {
  /* A click anywhere over the animation cuts to the cards — the genre trains
     players to mash through it, and nothing good comes of making them wait. */
  $('gate').addEventListener('click', () => { if (GATE.stop) GATE.stop(); });
  $('gate-toggle').addEventListener('click', () => setGateOn(!gateOn()));
  paintGateToggle();

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tab],[data-vow],[data-char],[data-slot],[data-filter],[data-up],[data-forge],[data-lv],[data-team],[data-close],[data-arm],[data-rite],[data-dupe],[data-equip],[data-font],[data-shop],[data-gate],[data-wvow],[data-keep],[data-armch],[data-armfilter],[data-armlv],[data-armref],[data-armmelt],[data-finery],[data-wear],[data-face],[data-grind]');

    if (e.target.closest('#crystal')) {
      const r = channel();
      const c = $('crystal');
      c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit');
      const d = document.createElement('div');
      d.className = 'pop heal';
      d.style.cssText = 'left:40%;top:30%;position:absolute';
      d.textContent = '+' + fmt(r.gain);
      $('well-pops').appendChild(d);
      setTimeout(() => d.remove(), 1050);
      renderBar(); paintCombo();
      return;
    }
    if (!t) return;

    if (t.dataset.tab) { show(t.dataset.tab); return; }
    if (t.dataset.shop) { setStoreTab(t.dataset.shop); return; }
    if (t.dataset.vow) { state.focus = t.dataset.vow; renderSummon(); save(); return; }
    if (t.dataset.gate) { setGateTab(t.dataset.gate); return; }
    if (t.dataset.keep) { setKeepTab(t.dataset.keep); return; }
    if (t.dataset.armch) { openArmSheet(t.dataset.armch); return; }
    if (t.dataset.armfilter) { armFilter = t.dataset.armfilter; renderArmoury(); return; }
    if (t.dataset.armlv) {
      const n = t.dataset.armlv === 'max' ? armLevelsAfford(sheetArm) : 1;
      const got = armLevelUp(sheetArm, n);
      if (got) toast(WEAP[sheetArm].name + ' reaches level ' + armLevel(sheetArm) + '.', 'good');
      openArmSheet(sheetArm); renderBar(); if (view === 'keep') renderKeep();
      save(); return;
    }
    if (t.dataset.grind) {
      const got = grindDust();
      if (got) toast(fmt(got) + ' gems ground out of the dust.', 'good');
      renderStore(); renderBar(); save(); return;
    }
    if (t.dataset.face) {
      lookOf().face = t.dataset.face;
      renderProfile(); syncAvatar(); save(); return;
    }
    if (t.dataset.wear) {
      const [kind, id] = t.dataset.wear.split(':');
      fineryEquip(kind, id);
      if (!$('profile').hidden) renderProfile();
      if (view === 'store') renderFinery();
      syncAvatar(); save(); return;
    }
    if (t.dataset.finery) {
      const [kind, id] = t.dataset.finery.split(':');
      const it = fineryItem(kind, id);
      if (fineryBuy(kind, id)) {
        fineryEquip(kind, id);
        toast((kind === 'title' ? it.text : it.name) + ' is yours, and you are wearing it.', 'gold');
      }
      renderFinery(); renderBar(); syncAvatar();
      if (!$('profile').hidden) renderProfile();
      save(); return;
    }
    if (t.dataset.armmelt) {
      if (meltArmed !== sheetArm) { meltArmed = sheetArm; openArmSheet(sheetArm); return; }
      const name = WEAP[sheetArm].name, n = armMeltable(sheetArm), dust = armMelt(sheetArm);
      meltArmed = null;
      if (dust) toast(n + (n > 1 ? ' spare copies of ' : ' spare copy of ') + name
        + ' went to the pot for ' + fmt(dust) + ' Echo Dust.', 'good');
      openArmSheet(sheetArm); renderBar(); if (view === 'keep') renderKeep();
      save(); return;
    }
    if (t.dataset.armref) {
      const name = WEAP[sheetArm].name;
      if (armRefineUp(sheetArm)) {
        toast(name + ' is refined to ' + roman(armRefine(sheetArm)) + '. One spare copy went into it.', 'gold');
      }
      openArmSheet(sheetArm); renderBar(); if (view === 'keep') renderKeep();
      save(); return;
    }
    if (t.dataset.wvow) { state.wfocus = t.dataset.wvow; renderSummon(); save(); return; }
    if (t.dataset.filter) { rosterFilter = t.dataset.filter; renderKeep(); return; }
    if (t.dataset.char) { openSheet(t.dataset.char); return; }
    if (t.dataset.slot !== undefined) {
      const i = +t.dataset.slot, id = state.team[i];
      if (id) { state.team[i] = null; renderKeep(); renderBar(); reformVigil(); save();
                toast(BY_ID[id].name + ' stands down. The vigil reforms.'); }
      else { rosterFilter = 'owned'; renderKeep(); $('roster').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      return;
    }
    if (t.dataset.close) { $('sheet').hidden = true; return; }
    if (t.dataset.lv) {
      const n = t.dataset.lv === 'max' ? affordableLevels(sheetId) : 1;
      const got = levelUp(sheetId, n);
      if (got) { toast(BY_ID[sheetId].name + ' reaches level ' + state.owned[sheetId].level + '.', 'good'); }
      openSheet(sheetId); renderBar(); if (view === 'keep') renderKeep();
      save(); return;
    }
    if (t.dataset.team) {
      const id = t.dataset.team, at = state.team.indexOf(id);
      if (at >= 0) state.team[at] = null;
      else {
        /* Away is away. Without this they could be sent on an expedition and
           then stood in the line, drawing a wage in two places at once. */
        if (typeof expedAway === 'function' && expedAway(id)) {
          toast(BY_ID[id].name + ' is away. Wait for them, or send someone else.', 'bad');
          return;
        }
        const slot = state.team.indexOf(null);
        if (slot < 0) { toast('The vigil is full. Stand someone down first.', 'bad'); return; }
        state.team[slot] = id;
      }
      openSheet(id); renderBar(); renderKeep(); reformVigil(); save(); return;
    }
    if (t.dataset.up) {
      if (buyUpgrade(t.dataset.up)) {
        state.stats.ups = (state.stats.ups || 0) + 1;
        toast(UP[t.dataset.up].name + ' raised.', 'gold');
        renderObservatory(); renderBar(); renderWell();
        if (typeof renderDaily === 'function') renderDaily();
        save();
      }
      return;
    }
    if (t.dataset.forge) {
      const g = exchange(t.dataset.forge);
      if (!g) { toast('Not enough shards.', 'bad'); return; }
      newSince[g.id] = true;
      toast(g.fresh ? g.ch.name + ' joins the vigil.' : g.ch.name + ' — resonance ' + roman(g.res) + '.', 'gold');
      renderStore(); renderBar(); renderTabs(); save();
      return;
    }
    if (t.dataset.dupe) {
      const g = buyDupe(t.dataset.dupe);
      if (!g) { toast('Not enough shards.', 'bad'); return; }
      toast(g.ch.name + ' resonates to ' + roman(g.res) + '.', 'gold');
      renderStore(); renderBar(); renderKeep(); save();
      return;
    }
    if (t.dataset.arm) {
      const w = WEAP[t.dataset.arm];
      if (!buyWeapon(t.dataset.arm)) { toast('Not enough to pay for it.', 'bad'); return; }
      toast(w.name + ' forged. Assign it from the Keep.', 'gold');
      renderStore(); renderBar(); renderTabs(); save();
      return;
    }
    if (t.dataset.font) {
      const got = buyFont();
      if (got) { toast('The font pours ' + fmt(got.give) + ' gold.', 'gold');
                 renderStore(); renderBar(); save(); }
      return;
    }
    if (t.dataset.rite) {
      const r = RITE[t.dataset.rite];
      if (!buyRite(t.dataset.rite)) { toast('Not enough gems.', 'bad'); return; }
      toast(r.name + ' is in effect for ' + r.mins + ' minutes.', 'good');
      renderStore(); renderBar(); renderTabs(); save();
      return;
    }
    if (t.dataset.equip !== undefined) {
      const [cid, wid] = t.dataset.equip.split(':');
      if (!equipWeapon(cid, wid || null)) { toast('No spare copy of that armament.', 'bad'); return; }
      toast(wid ? BY_ID[cid].name + ' takes up the ' + WEAP[wid].name + '.'
                : BY_ID[cid].name + ' sets the armament down.');
      openSheet(cid); renderBar(); renderKeep(); renderVigilChrome(); save();
      return;
    }
  });

  $('skins').addEventListener('click', e => {
    const b = e.target.closest('button[data-skin]');
    if (b) setSkin(b.dataset.skin);
  });

  $('account').addEventListener('click', () => {
    if (!cloudPossible()) return;
    if (CLOUD.user) signOutCloud(); else openAuth('in');
  });
  $('auth-go').addEventListener('click', submitAuth);
  $('auth-cancel').addEventListener('click', () => { $('authbox').hidden = true; });
  $('auth-swap').addEventListener('click', () => {
    $('auth-mode').value = $('auth-mode').value === 'up' ? 'in' : 'up';
    $('auth-err').textContent = ''; paintAuth();
  });
  $('authbox').addEventListener('keydown', e => { if (e.key === 'Enter') submitAuth(); });
  $('pick-take-cloud').addEventListener('click', takeCloudSave);
  $('pick-keep-local').addEventListener('click', keepLocalSave);

  $('reveal-close').addEventListener('click', () => { $('reveal').hidden = true; });
  $('reveal-again').addEventListener('click', () => { $('reveal').hidden = true; doSummon(10); });
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') $('sheet').hidden = true; });
  $('reveal').addEventListener('click', e => { if (e.target.id === 'reveal') $('reveal').hidden = true; });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      $('sheet').hidden = true; $('reveal').hidden = true;
      $('welcome').hidden = true; $('authbox').hidden = true;
      $('menu').hidden = true; $('adminbox').hidden = true;
      if (!$('whatsnew').hidden && typeof closeWhatsNew === 'function') closeWhatsNew();
      if (!$('profile').hidden && typeof closeProfile === 'function') closeProfile();
      /* the save picker stays: it must be answered, and so does the ban
         notice, which is the one thing the player may not dismiss */
    }
  });

  $('pull-1').addEventListener('click', () => doSummon(1));
  $('pull-10').addEventListener('click', () => doSummon(10));

  $('advance').addEventListener('click', () => {
    state.advance = !state.advance; renderVigilChrome(); save();
  });
  /* closest(), not e.target.id: anything placed inside these buttons — an
     icon, a span — would otherwise swallow the click. */
  $('stagehead').addEventListener('click', e => {
    const b = e.target.closest('#stage-down, #stage-up');
    if (!b) return;
    if (b.id === 'stage-down' && state.stage > 1) state.stage--;
    else if (b.id === 'stage-up' && state.stage <= state.depth) state.stage++;
    else return;
    startBattle(state.stage); buildArena(); renderVigilChrome();
  });
  $('restart').addEventListener('click', () => { startBattle(state.stage); buildArena(); });
  /* The collapsed stage is a way back to the battle. Buttons inside it keep
     working, so only a tap on the strip itself counts. */
  $('stage').addEventListener('click', e => {
    if (view === 'vigil') return;
    if (e.target.closest('button')) return;
    show('vigil');
  });

  $('purse').addEventListener('click', () => {
    const open = $('purse').classList.toggle('open');
    $('purse').setAttribute('aria-expanded', open);
  });

  const closeMenu = () => { $('menu').hidden = true; $('menu-btn').focus(); };
  $('menu-btn').addEventListener('click', () => {
    renderObservatory();                 /* the record lives in here now */
    renderSaveWhen();
    $('menu').hidden = false;
    $('menu-close').focus();
  });
  $('menu-close').addEventListener('click', closeMenu);
  $('menu').addEventListener('click', e => { if (e.target.id === 'menu') closeMenu(); });

  addEventListener('resize', placeFeed);
  if (typeof wireAdmin === 'function') wireAdmin();
  wireHold();

  $('welcome-ok').addEventListener('click', () => { $('welcome').hidden = true; });
  $('wipe').addEventListener('click', () => {
    if ($('wipe').dataset.armed) { wipe(); location.reload(); return; }
    $('wipe').dataset.armed = '1';
    $('wipe').textContent = 'Really erase everything?';
    setTimeout(() => { delete $('wipe').dataset.armed; $('wipe').textContent = 'Erase this save'; }, 4000);
  });
}
