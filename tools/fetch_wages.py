"""Downloads 25th percentile wages for each state from the BLS public API.
Usage: python3 tools/fetch_wages.py OUT_FILE   (build_data.py expects RAW_DIR/bls/states.json)
BLS allows 25 requests a day without a key. This uses 23."""
import json
import sys
import time
import urllib.request

API = 'https://api.bls.gov/publicAPI/v1/timeseries/data/'
BATCH = 25
SOCS = ['151232', '292052', '319092', '472111', '413021', '292072', '435031', '319097', '232011', '499021', '211093']
FIPS = ('01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 '
        '40 41 42 44 45 46 47 48 49 50 51 53 54 55 56').split()


def series_ids():
    """National 25th percentile and median for two careers, then the 25th percentile for every career and state."""
    national = [f'OEUN0000000000000{soc}{kind}' for soc in ('211093', '499021') for kind in ('12', '13')]
    return national + [f'OEUS{state}00000000000{soc}12' for soc in SOCS for state in FIPS]


def fetch(ids):
    request = urllib.request.Request(API, json.dumps({'seriesid': ids}).encode(), {'Content-Type': 'application/json'})
    with urllib.request.urlopen(request, timeout=60) as response:
        reply = json.load(response)
    if reply['status'] != 'REQUEST_SUCCEEDED':
        sys.exit(f"BLS refused the request, so nothing was saved: {reply['message']}")
    return {s['seriesID']: s['data'][0] if s['data'] else None for s in reply['Results']['series']}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    ids, wages = series_ids(), {}
    for start in range(0, len(ids), BATCH):
        wages.update(fetch(ids[start:start + BATCH]))
        time.sleep(.5)
    missing = [i for i in ids if not wages.get(i) or wages[i]['value'] == '-']
    with open(sys.argv[1], 'w', encoding='utf-8') as out:
        json.dump(wages, out)
    print(f'{len(ids)} requested, {len(wages)} saved, missing: {missing or "none"}')


if __name__ == '__main__':
    main()
