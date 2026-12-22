"""The color of GoodPoint's own footage, as one table that every clip goes through (tools/film.py uses it).
Phone video is bright, cyan, and hard at the edges. This rolls off the whites, lifts the blacks a touch, and makes strong colors deeper
instead of brighter, the way film does. To change the look, edit look() and run tools/film.py again."""
import numpy as np
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def enc(c): c=np.clip(c,0,None); return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
M1=np.array([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]]); M2=np.array([[.2104542553,.7936177850,-.0040720468],[1.9779984951,-2.4285922050,.4505937099],[.0259040371,.7827717662,-.8086757660]])
def lab(rgb): return np.cbrt(lin(rgb)@M1.T)@M2.T
def rgb(l): return enc(((l@np.linalg.inv(M2).T)**3)@np.linalg.inv(M1).T)
def look(c,a=1.):
    L=lab(c); l,A,B=L[...,0],L[...,1],L[...,2]; C=np.hypot(A,B); h=np.degrees(np.arctan2(B,A))%360
    near=lambda t,w: np.exp(-((((h-t+180)%360)-180)/w)**2)
    # tone: a gentle S, blacks lifted a touch, whites rolled off
    x=np.clip(l,0,1); s=x-.026*np.sin(2*np.pi*x); s=.030+s*.952; hi=np.clip((s-.78)/.22,0,1); s=s-.022*hi**2
    # color the way film does it: strong colors get denser instead of brighter, and phone-cyan skies come back to a plain deeper blue
    blue,lime=near(240,40),near(112,28); s=s-np.clip(C,0,.2)*(.24+.30*blue)*np.clip(x*1.6-.2,0,1)
    k=.97-.10*blue-.12*lime; C2=C*k; C2=C2/(1+np.clip(C2-.16,0,None)*2.4); h2=h-1.5*blue-5*lime
    A2,B2=C2*np.cos(np.radians(h2)),C2*np.sin(np.radians(h2)); warm=np.clip((x-.45)/.55,0,1)*(1-blue*np.clip(C/.05,0,1)); B2=B2+.0095*warm; A2=A2+.0022*warm
    o=rgb(np.stack([s,A2,B2],-1)); return np.clip(c+(o-c)*a,0,1)

def cube(path,n=33):
    g=np.linspace(0,1,n); b,gg,r=np.meshgrid(g,g,g,indexing='ij'); o=look(np.stack([r,gg,b],-1)).reshape(-1,3)
    open(path,'w').write(f'TITLE "GoodPoint footage"\nLUT_3D_SIZE {n}\n'+'\n'.join('%.5f %.5f %.5f'%tuple(v) for v in o)+'\n')
