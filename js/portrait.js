/* portrait.js — every character, foe and weapon in the game is drawn here as
   SVG from a handful of numbers. Nothing is loaded from disk or the network.

   Canvas is 120 x 150. The landmarks every piece is built around:
     crown 20 · hairline 36 · brow 58 · eyes 73 · nose 87 · mouth 95
     chin 106 · neck 106-117 · shoulders 117

   A character's look is five values: two hair colours, an eye colour, a skin
   tone, a hairstyle and a crest. Everything else is shared, so adding a
   character is five numbers rather than a new drawing. */

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v =>
    Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}

/* A lock framing the cheek: long, narrow, tapering to a soft point. */
function sideLock(xTop, yTop, xTip, yTip, w, hook) {
  return `M${xTop},${yTop} C${xTop - w * 0.3},${yTop + (yTip - yTop) * 0.45}`
       + ` ${xTip - hook},${yTip - 14} ${xTip},${yTip}`
       + ` C${xTip + hook * 0.4},${yTip - 16} ${xTop + w},${yTop + (yTip - yTop) * 0.5} ${xTop + w},${yTop} Z`;
}

/* The face: a soft oval narrowing to a small rounded chin. */
const FACE = 'M60,25 C75,25 85,35 86,50 C87,63 85,74 81,85 C77,96 70,106 60,107'
           + ' C50,106 43,96 39,85 C35,74 33,63 34,50 C35,35 45,25 60,25 Z';

/* Fringes are ONE solid mass with a softly scalloped lower edge. Drawing
   separate strands with gaps between them shows forehead through the gaps and
   reads as a row of teeth — that is what made the first portraits look choppy. */
const FRINGE = {
  straight: 'M25,52 C25,28 40,18 60,18 C80,18 95,28 95,54'
          + ' C93,60 90,64 87,66 C85,58 83,55 80,53 C78,61 74,66 69,68'
          + ' C67,60 64,56 61,54 C59,62 55,67 50,68 C48,60 45,56 42,54'
          + ' C39,61 35,65 31,66 C28,62 26,57 25,52 Z',
  swept:    'M25,52 C25,28 40,18 60,18 C80,18 95,28 95,54'
          + ' C93,61 89,65 85,67 C84,58 81,54 77,52 C74,61 68,67 60,70'
          + ' C57,63 54,58 51,55 C46,62 37,67 29,66 C27,61 25,56 25,52 Z',
  parted:   'M25,52 C25,28 40,18 60,18 C80,18 95,28 95,54'
          + ' C93,61 89,65 85,67 C84,58 80,51 74,48 C70,55 67,62 65,69'
          + ' C63,60 61,52 60,45 C59,52 57,60 55,69 C53,62 50,55 46,48'
          + ' C40,51 36,58 35,67 C31,65 27,58 25,52 Z'
};

/* Hairstyles. `behind` sits back of the head, `front` is drawn last so buns and
   ties read on top. `fringe` names a shape from the table above. */
