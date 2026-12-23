import numpy as np
from PIL import Image,ImageFilter
R='rb/raw/';O='out/'
for s in 'mf':
    im=Image.open(f'{R}{s}154_body_color_blue.tga').convert('RGB').resize((2000,2000),Image.LANCZOS)
    a=np.asarray(im).copy()
    def patch(x0,y0,x1,y1,dx,dy):  # cover badges/lettering with nearby cloth, feathered
        w,h=x1-x0,y1-y0;m=np.zeros((h,w),np.float32);m[8:-8,8:-8]=1
        m=np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(5)),np.float32)[...,None]/255
        a[y0:y1,x0:x1]=(a[y0:y1,x0:x1]*(1-m)+a[y0+dy:y1+dy,x0+dx:x1+dx]*m).astype('uint8')
    patch(770,550,1220,685,0,-138)   # back label
    patch(1095,965,1200,1090,-262,0) # chest badge
    patch(1650,1020,1765,1118,0,-118)# sleeve badge
    f=a.astype(np.float32)/255;r,g,b=f[...,0],f[...,1],f[...,2]
    blue=np.clip((b-np.maximum(r,g*0.92)-.04)*7,0,1)
    v=b/np.percentile(b[blue>.9],62)      # cloth shading, 1 = plain cloth
    skin=(np.clip((r-b-.03)*12,0,1))*(np.indices(r.shape)[0]>1560)
    lum=f.mean(-1);out=f*(1-blue[...,None])+np.clip(v*.80,0,1)[...,None]*blue[...,None]
    glove=(.03+lum*.17)[...,None]*np.array([1,1,1.06]);out=out*(1-skin[...,None])+glove*skin[...,None]
    Image.fromarray((np.clip(out,0,1)*255).astype('uint8')).resize((1024,1024),Image.LANCZOS).save(f'{O}suit_{s}.jpg',quality=84)
    k=(blue*255).astype('uint8');z=np.full_like(k,255);Image.fromarray(np.dstack([z,k])).resize((512,512),Image.LANCZOS).save(f'{O}suit_{s}_mask.png',optimize=True)
    Image.open(f'{R}{s}154_body_normal.tga').convert('RGB').resize((1024,1024),Image.LANCZOS).save(f'{O}suit_{s}_n.jpg',quality=80)
for id,t in dict(marisol='f011',ana='f154',diego='m154',kenji='m024',james='m007',cole='m014').items():
    Image.open(f'{R}{t}_head_color.tga').convert('RGB').resize((1024,1024),Image.LANCZOS).save(f'{O}{id}.jpg',quality=86)
    Image.open(f'{R}{t}_head_normal.tga').convert('RGB').resize((512,512),Image.LANCZOS).save(f'{O}{id}_n.jpg',quality=82)
    try: o=Image.open(f'{R}{t}_opacity_color.tga')
    except FileNotFoundError: continue
    print(id,o.mode,o.size,[c.getextrema() for c in o.split()]);o=o.convert('RGBA').resize((512,512),Image.LANCZOS);o.save(f'{O}{id}_hair.webp',quality=82)
S=Image.new('RGB',(1500,500));S.paste(Image.open(O+'suit_m.jpg').resize((500,500)),(0,0));S.paste(Image.open(O+'suit_f.jpg').resize((500,500)),(500,0));S.paste(Image.open(O+'suit_m_mask.png').split()[1].resize((500,500)),(1000,0));S.save('rb/suit.jpg')
