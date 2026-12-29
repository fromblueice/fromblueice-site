"""Build static AMN site from extracted issue text (OCR/PDF pipeline).

After this script writes per-issue HTML, run build_combined.py to merge
issues into amn/site/index.html, write issues-data/ fragments, and replace
issues/*.html with redirect stubs. Do not run this full build just to
refresh chrome or dates.
"""
import csv,json,os,re,html,collections,sys
HERE=os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.abspath(os.path.join(HERE, '..')))
import parse as P
import siteutil
import third_party
E=html.escape
CATS=[('tables',re.compile(r'^\s*(TABLE\s+\d|Table\s+\d|List of Newly Classified|Classifications? of Antarctic Meteorites|Alpha(betical)? List|New Specimens of Special)',re.I)),
 ('pairings',re.compile(r'pairing',re.I)),
 ('errata',re.compile(r'errat|corrections?\b|correction to',re.I)),
 ('field season',re.compile(r'field (season|team|party|report|work)|ANSMET|expedition|\d{4}-\d{2,4} (season|field)',re.I)),
 ('descriptions',re.compile(r'^\s*(petrographic descriptions|sample descriptions|new meteorites|meteorite descriptions|descriptions of)',re.I)),
 ('news',re.compile(r'news|curator|sample request|announc|meeting|MWG|working group|program|guidelines|allocation|deadline|availab',re.I))]
LABEL={'tables':'New meteorite tables','descriptions':'Sample descriptions','pairings':'Pairings','errata':'Errata','field season':'Field season','news':'News / program','other':'Other','front':'Front matter','page':'Page (no headings found)'}
def is_heading(line):
    s=line.strip()
    if not(3<len(s)<80) or s.endswith((',',';')) or re.search(r':\s*\S',s): return None
    if re.match(r'^[A-Z]{3}A? ?\d{5}',s): return None
    letters=re.sub(r'[^A-Za-z]','',s)
    if len(letters)<4: return None
    upper=sum(c.isupper() for c in letters)/len(letters)
    words=s.split(); title=sum(w[:1].isupper() for w in words if w[:1].isalpha())/max(1,len(words))
    if not(upper>0.7 or (title>0.6 and len(words)<=10) or re.match(r'^\s*table\s+\d',s,re.I)): return None
    for c,rx in CATS:
        if rx.search(s): return c
    return None
def sections_from_pages(pages):
    secs=[]; cur=dict(cat='front',title='Front matter',page=pages[0]['page'] if pages else 1,parts=[],ocr=False)
    hits=0
    for pg in pages:
        lines=pg['text'].splitlines(); buf=[]
        for ln in lines:
            c=is_heading(ln)
            if c and not(c==cur['cat'] and c=='tables' and buf==[]):
                if buf: cur['parts'].append((pg['page'],'\n'.join(buf),pg['method'])); buf=[]
                if cur['parts']: secs.append(cur)
                cur=dict(cat=c,title=re.sub(r'\s+',' ',ln.strip()),page=pg['page'],parts=[],ocr=False); hits+=1
            else: buf.append(ln)
        if buf: cur['parts'].append((pg['page'],'\n'.join(buf),pg['method']))
    if cur['parts']: secs.append(cur)
    if hits==0: secs=[dict(cat='page',title=f"Page {p['page']}",page=p['page'],parts=[(p['page'],p['text'],p['method'])],ocr=False) for p in pages]
    for s in secs: s['ocr']=any(m.startswith('ocr') for _,_,m in s['parts'])
    return secs
OCR_CACHE='extracted/ocr_cache'; os.makedirs(OCR_CACHE,exist_ok=True)
def table_rows(pdf,pages):
    rows=[]
    for pg in pages:
        t=pg['layout']; method=pg['method']
        nocls=sum(1 for l in t.splitlines() if P.ROW_NOCLS.match(l.replace('\t',' ')))
        if nocls>3 and pdf:
            cf=f"{OCR_CACHE}/{os.path.basename(pdf)}_{pg['page']}.txt"
            if not os.path.exists(cf): open(cf,'w').write(P.ocr_page(pdf,pg['page']))
            t=open(cf).read(); method='ocr'
        for d in P.parse_rows(t):
            rows.append(dict(page=pg['page'],method=method,sample=P.norm_id(d['id']),flag=(d['flag'] or '').strip(' -\u00ad.…—~='),mass=d['mass'],cls=re.sub(r'\s+',' ',d['cls']).strip(),w=P.fix_wf(d['w']),f=P.fix_wf(d['f']),fa=d['fa'] or '',fs=d['fs'] or '',ms=d['ms'] or ''))
    return rows
