/* Nightfold Vigil — portraits.
   Every character is drawn, not loaded: a parameterised bust in SVG, built to
   read like splash art rather than an avatar — layered hair with a gloss band
   and a coloured rim light, shaded skin, detailed eyes, and a costume collar
   carrying the element's emblem.

   look = { hair, h1, h2, eye, skin, crest }. Nothing here touches game state.

   Head geometry, if you come to adjust it. viewBox is 120 x 150:
     crown 16 · hairline 40 · brow 52 · eyes 70 · nose 84 · mouth 93
     chin 108 · neck 96-118 · shoulders 114 */

let PTR_SEQ = 0;

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v =>
    Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}

/* ----------------------------------------------------------------- hair */

/* The cap is the hairline: a band over the crown dropping into side locks.
   Strands hang from it, so forehead shows between them. */
function cap(lock) {
  const y = 40 + lock;
  return `M31,${y} C31,27 43,16 60,16 C77,16 89,27 89,${y} L84,${y - 3}
          C86,49 78,40 60,40 C42,40 34,49 36,${y - 3} Z`;
}

/* [centre, halfWidth, length, tipLean, blunt?] */
function strands(list) {
  return list.map(([x, w, len, off, blunt]) => {
    const l = blunt ? len : len - 4;     /* keep the fringe clear of the brows */
    return blunt
      ? `M${x - w},39 L${x + w},39 L${x + w - 2},${39 + l} Q${x},${42 + l} ${x - w + 2},${39 + l} Z`
      : `M${x - w},39 Q${x},36 ${x + w},39 L${x + off},${39 + l} Z`;
  }).join('');
}

/* The gloss band anime hair always has — a zigzag ring around the crown. */
const GLOSS = 'M37,38 L43,32 L49,37 L55,31 L61,36 L67,30 L73,35 L79,31 L83,37 '
            + 'L78,43 L73,38 L67,43 L61,38 L55,44 L49,39 L43,44 Z';

const HAIR = {
  long: {
    back: 'M28,60 C26,28 42,15 60,15 C78,15 94,28 92,60 C95,90 99,120 101,150 L84,150 '
        + 'L80,128 L70,150 L60,132 L50,150 L40,128 L36,150 L19,150 C21,120 25,90 28,60 Z',
    lock: 38, fringe: [[44, 8, 18, -4], [58, 9, 22, 1], [72, 8, 17, 5]]
  },
  twintails: {
    back: 'M31,60 C29,28 42,16 60,16 C78,16 91,28 89,60 L87,90 L60,98 L33,90 Z'
        + 'M27,52 C9,58 2,84 7,112 C10,130 19,145 29,150 L39,150 C26,134 20,110 24,86 C26,72 29,60 32,53 Z'
        + 'M93,52 C111,58 118,84 113,112 C110,130 101,145 91,150 L81,150 C94,134 100,110 96,86 C94,72 91,60 88,53 Z',
    lock: 24, fringe: [[43, 8, 17, -4], [58, 9, 21, 0], [73, 8, 16, 5]]
  },
  hime: {
    back: 'M29,60 C29,26 43,15 60,15 C77,15 91,26 91,60 L95,150 L79,150 L75,134 L60,146 L45,134 L41,150 L25,150 Z',
    lock: 54, fringe: [[60, 25, 16, 0, 1]]
  },
  bob: {
    back: 'M30,60 C30,27 43,16 60,16 C77,16 90,27 90,60 C91,80 92,94 92,107 '
        + 'L78,99 L73,109 L60,102 L47,109 L42,99 L28,107 C28,94 29,80 30,60 Z',
    lock: 32, fringe: [[44, 8, 17, -3], [59, 9, 20, 1], [73, 8, 16, 4]]
  },
  ponytail: {
    back: 'M31,59 C31,27 43,16 60,16 C77,16 89,27 89,59 L86,88 L60,96 L34,88 Z'
        + 'M88,38 C107,44 116,70 113,96 C110,120 98,140 84,150 L69,150 C88,132 98,100 94,76 C92,59 90,46 86,40 Z',
    lock: 26, fringe: [[43, 8, 19, -5], [58, 9, 21, 0], [73, 8, 15, 4]]
  },
  braid: {
    back: 'M30,59 C30,27 43,16 60,16 C77,16 90,27 90,59 L87,90 L60,98 L33,90 Z'
        + 'M25,62 C13,72 10,96 14,118 L23,114 L17,132 L28,128 L24,146 L36,138 L31,116 C28,98 28,78 32,64 Z'
        + 'M95,62 C107,72 110,96 106,118 L97,114 L103,132 L92,128 L96,146 L84,138 L89,116 C92,98 92,78 88,64 Z',
    lock: 28, fringe: [[44, 8, 16, -3], [59, 9, 20, 1], [73, 8, 17, 4]]
  },
  short: {
    back: 'M31,60 C31,27 43,16 60,16 C77,16 89,27 89,60 L90,90 L78,80 L60,87 L42,80 L30,90 Z',
    lock: 22, fringe: [[43, 8, 16, -5], [58, 9, 19, 0], [73, 8, 15, 5]]
  },
  buns: {
    back: 'M31,60 C31,28 43,17 60,17 C77,17 89,28 89,60 L87,86 L60,94 L33,86 Z'
        + 'M27,31 m-13.5,0 a13.5,13.5 0 1,0 27,0 a13.5,13.5 0 1,0 -27,0 Z'
        + 'M93,31 m-13.5,0 a13.5,13.5 0 1,0 27,0 a13.5,13.5 0 1,0 -27,0 Z',
    lock: 20, fringe: [[44, 8, 16, -3], [59, 9, 19, 1], [73, 8, 15, 4]]
  }
};

