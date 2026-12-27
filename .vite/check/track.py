from PIL import Image
from pathlib import Path
import json,numpy as np
d=Path(".vite/check")
for width in [1056,390]:
    views=json.loads((d/('g%d.json'%width)).read_text())
    probes=[]
    for i,view in enumerate(views):
        a=np.array(Image.open(d/('g%d-%d.png'%(width,i))).convert('L')).astype(float)
        mat=np.array(view).reshape(4,4).T
        x,z=np.meshgrid(np.linspace(-.56,.56,45),np.linspace(-12.9,-11.57,55))
        p=mat@np.array([x.ravel(),np.full(x.size,.18),z.ravel(),np.ones(x.size)])
        xp,yp=((p[0]/p[3]+1)*a.shape[1]/2-.5), ((1-p[1]/p[3])*a.shape[0]/2-.5)
        assert xp.min()>0 and xp.max()<a.shape[1]-1 and yp.min()>0 and yp.max()<a.shape[0]-1
        u,v=xp.astype(int),yp.astype(int)
        a0,b0=xp-u,yp-v
        samples=a[v,u]*(1-a0)*(1-b0)+a[v+1,u]*(1-a0)*b0+a[v,u+1]*a0*(1-b0)+a[v+1,u+1]*a0*b0
        probes.append(samples.reshape(x.shape).mean(axis=1))
    print(width,'correlation of ground shading by row at fixed coordinates across camera positions', np.corrcoef(probes)[5].round(3))

