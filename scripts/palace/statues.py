"""Four marble studies. Local +Y up, +Z front, origin at the plinth."""
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial.transform import Rotation
from math import pi
from numpy import sin,cos,exp,array

locations={
    'S1_Bouquet':[-7.14,4.097,4.49],
    'S2_Garland':[-8.48,2.7345,9.37],
    'S3_Urn':[7.14,4.097,4.49],
    'S4_Basket':[8.48,2.7345,9.37]}
def unit(v):
    return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)

def sculpt(which,mesh,box,mat):
    vs,ix=mesh
    origin=np.zeros(3)
    rotation=np.eye(3)
    def surface(P,ao=1,scale=.65,cap=True):
        P=P@rotation.T+origin
        rows,cols=P.shape[:2]
        # Periodic rows around the surface, duplicated only at the UV seam.
        du=np.roll(P,-1,axis=1)-np.roll(P,1,axis=1)
        dv=np.gradient(P,axis=0)
        N=unit(np.cross(du,dv))
        assert np.min(np.linalg.norm(N,axis=-1))>.99
        p=np.concatenate([P,P[:,:1]],axis=1)
        n=np.concatenate([N,N[:,:1]],axis=1)
        U=np.linspace(0,1,cols+1)*np.linalg.norm(np.diff(p,axis=1),axis=2).sum(1).mean()
        V=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=2).mean(1))]
        uv=np.stack(np.meshgrid(U,-V),axis=-1)/scale
        color=np.broadcast_to(ao,(rows,cols))
        vals=np.concatenate([p,n,uv,np.c_[color,color[:,:1]][:,:,None]],axis=2)
        k=np.arange((rows-1)*(cols+1)).reshape(rows-1,-1)[:,:-1].ravel()+len(vs)
        ix.extend((k[:,None]+array([0,1,cols+2,0,cols+2,cols+1])).ravel().tolist())
        vs.extend(vals.reshape(-1,9).tolist())
        if cap:
            for row,sign in [(0,-1),(-1,1)]:
                center=P[row].mean(0)
                radial=P[row]-center
                normal=unit(np.cross(radial,np.roll(radial,-1,axis=0)).sum(0))*sign
                if np.linalg.norm(normal)<.9: continue
                u=unit(radial[0])
                v=np.cross(u,normal)
                i=len(vs)
                vs.append([*center,*normal,.5,.5,1])
                vs.extend(np.column_stack([P[row],np.tile(normal,(cols,1)),.5+radial@u/scale,.5+radial@v/scale,color[row]]).tolist())
                for j in range(cols):
                    l,r=i+1+j,i+1+(j+1)%cols
                    ix.extend([i,l,r] if sign==1 else [i,r,l])
    def theta(n):return np.arange(n)[None,:]*(2*pi/n)
    def ball(c,r,n=10,m=6,ao=1):
        a=theta(n)
        t=np.linspace(-1.55,1.55,m+1)[:,None]
        surface(c+np.stack(np.broadcast_arrays(sin(a)*cos(t),sin(t),cos(a)*cos(t)),axis=-1)*r,ao)
    def strand(points,r,n=7,steps=None,ao=1):
        p=array(points,float)
        t=np.linspace(0,1,len(p))
        q=np.linspace(0,1,steps or len(p))
        path=CubicSpline(t,p)(q)
        R=PchipInterpolator(t,np.broadcast_to(r,len(p)))(q)
        T=unit(np.gradient(path,axis=0))
        u=unit(np.cross(T[0],np.eye(3)[np.argmin(abs(T[0]))]))
        us=[]
        for d in T:
            u=unit(u-d*(d@u))
            us.append(u)
        # u cross tangent gives the radial vector at angle zero.
        a=theta(n)[:,:,None]
        surface(path[:,None,:]+R[:,None,None]*(sin(a)*array(us)[:,None,:]+cos(a)*np.cross(us,T)[:,None,:]),ao,cap=not np.allclose(path[0],path[-1]))
    def lathe(c,profile,n=24,rib=0):
        y,r=array(profile).T[:,:,None]
        a=theta(n)
        r=r*(1+rib*cos(12*a))
        surface(c+np.stack(np.broadcast_arrays(r*sin(a),y,r*cos(a)),axis=-1))
    for y,w,h in [(.03,.85,.06),(.077,.795,.034),(.117,.735,.05),(.159,.69,.034),(.186,.67,.02)]:
        box(mat,0,y,0,w,h,w*.89)
    # A continuous gown with asymmetric weight shift, compressed waist and sweeping folds.
    a=theta(104)
    profile=array([
       [.194,.296,.213,.0,0],[.218,.284,.212,.0,0],[.31,.253,.18,.008,.004],
       [.57,.225,.165,.031,.012],[.78,.214,.163,.046,.028],[1.06,.232,.177,.037,.006],
       [1.24,.243,.18,.026,-.01],[1.4,.196,.144,.005,0],[1.48,.164,.138,-.005,0],
       [1.51,.182,.151,-.007,0],[1.56,.172,.141,-.011,0],[1.71,.215,.164,-.021,.018],
       [1.81,.211,.133,-.02,0],[1.853,.178,.105,-.019,0],[1.896,.074,.071,-.017,0]])
    y=np.linspace(.194,1.896,63)[:,None]
    w,d,x0,z0=PchipInterpolator(profile[:,0],profile[:,1:])(y[:,0]).T[:,:,None]
    side=1 if which!=4 else -1
    f=side*a
    # Cloth is drawn to the raised hip, with a quieter panel across the bent knee.
    height=np.clip((y-.19)/1.25,0,1)
    pull=(.69,.91,.58,.76)[which-1]
    phase=f+pull*(1-height)**1.55*(.66+.34*cos(f))+.15*sin(2*f+3*y)+.06*sin(4*f-y)
    low=np.clip((1.54-y)/.14,0,1)
    b=13*phase+.64*sin(4*phase+2*y)+.5*sin(phase+4*y)
    gather=.75+.31*cos(2*f-1.5*y)+.27*exp(-((y-.21)/.14)**2)
    folds=(.018*cos(b)-.007*cos(2*b)+.011*sin(6*phase+y)+.004*sin(19*phase))*gather
    pleat=16*f+4.6*sin(2*f)*(y-1.52)+9*(y-1.52)
    upper=.011*cos(pleat)-.004*cos(2*pleat)+.006*sin(9*f-7*y)
    folds=folds*low+upper*(1-low)
    folds*=np.clip((1.89-y)/.07,0,1)
    knee=.042*exp(-((y-.76)/.23)**2)*np.maximum(0,cos(f+.61))**12
    chest=.026*exp(-((y-1.71)/.075)**2)*np.maximum(0,cos(2*f-1.3)**2)*np.maximum(0,cos(f))
    hem=.049*np.maximum(sin(2*a)**2,0)**2*np.maximum(cos(a),0)*exp(-((y-.194)/.1)**2)
    X=x0*side+(w+folds)*sin(a)
    Z=z0+(d+folds)*cos(a)+knee+chest
    tuck=np.clip((y-1.49+(.105+(.28+.105*cos(a)-.19*sin(a+.25) if which!=4 else .25+.139*cos(2*a)+.062*sin(a))))/.15,0,1)*np.clip((1.53-y)/.1,0,1)
    surface(np.stack([X-.034*tuck*sin(a),y+hem,Z-.034*tuck*cos(a)],axis=-1),.81+.19*np.tanh(100*folds))
    # Overfold of the himation, gathered at one hip, cascading across the back.
    t=np.linspace(0,1,34)[:,None]
    # Asymmetric swags run down from the right hand and round the back.
    drop=(.28+.105*cos(a)-.19*sin(a+.25)) if which!=4 else (.25+.139*cos(2*a)+.062*sin(a))
    H=1.49-t*drop+.065*sin(a)*sin(pi*t)
    q=7*pi*t+.6*sin(a+t*2)
    W,D,O,B=PchipInterpolator(profile[:,0],profile[:,1:])(H).transpose(2,0,1)
    F=.018+.013*cos(q)-.005*cos(2*q)+.009*t+.005*sin(8*f+4*t)
    F-=.07*exp(-t*34)
    F+=.016*np.maximum(sin(a),0)**8
    surface(np.stack([O*side+(W+F)*sin(a),H,B+(D+F)*cos(a)],axis=-1)[::-1],(.83+.17*cos(q))[::-1],cap=False)
    for k,radius in [(-1,.012),(-3,.006),(-11,.0065),(-20,.006)]:
        p=np.stack([O[k]*side+(W[k]+F[k])*sin(a[0]),H[k],B[k]+(D[k]+F[k])*cos(a[0])],axis=1)
        strand(np.vstack([p,p[:1]]),radius,6)
    # Cascading selvage at the knot and the long fluted front panel.
    for j in range(0 if which==4 else 4):
        strand([(.14,1.44,.125),(.217+j*.009,1.28,.129-j*.022),
            (.253+j*.013,1.09,.116-.025*j),(.285+j*.009,.968+.045*j,.092-.023*j),
            (.208,.92+.046*j,.043-j*.016)],[.01,.026,.022,.019,.008],8,14,.96)
    for j in range(3):
        strand([(.12+j*.017,1.36,.061),(.115+j*.027,1.14,.137-.011*j),
            (.066+j*.036,.875,.189-.02*j),(.034+j*.041,.57,.185-.016*j),
            (.014+j*.047,.328,.198-.018*j),(-.016+j*.049,.205,.188-.011*j)],
            [.007,.014,.018,.015,.02,.011],8,22,.95)
    # Neck and draped neckline.
    strand([(-.018,1.79,0),(-.017,1.86,0),(-.017,1.948,.006),(-.017,2.016,.014)],[.126,.094,.069,.075],16,8)
    for j in range(3):
        strand([(-.19,1.832,.039),(-.124,1.82-j*.019,.118+j*.014),(-.004,1.784-j*.035,.16+j*.013),
                (.102,1.816-j*.023,.123+j*.012),(.161,1.837,.044)],[.005,.01,.009,.01,.005],7,20)
    for j in range(0 if which==4 else 3):
        strand([(-.184,1.817-j*.015,.065),(-.082,1.754-j*.024,.176),(.046,1.658-j*.037,.173-j*.009),
                (.135,1.558-j*.031,.114),(.161,1.478,.045)],[.004,.009,.011,.012,.005],7,18)
    for s in [-1,1]:
        x=s*.148
        ball((x,.231,.153),(.068,.039,.116))
        for j in range(5):ball((x+s*(j-2)*.022,.219,.267-.008*j),(.014,.019,.028-j*.002),6,4)
    # Face profile with cheek, orbital, nasal and chin relief.
    origin=array([-.017,2.048,.023])
    rotation=Rotation.from_euler('yxz',[(0,46,-4,-43)[which-1],(1,18,2,6)[which-1],(0,-8,3,6)[which-1]],degrees=True).as_matrix()
    profile=array([[-.139,.008,.018,.055],[-.133,.033,.047,.039],[-.114,.059,.076,.017],
        [-.08,.081,.093,.005],[-.035,.098,.109,-.006],[.015,.102,.115,-.009],
        [.07,.101,.112,-.012],[.116,.077,.091,-.012],[.14,.043,.049,-.01],[.146,.005,.008,-.01]])
    y=np.linspace(-.139,.146,55)[:,None]
    w,d,z=PchipInterpolator(profile[:,0],profile[:,1:])(y[:,0]).T[:,:,None]
    a=theta(64)
    x=w*sin(a)
    def relief(X,Y,W,H):return exp(-((abs(x)-X)/W)**2-((y-Y)/H)**2)
    nose=.032*relief(0,-.018,.014,.055)+.02*relief(0,-.04,.014,.013)+.014*relief(.014,-.046,.009,.009)
    shape=nose+.012*relief(.048,-.036,.028,.024)-.019*relief(.041,.001,.026,.017)+.013*relief(.039,.022,.034,.014)+.009*relief(0,-.076,.032,.016)+.009*relief(0,-.119,.024,.016)
    surface(np.stack([x,np.broadcast_to(y,x.shape),z+d*cos(a)+shape*np.maximum(cos(a),0)],axis=-1))
    for s in (-1,1):
        ball((s*.098,-.017,-.006),(.016,.034,.021))
        ball((s*.04,-.002,.088),(.021,.009,.009),12,6,.69)
        for k in [-1,1]:
            strand([(s*.017,-.004,.103),(s*.035,k*.008-.001,.099),(s*.053,k*.006,.091),(s*.065,.001,.082)],[.001,.0038,.003,.001],6,9,.87 if k==1 else .63)
        strand([(s*.016,.021,.112),(s*.041,.024,.107),(s*.062,.023,.096),(s*.074,.015,.079)],[.002,.003,.003,.001],6,10)
        ball((s*.012,-.048,.12),(.006,.0025,.005),7,4,.55)
    for k in (-1,1):
        strand([(-.029,-.078,.096),(-.012,-.078+k*.005,.107),(0,-.079+k*.004,.108),(.012,-.078+k*.005,.107),(.029,-.078,.096)],[.001,.005,.004,.005,.001],7,11,.74)
    # Centre part, waved locks following the temples and coiled knot.
    ball((0,.052,-.036),(.115,.124,.123),20,11)
    ball((0,.024,-.16),(.068,.066,.057),14,9)
    for s in [-1,1]:
        for j in range(8):
            wave=.006*sin(j*1.8)
            path=array([(s*.001,.076+j*.013,.103-.012*j),
                (s*.035,.067+j*.013+wave,.107-.013*j),
                (s*.075,.057+j*.011,.081-.009*j),
                (s*.103,.031+j*.011-wave,.051-.012*j),
                (s*.112,.012+.01*j,-.015-.009*j),
                (s*.092,-.014+.011*j,-.077),(s*.045,-.02+.011*j,-.146)])
            strand(path,[.006,.013,.016,.014,.016,.017,.01],8,19,.93)
            strand(path+[s*.005,.006,.009],[.002,.004,.005,.004,.004,.003,.002],5,15,.99)
        for j in range(3):
            strand([(s*.105,.041,.029),(s*.113,.006,-.024),(s*.082,-.047+.011*j,-.083),(s*.027,-.064+.014*j,-.117)], [.008,.013,.017,.013],6,10)
    t=np.linspace(-pi*.51,pi*.51,28)
    strand(np.stack([.12*sin(t),.036+.107*cos(t),-.035+.101*cos(t)],axis=-1),.009,7)
    t=np.linspace(0,5*pi,43)
    strand(np.stack([.067*cos(t),.024+.063*sin(t),-.169-.003*t],axis=-1),.012,6)
    origin=np.zeros(3)
    rotation=np.eye(3)
    # Shoulder, elbow, wrist, palm and fingertip landmarks for each pose.
    poses=[
      [[(-.293,1.42,.079),(-.102,1.446,.236),(-.037,1.467,.252),(.028,1.504,.263)],
       [(.257,1.43,.1),(.122,1.484,.248),(.067,1.502,.285),(.009,1.52,.288)]],
      [[(-.293,1.465,.077),(-.091,1.504,.209),(-.014,1.492,.234),(.049,1.454,.255)],
       [(.265,1.445,.044),(.337,1.24,.169),(.335,1.18,.195),(.305,1.122,.232)]],
      [[(-.297,1.437,.064),(-.171,1.399,.218),(-.116,1.407,.286),(-.044,1.408,.31)],
       [(.276,1.448,.064),(.212,1.3,.173),(.16,1.264,.201),(.107,1.244,.223)]],
      [[(-.283,1.442,.023),(-.391,1.159,.09),(-.411,1.107,.12),(-.402,1.048,.16)],
       [(.256,1.452,0),(.279,1.186,.067),(.268,1.121,.088),(.244,1.06,.089)]]]
    for s,(e,w,p,f) in zip([-1,1],poses[which-1]):
        shoulder=array([s*.175-.018,1.778,0])
        e,w,p,f=map(array,[e,w,p,f])
        mid=shoulder*.53+e*.47
        strand([shoulder,mid,e*.73+mid*.27,e*.85+mid*.075+w*.075,e*.76+w*.24,e*.45+w*.55,w,p,f],[.074,.064,.051,.05,.052,.046,.031,.034,.008],14,25)
        ball(shoulder,(.086,.078,.09),14,9)
        T=unit(e-shoulder)
        sleeve=shoulder+.145*T
        strand([shoulder-.051*T,shoulder,shoulder+.052*T,sleeve-.025*T,sleeve,sleeve+.017*T],[.052,.086,.094,.085,.093,.066],16,12)
        for k in [-1,0,1]:
            strand([shoulder+[k*.035,.044,.051],shoulder+.078*T+[k*.028,.0,.089],sleeve+[k*.031,0,.065]],[.005,.011,.005],6,8)
        transverse=unit(np.cross(f-p,[0,0,1]))
        for j in range(4):
            off=(j-1.5)*.015*transverse
            end=f+off*.88+(p-f)*(.06*abs(j-1))
            strand([p+off,[*(((p+f)/2)+off+[0,0,.013])],end,end+[0,0,-.012]],[.011,.009,.008,.004],6,5)
        strand([w,p+[s*.029,.025,.006],(p+f)*.5+[s*.029,.028,.012]],[.018,.014,.009],7,6)
    def rose(c,r,k):
        nonlocal origin,rotation
        origin=array(c)
        rotation=Rotation.from_euler('xyz',[-.25+.41*cos(k*8),.55*sin(k*4),k*2.4]).as_matrix()
        # Five scalloped outer petals with curled inner lips and a spiral centre.
        a=theta(20)
        t=np.linspace(-1.53,1.53,9)[:,None]
        u=5*a+2.8*t
        R=r*cos(t)*(1+.15*cos(u))
        surface(np.stack([R*sin(a),R*cos(a),r*(.7*sin(t)+.18*cos(u)*cos(t))],axis=-1)[::-1],.78+.2*cos(u[::-1]))
        t=np.linspace(0,4.7*pi,26)
        rad=r*(.035+.047*t)
        strand(np.stack([rad*sin(t),rad*cos(t),r*(.78-.009*t+.055*sin(3*t))],axis=-1),.073*r,5)
        origin=np.zeros(3)
        rotation=np.eye(3)
    if which==1:
        for i in range(17):
            a=i*2.4
            r=.047*np.sqrt(i)
            c=array([.123+r*cos(a),1.684+.78*r*sin(a)+.36*r*cos(a),.254+.096*cos(8*r)])
            strand([(-.086,1.382,.216),(.015,1.496,.25),c],[.006,.008,.014],5)
            rose(c,.052+.008*cos(i),i)
    if which==2:
        path=CubicSpline(np.arange(9),[(.01,1.48,.246),(.155,1.38,.28),(.304,1.21,.229),(.357,1.04,.209),(.36,.82,.177),(.282,.706,.208),(.225,.882,.235),(.269,1.12,.254),(.315,1.208,.242)])
        strand(path(np.linspace(0,8,36)),.039,7)
        for i,c in enumerate(path(np.linspace(0,8,27))):
            rose(c+[.019*cos(i*4),0,.016*sin(i)],.056+.006*sin(i*3),i)
    if which==3:
        lathe((-.132,1.397,.221),[(0,.002),(.002,.092),(.018,.095),(.027,.057),(.044,.056),(.078,.095),(.13,.118),(.175,.123),(.222,.109),(.254,.067),(.265,.053),(.305,.056),(.321,.097),(.332,.134),(.348,.134),(.354,.117),(.339,.082),(.31,.042),(.26,.034),(.24,.003)],32)
        for y,r in [(1.663,.06),(1.704,.066),(1.739,.135)]:
            lathe((-.132,y,.221),[(-.009,r-.01),(0,r),(.009,r-.01)])
    if which==4:
        lathe((-.412,.681,.119),[(0,.001),(0,.12),(.022,.126),(.035,.12),(.16,.177),(.177,.19),(.20,.182),(.202,.001)],36,.034)
        for a in np.arange(22)*pi/11:
            strand([(-.412+r*sin(a),y,.119+r*cos(a)) for r,y in [(.12,.71),(.155,.792),(.181,.859)]],.006,5)
        for j in range(6):
            r=.126+.01*j
            lathe((-.412,.72+j*.021,.119),[(-.006,r-.004),(0,r+.005),(.006,r-.004)],32)
        t=np.linspace(-pi/2,pi/2,21)
        strand(np.stack([-.412+.162*sin(t),.863+.228*cos(t),.119+.016*sin(t)],axis=-1),.019,10)
        for i in range(19):
            a=2.4*i
            r=.041*np.sqrt(i)
            rose([-.412+r*cos(a),.967-2.38*r*r,.119+.73*r*sin(a)],.052+.009*sin(i),i)
