/* Nightfold Vigil — portraits.
   Every character is drawn, not loaded: a parameterised chibi face in SVG.
   look = { hair, h1, h2, eye, skin, crest }. Nothing here touches game state.

   Head geometry, if you come to adjust it:
     crown y=20   hairline y=38   brows y=56   eyes y=70   mouth y=89   chin y=102 */

let PTR_SEQ = 0;

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v =>
    Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}

/* ----------------------------------------------------------------- hair */

/* The cap is the hairline itself: a band over the crown that drops into
   side locks beside the cheeks. Strands hang from it so forehead shows through. */
function cap(lockLen) {
  const y = 38 + lockLen;
  return `M31,${y} C31,26 43,16 60,16 C77,16 89,26 89,${y} L85,${y - 2} C86,46 78,38 60,38 C42,38 34,46 35,${y - 2} Z`;
}

/* [centre, halfWidth, length, tipLean, blunt?] */
function strands(list) {
  return list.map(([x, w, len, off, blunt]) => {
    const l = blunt ? len : len - 4;   /* keep the fringe clear of the brow line */
    return blunt
      ? `M${x - w},37 L${x + w},37 L${x + w - 2},${37 + l} Q${x},${40 + l} ${x - w + 2},${37 + l} Z`
      : `M${x - w},37 Q${x},34 ${x + w},37 L${x + off},${37 + l} Z`;
  }).join('');
}

function sheen() {
  return 'M36,38 C40,25 50,20 60,20 C70,20 80,25 84,38 C77,29 69,26 60,26 C51,26 43,29 36,38 Z';
}

const HAIR = {
  long: {
    back: 'M28,58 C26,26 42,14 60,14 C78,14 94,26 92,58 C94,84 98,108 100,132 L86,118 L82,134 L68,115 L60,129 L52,115 L38,134 L34,118 L20,132 C22,108 26,84 28,58 Z',
    lock: 36, fringe: [[44, 8, 17, -4], [58, 9, 21, 1], [72, 8, 16, 5]]
  },
  twintails: {
    back: 'M31,58 C29,27 42,15 60,15 C78,15 91,27 89,58 L87,86 L60,94 L33,86 Z'
      + 'M27,50 C11,54 4,77 8,101 C10,117 19,128 28,131 C21,115 18,95 23,77 C25,67 28,56 31,51 Z'
      + 'M93,50 C109,54 116,77 112,101 C110,117 101,128 92,131 C99,115 102,95 97,77 C95,67 92,56 89,51 Z',
    lock: 22, fringe: [[43, 8, 16, -4], [58, 9, 20, 0], [73, 8, 15, 5]]
  },
  hime: {
    back: 'M29,58 C29,25 43,14 60,14 C77,14 91,25 91,58 L95,128 L79,119 L75,130 L60,121 L45,130 L41,119 L25,128 Z',
    lock: 52, fringe: [[60, 25, 15, 0, 1]]
  },
  bob: {
    back: 'M30,58 C30,26 43,15 60,15 C77,15 90,26 90,58 C91,76 92,88 92,99 L78,92 L73,101 L60,95 L47,101 L42,92 L28,99 C28,88 29,76 30,58 Z',
    lock: 30, fringe: [[44, 8, 16, -3], [59, 9, 19, 1], [73, 8, 15, 4]]
  },
  ponytail: {
    back: 'M31,57 C31,26 43,15 60,15 C77,15 89,26 89,57 L86,84 L60,92 L34,84 Z'
      + 'M88,36 C105,41 113,63 111,86 C109,107 98,123 85,129 C94,112 98,91 94,72 C92,57 90,44 86,38 Z',
    lock: 24, fringe: [[43, 8, 18, -5], [58, 9, 20, 0], [73, 8, 14, 4]]
  },
  braid: {
    back: 'M30,57 C30,26 43,15 60,15 C77,15 90,26 90,57 L87,86 L60,94 L33,86 Z'
      + 'M26,60 C15,69 12,89 16,108 L24,105 L19,120 L29,117 L26,130 L36,123 L32,107 C29,91 29,74 33,62 Z'
      + 'M94,60 C105,69 108,89 104,108 L96,105 L101,120 L91,117 L94,130 L84,123 L88,107 C91,91 91,74 87,62 Z',
    lock: 26, fringe: [[44, 8, 15, -3], [59, 9, 19, 1], [73, 8, 16, 4]]
  },
  short: {
    back: 'M31,58 C31,26 43,15 60,15 C77,15 89,26 89,58 L90,86 L78,77 L60,83 L42,77 L30,86 Z',
    lock: 20, fringe: [[43, 8, 15, -5], [58, 9, 18, 0], [73, 8, 14, 5]]
  },
  buns: {
    back: 'M31,58 C31,27 43,16 60,16 C77,16 89,27 89,58 L87,82 L60,90 L33,82 Z'
      + 'M28,30 m-13,0 a13,13 0 1,0 26,0 a13,13 0 1,0 -26,0 Z'
      + 'M92,30 m-13,0 a13,13 0 1,0 26,0 a13,13 0 1,0 -26,0 Z',
    lock: 18, fringe: [[44, 8, 15, -3], [59, 9, 18, 1], [73, 8, 14, 4]]
  }
};

