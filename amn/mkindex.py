import re,csv
s=open('page.html').read()
base='https://curator.jsc.nasa.gov/antmet/amn/'
M='January February March April May June July August September October November December'.split()
rows={}
# panels: h4 header
for m in re.finditer(r'<h4>[^<]*(?:<a[^>]*>)?\s*<span>\s*Volume\s+(\d+)\s+No\.?\s*(\d+),?\s+([A-Za-z]+)?\.?\s*(\d{4})\s*</span>',s):
    v,n,mo,y=m.groups(); seg=s[m.end():m.end()+1500]; nxt=seg.find('<h4>'); seg=seg if nxt<0 else seg[:nxt]
    p=re.search(r'href="([^"]+\.pdf)"',seg)
    rows[(int(v),int(n))]=[mo or '',y,base+p.group(1) if p else '','panel']
for m in re.finditer(r'href="([^"]+\.pdf)"[^>]*>\s*Vol\s+(\d+)\s*,\s*(\d+)\s*&ndash;\s*([A-Za-z]+)?\s*(\d{4})',s):
    p,v,n,mo,y=m.groups(); rows.setdefault((int(v),int(n)),[mo or '',y,base+p,'list'])
allpdf=set(base+h for h in re.findall(r'href="([^"]+\.pdf)"',s)); got={r[2] for r in rows.values()}
w=csv.writer(open('index.csv','w'));w.writerow(['volume','number','month','year','pdf_url'])
for k in sorted(rows): w.writerow([*k,*rows[k][:3]])
print(len(rows),'nopdf',[k for k,r in rows.items() if not r[2]]); print('unmatched',allpdf-got)
ys=[int(r[1]) for r in rows.values()];print(min(ys),max(ys))
