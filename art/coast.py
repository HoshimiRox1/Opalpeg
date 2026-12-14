"""Paint a midsummer afternoon on the cape. Run with --movie for an MP4."""
from paint import *
def refresh():canvas(im)
im=grad([(0,'1069c4'),(135,'219ee7'),(285,'63cbfa'),(410,'c8efed')])
# warm light coming from the upper left
Y,X=np.ogrid[:h,:w]
im.paste('#bff5ff',mask=mask((1-X/w)**3*(1-Y/h)*.28))
refresh()
for x,y,z in [(410,85,250),(575,103,220),(728,298,360),(60,212,365),(1010,37,330)]:
 for i in range(5):
  xx=x+u(-.25,.35)*z
  yy=y+u(-9,10)-(xx-x)*.14
  j=u(.22,.64)*z
  p(mix(im.getpixel((int(xx*S),int(yy*S))),'ecfefe',u(.05,.17)),*rough([(xx,yy),(xx+j*.35,yy-j*.05-u(0,3)),(xx+j,yy-j*.14),(xx+j*.35,yy-j*.05)],.24))
# cumulus banks sculpted in layers and displaced at multiple scales
hh=410*S
X=np.arange(w,dtype='f')[None,:]/S
Y=np.arange(hh,dtype='f')[:,None]/S
def cloudwarp():
 return sum(noise(a,a,hh)*b for a,b in [(34,6),(15,3.2),(6,1.8),(2.5,.92),(.85,.38)])
wx,wy=X+cloudwarp(),Y+cloudwarp()
def bank(balls,tint):
 global im
 light=np.full((hh,w),-5,dtype='f')
 for x,y,z in balls:
  for i in range(14):
   if i==0:xx,yy,zz=x,y,z
   else:
    ang=u(-pi,.5)
    xx=x+z*.85*cos(ang)
    yy=y+z*.79*sin(ang)
    zz=z*u(.13,.39)
   x0,x1=max(0,int((xx-zz-40)*S)),min(w,int((xx+zz+40)*S))
   y0,y1=max(0,int((yy-zz-40)*S)),min(hh,int((yy+zz+40)*S))
   if x1<=x0 or y1<=y0:continue
   sl=np.s_[y0:y1,x0:x1]
   a=(wx[sl]-xx)/zz
   b=(wy[sl]-yy)/zz
   m=1-a*a-b*b
   fg=m>0
   lum=np.sqrt(np.maximum(0,m))*.32-a*.48-b*.84+u(-.18,.14)
   light[sl][fg]=lum[fg]
 def ink(col,a):im.paste('#'+col,(0,0,w,hh),mask(a*(light>-4)*tint))
 ink('87bde9',1.)
 ink('acd7f5',(light+.6)*2.8)
 ink('ceedfa',(light+.1)*4)
 ink('fffdf2',(light-.28)*6)
 ink('ffffff',(light-.55)*1.75)
 ink('fffef6',np.clip((390-Y)*.005,0,.7))
bank([(50,319,80),(290,355,83),(370,347,47),(418,368,63),(520,382,60),(554,335,23),(624,356,47),(672,372,42),(775,342,53),(1000,355,82),(1100,342,103),(1280,350,125)],.75)
bank([(1290,250,170),(1120,264,117),(1040,304,81),(998,318,45),(966,343,53),(1138,312,72)],1)
bank([(-55,231,201),(125,250,116),(228,267,90),(294,282,35),(310,313,50),(387,329,24),(170,343,91),(55,305,90),(233,325,60),(-8,337,79)],1)
del wx,wy
refresh()
# wooded peninsulas
for ridge,a,b,col in [
 ([(0,294),(87,309),(188,362),(256,345),(287,353),(323,349),(386,379),(430,395)],'87b8d4','b1dcd9','a2cbd4'),
 ([(403,395),(488,381),(565,354),(598,368),(645,339),(670,346),(725,315),(851,344),(988,324),(1282,280)],'72a9d1','a4d1d5','92cad4'),
 ([(0,287),(92,334),(146,341),(210,372),(272,390),(302,406)],'4b92b9','89cad1','69b8c2'),
 ([(525,407),(664,361),(690,371),(760,354),(833,324),(970,329)],'488ea9','75bdc3','65b4b7'),
 ([(0,320),(66,354),(104,362),(139,391),(196,399),(217,410)],'286e99','529ba9','4f9ba3')]:
 xy=rough(ridge,.51)
 m=Image.new('L',(w,h))
 ImageDraw.Draw(m).polygon(pts(xy+[(ridge[-1][0],415),(ridge[0][0],415)]),255)
 im.paste(grad([(ridge[0][1] if ridge[0][1]<350 else 336,a),(409,b)]),mask=m)
 refresh()
 for x,y in xy:
  if u(0,1)<.25:
   z=u(8,46)
   patch(mix(a,col,u(.35,1)),(x,y),(x+4,y+7),(x-z,y+z*.62),b=.28)
   for j in range(4):
    e(col,x+u(-5,2),y+u(-1,4),u(.6,2),u(.6,2))
