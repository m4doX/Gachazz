/* Nightfold Vigil — content database.
   Everything the game is made of: elements, roles, the summon pool,
   enemy archetypes, zones and the observatory upgrades.
   Balance formulas live at the bottom of this file. */

const ELEMENTS = {
  ember:   { name: 'Ember',   glyph: '炎', hue: '#ff8257', soft: '#ffc9a8', deep: '#5a2318' },
  tide:    { name: 'Tide',    glyph: '水', hue: '#5bb6ff', soft: '#b6e2ff', deep: '#12324f' },
  verdant: { name: 'Verdant', glyph: '木', hue: '#6fd389', soft: '#bfeec4', deep: '#15402a' },
  gale:    { name: 'Gale',    glyph: '風', hue: '#7fe3d6', soft: '#c2f4ed', deep: '#143f3d' },
  lumen:   { name: 'Lumen',   glyph: '光', hue: '#ffd166', soft: '#fff0bd', deep: '#4e3a12' },
  umbra:   { name: 'Umbra',   glyph: '闇', hue: '#ae8bf5', soft: '#dbc9ff', deep: '#2d1c52' }
};

/* ember burns verdant, verdant breaks gale, gale drives tide, tide drowns
   ember. lumen and umbra answer each other.

   Gale was in ELEMENTS and on four characters and a whole zone, but it was
   not in this table at all, so it sat outside the game: a Gale character
   could never land the 1.35, and Shrieking Pass was the one zone nobody
   could ever bring a counter to. Rather than bolt it on, the three-cycle
   opens into a four, which keeps two of the three original readings word
   for word and gives every element exactly one thing it beats and one
   thing that beats it. */
const ELEMENT_BEATS = {
  ember: 'verdant', verdant: 'gale', gale: 'tide', tide: 'ember',
  lumen: 'umbra', umbra: 'lumen'
};

const ROLES = {
  striker:  { name: 'Striker',  mark: '◈', atk: 1.26, hp: 0.90, def: 0.95, spd: 104 },
  guard:    { name: 'Guard',    mark: '◘', atk: 0.76, hp: 1.42, def: 1.45, spd: 92  },
  mender:   { name: 'Mender',   mark: '✚', atk: 0.86, hp: 1.12, def: 1.05, spd: 98  },
  arcanist: { name: 'Arcanist', mark: '✦', atk: 1.16, hp: 0.86, def: 0.90, spd: 100 }
};

const RARITY = {
  3: { stars: '★★★', hp: 700, atk: 70,  def: 34, cap: 60, dust: 30,  tone: 'r3' },
  4: { stars: '★★★★', hp: 900, atk: 94, def: 48, cap: 70, dust: 85,  tone: 'r4' },
  5: { stars: '★★★★★', hp: 1140, atk: 120, def: 62, cap: 80, dust: 220, tone: 'r5' }
};

/* ---------------------------------------------------------------- roster */
/* look: hair style + two hair tones, eye tone, skin, crest (head accessory) */

