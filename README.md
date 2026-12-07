# Emblemancer

A fast, simple maker of logos, emblems and icons for Windows. It makes JPG, PNG and SVG.

**[Download Emblemancer.exe](https://github.com/invictus-1/emblemancer/releases/latest/download/Emblemancer.exe)**. There is nothing to install: put it anywhere and double-click it. If Windows shows a blue "protected your PC" box, press **More info**, then **Run anyway**.

To get a newer version later, open Settings in the app and press **Check for updates**.

## Tools

| Tool | What it does |
| --- | --- |
| Select | Move, resize and turn. The arrows turn with the shape, so a tilted shape never gets stretched. The angle is always shown. |
| Nodes | Bend any shape by its dots |
| Shapes | 37 shapes, each with its own sliders: moon phase, vortex blades, crown spikes… |
| Line | Draw a line, add dots with a counter, or use the line to erase |
| Eraser | Rub out parts of any shape |
| Text | 16 fonts. Can bend around a circle. |
| Paint | Color, blends, patterns, outline, glow, shadow, particles |
| Connect | Drag one edge onto another. The shape turns, resizes or molds itself to fit. "Same shape only" ignores other kinds of shapes. Lines connect end to end. |
| Pull | Drag a spike, horn or bump out of an edge, or push in a notch |
| Emblems | Ready-made emblems, and your own saved pieces |

**Mirror** (in the top bar, or press M): everything you do also happens on the other side. Left and right, up and down, or all four sides.

**Hold Ctrl** while dragging to keep things neat: straight lines, even steps, tidy angles, same proportions. **Hold Space** while changing a size to grow both sides at once.

**Particles**: 19 kinds, from embers to lightning, black holes and tentacles. Choose how stable they are, how they move and where they come from, or press **Go insane!**

Slow PC? Turn on **Fast mode** in Settings.

Everything saves by itself in `Documents\Emblemancer`. Exported pictures go to `Pictures\Emblemancer`.

## Ideas and problems

Open an [issue](https://github.com/invictus-1/emblemancer/issues) and describe what you want or what went wrong.

## For developers

- `ui/` is the whole app in plain JavaScript, with no build step. `node dev/serve.mjs` previews it at `http://localhost:4173`.
- `src/main.rs` is the Windows shell (WebView2). `cargo build --release` makes `target/release/Emblemancer.exe`.
- `ui/js/parts.js` draws the particles and `ui/js/worker.js` runs them (and exports) on other processor cores. `ui/js/mirror.js` is the live mirror.
- To add a shape, add one entry to `SHAPES` in `ui/js/shapes.js`. Its sliders and menu picture appear by themselves.
- `dev/test.js` drives every tool. Copy it to `ui/test.js`, open a new logo in the preview and run `await (await import('/test.js')).default()` in the console.
- `pwsh dev/release.ps1 1.0.1 "What changed"` builds and publishes a version. The update button then finds it.

Licenses for the bundled fonts and libraries are in `licenses/`.
