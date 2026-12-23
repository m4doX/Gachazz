/* Nightfold Vigil — interface.
   Reads from engine.js, writes the DOM. Four views on one deck. */

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let view = 'vigil';
let rosterFilter = 'all';
let sheetId = null;
let arenaBuilt = null;      /* the battle object whose DOM is on screen */
let newSince = {};          /* ids summoned this session, for the badge */

/* ------------------------------------------------------------------ chrome */

function toast(text, kind) {
  const d = document.createElement('div');
  d.className = 'toast ' + (kind || '');
  d.textContent = text;
  $('toasts').appendChild(d);
  setTimeout(() => d.remove(), 3200);
}

function renderBar() {
  const r = rates();
  $('purse').innerHTML = `
    <div class="chip star"><span class="glyph">⟡</span><span>
      <span class="k">Starlight</span>
      <span class="v num">${fmt(state.starlight)}<span class="rate">+${fmtRate(r.star)}/s</span></span></span></div>
    <div class="chip ember"><span class="glyph">✦</span><span>
      <span class="k">Ember</span>
      <span class="v num">${fmt(state.ember)}<span class="rate">+${fmtRate(r.ember)}/s</span></span></span></div>
    <div class="chip dust"><span class="glyph">◇</span><span>
      <span class="k">Echo dust</span><span class="v num">${fmt(state.dust)}</span></span></div>
    <div class="chip power"><span class="glyph">◈</span><span>
      <span class="k">Vigil power</span><span class="v num">${fmt(teamPower())}</span></span></div>`;
}

function renderTabs() {
  const canPull = state.starlight >= COST.one;
  const tabs = [
    ['vigil', 'Vigil', 'the field'],
    ['summon', 'Summon', 'the gate', canPull],
    ['keep', 'Keep', 'your roster'],
    ['observatory', 'Observatory', 'upgrades']
  ];
  $('tabs').innerHTML = tabs.map(([id, label, sub, dot]) =>
    `<button role="tab" aria-selected="${view === id}" data-tab="${id}">
       ${label}${dot ? '<span class="dot"></span>' : ''}<span class="n">${sub}</span></button>`).join('');
}

function show(id) {
  view = id;
  ['vigil', 'summon', 'keep', 'observatory'].forEach(v => { $('v-' + v).hidden = v !== id; });
  renderTabs();
  if (id === 'summon') renderSummon();
  if (id === 'keep') renderKeep();
  if (id === 'observatory') renderObservatory();
  if (id === 'vigil') renderVigilChrome();
}

/* ------------------------------------------------------------------- vigil */

