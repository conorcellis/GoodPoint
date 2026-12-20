import json,math,sys
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
import uharfbuzz as hb
src,out=sys.argv[1],sys.argv[2]
f=TTFont(src);gs=f.getGlyphSet();cmap=f.getBestCmap()
chars="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'&.,"
class P(BasePen):
    def __init__(s,gs):super().__init__(gs);s.rings=[];s.cur=None
    def _moveTo(s,p):s.cur=[p]
    def _lineTo(s,p):s.cur.append(p)
    def _qCurveToOne(s,c,p):
        p0=s.cur[-1];L=math.dist(p0,c)+math.dist(c,p);n=max(2,min(10,math.ceil(L/18)))
        for i in range(1,n+1):
            u=i/n;v=1-u;s.cur.append((v*v*p0[0]+2*v*u*c[0]+u*u*p[0],v*v*p0[1]+2*v*u*c[1]+u*u*p[1]))
    def _curveToOne(s,c1,c2,p):
        p0=s.cur[-1];L=math.dist(p0,c1)+math.dist(c1,c2)+math.dist(c2,p);n=max(2,min(12,math.ceil(L/18)))
        for i in range(1,n+1):
            u=i/n;v=1-u;s.cur.append(tuple(v**3*p0[k]+3*v*v*u*c1[k]+3*v*u*u*c2[k]+u**3*p[k] for k in (0,1)))
    def _closePath(s):
        r=s.cur
        if len(r)>1 and math.dist(r[0],r[-1])<0.01:r=r[:-1]
        if len(r)>2:s.rings.append(r)
        s.cur=None
    _endPath=_closePath
blob=hb.Blob.from_file_path(src);face=hb.Face(blob);font=hb.Font(face)
def shape(t):
    b=hb.Buffer();b.add_str(t);b.guess_segment_properties();hb.shape(font,b,{"kern":True,"liga":True})
    return b.glyph_infos,b.glyph_positions
G={}
for ch in chars:
    gn=cmap.get(ord(ch))
    if not gn:continue
    p=P(gs);gs[gn].draw(p)
    G[ch]=[gs[gn].width,[[v for pt in r for v in (round(pt[0]),round(pt[1]))] for r in p.rings]]
K={}
for a in G:
    for b in G:
        inf,pos=shape(a+b)
        if len(pos)!=2:continue
        d=pos[0].x_advance-G[a][0]
        if d:K[a+b]=d
# ligature check for the real words
for w in ["creative","technology","Creative","Technology"]:
    inf,pos=shape(w);print(w,len(inf),sum(p.x_advance for p in pos))
json.dump({"upm":f['head'].unitsPerEm,"g":G,"k":K},open(out,'w'),separators=(',',':'))
print(len(G),len(K))