/* --------------------------------------------------------------- crests */

function crestBehind(kind, look) {
  const c = look.h2, lite = shade(look.h1, 0.18);
  if (kind === 'ears') return `
    <path d="M30,30 L25,4 L50,21 Z" fill="${c}"/><path d="M33,27 L31,12 L44,21 Z" fill="${lite}" opacity=".9"/>
    <path d="M90,30 L95,4 L70,21 Z" fill="${c}"/><path d="M87,27 L89,12 L76,21 Z" fill="${lite}" opacity=".9"/>`;
  if (kind === 'horns') return `
    <path d="M39,24 C30,16 28,7 32,1 C39,7 45,15 47,23 Z" fill="#f0e5d6"/>
    <path d="M81,24 C90,16 92,7 88,1 C81,7 75,15 73,23 Z" fill="#f0e5d6"/>`;
  return '';
}

function crestFront(kind, el) {
  if (kind === 'halo') return `
    <ellipse cx="60" cy="10" rx="21" ry="5" fill="none" stroke="${el.hue}" stroke-width="7" opacity=".25"/>
    <ellipse cx="60" cy="10" rx="21" ry="5" fill="none" stroke="${el.soft}" stroke-width="2.4"/>`;
  if (kind === 'ribbon') return `
    <path d="M87,34 L102,25 L101,44 Z" fill="${el.hue}"/>
    <path d="M87,34 L100,45 L89,49 Z" fill="${shade(el.hue, -0.28)}"/>
    <circle cx="87" cy="37" r="4.2" fill="${el.soft}"/>`;
  if (kind === 'flower') return `
    <g transform="translate(31,33)">
      ${[0, 72, 144, 216, 288].map(a =>
        `<ellipse cx="0" cy="-6.5" rx="4.2" ry="6.5" fill="${el.soft}" transform="rotate(${a})"/>`).join('')}
      <circle r="3.1" fill="${el.hue}"/></g>`;
  if (kind === 'goggles') return `
    <path d="M31,46 Q60,34 89,46 L89,53 Q60,41 31,53 Z" fill="${shade(el.deep, 0.22)}"/>
    <circle cx="43" cy="48" r="7" fill="${el.hue}" opacity=".65" stroke="${el.soft}" stroke-width="1.5"/>
    <circle cx="78" cy="48" r="7" fill="${el.hue}" opacity=".65" stroke="${el.soft}" stroke-width="1.5"/>`;
  return '';
}

/* ------------------------------------------------------------ expression */

const MOUTHS = {
  striker:  { d: 'M55,87 Q60,93 65,87 Q60,90 55,87 Z', fill: '#c2546b' },
  arcanist: { d: 'M56,88 Q60,91.5 65,87', fill: 'none' },
  mender:   { d: 'M55,88 Q60,92 65,88', fill: 'none' },
  guard:    { d: 'M56,89 L64,89', fill: 'none' }
};
const BROW_LIFT = { striker: -3, arcanist: -1.5, mender: 1, guard: -4 };

/* ---------------------------------------------------------------- build */

