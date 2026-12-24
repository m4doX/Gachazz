/* ---------------------------------------------------------------------------
   What's new.

   The version is on screen every time the page loads, because that is what
   was asked for. It is a panel over the dock rather than a full-screen
   interruption, it never blocks the battle behind it, and it carries its own
   switch: tick the box and it only speaks up when there is genuinely
   something new. Nobody should have to dismiss the same note twice a day.

   Entries are newest first and written for whoever plays, not whoever wrote
   the commit. "Fixed the thing where your team showed three people" beats
   "reform the vigil on team change".
--------------------------------------------------------------------------- */

const APP_VERSION = '2.18';

const CHANGELOG = [
  { v: '2.18', date: '24 Dec', title: 'Trials',
    notes: [
      'Three trials a day, on the Battle screen. Each is one hard warden with a condition: only the element it names can hurt it at all. Bring Verdant to the Choking Green or you will not scratch it.',
      'They pay shards and medals, once each per day. A trial borrows the arena for one fight and changes nothing else \u2014 not your stage, not your depth, none of the ladder\u2019s pay. Win or lose, the Vigil carries on where it left off.',
      'The point is to make the roster matter. Four of one element clears it fastest, one scrapes through, none cannot win at all.'
    ] },
  { v: '2.17', date: '24 Dec', title: 'Something to do today',
    notes: [
      'Three small goals a day, on the Battle screen: hold a few stages, open the gate, work the forge, strike the well, bring back expeditions, raise an upgrade. Each pays gems and shards, and finishing all three pays again with a medal on top.',
      'They turn over at your own midnight, not some other country\u2019s, and what they pay grows with how deep you are, so they are still worth collecting at stage fifty.'
    ] },
  { v: '2.16', date: '24 Dec', title: 'Expeditions',
    notes: [
      'New tab under Characters. Send the people who are not in your Vigil out on timed postings \u2014 one to eight hours \u2014 and they come back with dust, seals and some ember. Three postings are open at a time.',
      'Each posting asks for an element or a role. Sending who it asks for pays more, and so does having levelled them, but nothing is ever locked: a thin roster earns less, never nothing.',
      'The Vigil cannot be sent, and nobody can be in two places. Postings carry on while the game is shut.',
      'Worth about a fifth of what idling pays in ember, but dust and seals are the point \u2014 idling pays none of either.'
    ] },
  { v: '2.15', date: '24 Dec', title: 'Gale joins the wheel',
    notes: [
      'Gale was never in the element table. Gale characters could not land a strong hit on anything, and Shrieking Pass was the one zone you could never bring a counter to. The wheel is now ember \u2192 verdant \u2192 gale \u2192 tide \u2192 ember.',
      'This changes one old matchup: Verdant no longer beats Tide \u2014 Gale does. Verdant now beats Gale. Lumen and Umbra still answer each other.',
      'Every character sheet now says what that character is strong against and weak to, and roster cards show a small green \u25b2 or red \u25bc for how they fare in the zone you are actually standing in.'
    ] },
  { v: '2.14', date: '24 Dec', title: 'Summoning works again',
    notes: [
      'Yesterday\u2019s gate animation broke most summons: the screen went dark and empty and stayed there until you clicked it. Fixed. Three and four star pulls were the ones affected \u2014 about five in six of every pull you made.',
      'A gate that fails for any reason now closes itself and shows your cards. You paid for the pull; nothing should be able to strand it behind a curtain.'
    ] },
  { v: '2.13', date: '24 Dec', title: 'The gate takes its time',
    notes: [
      'A five-star character no longer simply appears. The light gathers from the edge of the gate, a star falls through it, hangs a moment, and breaks \u2014 about four seconds, the same length the forge takes for a five-star weapon. Four and three stars are unchanged.',
      'Escape or a click skips it at any point, as before, and the animation is skipped outright if your system asks for reduced motion.'
    ] },
  { v: '2.12', date: '24 Dec', title: 'Three things that were in the way',
    notes: [
      'Holding an upgrade button threw a new message on screen for every single level. The same message now lands once and counts itself \u2014 \u201cThe Long Vigil raised. \u00d714\u201d \u2014 and no more than four can ever be up at once.',
      'On a tablet, or any short window, the fighters were being cut off at the top and bottom. The arena was measured in pixels on a screen that is measured in neither; it now shrinks to fit instead of cropping. Checked at eighteen sizes from 320\u00d7568 to 2560\u00d71440.',
      'A character\u2019s own signature weapon now sits first in the equip list, in gold, with a star. Six characters have one and the only way to know which was to have memorised it.'
    ] },
  { v: '2.11', date: '24 Dec', title: 'A friend\u2019s card, properly',
    notes: [
      'The avatar on a friend\u2019s profile was a dot. It is the full portrait and frame now.',
      'Somebody who never set a name shows as their tag rather than as \u201cA watcher\u201d, which named nobody.',
      'And if you have not set a name yourself, Find now tells you, because your friends are the ones who see the gap.'
    ] },
  { v: '2.10', date: '24 Dec', title: 'Friend requests actually send',
    notes: [
      'Sending a friend request failed every time. The table was missing one line of permission on the server \u2014 nothing to do with your account.',
      'When something does go wrong now, the message says what went wrong instead of shrugging.'
    ] },
  { v: '2.9', date: '24 Dec', title: 'Friends has its own door',
    notes: [
      'Friends moved out of the profile and onto the top bar, next to Menu, where you can reach it without going through two screens first.',
      'It opens in three parts now: your friends, anything pending, and Find, which holds your own tag with a Copy button and the box for somebody else\u2019s.',
      'A green dot on the button when somebody has asked to be your friend, and the screen opens on whichever part most wants answering.',
      'Every empty list says what it is for and where to go next, instead of being empty.'
    ] },
  { v: '2.8', date: '24 Dec', title: 'Friends, and somewhere to complain',
    notes: [
      'You have a tag now \u2014 five letters, in Menu then Friends. Give it to somebody and they can add you.',
      'A friend\u2019s profile shows the same eight figures the menu shows you about yourself: how deep they are, what they have found, how many times they have tapped that well.',
      'There is a Leave feedback link at the foot of the menu. It goes to the person who makes this, and nobody else.',
      'The roles no longer carry a Chinese character nobody could read. They say Ember Striker and Verdant Guard, and the card has room round its text at last.',
      'Admin: unlock everything now unlocks everything. It was leaving characters at level 1, skipping the Long Vigil, and had never heard of the cosmetics shop.'
    ] },
  { v: '2.7', date: '24 Dec', title: 'The forge takes its time',
    notes: [
      'A five-star weapon no longer lands on the first swing. The smith works the metal first \u2014 three ringing taps, each brighter than the last \u2014 and only then swings properly, and the blow throws turning light across the whole screen.',
      'A three-star still takes a second and a bit. A five-star takes four. The skip works through all of it, as it always did.',
      'A five-star in the results now has a light running round its edge and a sheen crossing its face, so you can see which card it is before you have read a word.',
      'The weapons sit further off the edge of their cards. The blades were running into the border.',
      'The Store\u2019s armoury showed the same plain sword against every weapon in it. It shows the right one now.',
      'The version moved out of the middle of the menu and down to the foot of it, where it was always going to be less in the way.'
    ] },
  { v: '2.6', date: '24 Dec', title: 'Every weapon is painted',
    notes: [
      'All eighteen weapons now have real artwork instead of the drawn shapes \u2014 in the armoury, on the banner, in the shop, on the forge screen and in every reveal.',
      'The rarity still reads at a glance: three stars are plain steel and wood, four carry one strong colour, five glow and have pieces that float.',
      'The six signatures look like the character who carries them. Foxfire Crescent is lacquer and foxfire, Hoarfrost Verse is a book frozen mid-page, Bramblewall is grown rather than forged.',
      'The whole set is 726 KB, which is less than one of the zone backdrops.'
    ] },
  { v: '2.5', date: '24 Dec', title: 'The banner reads properly now',
    notes: [
      'The summon banner was showing a horizontal band across the character\u2019s eyes \u2014 forehead gone, chin gone. The drawings are 4:5 and the banner is nearly 2:1, so filling one with the other had to crop that hard.',
      'The portrait now has a frame of its own at the drawing\u2019s own shape, so nothing is cut off, and the painted banner fills the space beside it with the name on top. Same for the weapon banner.'
    ] },
  { v: '2.4', date: '24 Dec', title: 'Somewhere to actually stand',
    notes: [
      'The six zones are painted now. Moonlit Glade is a standing stone circle under the moon, the Tideway is a flooded sea cavern, Cinder Reach is cracked lava field, the Pass is a snowbound rope bridge, the Sanctum is a candlelit hall and the Abyss is broken stone adrift under a black sun. Walking from one into the next fades between them.',
      'The arena stopped being a box. Your four and the three in front of them now stand in the place itself instead of on a dark slab laid over it.',
      'The two gates got their own rooms: the star gate looks up through an observatory oculus, the forge opens onto an anvil and a lit hearth. Both are framed in gold filigree.',
      'Both banners are painted behind the character and the weapon — silk and gold for one, struck steel for the other.',
      'New in Finery: seven profile banners, from a still lake under petals to black lacquer and gold leaf. They sit behind your name and face. Priced across all four currencies, same as the frames.',
      'All of it is under a megabyte for the whole game, and only the zone you are standing in is ever fetched.'
    ] },
  { v: '2.3', date: '24 Dec', title: 'A face of your own, and somewhere for the money to go',
    notes: [
      'New: your profile. Pick any character you own as your face, give yourself a name, wear a frame and a title. The frame shows on the menu button, so it is always on screen.',
      'New in the Store: Finery. Ten frames, four of which move, and ten titles. Prices are spread across all four currencies on purpose, so none of them dies.',
      'Six titles are earned rather than bought \u2014 reach stage 50, find every character, refine a weapon to V, and so on. You are told the moment one is yours.',
      'New upgrade: The Deepwatch. Gold had 55 million of things to buy and then nothing forever \u2014 five hours of idling at stage 80. This takes gold for as long as you care to feed it.',
      'The Long Vigil got cheaper per level. At stage 48 the 100th level used to cost eleven days of idling, so the bar stopped moving; the whole 120 levels now runs about 97 days instead of 822.',
      'Echo Dust can be ground into gems at the Font. It used to be earned forever and spent only on duplicates, which run out.'
    ] },
  { v: '2.2', date: '24 Dec', title: 'The melting pot',
    notes: [
      'Spare weapon copies past refinement V can be melted down into Echo Dust \u2014 15, 55 or 200 by rarity \u2014 which buys character duplicates in the Store.',
      'Melting never touches a copy somebody is carrying, never takes your last one, and asks twice.',
      'Fixed: the forge used to charge by how many copies you were holding, so anything that used one up reset the price. It now charges by how many it has already made you.'
    ] },
  { v: '2.1', date: '24 Dec', title: 'A shelf for the armoury',
    notes: [
      'Characters now has two tabs. The Armoury pane is the roster pane with weapons in it \u2014 same cards, filters, rarity glow, sheet and press-and-hold levelling.',
      'Weapons level on gold, and duplicates refine them up to V. Refining consumes a spare copy, so every duplicate is a real choice: a second weapon, or a deeper one.',
      'A character sheet now quotes what their weapon actually gives at its level, not the numbers printed on the box.'
    ] },
  { v: '2.0', date: '24 Dec', title: 'The armoury gate',
    notes: [
      'A second summoning banner, for weapons. Six signatures, one for each five-star, carrying what that character already does.',
      'Signatures only come from the gate \u2014 the forge does not stock them.',
      'Same odds as the character banner, but its own pity, so a run of weapon pulls never quietly pays off a character.',
      'Its own animation: two bars of light close, strike, and throw embers that arc and fall.'
    ] },
  { v: '1.9', date: '24 Dec', title: 'Income that keeps up',
    notes: [
      'Everything you buy got more expensive the deeper you went, but income barely moved \u2014 the gap widened about half again every single stage. Invisible at stage 10, a wall by stage 48.',
      'Gems and gold now grow with depth the way their costs do. At stage 48 the Goldforge went from 61 hours of idling to 40 minutes.',
      'Active play still pays roughly twice what idling does, exactly as before.'
    ] },
  { v: '1.8', date: '24 Dec', title: 'Hold, scroll, and a word about saving',
    notes: [
      'Press and hold any upgrade to keep buying. It speeds up the longer you hold and stops at the ceiling.',
      'Fixed: on a phone the ten-pull results could not be scrolled, so the bottom rows were unreachable.',
      'The menu now says when your game last saved. It saves itself every ten seconds \u2014 there is nothing to press.'
    ] },
  { v: '1.7', date: '24 Dec', title: 'Admin tools, and two things that bit',
    notes: [
      'Admin accounts: see every player, grant currency or weapons, ban and unban, with a notice the banned player actually sees.',
      'A gold MAX badge on the card when a character is fully resonated, plus a Maxed filter \u2014 no more opening each one to check.',
      'Fixed: signing out left your progress on the device, so the next account to sign in on that browser inherited it.',
      'Fixed: "Sign in to save" needed you to close the menu by hand first.'
    ] },
  { v: '1.6', date: '24 Dec', title: 'The battle became the screen',
    notes: [
      'The whole layout was rebuilt. The fight never leaves the screen now \u2014 everything else is a dock beside it on a computer, or under it on a phone.',
      'Summoning got a shorter dry stretch: the base rate doubled and the ramp starts at 45 pulls instead of 65. The pull that gets you there went from about 71 on average to about 43.',
      'Fixed: a gold ring that only appeared around Summon, a team of four that fought as three, and enemies you could see straight through.'
    ] },
  { v: '1.5', date: '24 Dec', title: 'Drawing the enemies',
    notes: [
      'Five slimes and a cat, hand-drawn, for every foe and every warden.',
      'Wardens are named after the cat that is actually fighting you.',
      'Fixed: only the first foe in a wave got a drawing, so a line-up looked half-finished.'
    ] },
  { v: '1.4', date: '24 Dec', title: 'The gate opens properly',
    notes: [
      'Summoning has an animation: a star falls and breaks, gold for a five-star, violet for a four. There is a skip toggle, and it respects reduced-motion settings.',
      'Eleven hand-drawn portraits, used for the five-stars.',
      'Gems got somewhere to go besides summoning, and the currency rename finished.',
      'Fixed: five-star cards turned up invisible, and portraits rendered as black silhouettes.'
    ] },
  { v: '1.3', date: '24 Dec', title: 'A name you can read',
    notes: [
      'Characters redrawn. Vigil, Keep and Observatory became Battle, Characters and Upgrades. Starlight, Ember and Echo Dust became names that say what they buy.',
      'Enemies show their health.',
      'Three skins to choose from: Midnight, Sakura and Neon.'
    ] },
  { v: '1.2', date: '23 Dec', title: 'Accounts',
    notes: [
      'Optional sign-in, so your progress follows you between devices. The game still works perfectly well without one.'
    ] },
  { v: '1.1', date: '23 Dec', title: 'The Store',
    notes: [
      'Weapons, duplicates and permanent buffs to spend on.',
      'Five-stars got a glowing border, four-stars a softer one.'
    ] },
  { v: '1.0', date: '23 Dec', title: 'Nightfold Vigil',
    notes: [
      'Farm, summon, collect duplicates to grow stronger, and push deeper. The first version.'
    ] }
];