for i in range(160):
 x=u(0,154)
 y=u(376+.14*x,402)
 z=u(1,4)
 r(pick(['e8e7d8','a2c2ca','accadb']),x,y,x+z,y+z*.7)
 if i%2:l('b77865',.62,(x,y),(x+z,y))
# Sea
sea=grad([(401,'328ec4'),(427,'1385be'),(469,'0caaca'),(526,'1cc4cf'),(596,'44dbc8'),(670,'179fae'),(720,'067993')])
im.paste(sea.crop((0,401*S,w,h)),(0,401*S))
mH=h-401*S
A=np.arange(mH,dtype='f')[:,None]/S
m=np.s_[0:mH,:]
n=noise(110,28,mH)*.32+noise(37,6,mH)*.16+noise(26,2,mH)*.08+noise(8,.7,mH)*.053
def foam(k,a):im.paste('#'+k,(0,401*S,w,h),mask(a))
foam('086697',np.maximum(n,0)*.61)
foam('b4ffdb',np.maximum(-n,0)*.74)
foam('fffcd9',np.exp(-((X-322)/(132+A*.36))**2)*np.clip(.23+n*.48,0,1))
refresh()
for i in range(3500):
 x,y=u(0,1280),401+u(.1,1)**1.5*310
 s=(y-360)/194
 b=u(1,32)*s
 f=u(.06,.42)
 k=mix(im.getpixel((int(x*S),int(y*S))),pick(['e0fdf3','b5ffdf','1f71ad','0597ba']),f)
 p(k,(x-b,y),(x,y-u(.3,1.5)*s),(x+b*.28,y),(x+b,y+u(-1,1)*s),(x-b*.3,y+.5*s))
for i in range(340):
 x=R.gauss(320,121)
 y=u(405,631)
 b=u(1,5)*(y-345)/140
 e(pick(['a5f5f2','ccfffe','99e3ed']),x,y,b,u(.2,.65))
# the headland, its reflection, and breaking surf
for i in range(1300):
 x,y=u(596,1280),u(490,680)
 if y>514+(x-600)*.32+u(-30,15):continue
 a=u(1,29)
 e(mix('045179','0294a3',u(.18,1)),x,y,a,a*.092)
for i in range(180):
 x=u(516,1150)
 y=496+(x-516)*.25+u(-18,12)
 a=u(4,29)
 e(pick(['74e6d8','ccfff4','32c8c4']),x,y,a,a*.061)
top=[(493,485),(564,462),(594,414),(679,387),(732,331),(787,315),(888,318),(974,337),(1052,383),(1144,394),(1280,343)]
bottom=[(1280,646),(1148,621),(1053,598),(943,589),(881,556),(799,546),(736,505),(649,499),(558,483),(493,485)]
p('23405b',*rough(top+bottom,.75))
def rock(x,y,a,b):
 base=pick(['253f57','344d64','3f5769','253e56'])
 mid=pick(['4b6978','617282','626e77','717777'])
 light=pick(['d2b996','d8c9a2','c2b499','9c9988'])
 patch(base,(x,y),(x+.23*a,y-b*.84),(x+.55*a,y-b),(x+.86*a,y-.62*b),(x+a,y),b=.43)
 patch(mid,(x,y),(x+.21*a,y-.85*b),(x+.57*a,y-b),(x+.47*a,y-.66*b),(x+.32*a,y-.56*b),(x+.3*a,y-.28*b),b=.45)
 patch(light,(x,y),(x+.2*a,y-b*.84),(x+.51*a,y-b*.99),(x+.31*a,y-b*.77),(x+.19*a,y-b*.26),b=.34)
 for j in range(8):
  i=u(0,.73)
  xx=x+a*(.18+i*.3+u(0,.29))
  yy=y-b*(1-i)*.76
  patch(pick([base,mid]),(xx,yy),(xx+a*.08,yy),(xx+a*u(-.1,.1),yy+.24*b),b=.31)