const FACE = 'M34,58 C34,34 44,23 60,23 C76,23 86,34 86,58 C86,74 81,86 72,96 '
           + 'C67,102 63,108 60,108 C57,108 53,102 48,96 C39,86 34,74 34,58 Z';

/* --------------------------------------------------------------- crests */

function crestBehind(kind, look) {
  const c = look.h2, lite = shade(look.h1, 0.18);
  if (kind === 'ears') return `
    <path d="M30,31 L24,2 L51,21 Z" fill="${c}"/><path d="M33,28 L31,11 L45,21 Z" fill="${lite}" opacity=".9"/>
    <path d="M90,31 L96,2 L69,21 Z" fill="${c}"/><path d="M87,28 L89,11 L75,21 Z" fill="${lite}" opacity=".9"/>`;
  if (kind === 'horns') return `
    <path d="M39,25 C29,16 27,6 31,0 C39,6 46,15 48,24 Z" fill="#f2e8da"/>
    <path d="M81,25 C91,16 93,6 89,0 C81,6 74,15 72,24 Z" fill="#f2e8da"/>`;
  return '';
}

function crestFront(kind, el) {
  if (kind === 'halo') return `
    <ellipse cx="60" cy="9" rx="22" ry="5" fill="none" stroke="${el.hue}" stroke-width="8" opacity=".22"/>
    <ellipse cx="60" cy="9" rx="22" ry="5" fill="none" stroke="${el.soft}" stroke-width="2.4"/>`;
  if (kind === 'ribbon') return `
    <path d="M88,36 L104,26 L103,47 Z" fill="${el.hue}"/>
    <path d="M88,36 L102,48 L90,52 Z" fill="${shade(el.hue, -0.3)}"/>
    <path d="M88,36 L104,26 L99,34 Z" fill="${el.soft}" opacity=".5"/>
    <circle cx="88" cy="39" r="4.4" fill="${el.soft}"/>`;
  if (kind === 'flower') return `
    <g transform="translate(30,35)">
      ${[0, 72, 144, 216, 288].map(a =>
        `<ellipse cx="0" cy="-7" rx="4.4" ry="7" fill="${el.soft}" transform="rotate(${a})"/>`).join('')}
      <circle r="3.2" fill="${el.hue}"/></g>`;
  if (kind === 'goggles') return `
    <path d="M31,47 Q60,35 89,47 L89,54 Q60,42 31,54 Z" fill="${shade(el.deep, 0.24)}"/>
    <circle cx="43" cy="49" r="7.2" fill="${el.hue}" opacity=".6" stroke="${el.soft}" stroke-width="1.5"/>
    <circle cx="78" cy="49" r="7.2" fill="${el.hue}" opacity=".6" stroke="${el.soft}" stroke-width="1.5"/>
    <path d="M38,45 a7,7 0 0 1 6,-3" stroke="#fff" stroke-width="1.4" fill="none" opacity=".6"/>`;
  return '';
}

/* ------------------------------------------------------------ expression */

