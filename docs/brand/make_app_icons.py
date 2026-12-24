"""Draws the Openfield app icon (red tile, white mark) and writes the files the app uses.

Run from the repo root:  python docs/brand/make_app_icons.py
The geometry is the same as docs/brand/logo/openfield-app-icon.svg.
"""
from PIL import Image, ImageDraw

RED = (0xD4, 0x35, 0x1A, 255)
WHITE = (255, 255, 255, 255)
# The mark on its 64 grid: ring centre (32,30), outer radius 26, inner 15, cut at y=37; field = the disc below y=42.
CX, CY, R_OUT, R_IN, CUT_A, CUT_B = 32, 30, 26, 15, 37, 42
BOX_X, BOX_Y, BOX = 6, 4, 52  # tight box of the mark


def icon(size: int) -> Image.Image:
    ss = 8 if size <= 64 else 4 if size <= 512 else 2
    s = size * ss
    tile = Image.new("L", (s, s), 0)
    ImageDraw.Draw(tile).rounded_rectangle([0, 0, s - 1, s - 1], radius=s * 0.225, fill=255)

    share = 0.70 if size <= 32 else 0.62  # the mark sits a little larger where pixels are few
    m = s * share / BOX
    ox, oy = (s - BOX * m) / 2 - BOX_X * m, (s - BOX * m) / 2 - BOX_Y * m

    def circle(d, r, fill):
        d.ellipse([ox + (CX - r) * m, oy + (CY - r) * m, ox + (CX + r) * m, oy + (CY + r) * m], fill=fill)

    ring = Image.new("L", (s, s), 0)
    d = ImageDraw.Draw(ring)
    circle(d, R_OUT, 255)
    circle(d, R_IN, 0)
    d.rectangle([0, oy + CUT_A * m, s, s], fill=0)

    field = Image.new("L", (s, s), 0)
    d = ImageDraw.Draw(field)
    circle(d, R_OUT, 255)
    d.rectangle([0, 0, s, oy + CUT_B * m], fill=0)

    out = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    out.paste(Image.new("RGBA", (s, s), RED), (0, 0), tile)
    for mask in (ring, field):
        out.paste(Image.new("RGBA", (s, s), WHITE), (0, 0), mask)
    return out.resize((size, size), Image.LANCZOS)


def ico(path: str, sizes: list[int]) -> None:
    imgs = [icon(n) for n in sorted(sizes, reverse=True)]
    imgs[0].save(path, format="ICO", sizes=[(n, n) for n in sizes], append_images=imgs[1:])


if __name__ == "__main__":
    icon(2048).save("resources/icon.png")
    icon(2048).save("public/favicon.png")
    icon(300).save("resources/logo-icon.webp", lossless=True)
    ico("resources/icon.ico", [16, 24, 32, 48, 64, 256])
    ico("resources/favicon.ico", [16, 32, 48, 64, 96, 128])
    # A sheet to check the small sizes by eye.
    sheet = Image.new("RGBA", (16 + 24 + 32 + 48 + 64 + 128 + 256 + 8 * 8, 272), (244, 244, 242, 255))
    x = 8
    for n in (16, 24, 32, 48, 64, 128, 256):
        im = icon(n)
        sheet.paste(im, (x, 8), im)
        x += n + 8
    sheet.save("docs/brand/app-icon-sizes.png")
    print("ok")