const CHARACTERS = [
  /* ——— five star ——— */
  {
    id: 'kagari', name: 'Reina', epithet: 'Crown of the Third Day', rarity: 5,
    element: 'ember', role: 'striker',
    look: { hair: 'twintails', h1: '#ff9a6b', h2: '#c94a2d', eye: '#ffd24a', skin: '#ffe2d0', crest: 'ears' },
    skill: { name: 'Foxfire Waltz', cd: 4, kind: 'multi', hits: 3, mult: 0.82, self: { atk: 0.30, turns: 3 },
      text: 'Three ribbons of foxfire at one foe, then burns hotter for a while.' },
    line: 'Keep up, would you? The fire does not wait.'
  },
  {
    id: 'shirayuki', name: 'Yukimi', epithet: 'Scarf of Quiet Snow', rarity: 5,
    element: 'tide', role: 'arcanist',
    look: { hair: 'hime', h1: '#dff0ff', h2: '#8fb9d8', eye: '#73c8f0', skin: '#fdeadf', crest: 'flower' },
    skill: { name: 'Hoarfrost Veil', cd: 5, kind: 'aoe', mult: 1.42, freeze: 0.55,
      text: 'Frost over every foe and drag their turn gauges backward.' },
    line: 'Snow falls the same on everyone. Be still.'
  },
  {
    id: 'yurine', name: 'Bliss', epithet: 'Heart in a Bubble', rarity: 5,
    element: 'lumen', role: 'mender',
    look: { hair: 'long', h1: '#fff0c0', h2: '#e0b65c', eye: '#8fe0c4', skin: '#ffe6d6', crest: 'halo' },
    skill: { name: 'Lanternlight', cd: 4, kind: 'heal', mult: 2.3, shield: 0.6,
      text: 'Mends the whole vigil and leaves a thin coat of light on them.' },
    line: 'Sit. I will not have you bleeding on the stones.'
  },
  {
    id: 'kuroha', name: 'Indigo', epithet: 'The Unamused Blade', rarity: 5,
    element: 'umbra', role: 'striker',
    look: { hair: 'ponytail', h1: '#6b5a96', h2: '#241a3d', eye: '#c9a4ff', skin: '#f5dccd', crest: 'ribbon' },
    skill: { name: 'Eclipse Step', cd: 4, kind: 'single', mult: 3.5, crit: 0.45,
      text: 'One cut from the blind side. Almost always finds the seam.' },
    line: 'Do not look for me. Look at what is missing.'
  },
  {
    id: 'sylvine', name: 'Sprout', epithet: 'Goggles and Grass', rarity: 5,
    element: 'verdant', role: 'guard',
    look: { hair: 'braid', h1: '#a7e0a0', h2: '#3f7a4e', eye: '#f2b3c4', skin: '#f8e0cd', crest: 'horns' },
    skill: { name: 'Bramble Ward', cd: 5, kind: 'shield', mult: 1.9, taunt: 3, def: 0.25,
      text: 'Thorn walls over the whole vigil, and she stands in front of them.' },
    line: 'Behind me. The thorns know whose side they are on.'
  },
  {
    id: 'hinagiku', name: 'Sable', epithet: 'Glance Over the Shoulder', rarity: 5,
    element: 'gale', role: 'arcanist',
    look: { hair: 'buns', h1: '#c8f6ee', h2: '#5fb3a8', eye: '#ffc46b', skin: '#ffe4d2', crest: 'flower' },
    skill: { name: 'Gale Chorus', cd: 4, kind: 'aoe', mult: 1.26, haste: 0.32,
      text: 'A cutting wind over every foe; the vigil moves sooner for it.' },
    line: 'One, two — and off we go!'
  },

  /* ——— four star ——— */
  {
    id: 'momoka', name: 'Momoka', epithet: 'Peachfire Alchemist', rarity: 4,
    element: 'ember', role: 'arcanist',
    look: { hair: 'bob', h1: '#ffc2cf', h2: '#e07a8e', eye: '#ff9a6b', skin: '#ffe6d8', crest: 'goggles' },
    skill: { name: 'Peachfire Bloom', cd: 4, kind: 'aoe', mult: 1.2, burn: 0.35,
      text: 'A sweet little detonation that keeps smouldering.' },
    line: 'It is supposed to pop. That is the whole idea.'
  },
  {
    id: 'nagi', name: 'Nagi', epithet: 'Tidewarden', rarity: 4,
    element: 'tide', role: 'guard',
    look: { hair: 'short', h1: '#8fd4ff', h2: '#3b6f9e', eye: '#4fc0d8', skin: '#f2dcc8', crest: 'ribbon' },
    skill: { name: 'Tidewall', cd: 5, kind: 'shield', mult: 2.1, selfOnly: true, taunt: 4,
      text: 'Raises a standing wave and dares the field to come at her.' },
    line: 'The sea takes the first hit. Always has.'
  },
  {
    id: 'suzuri', name: 'Suzuri', epithet: 'Inkwell Scribe', rarity: 4,
    element: 'umbra', role: 'arcanist',
    look: { hair: 'hime', h1: '#5b5278', h2: '#201b33', eye: '#9fe0d0', skin: '#f7e1d2', crest: 'flower' },
    skill: { name: 'Ink Sigil', cd: 4, kind: 'single', mult: 2.5, defDown: 0.22,
      text: 'Writes a flaw into the target, then leans on it.' },
    line: 'Hold still. I am getting your name down.'
  },
  {
    id: 'rinne', name: 'Rinne', epithet: 'Dawnbell Knight', rarity: 4,
    element: 'lumen', role: 'striker',
    look: { hair: 'ponytail', h1: '#ffe9a8', h2: '#d9a347', eye: '#7fb8ff', skin: '#ffe3cf', crest: 'horns' },
    skill: { name: 'Dawnbell Charge', cd: 4, kind: 'single', mult: 2.75, crit: 0.2,
      text: 'A running strike that rings on contact.' },
    line: 'Morning! I am afraid this part goes badly for you.'
  },
  {
    id: 'kotone', name: 'Kotone', epithet: 'Herbsong Apothecary', rarity: 4,
    element: 'verdant', role: 'mender',
    look: { hair: 'braid', h1: '#cfe8a0', h2: '#6f9440', eye: '#8fd0a0', skin: '#fbe2cc', crest: 'flower' },
    skill: { name: 'Herbsong', cd: 4, kind: 'heal', mult: 1.85,
      text: 'A hummed remedy. Tastes awful, works quickly.' },
    line: 'Drink it. No, all of it.'
  },
  {
    id: 'ayame', name: 'Ayame', epithet: 'Irisblade', rarity: 4,
    element: 'gale', role: 'striker',
    look: { hair: 'long', h1: '#bba7ef', h2: '#6b5aa8', eye: '#8fe3d4', skin: '#f6ddcb', crest: 'ribbon' },
    skill: { name: 'Iris Flurry', cd: 4, kind: 'multi', hits: 2, mult: 1.15,
      text: 'Two cuts so close together they sound like one.' },
    line: 'Petals first. Then the stem.'
  },
  {
    id: 'mikoto', name: 'Mikoto', epithet: 'Forgeheart Smith', rarity: 4,
    element: 'ember', role: 'guard',
    look: { hair: 'buns', h1: '#f0a98a', h2: '#9c4b2f', eye: '#ffcf5e', skin: '#f3d6bd', crest: 'goggles' },
    skill: { name: 'Forgeguard', cd: 5, kind: 'shield', mult: 1.3, taunt: 3, def: 0.2,
      text: 'Hammered plate for everyone, and she holds the line.' },
    line: 'Made it myself. It will hold.'
  },
  {
    id: 'tsukimi', name: 'Tsukimi', epithet: 'Moonviewing Priestess', rarity: 4,
    element: 'umbra', role: 'mender',
    look: { hair: 'long', h1: '#d8cdf5', h2: '#7a6bb0', eye: '#ffd98f', skin: '#fde6d8', crest: 'halo' },
    skill: { name: 'Moonblessing', cd: 4, kind: 'heal', mult: 1.6, shield: 0.5,
      text: 'Cool light over the vigil, and a little of it stays.' },
    line: 'The moon is out. Nothing truly ends tonight.'
  },

  /* ——— three star ——— */
  {
    id: 'hana', name: 'Hana', epithet: 'Petal Scout', rarity: 3,
    element: 'verdant', role: 'striker',
    look: { hair: 'twintails', h1: '#ffc9d8', h2: '#d87f99', eye: '#8fd0a0', skin: '#ffe4d2', crest: 'flower' },
    skill: { name: 'Petal Dash', cd: 4, kind: 'single', mult: 1.95, text: 'Quick in, quick out.' },
    line: 'Scouted it! Mostly!'
  },
  {
    id: 'sora', name: 'Sora', epithet: 'Skyward Apprentice', rarity: 3,
    element: 'gale', role: 'arcanist',
    look: { hair: 'short', h1: '#aee0ff', h2: '#5a8fbf', eye: '#9fe8dc', skin: '#f7e0cf', crest: 'ribbon' },
    skill: { name: 'Updraft', cd: 4, kind: 'aoe', mult: 0.95, text: 'Lifts the whole room an inch, badly.' },
    line: 'That was on purpose. Probably.'
  },
  {
    id: 'umi', name: 'Umi', epithet: 'Tidepool Acolyte', rarity: 3,
    element: 'tide', role: 'mender',
    look: { hair: 'bob', h1: '#9fdcef', h2: '#4d8fa8', eye: '#7fc8e8', skin: '#fbe0cd', crest: 'flower' },
    skill: { name: 'Brinewater', cd: 4, kind: 'heal', mult: 1.25, text: 'Salt water. It stings, then it helps.' },
    line: 'Hold still, this is the clean kind.'
  },
  {
    id: 'hotaru', name: 'Hotaru', epithet: 'Firefly Cadet', rarity: 3,
    element: 'lumen', role: 'striker',
    look: { hair: 'ponytail', h1: '#ffe9b0', h2: '#cfa04e', eye: '#a8e8c0', skin: '#ffe5d4', crest: 'halo' },
    skill: { name: 'Lantern Jab', cd: 4, kind: 'single', mult: 1.9, text: 'A bright, rude little strike.' },
    line: 'I glow when I am nervous. I am always nervous.'
  },
  {
    id: 'kasumi', name: 'Kasumi', epithet: 'Mistveil Sentry', rarity: 3,
    element: 'umbra', role: 'guard',
    look: { hair: 'hime', h1: '#8f87b8', h2: '#3a3157', eye: '#c0a8f0', skin: '#f4ddcd', crest: 'horns' },
    skill: { name: 'Veilguard', cd: 5, kind: 'shield', mult: 1.1, taunt: 3, text: 'Fog and a very stubborn stance.' },
    line: 'You will not get past. It is the only thing I am good at.'
  },
  {
    id: 'akane', name: 'Akane', epithet: 'Kindling Recruit', rarity: 3,
    element: 'ember', role: 'striker',
    look: { hair: 'short', h1: '#ff9f80', h2: '#b8452c', eye: '#ffcf5e', skin: '#ffe0cb', crest: 'ribbon' },
    skill: { name: 'Kindle', cd: 4, kind: 'single', mult: 1.85, burn: 0.25, text: 'Sets a small, enthusiastic fire.' },
    line: 'I can do the fire part! Just not the stopping part.'
  },
  {
    id: 'yuzu', name: 'Yuzu', epithet: 'Citrus Hedgewitch', rarity: 3,
    element: 'verdant', role: 'arcanist',
    look: { hair: 'buns', h1: '#f5e39a', h2: '#b09438', eye: '#8fd8a8', skin: '#fce4d0', crest: 'flower' },
    skill: { name: 'Sour Hex', cd: 4, kind: 'aoe', mult: 0.92, defDown: 0.14, text: 'Everything goes a bit bitter.' },
    line: 'It is a hedge. It has opinions.'
  },
  {
    id: 'shion', name: 'Shion', epithet: 'Harborkeep Novice', rarity: 3,
    element: 'tide', role: 'guard',
    look: { hair: 'braid', h1: '#a8c8ef', h2: '#4a6d99', eye: '#7fd0c0', skin: '#f6ddc9', crest: 'goggles' },
    skill: { name: 'Breakwater', cd: 5, kind: 'shield', mult: 1.15, taunt: 3, text: 'Stands where the water hits hardest.' },
    line: 'Harbour holds. That is the job.'
  }
];