const HAIR = {
  long: {
    fringe: 'straight',
    behind: 'M60,16 C86,16 97,34 97,58 C97,86 93,112 90,136 L30,136 C27,112 23,86 23,58 C23,34 34,16 60,16 Z',
    sides: [[33,38,27,106,7,4], [81,38,91,106,7,-4]]
  },
  twintails: {
    fringe: 'parted',
    behind: 'M60,17 C82,17 93,33 93,55 C93,74 90,88 88,98 L32,98 C30,88 27,74 27,55 C27,33 38,17 60,17 Z',
    sides: [[34,40,29,90,6,4], [80,40,91,90,6,-4]],
    tails: L => `
      <path d="M26,44 C8,50 1,78 7,108 C11,128 21,138 30,133 C21,119 18,90 25,66 Z" fill="url(#h${L.k})"/>
      <path d="M94,44 C112,50 119,78 113,108 C109,128 99,138 90,133 C99,119 102,90 95,66 Z" fill="url(#h${L.k})"/>
      <path d="M26,44 C14,52 10,74 13,96" fill="none" stroke="#fff" stroke-width="2" opacity=".2"/>
      <path d="M94,44 C106,52 110,74 107,96" fill="none" stroke="#fff" stroke-width="2" opacity=".2"/>`,
    front: L => `
      <ellipse cx="27" cy="45" rx="8" ry="5.5" fill="${shade(L.el,0.25)}" opacity=".9"/>
      <ellipse cx="93" cy="45" rx="8" ry="5.5" fill="${shade(L.el,0.25)}" opacity=".9"/>`
  },
  hime: {
    fringe: 'straight',
    behind: 'M60,16 C86,16 96,34 96,58 C96,88 93,114 91,138 L29,138 C27,114 24,88 24,58 C24,34 34,16 60,16 Z',
    sides: [[31,36,25,90,9,3], [80,36,95,90,9,-3]]
  },
  bob: {
    fringe: 'straight',
    behind: 'M60,18 C84,18 94,34 94,56 C94,74 91,86 88,96 C84,103 76,101 72,95 L48,95 C44,101 36,103 32,96 C29,86 26,74 26,56 C26,34 36,18 60,18 Z',
    sides: [[33,40,30,88,8,5], [79,40,90,88,8,-5]]
  },
  ponytail: {
    fringe: 'swept',
    behind: 'M60,17 C83,17 94,34 94,56 C94,72 92,84 90,94 L30,94 C28,84 26,72 26,56 C26,34 37,17 60,17 Z',
    sides: [[34,40,31,82,6,4], [80,40,89,84,6,-4]],
    tails: L => `
      <path d="M92,38 C112,44 120,70 116,100 C113,122 103,136 93,138 C103,120 107,92 99,68 C96,54 94,44 92,38 Z" fill="url(#h${L.k})"/>
      <path d="M94,42 C108,54 110,80 105,104" fill="none" stroke="#fff" stroke-width="2.2" opacity=".2"/>`,
    front: L => `<ellipse cx="91" cy="40" rx="9" ry="6" fill="${shade(L.el,0.25)}" opacity=".9"/>`
  },
  braid: {
    fringe: 'parted',
    behind: 'M60,17 C84,17 95,34 95,57 C95,78 92,94 90,104 L30,104 C28,94 25,78 25,57 C25,34 36,17 60,17 Z',
    sides: [[33,40,29,92,6,4], [81,40,90,90,6,-4]],
    front: L => [0,1,2,3].map(i =>
      `<ellipse cx="${94 + i * 2}" cy="${100 + i * 12}" rx="${9 - i * 0.9}" ry="${8 - i * 0.6}"
         fill="url(#h${L.k})" stroke="${shade(L.h2,-0.25)}" stroke-width=".8"/>`).join('')
      + `<ellipse cx="94" cy="96" rx="7" ry="4.5" fill="${shade(L.el,0.25)}" opacity=".9"/>`
  },
  short: {
    fringe: 'swept',
    behind: 'M60,18 C82,18 92,34 92,55 C92,68 90,78 88,88 L32,88 C30,78 28,68 28,55 C28,34 38,18 60,18 Z',
    sides: [[34,40,28,74,7,6], [79,40,92,74,7,-6]]
  },
  buns: {
    fringe: 'parted',
    behind: 'M60,18 C82,18 93,34 93,56 C93,72 91,84 89,94 L31,94 C29,84 27,72 27,56 C27,34 38,18 60,18 Z',
    sides: [[34,40,30,80,6,5], [80,40,90,80,6,-5]],
    front: L => `
      <circle cx="24" cy="30" r="14" fill="url(#h${L.k})"/>
      <circle cx="96" cy="30" r="14" fill="url(#h${L.k})"/>
      <path d="M16,24 C18,18 24,16 29,18" fill="none" stroke="#fff" stroke-width="2.4" opacity=".28"/>
      <path d="M104,24 C102,18 96,16 91,18" fill="none" stroke="#fff" stroke-width="2.4" opacity=".28"/>
      <circle cx="24" cy="30" r="14" fill="none" stroke="${shade(L.el,0.3)}" stroke-width="1.6" opacity=".55"/>
      <circle cx="96" cy="30" r="14" fill="none" stroke="${shade(L.el,0.3)}" stroke-width="1.6" opacity=".55"/>`
  }
};