for x,y,a,b in [(535,480,194,67),(609,491,162,83),(668,503,171,142),(747,536,146,182),(823,541,171,168),(911,574,247,167),(1046,601,247,189),(1156,628,190,200)]:
 rock(x,y,a,b)
for i in range(85):
 x=u(462,1198)
 a=u(8,78)
 y=470+max(0,x-518)*.21+u(-26,17)
 if x<533:y=u(468,487)
 rock(x,y,a,a*u(.26,.74))
 for j in range(4):
  xx=x+u(-.16,.9)*a
  yy=y+u(1,4)
  e(pick(['eafffa','75e9e2','a6e3de']),xx,yy,u(.08,.6)*a,u(.4,1.6))
# joints in the cliff
for i in range(5400):
 x,y=u(600,1220),u(366,582)
 k=im.getpixel((int(x*S),int(y*S)))
 if k not in [tuple(c(v)) for v in ('253f57','344d64','3f5769','253e56','4b6978','617282','626e77','717777','d2b996','d8c9a2','c2b499','9c9988')]:continue
 a=u(1,6)
 b=u(1,16) if y<420+(x-430)*.25 else u(0,3)
 p(mix(k,pick(['4d5867','2f3a56','dfcfaf','243748']),u(.04,.23)),(x,y),(x-a*.5,y+b*.42),(x-a*.5+u(-3,1),y+b),(x+a*.5,y+b*.33))
# green cap
patch('226350',*top[1:],(1281,454),(1132,482),(1040,432),(940,456),(893,403),(808,380),(733,405),(678,399),(614,446))
patch('579540',*top[1:],(1280,410),(1135,438),(1002,414),(922,401),(826,359),(726,370),(690,392),(618,423))
patch('afc841',*top[2:9],(913,358),(803,343),(738,350),(676,390))
def shrub(x,y,z):
 for i in range(22):
  a,b=u(-.85,.85),u(-.78,.78)
  if a*a+b*b>.81:continue
  k=pick(['184953','18584b','11644f','236746']) if a+b>0 else pick(['357f40','568c36','78ac32','267143'])
  e(k,x+a*z,y+b*z,z*u(.12,.44),z*u(.12,.35))
  for j in range(6):
   e(mix(k,'bada42',u(.17,.62)),x+a*z+u(-.25,0)*z,y+b*z+u(-.25,0)*z,z*u(.035,.16),z*u(.04,.1))
for i in range(120):
 x=u(583,1280)
 y=np.interp(x,[560,715,815,910,1050,1160,1280],[450,384,361,392,422,451,403])
 z=u(4,25)
 shrub(x,y+u(-20,21),z)
# crest of the hill
ridge=[(573,449),(611,413),(683,380),(735,327),(786,306),(852,301),(899,309),(971,329),(1071,376),(1147,382),(1290,307)]
p('589330',*rough(ridge,.32),*rough([(1290,409),(1149,433),(1079,402),(1012,399),(934,372),(863,351),(774,343),(719,360),(638,414),(574,460)],.59))
for j,k in enumerate(['80ac33','a6c936','c5d94a']):
 shift=2+j*8
 p(k,*rough(ridge,.32),*rough([(1290,379-shift),(1159,404-shift),(1062,392-shift),(998,368-shift),(952,362-shift),(887,331-shift),(817,344-shift),(737,354-shift),(673,395-shift),(599,433-shift)],.43))