# CSS lives in /css/style.css (body.amn). site/ is two levels below the site root.
ASSET_ROOT_UP = 2
def page_html(title, body, depth=1, description='', scripts=(), dates=False):
    up = '../' * depth
    root = '../' * (depth + ASSET_ROOT_UP)
    desc = description or title
    script_tags = ''.join(f'<script src="{root}{src}" defer></script>' for src in scripts)
    footer = siteutil.footer_html(root, include_dates=dates)
    return (
        f'<!doctype html><html lang="en"><head><meta charset="utf-8">'
        f'<meta name="viewport" content="width=device-width,initial-scale=1">'
        f'<meta name="description" content="{E(desc)}">'
        f'<title>{E(title)}</title>'
        f'<link rel="stylesheet" href="{root}css/style.css">'
        f'{script_tags}'
        f'</head><body class="amn">'
        f'<nav><a href="{up}index.html">All issues</a><a href="{up}search.html">Search</a><a href="{root}about.html">About</a><a href="https://www.instagram.com/from.blue.ice/" target="_blank" rel="noopener">Instagram</a></nav>'
        f'{body}{footer}</body></html>'
    )
def pdflink(url,p): return f'<a href="{E(url)}#page={p}" target="_blank">PDF p.{p}</a>' if url else ''
def render_rows(rows,url):
    h='<table><tr><th>Sample</th><th>Flag</th><th>Mass (g)</th><th>Classification</th><th>W</th><th>F</th><th>%Fa</th><th>%Fs</th><th>Mag.sus.</th><th>Source</th></tr>'
    for r in rows:
        h+=f"<tr id='s-{E(r['sample'].replace(' ',''))}'><td>{E(r['sample'])}</td><td>{E(r['flag'])}</td><td>{E(r['mass'])}</td><td>{E(r['cls'])}</td><td>{E(r['w'])}</td><td>{E(r['f'])}</td><td>{E(r['fa'])}</td><td>{E(r['fs'])}</td><td>{E(r['ms'])}</td><td>{pdflink(url,r['page']) or 'HTML'}{' <span class=ocr>OCR</span>' if r['method'].startswith('ocr') else ''}</td></tr>"
    return h+'</table>'
