"""An evening at the bay and a morning on the lake. Pass --movie for both films."""
from paint import *
from encode import movie
def tree(x,y,size,col,lit=None):
 l(col,max(.5,size*.021),(x,y),(x,y-size))
 for i in range(20):
  t=u(.08,.94)
  a=x+u(-.018,.018)*size
  b=y-size*t
  dx=(1-t)**.69*size*u(.06,.21)
  dy=size*u(.08,.18)
  color=mix(col,lit,u(.03,.32)) if lit else col
  p(color,(x,b-dy),(a+dx,b+dy*.32),(a+dx*.24,b),(a,b+dy*.32),(a-dx,b+dy*.28),(a-dx*.28,b-dy*.36))
  if lit:
   p(mix(col,lit,u(.25,.86)),(x,b-dy),(a-dx,b+dy*.28),(a-dx*.3,b-dy*.25))
def wall(top,y,k,g=None):
 chain=rough(top,.52)
 p(k,*chain,(top[-1][0],y),(top[0][0],y))
 if g:
  for x,b in chain:
   if u(0,1)<.52:
    a=min(y-b,u(7,75))
    patch(mix(k,g,u(.25,.8)),(x,b),(x+4,b+7),(x-a*.85,b+a),(x-a*.42,b+a*.33),b=.28)
 return chain
def grove(top,y,k,b,z):
 chain=wall(top,y,k,b)
 for x,t in chain:
  tree(x,t+2,z*u(.35,1.32),k,b)
def evening():
 im=grad([(0,'4d5190'),(90,'ba5e99'),(184,'fc6d65'),(310,'ffab48'),(371,'ffda72'),(425,'ff8a41')])
 canvas(im)
 # streaks of wind-blown clouds
 X=np.arange(w,dtype='f')[None,:]/S
 Y=np.arange(h,dtype='f')[:,None]/S
 a=noise(165,39)+.48*noise(64,12)+.21*noise(37,6)+.12*noise(12,2)+.067*noise(4,1)
 a+=(155-Y)/190
 im.paste('#ffc255',mask=mask(a*3.6))
 im.paste('#ff7953',mask=mask((a-.07)*4.5))
 im.paste(grad([(0,'5c396d'),(98,'953765'),(218,'d35054'),(326,'ff9650')]),mask=mask((a-.14)*3.4))
 for j in range(50):
  x=u(-20,1320)
  y=u(238,372)
  a=u(15,164)
  patch(mix('ff8953','ffda76',u(0,.55)),(x-a,y),(x,y-u(1,8)),(x+a*.72,y-3),b=.23)
 # the sun
 dist=(X-415)**2+(Y-296)**2
 im.paste('#ffb13e',mask=mask(.74*np.exp(-dist/56000)))
 im.paste('#fff782',mask=mask(.84*np.exp(-dist/8900)))
 e('ffffce',415,296,59,59)
 for j in range(3):
  shift=j*31
  wall([(0,285+shift),(159,309+shift),(233,334+shift),(329,369+shift),(435,380+shift),(548,337+shift),(629,350+shift),(734,303+shift),(835,325+shift),(988,281+shift),(1063,312+shift),(1219,238+shift),(1281,254+shift)],422,['e86d4c','b34e50','823c57'][j])
 im.paste('#ff9b38',mask=mask(.74*np.exp(-dist/45000)*np.clip((Y-320)/82,0,1)))
 # wooded islands
 grove([(0,268),(112,333),(175,388),(277,408),(348,421)],425,'5e3555','af4651',11)
 grove([(1016,424),(1129,395),(1218,321),(1281,310)],425,'542e4d','943d4b',12)
 for x,y in [(118,365),(182,395),(69,352),(50,350),(13,328),(1262,345),(1245,357)]:
  tree(x,y,u(42,105),'432747','894052')
 # shrine gate
 base='502039'
 glow='a53129'
 for x in [745,940]:
  p(base,(x-24,425),(x-8,157),(x+8,157),(x+24,425))
  p(glow,(x-21,419),(x-6,158),(x,158),(x-8,417))
  p('ef7034',(x-23,410),(x-8,165),(x-5,165),(x-19,400))
  r('331f36',x-23,375,x+23,425)
  for j in [-1,1]:
   a=x+j*37
   r(base,a-6,335,a+6,425)
   r(glow,a-6,335,a-3,415)
   r('371f35',a-7,333,a+7,338)
  r('3b233a',x-51,347,x+51,359)
  r('a83c2d',x-50,347,x+50,350)
  r('301d35',x-18,171,x+18,182)
 r(base,667,221,1019,235)
 r(glow,667,222,1017,227)
 r('3b1f34',832,169,853,228)
 r('a95233',823,183,862,221)
 r('3c1e34',825,185,860,219)
 p(base,(602,127),(675,143),(842,151),(1022,142),(1083,125),(1066,161),(970,172),(842,178),(711,173),(618,162))
 p('a8382c',(608,134),(675,148),(842,156),(1022,148),(1076,135),(1067,149),(997,160),(842,164),(688,157),(618,150))
 p('312137',(584,113),(654,131),(764,140),(858,142),(1018,132),(1101,111),(1086,133),(1015,149),(840,157),(666,149),(602,133))
 l('ff9c4b',1,(584,112),(654,130),(764,139),(858,141),(1018,131),(1101,110))
 pts2=[(x,235+27*sin((x-745)/195*pi)) for x in range(745,941,2)]
 l('431f37',2.8,*pts2)
 for x,y in pts2[16::16]:
  p('52223a',(x,y),(x-4,y+22),(x+4,y+22))
 return im,425,'5b2556'