for i in range(1200):
 x=u(613,1255)
 y=np.interp(x,*zip(*ridge))+u(0,32)
 k=mix(im.getpixel((int(x*S),int(y*S))),pick(['fcf56f','e7ed73','426c32']),u(.12,.61))
 p(k,(x,y),(x+u(0,4),y-u(.5,3)),(x+u(3,9),y))
# fence
prev=None
for x in range(717,1005,13):
 y=np.interp(x,*zip(*ridge))+9
 l('655644',1.7,(x,y-8),(x,y))
 l('fff6ca',.7,(x-1,y-8),(x-1,y-1))
 if prev:
  for z in [2,6]:l('716448',.7,(prev[0],prev[1]-z),(x,y-z))
 prev=x,y
# keeper's house
def house(x,y,t):
 def P(k,*xy):p(k,*[(x+a*t,y+b*t) for a,b in xy])
 def B(k,a,b,f,g):r(k,x+a*t,y+b*t,x+f*t,y+g*t)
 P('fff0c6',(0,0),(0,-30),(19,-51),(38,-31),(38,0))
 B('b2b5b4',38,-30,93,0)
 B('6a7483',38,-30,93,-24)
 B('984331',66,-55,73,-37)
 B('f97d47',64,-55,68,-36)
 P('6d3942',(-6,-29),(17,-53),(74,-53),(99,-27),(37,-27),(18,-46),(-6,-24))
 P('de4532',(16,-53),(75,-53),(99,-30),(37,-30))
 for j in range(7):
  a=j*3
  P('f76a3d',(16+a,-53+a),(75+a,-53+a),(76+a,-52+a),(17+a,-52+a))
 for i in (7,24,48,64,80):
  B('fbeace',i-1,-20,i+7,-8)
  B('33516a',i,-19,i+6,-9)
  B('92c4d4',i+3,-18,i+5,-14)
 B('473e44',15,-16,21,0)
 B('385872',16,-37,22,-31)
house(753,320,.68)
house(875,327,.84)
# lighthouse lantern, shaft, gallery and balcony
x=843
p('455873',(801,318),(822,169),(865,169),(888,320))
p('c3d4e0',(803,317),(823,170),(864,170),(886,319))
p('fffdef',(803,317),(823,170),(841,170),(841,318))
p('f3eee3',(829,318),(835,170),(847,170),(851,318))
p('839bb2',(874,318),(858,170),(864,170),(886,319))
p('5b718b',(803,304),(885,306),(889,319),(800,319))
p('ddd8bc',(803,304),(840,305),(840,319),(800,319))
for y in [206,241,276]:
 a=829-(y-205)/16
 r('cbb9a1',a-1,y-1,a+9,y+14)
 r('26445b',a,y,a+7,y+13)
 r('82b1cd',a+2,y+2,a+6,y+6)
 l('ede3c1',1,(a-2,y+15),(a+10,y+15))
p('506582',(820,171),(867,171),(868,189),(857,193),(844,191),(836,185),(823,184))
p('93343a',(809,166),(879,166),(867,181),(821,181))
p('ec4a2d',(809,166),(846,166),(842,181),(821,181))
r('253a4d',807,162,880,168)
r('fee0a0',808,163,847,165)
r('2d3e51',823,121,864,162)
for i in range(4):
 a=825+i*10
 r(pick(['4d8aa4','507b91','6da6b0']),a,124,a+7,152)
 p('aad7d8',(a,124),(a+7,124),(a,136))
r('9a3735',820,151,866,161)
r('ee422b',821,151,843,161)
r('22394e',816,117,870,124)
p('7d2b36',(815,118),(826,104),(840,99),(848,99),(861,104),(872,118))
p('ef3f24',(815,118),(826,104),(840,99),(848,99),(851,106),(855,117))
p('ff8644',(819,115),(826,105),(841,100),(833,104),(828,115))
r('754143',841,91,845,102)
l('25435a',1.4,(843,96),(843,71))
e('de3e2a',843,90,3.5,3.4)
l('223c58',1.3,(806,149),(881,149))
l('223c58',.9,(806,155),(881,155))
for i in range(12):
 l('254458',1,(806+i*6.8,148),(806+i*6.8,162))
