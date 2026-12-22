"""Build app icons from the art pack. Needs Pillow.

    python3 scripts/make-icons.py [icon.png] [sprite.png]

icon.png    full square picture for the iPhone icon
            (default: docs/assets/ludo/app-icon.png)
sprite.png  clear background, for Android's layered icon and the splash screen
            (default: assets/sprites/hatching-ember.png)
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets' / 'images'
SKY = (0xA9, 0xDE, 0xF0, 255)
CLEAR = (0, 0, 0, 0)

icon = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'docs/assets/ludo/app-icon.png'
subject = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / 'assets/sprites/hatching-ember.png'
art = Image.open(subject).convert('RGBA')


def place(size, height, background):
    """The sprite centred on a square, `height` tall."""
    canvas = Image.new('RGBA', (size, size), background)
    big = art.resize((round(art.width * height / art.height), height), Image.LANCZOS)
    canvas.alpha_composite(big, ((size - big.width) // 2, (size - big.height) // 2))
    return canvas


Image.open(icon).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(OUT / 'icon.png')
# Adaptive icon: the safe zone is the middle 66%, so the sprite is smaller.
place(1024, 600, CLEAR).save(OUT / 'android-icon-foreground.png')
Image.new('RGBA', (1024, 1024), SKY).save(OUT / 'android-icon-background.png')
alpha = place(1024, 600, CLEAR).getchannel('A')
white = Image.new('L', alpha.size, 255)
Image.merge('RGBA', (white, white, white, alpha)).save(OUT / 'android-icon-monochrome.png')
place(512, 480, CLEAR).save(OUT / 'splash-icon.png')
print('icons written to', OUT)
