import sys,glob,os
from PIL import Image, ImageDraw
d=sys.argv[1]; out=sys.argv[2]; pats=sys.argv[3:]
files=[f for p in pats for f in sorted(glob.glob(os.path.join(d,p)))]
W,H=300,330; cols=6; rows=(len(files)+cols-1)//cols
S=Image.new('RGB',(cols*W,rows*H),'#000'); dr=ImageDraw.Draw(S)
for i,f in enumerate(files):
    im=Image.open(f); w,h=im.size
    c=im.crop((int(w*.30),int(h*.06),int(w*.70),h)).resize((W,H-14))
    S.paste(c,((i%cols)*W,(i//cols)*H+14)); dr.text(((i%cols)*W+4,(i//cols)*H),os.path.basename(f),fill='#ff0')
S.save(out)
