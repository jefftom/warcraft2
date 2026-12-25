"""The installer's pictures, from a picture of the title page and the game's icon:

    godot --path godot -- page=first out=/tmp/p.png
    python toybox/tools/installer_art.py /tmp/p.png

They only have to be made again when the game looks different. Needs Pillow.
"""
import io
import struct
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent.parent
OUT = HERE / 'installer'
GOLD, DARK = (240, 200, 104), (28, 20, 14)


def icon():
    """Small sizes as plain bitmaps, which every program can read, the largest packed."""
    source = Image.open(OUT / 'icon.png').convert('RGBA')
    images = []
    for size in (16, 24, 32, 48, 64, 128, 256):
        file = io.BytesIO()
        source.resize((size, size), Image.LANCZOS).save(file, 'ICO', sizes=[(size, size)], bitmap_format='png' if size == 256 else 'bmp')
        images.append((size, file.getvalue()[22:]))  # without the header for one picture
    at, head = 6 + 16 * len(images), struct.pack('<3H', 0, 1, len(images))
    for size, data in images:
        head += struct.pack('<4B2H2I', size % 256, size % 256, 0, 0, 1, 32, len(data), at)
        at += len(data)
    (OUT / 'icon.ico').write_bytes(head + b''.join(data for _, data in images))


def save(picture, name):
    picture.quantize(256, dither=Image.Dither.FLOYDSTEINBERG).save(OUT / name)


def pictures(shot):
    """Twice the size that Windows shows at 100%, so that they stay sharp on fine screens."""
    font = str(HERE / 'assets/fonts' / FONT)
    shot = Image.open(shot).convert('RGB')
    unit = shot.height / 1369
    side = shot.crop([round(v * unit) for v in (1062, 0, 1062 + 512, 980)]).resize((328, 628), Image.LANCZOS)
    shade = Image.new('L', (1, 628))
    for y in range(628):
        shade.putpixel((0, y), max(0, min(235, (y - 380) * 2)))
    side.paste(DARK, (0, 0, 328, 628), shade.resize((328, 628)))
    draw = ImageDraw.Draw(side)
    for text, y in (('Kingdoms', 510), ('of Plastic', 570)):
        draw.text((164, y), text, GOLD, ImageFont.truetype(font, 62), anchor='mm')
    save(side, 'side.bmp')

    head = Image.new('RGB', (300, 114), DARK)
    ImageDraw.Draw(head).text((150, 57), 'Kingdoms of Plastic', GOLD, ImageFont.truetype(font, 32), anchor='mm')
    save(head, 'head.bmp')


FONT = 'grenze-gotisch.woff2'

if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    icon()
    if len(sys.argv) > 1:
        pictures(sys.argv[1])
