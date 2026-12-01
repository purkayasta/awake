"""Regenerate the geometric logo and labeled README preview. Requires Pillow only."""
from pathlib import Path
from math import cos, sin, pi
from PIL import Image, ImageDraw, ImageFont, PngImagePlugin

ROOT = Path(__file__).resolve().parent.parent
S = 4
NAVY, AMBER = '#142333', '#f8bf61'
image = Image.new('RGB', (256*S, 256*S), NAVY)
draw = ImageDraw.Draw(image)
def stroke(points, color, width):
    points = [(round(x*S), round(y*S)) for x,y in points]
    draw.line(points, fill=color, width=round(width*S), joint='curve')
    radius=width*S/2
    for x,y in (points[0],points[-1]):
        draw.ellipse((x-radius,y-radius,x+radius,y+radius),fill=color)
# Power ring and sunrise rays match assets/icon.svg.
stroke([(128+62*cos(-pi/4+3*pi/2*i/160),138+62*sin(-pi/4+3*pi/2*i/160)) for i in range(161)],'#e9f4ff',18)
stroke([(128,78),(128,132)],AMBER,18)
for ray in [[(128,40),(128,50)],[(103,44),(107,52)],[(153,44),(149,52)]]:
    stroke(ray,AMBER,6)
mask=Image.new('L',image.size,0)
ImageDraw.Draw(mask).rounded_rectangle((0,0,256*S-1,256*S-1),48*S,fill=255)
image.putalpha(mask)
meta=PngImagePlugin.PngInfo();meta.add_text('Source','Original vector geometry: assets/icon.svg; rendered by scripts/render-assets.py')
image.resize((256,256),Image.Resampling.LANCZOS).save(ROOT/'assets/icon.png',pnginfo=meta)
# Illustration, explicitly labeled in README; not an executed VS Code screenshot.
preview=Image.new('RGB',(1040,196),'#1e1e1e');d=ImageDraw.Draw(preview)
fontfile='/System/Library/Fonts/Supplemental/Arial.ttf'
try:
    label=ImageFont.truetype(fontfile,18);text=ImageFont.truetype(fontfile,19)
except OSError:
    label=ImageFont.load_default();text=label
power_font=ImageFont.truetype(str(ROOT/'assets/awake-icons.ttf'),26)
for x,name,on in [(24,'OFF',False),(544,'ON',True)]:
    d.text((x,22),name,font=label,fill='#b9bdc4')
    d.rectangle((x,66,x+470,116),fill='#007acc')
    d.text((x+15,77),'\ue001',font=power_font,fill='white')
    d.text((x+52,78),'Code Awake: '+('On' if on else 'Off'),font=text,fill='white')
    d.text((x,140),'Click to '+('allow sleep' if on else 'keep your computer awake'),font=label,fill='#d4d4d4')
meta=PngImagePlugin.PngInfo();meta.add_text('Source','Illustrative status-bar preview authored in scripts/render-assets.py; not an application screenshot')
preview.save(ROOT/'assets/status-bar.png',pnginfo=meta)