const MOUTHS = {
  striker:  { d: 'M55,92 Q60,98 65,92 Q60,95 55,92 Z', fill: '#bc4f66' },
  arcanist: { d: 'M56,92 Q60,95.5 65,91', fill: 'none' },
  mender:   { d: 'M55,92 Q60,96 65,92', fill: 'none' },
  guard:    { d: 'M56,93 L64,93', fill: 'none' }
};
const BROW_LIFT = { striker: -3, arcanist: -1.5, mender: 1, guard: -4 };

/* ---------------------------------------------------------------- build */

function portraitSVG(ch) {
  const u = 'p' + (++PTR_SEQ);
  const L = ch.look, el = ELEMENTS[ch.element];
  const H = HAIR[L.hair] || HAIR.long;
  const skinDark = shade(L.skin, -0.14);
  const skinDeep = shade(L.skin, -0.3);
  const by = 52 + (BROW_LIFT[ch.role] || 0) * 0.5;
  const lean = BROW_LIFT[ch.role] || 0;
  const m = MOUTHS[ch.role] || MOUTHS.mender;
  const iris = `url(#i${u})`;

  /* flip is 1 for the right eye, -1 for the left: highlights sit outward */
  const eye = (cx, flip) => `
    <ellipse cx="${cx}" cy="70" rx="7.8" ry="9.8" fill="#fdf8fc"/>
    <ellipse cx="${cx}" cy="70" rx="7.8" ry="9.8" fill="${skinDeep}" opacity=".18"/>
    <ellipse cx="${cx}" cy="70.8" rx="6.5" ry="8.8" fill="${iris}"/>
    <path d="M${cx - 6.5},69 A6.5,8.8 0 0 1 ${cx + 6.5},69 Z" fill="#1d1430" opacity=".45"/>
    <ellipse cx="${cx}" cy="76.4" rx="4.2" ry="2.2" fill="${shade(L.eye, 0.55)}" opacity=".85"/>
    <ellipse cx="${cx}" cy="71.6" rx="2.6" ry="4.2" fill="#140d22"/>
    <circle cx="${cx - 2.8 * flip}" cy="65.6" r="2.7" fill="#fff"/>
    <circle cx="${cx + 2.5 * flip}" cy="75.2" r="1.25" fill="#fff" opacity=".8"/>
    <path d="M${cx - 9},66.5 Q${cx},54 ${cx + 9.5},62 Q${cx},59 ${cx - 9},66.5 Z" fill="#241a33"/>
    <path d="M${cx + 9.5 * flip},${flip > 0 ? 62 : 66.5} L${cx + 14 * flip},${flip > 0 ? 57 : 61}
             L${cx + 11 * flip},${flip > 0 ? 64 : 68} Z" fill="#241a33"/>
    <path d="M${cx - 5.5},78 Q${cx},79.8 ${cx + 6},77" fill="none" stroke="#3a2b45"
          stroke-width="1" stroke-linecap="round" opacity=".55"/>`;

  return `<svg viewBox="0 0 120 150" class="ptr" role="img" aria-label="${ch.name}, ${ch.epithet}">
  <defs>
    <linearGradient id="h${u}" x1=".18" y1="0" x2=".55" y2="1">
      <stop offset="0" stop-color="${shade(L.h1, 0.34)}"/>
      <stop offset=".38" stop-color="${L.h1}"/>
      <stop offset="1" stop-color="${L.h2}"/>
    </linearGradient>
    <linearGradient id="i${u}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${shade(L.eye, -0.6)}"/>
      <stop offset=".45" stop-color="${shade(L.eye, -0.12)}"/>
      <stop offset="1" stop-color="${shade(L.eye, 0.5)}"/>
    </linearGradient>
    <linearGradient id="c${u}" x1="0" y1="0" x2=".3" y2="1">
      <stop offset="0" stop-color="${shade(el.hue, -0.28)}"/><stop offset="1" stop-color="${el.deep}"/>
    </linearGradient>
    <linearGradient id="fs${u}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${skinDeep}" stop-opacity=".55"/>
      <stop offset="1" stop-color="${skinDeep}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="g${u}" cx=".5" cy=".34" r=".7">
      <stop offset="0" stop-color="${el.hue}" stop-opacity=".4"/>
      <stop offset="1" stop-color="${el.hue}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="b${u}" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ff7f9c" stop-opacity=".6"/>
      <stop offset="1" stop-color="#ff7f9c" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="v${u}" cx=".5" cy=".45" r=".62">
      <stop offset=".55" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".45"/>
    </radialGradient>
    <linearGradient id="k${u}" x1=".2" y1="0" x2=".85" y2="1">
      <stop offset="0" stop-color="${shade(el.deep, 0.2)}"/><stop offset="1" stop-color="#07080f"/>
    </linearGradient>
    <clipPath id="fc${u}"><path d="${FACE}"/></clipPath>
  </defs>

  <rect width="120" height="150" fill="url(#k${u})"/>
  <rect width="120" height="150" fill="url(#g${u})"/>
  <g opacity=".14" fill="none" stroke="${el.soft}">
    <circle cx="60" cy="62" r="43" stroke-width="1"/>
    <circle cx="60" cy="62" r="34" stroke-width=".7" stroke-dasharray="2 6"/>
  </g>
  ${ch.rarity === 5 ? `<g opacity=".85" fill="#ffe4ae">
      <path d="M15,24 l1.8,4.8 4.8,1.8 -4.8,1.8 -1.8,4.8 -1.8,-4.8 -4.8,-1.8 4.8,-1.8 Z"/>
      <path d="M106,48 l1.3,3.6 3.6,1.3 -3.6,1.3 -1.3,3.6 -1.3,-3.6 -3.6,-1.3 3.6,-1.3 Z"/>
      <path d="M11,96 l1,2.9 2.9,1 -2.9,1 -1,2.9 -1,-2.9 -2.9,-1 2.9,-1 Z"/>
      <path d="M100,112 l.9,2.5 2.5,.9 -2.5,.9 -.9,2.5 -.9,-2.5 -2.5,-.9 2.5,-.9 Z"/></g>` : ''}

  <path d="${H.back}" fill="url(#h${u})"/>
  <path d="${H.back}" fill="${shade(L.h2, -0.4)}" opacity=".32"
        transform="translate(0,16) scale(1,.92)" transform-origin="60 76"/>
  <path d="${H.back}" fill="none" stroke="${el.soft}" stroke-width="2" opacity=".5"/>
  ${crestBehind(L.crest, L)}

  <rect x="52" y="94" width="16" height="24" rx="6.5" fill="${skinDark}"/>
  <ellipse cx="60" cy="99" rx="11" ry="5.5" fill="${skinDeep}" opacity=".55"/>

  <path d="M16,150 C18,126 35,113 60,113 C85,113 102,126 104,150 Z" fill="url(#c${u})"/>
  <path d="M22,150 C24,131 39,120 60,120 C81,120 96,131 98,150" fill="none"
        stroke="${el.hue}" stroke-width="1.4" opacity=".55"/>
  <path d="M47,115 L60,133 L73,115 L68,111 L60,124 L52,111 Z" fill="${el.soft}" opacity=".55"/>
  <circle cx="60" cy="140" r="5.4" fill="${shade(el.deep, 0.3)}" stroke="${el.soft}" stroke-width="1.2"/>
  <circle cx="60" cy="140" r="2.1" fill="${el.hue}"/>

  <path d="${FACE}" fill="${L.skin}"/>
  <g clip-path="url(#fc${u})">
    <rect x="28" y="18" width="64" height="36" fill="url(#fs${u})"/>
    <path d="M34,58 C34,34 44,23 60,23 L60,108 C57,108 53,102 48,96 C39,86 34,74 34,58 Z"
          fill="${skinDark}" opacity=".15"/>
    <ellipse cx="60" cy="108" rx="16" ry="7" fill="${skinDeep}" opacity=".2"/>
  </g>
  <ellipse cx="34" cy="70" rx="3.6" ry="5.2" fill="${L.skin}"/>
  <ellipse cx="86" cy="70" rx="3.6" ry="5.2" fill="${L.skin}"/>

  <path d="${cap(H.lock)}" fill="url(#h${u})"/>
  <path d="${strands(H.fringe)}" fill="url(#h${u})"/>
  <path d="${GLOSS}" fill="#ffffff" opacity=".22"/>
  <path d="${cap(H.lock)}" fill="none" stroke="${el.soft}" stroke-width="1.4" opacity=".4"/>

  <path d="M41,${by} Q47,${by - 2.8 + lean * 0.4} 53.5,${by - 0.6}" fill="none"
        stroke="${shade(L.h2, 0.2)}" stroke-width="1.7" stroke-linecap="round"/>
  <path d="M79,${by} Q73,${by - 2.8 + lean * 0.4} 66.5,${by - 0.6}" fill="none"
        stroke="${shade(L.h2, 0.2)}" stroke-width="1.7" stroke-linecap="round"/>

  ${eye(47.5, -1)}${eye(72.5, 1)}

  <path d="M58.6,85 Q60.8,87.4 58.9,88.3" fill="none" stroke="${skinDeep}" stroke-width="1.1"
        stroke-linecap="round" opacity=".5"/>
  <path d="${m.d}" fill="${m.fill}" stroke="#ae4f64" stroke-width="1.5" stroke-linecap="round"/>

  <ellipse cx="40" cy="83" rx="7.6" ry="4.2" fill="url(#b${u})"/>
  <ellipse cx="80" cy="83" rx="7.6" ry="4.2" fill="url(#b${u})"/>

  ${crestFront(L.crest, el)}
  <rect width="120" height="150" fill="url(#v${u})"/>
</svg>`;
}