function portraitSVG(ch) {
  const u = 'p' + (++PTR_SEQ);
  const L = ch.look, el = ELEMENTS[ch.element];
  const H = HAIR[L.hair] || HAIR.long;
  const skinDark = shade(L.skin, -0.13);
  const by = 51 + (BROW_LIFT[ch.role] || 0) * 0.5;
  const lean = BROW_LIFT[ch.role] || 0;
  const m = MOUTHS[ch.role] || MOUTHS.mender;

  const eye = (cx, flip) => `
    <ellipse cx="${cx}" cy="70" rx="8.6" ry="10.6" fill="#fffafc"/>
    <ellipse cx="${cx}" cy="71.4" rx="7.2" ry="9.3" fill="url(#i${u})"/>
    <ellipse cx="${cx}" cy="72.6" rx="3.2" ry="5" fill="#1b1529" opacity=".93"/>
    <circle cx="${cx - 2.9 * flip}" cy="65.8" r="3" fill="#fff"/>
    <circle cx="${cx + 2.6 * flip}" cy="75.6" r="1.6" fill="#fff" opacity=".8"/>
    <path d="M${cx - 9.5},67 Q${cx},57.5 ${cx + 9.5},67" fill="none" stroke="#2b2137"
          stroke-width="3.3" stroke-linecap="round"/>
    <path d="M${cx + 9 * flip},64.5 L${cx + 13.2 * flip},60.6" stroke="#2b2137"
          stroke-width="2.5" stroke-linecap="round"/>`;

  return `<svg viewBox="0 0 120 140" class="ptr" role="img" aria-label="${ch.name}, ${ch.epithet}">
  <defs>
    <linearGradient id="h${u}" x1=".15" y1="0" x2=".5" y2="1">
      <stop offset="0" stop-color="${shade(L.h1, 0.3)}"/>
      <stop offset=".4" stop-color="${L.h1}"/>
      <stop offset="1" stop-color="${L.h2}"/>
    </linearGradient>
    <linearGradient id="i${u}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${shade(L.eye, -0.45)}"/>
      <stop offset=".58" stop-color="${L.eye}"/>
      <stop offset="1" stop-color="${shade(L.eye, 0.45)}"/>
    </linearGradient>
    <linearGradient id="c${u}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${shade(el.hue, -0.3)}"/><stop offset="1" stop-color="${el.deep}"/>
    </linearGradient>
    <radialGradient id="g${u}" cx=".5" cy=".36" r=".68">
      <stop offset="0" stop-color="${el.hue}" stop-opacity=".42"/>
      <stop offset="1" stop-color="${el.hue}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="b${u}" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#ff7f9c" stop-opacity=".62"/>
      <stop offset="1" stop-color="#ff7f9c" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="k${u}" x1=".2" y1="0" x2=".8" y2="1">
      <stop offset="0" stop-color="${shade(el.deep, 0.14)}"/><stop offset="1" stop-color="#090a14"/>
    </linearGradient>
  </defs>

  <rect width="120" height="140" fill="url(#k${u})"/>
  <rect width="120" height="140" fill="url(#g${u})"/>
  ${ch.rarity === 5 ? `<g opacity=".8" fill="#ffe2a8">
      <path d="M16,22 l1.7,4.6 4.6,1.7 -4.6,1.7 -1.7,4.6 -1.7,-4.6 -4.6,-1.7 4.6,-1.7 Z"/>
      <path d="M105,50 l1.2,3.4 3.4,1.2 -3.4,1.2 -1.2,3.4 -1.2,-3.4 -3.4,-1.2 3.4,-1.2 Z"/>
      <path d="M12,94 l1,2.8 2.8,1 -2.8,1 -1,2.8 -1,-2.8 -2.8,-1 2.8,-1 Z"/></g>` : ''}

  <path d="${H.back}" fill="url(#h${u})"/>
  <path d="${H.back}" fill="${shade(L.h2, -0.35)}" opacity=".3"
        transform="translate(0,14) scale(1,0.9)" transform-origin="60 70"/>
  ${crestBehind(L.crest, L)}

  <path d="M26,140 C28,119 41,107 60,107 C79,107 92,119 94,140 Z" fill="url(#c${u})"/>
  <path d="M49,108 L60,121 L71,108 L67,105 L60,114 L53,105 Z" fill="${el.soft}" opacity=".5"/>
  <rect x="53" y="94" width="14" height="14" rx="5" fill="${skinDark}"/>

  <path d="M33,54 C33,30 44,20 60,20 C76,20 87,30 87,54 C87,76 78,94 60,102 C42,94 33,76 33,54 Z"
        fill="${L.skin}"/>
  <path d="M33,54 C33,30 44,20 60,20 L60,102 C42,94 33,76 33,54 Z" fill="${skinDark}" opacity=".16"/>
  <ellipse cx="33" cy="66" rx="3.4" ry="5" fill="${L.skin}"/>
  <ellipse cx="87" cy="66" rx="3.4" ry="5" fill="${L.skin}"/>

  <path d="${cap(H.lock)}" fill="url(#h${u})"/>
  <path d="${strands(H.fringe)}" fill="url(#h${u})"/>
  <path d="${sheen()}" fill="#ffffff" opacity=".3"/>

  <path d="M41,${by} Q47,${by - 2.8 + lean * 0.4} 53.5,${by - 0.6}" fill="none"
        stroke="${shade(L.h2, 0.2)}" stroke-width="1.7" stroke-linecap="round"/>
  <path d="M79,${by} Q73,${by - 2.8 + lean * 0.4} 66.5,${by - 0.6}" fill="none"
        stroke="${shade(L.h2, 0.2)}" stroke-width="1.7" stroke-linecap="round"/>

  ${eye(47, -1)}${eye(73, 1)}

  <path d="M59,82 L61,83.4 L59,84.4" fill="none" stroke="${skinDark}" stroke-width="1.1"
        stroke-linecap="round" opacity=".65"/>
  <path d="${m.d}" fill="${m.fill}" stroke="#b8566c" stroke-width="1.6" stroke-linecap="round"/>

  <ellipse cx="38" cy="79" rx="7.4" ry="4.1" fill="url(#b${u})"/>
  <ellipse cx="82" cy="79" rx="7.4" ry="4.1" fill="url(#b${u})"/>

  ${crestFront(L.crest, el)}
</svg>`;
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
