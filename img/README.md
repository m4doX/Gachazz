# Character artwork

Artwork is a five-star privilege. A drawing is what marks the rarity apart
from the faces the game draws itself, so nothing below five stars has one.

To give a five-star a portrait, drop a file named after the character's **id**
here and add that id to `ART` in `js/data.js`. It then replaces the generated
portrait everywhere — roster, team, battle, summon reveal, character sheet.
PNG and JPEG both work.

    img/kagari.jpg   +   ART = { kagari: 'jpg', ... }

Naming the files in `ART` rather than letting the page probe for them is
deliberate: a `background-image` that misses still costs a failed request on
every single page load, one per character without art, forever.

The id never changes when a character is renamed, so Reina's file is
`kagari.jpg` and Sable's is `hinagiku.jpg`. The six five-star ids are
`kagari` · `shirayuki` · `yurine` · `kuroha` · `sylvine` · `hinagiku`.

**What to supply**

| | |
| --- | --- |
| Shape | portrait, taller than wide, 4:5 (the game ships 640 x 800) |
| Framing | head in the upper two thirds — the card crops from the top |
| Weight | keep each under ~150 KB; JPEG suits sketches and paintings |

## unused/

Drawings with no five-star slot to sit in yet. They are not loaded by the
game. Promote one by renaming it to a five-star id and adding that id to
`ART`, or leave it here until the five-star roster grows.

**Credit** — the artwork in this folder was drawn by the repository owner.

## foes/

Enemy artwork, listed in `FOE_ART` in `js/data.js` and keyed by the enemy's
shape and element — `slime:tide`, `slime:verdant` and so on — plus `boss`,
which every zone's warden shares. Anything not listed keeps the SVG the game
generates, so the drawn and the generated stand side by side in one wave.

The slimes are cut out against transparency and fitted whole into the frame
at 86%, which puts them at about the same visual weight as a generated foe.
The boss keeps its white page: its outline is open enough that a flood fill
leaks straight into the animal and erases it.

| | |
| --- | --- |
| Slimes | square PNG with alpha, 320 x 320 |
| Boss | 4:5 JPEG, 640 x 800, padded to fill the frame |
