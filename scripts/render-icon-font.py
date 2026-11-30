"""Build Awake's single monochrome status glyph. Development-only: pip install fonttools."""
from pathlib import Path
from math import cos, sin, pi, atan2
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

ROOT = Path(__file__).resolve().parent.parent
pen = TTGlyphPen(None)

def arc(cx, cy, radius, start, end, steps=48):
    return [(cx + radius*cos(start+(end-start)*i/steps),
             cy + radius*sin(start+(end-start)*i/steps)) for i in range(steps+1)]

def contour(points):
    # Crop the Marketplace tile's padding; a 16px status glyph needs a strong silhouette.
    points = [(round((x-32)*1024/192), round((224-y)*1024/192)) for x,y in points]
    area = sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(points, points[1:]+points[:1]))
    if area > 0:
        points.reverse()
    pen.moveTo(points[0])
    for point in points[1:]:
        pen.lineTo(point)
    pen.closePath()

def capsule(a, b, width):
    angle = atan2(b[1]-a[1], b[0]-a[0])
    contour(arc(*b, width/2, angle-pi/2, angle+pi/2, 12) +
            arc(*a, width/2, angle+pi/2, angle+3*pi/2, 12))

start, end = -pi/4, 5*pi/4
first = (128+62*cos(start), 138+62*sin(start))
last = (128+62*cos(end), 138+62*sin(end))
contour(arc(128,138,71,start,end,96) + arc(*last,9,end,end+pi,12) +
        arc(128,138,53,end,start,96) + arc(*first,9,start+pi,start+2*pi,12))
capsule((128,78),(128,132),18)
for a,b in [((128,40),(128,50)),((103,44),(107,52)),((153,44),(149,52))]:
    capsule(a,b,6)

font = FontBuilder(1024, isTTF=True)
font.setupGlyphOrder(['.notdef', 'awake-power'])
font.setupCharacterMap({0xE001: 'awake-power'})
font.setupGlyf({'.notdef': TTGlyphPen(None).glyph(), 'awake-power': pen.glyph()})
font.setupHorizontalMetrics({'.notdef': (1024, 0), 'awake-power': (1024, 0)})
font.setupHorizontalHeader(ascent=1024, descent=0)
font.setupNameTable({'familyName': 'Awake Icons', 'styleName': 'Regular',
                    'uniqueFontIdentifier': 'AwakeIcons-Regular-1.0',
                    'fullName': 'Awake Icons Regular', 'psName': 'AwakeIcons-Regular',
                    'version': 'Version 1.0', 'copyright': 'Copyright 2026 Pritom Purkayasta. MIT License.'})
font.setupOS2(sTypoAscender=1024, sTypoDescender=0, usWinAscent=1024, usWinDescent=0)
font.setupPost()
font.save(ROOT / 'assets/awake-icons.ttf')
print('Built assets/awake-icons.ttf:', (ROOT / 'assets/awake-icons.ttf').stat().st_size, 'bytes')
