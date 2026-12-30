"""Rebuild with Python, numpy, scipy and Pillow. Dimensions in metres, front faces +Z."""
import json, struct, io
from pathlib import Path
from math import sin, cos, pi, sqrt, atan2
from collections import defaultdict
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

out=Path(__file__).resolve().parents[2]/'public/models/grand-palace.glb'
buf=bytearray()
g=dict(asset=dict(version='2.0',generator='Grand Palace architectural study'),scene=0,
       scenes=[dict(nodes=[0])],nodes=[dict(name='GrandPalace',children=[])],
       meshes=[],materials=[],textures=[],images=[],accessors=[],bufferViews=[])
def view(b):
    buf.extend(bytes(-len(buf)%4))
    g['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(b)))
    buf.extend(b)
    return len(g['bufferViews'])-1
def texture(a,lossless=False):
    im=Image.fromarray(np.clip(a,0,255).astype('uint8'))
    f=io.BytesIO()
    im.save(f,'PNG' if lossless else 'JPEG',quality=91,subsampling=0,optimize=True)
    i=len(g['textures'])
    g['images'].append(dict(bufferView=view(f.getvalue()),mimeType='image/png' if lossless else 'image/jpeg'))
    g['textures'].append(dict(source=i))
    return dict(index=i)
rng=np.random.default_rng(42)
N=512
y,x=np.mgrid[:N,:N]/N
def noise(a,b=None):
    z=gaussian_filter(rng.standard_normal(x.shape),(a,a if b is None else b),mode='wrap')
    return z/z.std()
grain=noise(.35)
cloud=noise(25)+.5*noise(7)+.25*noise(2)
def mat(name,color,rough,metal=0,tone=None,h=None,strength=1,emit=None):
    p=dict(roughnessFactor=rough,metallicFactor=metal)
    m=dict(name=name,pbrMetallicRoughness=p)
    if tone is None:
        p['baseColorFactor']=[(c/255)**2.2 for c in color]+[1]
    else:
        p['baseColorTexture']=texture(np.array(color)*(1+tone[:,:,None]))
        if h is not None:
            a,b=[(np.roll(h,1,j)-np.roll(h,-1,j))*strength for j in [1,0]]
            n=np.dstack((a,b,np.ones_like(a)))
            m['normalTexture']=texture(127.5+127.5*n/np.linalg.norm(n,axis=2,keepdims=True))
        p['roughnessFactor']=1
        p['metallicRoughnessTexture']=texture(np.dstack((np.ones_like(x),rough-.24*tone,np.ones_like(x)))*255)
    if emit:m['emissiveFactor']=emit
    g['materials'].append(m)
    return len(g['materials'])-1
pl=mat('Ivory lime plaster',(244,233,214),.79,0,cloud*.007+grain*.015,grain,.023)
trim=mat('Carved limestone',(255,246,226),.56,0,cloud*.012+grain*.012,grain,.024)
shade=mat('Champagne fillet',(193,160,115),.48,.19)
u=x+.006*noise(48,8)+.002*noise(12,4)
fib=noise(30,.55)*.13+noise(70,4)*.14+np.sin(u*2*pi*76)*.048
wood=mat('Polished jackwood',(118,54,27),.31,0,fib+grain*.025,fib,.21)
dark=mat('Walnut recess',(48,21,13),.36)
v=np.sin((x+y+cloud*.046)*pi*2)
vein=np.exp(-abs(v)*64)*1.75
stone=mat('Veined black granite',(35,34,39),.235,0,vein+.12*cloud+.14*grain,grain,.014)
glass=mat('Reflective smoke glass',(160,178,194),.14,.18,emit=[.03,.036,.042])
gold=mat('Brushed brass',(247,181,78),.255,.89,noise(.3,16)*.056,noise(.3,12),.018)
light=mat('Amber step lamps',(255,204,103),.25,.25,emit=[1,.58,.18])
tile=np.minimum((x*32)%1,(y*12+(x*32//1%2)*.5)%1)
roof=mat('Slate tiles',(88,92,103),.65,0,.05*cloud+.05*grain-.32*(tile<.07),np.minimum(tile,.14),2)
leaf=mat('Palm fronds',(91,121,38),.58)
fig=mat('Weathered ivory marble',(242,220,181),.53,0,cloud*.024+grain*.013-.07*np.exp(-abs(v)*28),grain,.021)
floor=mat('Travertine',(206,187,163),.44,0,cloud*.037+grain*.03,grain,.038)
# Local facade coordinates allow the same joinery on all four elevations.
group='Masonry'
origin=(0,0,0)
C,S=1,0
data=defaultdict(lambda:[[],[]])
def frame(x=0,y=0,z=0,r=0):
    global origin,C,S
    origin=x,y,z
    C,S=cos(r),sin(r)
def vert(p,n,uv,ao=1):
    x,y,z=p
    a,b,c=n
    return (origin[0]+C*x+S*z,origin[1]+y,origin[2]+C*z-S*x,
            C*a+S*c,b,C*c-S*a,*uv,ao)
def face(m,ps,ao=1,scale=2):
    if m==pl and len(ps)==4 and isinstance(ao,(float,int)):
        A,B,D,E=ps
        if A[1]==B[1] and A[1]!=E[1] and max(abs(E[1]-A[1]),abs(A[0]-B[0]),abs(A[2]-B[2]))>.51:
            def mid(a,b):return tuple((x+y)/2 for x,y in zip(a,b))
            if abs(E[1]-A[1])>=max(abs(A[0]-B[0]),abs(A[2]-B[2])):
                l,r=mid(A,E),mid(B,D)
                face(m,[A,B,r,l],ao)
                face(m,[l,r,D,E],ao)
            else:
                l,r=mid(A,B),mid(E,D)
                face(m,[A,l,r,E],ao)
                face(m,[l,B,D,r],ao)
            return
    vs,ix=data[group,m]
    k=len(vs)
    a,b,c=ps[:3]
    ax,ay,az=[j-i for i,j in zip(a,b)]
    bx,by,bz=[j-i for i,j in zip(a,c)]
    i,j,l=ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx
    d=sqrt(i*i+j*j+l*l)
    n=i/d,j/d,l/d
    for q,(x,y,z) in enumerate(ps):
        u,v=(x,z) if abs(n[1])>.65 else ((z,-y) if abs(i)>abs(l) else (x,-y))
        vs.append(vert((x,y,z),n,(u/scale,v/scale),ao[q] if isinstance(ao,tuple) else ao))
    ix.extend([k,k+1,k+2])
    if len(ps)==4:ix.extend([k,k+2,k+3])
def box(m,x,y,z,w,h,d,ao=1,back=True):
    a,b=x-w/2,x+w/2
    e,f=y-h/2,y+h/2
    i,j=z-d/2,z+d/2
    A,B,D,E=(a,e,j),(b,e,j),(b,f,j),(a,f,j)
    F,G,H,I=(a,e,i),(b,e,i),(b,f,i),(a,f,i)
    face(m,[A,B,D,E],ao)
    if back:face(m,[G,F,I,H],ao)
    face(m,[B,G,H,D],ao)
    face(m,[F,A,E,I],ao)
    face(m,[E,D,H,I],ao)
    face(m,[F,G,B,A],ao*.78)
def turn(m,x,y,z,profile,count=24,flute=0,ratio=1):
    vs,ix=data[group,m]
    k=len(vs)
    for t,(h,r) in enumerate(profile):
        lo,hi=profile[max(0,t-1)],profile[min(t+1,len(profile)-1)]
        slope=(lo[1]-hi[1])/max(.00001,hi[0]-lo[0])
        for j in range(count+1):
            a=j*2*pi/count
            f=cos(18*a) if flute else 0
            R=r*(1+flute*f)
            b=18*flute*sin(18*a)
            n=(sin(a)+b*cos(a),slope,(cos(a)-b*sin(a))/ratio)
            L=sqrt(sum(i*i for i in n))
            vs.append(vert((x+R*sin(a),y+h,z+R*cos(a)*ratio),tuple(i/L for i in n),(a*r/2,-h/2),1+min(0,f*.16)))
            if j and t:
                p=k+t*(count+1)+j
                q=p-count-1
                if lo[1]:ix.extend([q-1,q,p])
                if r:ix.extend([q-1,p,p-1])
def oval(m,x,y,z,w,h,d,n=10):
    turn(m,x,y,z,[(h*sin(i*pi/8),w*cos(i*pi/8) if abs(i)<4 else 0) for i in range(-4,5)],n,ratio=d/w)
def rod(m,a,b,r,n=8,r2=None):
    axis=np.subtract(b,a)
    L=np.linalg.norm(axis)
    axis=axis/L
    u=np.cross(axis,[0,0,1] if abs(axis[2])<.9 else [0,1,0])
    u/=np.linalg.norm(u)
    v=np.cross(axis,u)
    vs,ix=data[group,m]
    for j in range(n+1):
        t=j*2*pi/n
        normal=u*cos(t)+v*sin(t)
        k=len(vs)
        vs.extend([vert(a+normal*r,normal,(t*r,0)),vert(b+normal*(r if r2 is None else r2),normal,(t*r,L))])
        if j:ix.extend([k-2,k,k+1,k-2,k+1,k-1])
# Terrace, shell and recessed entrance
Y=4.16
box(pl,0,2.05,-4,20.4,4.1,16)
box(floor,0,4.11,-4,20.55,.10,16.1)
box(trim,0,.13,-4,20.6,.26,16.2)
box(pl,0,7.36,-11.85,17.6,6.4,.3)
for s in (-1,1):
    box(pl,s*8.65,7.36,-6, .3,6.4,11.4)
    box(pl,s*4.9,7.36,-.15,7.8,6.4,.3)
box(pl,0,8.78,-.15,2,3.56,.3)
box(trim,0,10.57,-6,17.65,.14,12.03)
box(floor,0,4.17,-5.9,17,.02,11.6)
for x,z,r,w in [(0,0,0,17.6),(0,-12,pi,17.6),(8.8,-6,pi/2,12),(-8.8,-6,-pi/2,12)]:
    frame(x,0,z,r)
    for s in (-1,1):
        X=s*(w/2-.23)
        box(trim,X,7.35,.055,.48,6.38,.14)
        for j,h,d in [(4.36,.4,.24),(4.59,.065,.27),(10.28,.09,.23),(10.41,.15,.27)]:
            box(trim,X,j,.06,.6,h,d)
    if z or r:box(trim,0,4.22,.035,w,.12,.1)
    else:
        for s in (-1,1):box(trim,s*5,4.22,.035,7.6,.12,.1)
    def window(a,b,w=1.1,h=2.15,panels=2,door=False):
        box(dark,a,b,.022,w+.105,h+.1,.055,.64,False)
        box(glass,a,b,.059,w,h,.03,1,False)
        for s in (-1,1):
            box(trim,a+s*(w/2+.093),b,.076,.066,h+.18,.15,.88,False)
            box(wood,a+s*(w/2-.037),b,.102,.082,h,.082,1,False)
            box(wood,a,b+s*(h/2-.05),.105,w,.10,.085,1,False)
            box(trim,a,b+s*(h/2+.079),.11,w+.31,.084,.23,1,False)
            box(trim,a,b+s*(h/2+.142),.125,w+.4,.049,.29,1,False)
            box(shade,a,b+s*(h/2+.026),.115,w+.24,.023,.2,.85,False)
        for j in range(1,2*panels):
            box(wood,a+w*(j/(2*panels)-.5),b,.105,.073 if j%2==0 else .025,h-.14,.052,1,False)
        for j in range(1,5):
            box(wood,a,b+h*(j/5-.5),.119,w-.12,.077 if j==4 else .048,.052,1,False)
    for b in (5.55,8.98):
        if z==0:
            for a in [-7.36,-5.38,-2.56,2.56,5.38,7.36]+([0] if b>6 else []):window(a,b)
        elif r==pi:
            for a in [-6.64,-2.7,2.7,6.64]+([0] if b>6 else []):window(a,b)
            if b<6:window(0,5.6,2.92,2.63,4,True)
        else:
            for a in [-3.18,0,3.18]:window(a,b)
frame()
def cornice(w,d,z,y):
    for m,h,t,ao in [(trim,.075,.08,.79),(trim,.11,.16,.9),(shade,.04,.17,.94),
        (trim,.085,.24,1),(pl,.31,.19,.94),(trim,.05,.25,1),(shade,.043,.26,1),
        (trim,.115,.33,1),(trim,.054,.38,1),(shade,.03,.37,1),(trim,.082,.41,1)]:
        box(m,0,y+h/2,z,w+2*t,h,d+2*t,ao)
        y+=h
cornice(17.6,12,-6,10.47)
# Hipped slate roof with capped hips
A,B,D,E=(-8.96,11.43,.16),(8.96,11.43,.16),(8.96,11.43,-12.16),(-8.96,11.43,-12.16)
F,G=(-2.8,13.32,-6),(2.8,13.32,-6)
for p in [[A,B,G,F],[B,D,G],[D,E,F,G],[E,A,F]]:face(roof,p,scale=4)
for a,b in [(A,F),(B,G),(D,G),(E,F),(F,G)]:rod(roof,a,b,.077)
# Portico
box(trim,0,12.04,2,10.65,.19,4.7)
cornice(10.65,4.6,2,12.07)
for s in (-1,1):
    x=s*5.24
    peak=(0,14.65,-4.15)
    corner=(x,13.06,-.4)
    face(roof,[(0,14.65,4.43),peak,corner,(x,13.06,4.43)][::-s],scale=4)
    rod(roof,peak,corner,.055)
    face(pl,[corner,peak,(0,11.44,-4.15),(x,11.44,-.4)][::-s])
    box(trim,s*5.17,12.98,-.21,.17,.18,.39)
    # Gable mouldings
    for m,h,z,r in [(trim,.02,4.48,.115),(shade,-.09,4.58,.047),(trim,-.16,4.55,.045)]:
        rod(m,(0,14.65+h,z),(x,13.06+h,z),r,12)
    face(pl,[(x,11.44,.02),(x,11.44,4.44),(x,13.06,4.44),(x,13.06,.02)][::-s])
    face(pl,[(x,11.44,.02),(x,11.44,-.4),(x,13.06,-.4),(x,13.06,.02)][::s])
box(pl,0,11.73,.18,10.44,.61,.4)
face(pl,[(-5.3,13,4.45),(5.3,13,4.45),(0,14.65,4.45)])
rod(roof,(0,14.65,4.45),(0,14.65,-4.15),.072)
for x in [-4.8,-1.69,1.69,4.8]:
    for h,w,d in [(0,1.03,.13),(.13,.93,.09),(.22,.85,.91),(1.13,.94,.1),(1.23,1.03,.111)]:
        box(trim,x,Y+h+d/2,3.55,w,d,w)
    box(pl,x,4.83,3.986,.6,.73,.035,.78)
    box(trim,x,4.83,4.013,.51,.64,.034)
    turn(trim,x,5.5,3.55,[(0,.412),(.05,.423),(.11,.408),(.14,.34),(.21,.37),(.25,.32)])
    turn(trim,x,5.74,3.55,[(0,.33),(1,.334),(5.81,.286)],72,.033)
    turn(trim,x,11.53,3.55,[(0,.29),(.05,.337),(.09,.35),(.12,.318),(.2,.33),(.23,.39),(.26,.4),(.31,.37),(.39,.45),(.43,.46)],36)
    box(trim,x,11.99,3.55,.93,.11,.93)
# Panelled entrance and independent hinge nodes
for s in (-1,1):
    box(wood,s*1.02,5.58,.045,.12,2.84,.23)
    box(trim,s*1.16,5.59,.085,.16,2.86,.22)
    box(shade,s*1.09,5.59,.185,.035,2.86,.065)
for m,y,w,h,d in [(trim,7.07,2.52,.15,.28),(trim,7.18,2.68,.07,.34),(wood,6.68,2,.65,.145),(dark,6.68,1.77,.48,.16),(wood,6.68,1.61,.37,.2),(wood,6.35,2,.089,.22)]:
    box(m,0,y,.05,w,h,d)
for s in (-1,1):
    group='Door_Left' if s==1 else 'Door_Right'
    box(wood,s*.48,1.076,0,.957,2.15,.105)
    for y,h in [(.47,.67),(1.23,.62),(1.84,.36)]:
        box(dark,s*.48,y,.055,.735,h,.028)
        box(wood,s*.48,y,.073,.63,h-.09,.034)
        for j in (-1,1):
            box(wood,s*.48,y+j*h/2,.082,.77,.038,.043)
            box(wood,s*.48+j*.37,y,.082,.038,h,.043)
    for y in [.57,1.31]:
        rod(gold,(s*.85,y,.06),(s*.85,y,.204),.032)
        oval(gold,s*.85,y,.094,.055,.067,.035)
    rod(gold,(s*.85,.49,.204),(s*.85,1.39,.204),.024,16)
    for y in (.49,1.39):oval(gold,s*.85,y,.204,.026,.026,.026)
group='Forecourt'
# Flaring stair and inset brass lights
for j in range(16):
    w=10.52+.407*j
    h=Y-.26*j
    z=4.06+.39*j
    box(stone,0,h/2,z,w,h,.396,.78)
    box(stone,0,h-.029,z+.02,w+.032,.064,.423)
    for s in (-1,1):
        a=s*(3.74+j*.096)
        box(gold,a,h-.135,z+.2,.184,.076,.019)
        box(light,a,h-.135,z+.215,.129,.038,.015)
box(stone,0,.025,10.23,17.12,.05,.34)
def rail(length):
    box(trim,0,4.24,0,length,.16,.34)
    box(trim,0,5.035,0,length,.12,.32)
    box(trim,0,5.12,0,length+.03,.05,.36)
    n=round(length/.245)
    for i in range(1,n):
        turn(trim,length*(i/n-.5),4.32,0,[(0,.09),(.065,.09),(.08,.053),(.16,.083),(.22,.081),(.37,.044),(.5,.037),(.53,.058),(.59,.051),(.61,.081),(.66,.082)],10)
    for s in (-1,1):
        box(trim,s*length/2,4.62,0,.32,.92,.33)
        box(trim,s*length/2,5.12,0,.41,.1,.41)
for s in (-1,1):
    for z,w,h,d in [(4.52,4.86,4.08,1.25),(5.97,4.22,3.74,1.65),(7.46,3.45,2.6,1.35),(9.11,2.3,2.43,1.96)]:
        a=s*(10.22-w/2)
        box(pl,a,h/2,z,w,h,d)
        box(trim,a,h-.042,z,w+.087,.118,d+.05)
        box(trim,a,h-.162,z,w+.055,.071,d+.04,.84)
    box(trim,s*8.75,1.33,9.52,1.95,2.66,1.37)
    box(pl,s*8.75,1.34,10.217,1.64,2.22,.04,.85)
    box(trim,s*8.75,1.34,10.241,1.51,2.09,.03)
    box(trim,s*8.75,2.677,9.52,2.06,.115,1.47)
    frame(s*8,0,3.77)
    rail(4)
    frame(s*10,0,1.88,pi/2)
    rail(3.78)
    frame()
    for x in (3.92,5.58):
        box(stone,s*x,4.22,3.76,.205,.115,.201)
        box(light,s*x,4.285,3.76,.165,.022,.159)
from statues import sculpt,locations
frame()
for i,name in enumerate(locations,1):
    group=name
    sculpt(i,data[group,fig],box,fig)
# Tapered planters and arched leaves
group='Planting'
for s in [-1,1]:
    for X,Y0,Z,R in [(9.13,0,10.68,1),(7.02,2.62,7.46,1.12),(9.14,Y,2.32,1.42),(6.21,Y,2.44,1.32),(9.29,Y,.69,1.14)]:
        frame(s*X,Y0,Z)
        turn(floor,0,0,0,[(h*R,r*R) for h,r in [(0,.266),(.083,.292),(.451,.361),(.46,.385),(.537,.385),(.54,.33),(.49,.325),(.489,0)]])
        for i in range(29):
            a=i*2.399
            r=R*rng.uniform(.23,.83)
            h=R*(1.64-r*.8+rng.uniform(-.14,.23))
            pre=None
            for j in range(6):
                t=j/5
                w=.057*R*sin(.05+3.08*t)
                d=r*t**1.39
                p=[(d*sin(a)+k*w*cos(a),.49*R+h*t-.76*r*t*t+.021*R*abs(k),d*cos(a)-k*w*sin(a)) for k in [-1,0,1]]
                if pre:
                    for l in (0,1):face(leaf,[pre[l],pre[l+1],p[l+1],p[l]],.32+.65*t)
                pre=p
g['materials'][leaf]['doubleSided']=True
frame()
# Bake contact shading using static geometry only so the doors can open.
import subprocess
hinges={'Door_Left':[-.96,4.176,.098],'Door_Right':[.96,4.176,.098]}
positions=[]
indices=[]
offset=0
for (name,m),(vs,ix) in data.items():
    a=np.array(vs,dtype='<f4')
    a[:,:3]+=hinges.get(name,locations.get(name,[0,0,0]))
    positions.append(a)
    if name not in hinges:indices.append(np.array(ix,dtype='<u4')+offset)
    offset+=len(vs)
a=np.concatenate(positions)
payload=struct.pack('<I',offset)+a[:,:3].tobytes()+a[:,3:6].tobytes()+np.concatenate(indices).astype('<u4').tobytes()
ao=np.frombuffer(subprocess.check_output(['node',str(Path(__file__).with_name('ao.mjs'))],input=payload),dtype='u1')
assert len(ao)==offset
def accessor(a,kind,typ=5126,position=False):
    acc=dict(bufferView=view(a.tobytes()),componentType=typ,count=len(a),type=kind)
    if position:acc.update(min=np.atleast_1d(a.min(0)).tolist(),max=np.atleast_1d(a.max(0)).tolist())
    if typ==5120 or typ==5121:acc['normalized']=True
    g['accessors'].append(acc)
    return len(g['accessors'])-1
def node(**kw):
    g['nodes'][0]['children'].append(len(g['nodes']))
    g['nodes'].append(kw)
    return len(g['nodes'])-1
meshes={}
nodes={}
offset=0
for (name,m),(vs,ix) in data.items():
    if name not in meshes:
        meshes[name]=dict(name=name,primitives=[])
        nodes[name]=node(name=name,mesh=len(g['meshes']),translation=hinges.get(name,locations.get(name,[0,0,0])))
        g['meshes'].append(meshes[name])
    a=np.array(vs,dtype='<f4')
    assert np.isfinite(a).all()
    colors=np.clip(ao[offset:offset+len(vs)]*a[:,8],0,255).astype('u1')
    offset+=len(vs)
    # Weld coincident vertices with matching normals, UVs and shading.
    _,keep,remap=np.unique(np.column_stack((a[:,:8],colors)),axis=0,return_index=True,return_inverse=True)
    a=a[keep]
    colors=np.repeat(colors[keep,None],4,axis=1)
    colors[:,3]=255
    attrs=dict(POSITION=accessor(a[:,:3],'VEC3',position=True),NORMAL=accessor(a[:,3:6],'VEC3'),
        TEXCOORD_0=accessor(a[:,6:8],'VEC2'),COLOR_0=accessor(colors,'VEC4',5121))
    assert len(a)<65536
    ids=remap.reshape(-1)[ix].astype('<u2')
    meshes[name]['primitives'].append(dict(attributes=attrs,indices=accessor(ids,'SCALAR',5123),material=m))
# glTF punctual lights. Sun shadows and image-based lighting are enabled in the viewer.
lights=[]
g['extensionsUsed']=['KHR_lights_punctual']
g['extensions']={'KHR_lights_punctual':dict(lights=lights)}
def lamp(title,p,q,**kw):
    node(name=title,translation=p,rotation=(np.array(q)/np.linalg.norm(q)).tolist(),extensions=dict(KHR_lights_punctual=dict(light=len(lights))))
    lights.append(dict(name=title,**kw))
lamp('Sun',[10,17,14],[-.295,.182,.057,.936],type='directional',color=[1,.895,.735],intensity=2.12)
for i,X in enumerate([-4.8,-1.69,1.69,4.8]):
    lamp('Uplight_'+str(i),[X,5.51,4.39],[sin(.742),0,0,cos(.742)],type='spot',color=[1,.56,.21],intensity=27,range=7,spot=dict(innerConeAngle=.07,outerConeAngle=1.05))
for name,(x,y,z) in locations.items():
    lamp(name+'_Light',[x,y+.21,z+.45],[sin(.68),0,0,cos(.68)],type='spot',
        color=[1,.54,.19],intensity=4.2,range=2.8,spot=dict(innerConeAngle=.105,outerConeAngle=.59))
times=accessor(np.linspace(0,2,31,dtype='<f4'),'SCALAR',position=True)
anim=dict(name='OpenEntrance',channels=[],samplers=[])
for i,name in enumerate(hinges):
    angle=(1 if i==0 else -1)*pi/8*(1-np.cos(np.linspace(0,pi,31)))
    keys=np.array([[0,sin(t),0,cos(t)] for t in angle],dtype='<f4')
    anim['samplers'].append(dict(input=times,output=accessor(keys,'VEC4')))
    anim['channels'].append(dict(sampler=i,target=dict(node=nodes[name],path='rotation')))
g['animations']=[anim]
buf.extend(bytes(-len(buf)%4))
g['buffers']=[dict(byteLength=len(buf))]
j=json.dumps(g,separators=(',',':')).encode()
j+=b' '*(-len(j)%4)
out.write_bytes(struct.pack('<4sII I4s',b'glTF',2,28+len(j)+len(buf),len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
print(out.stat().st_size,'bytes',sum(len(i)//3 for _,i in data.values()),'triangles',len(data),'primitives')
