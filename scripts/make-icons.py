"""Build app icons from the egg sprite with nearest-neighbour scaling.

    python3 scripts/make-icons.py [sprite.png]

Default sprite: assets/sprites/egg-ember-crack0.png (40 x 48 art pixels).
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'images'
SKY = (0xA9, 0xDE, 0xF0, 255)
EXPORT_SCALE = 8

src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'assets/sprites/egg-ember-crack0.png'
egg = Image.open(src).convert('RGBA')
art = egg.resize((egg.width // EXPORT_SCALE, egg.height // EXPORT_SCALE), Image.NEAREST)


def place(size, art_px, background):
    canvas = Image.new('RGBA', (size, size), background)
    big = art.resize((art.width * art_px, art.height * art_px), Image.NEAREST)
    canvas.alpha_composite(big, ((size - big.width) // 2, (size - big.height) // 2))
    return canvas


place(1024, 14, SKY).convert('RGB').save(OUT / 'icon.png')
# Adaptive icon: the safe zone is the middle 66%, so the egg is smaller.
place(1024, 10, (0, 0, 0, 0)).save(OUT / 'android-icon-foreground.png')
Image.new('RGBA', (1024, 1024), SKY).save(OUT / 'android-icon-background.png')
mono = place(1024, 10, (0, 0, 0, 0))
alpha = mono.getchannel('A')
Image.merge('RGBA', (alpha.point(lambda a: 255), alpha.point(lambda a: 255), alpha.point(lambda a: 255), alpha)).save(
    OUT / 'android-icon-monochrome.png'
)
place(512, 8, (0, 0, 0, 0)).save(OUT / 'splash-icon.png')
print('icons written to', OUT)
