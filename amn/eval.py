import csv,re,collections,sys
f=sys.argv[1] if len(sys.argv)>1 else 'site/data/sample_rows.csv'
rows=list(csv.DictReader(open(f)))
api={r['sampleid'] for r in csv.DictReader(open('/workspace/antmet/antmet_clean.csv'))}
aid=lambda s:re.sub(r'^([A-Z]{3})A(?=\d)',r'\1',s.replace(' ','').split(',')[0])
ids={aid(r['sample']) for r in rows}
print('rows',len(rows),'distinct',len(ids),'in_api',len(ids&api),'%.1f%%'%(100*len(ids&api)/len(ids)))
per=collections.Counter(r['issue'] for r in rows)
for s in csv.DictReader(open('survey.csv')): print(s['issue'],s['year'],s['source'],s['pages'],per[s['issue']],s['ocr'],end=' | ')
