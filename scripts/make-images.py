import sys
from PIL import Image, ImageDraw, ImageFont
out=sys.argv[1]
def font(sz, mono=False):
    for p in (["/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"] if mono else ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]):
        try: return ImageFont.truetype(p, sz)
        except Exception: pass
    return ImageFont.load_default()
def tiles(d, code, x, y, w, h, fs):
    f=font(fs, True)
    for i,ch in enumerate(code):
        X=x+i*(w+14)
        d.rounded_rectangle([X,y,X+w,y+h], 12, fill="#17244d")
        d.rectangle([X,y+h//2,X+w,y+h], fill="#0d1735")
        d.rounded_rectangle([X,y+h//2,X+w,y+h], 12, fill="#0d1735")
        d.rectangle([X,y+h//2-1,X+w,y+h//2+1], fill="#050b1d")
        bb=d.textbbox((0,0),ch,font=f)
        d.text((X+(w-(bb[2]-bb[0]))/2-bb[0], y+(h-(bb[3]-bb[1]))/2-bb[1]), ch, font=f, fill="#ffb703")
# OG 1200x630
im=Image.new("RGB",(1200,630),"#0b1530"); d=ImageDraw.Draw(im)
d.rectangle([0,620,1200,630], fill="#ffb703")
tiles(d,"LHR",80,90,130,170,120)
tiles(d,"JFK",660,90,130,170,120)
d.text((80,330),"Airport Codes Quiz",font=font(76),fill="#ffffff")
d.text((80,430),"How many of 3,244 airport codes do you know?",font=font(38),fill="#c9d4f5")
d.text((80,500),"Daily Challenge · Quizzes by region · Every code explained",font=font(30),fill="#ffd166")
im.save(out+"/og.png", optimize=True)
for size,name in ((180,"apple-touch-icon.png"),(512,"icon-512.png")):
    im=Image.new("RGB",(size,size),"#0b1530"); d=ImageDraw.Draw(im)
    s=size/180
    w=int(44*s); h=int(64*s); gap=int(6*s)
    tot=3*w+2*gap; x0=(size-tot)//2; y0=(size-h)//2
    f=font(int(44*s),True)
    for i,ch in enumerate("ACQ"):
        X=x0+i*(w+gap)
        d.rounded_rectangle([X,y0,X+w,y0+h], int(6*s), fill="#17244d")
        d.rectangle([X,y0+h//2-1,X+w,y0+h//2+1], fill="#050b1d")
        bb=d.textbbox((0,0),ch,font=f)
        d.text((X+(w-(bb[2]-bb[0]))/2-bb[0], y0+(h-(bb[3]-bb[1]))/2-bb[1]), ch, font=f, fill="#ffb703")
    im.save(out+"/"+name, optimize=True)
