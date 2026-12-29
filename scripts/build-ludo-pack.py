"""Turn the images made in Ludo.ai into the app's art pack.

    python3 scripts/build-ludo-pack.py path/to/ludo-originals

Reads the original .webp files, trims them, cuts the front of the nest out of
the background so a dragon can sit in it, and writes PNGs to
docs/assets/ludo/sprites. Then run `npm run assets` and
`python3 scripts/make-icons.py`. Needs Pillow.
"""
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs/assets/ludo/sprites'
KINDS = ('ember', 'moss', 'frost')
DRAGONS = ['1-sootling'] + [f'{sex}-{stage}' for sex in 'mf' for stage in ('2-scorchet', '3-cindrake', '4-highwyrm')]

# Nest background, in pixels of the original (1328 x 1776).
SCENE_CROP = (0, 60, 1328, 1592)
HOLE = (675, 1100, 200, 90)  # centre x, centre y, radius x, radius y of the nest's opening

MOSS = (355, 980)  # left and right edge of the moss
FRONT_BOTTOM = 1290  # nothing in the nest reaches below this line
AROUND_NEST = (215, 860, 1125, 1350)  # everything the nest covers, in pixels of the cropped picture
LAND = 690  # above this line is only sky, in pixels of the cropped picture
STRAY_LEAF = (770, 1250, 825, 1345)  # a green smudge on the twigs
MOON = (30, 405, 260)  # left, top and size of the square around it, on the focus sky


def without_leaf(scene):
    """Recolour the green smudge to match the brown twigs around it."""
    px = scene.load()
    for y in range(STRAY_LEAF[1], STRAY_LEAF[3]):
        for x in range(STRAY_LEAF[0], STRAY_LEAF[2]):
            r, g, b = px[x, y]
            if g > r and g - b > 8:
                px[x, y] = (min(255, round(g * 1.25)), round(g * 0.86), round(g * 0.7))
    return scene


def without_moon(sky):
    """Cover the moon with the sky beside it: it sat behind the XP text."""
    x, y, size = MOON
    patch = sky.crop((x + size, y, x + 2 * size, y + size))
    soft = Image.new('L', patch.size, 0)
    ImageDraw.Draw(soft).rectangle((25, 25, size - 25, size - 25), fill=255)
    sky.paste(patch, (x, y), soft.filter(ImageFilter.GaussianBlur(10)))
    return sky


def trimmed(path):
    """The picture without its empty margin, so sprites stand on their feet."""
    im = Image.open(path).convert('RGBA')
    box = im.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox()
    return im.crop(box)


def without_nest(scene, ground, whole_land=False):
    """
    The scene with the bare hill from `ground` where the nest was; the rest stays the same.
    `whole_land` takes everything under the sky, for a ground whose hills have another tint.
    """
    mask = Image.new('L', scene.size, 0)
    if whole_land:
        ImageDraw.Draw(mask).rectangle((0, LAND, *scene.size), fill=255)
    else:
        ImageDraw.Draw(mask).rounded_rectangle(AROUND_NEST, 50, fill=255)
    ground = ground.convert('RGB').resize(scene.size, Image.LANCZOS)
    return Image.composite(ground, scene, mask.filter(ImageFilter.GaussianBlur(25)))


def shadow():
    """A soft shadow for a dragon that stands on the grass."""
    mask = Image.new('L', (600, 120), 0)
    ImageDraw.Draw(mask).ellipse((40, 38, 560, 82), fill=190)
    image = Image.new('RGBA', mask.size, (12, 27, 20, 0))
    image.putalpha(mask.filter(ImageFilter.GaussianBlur(14)))
    return image