def alpine():
 im=grad([(0,'0279b2'),(162,'61cbd6'),(282,'e4f6de'),(434,'89d9b8')])
 canvas(im)
 Y=np.arange(h,dtype='f')[:,None]/S
 n=noise(164,36)+noise(68,27)*.62+noise(15,9)*.32+noise(8,4)*.16+noise(3,2)*.063
 im.paste('#d8f3ef',mask=mask((n-.45)*3))
 im.paste('#fffdea',mask=mask((n-.69)*5))
 for j in range(2):
  shift=110*j
  wall([(0,177),(154,129+shift),(321,232),(440,178),(595,225),(763,213),(934,136+shift),(1089,240),(1221,154+shift),(1288,131)],420,['6ea8bc','5891a2'][j],'eff3eb')
 # snowfields
 peaks=[(82,342),(242,247),(302,223),(393,147),(437,190),(527,73),(560,112),(586,94),(645,138),(713,173),(742,147),(804,228),(870,208),(1018,337)]
 wall(peaks,442,'5a88a0','90bdc7')
 for x,y in peaks[2:-1]:
  side=u(43,110)
  patch('467596',(x,y),(x+side,y+126),(x+side*.5,y+114),(x+side*.44,y+168),b=.57)
  patch('a3ccd1',(x,y),(x-side*.18,y+83),(x-side,y+126),b=.61)
  patch('c8e9eb',(x,y-3),(x+side*.3,y+34),(x+side*.36,y+78),(x+side*.07,y+46),(x-side*.25,y+85),b=.51)
  patch('fffdf1',(x,y-3),(x-side*.12,y+54),(x-side*.54,y+94),(x-side*.34,y+41),(x-side*.73,y+75),b=.48)
 wall([(0,193),(248,288),(380,246),(488,279),(587,222),(672,284),(729,279),(822,253),(914,199),(985,259),(1143,186),(1280,209)],426,'4f8d8e','86b097')
 grove([(0,173),(178,257),(356,282),(443,321),(624,354),(725,324),(845,272),(955,284),(1083,229),(1288,145)],435,'266970','609269',13)
 im.paste('#bbe2bf',mask=mask(np.clip((Y-191)*.0025,0,.53)))
 grove([(0,215),(132,268),(218,270),(355,340),(434,355),(557,409),(696,383),(823,335),(981,321),(1106,284),(1282,249)],432,'235a54','568747',25)
 grove([(0,288),(148,340),(318,383),(445,414),(556,443)],447,'12483f','5a8a35',48)
 grove([(586,442),(705,410),(813,408),(1019,383),(1185,312),(1281,265)],448,'10433e','497530',52)
 for i in range(60):
  x=u(960,1292)
  tree(x,423,u(66,188),'0a3935','508040')
 for i in range(23):
  x=u(-15,130)
  tree(x,428,u(62,231),'103d38','598d38')
 patch('a6c33c',(451,450),(689,419),(857,392),(988,392),(1190,357),(1281,367),(1282,450),b=.3)
 for i in range(970):
  x=u(600,1280)
  y=u(442-(x-603)*.108,447)
  a=u(1,14)
  p(pick(['6aa02c','8ba72a','deed66']),(x-a,y),(x+2,y-1),(x+a,y))
 # lakeside hut
 p('ab5d32',(771,416),(771,365),(811,321),(853,361),(853,416))
 r('643a2b',853,355,946,414)
 for j in range(8):
  l('753c2a',1,(774,370+j*6),(853,370+j*6))
  l('8a452a',1,(853,370+j*6),(945,370+j*6))
 r('804727',894,299,912,336)
 r('d98245',894,299,901,336)
 r('3d3035',891,296,914,303)
 p('502528',(754,369),(808,310),(919,310),(962,369),(845,369),(810,330),(767,369))
 p('cb321d',(808,309),(918,309),(962,363),(851,363))
 for j in range(16):
  l('f85827',2,(810+j*7,310),(852+j*7,361))
 l('fff9ca',3,(758,365),(809,314),(852,365))
 for x in [781,824,866,903]:
  r('ffed9a',x,378,x+16,396)
  r('452c29',x+1,380,x+15,395)
  r('ffbd41',x+3,382,x+7,393)
  r('ffbd41',x+10,382,x+14,393)
 r('462926',803,383,819,417)
 r('492a25',802,348,819,362)
 r('ffe39b',804,350,817,360)
 for x,z in [(746,86),(728,48),(961,103),(988,68),(1125,121),(1207,132),(1252,141)]:
  tree(x,422,z,'113b2c','769b33')
 for i in range(130):
  x=u(604,1282)
  e(pick(['38453a','86805e','40612a']),x,u(437,445),u(4,15),u(1,6))
 return im,446,'036467'
