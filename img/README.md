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