/* The hand-drawn portraits in img/, keyed by character id. Artwork is a
   five-star privilege: a drawing is what marks the rarity apart from the
   generated faces, so nothing below five stars belongs in here. Every other
   character keeps the portrait the game draws itself, and art() skips the
   overlay entirely for them. Note an id never changes when a character is
   renamed, so Reina's file is still kagari.jpg.

   img/unused/ holds drawings with no five-star slot to sit in yet. */
const ART = {
  kagari: 'jpg', shirayuki: 'jpg', yurine: 'jpg',
  kuroha: 'jpg', sylvine: 'jpg', hinagiku: 'jpg'
};

const BY_ID = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));
const POOL = {
  3: CHARACTERS.filter(c => c.rarity === 3).map(c => c.id),
  4: CHARACTERS.filter(c => c.rarity === 4).map(c => c.id),
  5: CHARACTERS.filter(c => c.rarity === 5).map(c => c.id)
};

/* ----------------------------------------------------------------- zones */

const ZONES = [
  { name: 'Moonlit Glade',   art: 'glade', element: 'verdant', foes: ['Mossbead', 'Dewdrop', 'Thornjelly'],     boss: 'Mossfur the Unbothered' },
  { name: 'Hollow Tideway',  art: 'tideway', element: 'tide',    foes: ['Brinedrop', 'Reefbead', 'Tidejelly'],          boss: 'Brinewhisker the Damp' },
  { name: 'Cinder Reach',    art: 'cinder', element: 'ember',   foes: ['Cinderdrop', 'Slagbead', 'Emberjelly'],                boss: 'Cinderpaw the Unsinged' },
  { name: 'Shrieking Pass',  art: 'pass', element: 'gale',    foes: ['Gustdrop', 'Keening Bead', 'Scourjelly'],          boss: 'Galetail the Unruffled' },
  { name: 'Gilded Sanctum',  art: 'sanctum', element: 'lumen',   foes: ['Votive Drop', 'Giltbead', 'Choirjelly'],     boss: 'The Gilded Tabby' },
  { name: 'Nightfold Abyss', art: 'abyss', element: 'umbra',   foes: ['Folddrop', 'Unlit Bead', 'Starved Jelly'],      boss: 'The Nightfold, Asleep' }
];

