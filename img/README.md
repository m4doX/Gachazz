# Character artwork

Drop a file named `<character id>.png` in this folder and it replaces that
character's generated portrait everywhere in the game — roster, team, battle,
summon reveal, character sheet. No code change is needed.

    img/kagari.png      ->  Kagari uses painted art
    img/shirayuki.png   ->  Shirayuki uses painted art

Any character without a file keeps the SVG portrait the game draws itself, so
you can add art a few at a time and the game never shows a broken image.

**What to generate**

| | |
| --- | --- |
| Shape | portrait, taller than wide, 4:5 (e.g. 800 x 1000) |
| Framing | head and shoulders, head in the upper two thirds |
| Background | simple — it is cropped hard and sits behind UI |
| Format | PNG, ideally under ~300 KB each |

The ids are the `id` field of each entry in `js/data.js`:

kagari · shirayuki · yurine · kuroha · sylvine · hinagiku · momoka · nagi
suzuri · rinne · kotone · ayame · mikoto · tsukimi · hana · akane · umi
kasumi · sora · yuzu · mio · nazuna