/* Crests: the one piece of silhouette that tells characters apart at a glance. */
function crestBehind(kind, L) {
  if (kind === 'halo') return `<ellipse cx="60" cy="11" rx="21" ry="5" fill="none"
      stroke="${shade(L.el,0.5)}" stroke-width="2.8" opacity=".9"/>`;
  if (kind === 'horns') return `<path d="M33,30 C23,20 21,8 27,2 C34,9 38,19 40,27 Z" fill="${shade(L.h2,-0.3)}"/>
      <path d="M87,30 C97,20 99,8 93,2 C86,9 82,19 80,27 Z" fill="${shade(L.h2,-0.3)}"/>`;
  return '';
}
function crestFront(kind, L) {
  if (kind === 'ears') return `
    <path d="M29,32 C25,17 29,6 36,5 C43,12 47,23 48,31 Z" fill="${L.h2}"/>
    <path d="M33,27 C31,18 33,12 37,11 C41,16 43,22 44,29 Z" fill="${shade(L.skin,-0.05)}" opacity=".9"/>
    <path d="M91,32 C95,17 91,6 84,5 C77,12 73,23 72,31 Z" fill="${L.h2}"/>
    <path d="M87,27 C89,18 87,12 83,11 C79,16 77,22 76,29 Z" fill="${shade(L.skin,-0.05)}" opacity=".9"/>`;
  if (kind === 'ribbon') return `
    <path d="M76,22 C87,13 98,16 98,25 C98,34 87,33 76,27 Z" fill="${shade(L.el,0.22)}"/>
    <path d="M76,24 C67,16 57,19 57,27 C57,36 67,34 76,29 Z" fill="${shade(L.el,0.34)}"/>
    <circle cx="76" cy="25" r="4.4" fill="${shade(L.el,0.55)}"/>`;
  if (kind === 'flower') return `
    ${[0,1,2,3,4].map(i => `<ellipse cx="28" cy="22" rx="5.4" ry="3.8"
        fill="${shade(L.el,0.45)}" transform="rotate(${i * 72} 28 22)"/>`).join('')}
    <circle cx="28" cy="22" r="3.4" fill="#ffe9a8"/>`;
  if (kind === 'goggles') return `
    <path d="M24,26 L96,26" stroke="${shade(L.h2,-0.35)}" stroke-width="4.5" fill="none"/>
    <circle cx="41" cy="26" r="11" fill="${shade(L.el,0.3)}" opacity=".7"
      stroke="${shade(L.h2,-0.4)}" stroke-width="3.2"/>
    <circle cx="79" cy="26" r="11" fill="${shade(L.el,0.3)}" opacity=".7"
      stroke="${shade(L.h2,-0.4)}" stroke-width="3.2"/>
    <ellipse cx="37" cy="21" rx="4" ry="2.6" fill="#fff" opacity=".55"/>`;
  return '';
}

/* Expressions. Each role carries itself a little differently. */
const MOUTH = {
  striker:  '<path d="M55,94 C57,99 63,99 65,94 C62,96.5 58,96.5 55,94 Z" fill="#c05068"/>',
  arcanist: '<path d="M56,95 C58,97.5 62,97.5 64,94.5" fill="none" stroke="#b25068" stroke-width="1.5" stroke-linecap="round"/>',
  mender:   '<path d="M55,94 C58,98 62,98 65,94" fill="none" stroke="#b85a70" stroke-width="1.6" stroke-linecap="round"/>',
  guard:    '<path d="M56,95.5 L64,95.5" fill="none" stroke="#a85568" stroke-width="1.6" stroke-linecap="round"/>'
};
const BROW = { striker: -1.5, arcanist: 0, mender: 1.5, guard: -2.5 };

