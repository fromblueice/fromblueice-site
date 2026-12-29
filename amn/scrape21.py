import re,html,json,os,time,urllib.request,urllib.parse
B='https://curator.jsc.nasa.gov/antmet/amn/'
s=open('page.html').read()
def get(u):
    for i in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'AMN-archive-volunteer'}),timeout=60).read().decode('utf-8','replace')
        except Exception as e: err=e; time.sleep(2)
    print('MISS',u); return ''
def totext(h):
    h=re.sub(r'(?is)<(script|style|head|noscript)\b.*?</\1>','',h)
    m=re.search(r'(?is)<main\b.*?</main>|<div[^>]+id="(?:content|main)[^"]*".*',h); h=m.group(0) if m else h
    h=re.sub(r'(?i)<br\s*/?>|</p>|</li>|</h\d>|</tr>','\n',h); h=re.sub(r'(?i)</t[dh]>','\t',h)
    t=html.unescape(re.sub(r'<[^>]+>','',h)); t=re.sub(r'[ \t]*\n\s*\n+','\n\n',t)
    return t.strip()
def tables(h):
    out=[]
    for t in re.findall(r'(?is)<table.*?</table>',h):
        rows=[[re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',c))).strip() for c in re.findall(r'(?is)<t[dh][^>]*>(.*?)</t[dh]>',r)] for r in re.findall(r'(?is)<tr.*?</tr>',t)]
        rows=[r for r in rows if any(r)]
        if len(rows)>2: out.append(rows)
    return out
for m in re.finditer(r'<h4>[^<]*(?:<a[^>]*>)?\s*<span>\s*Volume\s+(\d+)\s+No\.?\s*(\d+)\s+(\w+)\s+(\d{4})',s):
    v,n,mo,y=m.groups(); seg=s[m.end():m.end()+3000]; seg=seg[:seg.find('<h4>')] if '<h4>' in seg else seg
    if (v,n)!=('21','1'): continue
    d=f'html/v{int(v):02d}n{n}'; os.makedirs(d,exist_ok=True); issue=dict(volume=v,number=n,month=mo,year=y,sections=[],petdes=[])
    for href,title in re.findall(r'<a href=["\']([^"\']+)["\'][^>]*>([^<]+)</a>',seg):
        if 'map.cfm' in href: continue
        u=urllib.parse.urljoin(B,href); h=get(u)
        issue['sections'].append(dict(title=html.unescape(title).strip(),url=u,text=totext(h),tables=tables(h)))
    if 'class="petro"' in seg:
        ac=urllib.parse.quote(json.dumps({"1":f"{v},{n}","2":4}))
        lst=get(f'https://curator.jsc.nasa.gov/cfc/GenerateTable.cfc?method=returnAMNPetdesList&returnFormat=json&argumentCollection={ac}')
        for sid in sorted(set(re.findall(r'petdes\.cfm\?sample=([A-Z0-9,]+)',json.loads(lst)))):
            u=f'https://curator.jsc.nasa.gov/antmet/samples/petdes.cfm?sample={sid}'; t=totext(get(u)); time.sleep(0.2)
            i=t.find('Sample Number'); j=t.find('Antarctic Meteorite Images'); t=t[i:j if j>0 else None]
            issue['petdes'].append(dict(sample=sid,url=u,text=t))
    json.dump(issue,open(d+'/issue.json','w'),indent=1)
    print(v,n,y,len(issue['sections']),[len(x['tables']) for x in issue['sections']],'petdes',len(issue['petdes']),flush=True)
