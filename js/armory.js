/* ---------------------------------------------------------------------------
   Weapon art, drawn in code.

   The same rule the portraits learned the hard way: every gradient and filter
   id must be unique per DRAWING, not per weapon. The roster shows the same
   weapon in a card, a reveal and an equip row at once, and three elements
   sharing an id means two of them render as a black silhouette. `armSeq`
   counts drawings, and nothing here ever reuses a bare id.

   Six shapes cover eighteen weapons. A signature carries its owner's element
   colour; everything else takes the flat tone of its rarity, which is also
   how the cards already read at a glance.
--------------------------------------------------------------------------- */

let armSeq = 0;

const ARM_TONE = {
  3: { hue: '#8fb6d8', soft: '#d6e8f6', deep: '#22364a' },
  4: { hue: '#b79bf0', soft: '#e2d6ff', deep: '#2f2450' },
  5: { hue: '#e3b163', soft: '#fff0cf', deep: '#4a3410' }
};

function armPalette(w) {
  if (w.el && typeof ELEMENTS === 'object' && ELEMENTS[w.el]) return ELEMENTS[w.el];
  return ARM_TONE[w.rarity] || ARM_TONE[3];
}

/* The shapes. Each returns the body of the drawing; the wrapper below adds the
   gradients they refer to, so every one of them takes its ids as arguments. */
const ARM_SHAPE = {
  sword: (g, m) => `
    <path d="M50 12 L57 30 L57 76 L50 84 L43 76 L43 30 Z" fill="url(#${g})" stroke="${m.deep}" stroke-width="1.2"/>
    <path d="M50 14 L50 82" stroke="${m.soft}" stroke-width="1" opacity=".55"/>
    <rect x="34" y="83" width="32" height="5" rx="2.5" fill="${m.deep}" stroke="${m.hue}" stroke-width="1"/>
    <rect x="46.5" y="88" width="7" height="22" rx="3" fill="#1c1a24" stroke="${m.deep}" stroke-width="1"/>
    <circle cx="50" cy="114" r="4.6" fill="url(#${g})" stroke="${m.deep}" stroke-width="1"/>`,

  greatsword: (g, m) => `
    <path d="M50 8 L64 34 L64 74 L50 86 L36 74 L36 34 Z" fill="url(#${g})" stroke="${m.deep}" stroke-width="1.4"/>
    <path d="M50 11 L50 84" stroke="${m.soft}" stroke-width="1.6" opacity=".5"/>
    <path d="M41 40 L59 40 M41 56 L59 56" stroke="${m.deep}" stroke-width="1" opacity=".6"/>
    <path d="M26 86 L74 86 L68 93 L32 93 Z" fill="${m.deep}" stroke="${m.hue}" stroke-width="1.1"/>
    <rect x="45.5" y="93" width="9" height="20" rx="3.5" fill="#1c1a24" stroke="${m.deep}" stroke-width="1"/>
    <path d="M50 113 l7 7 -7 5 -7 -5 Z" fill="url(#${g})" stroke="${m.deep}" stroke-width="1"/>`,

  staff: (g, m) => `
    <rect x="47" y="34" width="6" height="82" rx="3" fill="#1f1d28" stroke="${m.deep}" stroke-width="1"/>
    <path d="M47 50 h6 M47 72 h6 M47 94 h6" stroke="${m.hue}" stroke-width="1" opacity=".5"/>
    <path d="M50 8 l15 16 -15 20 -15 -20 Z" fill="url(#${g})" stroke="${m.deep}" stroke-width="1.3"/>
    <path d="M50 12 l10 12 -10 14 -10 -14 Z" fill="${m.soft}" opacity=".45"/>
    <circle cx="50" cy="24" r="3.4" fill="#fff" opacity=".85"/>
    <path d="M38 30 q12 10 24 0" fill="none" stroke="${m.hue}" stroke-width="1.4" opacity=".7"/>`,

  needle: (g, m) => `
    <path d="M50 6 L54 42 L50 118 L46 42 Z" fill="url(#${g})" stroke="${m.deep}" stroke-width="1"/>
    <path d="M50 8 L50 116" stroke="${m.soft}" stroke-width=".9" opacity=".65"/>
    <circle cx="50" cy="42" r="11" fill="none" stroke="${m.hue}" stroke-width="2.2"/>
    <circle cx="50" cy="42" r="6" fill="none" stroke="${m.soft}" stroke-width="1" opacity=".6"/>
    <circle cx="50" cy="31" r="2.6" fill="${m.soft}"/>`,

  shield: (g, m) => `
    <path d="M50 10 L80 22 V62 Q80 94 50 116 Q20 94 20 62 V22 Z"
          fill="url(#${g})" stroke="${m.deep}" stroke-width="1.6"/>
    <path d="M50 18 L73 27 V62 Q73 88 50 106 Q27 88 27 62 V27 Z"
          fill="none" stroke="${m.soft}" stroke-width="1.1" opacity=".55"/>
    <circle cx="50" cy="56" r="11" fill="${m.deep}" stroke="${m.hue}" stroke-width="1.6"/>
    <circle cx="50" cy="56" r="4.4" fill="${m.soft}" opacity=".9"/>
    <path d="M50 67 L50 96" stroke="${m.hue}" stroke-width="1.6" opacity=".7"/>`,

  censer: (g, m) => `
    <path d="M50 8 L50 24" stroke="${m.deep}" stroke-width="1.6"/>
    <circle cx="50" cy="7" r="4.5" fill="none" stroke="${m.hue}" stroke-width="1.6"/>
    <path d="M30 30 L50 24 L70 30" fill="none" stroke="${m.deep}" stroke-width="1.3"/>
    <path d="M28 34 h44 l-5 10 h-34 Z" fill="${m.deep}" stroke="${m.hue}" stroke-width="1.1"/>
    <path d="M31 46 q19 52 38 0 Z" fill="url(#${g})" stroke="${m.deep}" stroke-width="1.4"/>
    <path d="M36 50 q14 36 28 0" fill="none" stroke="${m.soft}" stroke-width="1" opacity=".5"/>
    <ellipse cx="50" cy="46" rx="19" ry="4.6" fill="${m.soft}" opacity=".35"/>
    <path d="M50 28 q-6 -9 0 -15 q6 7 0 15" fill="${m.soft}" opacity=".7"/>
    <circle cx="50" cy="92" r="4" fill="url(#${g})" stroke="${m.deep}" stroke-width="1"/>`
};