const FOE_SHAPES = ['wisp', 'slime', 'beast'];

/* Every enemy in a wave is a drawing. Giving only the slime slot one left a
   painted blob standing between two flat vector foes, and the mismatch read
   as a bug rather than a style. Each zone names three of the five drawings,
   in the order of FOE_SHAPES, and no zone repeats one.

   There is no red or orange drawing, so colour alone cannot carry which
   element a zone is. A glow behind the art does that instead, which leaves
   the drawings themselves untouched. */
const FOE_ART = {
  verdant: ['glossy', 'spike',   'smoke'],
  tide:    ['smoke',  'crystal', 'glossy'],
  ember:   ['glossy', 'spike',   'crystal'],
  gale:    ['smoke',  'crystal', 'moon'],
  lumen:   ['glossy', 'crystal', 'spike'],
  umbra:   ['moon',   'crystal', 'glossy']
};
const BOSS_ART = 'boss.jpg';

/* --------------------------------------------------------------- armoury */
/* Weapons are bought, not summoned. One to a character; buy again to arm
   another. Each copy costs more than the last. */

const WEAPONS = [
  { id: 'dawnward', name: 'Dawnward Edge', rarity: 3, kind: 'sword', ember: 2600, seals: 0,
    mods: { atk: 0.12 }, text: 'A clean soldier\u2019s blade, nothing clever about it.' },
  { id: 'tidebreak', name: 'Tidebreak Guard', rarity: 3, kind: 'shield', ember: 2600, seals: 0,
    mods: { hp: 0.18 }, text: 'Heavy, honest, and always in the way.' },
  { id: 'emberfang', name: 'Emberfang', rarity: 4, kind: 'sword', ember: 19000, seals: 1,
    mods: { atk: 0.22, crit: 0.08 }, text: 'Holds an edge of heat long after the forge.' },
  { id: 'censer', name: 'Moonlit Censer', rarity: 4, kind: 'staff', ember: 19000, seals: 1,
    mods: { hp: 0.26, def: 0.14 }, text: 'Smoke that settles over wounds and stays there.' },
  { id: 'needle', name: 'Chrono Needle', rarity: 4, kind: 'needle', ember: 24000, seals: 2,
    mods: { spd: 0.15 }, text: 'Thins the moment just before a strike.' },
  { id: 'starcleaver', name: 'Starcleaver', rarity: 5, kind: 'greatsword', ember: 130000, seals: 6,
    mods: { atk: 0.38, crit: 0.15 }, text: 'Far too large for anyone sensible to carry.' },
  { id: 'aegis', name: 'Vigil Aegis', rarity: 5, kind: 'shield', ember: 130000, seals: 6,
    mods: { hp: 0.46, def: 0.30 }, text: 'Nothing has come through it yet. Nothing.' },
  { id: 'resonator', name: 'Nightfold Resonator', rarity: 5, kind: 'staff', ember: 190000, seals: 10,
    mods: { atk: 0.28, cd: 1 }, text: 'Skills come round a full turn sooner.' },

  /* Two more of each lower rarity, so a ten-pull at the armoury gate is not
     the same three things over and over. These are ordinary stock: the forge
     sells them like the rest. */
  { id: 'quillstaff', name: 'Quillstaff', rarity: 3, kind: 'staff', ember: 2600, seals: 0,
    mods: { atk: 0.10, def: 0.08 }, text: 'Light enough to write with, heavy enough not to.' },
  { id: 'glasspin', name: 'Glass Pin', rarity: 3, kind: 'needle', ember: 2800, seals: 0,
    mods: { spd: 0.09 }, text: 'It will break. Not today.' },
  { id: 'aurora', name: 'Aurora Fang', rarity: 4, kind: 'greatsword', ember: 21000, seals: 1,
    mods: { atk: 0.24, hp: 0.10 }, text: 'Cold light along the spine of it, always.' },
  { id: 'bulwark', name: 'Tidewall Bulwark', rarity: 4, kind: 'shield', ember: 20000, seals: 1,
    mods: { hp: 0.30, def: 0.16 }, text: 'A door that decided to come along.' },

  /* ------------------------------------------------------------ signatures

     One per five-star, carrying what that character already does rather than
     a bigger number: Sprout's holds a line, Sable's hurries everyone, Bliss's
     keeps people standing. `sig` names the owner, which is what the banner
     art and the sheet read to pair them up. `gate: true` keeps them out of
     the forge's shelves — the armoury gate is the only way to them, which is
     the entire point of a weapon banner. */
  { id: 'foxfire', name: 'Foxfire Crescent', rarity: 5, kind: 'sword', gate: true,
    sig: 'kagari', el: 'ember', mods: { atk: 0.34, crit: 0.12 },
    text: 'Three days of burning and not a mark on the hilt.' },
  { id: 'eclipse', name: 'Eclipse Edge', rarity: 5, kind: 'greatsword', gate: true,
    sig: 'kuroha', el: 'umbra', mods: { atk: 0.42, crit: 0.18 },
    text: 'Drawn once, in the dark, and nobody agrees on what happened.' },
  { id: 'hoarfrost', name: 'Hoarfrost Verse', rarity: 5, kind: 'staff', gate: true,
    sig: 'shirayuki', el: 'tide', mods: { atk: 0.32, cd: 1 },
    text: 'The quiet that arrives a moment before snow does.' },
  { id: 'chorus', name: 'Chorus Needle', rarity: 5, kind: 'needle', gate: true,
    sig: 'hinagiku', el: 'gale', mods: { spd: 0.20, atk: 0.20 },
    text: 'Everyone moves sooner. Nobody can say why.' },
  { id: 'lantern', name: 'Lanternheart', rarity: 5, kind: 'censer', gate: true,
    sig: 'yurine', el: 'lumen', mods: { hp: 0.40, def: 0.22 },
    text: 'Kept alight through every watch it has ever stood.' },
  { id: 'bramble', name: 'Bramblewall', rarity: 5, kind: 'shield', gate: true,
    sig: 'sylvine', el: 'verdant', mods: { hp: 0.50, def: 0.32 },
    text: 'Grew into the shape of a door and stayed there.' }
];

