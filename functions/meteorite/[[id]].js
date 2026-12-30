// Server-rendered meteorite pages for crawlers and visitors without JavaScript.
// /meteorite/<ID>, /meteorite/<ID>.html and /meteorite/?id=<ID> are answered with the one template
// meteorite/index.html, with the meteorite's content, title, description, canonical, hreflang,
// Open Graph / Twitter tags and JSON-LD written in on the fly from data.json, meteorite-data/<SITE>.json
// and photos/photos.json. No static copies are generated. ?lang=fr renders <html lang="fr"> with fr.json.
// The browser scripts (js/meteorite.js) still rebuild the same content after loading.
// Unknown ID: 404 with the friendly "No meteorite named ..." message.

const SITE = 'https://fromblueice.com';
const LANGS = ['en', 'fr'];
const PAPER_URL = 'https://doi.org/10.1126/sciadv.abj8138';
const METBULL_URL = 'https://www.lpi.usra.edu/meteor/';
const R = { name: 0, site: 1, cls: 2, sub: 3, year: 4, mass: 5, org: 6, nl: 7, page: 8, pb: 9, match: 10 };

const cache = new Map();

function asset(env, path) {
  if (!cache.has(path)) {
    const p = env.ASSETS.fetch(new Request(SITE + path)).then(async (r) => {
      if (!r.ok) throw new Error(path + ' ' + r.status);
      return path.endsWith('.json') ? r.json() : r.text();
    }).catch((e) => { cache.delete(path); throw e; });
    cache.set(path, p);
  }
  return cache.get(path);
}

const esc = (s) => String(s === undefined || s === null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

function translator(dict, en, lang) {
  const locale = lang === 'fr' ? 'fr-FR' : 'en';
  const lookup = (key) => {
    let v = dict[key];
    if (typeof v !== 'string' || v === '') v = en[key];
    return typeof v === 'string' && v !== '' ? v : null;
  };
  const fill = (s, vars) => vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m)) : s;
  const t = (key, fallback, vars) => { const v = lookup(key); return fill(v === null ? String(fallback === undefined ? key : fallback) : v, vars); };
  const tOrg = (o, field) => o ? t('origin.' + o.id + '.' + field, o[field]) : '';
  return { t, tOrg, lookup, locale, lang };
}

function dt(T, key, enText) { return '<span data-i18n="' + key + '">' + esc(T.t(key, enText)) + '</span>'; }

function fmtMass(g, locale) {
  g = +g;
  if (!isFinite(g) || g === '') return '—';
  if (g >= 1000) return (g / 1000).toLocaleString(locale, { maximumFractionDigits: 2, minimumFractionDigits: 2 }) + ' kg';
  if (g >= 10) return g.toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' g';
  return (Math.round(g * 1000) / 1000).toLocaleString(locale) + ' g';
}

function fmtLL(T, lat, lon) {
  return Math.abs(lat).toFixed(2) + '° ' + (lat < 0 ? T.t('coord.s', 'S') : T.t('coord.n', 'N')) + ', ' +
    Math.abs(lon).toFixed(2) + '° ' + (lon < 0 ? T.t('coord.w', 'W') : T.t('coord.e', 'E'));
}

function findNoteHtml(T) {
  return '<span data-i18n="ref.coordinates">' + esc(T.t('ref.coordinates', 'Coordinates (approximate):')) + '</span> <a href="' + PAPER_URL + '" rel="noopener" target="_blank">Tollenaar et al. 2022</a>, <span data-i18n="ref.from">' + esc(T.t('ref.from', 'from')) + '</span> ' +
    '<a href="' + METBULL_URL + '" rel="noopener" target="_blank">Meteoritical Bulletin</a> <span data-i18n="ref.data">' + esc(T.t('ref.data', 'data')) + '</span>';
}