/* --------------------------------------------------------------- weapons */

function weaponSVG(kind, rarity) {
  const u = 'w' + (++PTR_SEQ);
  const tone = rarity === 5 ? ['#ffe2a6', '#d79c3c'] : rarity === 4 ? ['#d9cdff', '#7d6ac4'] : ['#cdd4e6', '#6f779a'];
  const g = `<linearGradient id="wg${u}" x1=".2" y1="0" x2=".8" y2="1">
      <stop offset="0" stop-color="${tone[0]}"/><stop offset="1" stop-color="${tone[1]}"/></linearGradient>`;
  const art = {
    sword: `<path d="M50,6 L57,20 L57,62 L43,62 L43,20 Z" fill="url(#wg${u})"/>
            <rect x="30" y="62" width="40" height="6" rx="3" fill="${tone[1]}"/>
            <rect x="46" y="68" width="8" height="22" rx="4" fill="${tone[1]}"/>
            <circle cx="50" cy="93" r="5" fill="url(#wg${u})"/>`,
    greatsword: `<path d="M50,4 L68,24 L68,64 L32,64 L32,24 Z" fill="url(#wg${u})"/>
            <path d="M50,4 L50,64" stroke="${tone[1]}" stroke-width="2" opacity=".6"/>
            <rect x="26" y="64" width="48" height="7" rx="3.5" fill="${tone[1]}"/>
            <rect x="45" y="71" width="10" height="21" rx="5" fill="${tone[1]}"/>`,
    shield: `<path d="M50,6 L82,18 C82,52 70,78 50,94 C30,78 18,52 18,18 Z" fill="url(#wg${u})"/>
            <path d="M50,16 L72,24 C72,50 63,70 50,82 C37,70 28,50 28,24 Z" fill="none"
                  stroke="${tone[1]}" stroke-width="2.4"/>
            <circle cx="50" cy="44" r="8" fill="${tone[1]}"/>`,
    staff: `<rect x="46" y="28" width="8" height="66" rx="4" fill="${tone[1]}"/>
            <circle cx="50" cy="22" r="15" fill="none" stroke="url(#wg${u})" stroke-width="4"/>
            <circle cx="50" cy="22" r="7" fill="url(#wg${u})"/>
            <path d="M34,46 L66,46" stroke="${tone[0]}" stroke-width="2.4" opacity=".7"/>`,
    needle: `<path d="M50,4 L54,38 L50,96 L46,38 Z" fill="url(#wg${u})"/>
            <circle cx="50" cy="38" r="9" fill="none" stroke="${tone[1]}" stroke-width="3"/>
            <circle cx="50" cy="52" r="6" fill="none" stroke="${tone[1]}" stroke-width="2.2"/>`
  }[kind] || '';
  return `<svg viewBox="0 0 100 100" class="arm-art" aria-hidden="true">
    <defs>${g}<radialGradient id="wr${u}" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="${tone[0]}" stop-opacity=".3"/>
      <stop offset="1" stop-color="${tone[0]}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="50" cy="50" r="48" fill="url(#wr${u})"/>${art}</svg>`;
}