const VER_KEY = 'nightfold.seen', VER_MODE = 'nightfold.vershow';

function verMode() {
  try { return localStorage.getItem(VER_MODE) === 'new' ? 'new' : 'always'; } catch (e) { return 'always'; }
}
function verSeen() {
  try { return localStorage.getItem(VER_KEY) || ''; } catch (e) { return ''; }
}
function markSeen() {
  try { localStorage.setItem(VER_KEY, APP_VERSION); } catch (e) {}
}

function entryHTML(e, open) {
  return `<details class="rel"${open ? ' open' : ''}>
    <summary><b>v${e.v}</b> <span>${esc(e.title)}</span><i>${esc(e.date)}</i></summary>
    <ul>${e.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
  </details>`;
}

function paintWhatsNew() {
  const fresh = verSeen() !== APP_VERSION;
  $('wn-head').textContent = fresh && verSeen() ? 'Updated since you were last here' : 'What\u2019s new';
  $('wn-ver').textContent = 'v' + APP_VERSION;
  $('wn-list').innerHTML = CHANGELOG.map((e, i) => entryHTML(e, i === 0)).join('');
  $('wn-quiet').checked = verMode() === 'new';
}

function openWhatsNew() {
  paintWhatsNew();
  $('whatsnew').hidden = false;
}
function closeWhatsNew() {
  $('whatsnew').hidden = true;
  markSeen();
}

