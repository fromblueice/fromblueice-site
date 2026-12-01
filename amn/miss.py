import json,glob,re,sys,collections
sys.path.insert(0,'.');import parse as P
ID=re.compile(r'^\s*[A-Z]{3}A? ?\d{2} ?\d{3,4}\b')
for f in sorted(glob.glob('extracted/v*.json')):
    d=json.load(open(f));tot=0;miss=[]
    for p in d['pages_data']:
        for l in p['layout'].splitlines():
            if ID.match(l):
                tot+=1
                if not P.parse_rows(l): miss.append((p['page'],l))
    if miss: print(f[10:16],'idlines',tot,'unparsed',len(miss)); [print('   ',m) for m in miss[:4]]