function earthLinks(T, ll) {
  if (!Array.isArray(ll) || ll.length < 2) return '';
  let [lat, lon] = ll;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return '';
  lat = +lat.toFixed(5); lon = +lon.toFixed(5);
  return '<div class="earth-links"><a href="https://earth.google.com/web/@' + lat + ',' + lon +
    ',0a,12000d,35y,0h,45t,0r" target="_blank" rel="noopener noreferrer">' + dt(T, 'earth.open', 'Open in Google Earth') +
    '</a> <a class="earth-maps" href="https://www.google.com/maps/search/?api=1&amp;query=' + lat + ',' + lon +
    '" target="_blank" rel="noopener noreferrer">Google Maps</a></div>';
}

function issueUrl(D, nl, page) {
  const m = D.nl[nl];
  if (!m) return { title: '', href: '' };
  const href = m[2] ? m[2] + (m[1] === 'pdf' && page ? '#page=' + page : '') : '';
  return { title: m[0], href, kind: m[1] };
}

function originalRef(T, D, nl, page, match, pages, long) {
  if (!nl) return '—';
  const m = D.nl[nl];
  const label = 'AMN ' + Math.floor(nl / 10) + ',' + (nl % 10);
  if (!m || !m[2]) return label;
  const a = (text, href) => '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + text + '</a>';
  if (m[1] !== 'pdf') return a(label, m[2]);
  if (match === 1 && page) return a(label + (long ? ', ' + esc(T.t('ref.pdf_page', 'PDF page')) + ' ' : ', p.') + page, m[2] + '#page=' + page);
  if (match === 2 && pages && pages.length) {
    const links = pages.map((p) => a(String(p), m[2] + '#page=' + p)).join(', ');
    return '<span data-i18n="ref.appears_in">' + esc(T.t('ref.appears_in', 'Appears in issue')) + '</span> ' + a(label, m[2]) + ', <span data-i18n="ref.pages">' + esc(T.t('ref.pages', 'pages')) + '</span> ' + links + ' <span class="mut" data-i18n="ref.approximate">' + esc(T.t('ref.approximate', '(approximate)')) + '</span>';
  }
  return '<span data-i18n="ref.look_in">' + esc(T.t('ref.look_in', 'Look in issue')) + '</span> ' + a(label, m[2]) + ' <span class="mut" data-i18n="ref.page_not_located">' + esc(T.t('ref.page_not_located', '(exact page not located automatically)')) + '</span>';
}

function photosHtml(T, P, name, sid, issueHtml) {
  const it = P && P.items && P.items[sid];
  if (!it) return { html: '', image: null, page: null };
  const figs = it.p.map((ph) => {
    const c = P.credits[ph.k] || { credit: '', terms: '', terms_url: '' };
    return '<figure><img src="../photos/' + esc(ph.f) + '" width="' + ph.w + '" height="' + ph.h + '" loading="lazy" alt="' +
      esc(name + ': ' + ph.t) + '"><figcaption><strong>' + esc(ph.t) + '</strong>' +
      (ph.n ? ' · NASA photo ' + esc(ph.n) : '') + '<br><span class="credit">' + esc(c.credit) + '.</span> ' +
      '<span class="small">' + esc(c.terms) + ' <a href="' + esc(c.terms_url) + '" rel="noopener" data-i18n="met.terms">' + esc(T.t('met.terms', 'Terms')) + '</a> · ' +
      '<a href="' + esc(ph.src) + '" rel="noopener" data-i18n="met.original_image">' + esc(T.t('met.original_image', 'original image')) + '</a></span></figcaption></figure>';
  }).join('');
  const html = '<section class="met-photos" aria-label="' + esc(T.t('met.photos_aria', 'Photographs of {name}', { name })) + '">' + figs +
    '<p class="small"><span data-i18n="met.photo_source">' + esc(T.t('met.photo_source', 'Source:')) + '</span> <a href="' + esc(it.page) + '" rel="noopener" data-i18n="met.catalog_page">' + esc(T.t('met.catalog_page', 'NASA JSC Antarctic Meteorite catalog page')) + '</a>.' +
    (issueHtml ? ' <span data-i18n="met.newsletter_issue">' + esc(T.t('met.newsletter_issue', 'Newsletter issue:')) + '</span> ' + issueHtml + '.' : '') +
    ' <span data-i18n="met.photo_licence">' + esc(T.t('met.photo_licence', 'Photographs are credited to their sources and are not covered by this site’s CC BY 4.0 licence.')) + '</span></p></section>';
  const first = it.p[0];
  return { html, image: first ? { url: SITE + '/photos/' + first.f, w: first.w, h: first.h, alt: name + ': ' + first.t, type: 'image/webp' } : null, page: it.page };
}

