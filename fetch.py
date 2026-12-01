import json, urllib.parse, csv, time, sys, subprocess

B = "https://curator.jsc.nasa.gov/rest/antmetapi/samples"

def get(p, attempts=12):
    url = B + p
    err = None
    for i in range(attempts):
        try:
            r = subprocess.run(
                [
                    "curl", "-fsS", "--http1.1",
                    "--retry", "0",
                    "--max-time", "120",
                    "-H", "Accept: application/json",
                    url,
                ],
                capture_output=True, text=True, timeout=130,
            )
            if r.returncode == 0 and r.stdout:
                return json.loads(r.stdout)
            err = RuntimeError(r.stderr.strip() or f"curl exit {r.returncode}")
        except Exception as e:
            err = e
        wait = min(45, 2 * (i + 1) + (i // 3) * 5)
        print(f"retry {i+1}/{attempts} {p}: {err}; sleep {wait}s", file=sys.stderr, flush=True)
        time.sleep(wait)
    raise err

def write_catalog(recs):
    json.dump(recs, open("antmet_raw.json", "w"))
    cols = ["SAMPLEID","SAMPLENUMBER","SITECODE","CLASSIFICATION","CLASS1NAME","CLASS2NAME","YEAR","WEATHERING","FRACTURING","FA","FS","PAIR","ORIGINALMASS","WEIGHTAVAILABLE","NEWSLETTER","ATSMITHSONIAN"]
    with open("antmet_clean.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow([c.lower() for c in cols])
        for r in recs:
            w.writerow([str(r.get(c, "") if r.get(c) is not None else "").strip() for c in cols])
    try:
        import siteutil
        from datetime import date
        meta = siteutil.load_meta()
        meta["data_updated"] = date.today().isoformat()
        siteutil.save_meta(meta)
    except Exception as e:
        print("site_meta stamp failed:", e, file=sys.stderr)
    print("wrote antmet_raw.json and antmet_clean.csv", flush=True)

sites = get("/listcollectionsites")
json.dump(sites, open("sites_raw.json", "w"), indent=1)
print("sites", len(sites), flush=True)
recs = []
seen = set()
for s in sites:
    code = s["SITECODE"].strip()
    d = get("/samplesbycollectionsite/" + urllib.parse.quote(code))
    for r in d:
        r["SITECODE"] = code
        if r["SAMPLEID"] not in seen:
            seen.add(r["SAMPLEID"])
            recs.append(r)
    print(f"  {code}: {len(d)} (total unique {len(recs)})", flush=True)
    time.sleep(0.3)

# Persist site-based catalog before the year cross-check, so a later TLS
# failure cannot discard a completed fetch.
write_catalog(recs)

print("starting year cross-check", flush=True)
time.sleep(2)
try:
    yrs = get("/listcollectionyears")
    ids = set()
    for y in yrs:
        for r in get("/samplesbycollectionyear/%d" % y["YEAR"]):
            ids.add(r["SAMPLEID"])
        print(f"  year {y['YEAR']}: running unique {len(ids)}", flush=True)
        time.sleep(0.3)
    print("by site", len(recs), "by year", len(ids), "missing", len(ids - seen), flush=True)
except Exception as e:
    print("year cross-check failed (site catalog already written):", e, file=sys.stderr, flush=True)
    sys.exit(0)
