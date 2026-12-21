"""Sets the test homepage's headlines in Reckless as drawn artwork, one small SVG per word, so lines still wrap.
The font file itself never goes on the site: python3 tools/lab-headlines.py <Reckless .otf> writes tools/lab-headlines.json.
When there is a web licence for Reckless, this step goes away and the headlines become ordinary text."""
import sys,json,html,os
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src=sys.argv[1]
# text: tracking in em. Large lines are set a little tighter than names
LINES={
 "Make something beautiful with us":-.018,
 "Art and technology belong together":-.014,
 "Work and ideas":-.012,
 "It usually starts with a website":-.014,
 "Tell us what you’re working on":-.018,
}
site=json.load(open(R+'/content/site.json'))
for k in site['work']['order']:LINES[json.load(open(f'{R}/content/cases/{k}.json'))['name']]=-.008
for c in site['ideas']['cards']:LINES[c['title']]=-.006
tt=TTFont(src);gs=tt.getGlyphSet();order=tt.getGlyphOrder();upm=tt['head'].unitsPerEm
face=hb.Face(hb.Blob.from_file_path(src));font=hb.Font(face)
def shape(t):
    b=hb.Buffer();b.add_str(t);b.guess_segment_properties();hb.shape(font,b,{'kern':True,'liga':True,'calt':True})
    return [(order[i.codepoint],i.cluster,p.x_advance,p.x_offset,p.y_offset) for i,p in zip(b.glyph_infos,b.glyph_positions)]
TOP,BOT=.80,.24   # room above and below the baseline, in em
out={}
for text,tr in LINES.items():
    g=shape(text);words=[];x=0;cur=[];start=0;spaces=[]
    for name,cl,adv,xo,yo in g:
        if text[cl]==' ':
            words.append((start,x,cur));cur=[];spaces.append(adv/upm+tr);x+=adv+tr*upm;start=x;continue
        cur.append((name,x+xo,yo));x+=adv+tr*upm
    words.append((start,x-tr*upm,cur))
    svgs=[]
    for i,(a,b,gl) in enumerate(words):
        pen=SVGPathPen(gs,ntos=lambda v:str(round(v)))
        for name,gx,gy in gl:gs[name].draw(TransformPen(pen,(1,0,0,-1,gx-a,-gy)))
        w=(b-a)/upm
        sp=f';margin-right:{spaces[i]:.4f}em' if i<len(spaces) else ''
        svgs.append(f'<svg viewBox="0 {-TOP*upm:.0f} {b-a:.0f} {(TOP+BOT)*upm:.0f}" style="width:{w:.4f}em{sp}" aria-hidden="true"><path d="{pen.getCommands()}"/></svg>')
    adv=lambda s:sum(p[2] for p in shape(s))/upm+tr*(len(s)-1)
    out[text]={'html':f'<span class="rk"><span class="vh">{html.escape(text,quote=False)}</span>'+'<wbr>'.join(svgs)+'</span>','em':round((x-tr*upm)/upm,4),
      'words':[round((b-a)/upm,4) for a,b,_ in words]}
json.dump(out,open(R+'/tools/lab-headlines.json','w'),ensure_ascii=False,indent=0)
for t,v in out.items():print(v['em'],len(v['html']),t)
print('make something',round(sum(out["Make something beautiful with us"]['words'][:2]),3),'capheight',tt['OS/2'].sCapHeight/upm,'x',tt['OS/2'].sxHeight/upm)