function renderBody(T, D, row, det, P) {
  const o = D.org[row[R.org]], site = D.sites[row[R.site]] || { n: row[R.site] };
  const name = row[R.name];
  const sid = name.replace(/ /g, '');
  const sub = D.sub[row[R.sub]] || D.cls[row[R.cls]];
  const facts = [
    [dt(T, 'met.f_classification', 'Classification (NASA catalog)'), esc(D.sub[row[R.sub]] || '—')],
    [dt(T, 'met.f_class_group', 'Class group'), esc(D.cls[row[R.cls]])],
    [dt(T, 'met.f_origin', 'Meteorite origin'), '<span class="sw o-' + esc(o.id) + '" aria-hidden="true"></span> ' + esc(T.tOrg(o, 'long'))],
    [dt(T, 'met.f_found_at', 'Found at'), esc(site.n) + ' (' + esc(row[R.site]) + '), ' + dt(T, 'met.antarctica', 'Antarctica')],
    [dt(T, 'met.f_collected', 'Collected'), row[R.year] ? esc(row[R.year]) : '—'],
    [dt(T, 'met.f_original_mass', 'Original mass'), esc(fmtMass(row[R.mass], T.locale))],
  ];
  if (det.ll) facts.push([dt(T, 'met.f_find_position', 'Find position (approximate)'), esc(fmtLL(T, det.ll[0], det.ll[1])) + ' <span class="small">· ' + findNoteHtml(T) + '</span>' + earthLinks(T, det.ll)]);
  if (det.avail !== '') facts.push([dt(T, 'met.f_mass_available', 'Mass available at data retrieval'), esc(fmtMass(det.avail, T.locale))]);
  if (det.w) facts.push([dt(T, 'met.f_weathering', 'Weathering grade'), esc(det.w)]);
  if (det.f) facts.push([dt(T, 'met.f_fracturing', 'Fracturing grade'), esc(det.f)]);
  if (det.fa) facts.push([dt(T, 'met.f_fa', 'Fa (mol %)'), esc(det.fa)]);
  if (det.fs) facts.push([dt(T, 'met.f_fs', 'Fs (mol %)'), esc(det.fs)]);
  if (det.pair) facts.push([dt(T, 'met.f_pairing', 'Pairing (catalog)'), esc(det.pair)]);

  const nl = row[R.nl];
  const iu = nl ? issueUrl(D, nl, row[R.page]) : null;
  const pg = (D.pg || {})[sid];
  let rep, issueHtml = '';
  if (iu && iu.title) {
    const parts = [];
    if (iu.href) {
      issueHtml = originalRef(T, D, nl, row[R.page], row[R.match], pg, false);
      parts.push(esc(iu.title) + ': ' + originalRef(T, D, nl, row[R.page], row[R.match], pg, true) + ' ' + dt(T, 'met.original_at_nasa', '(original at NASA)'));
    }
    const anchor = Math.floor(nl / 10) + '-' + (nl % 10) + (det.key ? '-s-' + det.key : '');
    parts.push('<a href="../amn/site/index.html#' + esc(anchor) + '" data-i18n="met.same_issue">' + esc(T.t('met.same_issue', 'same issue on this site')) + '</a>');
    rep = parts.join(' · ');
  } else {
    rep = dt(T, 'met.no_issue', 'No newsletter issue is recorded for this specimen in the catalog.');
  }

  let hist = '';
  if (det.hist.length) {
    const trs = det.hist.map((h) => {
      const u = issueUrl(D, h[0], h[1]);
      if (!u.title) return '';
      const link = u.href ? '<a href="' + esc(u.href) + '" rel="noopener" target="_blank">' + esc(u.title) + '</a>' : esc(u.title);
      return '<tr><td>' + link + '</td><td>' + (h[1] || '—') + '</td><td>' + esc(h[2]) + '</td><td>' + esc(h[3]) + '</td></tr>';
    }).join('');
    if (trs) {
      hist = '<h2 data-i18n="met.as_printed">' + esc(T.t('met.as_printed', 'As printed in the newsletter')) + '</h2><p class="small" data-i18n="met.as_printed_note">' +
        esc(T.t('met.as_printed_note', 'Classification and mass as extracted from each issue’s sample table (OCR may contain errors; the original is authoritative). Changes between issues show reclassifications.')) + '</p>' +
        '<div class="tablewrap"><table class="plain"><thead><tr><th data-i18n="met.th_issue">' + esc(T.t('met.th_issue', 'Issue')) + '</th><th data-i18n="met.th_page">' + esc(T.t('met.th_page', 'Page')) + '</th><th data-i18n="met.th_class_printed">' + esc(T.t('met.th_class_printed', 'Classification as printed')) + '</th><th data-i18n="met.th_mass_g">' + esc(T.t('met.th_mass_g', 'Mass (g)')) + '</th></tr></thead><tbody>' +
        trs + '</tbody></table></div>';
    }
  }
  const photos = photosHtml(T, P, name, sid, iu && iu.title ? issueHtml : '');
  const html = '<h1>' + esc(name) + '</h1><p class="lead">' + esc(sub) + ' · ' + esc(T.tOrg(o, 'long')) + '</p>' + photos.html +
    '<h2 data-i18n="met.catalog_data">' + esc(T.t('met.catalog_data', 'Catalog data')) + '</h2><dl class="facts">' + facts.map((f) => '<dt>' + f[0] + '</dt><dd>' + f[1] + '</dd>').join('') + '</dl>' +
    '<h2 data-i18n="met.reported_in">' + esc(T.t('met.reported_in', 'Reported in')) + '</h2><p>' + rep + '</p>' + hist +
    '<p class="small" data-i18n="met.bottom_note">' + esc(T.t('met.bottom_note', 'Sample requests go through NASA JSC only. Catalog fields come from the NASA JSC Antarctic Meteorite Collection; positions on the map are approximate.')) + '</p>';
  return { html, name, sid, sub, origin: T.tOrg(o, 'long'), site: site.n, code: row[R.site], year: row[R.year], mass: fmtMass(row[R.mass], T.locale), image: photos.image, nasaPage: photos.page || null };
}

