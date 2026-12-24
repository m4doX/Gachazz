# Character artwork

Drop a file named after a character's id here and it replaces that character's
generated portrait everywhere — roster, team, battle, summon reveal, character
sheet. Then add the id to `ART` in `js/data.js` so the game knows to look for
it. PNG and JPEG both work.

    img/kagari.jpg      ->  Ouka uses painted art
    img/shirayuki.png   ->  Yukimi uses painted art

A character with no file keeps the SVG portrait the game draws itself, so art
can be added a few at a time and the game never shows a broken image.

**What to supply**

| | |
| --- | --- |
| Shape | portrait, taller than wide, 4:5 (the game ships 640 x 800) |
| Framing | head in the upper two thirds — the card crops from the top |
| Weight | keep each under ~150 KB; JPEG suits sketches and paintings |

The ids are the `id` field of each entry in `js/data.js`. Note the id never
changes when a character is renamed, so `img/kagari.jpg` is Ouka's art:

kagari · shirayuki · yurine · kuroha · sylvine · hinagiku · momoka · nagi
suzuri · rinne · kotone · ayame · mikoto · tsukimi · hana · akane · umi
kasumi · sora · yuzu · hotaru · shion

**Credit** — the artwork in this folder was drawn by the repository owner.