function renderVigilChrome() {
  const s = state.stage, demand = F.stageDemand(s), power = teamPower();
  const ready = power >= demand * 0.78;
  $('stagehead').innerHTML = `
    <div>
      <div class="stage-id">${esc(zoneName(s))} · <em>Stage ${s}</em>
        ${isBossStage(s) ? '<span class="boss-flag">Warden</span>' : ''}</div>
      <div class="stage-sub">${state.depth ? 'Deepest held: stage ' + state.depth : 'Nothing held yet'} ·
        suggested power <span class="num">${fmt(demand)}</span>
        <span style="color:${ready ? 'var(--jade)' : 'var(--rose)'}">(you: ${fmt(power)})</span></div>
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
  const art = u.side === 'ally' ? portraitSVG(u.ch) : u.art;
  const el = ELEMENTS[u.element];
  return `<div class="unit ${u.side}" data-key="${u.key}">
      <div class="frame">${art}</div>
      <div class="pops"></div>
      <div class="nm">${esc(u.name)}</div>
      <div class="el" style="color:${el.hue}">${el.glyph} ${u.side === 'ally' ? ROLES[u.role].name : (u.boss ? 'Warden' : 'Foe')}</div>
      <div class="meter hpm"><i style="width:100%"></i></div>
      <div class="meter atbm"><i style="width:0%"></i></div>
      <div class="meter shieldm"><i style="width:0%"></i></div>
    </div>`;
}

function buildArena() {
  if (!battle) return;
  $('foes').innerHTML = battle.foes.map(unitMarkup).join('');
  $('allies').innerHTML = battle.allies.length
    ? battle.allies.map(unitMarkup).join('')
    : '<p style="color:var(--muted);font-size:13px;padding:18px">No one is standing watch. Put a character in your team from the Keep.</p>';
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
    node.querySelector('.hpm > i').style.width = (100 * Math.max(0, u.hp) / u.maxHp) + '%';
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
    b.innerHTML = '<div class="big">No vigil</div><div class="small">Assign characters in the Keep.</div>';
    return;
  }
  b.innerHTML = out.won
    ? `<div class="big">Stage ${out.stage} cleared</div>
       <div class="small">+${fmt(out.star)} ⟡ &nbsp; +${fmt(out.ember)} ✦${out.firstClear ? ' &nbsp;· first clear bonus' : ''}</div>`
    : `<div class="big">The vigil falls</div>
       <div class="small">Falling back to stage ${out.next}. Level up, or push the Observatory.</div>`;
  if (out.firstClear) toast('Stage ' + out.stage + ' held. Idle income is up.', 'gold');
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

  $('vow').innerHTML = POOL[5].map(id => {
    const c = BY_ID[id];
    return `<button data-vow="${id}" aria-pressed="${state.focus === id}" title="${esc(c.epithet)}">
      ${portraitSVG(c)}<div class="nm">${esc(c.name)}</div></button>`;
  }).join('');

  $('pityline').innerHTML = `
    <span>Pulls since a ★5: <b class="num">${state.pity5}</b></span>
    <span class="${warm ? 'warm' : ''}">${warm ? 'The gate is warm — ' : ''}Guaranteed within <b class="num">${toPity}</b></span>
    <span>Next ★5: <b>${state.guaranteed ? 'your vow, certain' : '50/50 for your vow'}</b></span>
    <span>Total summons: <b class="num">${state.stats.pulls}</b></span>`;

  $('pull-1').disabled = !one;
  $('pull-10').disabled = !ten;
  $('pull-1').innerHTML = `Summon once<span class="sub">${COST.one} ⟡</span>`;
  $('pull-10').innerHTML = `Summon ten<span class="sub">${COST.ten} ⟡ · one ★4 or better guaranteed</span>`;

  const forgeable = CHARACTERS.filter(c => c.rarity >= 4);
  $('forge-list').innerHTML = forgeable.map(c => {
    const price = EXCHANGE[c.rarity];
    return `<button class="btn quiet" data-forge="${c.id}" ${state.dust < price ? 'disabled' : ''}>
      ${esc(c.name)} <span style="color:var(--lilac)">${price} ◇</span></button>`;
  }).join('');
  $('forge-note').textContent = state.dust
    ? `You hold ${fmt(state.dust)} echo dust. Duplicates past resonance VI become dust.`
    : 'Duplicates raise resonance. Past resonance VI they melt into echo dust, which buys anyone here outright.';
}

function doSummon(n) {
  const res = summon(n);
  if (!res) { toast('Not enough starlight.', 'bad'); return; }
  res.forEach(r => { if (r.fresh) newSince[r.id] = true; });
  const best = Math.max.apply(null, res.map(r => r.rarity));
  if (best === 5) {
    const f = document.createElement('div');
    f.className = 'flare';
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 950);
  }
  $('reveal-sheet').innerHTML = res.map((r, i) => {
    const c = r.ch;
    return `<div class="card r${r.rarity}" style="animation-delay:${i * 90}ms">
      ${portraitSVG(c)}
      <div class="tag">
        <span class="pip">${RARITY[r.rarity].stars}</span>
        <span class="nm">${esc(c.name)}</span>
        <span class="flag">${r.fresh ? 'new' : r.res ? 'resonance ' + roman(r.res) : '+' + r.dust + ' ◇'}</span>
      </div></div>`;
  }).join('');
  $('reveal-hdr').textContent = best === 5
    ? 'The gate opens wide'
    : best === 4 ? 'Someone answers' : 'The gate murmurs';
  $('reveal').hidden = false;
  renderBar(); renderSummon(); renderTabs();
  save();
}

function roman(n) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI'][n] || n; }

/* -------------------------------------------------------------------- keep */

function cardMarkup(id, owned) {
  const c = BY_ID[id], o = state.owned[id];
  const inTeam = state.team.indexOf(id) >= 0;
  return `<button class="rc ${owned ? 'own-' + c.rarity : 'locked'}" data-char="${id}">
    <span class="stars">${RARITY[c.rarity].stars}</span>
    ${owned && o.res ? `<span class="res">R${roman(o.res)}</span>` : ''}
    ${portraitSVG(c)}
    ${inTeam ? '<span class="inteam">VIGIL</span>' : ''}
    <span class="meta">
      <span class="nm">${esc(c.name)}</span>
      <span class="ep">${esc(c.epithet)}</span>
      <span class="row">
        <span style="color:${ELEMENTS[c.element].hue}">${ELEMENTS[c.element].glyph} ${ROLES[c.role].name}</span>
        <span class="lv num">${owned ? 'Lv ' + o.level : '—'}</span>
      </span>
    </span></button>`;
}

function renderKeep() {
  $('team').innerHTML = [0, 1, 2, 3].map(i => {
    const id = state.team[i];
    if (!id) return `<button class="slot" data-slot="${i}"><span class="empty">Empty post<br>tap to fill</span></button>`;
    const c = BY_ID[id];
    return `<button class="slot filled" data-slot="${i}" style="border-color:${ELEMENTS[c.element].hue}66">
      ${portraitSVG(c)}<div class="nm">${esc(c.name)} · ${fmt(unitPower(id))}</div></button>`;
  }).join('');

  const owned = Object.keys(state.owned);
  let list = CHARACTERS.slice();
  if (rosterFilter === 'owned') list = list.filter(c => state.owned[c.id]);
  else if (rosterFilter === 'missing') list = list.filter(c => !state.owned[c.id]);
  else if (ELEMENTS[rosterFilter]) list = list.filter(c => c.element === rosterFilter);
  list.sort((a, b) => (!!state.owned[b.id] - !!state.owned[a.id]) || (b.rarity - a.rarity)
    || (unitPower(b.id) - unitPower(a.id)) || a.name.localeCompare(b.name));

  $('roster').innerHTML = list.map(c => cardMarkup(c.id, !!state.owned[c.id])).join('');
  $('keep-count').textContent = owned.length + ' of ' + CHARACTERS.length + ' found';

  $('filters').innerHTML = [['all', 'Everyone'], ['owned', 'Found'], ['missing', 'Unfound']]
    .concat(Object.keys(ELEMENTS).map(k => [k, ELEMENTS[k].name]))
    .map(([k, label]) => `<button data-filter="${k}" aria-pressed="${rosterFilter === k}">${label}</button>`).join('');
}

function openSheet(id) {
  sheetId = id;
  const c = BY_ID[id], o = state.owned[id], el = ELEMENTS[c.element];
  const box = $('sheetbox');

  if (!o) {
    box.innerHTML = `
      <div class="top"><div class="art">${portraitSVG(c)}</div>
        <div><h3>${esc(c.name)}</h3><div class="ep">${esc(c.epithet)} · ${RARITY[c.rarity].stars}</div>
        <div class="tags">
          <span class="tag-el" style="color:${el.hue};border-color:${el.hue}66">${el.glyph} ${el.name}</span>
          <span class="tag-el" style="color:var(--muted);border-color:var(--line)">${ROLES[c.role].mark} ${ROLES[c.role].name}</span>
        </div>
        <div class="line">Not yet found. ${c.rarity >= 4 ? EXCHANGE[c.rarity] + ' echo dust buys them outright at the Starforge.' : 'They turn up often at the gate.'}</div></div>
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
      <div class="art">${portraitSVG(c)}</div>
      <div style="min-width:0">
        <h3>${esc(c.name)}</h3>
        <div class="ep">${esc(c.epithet)} · ${RARITY[c.rarity].stars}</div>
        <div class="tags">
          <span class="tag-el" style="color:${el.hue};border-color:${el.hue}66">${el.glyph} ${el.name}</span>
          <span class="tag-el" style="color:var(--muted);border-color:var(--line)">${ROLES[c.role].mark} ${ROLES[c.role].name}</span>
        </div>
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
      <div class="sn">${esc(c.skill.name)} <span style="color:var(--muted);font-size:11.5px">· every ${c.skill.cd} turns</span></div>
      <div class="sd">${esc(c.skill.text)}</div>
    </div>
    <div class="acts">
      <button class="btn gold" data-lv="1" ${maxed || state.ember < cost ? 'disabled' : ''}>
        Level up<span class="sub">${maxed ? 'at cap' : fmt(cost) + ' ✦'}</span></button>
      <button class="btn" data-lv="max" ${afford < 1 ? 'disabled' : ''}>
        Level ×${afford}<span class="sub">spend what you have</span></button>
      <button class="btn ${inTeam ? 'on' : ''}" data-team="${id}">${inTeam ? 'Stand down' : 'Add to vigil'}</button>
      <button class="btn quiet" data-close="1">Close</button>
    </div>`;
  $('sheet').hidden = false;
}

/* ------------------------------------------------------------- observatory */

function renderObservatory() {
  $('ups').innerHTML = UPGRADES.map(u => {
    const lv = state.up[u.id], maxed = lv >= u.max, cost = F.upgradeCost(u, lv);
    return `<div class="up">
      <div>
        <h3>${u.name} <span class="lv">${maxed ? 'COMPLETE' : 'LEVEL ' + lv}</span></h3>
        <p>${u.text}</p>
        <p style="color:var(--jade)">Now: +${Math.round(u.per * lv * 100)}%</p>
        <div class="bar"><i style="width:${100 * lv / u.max}%"></i></div>
      </div>
      <button class="btn ${state.ember >= cost && !maxed ? 'gold' : ''}" data-up="${u.id}"
        ${maxed || state.ember < cost ? 'disabled' : ''}>
        ${maxed ? 'Done' : 'Raise'}<span class="sub">${maxed ? '' : fmt(cost) + ' ✦'}</span></button>
    </div>`;
  }).join('');

  const st = state.stats;
  $('stats-list').innerHTML = [
    ['Deepest stage', state.depth || 0],
    ['Stages cleared', st.clears],
    ['Summons spent', st.pulls],
    ['★5 found', st.five],
    ['Characters found', Object.keys(state.owned).length + ' / ' + CHARACTERS.length],
    ['Well taps', st.taps]
  ].map(([k, v]) => `<div class="stat-tile"><div class="k">${k}</div><div class="v num">${v}</div></div>`).join('');
}

/* ------------------------------------------------------------------ events */

function wire() {
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-tab],[data-vow],[data-char],[data-slot],[data-filter],[data-up],[data-forge],[data-lv],[data-team],[data-close]');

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
    if (t.dataset.vow) { state.focus = t.dataset.vow; renderSummon(); save(); return; }
    if (t.dataset.filter) { rosterFilter = t.dataset.filter; renderKeep(); return; }
    if (t.dataset.char) { openSheet(t.dataset.char); return; }
    if (t.dataset.slot !== undefined) {
      const i = +t.dataset.slot, id = state.team[i];
      if (id) { state.team[i] = null; renderKeep(); renderBar(); save(); toast(BY_ID[id].name + ' stands down.'); }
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
        const slot = state.team.indexOf(null);
        if (slot < 0) { toast('The vigil is full. Stand someone down first.', 'bad'); return; }
        state.team[slot] = id;
      }
      openSheet(id); renderBar(); renderKeep(); renderVigilChrome(); save(); return;
    }
    if (t.dataset.up) {
      if (buyUpgrade(t.dataset.up)) { toast(UP[t.dataset.up].name + ' raised.', 'gold'); renderObservatory(); renderBar(); renderWell(); save(); }
      return;
    }
    if (t.dataset.forge) {
      const g = exchange(t.dataset.forge);
      if (!g) { toast('Not enough echo dust.', 'bad'); return; }
      newSince[g.id] = true;
      toast(g.fresh ? g.ch.name + ' joins the vigil.' : g.ch.name + ' — resonance ' + roman(g.res) + '.', 'gold');
      renderSummon(); renderBar(); save();
      return;
    }
  });

  $('reveal-close').addEventListener('click', () => { $('reveal').hidden = true; });
  $('reveal-again').addEventListener('click', () => { $('reveal').hidden = true; doSummon(10); });
  $('sheet').addEventListener('click', e => { if (e.target.id === 'sheet') $('sheet').hidden = true; });
  $('reveal').addEventListener('click', e => { if (e.target.id === 'reveal') $('reveal').hidden = true; });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { $('sheet').hidden = true; $('reveal').hidden = true; $('welcome').hidden = true; }
  });

  $('pull-1').addEventListener('click', () => doSummon(1));
  $('pull-10').addEventListener('click', () => doSummon(10));

  $('advance').addEventListener('click', () => {
    state.advance = !state.advance; renderVigilChrome(); save();
  });
  $('stagehead').addEventListener('click', e => {
    if (e.target.id === 'stage-down' && state.stage > 1) { state.stage--; startBattle(state.stage); buildArena(); renderVigilChrome(); }
    if (e.target.id === 'stage-up' && state.stage <= state.depth) { state.stage++; startBattle(state.stage); buildArena(); renderVigilChrome(); }
  });
  $('restart').addEventListener('click', () => { startBattle(state.stage); buildArena(); });
  $('welcome-ok').addEventListener('click', () => { $('welcome').hidden = true; });
  $('wipe').addEventListener('click', () => {
    if ($('wipe').dataset.armed) { wipe(); location.reload(); return; }
    $('wipe').dataset.armed = '1';
    $('wipe').textContent = 'Really erase everything?';
    setTimeout(() => { delete $('wipe').dataset.armed; $('wipe').textContent = 'Erase this save'; }, 4000);
  });
}