def film(name):
 sun=name=='sunset'
 im,y,col=evening() if sun else alpine()
 grain=noise(13,9)*1.5+noise(2,2)*2.4+noise(.63,.6)*4
 im=Image.fromarray((np.array(im).astype('f')+grain[:,:,None]).clip(0,255).astype('uint8')).resize((W,H),Image.Resampling.LANCZOS)
 dh=H-y
 Y=np.arange(dh,dtype='f')[:,None]
 X=np.arange(W,dtype='f')[None,:]
 wet=np.array(im)[:y][::-1].copy()
 # prepare reflection, tinted with depth
 ny=np.arange(y,dtype='f')[:,None,None]
 amount=np.clip((.21 if sun else .35)+ny*.0019,0,.91)
 wet=wet*(1-amount)+np.array(list(c(col)),dtype='f')*amount
 if sun:
  weight=np.exp(-((np.arange(W)[None,:]-415)/129)**2)[:,:,None]
  wet=wet*(1-weight*.66)+np.array([255,120,55])*weight*.66
 wet=np.uint8(wet)
 def ripples():return noise(21,1,dh,W)*.55+noise(9,.44,dh,W)*.31+noise(41,2,dh,W)*.8
 wav=[ripples() for i in range(4)]
 stars=[]
 for i in range(650):
  x=R.gauss(415,70) if sun else u(0,1280)
  v=u(0,dh)
  stars.append((x,y+v,u(.6,1.8)*(v+56)/183,u(0,6),u(1.5,5.2)))
 overlay=Image.new('RGBA',(W*S,H*S))
 canvas(overlay)
 for j in range(2):
  def base(x):
   return (575 if j==0 else 551)+x*.72+13*cos(x*.027)
  def at(x):return x if not j else 1280-x
  if sun:
   for i in range(380):
    x=u(0,226)
    v=base(x)+u(12,140)
    k=pick(['241833','291835','351635'])
    dx=u(-57,65)
    b=u(52,184)
    p(k,(at(x),v),(at(x+dx*.34),v-b*.5),(at(x+dx),v-b),(at(x+dx*.34+6),v-b*.53),(at(x+6),v))
    if i%8==0:
     l('261735',1,(at(x),v),(at(x+dx*.34),v-b*.5),(at(x+dx),v-b))
     for h1 in range(32):
      e(k,at(x+dx*(1+h1*.006)+u(-2,2)),v-b-h1,1.5,2)
  else:
   for i in range(140):
    x=u(0,275)
    v=base(x)+u(10,165)
    e(pick(['113631','1f5034','446b28']),at(x),v,36,28)
    for m in range(38):
     dx,dy=u(-25,25),u(-41,12)
     e(pick(['719532','96ae29','4f9423','266a29','285625']),at(x+dx),v+dy,6,4)
    if i%2:
     for m in range(8):
      dx,dy=u(-25,25),u(-51,-16)
      e(pick(['fff37d','eeedf7','ffae23']),at(x+dx),v+dy,2,2)
 if sun:
  tree(1290,660,479,'281837')
  tree(1254,676,347,'25172d')
 else:
  for x,z in [(3,545),(48,362),(106,242),(1274,349),(1221,213)]:
   tree(x,658,z,'0d3331','326c32')
 overlay=overlay.resize((W,H),Image.Resampling.LANCZOS)
 def frame(t):
  out=im.copy()
  a=wav[0]*sin(t*1.65)+wav[1]*cos(t*1.65)+wav[2]*cos(t*2.67)*.6+wav[3]*sin(t*2.67)*.6
  v=(Y+(1.2+Y*.068)*a).clip(0,y-1).astype('int32')
  z=(X+(1+Y*.035)*a).clip(0,W-1).astype('int32')
  out.paste(Image.fromarray(wet[v,z]),(0,y))
  pen=ImageDraw.Draw(out)
  for x,b,j,k,s in stars:
   f=cos(s*t+k)
   if f<.29:continue
   xx=x+j*2*sin(s*t+k)
   m=f*j*8
   pen.line((xx-m,b,xx+m,b),mix('ff9836' if sun else '319b86','fffdbc',f),max(1,int(j*1.3)))
  for i in range(7):
   x=(105 if sun else 304)+i*43+27*t
   b=(178 if sun else 127)+sin(i*4.71)*31+cos(t+i)*11
   j=6+4*cos(i)+3
   f=sin(i*11+t*5)*max(0,sin(i+t))*.68
   for sign in [1,-1]:
    pen.polygon([(x,b),(x+sign*j*.5,b-4+j*f*.4),(x+sign*j,b-2+j*f),(x+sign*j*.5,b-2+j*f*.4),(x,b+2)],'#341a36' if sun else '#193649')
  out.paste(overlay,(0,0),overlay)
  return out
 frame(0).save('/tmp/'+name+'.png')
 if '--movie' in sys.argv:movie(frame,name,10)
film('sunset')
film('mountain')
