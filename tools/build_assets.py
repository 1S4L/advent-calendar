# Prepares web assets from the approved Advent_Claude folder. Usage: python3 build_assets.py <Advent_Claude> <site/assets>
import cv2, numpy as np, sys, os
from PIL import Image, ImageFilter
SRC,OUT=sys.argv[1],sys.argv[2]
def P(*a): return os.path.join(*a)
def save(im,path,q=82,w=None):
    if w and im.width>w: im=im.resize((w,round(im.height*w/im.width)),Image.LANCZOS)
    os.makedirs(os.path.dirname(path),exist_ok=True); im.save(path,'WEBP',quality=q,method=6)
def op(p): return Image.open(P(SRC,p))
# intro
save(op('assets/intro/window.jpg').convert('RGB'),P(OUT,'intro/window.webp'),84,860)
save(op('assets/intro/snow_overlay.png').convert('RGBA'),P(OUT,'intro/snow.webp'),80,860)
sb=op('assets/intro/snowball.png').convert('RGBA'); sb=sb.crop(sb.getbbox()); save(sb,P(OUT,'intro/snowball.webp'),82,520)
# city
save(op('assets/city/map.jpeg').convert('RGB'),P(OUT,'city/map.webp'),84,1199)
save(op('assets/city/panorama.png').convert('RGB'),P(OUT,'city/pano.webp'),80,1500)
m=op('assets/city/map.jpeg').convert('RGB').crop((330,100,890,847)); m=m.resize((m.width*2,m.height*2),Image.LANCZOS).filter(ImageFilter.UnsharpMask(2,70,2))
save(m,P(OUT,'city/tree.webp'),84)
# facades (closed/open normalised to the same frame)
def pair(n):
    F=P(SRC,'assets/facades')
    if n in (22,23):
        c=Image.open(P(F,f'{n}_closed.png')).convert('RGB'); o=Image.open(P(F,f'{n}_open.jpeg')).convert('RGB')
    elif n==25:
        b=Image.open(P(SRC,'references/accessories_bow_facade.png')).convert('RGB'); o=b.crop((0,0,880,887)); c=b.crop((896,0,1774,887))
    else:
        b=Image.open(P(F,f'{n}_pair.png')).convert('RGB'); o=b.crop((0,0,919,846)); c=b.crop((938,0,1859,846))
    return c,o
def fit(im,W,H):
    s=max(W/im.width,H/im.height); im=im.resize((round(im.width*s),round(im.height*s)),Image.LANCZOS)
    l=(im.width-W)//2; t=(im.height-H)//2; return im.crop((l,t,l+W,t+H))
for n in range(22,31):
    c,o=pair(n); W,H=1000,round(1000*o.height/o.width) if n!=23 else 1094
    if n==23: W,H=1000,1094
    save(fit(c,W,H),P(OUT,f'facades/{n}_c.webp'),82); save(fit(o,W,H),P(OUT,f'facades/{n}_o.webp'),82)
# interiors, 3:4
for n in range(22,31):
    im=op(f'assets/interiors/{n}.png').convert('RGB')
    if n==23: im=im.crop((300,0,1006,941))   # wide tea shop -> portrait crop, no stretching
    save(fit(im,900,1200),P(OUT,f'interiors/{n}.webp'),82)
# close-ups from the approved triptychs (22 and 28)
for n in (22,28):
    t=op(f'assets/boxes/{n}_triptych.png').convert('RGB')
    for i in range(3): save(t.crop((i*724,0,(i+1)*724,724)),P(OUT,f'boxes/c{n}_{i}.webp'),84)
# collection
save(op('assets/collection/chest_open.png').convert('RGB'),P(OUT,'collection/chest.webp'),84,900)
sh=cv2.imread(P(SRC,'assets/collection/ornaments_sheet.png'))
for k in range(9):
    r,c=divmod(k,3); cell=sh[r*418:(r+1)*418,c*418:(c+1)*418].copy()
    mk=np.zeros(cell.shape[:2],np.uint8); b=np.zeros((1,65)); f=np.zeros((1,65))
    cv2.grabCut(cell,mk,(22,6,374,404),b,f,8,cv2.GC_INIT_WITH_RECT)
    a=np.where((mk==1)|(mk==3),255,0).astype(np.uint8)
    if k==3:  # pink bow: colour-key against the brown backdrop (grabcut loses half of it)
        lab_=cv2.cvtColor(cell,cv2.COLOR_BGR2LAB).astype(np.float32); bd=np.concatenate([lab_[:12].reshape(-1,3),lab_[-12:].reshape(-1,3),lab_[:,:12].reshape(-1,3),lab_[:,-12:].reshape(-1,3)])
        d=np.sqrt(((lab_-np.median(bd,0))**2).sum(2)); a=(d>34).astype(np.uint8)*255
        g=cv2.cvtColor(cell,cv2.COLOR_BGR2GRAY).astype(np.float32); sd=np.sqrt(np.maximum(cv2.blur(g*g,(7,7))-cv2.blur(g,(7,7))**2,0)); a[sd<7]=0; a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
        a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
        cnt,_=cv2.findContours(a,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE); a=np.zeros_like(a); cv2.drawContours(a,cnt,-1,255,-1)
    a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    n_,lab,st,_=cv2.connectedComponentsWithStats(a); a=np.where(lab==1+np.argmax(st[1:,4]),255,0).astype(np.uint8) if n_>1 else a
    a=cv2.GaussianBlur(a,(3,3),0); rgba=cv2.cvtColor(cell,cv2.COLOR_BGR2BGRA); rgba[:,:,3]=a
    ys,xs=np.where(a>8); im=Image.fromarray(cv2.cvtColor(rgba[ys.min():ys.max()+1,xs.min():xs.max()+1],cv2.COLOR_BGRA2RGBA))
    save(im,P(OUT,f'collection/o{22+k}.webp'),88,360)
print('assets ok')