for i in range(38):
 x=u(713,1058)
 y=np.interp(x,*zip(*ridge))+u(13,31)
 z=u(4,17) if x>947 or x<778 else u(3,8)
 shrub(x,y,z)
# foreground meadow
def blade(x,y,a,b,z,k):
 p(k,(x,y),(x+a*.31-z,y-b*.48),(x+a,y-b),(x+a*.45+z*.44,y-b*.46))
def meadow(side):
 def base(x):
  t=x if side==0 else 1280-x
  return 589+t*.45+16*sin(t*.02) if side==0 else 426+t*.68+24*sin(t*.015)
 a,b=(0,382) if side==0 else (751,1281)
 xy=[(x,base(x)) for x in range(a,b,7)]
 p('095059',*rough(xy,.5),(b,770),(a,770))
 for i in range(140):
  x=u(a,b)
  y=base(x)+u(-10,54)
  if y<752:shrub(x,y,u(7,32))
 for j in range(3000):
  x=u(a,b)
  y=base(x)+u(-1,281)
  if y>785:continue
  s=u(.15,1.22)
  a1=u(-32,34)*s
  b1=u(18,68)*s
  k=pick(['277847','185946','125443','1f7551','165554','3a883e','063f45','56a134','99bb2e'])
  blade(x,y,a1,b1,u(2,9)*s,k)
  if j%3==1:blade(x,y,a1-2,b1,u(.5,2)*s,mix(k,'eaea61',.67))
 for j in range(480):
  x=u(a,b)
  y=base(x)+u(1,235)
  if y>810:continue
  z=u(.22,1.09)
  a1=u(-32,24)*z
  b1=u(29,117)*z
  k=pick(['b8cf49','708934','a4b732'])
  l(k,1.35*z,(x,y),(x+a1*.36,y-b1*.55),(x+a1,y-b1))
  x,y=x+a1,y-b1
  if j%3==0:
   blade(x,y,a1*.5,b1*.32,3*z,'ded867')
   continue
  k=pick(['fffad7','f8fafa','ffc421','ff7852','fffbe1','ffc121'])
  t=u(4,11)*z
  f=u(.36,1)
  for i in range(8):
   ang=i*pi/4+j
   dx,dy=cos(ang)*t,sin(ang)*t
   p(mix(k,'b25a35',u(0,.25)),(x,y),(x+dx*.65-dy*.32,y+dy*f*.65+dx*f*.32),(x+dx,y+dy*f),(x+dx*.65+dy*.32,y+dy*f*.65-dx*f*.32))
  e('eb8218',x,y,t*.36,t*.27)
  e('ffda34',x-t*.07,y-t*.09,t*.26,t*.2)
meadow(0)
meadow(1)

# pastels on a toothy paper
arr=np.array(im).astype('f')
grain=noise(12,10)*1.6+noise(3,2)*1.6+noise(.5,.5)*4.1
arr+=grain[:,:,None]
im=Image.fromarray(np.uint8(arr.clip(0,255)))
scene=im
def boat(x,y,s,t):
 q=sin(t*2.62)*.021
 def pos(a,b):return (x+s*(a-b*q),y+s*(b+a*q))
 def P(k,*xy):p(k,*[pos(a,b) for a,b in xy])
 def L(k,n,*xy):l(k,n*s,*[pos(a,b) for a,b in xy])
 # reflected sails
 for j in range(54):
  f=j/54
  xx=x+s*(sin(j*146+t*.8)*(18-12*f)+sin(j*36+t*2)*(6+f*12))
  yy=y+s*(2.2+f*54)
  k=mix('32c7d2',pick(['fff8d3','e2fff7']),(1-f)*(.35+.39*cos(j+t*3)))
  e(k,xx,yy,s*(7+cos(j*865+t)*6),s*.6)
 for j in range(16):
  xx=x+s*(sin(j*446+t*.74)*25)
  yy=y+s*(3+j*.49)
  e(pick(['1887a0','13899e']),xx,yy,s*(5+cos(j*265+t)*5),s*.65)
 L('173754',2,(0,0),(0,-96))
 L('fff8ea',.8,(-1,0),(-1,-96))
 L('fbf1cf',.8,(-26,-6),(0,-91),(34,-7))
 P('ff4125',(0,-96),(0,-89),(-15,-91+sin(t*8)*1.6))
 P('ffe7b2',(-1,-89),(-4,-19),(-31,-19),(-28,-37),(-21,-55),(-11,-76))
 P('fffde8',(-2,-87),(-10,-69),(-18,-48),(-23,-21),(-30,-21),(-27,-37),(-20,-56))
 P('fffcf5',(2,-82),(6,-19),(34,-13),(28,-39),(20,-59))
 P('e2e5de',(2,-82),(6,-19),(16,-17),(11,-55))
 L('a25a3e',1.6,(-31,-19),(-1,-18))
 P('42556a',(-35,-9),(38,-10),(27,0),(-27,0))
 P('e85938',(-32,-6),(34,-7),(30,-4),(-30,-3))
 P('fff3d5',(-14,-8),(-8,-15),(10,-15),(16,-8))
 L('fff1bb',1.8,(-34,-9),(38,-10))
 L('3d465c',2,(-5,-12),(7,-12))
 for j in range(16):
  xx=x+s*(sin(j*446+t*.74)*44-7)
  yy=y+s*(sin(j+t*2)*1.2+1)
  e('edffff',xx,yy,s*(5+cos(j*265+t)*4),s*.65)
