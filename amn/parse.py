#!/usr/bin/env python3
"""AMN prototype parser: sample-table rows + (modern) per-meteorite description blocks -> CSV.
Usage: parse.py PDF [PDF...] -o out_dir
Strategy: pdftotext -layout per page; if a page has sample rows but no classification text,
OCR the page with tesseract (300 dpi, psm 6) and parse that instead."""
import re, sys, csv, subprocess, os, argparse, tempfile

ID = r'(?P<id>[A-Z]{3}A? ?\d{2} ?\d{3,4}(?:,\d+)?)'
FLAG = r'(?P<flag>[\s@#*~=\-\u00ad.…—]*?)'
MASS = r'(?P<mass>\d{1,6}\.\d{1,3}|\d{1,6})'
WF = r'(?:[ABC8](?:/[ABC8])?e?|[ABC8](?:[lI1][ABC8])e?)'
ROW = re.compile(r'^\s*' + ID + FLAG + r'\s+' + MASS + r'\s+(?P<cls>[A-Za-z].*?)(?:\s+(?P<w>' + WF + r'))?(?:\s+(?P<f>' + WF + r'))?'
                 r'(?:\s+(?P<fa>(?:-|\d+(?:\.\d)?(?:-\d+(?:\.\d)?)?)))?(?:\s+(?P<fs>(?:-|\d+(?:\.\d)?(?:-\d+(?:\.\d)?)?)))?(?:\s+(?P<ms>\d\.\d\d\d?))?(?:\s{3,}(?P<extra>\S.*?))?\s*$')
ROW_NOCLS = re.compile(r'^\s*' + ID + FLAG + r'\s+' + MASS + r'\s+(?P<w>' + WF + r')\s')

def fix_wf(s):
    if not s: return ''
    s = s.replace('8', 'B')
    s = re.sub(r'^([ABC])[lI1]([ABC])', r'\1/\2', s)
    return s

def norm_id(s):
    s = s.replace(' ', '')
    m = re.match(r'([A-Z]{3}A?)(\d{5,6})(.*)', s)
    return f'{m.group(1)} {m.group(2)}{m.group(3)}' if m else s

def page_texts(pdf):
    n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', pdf], capture_output=True, text=True).stdout).group(1))
    for p in range(1, n + 1):
        yield p, subprocess.run(['pdftotext', '-f', str(p), '-l', str(p), '-layout', pdf, '-'], capture_output=True, text=True).stdout

def ocr_page(pdf, p):
    with tempfile.TemporaryDirectory() as d:
        subprocess.run(['pdftoppm', '-f', str(p), '-l', str(p), '-r', '300', '-gray', '-png', pdf, f'{d}/pg'], check=True)
        img = [f for f in os.listdir(d)][0]
        return subprocess.run(['tesseract', f'{d}/{img}', '-', '--psm', '6'], capture_output=True, text=True).stdout

# ---- fallback parser (v2): only used for lines the original ROW regex rejects ----
ID2 = re.compile(r'(?P<id>[A-Z]{3}A? ?\d{2} ?\d{3,4}(?:,\d+)?)(?P<flag>[ @#*~=+$\-.,\u00ad]*?(?:~t)?)(?=\s)')
KW = re.compile(r'^(?:LL?|H|EH|EL|E|C[IMOVKR]?\d?|R\d|EU|IRON|ACHON|EUCR|HOWARD|DIOGEN|UREIL|MESOSID|PALLAS|CARBON|SHERG|NAKHL|CHASS|AUBR|LUNAR|MARTIAN|LODRAN|ACAPUL|WINON|ANGR|BRACH|STONY|ORTHOPYR|ANORTH|BASALT|ENSTAT|CHONDRITE|UNGROUPED|PRIMITIVE)', re.I)
WF2 = re.compile(r'^(?:[ABC8](?:/[ABC8])?e?|[ABC][lI1][ABC]e?|Ce|Be|Ae)$')
NUM = re.compile(r'^(?:-|\d{1,2}(?:\.\d)?(?:-\d{1,2}(?:\.\d)?)?)$')
LOCROW = re.compile(r'^\s*(?P<id>[A-Z]{3} ?\d{5,6})\s+(?:[A-Z][A-Za-z.\' ]+?\s+)?\d{4,5}\s+\d+(?:\.\d+)?\s*x\s*\d+(?:\.\d+)?(?:\s*x\s*\d+(?:\.\d+)?)?\s+(?P<mass>\d+(?:\.\d+)?)(?:\s+(?P<cls>\S.*?))?\s*$')