/* The armoury gate draws from here. Its five-star pool is the signatures and
   nothing else: a vow to one of them means the other five are what a missed
   vow gives you, which are all worth having. */
const WPOOL = {
  3: WEAPONS.filter(w => w.rarity === 3).map(w => w.id),
  4: WEAPONS.filter(w => w.rarity === 4).map(w => w.id),
  5: WEAPONS.filter(w => w.rarity === 5 && w.sig).map(w => w.id)
};
const WEAP = Object.fromEntries(WEAPONS.map(w => [w.id, w]));

/* A weapon's mods, written the way the shop should read them. */
function modLines(mods) {
  const names = { atk: 'attack', hp: 'health', def: 'defence', spd: 'turn speed', crit: 'critical rate' };
  const out = [];
  for (const k in mods) {
    if (k === 'cd') out.push('skills ready ' + mods[k] + ' turn sooner');
    else out.push('+' + Math.round(mods[k] * 100) + '% ' + names[k]);
  }
  return out.join(', ');
}

/* ----------------------------------------------------------------- rites */
/* Bought with gems, so every rite is a pull you chose not to take. */

const RITES = [
  { id: 'plenty', name: 'Rite of Plenty', cost: 1600, mins: 30, mods: { income: 1.0 },
    text: 'The well runs double for half an hour, awake or away.' },
  { id: 'fury', name: 'Rite of Fury', cost: 2200, mins: 20, mods: { atk: 0.45 },
    text: 'Every character strikes 45% harder for twenty minutes.' },
  { id: 'ward', name: 'Rite of Warding', cost: 2200, mins: 20, mods: { hp: 0.55 },
    text: 'Every character carries 55% more health for twenty minutes.' },
  { id: 'haste', name: 'Rite of Haste', cost: 2800, mins: 20, mods: { spd: 0.30 },
    text: 'The whole vigil takes its turns 30% sooner, twenty minutes.' }
];
const RITE = Object.fromEntries(RITES.map(r => [r.id, r]));

