"""Export the multiple lockups as outlined vector art, using the bundled font."""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from xml.etree.ElementTree import fromstring
here=Path(__file__).resolve().parent
out=here/'identity'
out.mkdir(exist_ok=True)
font=TTFont(here/'fonts/DM-Sans-700.ttf')
gl=font.getGlyphSet()
def lettering():
    x=0
    parts=[]
    for c in 'multiple':
        g=gl[font.getBestCmap()[ord(c)]]
        pen=SVGPathPen(gl);g.draw(pen)
        bounds=BoundsPen(gl);g.draw(bounds)
        if not parts:x=-bounds.bounds[0]
        end=x+bounds.bounds[2]
        parts.append(f'<path transform="translate({x} 0)" d="{pen.getCommands()}"/>')
        x+=g.width-60
    return ''.join(parts),end
chars,extent=lettering()
# The rising double arch makes a closed loop at its first reversal.
def icon(palette):
    stroke,dot=palette
    return f'<g transform="scale(30)"><path d="M3.2 25C6.4 17.1 8.5 5.5 14.1 5.5C20.5 5.5 20.8 26.3 15.7 26.3C10.6 26.3 18.5 4.6 26.9 4.6C34 4.6 27.7 25 34.8 25Q38.2 25 40.8 18.3" stroke="{stroke}" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle fill="{dot}" cx="41.1" cy="8.6" r="3.1"/></g>'
on_dark=['#85a8ff','#d3e6ff']
on_light=['#2758e6','#1c314f']
def lockup(dark):
    return icon(on_dark if dark else on_light)+f'<g fill="{"#ffffff" if dark else "#101829"}" transform="translate(1590 685) scale(1 -1)">{chars}</g>'
w=1590+extent
def save(name,view,body,title):
    text=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" role="img"><title>{title}</title>{body}</svg>'
    fromstring(text);(out/(name+'.svg')).write_text(text)
save('mark','0 0 1350 900',icon(on_dark),'multiple')
save('mark-on-light','0 0 1350 900',icon(on_light),'multiple')
save('app-icon','0 0 2048 2048','<rect width="2048" height="2048" rx="455" fill="#101829"/><g transform="translate(349 574)">'+icon(on_dark)+'</g>','multiple app icon')
for name,dark in [('wordmark-on-light',False),('wordmark-on-dark',True)]:
    save(name,f'-2 -100 {w+4} 1060',lockup(dark),'multiple')
background='<rect width="1600" height="500" fill="#101829"/>'
curves=[]
for i in range(54):
    f=i/53
    curves.append(f'<path d="M590 {538+f*270:.2f} C844 {439-f*149:.2f} 912 {-124+f*850:.2f} 1230 {165+f*207:.2f} S1550 {330-f*584:.2f} 1700 {-95+f*478:.2f}" opacity="{.98-.49*f:.3f}"/>')
waves='<defs><linearGradient id="ink" x1="0" y1="0" x2="1" y2=".25"><stop stop-color="#1f3b8f"/><stop offset=".46" stop-color="#5c83ff"/><stop offset=".8" stop-color="#9abaff"/><stop offset="1" stop-color="#386cf7"/></linearGradient></defs><g fill="none" stroke="url(#ink)" stroke-width="1.4">'+''.join(curves)+'</g>'
save('signature','0 0 1600 500',background+waves+'<g transform="translate(118 203) scale(.116)">'+lockup(True)+'</g>','multiple • Reach Point Research')
