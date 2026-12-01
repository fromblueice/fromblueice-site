import csv,collections,re,random,sys
rows=list(csv.DictReader(open('out/sample_rows.csv')))
api={r['sampleid']:r for r in csv.DictReader(open('/workspace/antmet/antmet_clean.csv'))}
st=collections.Counter(); out=[]
for r in rows:
    a=api.get(r['api_id']); st[(r['source'][:40],'rows')]+=1
    if not a: st[(r['source'][:40],'not_in_api')]+=1; out.append([r['source'],r['sample'],'not_in_api','','']); continue
    def cmp(f,pv,av):
        if pv!=av: st[(r['source'][:40],f+'_diff')]+=1; out.append([r['source'],r['sample'],f,pv,av])
    cmp('weathering',r['weathering'].rstrip('e'),a['weathering'].rstrip('e'))
    cmp('fracturing',r['fracturing'],a['fracturing'])
    try: ok=abs(float(r['mass_g'])-float(a['originalmass']))<0.05
    except: ok=False
    if not ok: cmp('mass',r['mass_g'],a['originalmass'])
    n=lambda s:re.sub(r'[^A-Z0-9.]','',s.upper().replace('CHONDRITE',''))
    cmp('class',n(r['classification']),n(a['classification']))
w=csv.writer(open('out/compare_diffs.csv','w'));w.writerow(['source','sample','field','newsletter','api']);w.writerows(out)
for k in sorted(st): print(k,st[k])
random.seed(2)
for o in random.sample([o for o in out if o[2]!='not_in_api'],20): print(o)