/* ----------------------------------------------------------- observatory */

const UPGRADES = [
  { id: 'starwell', name: 'Starwell', max: 40, base: 220, growth: 1.25, per: 0.16,
    text: 'Deepens the well. +16% gems per minute, each level.' },
  { id: 'emberforge', name: 'Goldforge', max: 40, base: 200, growth: 1.25, per: 0.16,
    text: 'Stokes the forge. +16% gold per minute, each level.' },
  { id: 'prism', name: 'Astral Prism', max: 25, base: 520, growth: 1.34, per: 0.09,
    text: 'Focuses the vigil. +9% attack for every character, each level.' },
  { id: 'sigil', name: 'Ward Sigil', max: 25, base: 480, growth: 1.34, per: 0.10,
    text: 'Reinforces the ward. +10% health for every character, each level.' },
  { id: 'chrono', name: 'Chronoglass', max: 15, base: 900, growth: 1.42, per: 0.05,
    text: 'Thins the hour. +5% turn speed for every character, each level.' },

  /* The one upgrade paid for in gems, and the one with no real ceiling. Every
     other sink in the game runs dry: the roster fills, resonance caps at VI,
     the other upgrades complete. Gems kept arriving after that and had nothing
     left to buy. This takes them for as long as a player cares to feed it —
     and always gives something back. Growth came down from 1.15 to 1.112 and
     now to 1.09: measured at stage 48, the 100th level alone cost eleven days
     of idling at 1.112, so the bar simply stopped moving. At 1.09 the whole
     120 levels is about 97 days of idling at stage 48 and 20 at stage 80 —
     still the longest road in the game, but a road. */
  /* Gold's twin of the Long Vigil, and for the same reason. Everything gold
     buys is finite: the five upgrades above, the roster, the weapons, the
     forge. Measured, that is 55 million in total — a day and a half of idling
     at stage 48, five hours at stage 80, and then gold arrives forever with
     nothing left to want. This takes it for as long as anyone cares to feed
     it. Growth of 1.07 sits well above the 2.5% it hands back, so it can
     never pay for itself; it only ever converts a surplus into depth. The
     first draft used 1.085 over 200 levels, which measured out at 8,194 days
     for the last one even at stage 120: not a ceiling, a joke. */
  { id: 'deepwatch', name: 'The Deepwatch', max: 120, base: 2000000, growth: 1.07, per: 0.025,
    text: 'Keep the watch deeper. +2.5% attack and health for every character, each level.' },

  { id: 'vigil', name: 'The Long Vigil', max: 120, base: 1800, growth: 1.09, per: 0.035, pay: 'gems',
    text: 'Stand the watch longer. +3.5% attack and health for every character, each level.' }
];

