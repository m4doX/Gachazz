# Nightfold Vigil

An idle summoning game that runs entirely in the browser. No build step, no
dependencies, no network calls — open `index.html` and it plays.

## The loop

1. **Farm.** The Starwell pours starlight and ember on its own, awake or not,
   for up to eight hours while the tab is shut. Tapping it in a quick rhythm
   builds a resonance multiplier and pays more.
2. **Summon.** Starlight buys pulls at the Nightfold Gate. 22 characters across
   three rarities, with a pity counter (★5 certain at 65, soft pity from 45)
   and a vow system — half of every ★5 is the one you vowed to, and the half
   you miss makes the next one certain.
3. **Duplicate.** A repeat copy raises that character's resonance to VI, each
   step adding stats and sharpening their skill. Past VI, copies melt into
   echo dust, which buys any ★4 or ★5 outright at the Starforge.
4. **Fight.** A team of four auto-battles through numbered stages: an ATB
   turn gauge, six elements on a weakness cycle, four roles, and a warden
   every tenth stage. Every stage you hold raises your passive income, which
   funds the next round of summons. Wardens also drop warden seals.
5. **Spend.** The Store has three counters. The **Armoury** forges armaments
   (one to a character, each further copy dearer than the last) paid for in
   ember and warden seals. **Rites** are timed buffs bought with starlight, so
   each one is a summon you chose not to take. The **Starforge** turns echo
   dust into a deeper resonance on someone you have, or recruits a ★4 or ★5
   you don't.

## Files

| Path | What is in it |
| --- | --- |
| `index.html` | The shell — resource bar, stage, dock, nav — and the five dock views |
| `css/game.css` | The whole visual system; design tokens at the top |
| `js/data.js` | Characters, elements, zones, upgrades, balance formulas |
| `js/portrait.js` | Every portrait, enemy and weapon, drawn as parameterised SVG |
| `js/engine.js` | Save state, idle income, summon pool, auto-battle |
| `js/ui.js` | Rendering and input |
| `js/main.js` | Starfield, the clock, boot |

Every face below five stars is generated from a handful of parameters in
`js/data.js` — hair style, two hair tones, eye colour, skin, head crest — and
drawn by `portraitSVG()`. The five-stars and the enemies are drawings; see
`img/README.md`.

## Layout

The battle never leaves the screen. It is not a tab you visit: `#stage` sits
outside every view and stays mounted on all five, because a fight you cannot
see is a fight you stop caring about. Everything else opens in `#dock`, which
is the only part of the page that scrolls.

```
phone                          desktop (880px and up)
+----------------------+       +------+-------------+---------+
| resource bar    menu |       |      | bar               menu|
+----------------------+       | nav  +-------------+---------+
| STAGE  (44dvh)       |       | rail |    STAGE    |  DOCK   |
+----------------------+       |      |             | ~420px  |
| DOCK (scrolls alone) |       +------+-------------+---------+
+----------------------+
| Battle Heroes ... nav|
+----------------------+
```

`show()` writes the chosen tab to `document.documentElement.dataset.view`, and
the CSS keys off it: which chips the bar shows, whether the stage is at full
height or collapsed to a strip you can tap to get back, and how wide the dock
runs. On a phone the stage holds 44dvh on Battle and about 190px elsewhere.

Two things are easy to break here:

* The stage is sized to the *worst* case, not the quiet one. A guard raising a
  shield adds a bar to every unit, so that row is always present and simply
  invisible until used. Take that out and the arena clips mid-fight.
* `renderStore()` runs every three seconds while the Store is open, to keep
  prices and rite timers honest. The open sub-tab lives in `storeTab` in
  `js/ui.js`, and the sub-tab buttons are static markup, so a re-render cannot
  throw you back to the Armoury or lose your place in a list.

## Look and feel

Three visual directions ship in `css/game.css`, switched from the buttons in
the menu panel and remembered per browser:

| | |
| --- | --- |
| **Midnight** | night observatory — ink indigo, candle gold, serif display |
| **Sakura** | soft daylight — cream and blossom pink, rounded, airy |
| **Neon** | city after dark — near-black violet, magenta and cyan, hard edges |

