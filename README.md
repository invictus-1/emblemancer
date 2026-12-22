# Emblemancer

A fast, simple maker of logos, emblems and icons for Windows. It makes JPG, PNG and SVG.

This is just a small project I made for my brother, shaped by his ideas.

**[Download Emblemancer.exe](https://github.com/invictus-1/emblemancer/releases/latest/download/Emblemancer.exe)**. There is nothing to install: put it anywhere and double-click it. If Windows shows a blue "protected your PC" box, press **More info**, then **Run anyway**.

To get a newer version later, open Settings in the app and press **Check for updates**.

## Tools

| Tool | What it does |
| --- | --- |
| Select | Move, resize and turn. The arrows turn with the shape, so a tilted shape never gets stretched. The angle is always shown. **Flip** and **Mirror copy** go sideways, over, or along either diagonal. |
| Nodes | Bend any shape by its dots. Click a dot and drag its round handle to turn the curve. |
| Shapes | 134 shapes, each with its own sliders: moon phase, vortex blades, crown spikes… Every emblem shape comes in three or more versions: a plain tower, an archery tower or a clock tower. The colored ends of a slider go far past the normal limits. |
| Line | Draw a line, add dots with a counter, or use the line to erase |
| Eraser | Rub out parts of any shape |
| Cut | Use any shape to cut through everything below it, or stamp out pieces like a cookie cutter. Hold Ctrl for neat, even cuts. |
| Text | 16 fonts. Can bend around a circle. |
| Connect | Drag one edge onto another. The shape turns, resizes or molds itself to fit. "Same shape only" ignores other kinds of shapes. Lines connect end to end. |
| Pull | Drag a spike, horn or bump out of an edge, or push in a notch. Pull-outs can grow on other pull-outs, and each one can still be changed. |
| Emblems | Ready-made emblems, and your own saved pieces |
| Import | Add a picture: normal, only to look at, turned into shapes, or unhinged (shattered, melted, glitched…) |

**Mirror** (in the top bar, or press M): everything you do also happens on the other side. Left and right, up and down, all four sides, or across either diagonal.

**Grid**: select a shape and press Grid to see it repeated over the whole page, whatever its shape. With Magnet on, the shape jumps from place to place, and Copy fills the next free one. The grid is never exported.

**Paint tab** (press P): color, glow, shadow, particles, blends and 18 patterns with up to eight colors, and up to eight outlines around each other. Copy the paint of one shape and paste it on others.

**Hold Ctrl** while dragging to keep things neat: straight lines, even steps, tidy angles, same proportions. **Hold Shift** while changing a size to grow both sides at once. **Hold Alt** to stretch a corner freely.

**Magnet**: corners, pulled spikes and line ends hold on to the corners and edges of other shapes. Shapes also line up, touch without a gap, keep even gaps, or become the same size as another shape.

**Fuse and separate**: select a few shapes and press F to fuse them. **Fuse separate** makes them look like one shape, while every part keeps its own sliders, colors and particles. A cuts them apart wherever they overlap, and B turns a fused shape back into the shapes it was made from.

**Crazy sliders**: twist, bend, melt, spike, shatter, slice, pixelate or glitch any shape, all at the same time. Or press **Go insane!** and see what comes out.

**Particles**: 45 kinds, from embers and lightning to galaxies, theater masks and rubber ducks, and every kind has two to four types (big lightning bolts or small sparks, a black hole or a white hole, four holidays). Mix up to four at once: some pairs bring out a secret. Choose how stable they are, how they move and where they come from, or press **Go insane!**

**Bestiary**: now and then a rare particle appears, from a slice of pizza (1 in 500 particles) to a space whale (1 in 6,000). There are 119 of them. Click one to catch it, and then summon it from the Bestiary in Collection whenever you like.

## Studio and Collection

Open **Studio** above the page controls. Select shapes first to work on just those layers. With nothing selected, the tools use all visible, unlocked artwork and skip references.

- **Theme magic** previews a world's colors, glow and particles. Apply when ready. Undo works as usual.
- **Materials** covers your shapes in one of 25 textures. They are a surprise: press **Roll The Dice** to find them. The ones you have found stay there to pick.
- **Evolution** turns your emblem into one of 29 new versions. Press **Roll The Dice** to find one, then **Make this one** to open it as a new drawing. The original stays in the Gallery.
- **Chaos lab** mixes up to four particle kinds. With nothing selected it starts on the base layer to keep larger drawings responsive. Choose **Use all layers** to spread the mix. Start with a shape's current effects, name a recipe, then save it for another drawing. Check Collection for clues to two hidden worlds.
- **In the scene** puts a snapshot of the page into the current Gallery scene. Show it again after changes, or choose **Hide my emblem**.
- Under **Export**, choose **Animated GIF or video**. Pick Float, Breathe or Particles only. GIFs loop at 384 pixels on the long side. WebM records at 720 pixels on supported systems. Both use the page color or a dark backdrop on a transparent page.
- In **Shapes**, choose **Pin shapes**, click the ones you want and choose **Done pinning**. Click again in pinning mode to unpin.

**Collection** in the Gallery remembers pets, crests, landmarks and special effects. Pick a pet from any available world, try a name, color, hat or accessory, then press **Keep this pet**. Choose **Rotate visitors** to bring back the regular rotation.

There are 15 starting themes and two secret worlds. Each has three visitors and a fourth friend to discover. Press **Play** and try a landmark or use its labeled button. **Collection → Secrets** works even when movement is off. Discoveries have no timers or streaks.

**Theme crests** are at the end of the ready-made emblems in the Gallery and in the Emblems tool. Each available world has one. Pick one to make your own. Every shape can be changed.

**Find stars** in Play is an optional treasure hunt. Light all five stars in any order, at your own pace. You can use Tab and Enter. The theme gets a gold star in Theme crests. Choose **Make this crest** to start a new drawing. Press Escape to leave the hunt and again to return to the Gallery. All crests are available even if you skip the hunt.

**Sounds**: every click plays the next bit of a tune on a piano, music box, harp, violin, trumpet or bagpipe. Pick Scotland the Brave, Boss Battle or another tune, or play your own song from a MIDI file.

In Settings, **Show pets only in Play** keeps pets off the Gallery buttons. Switch **Animate theme changes** off to change colors without a transition. **Calm mode** stops movement and sound. Switch it off to bring back your previous choices.

Slow PC? Turn on **Fast mode** in Settings.

Everything saves by itself in `Documents\Emblemancer`. Exported pictures go to `Pictures\Emblemancer`. If something goes wrong, Settings has a **Copy the log** button: a small diary in `log.txt`, without any art or names. It never leaves your PC by itself.

## Ideas and problems

Open an [issue](https://github.com/invictus-1/emblemancer/issues) and describe what you want or what went wrong.

## For developers

- `ui/` is the whole app in plain JavaScript, with no build step. `node dev/serve.mjs` previews it at `http://localhost:4173`.
- `src/main.rs` is the Windows shell (WebView2). `cargo build --release` makes `target/release/Emblemancer.exe`.
- `ui/js/parts.js` draws the particles (`types.js` has Type 2, `rare.js`, `extra.js` and `legends.js` the rare ones, and `bestiary.js` their names and odds) and `ui/js/worker.js` runs them (and exports) on other processor cores. `ui/js/mirror.js` is the live mirror, `ui/js/warp.js` the crazy sliders, and `ui/js/tunes.js` the songs.
- `ui/js/stars.js` runs the optional star hunt. The editable crests live in `ui/js/presets.js`.
- `ui/js/worlds.js` (scenes), `ui/js/wipes.js` (change-overs) `ui/js/pets.js` and `ui/js/toys.js` belong to the themes. `ui/js/flair.js` animates the buttons.
- To add a shape, add one entry to `SHAPES` in `ui/js/shapes.js`, or to `ui/js/versions.js` or `ui/js/emblems.js` if it is another version of one. Its sliders and menu picture appear by themselves.
- `dev/test.js` drives every tool. Copy it to `ui/test.js`, open a new logo in the preview and run `await (await import('/test.js')).default()` in the console.
- `pwsh dev/release.ps1 1.0.1 "What changed"` builds and publishes a version. The update button then finds it.

Licenses for the bundled fonts and libraries are in `licenses/`.