/* One eye, drawn on the left then mirrored, so the face stays symmetric. */
function eyeGroup(L) {
  const cx = 46;
  return `
  <ellipse cx="${cx}" cy="73" rx="10.5" ry="12" fill="${shade(L.skin,-0.3)}" opacity=".16"/>
  <path d="M${cx-10},73 C${cx-9.6},65 ${cx-4.5},61.5 ${cx},61.5 C${cx+4.5},61.5 ${cx+9.6},65 ${cx+10},73
           C${cx+10},81 ${cx+5},85.5 ${cx},85.5 C${cx-5},85.5 ${cx-10},81 ${cx-10},73 Z" fill="#fffbfd"/>
  <ellipse cx="${cx}" cy="74" rx="8.4" ry="10.6" fill="url(#i${L.k})"/>
  <ellipse cx="${cx}" cy="77.5" rx="5.4" ry="5.8" fill="${shade(L.eye,0.6)}" opacity=".7"/>
  <ellipse cx="${cx}" cy="74.5" rx="3.2" ry="5.2" fill="#1b1028"/>
  <ellipse cx="${cx-3.2}" cy="67.8" rx="3.6" ry="2.9" fill="#fff"/>
  <circle cx="${cx+3.4}" cy="79.5" r="1.7" fill="#fff" opacity=".9"/>
  <circle cx="${cx+1}" cy="71" r=".9" fill="#fff" opacity=".7"/>
  <path d="M${cx-11},70 C${cx-9},60.5 ${cx-3},58 ${cx+1},58.4 C${cx+6},59 ${cx+10.5},62.5 ${cx+12},67.5
           C${cx+9},62.5 ${cx+4},60.8 ${cx},61 C${cx-4},61.2 ${cx-8},64 ${cx-11},70 Z" fill="#2b1c38"/>
  <path d="M${cx+12},67.5 L${cx+16.5},64 L${cx+13.5},70 Z" fill="#2b1c38"/>
  <path d="M${cx-6},84 C${cx-2},86 ${cx+3},85.5 ${cx+6},83.5" fill="none"
        stroke="${shade(L.skin,-0.35)}" stroke-width=".9" stroke-linecap="round" opacity=".45"/>`;
}

/* Real artwork beats anything drawn in code. `art(ch)` lays a painted portrait
   over the generated one: drop a file at img/<id>.png and it takes over. The
   SVG stays underneath, so a character with no art still has a face and the
   game never shows a broken image. */
function art(ch) {
  const ext = ART[ch.id];
  if (!ext) return portraitSVG(ch);          /* undrawn: the generated face stands alone */
  return `<div class="art-wrap painted">${portraitSVG(ch)}` +
         `<div class="art-paint" style="background-image:url(img/${ch.id}.${ext})"></div></div>`;
}

/* Every portrait defines its own gradients and clip path, and an id may only
   appear once in a document. Keying them to the character id looked fine until
   a ten-pull showed the same character twice: the duplicate ids collided and
   every gradient fill fell back to black. The counter makes each drawing's ids
   unique, however many copies of a character are on screen at once. */
let portraitSeq = 0;