/* ----------------------------------------------------------- the enemies */
/* Drawn the same way so the field reads as one world. */

function foeSVG(shape, element, big) {
  const el = ELEMENTS[element] || ELEMENTS.umbra;
  const u = 'f' + (++PTR_SEQ);
  const w = big ? 7 : 5.2;

  const eyes = (x1, x2, y) => `
    <ellipse cx="${x1}" cy="${y}" rx="${w * 0.56}" ry="${w}" fill="${el.hue}"/>
    <ellipse cx="${x2}" cy="${y}" rx="${w * 0.56}" ry="${w}" fill="${el.hue}"/>
    <ellipse cx="${x1}" cy="${y - w * 0.3}" rx="${w * 0.24}" ry="${w * 0.42}" fill="#fff" opacity=".95"/>
    <ellipse cx="${x2}" cy="${y - w * 0.3}" rx="${w * 0.24}" ry="${w * 0.42}" fill="#fff" opacity=".95"/>`;

  const art = {
    wisp: `<path d="M50,12 C65,12 73,27 71,44 C69,59 60,69 50,88 C40,69 31,59 29,44 C27,27 35,12 50,12 Z"
             fill="url(#fb${u})" stroke="${el.hue}" stroke-width="1.5"/>
           <ellipse cx="42" cy="28" rx="6" ry="9" fill="#fff" opacity=".14"/>
           ${eyes(43, 57, 42)}
           <path d="M40,60 Q50,68 60,60" fill="none" stroke="${el.hue}" stroke-width="1.7" opacity=".8"/>
           <circle cx="22" cy="62" r="3.4" fill="${el.hue}" opacity=".6"/>
           <circle cx="79" cy="54" r="2.6" fill="${el.hue}" opacity=".5"/>
           <circle cx="74" cy="74" r="2" fill="${el.hue}" opacity=".4"/>`,
    slime: `<path d="M14,86 C14,56 27,32 50,32 C73,32 86,56 86,86 Q50,95 14,86 Z"
             fill="url(#fb${u})" stroke="${el.hue}" stroke-width="1.5"/>
           <ellipse cx="36" cy="51" rx="8" ry="5.5" fill="#fff" opacity=".2" transform="rotate(-25 36 51)"/>
           ${eyes(39, 62, 62)}
           <path d="M44,75 Q51,81 58,75" fill="none" stroke="${el.hue}" stroke-width="1.7" opacity=".8"/>
           <circle cx="50" cy="26" r="4" fill="${el.hue}" opacity=".45"/>`,
    beast: `<path d="M26,32 L18,8 L41,24 Z M74,32 L82,8 L59,24 Z" fill="url(#fb${u})" stroke="${el.hue}" stroke-width="1.3"/>
           <path d="M17,80 C13,55 24,33 50,29 C76,33 87,55 83,80 L70,73 L62,84 L50,75 L38,84 L30,73 Z"
             fill="url(#fb${u})" stroke="${el.hue}" stroke-width="1.5"/>
           ${eyes(38, 62, 52)}
           <path d="M39,67 L44,74 L50,67 L56,74 L61,67" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/>`,
    boss: `<g opacity=".5"><circle cx="50" cy="48" r="44" fill="none" stroke="${el.hue}" stroke-width="1" stroke-dasharray="3 6"/></g>
           <path d="M50,2 L62,20 L85,17 L77,39 L95,56 L73,65 L71,89 L50,78 L29,89 L27,65 L5,56 L23,39 L15,17 L38,20 Z"
             fill="url(#fb${u})" stroke="${el.hue}" stroke-width="2"/>
           <circle cx="50" cy="48" r="18" fill="${shade(el.deep, -0.35)}" stroke="${el.hue}" stroke-width="1.6"/>
           ${eyes(43, 57, 45)}
           <path d="M40,60 L46,67 L50,60 L54,67 L60,60" fill="none" stroke="${el.hue}" stroke-width="2.2"/>`
  }[shape] || '';

  return `<svg viewBox="0 0 100 100" class="foe-art" aria-hidden="true">
    <defs>
      <radialGradient id="fg${u}" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="${el.hue}" stop-opacity=".5"/>
        <stop offset="1" stop-color="${el.hue}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="fb${u}" x1=".2" y1="0" x2=".8" y2="1">
        <stop offset="0" stop-color="${shade(el.deep, 0.4)}"/>
        <stop offset="1" stop-color="${shade(el.deep, -0.45)}"/>
      </linearGradient>
    </defs>
    <ellipse cx="50" cy="52" rx="48" ry="46" fill="url(#fg${u})"/>${art}</svg>`;
}