def gull(x,y,s,t):
 # flapping, then a long glide
 f=sin(t*7)*max(0,sin(t*1.53))**2
 roll=sin(t*.92)*.31
 def P(k,*xy):p(k,*[(x+s*(a-b*roll),y+s*(b+a*roll)) for a,b in xy])
 for i in (-1,1):
  a=8*f-7
  b=19*f-5
  P('26435a',(0,2),(i*9,a+3),(i*21,b),(i*13,a-1),(i*9,a-1),(0,-1))
  P('fffced',(0,1),(i*9,a+2),(i*17,b-1),(i*13,a-1),(i*9,a-1),(0,-1))
 P('fffdfa',(-3,1),(-2,-1),(0,-2),(5,1),(1,3))
 P('305068',(-2,2),(4,1),(2,4),(0,4))
glints=[]
for i in range(1010):
 x=R.gauss(324,114) if i<490 else u(12,905)
 y=u(403,719)
 if y>min(538+x*.3,609+(x-100)*.91) or (x>435 and y<(x-435)*.24+493):continue
 if x>745 and y>675-(x-745)*.82:continue
 z=(y-350)/238*u(.55,2)
 glints.append((x,y,z,u(1.92,5.23),u(0,6.28),u(0,1)))
def frame(t):
 global im
 im=scene.copy()
 refresh()
 # glints ripple with the wave fronts
 for x,y,z,s,b,k in glints:
  f=sin(b+t*s)
  if f<.18:continue
  xx=x+z*1.45*cos(t+s+b)
  yy=y+z*1.2*sin(s+t*2)
  col=mix('85ddd9','fffef1',f)
  e(col,xx,yy,f*4.5*z,f*z*.79)
  if k<.061 and f>.69:
   a=(f-.69)*22*z
   p('fffefa',(xx,yy-a),(xx+a*.135,yy-a*.13),(xx+a,yy),(xx+a*.135,yy+a*.13),(xx,yy+a),(xx-a*.135,yy+a*.13),(xx-a,yy),(xx-a*.135,yy-a*.13))
 boat(153+2.65*t,426+.46*cos(2*t),.36,t+2)
 boat(270+5.85*t,498+1.32*sin(2.3*t),1.04,t)
 for i,(x,y,z) in enumerate([(514,136,1.04),(581,171,.79),(422,191,.56),(628,144,.47),(326,265,.35),(354,259,.26),(310,268,.24),(1167,190,.87),(1264,151,1.15),(1381,155,.64),(1390,205,.74),(1454,181,.55)]):
  xx=x-t*(23+z*7)+8*sin(t*.4+i)
  yy=y+sin(t*.88+i*2)*6*z+sin(t*.39+i)*21*z
  gull(xx,yy,z,t+i*2.9)
 return im.resize((W,H),Image.Resampling.BOX)
frame(0).save('/tmp/coast.png')
if '--movie' in sys.argv:
 from encode import movie
 movie(frame,'coast',24)