function portraitSVG(ch) {
  const L = Object.assign({}, ch.look);
  L.k = ch.id + '_' + (++portraitSeq);
  L.el = (ELEMENTS[ch.element] || {}).hue || '#9a8cf0';
  const H = HAIR[L.hair] || HAIR.long;
  const lift = BROW[ch.role] || 0;
  const deep = shade(L.skin, -0.3);
  const star = (x, y, r, o) => `<path d="M${x},${y-r} L${x+r*0.3},${y-r*0.3} L${x+r},${y}
    L${x+r*0.3},${y+r*0.3} L${x},${y+r} L${x-r*0.3},${y+r*0.3} L${x-r},${y}
    L${x-r*0.3},${y-r*0.3} Z" fill="#fff" opacity="${o}"/>`;

  return `<svg viewBox="0 0 120 150" class="pt" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="h${L.k}" x1=".2" y1="0" x2=".8" y2="1">
      <stop offset="0" stop-color="${shade(L.h1,0.32)}"/>
      <stop offset=".45" stop-color="${L.h1}"/>
      <stop offset="1" stop-color="${L.h2}"/>
    </linearGradient>
    <linearGradient id="s${L.k}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${shade(L.skin,0.12)}"/>
      <stop offset="1" stop-color="${shade(L.skin,-0.14)}"/>
    </linearGradient>
    <linearGradient id="i${L.k}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${shade(L.eye,-0.62)}"/>
      <stop offset=".5" stop-color="${L.eye}"/>
      <stop offset="1" stop-color="${shade(L.eye,0.6)}"/>
    </linearGradient>
    <radialGradient id="b${L.k}" cx=".5" cy=".34" r=".8">
      <stop offset="0" stop-color="${shade(L.el,-0.52)}"/>
      <stop offset=".6" stop-color="#12131f"/>
      <stop offset="1" stop-color="#0a0b14"/>
    </radialGradient>
    <linearGradient id="c${L.k}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${shade(L.el,-0.6)}"/>
      <stop offset="1" stop-color="#15161f"/>
    </linearGradient>
    <clipPath id="f${L.k}"><path d="${FACE}"/></clipPath>
  </defs>

  <rect width="120" height="150" fill="url(#b${L.k})"/>
  <circle cx="60" cy="64" r="43" fill="none" stroke="${shade(L.el,0.4)}" stroke-width=".6" opacity=".2"/>
  <circle cx="60" cy="64" r="53" fill="none" stroke="${shade(L.el,0.4)}" stroke-width=".5" opacity=".11"/>
  ${crestBehind(L.crest, L)}
  ${H.tails ? H.tails(L) : ''}
  <path d="${H.behind}" fill="url(#h${L.k})"/>

  <path d="M10,150 C13,131 28,120 45,116 L75,116 C92,120 107,131 110,150 Z" fill="url(#c${L.k})"/>
  <path d="M45,116 L60,133 L75,116 C71,127 66,133 60,135 C54,133 49,127 45,116 Z"
        fill="${shade(L.skin,-0.08)}"/>
  <path d="M43,117 C49,130 54,137 60,139 C66,137 71,130 77,117" fill="none"
        stroke="${shade(L.el,0.5)}" stroke-width="1.7" opacity=".8"/>
  <path d="M30,124 L24,150 M90,124 L96,150" stroke="${shade(L.el,0.4)}"
        stroke-width="1.2" opacity=".35" fill="none"/>

  <path d="M53,99 C53,109 51,113 48,117 L72,117 C69,113 67,109 67,99 Z" fill="url(#s${L.k})"/>
  <path d="M53,99 C53,106 56,110 60,110 C64,110 67,106 67,99 Z" fill="${deep}" opacity=".32"/>

  <path d="${FACE}" fill="url(#s${L.k})"/>
  <g clip-path="url(#f${L.k})">
    <path d="M30,22 L90,22 L90,48 C76,40 44,40 30,48 Z" fill="${deep}" opacity=".2"/>
    <ellipse cx="41" cy="84" rx="8.5" ry="5" fill="#f2869a" opacity=".32"/>
    <ellipse cx="79" cy="84" rx="8.5" ry="5" fill="#f2869a" opacity=".32"/>
    <path d="M86,50 C87,66 84,80 79,90 L92,90 L92,40 Z" fill="${deep}" opacity=".12"/>
  </g>

  <path d="M57.5,84 C56,88.5 57,90 59.5,90" fill="none" stroke="${deep}"
        stroke-width="1.1" stroke-linecap="round" opacity=".5"/>
  ${eyeGroup(L)}
  <g transform="translate(120,0) scale(-1,1)">${eyeGroup(L)}</g>
  ${MOUTH[ch.role] || MOUTH.mender}
  <path d="M38,${57+lift} C43,${53+lift} 50,${53.5+lift} 54,${55.5+lift}" fill="none"
        stroke="${shade(L.h2,0.25)}" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>
  <path d="M82,${57+lift} C77,${53+lift} 70,${53.5+lift} 66,${55.5+lift}" fill="none"
        stroke="${shade(L.h2,0.25)}" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>

  ${(H.sides || []).map(s => `<path d="${sideLock.apply(null, s)}" fill="url(#h${L.k})"/>`).join('')}
  <path d="${FRINGE[H.fringe] || FRINGE.straight}" fill="url(#h${L.k})"/>
  <path d="M34,30 C45,22 75,22 86,30 C75,26 45,26 34,30 Z" fill="#fff" opacity=".26"/>
  <path d="M27,46 C30,31 41,23 60,22" fill="none" stroke="${shade(L.el,0.6)}"
        stroke-width="1.3" opacity=".4"/>
  <path d="M56,26 C52,14 59,4 70,5 C62,9 59,16 61,27 Z" fill="url(#h${L.k})"/>
  ${H.front ? H.front(L) : ''}

  ${crestFront(L.crest, L)}

  ${ch.rarity >= 5 ? star(18, 34, 4, .7) + star(103, 50, 3.4, .55) + star(95, 22, 2.6, .45) : ''}
  ${ch.rarity === 4 ? star(102, 38, 3, .42) : ''}
</svg>`;
}