function applyDict(html, T) {
  if (T.lang === 'en') return html;
  html = html.replace(/(<(\w+)([^>]*\sdata-i18n="([^"]+)"[^>]*)>)([^<]*)(<\/\2>)/g, (m, open, tag, attrs, key, text, close) => {
    const v = T.lookup(key);
    return v === null ? m : open + esc(v) + close;
  });
  html = html.replace(/(<(\w+)([^>]*\sdata-i18n-html="([^"]+)"[^>]*)>)([\s\S]*?)(<\/\2>)/g, (m, open, tag, attrs, key, inner, close) => {
    const v = T.lookup(key);
    return v === null ? m : open + v + close;
  });
  html = html.replace(/<(\w+)([^>]*\sdata-i18n-attrs="([^"]+)"[^>]*)>/g, (m, tag, attrs, spec) => {
    let out = m;
    spec.split(';').forEach((pair) => {
      const i = pair.indexOf(':');
      if (i < 0) return;
      const attr = pair.slice(0, i).trim(), v = T.lookup(pair.slice(i + 1).trim());
      if (v === null) return;
      const re = new RegExp('(\\s' + attr + '=")[^"]*(")');
      if (re.test(out)) out = out.replace(re, (mm, a, b) => a + esc(v) + b);
    });
    return out;
  });
  return html;
}