def fix_mass(raw):
    s = raw.strip().lstrip('_')
    s = re.sub(r'^(\d{1,2}) (\d{1,3}\.\d+)$', r'\1\2', s)        # '11 61.4' -> 1161.4
    s = re.sub(r'[Il\]]', '1', s).replace('O', '0').replace('S', '5')
    s = re.sub(r'(?<=\d)[o°=](?=\d)', '.', s).replace('o', '0')
    s = re.sub(r'(?<=\d) (?=\d$)', '.', s)            # '16 6' -> 16.6
    s = re.sub(r'\. (?=\d$)', '.', s.replace(' I', ' 1'))                  # '10. 1'
    if re.fullmatch(r'\d{1,3}(,\d{3})+(\.\d+)?', s): s = s.replace(',', '')
    s = s.replace(',', '.').rstrip('.')
    return s if re.fullmatch(r'\d{1,6}(\.\d{1,3})?', s) else None

def fix_cls(c):
    c = re.sub(r'^1_-?|^_-', 'L-', c.strip())
    c = re.sub(r'^(LL|L|H|E)o(\d)', r'\1-\2', c)
    c = re.sub(r'CHONDRI[IL]E', 'CHONDRITE', c)
    c = re.sub(r'(?<=\d)(CHONDRITE)', r' \1', c)
    return re.sub(r'\s+', ' ', c).strip()

def parse_row2(line):
    """Tolerant row parser for OCR'd / older table layouts (spaces as decimal points, OCR'd digits,
    extra columns like 'SEM', location/field-no/dimension tables). Returns a list of row dicts."""
    m = LOCROW.match(line)
    if m:
        return [dict(id=m['id'], flag='', mass=m['mass'], cls=fix_cls(re.split(r'\s{3,}', m['cls'] or '')[0]), w=None, f=None, fa=None, fs=None, ms=None, extra=None)]
    m = re.match(r'^\s*' + ID2.pattern + r'(?:\s+[A-Z]{3})?\s+(?P<mass>\d{1,2} \d{1,3}\.\d+|[_\]IlS\d][\dIlO,.°=o]*(?:\.? [\dI](?=\s))?)\s{2,}(?P<rest>\S.*)$', line)
    if not m: return []
    mass = fix_mass(m['mass'])
    if not mass: return []
    rest = re.sub(r'^1_-?', 'L-', m['rest'])
    rest = re.sub(r'^[!1]-1(\d)(?=\s|CHON)', r'H\1', rest)
    rest = re.sub(r'^1\.?(\d)(?=\s|CHON)', r'L\1', rest); more = []
    j = re.search(r'\s{2,}(?=[A-Z]{3}A? ?\d{5}\b)', rest)       # two-column layout: second row on same line
    if j: more = parse_row2(rest[j.end():]); rest = rest[:j.start()]
    f = re.split(r'\s{2,}', rest.strip())
    cls = []
    while f and not WF2.match(f[0]) and not NUM.match(f[0]) and not re.match(r'^\d', f[0]): cls.append(f.pop(0))
    c = fix_cls(' '.join(cls))
    if not KW.match(c) or len(c) < 2: return more
    d = dict(id=m['id'], flag=re.sub(r'[^@#*~+$]', '', m['flag']), mass=mass, cls=c, w=None, f=None, fa=None, fs=None, ms=None, extra=None)
    if f and WF2.match(f[0]): d['w'] = f.pop(0)
    if f and WF2.match(f[0]): d['f'] = f.pop(0)
    if f and NUM.match(f[0]): d['fa'] = f.pop(0)
    if f and NUM.match(f[0]): d['fs'] = f.pop(0)
    if f and re.fullmatch(r'\d\.\d\d\d?', f[0]): d['ms'] = f.pop(0)
    return [d] + more

