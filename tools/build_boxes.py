# Cuts boxes out of approved triptychs (GrabCut), recolours per day. Run: python3 build_boxes.py <path to Advent_Claude>
import cv2, numpy as np, sys, os
SRC=sys.argv[1]; OUT=sys.argv[2]
os.makedirs(OUT,exist_ok=True)
def grab(f,r):
    m=np.zeros(f.shape[:2],np.uint8); b=np.zeros((1,65)); g=np.zeros((1,65))
    cv2.grabCut(f,m,r,b,g,8,cv2.GC_INIT_WITH_RECT)
    mk=np.where((m==1)|(m==3),255,0).astype(np.uint8); k=np.ones((5,5),np.uint8)
    mk=cv2.morphologyEx(cv2.morphologyEx(mk,cv2.MORPH_OPEN,k),cv2.MORPH_CLOSE,k)
    n,lab,st,_=cv2.connectedComponentsWithStats(mk)
    return np.where(lab==1+np.argmax(st[1:,4]),255,0).astype(np.uint8)
def cutouts(name):
    t=cv2.imread(f'{SRC}/assets/boxes/{name}_triptych.png'); res=[]
    for i,r in enumerate([(130,150,500,500),(130,330,500,330),(120,200,520,470)]):
        f=t[:,i*724:(i+1)*724].copy(); mk=grab(f,r)
        if name=='22': mk[(613,613,623)[i]:,:]=0  # trim marble reflection under the body (rows measured on the approved frames)
        else:
            ys=np.where(mk.sum(1)>255*40)[0]; mk[ys.max()-3:,:]=0
        a=cv2.GaussianBlur(mk,(3,3),0); rgba=cv2.cvtColor(f,cv2.COLOR_BGR2BGRA); rgba[:,:,3]=a
        res.append(rgba)
    return res
def shift(img,bodym,ribm,body,rib):
    hsv=cv2.cvtColor(img[:,:,:3],cv2.COLOR_BGR2HSV).astype(np.float32); H,S,V=hsv[:,:,0],hsv[:,:,1],hsv[:,:,2]
    for m,t in ((bodym,body),(ribm,rib)):
        if t is None: continue
        h,sa,vg=t; H[m]=h/2; S[m]=np.clip(sa*255*(0.75+0.5*S[m]/255),0,255); V[m]=np.clip(V[m]*vg,0,255)
    out=img.copy(); out[:,:,:3]=cv2.cvtColor(np.stack([H,S,V],2).astype(np.uint8),cv2.COLOR_HSV2BGR); return out
def masks_A(img,state):
    hsv=cv2.cvtColor(img[:,:,:3],cv2.COLOR_BGR2HSV); h,s,v=[hsv[:,:,i].astype(int) for i in range(3)]; a=img[:,:,3]>0
    rib=a&(h>=10)&(h<=34)&(s>60)&(v>55); body=a&((h<10)|(h>165))&(s>50)&~rib
    return body,(rib if state!=2 else rib&False)
def masks_B(img,state):
    hsv=cv2.cvtColor(img[:,:,:3],cv2.COLOR_BGR2HSV); h,s,v=[hsv[:,:,i].astype(int) for i in range(3)]; a=img[:,:,3]>0
    rib=a&((h<7)|(h>165))&(s>120); body=a&(h>=5)&(h<=34)&(s<165)&(v>70)&~rib
    return body,(rib if state!=2 else rib&False)
A=cutouts('22'); B=cutouts('28')
import json
META={}
def save(name,imgs):
    META[name]=[]
    for i,im in enumerate(imgs):
        ys,xs=np.where(im[:,:,3]>8); META[name].append([int(xs.min()),int(ys.min()),int(xs.max()+1),int(ys.max()+1)]); im=im[ys.min():ys.max()+1,xs.min():xs.max()+1]
        cv2.imwrite(f'{OUT}/{name}_{i}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,88])
save('22',A); save('28',B)
# (body hue,(sat mult,sat add),val gain) , same for ribbon ; None = untouched
def rec(base,fn,body,rib,name):
    out=[]
    for i,im in enumerate(base):
        bm,rm=fn(im,i); out.append(shift(im,bm,rm,body,rib))
    save(name,out)
rec(A,masks_A,(152,0.85,1.2),(42,0.1,1.15),'23')
rec(B,masks_B,(212,0.17,1.12),(222,0.8,1.0),'24')
rec(B,masks_B,(346,0.3,1.05),(350,0.14,2.3),'25')
rec(B,masks_B,(335,0.07,1.2),(340,0.42,1.95),'26')
rec(B,masks_B,(272,0.27,1.05),(275,0.18,2.3),'27')
rec(B,masks_B,(100,0.17,1.0),(0,0.9,1.3),'29')
rec(B,masks_B,(43,0.78,1.05),None,'31')
for k in ('23',): META[k]=META['22']
for k in ('24','25','26','27','29','31'): META[k]=META['28']
json.dump(META,open(f'{OUT}/meta.json','w'))
print('ok')
