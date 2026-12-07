"""Builds the Android launcher icons from icon-512.png (pixel art, so scaled with nearest-neighbour).
Needs Pillow: python3 -m pip install pillow, then run from the repo root: python3 scripts/make-android-icons.py"""
from PIL import Image, ImageDraw

SRC = Image.open('icon-512.png').convert('RGBA')
GREEN = SRC.getpixel((0, 0))                      # the icon's flat background colour
RES = 'android/app/src/main/res'
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}

def scaled(size):
    return SRC.resize((size, size), Image.NEAREST)

for name, d in DENSITIES.items():
    # legacy square + round icons (48dp)
    s = round(48 * d)
    sq = scaled(s); sq.save(f'{RES}/mipmap-{name}/ic_launcher.png')
    mask = Image.new('L', (s * 4, s * 4), 0); ImageDraw.Draw(mask).ellipse((0, 0, s * 4 - 1, s * 4 - 1), fill=255)
    rnd = Image.new('RGBA', (s, s), (0, 0, 0, 0)); rnd.paste(sq, (0, 0), mask.resize((s, s), Image.LANCZOS))
    rnd.save(f'{RES}/mipmap-{name}/ic_launcher_round.png')
    # adaptive foreground (108dp): the art at 80% so the island sits inside the 66dp safe zone
    f = round(108 * d); inner = round(f * 0.8)
    fg = Image.new('RGBA', (f, f), GREEN); fg.paste(scaled(inner), ((f - inner) // 2, (f - inner) // 2))
    fg.save(f'{RES}/mipmap-{name}/ic_launcher_foreground.png')

with open(f'{RES}/values/ic_launcher_background.xml', 'w') as out:
    out.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
              f'    <color name="ic_launcher_background">#{GREEN[0]:02X}{GREEN[1]:02X}{GREEN[2]:02X}</color>\n</resources>\n')
print('Android icons written')