/* ------------------------------------------------------------- weapons */

function weaponSVG(kind, rarity) {
  const tone = { 3: '#9fb0c8', 4: '#a99af2', 5: '#f0c070' }[rarity] || '#9fb0c8';
  const dark = shade(tone, -0.45);
  const body = {
    sword: `<path d="M30,8 L36,14 L18,46 L14,42 Z" fill="${tone}"/>
            <path d="M14,42 L18,46 L10,54 L8,50 Z" fill="${dark}"/>
            <path d="M28,6 L38,16" stroke="${dark}" stroke-width="4" stroke-linecap="round"/>`,
    greatsword: `<path d="M30,4 L40,14 L18,48 L10,40 Z" fill="${tone}"/>
            <path d="M24,2 L42,20" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>
            <path d="M10,40 L18,48 L8,56 L4,50 Z" fill="${dark}"/>`,
    shield: `<path d="M24,6 C34,10 40,10 44,8 C44,30 38,44 24,52 C10,44 4,30 4,8 C8,10 14,10 24,6 Z" fill="${tone}"/>
            <path d="M24,14 C30,16 34,16 36,15 C36,30 32,38 24,43 C16,38 12,30 12,15 C14,16 18,16 24,14 Z" fill="${dark}" opacity=".55"/>`,
    staff: `<path d="M24,14 L24,54" stroke="${dark}" stroke-width="4" stroke-linecap="round"/>
            <circle cx="24" cy="12" r="9" fill="none" stroke="${tone}" stroke-width="3"/>
            <circle cx="24" cy="12" r="4" fill="${tone}"/>`,
    needle: `<path d="M26,4 L30,8 L12,50 L8,46 Z" fill="${tone}"/>
            <circle cx="28" cy="6" r="4" fill="${dark}"/>`
  }[kind] || '';
  return `<svg viewBox="0 0 48 60" class="wp" xmlns="http://www.w3.org/2000/svg">
    <circle cx="24" cy="30" r="22" fill="${tone}" opacity=".07"/>${body}</svg>`;
}