Each one only re-points the design tokens at the top of the file. Nothing in
the skins block touches layout, so settling on one means deleting the other
two blocks and the switcher.

Sakura is the exception worth knowing about: it is a light theme, but the
stage keeps its night sky, a lit window onto the field. Everything written on
the stage therefore needs a light colour of its own in that block.

## Character art

The six five-star characters use hand-drawn artwork from `img/`, named after
the character id — a drawing is what sets the rarity apart. Everyone below
them is drawn in code by `js/portrait.js` from five values
on each character — two hair colours, an eye colour, a skin tone, a hairstyle
and a crest — so a character without art still has a face and the game never
shows a broken image. See `img/README.md` to add more.


## Admin

An account with `profiles.is_admin` set sees an **Admin** entry in the menu: a
screen for setting its own purse, unlocking everything, and managing the other
players — ban and lift, make and unmake admins, erase a save, and hand out
currency, armaments or characters.

**None of it is enforced in the browser.** `js/admin.js`, `index.html` and the
publishable key are all public, so any player can read the admin screen's code
and fire the same requests at the same endpoints. Every rule that matters is a
row-level policy in `supabase/migrations/0002_admin.sql`, applied by Postgres
against `auth.uid()` from a signed token. The screen is a convenient way to
ask; the database decides. Hiding the button is tidiness, not security.

Two things follow from the game being a static page:

* **A ban stops cloud saving, not playing.** The game runs in the browser off a
  localStorage save and no static site can take that away. The ban ends the
  account's hold on its cloud slot and tells the player why, which is the
  honest maximum. A banned account can still *read* its save, so progress is
  not destroyed and the client can explain itself.
* **Gifts are queued, not written.** A player's browser pushes its whole state
  every ten seconds, so writing into someone else's save row would be undone
  within ten seconds, silently, whenever they happened to be playing. An admin
  inserts a row in `grants` instead; the player's client claims it on load and
  once a minute thereafter, applies it, and stamps it applied.

To create the first admin: make the account first (sign up in the game, or in
the Supabase dashboard under Authentication → Users), run the migration, then
— separately, not in this repository, which is public —

    update public.profiles set is_admin = true
     where email = 'your address'
     returning email, is_admin;

`profiles` mirrors `auth.users` and has no row for an account that does not
exist, so this matches nothing until the account is made. Keep the
`returning`: without it an update that matched nothing reports "Success. No
rows returned", which reads exactly like one that worked.

## Signing out

Signing out clears this device and starts a fresh vigil. It is not tidiness:
the save used to stay behind, so the next person to make an account on the
same browser inherited the previous player's characters and depth whole.

The clear happens **only when the final push is known to have landed**. If it
failed — offline, or refused because the account is banned — the device keeps
the progress and says so, because erasing then would erase the only copy.

## The two gates

The Summon screen holds two banners behind sub-tabs. They run **the same
odds** — one `pityMarkup` builds both bars, and `rollWeaponOnce` is
deliberately the same shape as `rollOnce` — but each keeps its own counters
(`wpity5`, `wpity4`, `wguar`, `wfocus`). Sharing pity would mean a run of
weapon pulls quietly paying off a character, which is not a bargain either
banner offered.

The six **signatures**, one per five-star, carry `gate: true` and are filtered
out of the forge's shelves: the armoury gate is the only way to them, which is
the entire point of a weapon banner. A duplicate weapon is a second copy to
hang on a second character, not a resonance.

`js/armory.js` draws all eighteen weapons from six shapes, tinted by the
owner's element. The portraits' hard-won rule applies here too: **gradient ids
are unique per drawing, not per weapon**, because the same weapon appears in a
card, a reveal and an equip row at once.

The armoury has its own animation, `playForge`. A weapon should not arrive the
way a person does: instead of a star falling and breaking, two bars of light
close on the centre, strike, and throw embers that *arc* — they have weight and
fall back — while heat climbs out of the anvil line. Same skip, same reduced-
motion rule, same guarantee that the cards arrive however it ends.

## What's new, and the version