function hreflangLinks(base) {
  return '<link rel="alternate" hreflang="en" href="' + base + '">\n' +
    '<link rel="alternate" hreflang="fr" href="' + base + '?lang=fr">\n' +
    '<link rel="alternate" hreflang="x-default" href="' + base + '">\n';
}

function setMeta(html, attr, key, value) {
  const re = new RegExp('<meta ' + attr + '="' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '" content="[^"]*">');
  const tag = '<meta ' + attr + '="' + key + '" content="' + esc(value) + '">';
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', tag + '\n</head>');
}

function headFor(html, T, lang, info) {
  const base = SITE + '/meteorite/' + info.sid;
  const canonical = lang === 'fr' ? base + '?lang=fr' : base;
  const collected = info.year ? T.t('seo.collected', ', collected {year}', { year: info.year }) : '';
  const title = T.t('seo.met_title', '{name} — {cls} — From Blue Ice', { name: info.name, cls: info.sub });
  const desc = T.t('seo.met_desc', '{name}: {cls}; {origin}. Found at {site} ({code}), Antarctica{collected}. Original mass {mass}. Catalog data with links to the original newsletter issue.',
    { name: info.name, cls: info.sub, origin: info.origin, site: info.site, code: info.code, collected, mass: info.mass });
  html = html.replace(/<html lang="[^"]*">/, '<html lang="' + lang + '">');
  html = html.replace(/<title>[\s\S]*?<\/title>/, '<title>' + esc(title) + '</title>');
  html = setMeta(html, 'name', 'description', desc);
  html = html.replace(/<meta name="robots" content="noindex">\n?/, '');
  const image = info.image || { url: SITE + '/og-image.jpg', type: 'image/jpeg', w: 1200, h: 630 };
  html = setMeta(html, 'property', 'og:title', title);
  html = setMeta(html, 'property', 'og:description', desc);
  html = setMeta(html, 'property', 'og:url', canonical);
  html = setMeta(html, 'property', 'og:type', 'article');
  html = setMeta(html, 'property', 'og:image', image.url);
  html = setMeta(html, 'property', 'og:image:type', image.type);
  html = setMeta(html, 'property', 'og:image:width', String(image.w));
  html = setMeta(html, 'property', 'og:image:height', String(image.h));
  if (info.image) html = setMeta(html, 'property', 'og:image:alt', image.alt);
  html = setMeta(html, 'property', 'og:locale', lang === 'fr' ? 'fr_FR' : 'en_US');
  html = setMeta(html, 'name', 'twitter:card', info.image ? 'summary' : 'summary_large_image');
  html = setMeta(html, 'name', 'twitter:title', title);
  html = setMeta(html, 'name', 'twitter:description', desc);
  html = setMeta(html, 'name', 'twitter:image', image.url);
  if (info.image) html = setMeta(html, 'name', 'twitter:image:alt', image.alt);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Thing',
    name: info.name,
    alternateName: info.sid,
    description: desc,
    url: base,
    image: image.url,
  };
  if (info.nasaPage) ld.sameAs = [info.nasaPage];
  const ldJson = JSON.stringify(ld).replace(/</g, '\\u003c');
  const links = '<link rel="canonical" href="' + canonical + '">\n' + hreflangLinks(base) +
    '<script type="application/ld+json">' + ldJson + '</script>\n';
  html = html.replace('</head>', links + '</head>');
  return html;
}