/* --------------------------------------------------------------- foes */

function foeSVG(shape, element, big) {
  const el = ELEMENTS[element] || { hue: '#9a8cf0', soft: '#cfc6ff', deep: '#2a2250' };
  const k = (shape + element).replace(/[^a-z]/g, '') + (++portraitSeq);
  const eyes = `<ellipse cx="46" cy="56" rx="5" ry="${big ? 7 : 6}" fill="#fff" opacity=".95"/>
    <ellipse cx="74" cy="56" rx="5" ry="${big ? 7 : 6}" fill="#fff" opacity=".95"/>
    <ellipse cx="46" cy="57" rx="2.4" ry="3.6" fill="#140d22"/>
    <ellipse cx="74" cy="57" rx="2.4" ry="3.6" fill="#140d22"/>`;
  const forms = {
    wisp: `<circle cx="60" cy="58" r="30" fill="url(#g${k})"/>
      <circle cx="60" cy="58" r="38" fill="none" stroke="${el.hue}" stroke-width="1" opacity=".3"/>
      <path d="M38,80 C44,96 52,104 60,106 C68,104 76,96 82,80 Z" fill="${el.hue}" opacity=".45"/>`,
    slime: `<path d="M22,96 C22,66 36,46 60,46 C84,46 98,66 98,96 C84,102 36,102 22,96 Z" fill="url(#g${k})"/>
      <ellipse cx="48" cy="66" rx="9" ry="6" fill="#fff" opacity=".3"/>`,
    beast: `<path d="M26,94 C24,70 34,50 60,50 C86,50 96,70 94,94 Z" fill="url(#g${k})"/>
      <path d="M32,56 C26,42 30,32 38,32 C42,40 42,50 40,58 Z" fill="${el.deep}"/>
      <path d="M88,56 C94,42 90,32 82,32 C78,40 78,50 80,58 Z" fill="${el.deep}"/>
      <path d="M50,82 L60,90 L70,82" fill="none" stroke="${el.deep}" stroke-width="2.5" stroke-linecap="round"/>`,
    warden: `<path d="M60,14 L92,34 L92,80 L60,106 L28,80 L28,34 Z" fill="url(#g${k})"/>
      <path d="M60,24 L84,38 L84,76 L60,96 L36,76 L36,38 Z" fill="none" stroke="${el.soft}" stroke-width="1.6" opacity=".6"/>
      <circle cx="60" cy="58" r="9" fill="${el.soft}" opacity=".85"/>`
  };
  const svg = `<svg viewBox="0 0 120 120" class="foe" xmlns="http://www.w3.org/2000/svg">
    <defs><radialGradient id="g${k}" cx=".42" cy=".34" r=".8">
      <stop offset="0" stop-color="${el.soft}"/><stop offset="1" stop-color="${el.deep}"/>
    </radialGradient></defs>
    ${forms[big ? 'warden' : shape] || forms.wisp}${big ? '' : eyes}</svg>`;

  /* Bosses asked for a shape called 'boss' while the only form here was named
     'warden', so every boss in the game had been quietly drawing itself as a
     wisp. `big` decides it now, which is the flag the caller actually sets. */
  const set = FOE_ART[element];
  const file = big ? BOSS_ART : set && set[FOE_SHAPES.indexOf(shape)] + '.png';
  if (!file || file === 'undefined.png') return svg;

  /* The SVG stays underneath as the fallback, and the element's colour sits
     behind the drawing as a glow — none of the five is red, so the art itself
     cannot say which zone you are in. */
  return `<div class="art-wrap foe-art painted" style="--foeglow:${el.hue}">${svg}` +
         `<div class="art-paint${big ? '' : ' fit'}" ` +
         `style="background-image:url(img/foes/${file})"></div></div>`;
}
