from math import *
from pathlib import Path
def write(name,s,w=600,h=340):
 Path('assets/'+name+'.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{s}</svg>')
s=''
for i in range(60):
 a=i*pi/30
 s+=f'<ellipse cx="{240+150*cos(a)}" cy="{154+69*sin(a)}" rx="62" ry="85" transform="rotate({24*sin(2*a)} {240+150*cos(a)} {154+69*sin(a)})" fill="none" stroke="#101010" stroke-width="1.45"/>'
write('orbit','<g transform="translate(12 54) rotate(-15 240 154)">'+s+'</g><circle cx="378" cy="88" r="45" fill="#ff5c00"/><circle cx="55" cy="98" r="10"/>',510,415)
def cover(name,bg,body):write(name,f'<path fill="{bg}" d="M0 0H600V340H0Z"/>'+body)
s=''
for i in range(53):
 h=10+abs(sin(i*.31)*cos(i*.11))*200* sin(pi*i/52)**.5
 s+=f'<rect x="{88+i*8}" y="{170-h/2}" width="5" height="{h}" rx="2.5" fill="{"#ff5c00" if i<29 else "#222"}"/>'
cover('voice','#ffe4cf',s)
cover('focus','#202122','<circle cx="300" cy="170" r="117" fill="#111"/>'+''.join(f'<path transform="rotate({i*6} 300 170)" d="M300 66v{14 if i%5==0 else 7}" stroke="{"#ff6420" if i<40 else "#646464"}" stroke-width="3"/>' for i in range(60))+'<text x="300" y="187" text-anchor="middle" fill="white" font-family="Arial" font-weight="bold" font-size="51">25:00</text>')
cover('palette','#e1e5fc',''.join(f'<g transform="rotate({a} 300 260)"><rect x="258" y="58" width="84" height="230" rx="13" fill="{c}"/><rect x="268" y="72" width="64" height="50" rx="4" fill="white" opacity=".25"/></g>' for a,c in zip([-56,-28,0,28,56],['#24204d','#6246e8','#ff6247','#ffb922','#fffdf4']))+'<circle cx="300" cy="260" r="9"/>')
for name,bg,fg,shape in [
 ('reader','#dceadb','#174638','Aa'),('qr','#ffcf54','#151515','qr'),('weather','#cce6ff','#ff6021','sun'),('notes','#f4e7d6','#cf4225','✳'),('sound','#d6d2ff','#26203c','disc'),('convert','#e6e6e4','#171717','⇄'),('time','#ffdcca','#b32b08','12:34'),('pixel','#cef3e5','#076355','qr'),('random','#232323','#ff7838','?')]:
 body=f'<text x="300" y="220" text-anchor="middle" font-family="Helvetica Neue, sans-serif" font-weight="bold" font-size="145" fill="{fg}">{shape}</text>'
 if shape=='qr':body=''.join(f'<rect x="{201+i*18}" y="{71+j*18}" width="18" height="18" fill="{fg}" rx="{5 if name=="pixel" else 0}"/>' for i in range(11) for j in range(11) if (i*i+j*7+i*j)%9<5)
 if shape=='disc':body=''.join(f'<circle cx="300" cy="170" r="{r}" stroke="{fg}" stroke-width="5" fill="none"/>' for r in range(20,120,8))
 if shape=='sun':body='<circle cx="325" cy="145" r="83" fill="#ff712d"/><path fill="white" d="M176 250a48 48 0 0 1 0-96 75 75 0 0 1 143 21 38 38 0 1 1 0 75Z"/>'
 cover(name,bg,body)
