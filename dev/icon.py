"""Draws assets/icon.ico and assets/icon.rgba to match ui/icon.svg. Needs Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

K = 4  # draw big, then shrink, for smooth edges
OUT = Path(__file__).parent.parent / "assets"
OUT.mkdir(exist_ok=True)


def curve(start, *parts):
    """Each part is a line end (x, y), or a quadratic/cubic curve given as a flat tuple."""
    pts = [start]
    for p in parts:
        c = [pts[-1]] + [(p[i], p[i + 1]) for i in range(0, len(p), 2)]
        for s in range(1, 41):
            t, q = s / 40, c
            while len(q) > 1:
                q = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(q, q[1:])]
            pts.append(q[0])
    return [(x * K, y * K) for x, y in pts]


im = Image.new("RGBA", (256 * K, 256 * K))
d = ImageDraw.Draw(im)
green, black, lime = "#36f06c", "#070b08", "#b5f51d"
shield = curve((128, 6), (160, 26, 198, 34, 234, 32), (238, 128, 214, 204, 128, 250), (42, 204, 18, 128, 22, 32), (58, 34, 96, 26, 128, 6))
d.polygon(shield, fill=black)
d.line(shield + shield[:2], fill=green, width=12 * K, joint="curve")
d.polygon(curve((76, 66), (50, 104, 82, 128), (128, 84, 174, 128), (206, 104, 180, 66), (186, 96, 162, 100), (128, 78, 94, 100), (70, 96, 76, 66)), fill=green)
d.polygon(curve((62, 158), (128, 100, 194, 158), (128, 216, 62, 158)), fill=green)
d.ellipse([v * K for v in (101, 131, 155, 185)], fill=black)
d.polygon(curve((128, 135), (141, 158, 128, 181), (115, 158, 128, 135)), fill=lime)
im = im.resize((256, 256), Image.LANCZOS)
im.save(OUT / "icon.ico", sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
(OUT / "icon.rgba").write_bytes(im.resize((64, 64), Image.LANCZOS).tobytes())
