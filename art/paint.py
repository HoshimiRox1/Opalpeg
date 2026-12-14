"""Small shared painting primitives."""
import os,sys,math,random,wave,subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from math import sin,cos,pi
root=Path(__file__).resolve().parents[1]
R=random.Random(413)
u=R.uniform
pick=R.choice
rng=np.random.default_rng(132)
S=2
W,H=1280,720
w,h=W*S,H*S
def c(a):
 if type(a)==str:return bytes.fromhex(a)
 return a
def mix(a,b,f):
 return tuple(max(0,min(255,int(x+f*(y-x)))) for x,y in zip(c(a),c(b)))
def grad(stops,h=h,w=w):
 a=np.array([list(c(t)) for y,t in stops])
 v=np.array([np.interp(np.arange(h)/S,[y for y,t in stops],b) for b in a.T]).T.astype('uint8')
 return Image.fromarray(np.broadcast_to(v[:,None,:],(h,w,3)))
def noise(x,y,hh=h,ww=w):
 return np.array(Image.fromarray(rng.standard_normal((int(hh/(S*y))+1,int(ww/(S*x))+1),dtype='f')).resize((ww,hh),Image.Resampling.BICUBIC))
def mask(a):return Image.fromarray(np.uint8(np.clip(a,0,1)*255))
def pc(a):return '#'+a if type(a)==str else a
def pts(xy):return [(int(x*S+.5),int(y*S+.5)) for x,y in xy]
def p(k,*xy): d.polygon(pts(xy),pc(k))
def e(k,x,y,rx,ry):d.ellipse(pts([(x-rx,y-ry),(x+rx,y+ry)]),pc(k))
def l(k,b,*xy):d.line(pts(xy),pc(k),max(1,round(b*S)),joint='curve')
def r(k,x,y,X,Y):d.rectangle(pts([(x,y),(X,Y)]),pc(k))
def rough(xy,s=1,stop=3):
 out=[xy[0]]
 def split(x,y,X,Y):
  a=math.hypot(x-X,y-Y)
  if a>stop:
   b=s*u(-1,1)*a**.67
   i=(x+X)*.5+b*(y-Y)/a
   j=(y+Y)*.5+b*(X-x)/a
   split(x,y,i,j)
   split(i,j,X,Y)
  else:out.append((X,Y))
 for t,q in zip(xy,xy[1:]):split(*t,*q)
 return out
def patch(k,*xy,b=.5):
 p(k,*rough(xy+(xy[0],),b))
def canvas(im):
 global d
 d=ImageDraw.Draw(im)
