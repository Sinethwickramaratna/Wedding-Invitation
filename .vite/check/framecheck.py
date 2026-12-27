from PIL import Image,ImageStat
from pathlib import Path
import json,base64,io
d=Path('.vite/check')
data=json.loads((d/'sequence.json').read_text())
frames=[Image.open(io.BytesIO(base64.b64decode(buf))).convert('RGB') for buf in data['frames']]
L=[ImageStat.Stat(im.convert('L')).mean[0] for im in frames]
k=data['start']
diff=[(abs(a-b),j) for j,(a,b) in enumerate(zip(L,L[1:]))]
print('post-tap mean brightness range',min(L[k:]),max(L[k:]),'max jump',max(diff[k:]))
print('max change during arrival',sorted(diff[:k],reverse=True)[:4])
print('before tap',[(i,int(L[i])) for i in range(0,k,10)])
out=Image.new('RGB',(100*10,218*2))
for j,idx in enumerate([round((k-1)*t/9) for t in range(10)]+[k+round((len(frames)-k-1)*t/9) for t in range(10)]):
 out.paste(frames[idx].resize((100,218)),((j%10)*100,(j//10)*218))
out.save(d/'sequence.png')