def main():
    siteutil.stamp_site_updated()
    idx=list(csv.DictReader(open('index.csv'))); os.makedirs('site/issues',exist_ok=True)
    docs=[]; samples=collections.defaultdict(list); survey=[]; allrows=[]
    for r in idx:
        key=f"v{int(r['volume']):02d}n{r['number']}"; title=f"AMN {r['volume']},{r['number']} – {r['month']} {r['year']}"
        ej=f'extracted/{key}.json'; hj=f'html/{key}/issue.json'; url=r['pdf_url'] if os.path.exists(ej) else ''
        body=f'<h1>{E(title)}</h1>'; secs=[]; rows=[]
        if os.path.exists(ej):
            d=json.load(open(ej)); pages=d['pages_data']; secs=sections_from_pages(pages); rows=table_rows(f'pdf/{key}.pdf',pages)
            src='pdf'; body+=f'<p>Source: <a href="{E(url)}">original PDF</a> ({d["pages"]} pages, producer: {E(d["producer"])}). Text methods: {E(str(dict(collections.Counter(p["method"] for p in pages))))}</p>'
            body+=f'<p class="ocr-note">{siteutil.OCR_NOTE_PDF}</p>'
            meth=collections.Counter(p['method'] for p in pages); npages=d['pages']
        elif os.path.exists(hj):
            d=json.load(open(hj)); src='html'; npages=0; meth={}
            body+=f'<p>Source: HTML-only issue on curator.jsc.nasa.gov (no PDF available). Page links point to the original web pages.</p>'
            body+=f'<p class="ocr-note">{siteutil.OCR_NOTE_HTML}</p>'
            for s in d['sections']:
                c=next((c for c,rx in CATS if rx.search(s['title'])),'other')
                secs.append(dict(cat=c,title=s['title'],page=None,parts=[(None,s['text'],'html')],ocr=False,url=s['url'],tables=s['tables']))
                rows+= [dict(page=None,method='html',sample=P.norm_id(t[0]),flag='',mass=t[1] if len(t)>1 else '',cls=t[2] if len(t)>2 else '',w=t[3] if len(t)>3 else '',f=t[4] if len(t)>4 else '',fa=t[5] if len(t)>5 else '',fs=t[6] if len(t)>6 else '',ms=t[7] if len(t)>7 else '')
                        for tb in s['tables'] for t in [[c for c in row if c] for row in tb] if t and re.match(r'^[A-Z]{3} ?\d{5}',t[0])]
                if not s['tables']:
                    rows+=[dict(page=None,method='html',sample=P.norm_id(x['id']),flag=(x['flag'] or '').strip(' -~'),mass=x['mass'],cls=x['cls'].strip(),w=P.fix_wf(x['w']),f=P.fix_wf(x['f']),fa=x['fa'] or '',fs=x['fs'] or '',ms=x['ms'] or '') for x in P.parse_rows(s['text'])]
            if d['petdes']:
                secs.append(dict(cat='descriptions',title=f"Petrographic descriptions ({len(d['petdes'])} samples)",page=None,parts=[(None,p['text'],'html') for p in d['petdes']],ocr=False,url=d['petdes'][0]['url'],tables=[]))
        else:
            body+='<p><b>No content available</b> (PDF missing and no HTML pages).</p>'; src='none'; npages=0; meth={}
        # TOC
        body+='<h2>Sections</h2><ol>'+''.join(f"<li><a href='#sec{i}'>{E(s['title'])}</a> <span class=cat>{LABEL[s['cat']]}</span> {pdflink(url,s['page']) if s['page'] else ''}{' <span class=ocr>OCR</span>' if s['ocr'] else ''}</li>" for i,s in enumerate(secs))+'</ol>'
        if rows: body+=f"<p><a href='#tables'>Parsed sample table: {len(rows)} rows</a></p>"
        excluded_notice_done=False
        for i,s in enumerate(secs):
            src_link=pdflink(url,s['page']) if s['page'] else (f"<a href='{E(s.get('url',''))}' target=_blank>original page</a>" if s.get('url') else '')
            kept_parts=[(p,tx,m) for p,tx,m in s['parts'] if not third_party.part_is_excluded_page(key,p)]
            if s['parts'] and not kept_parts and not s.get('tables'):
                if not excluded_notice_done:
                    body+=third_party.notice_for_pages(key,url); excluded_notice_done=True
                continue
            body+=f"<section id='sec{i}'><h3>{E(s['title'])} <span class=cat>{LABEL[s['cat']]}</span> {src_link}{' <span class=ocr>OCR text</span>' if s['ocr'] else ''}</h3>"
            if any(third_party.part_is_excluded_page(key,p) for p,tx,m in s['parts']) and not excluded_notice_done:
                body+=third_party.notice_for_pages(key,url); excluded_notice_done=True
            for p,tx,m in kept_parts:
                shown,npat=third_party.apply_patterns_to_text(key,E(tx.strip()),as_html=True)
                body+=f"<div class=pg>{pdflink(url,p) if p else ''} {'<span class=ocr>OCR</span>' if m.startswith('ocr') else ''}{' (2-column split)' if m.endswith('2col') else ''}</div><pre>{shown}</pre>"
                plain,_=third_party.apply_patterns_to_text(key,tx,as_html=False)
                docs.append(dict(i=key,t=title,s=s['title'],c=s['cat'],p=p,o=m.startswith('ocr'),x=re.sub(r'\s+',' ',plain)))
            for tb in s.get('tables',[]):
                body+='<table>'+''.join('<tr>'+''.join(f'<td>{E(c)}</td>' for c in row)+'</tr>' for row in tb)+'</table>'
            body+='</section>'
        if rows:
            body+=f"<h2 id='tables'>Parsed sample rows ({len(rows)})</h2><p>Parsed by regex from the table pages; verify against the PDF page links.</p>"+render_rows(rows,url)
        for x in rows: samples[x['sample'].replace(' ','')].append([key,x['page'],x['cls'],x['mass']]); allrows.append(dict(issue=key,year=r['year'],**x))
        open(f'site/issues/{key}.html','w').write(page_html(title,body))
        cats=collections.Counter(s['cat'] for s in secs)
        txt=' '.join(t for s in secs for _,t,_ in s['parts'])
        survey.append(dict(issue=key,year=r['year'],source=src,pages=npages,text=meth.get('text',0),text2col=meth.get('text-2col',0),ocr=meth.get('ocr',0),
            producer=(d.get('producer','') if src=='pdf' else 'HTML'),table_rows=len(rows),desc_sampleno=len(re.findall(r'Sample No\.?\s*:',txt)),desc_petro=len(re.findall(r'Petrographic\s*Description',txt,re.I)),
            mag_sus=sum(1 for x in rows if x['ms']), **{f'sec_{k}':cats.get(k,0) for k in ['front','news','tables','descriptions','pairings','errata','field season','other','page']},
            rows=r, title=title))
    # index
    li=''.join(f"<tr><td>{s['year']}</td><td>{s['rows']['volume']},{s['rows']['number']}</td><td>{E(s['rows']['month'])}</td><td><a href='issues/{s['issue']}.html'>issue page</a></td><td>{'<a href=%s>PDF</a>'%E(s['rows']['pdf_url']) if s['rows']['pdf_url'] else 'HTML only'}</td><td>{s['table_rows']}</td><td>{'yes' if s['ocr'] else ''}</td></tr>" for s in survey)
    open('site/index.html','w').write(page_html('Antarctic Meteorite Newsletter archive',f"<h1>Antarctic Meteorite Newsletter (AMN) archive – pilot</h1><p>Volunteer digitization of NASA JSC's <a href='https://curator.jsc.nasa.gov/antmet/amn/amn.cfm'>AMN</a>, {len(survey)} issues, {survey[0]['year']}–{survey[-1]['year']}. Text is machine-extracted; always check against the linked PDF page. <span class=ocr>OCR</span> marks text produced by tesseract here (older scans also carry NASA's own OCR layer, which is not marked).</p><p><a href='search.html'>Search by sample number or word</a> · <a href='data/sample_rows.csv'>all parsed sample rows (CSV)</a></p><table><tr><th>Year</th><th>Vol,No</th><th>Month</th><th>Issue</th><th>Original</th><th>Parsed rows</th><th>Has OCR'd pages</th></tr>{li}</table>",0, description='Archive of NASA JSC Antarctic Meteorite Newsletter issues (1978–2026), with extracted text, parsed sample tables, and links back to the original PDF pages.', dates=True))
    os.makedirs('site/data',exist_ok=True)
    with open('site/data/sample_rows.csv','w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(allrows[0])); w.writeheader(); w.writerows(allrows)
    json.dump(samples,open('site/data/samples.json','w'),separators=(',',':'))
    json.dump(docs,open('site/data/docs.json','w'),separators=(',',':'))
    open('site/search.html','w').write(page_html('Search AMN',SEARCH,0, description='Search the Antarctic Meteorite Newsletter archive by sample number or keyword.', scripts=('js/common.js','js/search.js')))
    with open('survey.csv','w',newline='') as f:
        flds=[k for k in survey[0] if k not in('rows','title')]; w=csv.DictWriter(f,fieldnames=flds,extrasaction='ignore'); w.writeheader(); w.writerows(survey)
    print('issues',len(survey),'rows',len(allrows),'docs',len(docs))
SEARCH="""<h1>Search the AMN archive</h1><p>Sample number (e.g. <code>ALH 84001</code>, <code>ALHA77005</code>) or words (all must match). Searches extracted text, so OCR errors may hide hits.</p>
<input id=q size=50 data-root="data/"> <span id=n></span><div id=out></div>"""
if __name__=='__main__': main()