function weaponSVG(w) {
  const m = armPalette(w);
  const n = ++armSeq;
  const g = 'ag' + n, glow = 'aw' + n;
  const shape = (ARM_SHAPE[w.kind] || ARM_SHAPE.sword)(g, m);
  return `<svg viewBox="0 0 100 125" role="img" aria-label="${esc(w.name)}" focusable="false">
    <defs>
      <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${m.soft}"/>
        <stop offset=".52" stop-color="${m.hue}"/>
        <stop offset="1" stop-color="${m.deep}"/>
      </linearGradient>
      <radialGradient id="${glow}" cx=".5" cy=".46" r=".55">
        <stop offset="0" stop-color="${m.hue}" stop-opacity="${w.rarity === 5 ? '.42' : w.rarity === 4 ? '.26' : '.14'}"/>
        <stop offset="1" stop-color="${m.hue}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="100" height="125" fill="#0b0c18"/>
    <rect width="100" height="125" fill="url(#${glow})"/>
    ${shape}
  </svg>`;
}

/* Every weapon is painted now. The generated shape stays in the markup all
   the same: it is what gives the wrapper its height, and it is the fallback
   the moment a drawing is added to the game before its artwork exists. Hide
   it with visibility, never display — a hidden element still sizes its
   parent, a removed one does not. */
const ARM_ART = {};
['aegis', 'aurora', 'bramble', 'bulwark', 'censer', 'chorus', 'dawnward',
 'eclipse', 'emberfang', 'foxfire', 'glasspin', 'hoarfrost', 'lantern',
 'needle', 'quillstaff', 'resonator', 'starcleaver', 'tidebreak']
  .forEach(id => { ARM_ART[id] = 1; });

/* The same wrapper the portraits use, so a weapon drops into a card, a reveal
   or an equip row without any of them knowing the difference. */
function armArt(w) {
  if (!ARM_ART[w.id]) return `<div class="art-wrap arm-art">${weaponSVG(w)}</div>`;
  /* The drawings are cut out and the SVG's own backing plate goes with it, so
     the rarity glow the shape used to carry is re-hung on the wrapper. */
  return `<div class="art-wrap arm-art painted r${w.rarity}" style="--armglow:${armPalette(w).hue}">`
       + weaponSVG(w)
       + `<div class="art-paint arm" style="background-image:url(img/arm/${w.id}.webp)"></div></div>`;
}
