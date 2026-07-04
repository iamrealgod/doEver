# /// script
# requires-python = ">=3.10"
# dependencies = ["resvg-py==0.5.0","pillow==13.0.0","reportlab==5.1.3","svglib==2.5.0"]
# ///
"""Run with uv run design/scripts/export.py. Only managed files are replaced."""
from pathlib import Path
from io import BytesIO
import json, math, shutil, re
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw
from resvg_py import svg_to_bytes
from reportlab.graphics import renderPDF
from svglib.svglib import svg2rlg

brand=Path(__file__).resolve().parents[1]/'brand'
out=brand/'exports'
logo=brand/'logo'
ink='#101010'
files=set()
def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(data if isinstance(data,bytes) else data.encode())
    files.add(path)
def config(name,data):
    save(out/name,json.dumps(data,indent=2)+'\n')
def svg(w,h,body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><title>DoEver.</title>{body}</svg>'
def place(name,x,y,k,variant='color'):
    body=marks[name][2]
    if variant in ('reverse','white'): body=body.replace(ink,'#FFFFFF')
    if variant in ('black','white'): body=re.sub('#[0-9A-F]{6}', '#000000' if variant=='black' else '#FFFFFF',body)
    return f'<g transform="translate({x} {y}) scale({k})">{body}</g>'
marks={}
for name in ('symbol','wordmark','horizontal'):
    file='doever-'+name+'.svg'
    src=logo/'source'/file
    if not src.exists(): save(src,(brand/'concepts/v01'/file).read_bytes())
    raw=src.read_text()
    w,h=map(int,ET.fromstring(raw).get('viewBox').split()[2:])
    marks[name]=(w,h,raw[raw.index('<g '):raw.rindex('</svg>')])
marks['vertical']=(489,388,place('symbol',126.9,0,2.4)+place('wordmark',0,284,1))
def raster(source,w,h):
    scale=4 if w<=512 else 1
    im=Image.open(BytesIO(svg_to_bytes(svg_string=source,width=w*scale,height=h*scale))).convert('RGBA')
    return im.resize((w,h),Image.Resampling.LANCZOS) if scale>1 else im
def png(name,im):
    buf=BytesIO()
    im.save(buf,'PNG')
    save(out/name,buf.getvalue())
def square(ratio=.62,background='white',variant='color'):
    side=1000
    bg=f'<rect width="1000" height="1000" fill="{background}"/>' if background else ''
    return svg(side,side,bg+place('symbol',500-490*ratio,500-500*ratio,ratio*10,variant))
def icon(name,n,ratio=.62,bg='white',mode='color',alpha=False):
    im=raster(square(ratio,bg,mode),n,n)
    if bg and not alpha: im=im.convert('RGB')
    png(name,im)
    return im
for name,(w,h,_) in marks.items():
    for mode in ('color','reverse','black','white'):
        src=svg(w,h,place(name,0,0,1,mode))
        base=f'{name}/doever-{name}-{mode}'
        save(logo/(base+'.svg'),src)
        save(out/('business/'+base+'.svg'),src)
        save(out/('business/'+base+'.pdf'),renderPDF.drawToString(svg2rlg(BytesIO(src.encode()))))
        for size in (512,1024,2048,4096):
            factor=size/max(w,h)
            png(f'business/{base}-{size}.png',raster(src,round(w*factor),round(h*factor)))
        if name in ('horizontal','wordmark'):
            save(out/f'web/logos/doever-{name}-{mode}.svg',src)
            for s in (1,2,3):
                png(f'web/logos/doever-{name}-{mode}@{s}x.png',raster(src,round(w*40*s/h),40*s))
# Favicon uses a larger symbol for small browser tabs.
save(out/'web/favicon.svg',square(.9,None))
sizes=[16,24,32,48,64]
icons=[icon(f'web/favicon-{n}.png',n,.9,None) for n in sizes]
buf=BytesIO()
icons[-1].save(buf,format='ICO',sizes=[im.size for im in icons],append_images=icons[:-1])
save(out/'web/favicon.ico',buf.getvalue())
for n in (120,152,167,180): icon(f'web/apple-touch-icon-{n}.png',n)
manifest=[]
for purpose,ns in [('any',[96,128,192,256,384,512]),('maskable',[192,512])]:
    for n in ns:
        path=f'pwa/doever-{purpose}-{n}.png'
        icon('web/'+path,n,.55 if purpose=='maskable' else .62)
        manifest.append(dict(src=path,sizes=f'{n}x{n}',type='image/png',purpose=purpose))
config('web/manifest.webmanifest',dict(name='DoEver.',short_name='DoEver.',icons=manifest,display='standalone',start_url='./',background_color='#FFFFFF',theme_color=ink))
for folder,ns in [('miniprogram',[144,200,240,300,512,1024]),('social/avatar',[200,400,512,640,800,1024]),('social/oauth',[64,100,120,128,256,512])]:
    for n in ns:
        for mode,bg in [('color','white'),('reverse',ink)]:
            icon(f'{folder}/doever-avatar-{mode}-{n}.png',n,.62,bg,mode)
for w,h in [(1200,630),(1200,1200),(1000,800)]:
    for mode,bg in [('color','white'),('reverse',ink)]:
        key='vertical' if h==w else 'horizontal'
        a,b,_=marks[key]
        k=w*(.53 if w==h else .72)/a
        card=svg(w,h,f'<rect width="{w}" height="{h}" fill="{bg}"/>'+place(key,(w-a*k)/2,(h-b*k)/2,k,mode))
        png(f'social/share/doever-{mode}-{w}x{h}.png',raster(card,w,h).convert('RGB'))
ios='ios/AppIcon.appiconset/'
images=[]
for idiom,points,scales in [('iphone',[20,29,40,60],[2,3]),('ipad',[20,29,40,76],[1,2]),('ipad',[83.5],[2]),('ios-marketing',[1024],[1])]:
    for pt in points:
        for s in scales:
            file=f'doever-{idiom}-{pt}@{s}x.png'
            icon(ios+file,int(pt*s))
            images.append(dict(idiom=idiom,size=f'{pt}x{pt}',scale=f'{s}x',filename=file))
config(ios+'Contents.json',dict(images=images,info=dict(version=1,author='xcode')))
icon('android/google-play-512.png',512,alpha=True)
for density,k in zip(['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'],[1,1.5,2,3,4]):
    root=f'android/res/mipmap-{density}/'
    icon(root+'ic_launcher.png',int(48*k))
    for role,mode in [('foreground','color'),('monochrome','black')]:
        icon(root+f'ic_launcher_{role}.png',int(108*k),.43,None,mode)
for v in (26,33):
    mono='<monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>' if v==33 else ''
    save(out/f'android/res/mipmap-anydpi-v{v}/ic_launcher.xml',f'<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@android:color/white"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/>{mono}</adaptive-icon>')
media='harmonyos/base/media/'
icon(media+'doever_foreground.png',1024,.55,None)
png(media+'doever_background.png',Image.new('RGB',(1024,1024),'white'))
config(media+'doever_layered.json',{'layered-image':{'background':'$media:doever_background','foreground':'$media:doever_foreground'}})
for n in (512,1024): icon(f'harmonyos/doever-{n}.png',n)
# Verify exported files and generate a relative-path inventory.
inventory=[]
for f in sorted(files):
    if not f.is_relative_to(out): continue
    ext=f.suffix
    row=dict(path=f.relative_to(out).as_posix(),bytes=f.stat().st_size)
    if ext=='.png':
        im=Image.open(f)
        im.load()
        row.update(width=im.width,height=im.height,mode=im.mode)
        if '/ios/' in str(f): assert im.mode=='RGB'
        if 'maskable' in f.name or 'ic_launcher_' in f.name or 'doever_foreground' in f.name:
            radius=.4 if 'maskable' in f.name else .306 if 'ic_launcher' in f.name else .4
            for y in range(im.height):
                for x in range(im.width):
                    px=im.getpixel((x,y))
                    if (min(px)<240 if im.mode=='RGB' else px[3]>20):
                        assert math.hypot(x+.5-im.width/2,y+.5-im.height/2)<=im.width*radius+1,f
    elif ext=='.ico': assert Image.open(f).ico.sizes()=={(n,n) for n in sizes}
    elif ext in ('.svg','.xml'): ET.parse(f)
    elif ext in ('.json','.webmanifest'): json.loads(f.read_text())
    elif ext=='.pdf': assert f.read_bytes().startswith(b'%PDF')
    inventory.append(row)
config('index.json',inventory)
print(len(inventory),'platform files verified')