/* -------------------------------------------------------------- formulas */

const F = {
  /* character stats */
  statAt(base, level) { return base * (1 + 0.085 * (level - 1)); },
  resonanceMult(r) { return (1 + 0.08 * r) * (r >= 6 ? 1.25 : 1); },
  levelCost(level, rarity) {
    return Math.round(30 * Math.pow(level, 1.35) * (1 + (rarity - 3) * 0.30));
  },

  /* enemies */
  foeHp(stage, kind)  {
    const m = kind === 'boss' ? 4.6 : (kind === 'beast' ? 1.25 : kind === 'slime' ? 1.1 : 0.8);
    return Math.round(480 * Math.pow(1.118, stage - 1) * m);
  },
  foeAtk(stage, kind) {
    const m = kind === 'boss' ? 1.38 : (kind === 'beast' ? 1.12 : kind === 'wisp' ? 0.9 : 1);
    return Math.round(44 * Math.pow(1.095, stage - 1) * m);
  },
  foeDef(stage)  { return Math.round(22 * Math.pow(1.09, stage - 1)); },
  foeSpd(kind)   { return kind === 'boss' ? 96 : kind === 'wisp' ? 112 : kind === 'beast' ? 102 : 88; },

  /* a rough number the player can compare against their team power */
  stageDemand(stage) {
    return Math.round((F.foeHp(stage, 'beast') * 1.3 + F.foeAtk(stage, 'beast') * 12) / 10) * 10;
  },

  /* Income is geometric in depth, because everything it buys is geometric too.

     It used to be linear, and that was the game's deepest fault. A stage
     deeper cost about 1.57x the gems of the one before it and paid 1.02x
     more, so the gap widened by half again EVERY stage: invisible at stage
     10, an outright wall by 48. Measured at depth 48, building the income
     engine from nothing took 61 hours of idling and the Long Vigil's 80th
     level took 91 days. The same two now take 40 minutes and 38 hours.

     Gems climb at 1.035 and gold at 1.05 — gold faster because gold is what
     the ceilinged upgrades eat, while gems feed the endless one and should
     stay worth something. The early game barely moves: x1.03 at depth 1,
     x1.19 by depth 5. The clear rewards carry the same factors so that
     playing actively keeps paying the ~1.8x over idling that it always did. */
  clearStarlight(stage, boss) { return Math.round((16 + 5.2 * stage) * Math.pow(1.035, stage) * (boss ? 2.6 : 1)); },
  clearEmber(stage, boss)     { return Math.round((34 + 12 * stage) * Math.pow(1.05, stage) * (boss ? 2.6 : 1)); },

  /* idle income per second, from the deepest stage held */
  idleStarlight(depth) { return (0.40 + 0.30 * depth) * Math.pow(1.035, depth); },
  idleEmber(depth)     { return (0.95 + 0.75 * depth) * Math.pow(1.05, depth); },

  upgradeCost(u, level) { return Math.round(u.base * Math.pow(u.growth, level)); },

  /* A weapon's printed mods are what it gives at level 1, unrefined; both of
     these multiply them. The numbers are far gentler than a character's own
     levelling because a mod is a BONUS on top of a multiplier, not a stat:
     scaling 0.42 attack the way a character scales would end at +320%. Fully
     levelled and fully refined comes to about 3.8x the printed figure, which
     is a real prize without making the character carrying it incidental. */
  armLevelCost(level, rarity) { return Math.round(45 * Math.pow(level, 1.32) * (1 + (rarity - 3) * 0.35)); },
  armGain(level, ref) { return (1 + 0.015 * (level - 1)) * (1 + 0.15 * ref); },

  /* a bought duplicate costs more the deeper the resonance already runs */
  dupePrice(rarity, res) {
    return Math.round(({ 3: 130, 4: 430, 5: 1500 })[rarity] * (1 + res * 0.55));
  },

  /* damage. defence softens, it never cancels */
  damage(atk, mult, def, elemMult, critMult) {
    return Math.max(1, Math.round(atk * mult * elemMult * critMult * (450 / (450 + def))));
  },

  elementMult(a, b) {
    if (ELEMENT_BEATS[a] === b) return 1.35;
    if (ELEMENT_BEATS[b] === a) return 0.78;
    return 1;
  }
};

const COST = { one: 120, ten: 1100 };
const SEALS = { perWarden: 3, firstWarden: 12 };
const ARM_PRICE_GROWTH = 1.7;
const ARM_REF_MAX = 5;
/* What a spare copy is worth at the melting pot. Deliberately under the
   character table (30 / 85 / 220): a weapon can also be bought with gold,
   so paying too well for one would make the forge a dust mint. */
const ARM_DUST = { 3: 15, 4: 55, 5: 200 };
/* The gate's odds, all in one place.

   The first cut ran a flat 1.2% for 65 pulls before soft pity moved at all,
   so 46% of the time you paid 7,800 gems to watch nothing happen, and the
   character you actually vowed to took 134 pulls at the unlucky end. The dead
   stretch was the problem, not the ceiling: a ramp that starts at 45 is felt,
   a ramp that starts at 65 is only read about. `vow` is the chance a 5-star
   is the one you vowed to; miss it and the next is certain regardless. */
const PITY = { base: 0.02, hard: 65, soft: 45, softStep: 0.05, four: 10, vow: 0.65 };
const EXCHANGE = { 4: 600, 5: 2400 };
