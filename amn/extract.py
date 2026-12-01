"""Per-page extraction for every AMN PDF -> extracted/vXXnY.json
Each page: text (column-aware), method (text|text-2col|ocr|ocr-2col), char count."""
import subprocess,re,json,os,sys,glob,tempfile,html
from multiprocessing import Pool
def run(*a): return subprocess.run(a,capture_output=True,text=True).stdout
def info(pdf):
    t=run('pdfinfo',pdf); g=lambda k:(re.search(k+r':\s*(.*)',t) or [0,''])[1].strip()
    w,h=map(float,re.search(r'Page size:\s*([\d.]+) x ([\d.]+)',t).groups())
    return dict(pages=int(g('Pages')),producer=g('Producer'),creator=g('Creator'),w=w,h=h)
def words(pdf,p):
    b=run('pdftotext','-f',str(p),'-l',str(p),'-bbox',pdf,'-')
    return [tuple(map(float,m)) for m in re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)"',b)]
def two_col(ws,W):
    """True if words avoid a central gutter: few words span 48-52% of width, both halves populated."""
    if len(ws)<80: return None
    mid=W/2; cross=sum(1 for x0,y0,x1,y1 in ws if x0<mid-4 and x1>mid+4)
    L=sum(1 for w in ws if w[2]<=mid+4); R=len(ws)-L-cross
    if cross/len(ws)<0.015 and L>30 and R>30:
        # gutter x: find emptiest band near middle
        best=min(range(int(W*.35),int(W*.65),2),key=lambda x:sum(1 for w in ws if w[0]<x<w[2]))
        return best
    return None
def crop(pdf,p,x,y,W,H,layout=False):
    a=['pdftotext','-f',str(p),'-l',str(p),'-x',str(int(x)),'-y',str(int(y)),'-W',str(int(W)),'-H',str(int(H))]
    if layout:a.append('-layout')
    return run(*a,pdf,'-')
def ocr(pdf,p,r=300):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['pdftoppm','-f',str(p),'-l',str(p),'-r',str(r),'-gray','-png',pdf,d+'/pg'])
        f=glob.glob(d+'/*.png')[0]; return run('tesseract',f,'-','--psm','4' ), f
def do(pdf):
    out='extracted/'+os.path.basename(pdf)[:-4]+'.json'
    if os.path.exists(out): return out
    I=info(pdf); pages=[]
    for p in range(1,I['pages']+1):
        lay=run('pdftotext','-f',str(p),'-l',str(p),'-layout',pdf,'-')
        if len(re.sub(r'\s','',lay))<40:
            t,_=ocr(pdf,p); pages.append(dict(page=p,method='ocr',text=t,layout=t,gutter=None)); continue
        ws=words(pdf,p); g=two_col(ws,I['w'])
        if g:
            # scale: pdftotext -x uses 72dpi pixels == points by default
            Ht=int(I['h'])+1; t=crop(pdf,p,0,0,g,Ht)+'\n'+crop(pdf,p,g,0,I['w']-g+1,Ht)
            pages.append(dict(page=p,method='text-2col',text=t,layout=lay,gutter=round(g)))
        else:
            pages.append(dict(page=p,method='text',text=run('pdftotext','-f',str(p),'-l',str(p),pdf,'-'),layout=lay,gutter=None))
    I['pages_data']=pages; json.dump(I,open(out,'w'))
    return out
if __name__=='__main__':
    os.makedirs('extracted',exist_ok=True)
    fs=sorted(glob.glob('pdf/v*.pdf'))
    with Pool(6) as P:
        for o in P.imap_unordered(do,fs): print(o,flush=True)