function replaceMain(html, inner) {
  return html.replace(/(<main class="about-main" id="met">)[\s\S]*?(<\/main>)/, (m, a, b) => a + inner + b);
}

function readId(url, params) {
  let raw = url.searchParams.get('id') || '';
  let fromPath = false;
  if (!raw) {
    let seg = params.id;
    if (Array.isArray(seg)) seg = seg.join('/');
    seg = seg || '';
    if (seg && !/^index(\.html)?$/i.test(seg)) { raw = seg; fromPath = true; }
  }
  try { raw = decodeURIComponent(raw); } catch (e) { /* keep */ }
  if (fromPath) raw = raw.replace(/\.html$/i, '');
  return { id: raw.toUpperCase().replace(/[^A-Z0-9]/g, ''), given: raw, extra: Array.isArray(params.id) && params.id.length > 1 };
}

function htmlResponse(html, status, lang, head) {
  return new Response(head ? null : html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': status === 200 ? 'public, max-age=300' : 'no-store',
      'Content-Language': lang,
      'X-Robots-Tag': status === 404 ? 'noindex' : 'all',
    },
  });
}

export async function onRequest(context) {
  const { request, env, params } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);
  const url = new URL(request.url);
  const langParam = (url.searchParams.get('lang') || '').toLowerCase();
  const lang = LANGS.includes(langParam) ? langParam : 'en';
  const isHead = request.method === 'HEAD';

  let shell;
  try {
    shell = await asset(env, '/meteorite/');
  } catch (e) {
    return env.ASSETS.fetch(request);
  }
  const [en, dict] = await Promise.all([
    asset(env, '/i18n/en.json').catch(() => ({})),
    lang === 'en' ? Promise.resolve(null) : asset(env, '/i18n/' + lang + '.json').catch(() => ({})),
  ]);
  const T = translator(dict || en, en, lang);
  const { id, given, extra } = readId(url, params);

  const finish = (html, status) => {
    html = applyDict(html, T);
    if (lang !== 'en') html = html.replace(/<html lang="[^"]*">/, '<html lang="' + lang + '">');
    return htmlResponse(html, status, lang, isHead);
  };

  if (!id && !extra) return finish(shell, 200);

  const notFound = (shown) => {
    const msg = esc(T.t('met.not_found', 'No meteorite named “{id}” in the catalog snapshot.', { id: shown }));
    let html = replaceMain(shell, '<h1 data-i18n="met.title">' + esc(T.t('met.title', 'Meteorite')) + '</h1><p id="met-status" role="status">' + msg + '</p>');
    html = html.replace(/<title>[\s\S]*?<\/title>/, '<title>' + esc(T.t('seo.not_found_title', 'Meteorite not found — From Blue Ice')) + '</title>');
    if (!/<meta name="robots"/.test(html)) html = html.replace('</head>', '<meta name="robots" content="noindex">\n</head>');
    return finish(html, 404);
  };
  if (extra || !id) return notFound(given);

  const D = await asset(env, '/data.json');
  const row = D.rows.find((r) => r[R.name].replace(/ /g, '').toUpperCase() === id);
  if (!row) return notFound(id);

  const [shard, P] = await Promise.all([
    asset(env, '/meteorite-data/' + encodeURIComponent(row[R.site]) + '.json').catch(() => ({})),
    asset(env, '/photos/photos.json').catch(() => ({ items: {}, credits: {} })),
  ]);
  const key = shard[id] ? id : Object.keys(shard).find((k) => k.toUpperCase() === id);
  const d = (key && shard[key]) || [];
  const det = { w: d[0] || '', f: d[1] || '', fa: d[2] || '', fs: d[3] || '', pair: d[4] || '', avail: d[5] === undefined ? '' : d[5], key: d[7] || '', hist: d[8] || [], ll: d[9] || null };
  const body = renderBody(T, D, row, det, P);
  let html = replaceMain(shell, body.html);
  html = headFor(html, T, lang, body);
  return finish(html, 200);
}