`js/changelog.js` holds `APP_VERSION` and the whole release history, written
for whoever plays rather than whoever wrote the commit. **Bump `APP_VERSION`
and add an entry whenever you ship something a player would notice** — it is
the one file a change here must not forget.

The panel opens on every page load, which is what was asked for. Two things
keep that from being a nuisance: it carries its own switch ("only open this
when there is something new", stored in `nightfold.vershow`), and the switch
and the Close button are both `position: sticky` so neither is buried under
thirteen releases. A brand-new player never sees it — they are being handed a
team and two free summons in the same second — and a returning one sees the
offline-earnings card first, with this waiting behind it.

`nightfold.seen` records the last version read, so even on the quiet setting
a genuine update still opens the panel, headed "Updated since you were last
here".

## Two halves of one collection

The Characters screen has the same two sub-tabs as Summon, for the same
reason: a weapon you can pull is a thing you collect, and a thing you collect
needs a shelf, a level and a use for its duplicates. The armoury pane is the
roster pane with weapons in it — same cards, same rarity glow, same filters,
same sheet, same press-and-hold levelling.

One difference, and the sheet says it out loud: **refining eats the spare
copy.** A character cannot stand in two posts at once, so a duplicate of one
has nothing better to do than deepen them. A weapon can be carried by a
second character, so every duplicate is a real choice — a second weapon, or a
deeper version of the one you have. The last copy can never be consumed.

Levels and refinement live in `state.armLv` and `state.armRef`, beside
`state.arms` rather than inside it: the counts have always been a plain tally
and a dozen places read them that way, so two new maps migrate from any old
save without touching one of them. Both are clamped on load, and entries for
weapons that no longer exist are dropped.

`F.armGain` is deliberately far gentler than a character's own levelling
(about 3.8x the printed figure at level 80, refinement V) because a weapon mod
is a BONUS on a multiplier, not a stat — scaling 0.42 attack the way a
character scales would end at +320% and make whoever carried it incidental.
`cd` does not scale at all: it is a whole turn off a cooldown, and multiplying
it would hand a refined staff twelve free turns.

Capping a five-star weapon costs about 1.42x what capping a five-star
character costs, so it reads as a second investment in someone rather than a
formality.

## The artwork, and where it hides

Nineteen pictures live under `img/`, and the whole set is under a megabyte:

| folder | what | size |
| --- | --- | --- |
| `zone/` | six stage backdrops, 1152x864 | ~400 KB total |
| `gate/` | the two summon rooms, square | 140 KB |
| `banner/` | the two banner backings, 2:1 | 144 KB |
| `plate/` | seven profile banners, 4:1 | 237 KB |
| `arm/` | eighteen weapons, 4:5 cut-outs | 726 KB |
| `bg/`, `ui/` | page nebula, paper grain, filigree | 95 KB |

All WebP. The originals were JPEG and PNG; `img/unused/` still holds the
drawings nobody found a home for.

Two things about this that will bite if you forget them.

**CSS `url()` resolves against the stylesheet, not the page.** `game.css`
sits in `css/`, so every path in it is `../img/...`. Inline styles written
from JavaScript resolve against the document, so those are `img/...` with
no prefix. Both forms are in the codebase and both are correct where they
are. Getting this wrong fails silently: the rule parses, the image 404s,
and you see the colour underneath.

**Only one zone backdrop is ever fetched.** `setStageArt()` in `js/ui.js`
keeps two stacked layers and swaps the one that is not showing, so walking
between zones cross-fades. Loading all six up front would be most of a
megabyte on a phone for five pictures nobody is looking at.

The scrim over each backdrop is not decoration. The stage head sits top
left and the two buttons sit along the bottom, so both ends are darkened
and the middle is left alone. Sakura is a light skin and gets its own
scrim built from the opposite colour, or white text lands on a white
cathedral floor.

## Friends and feedback need a migration run

`supabase/migrations/0003_social.sql` adds the tag, the friend ties and the
feedback table. Until somebody runs it in the Supabase SQL editor the two
screens open and say they need an account; they do not break.

**A policy is not a grant.** An RLS policy says which rows a role may
touch; it does not give the role the right to touch the table at all. That
is a plain `grant`, checked first, and a table without one refuses every
statement with `permission denied` before a single policy is consulted.
0001 and 0002 both grant. 0003 shipped without, so every friend request
failed. Any new table in here needs its `revoke ... from anon` and its
`grant ... to authenticated` in the same breath as its policies.

Two things in that file are deliberate and should stay that way.

Players get **no UPDATE policy on `profiles`**. That table holds `is_admin`
and `banned`, and any policy loose enough to let somebody set their own
display name is loose enough to let them make themselves an admin unless
every column is guarded by hand. They call `publish_card()` instead, a
security-definer function that writes three columns and no others.

**Nobody can list the player table.** Finding a person takes their exact
five-letter tag, which they have to give you. Without that restriction an
afternoon of guessing would walk the whole account roster, and emails are
in there.

The card a friend sees is a snapshot, pushed every ten minutes, not a live
read of their save. Figures ten minutes stale are fine; letting one account
read another's save is a much bigger door for a much smaller prize.


## The weapon art

Eighteen cut-outs in `img/arm/<id>.webp`, keyed to the weapon's own id, all
512x640. That is the drawing's 4:5, which is also the shape of the card,
the sheet, the banner slot and the reveal, so `contain` crops nothing
anywhere and one file serves every size.

`armArt()` in `js/armory.js` is the only place that decides, and that is
load-bearing. There used to be a second `weaponSVG` in `portrait.js` taking
`(kind, rarity)` while the real one takes the weapon object. Both are plain
globals, so whichever script loaded last won, and the Store's call still
used the old signature: every row in the armoury drew the same default
sword for months without a single error in the console. The dead copy is
gone. Do not add a second function with a name this file already uses.

`armArt()` It keeps the
generated shape in the markup and hides it with `visibility`, exactly as
the portraits do, because a hidden element still sizes its parent and a
removed one does not. Add a weapon to `data.js` without an image and it
falls back to its drawn shape on its own; no other file needs to know.

The glow behind each weapon is on the wrapper, not in the art. The drawn
shapes carried their own backing plate with a rarity-tinted radial on it,
and the cut-outs have no backing at all, so without `--armglow` on the
wrapper a five-star would have looked exactly as cheap as a three-star.

One wart: **Vigil Aegis**. The supplied drawing had its central motif
painted out in flat black, so `img/arm/aegis.webp` is the original with
that hole filled by carrying the surrounding rays inward and dimming them
toward the middle. It reads as a dark lens. Regenerating that one image
with a plain sunburst and no eye would be better than any amount of code.


## Why the banner portrait has a frame round it

The character drawings are 640x800. The banner hero is about 390x200. Fill
one with the other and you crop away 59% of the picture's height, which
lands as a band across the eyes with the forehead and chin gone.

Fitting the drawing whole instead is worse, and the reason is worth
remembering: **these drawings are pencil on white paper, not cut-outs.**
`background-size: contain` therefore lays a white rectangle across the
painted banner. Only the enemy art carries an alpha channel.

So the portrait keeps a 160x200 frame of its own, which is the drawing's
own 4:5 and crops nothing, and the banner art fills the rest with the name
over it. The weapon hero uses the same 160x200 slot, which is also the
shape the weapon artwork is being drawn to.

If cut-out character art ever arrives, the frame can go and the drawing can
stand on the banner directly.


## Finery, and why it had to exist

Measured, every sink in this game but one ran dry. Gold buys 55 million
pounds of things — five upgrades, the roster, the weapons, the forge — and
that is a day and a half of idling at stage 48, five hours at stage 80.
Echo Dust is earned forever but everything it bought was a duplicate, and
duplicates cap. Seals the same. Only gems had an endless home, and the Long
Vigil's 100th level cost eleven days of idling at stage 48, so the bar
stopped moving.

Three answers, all in `js/finery.js`, `js/data.js` and the Font:

- **Finery** — ten frames and ten titles, deliberately priced across all four
  currencies so none of them dies. Cosmetics are the honest endgame sink:
  they cost real earned money and they cannot unbalance a fight because they
  do nothing in one. Six titles are earned rather than sold.
- **The Deepwatch** — gold's twin of the Long Vigil. Growth of 1.07 sits well
  above the 2.5% it returns, so it can never pay for itself; it only converts
  a surplus into depth.
- **Grinding dust** at the Font, so Echo Dust always has somewhere to be.

Both endless upgrades were retuned after measuring them. A sink whose next
step costs more than any reachable income is not a sink, it is a wall with a
number on it.

A frame is a ring drawn **round** the portrait (`.av-ring`), not a border on
it: a border cannot animate independently of what it surrounds, and each
moving frame turns, breathes or sweeps while the face stays still. All of
them stop under `prefers-reduced-motion`.

## Where spare weapons go

Past refinement V a spare copy does nothing on the shelf, so the sheet offers
the **melting pot**: every spare copy becomes Echo Dust, which already buys
character duplicates in the Store. It never touches a carried copy and never
takes your last one, and it is a two-tap action because it cannot be undone.
The sheet says plainly that you should keep one copy back per character you
want carrying the weapon.

This exposed a real hole. `armPrice` charged by how many copies you were
HOLDING, so anything that consumed one quietly reset the price: buy, melt,
buy again at the base rate, forever — and refining had the same effect from
the moment it shipped. The forge now charges by how many it has already made
you (`state.armBought`), which is what the growth curve always meant. Old
saves seed it from what they hold, so no price moves.

Melt values (15 / 55 / 200) sit under the character table (30 / 85 / 220) on
purpose: a weapon can also be bought with gold, so paying full rate for one
would still make the forge a dust mint, just a slower one.

## The economy

Income is **geometric in depth**, because everything it buys is geometric too.
It was linear once, and that was the deepest fault in the game: a stage deeper
cost about 1.57x the gems of the one before and paid 1.02x more, so the gap
widened by half again every single stage. Invisible at stage 10, a wall by 48.

Measured at depth 48, before and after:

| | was | now |
|---|---|---|
| Goldforge 0 → 40, idling | 61 hours | 40 minutes |
| Astral Prism 0 → 25 | 4.4 hours | 13 minutes |
| The Long Vigil to level 80 | 91 days | 38 hours |
| The Long Vigil to its cap | 24,000 days | 111 days |

Gems climb at `1.035^depth` and gold at `1.05^depth` — gold faster, because
gold feeds the upgrades that have a ceiling while gems feed the one that does
not. The early game is untouched on purpose: x1.03 at depth 1, x1.19 by depth
5. Clear rewards carry the same factors, so playing actively still pays about
1.8x over idling, exactly as it did before.

The cost curves came down too: the income upgrades from 1.33 to 1.25, the stat
upgrades from 1.38 to 1.34, the Long Vigil from 1.15 to 1.112.

## Two traps worth knowing

**A centred overlay cannot be scrolled.** `place-content: center` on a
scrolling box puts the overflow half above the scroll origin, and no browser
will scroll there — on a phone the last cards of a ten-pull were simply
unreachable. `#reveal` is a plain scrolling block now, with an inner box that
takes `min-height: 100%` so it still centres while the haul is short.

**Press-and-hold repeats by selector, not by element.** Every purchase
re-renders its panel, so the button being held is destroyed and rebuilt
between repeats; the hold remembers `[data-up="..."]` and looks it up again
each time. The release's own click is swallowed in the capture phase, and
`isTrusted` is what separates it from the repeat's synthetic clicks — without
that test the guard eats its own clicks and the hold does nothing at all.

## Shipping a change

`index.html` loads its own scripts and stylesheet with a `?v=` on the end.
GitHub Pages serves them with `cache-control: max-age=600`, so without that a
browser can keep running a ten-minute-old build and a fix looks like it did
not work. **Bump every `?v=` in `index.html` on every push that touches a JS
or CSS file** — each release then has new URLs and lands on the next load.

Once per push, not once per sitting. Two deploys went out 25 minutes apart
both carrying `?v=15`, and anyone who had loaded the site in between kept the
first deploy's CSS and JS under URLs the second deploy reused: new HTML, old
everything else, a layout in pieces. The number is cheap. Reusing it is not.

    sed -i 's/?v=43/?v=44/g' index.html     # the current value is 43


## Where the money goes

Five currencies, and each wants a sink that outlasts the thing it was made for.

| | Earned by | Spent on |
| --- | --- | --- |
| **Gems** ⟡ | the well, stage clears | summons, rites, gold at the font, the Long Vigil |
| **Gold** ✦ | the well, stage clears | levels, armaments, every other upgrade |
| **Shards** ◇ | duplicates past resonance VI | resonance, recruiting a ★4 or ★5 outright |
| **Medals** ✶ | warden bosses | the better armaments |

Gems arrive faster than the gate can take them, and gold stays tight all game
because levels and five-star arms eat it. Two things catch the overflow. **The
Gilded Font** in the store turns gems into gold, priced off current income on
both sides so the offer means the same at any depth, and at a deliberate ~25%
loss so it is a release valve rather than a better way to earn. **The Long
Vigil** in the upgrades tab is the one upgrade paid in gems and the one with no
reachable ceiling — 120 levels at 1.15x each — so a player who has filled the
roster and capped every resonance still has somewhere to put them.

`upZero()` in `engine.js` builds upgrade levels from the `UPGRADES` list rather
than listing them by hand, because a level that goes missing becomes `NaN` and
multiplies silently through every stat instead of failing where you can see it.

## The pull animation

`js/gate.js` draws it on one canvas — a star falls, lands, and breaks into
colour. Gold is a five-star, violet a four, blue the rest, and the tint behind
the canvas carries the same signal. Spoiling the rarity a beat early is the
point: it is the only moment of tension a pull has.

A player can leave at any time — the Skip button, a click anywhere, Escape or
Enter — and the **Animation on/off** toggle beside the summon buttons is
remembered. Anyone whose system asks for reduced motion never sees it and is
never asked. The pull is resolved and saved *before* the animation starts, so
nothing is riding on it finishing.

Tuning lives in `TIER` at the top of the file: how long each rarity holds, and
how many rings, rays, sparks and motes it gets.

## Accounts and saves

Progress is saved to the browser the whole time, account or not. Signing in
adds a copy in the cloud so a save follows you between devices.

| | |
| --- | --- |
| Backend | Supabase (Postgres + Auth) |
| Schema | `supabase/migrations/0001_saves.sql` — one `saves` row per player |
| Config | `js/config.js` — project URL and publishable key |
| Client | `js/cloud.js` |

The publishable key is meant to ship inside the client. Every policy on `saves`
tests `auth.uid() = user_id` and `anon` is revoked outright, so the key alone
reads nothing: an account only ever reaches its own row.

Syncing is deliberately dull. The save is pushed every ten seconds, when the tab
is hidden, and on sign-out. Signing in pulls the stored save; if it disagrees
with what is on the device, **both are shown and you choose** — neither is
overwritten behind your back. Nothing here can fail into losing progress,
because the local save is never discarded.

Leave the two values in `js/config.js` empty and the game runs with no accounts
at all, saving to the browser alone. That is what the claude.ai build does,
since that page is not allowed to call other hosts.

To point this at your own Supabase project: run the migration in the SQL editor,
turn **Confirm email** off under Authentication → Sign In / Providers → Email so
sign-up is instant, then paste the project URL and publishable key into
`js/config.js`.


## Tuning it

Balance lives in one place: the `F` object at the bottom of `js/data.js`.
Enemy health, attack and defence curves, level costs, duplicate prices, idle
rates and reward sizes are all there. `UPGRADES`, `WEAPONS` and `RITES` set
the Observatory, Armoury and rite effects beside it.

Rarity is shown by a glow rather than a label: ★5 frames breathe gold, ★4 sit
lit in violet, ★3 and below stay plain. It is one CSS rule — `.rar-5` /
`.rar-4` in `css/game.css` — applied by `glow()` in `js/ui.js` to every place a
portrait is framed.

Saves are kept in `localStorage` under `nightfold.vigil.v1`, in this browser
only. "Erase this save" in the Observatory clears it.