def parse_rows(text):
    out = []
    for line in text.splitlines():
        line = line.replace('\t', ' ')
        m = ROW.match(line)
        if m and not re.search(r'\d', m.group('cls')[:1]) and not re.fullmatch(WF, m.group('cls').strip()) and len(m.group('cls').strip()) > 3:
            d = m.groupdict(); out.append(d)
        else:
            fx = re.sub(r'^(\s*(?:ALHA|[A-Z]{3}) ?)([\dSIlO]{5,6})(?=[\s*~@+#$])',
                        lambda g: g[1] + g[2].translate(str.maketrans('SIlO', '8110')) if sum(c.isdigit() for c in g[2]) >= 3 else g[0], line)
            if re.match(r'^\s*[A-Z]{3}A? ?\d{2} ?\d{3}', fx): out += parse_row2(fx)
    return out

def parse_descriptions(text):
    """Modern (c.2000+) issues: 'Sample No.: ... Classification: ... Macroscopic Description: ... Thin Section ... Description:'"""
    recs = []
    blocks = re.split(r'\n(?=Sample No\.:)', text)
    for b in blocks[1:]:
        g = lambda k: (re.search(k + r':\s*(.+)', b) or [None, ''])[1].strip()
        macro = re.search(r'Macroscopic Description:[^\n]*\n(.*?)(?=\n\s*Thin Section|\Z)', b, re.S)
        thin = re.search(r'Thin Section[^\n]*Description:[^\n]*\n(.*)', b, re.S)
        clean = lambda s: re.sub(r'\s*\n\s*(\d+\s*\n)?', ' ', s).strip() if s else ''
        recs.append(dict(sample=norm_id(g('Sample No\\.')), location=g('Location'), field_no=g('Field No\\.'),
                         dimensions_cm=g('Dimensions \\(cm\\)'), weight_g=g('Weight \\(g\\)'), classification=g('Classification'),
                         macroscopic=clean(macro.group(1) if macro else ''), thin_section=clean(thin.group(1) if thin else '')))
    return recs

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('pdfs', nargs='+'); ap.add_argument('-o', default='out'); a = ap.parse_args()
    os.makedirs(a.o, exist_ok=True)
    rows, descs, log = [], [], []
    for pdf in a.pdfs:
        src = os.path.basename(pdf); full = ''
        for p, t in page_texts(pdf):
            method = 'text'
            nocls = sum(1 for l in t.splitlines() if ROW_NOCLS.match(l.replace('\t', ' ')))
            if len(t.strip()) < 50 or nocls > 3:
                t = ocr_page(pdf, p); method = 'ocr'
            full += t + '\n'
            r = parse_rows(t)
            for d in r:
                rows.append(dict(source=src, page=p, method=method, sample=norm_id(d['id']), api_id=re.sub(r'^([A-Z]{3})A(?=\d)', r'\1', norm_id(d['id']).replace(' ', '').split(',')[0]), flag=(d['flag'] or '').strip(' -\u00ad.…—~=') or '',
                                 mass_g=d['mass'], classification=re.sub(r'\s+', ' ', d['cls']).strip().upper(),
                                 weathering=fix_wf(d['w']), fracturing=fix_wf(d['f']), fa=d['fa'] or '', fs=d['fs'] or '', mag_sus=d['ms'] or ''))
            if r: log.append(f'{src} p{p} {method} rows={len(r)}')
        descs += [dict(source=src, **x) for x in parse_descriptions(full)]
    for name, data in (('sample_rows.csv', rows), ('descriptions.csv', descs)):
        if data:
            with open(os.path.join(a.o, name), 'w', newline='') as f:
                w = csv.DictWriter(f, fieldnames=list(data[0])); w.writeheader(); w.writerows(data)
    print('\n'.join(log)); print(f'rows={len(rows)} descriptions={len(descs)}')

if __name__ == '__main__': main()
