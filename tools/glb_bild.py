# Verkleinert das Farbbild in einer .glb-Datei: python3 -I tools/glb_bild.py ein.glb aus.glb 1024
# (Meshy liefert 2048er Bilder, im Spiel reichen 1024 – die Datei wird damit etwa viermal kleiner)
import json,struct,sys,io
from PIL import Image
ein,aus,gr=sys.argv[1],sys.argv[2],int(sys.argv[3])
b=open(ein,'rb').read(); l=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+l])
o=20+l; bl=struct.unpack('<I',b[o:o+4])[0]; bin_=b[o+8:o+8+bl]
views=j['bufferViews']; img=j['images'][0]; iv=img['bufferView']
neu=bytearray(); neueViews=[]
for i,v in enumerate(views):
  d=bin_[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
  if i==iv:
    im=Image.open(io.BytesIO(d)).convert('RGB').resize((gr,gr),Image.LANCZOS); s=io.BytesIO(); im.save(s,'JPEG',quality=86); d=s.getvalue()
  while len(neu)%4: neu+=b'\0'
  v=dict(v); v['byteOffset']=len(neu); v['byteLength']=len(d); neu+=d; neueViews.append(v)
while len(neu)%4: neu+=b'\0'
j['bufferViews']=neueViews; j['buffers']=[{'byteLength':len(neu)}]
js=json.dumps(j,separators=(',',':')).encode();
while len(js)%4: js+=b' '
tot=12+8+len(js)+8+len(neu)
out=struct.pack('<III',0x46546C67,2,tot)+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(neu),0x004E4942)+bytes(neu)
open(aus,'wb').write(out); print(len(out))