def nest_front(scene):
    """Everything in front of the nest's opening; the rest is clear."""
    cx, cy, rx, ry = HOLE
    mask = Image.new('L', scene.size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rectangle((0, cy, scene.width, scene.height), fill=255)
    draw.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=0)
    # Let the moss's own blades, not a clean curve, decide the edge.
    near = mask.filter(ImageFilter.MaxFilter(41))
    bright = scene.convert('L').point(lambda v: max(0, min(255, (v - 80) * 8)))
    blades = ImageChops.multiply(near, bright)
    blades.paste(0, (0, 0, MOSS[0], scene.height))
    blades.paste(0, (MOSS[1], 0, scene.width, scene.height))
    # Keep moss and twigs, but not the pale hills showing between them.
    nest_only = scene.getchannel('B').point(lambda v: 255 if v < 125 else 0)
    mask = ImageChops.multiply(ImageChops.lighter(mask, blades), nest_only)
    mask = mask.filter(ImageFilter.GaussianBlur(1.2))
    mask.paste(0, (0, FRONT_BOTTOM, scene.width, scene.height))
    front = scene.convert('RGBA')
    front.putalpha(mask)
    # Clear pixels carry no colour, which keeps the file small.
    empty = Image.new('RGBA', scene.size, (0, 0, 0, 0))
    return Image.composite(front, empty, mask.point(lambda a: 255 if a else 0))


def main():
    source = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    for kind in KINDS:
        for cracks in range(4):
            trimmed(source / f'cut-{kind}-egg-{cracks}.webp').save(OUT / f'egg-{kind}-crack{cracks}.png')
        icon = trimmed(source / f'cut-{kind}-egg-0.webp')
        icon.thumbnail((192, 192), Image.LANCZOS)
        icon.save(OUT / f'egg-{kind}-icon.png')
        trimmed(source / f'cut-{kind}-hatching.webp').save(OUT / f'hatching-{kind}.png')
        for name in DRAGONS:
            trimmed(source / f'cut-{kind}-{name}.webp').save(OUT / f'dragon-{kind}-{name}.png')

    nest = without_leaf(Image.open(source / 'clutch-bg-nest.webp').convert('RGB'))
    front = nest_front(nest)
    nest.crop(SCENE_CROP).save(OUT / 'scene-nest.png')
    front = front.crop(SCENE_CROP)
    front.save(OUT / 'scene-nest-front.png')
    # The bare hills were made from the nest pictures.
    without_nest(nest.crop(SCENE_CROP), Image.open(source / 'clutch-bg-ground.webp')).save(OUT / 'scene-ground.png')
    # The other times of day were made from the cropped day picture, so their nest is in the same place.
    clear = Image.new('RGBA', front.size, (0, 0, 0, 0))
    for time in ('morning', 'evening', 'night'):
        scene = Image.open(source / f'clutch-bg-nest-{time}.webp').convert('RGB').resize(front.size, Image.LANCZOS)
        scene.save(OUT / f'scene-nest-{time}.png')
        rim = scene.convert('RGBA')
        rim.putalpha(front.getchannel('A'))
        Image.composite(rim, clear, front.getchannel('A').point(lambda a: 255 if a else 0)).save(OUT / f'scene-nest-{time}-front.png')
        without_nest(scene, Image.open(source / f'clutch-bg-ground-{time}.webp'), time != 'night').save(OUT / f'scene-ground-{time}.png')
    shadow().save(OUT / 'scene-shadow.png')
    without_moon(Image.open(source / 'clutch-bg-focus.webp').convert('RGB')).save(OUT / 'scene-focus.png')

    # Not used in version 1: `later-` files are skipped by `npm run assets`.
    trimmed(source / 'cut-ember-coin.webp').save(OUT / 'later-ember.png')
    sheet = Image.open(source / 'clutch-gear-sheet.webp').convert('RGBA')
    gear = ('goggles', 'lantern', 'helm', 'satchel', 'cape', 'crown')
    for i, name in enumerate(gear):
        col, row = i % 3, i // 3
        w, h = sheet.width // 3, sheet.height // 2
        cell = sheet.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))
        cell.crop(cell.getchannel('A').point(lambda a: 255 if a > 40 else 0).getbbox()).save(OUT / f'later-{name}.png')

    # The icon art has rounded corners baked in; phones round it themselves.
    icon = Image.open(source / 'clutch-app-icon.webp').convert('RGB').crop((82, 82, 686, 686))
    icon.resize((1024, 1024), Image.LANCZOS).save(OUT.parent / 'app-icon.png')
    print(f'{len(list(OUT.glob("*.png")))} sprites in {OUT.relative_to(ROOT)}')


main()