/* Shown on every load by default. The one exception is a brand-new player:
   they are being handed a four-character team and two free summons in the
   same second, and a list of things that changed before they arrived is not
   what that moment needs. */
function bootWhatsNew(firstEver, behindWelcome) {
  if (firstEver) { markSeen(); return; }
  if (verMode() === 'new' && verSeen() === APP_VERSION) return;
  /* The offline-earnings card is already on screen after a long absence.
     Two panels stacked on arrival is one too many, so this waits its turn. */
  if (behindWelcome && !$('welcome').hidden) {
    $('welcome-ok').addEventListener('click', () => setTimeout(openWhatsNew, 180), { once: true });
    return;
  }
  openWhatsNew();
}

function wireWhatsNew() {
  $('wn-close').addEventListener('click', closeWhatsNew);
  $('whatsnew').addEventListener('click', e => { if (e.target.id === 'whatsnew') closeWhatsNew(); });
  $('wn-quiet').addEventListener('change', e => {
    try { localStorage.setItem(VER_MODE, e.target.checked ? 'new' : 'always'); } catch (err) {}
    toast(e.target.checked
      ? 'This will only open again when there is something new.'
      : 'This will open every time the page loads.');
  });
  const open = $('menu-version');
  if (open) open.addEventListener('click', () => { $('menu').hidden = true; openWhatsNew(); });
}
