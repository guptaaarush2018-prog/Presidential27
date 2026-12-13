"""Builds data/data.json from raw downloads.
Usage: python3 tools/build_data.py RAW_DIR   (RAW_DIR holds bls/, onet/ and gpt/ downloads)"""
import csv, json, sys, os
raw = sys.argv[1]
CSR = '43-4051.00'
CAREERS = ['15-1232.00','29-2052.00','31-9092.00','47-2111.00','41-3021.00','29-2072.00',
           '43-5031.00','31-9097.00','23-2011.00','49-9021.00','21-1093.00']
STATES = dict(zip('01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56'.split(),
 'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming'.split('|')))
rd = lambda p, d=',': csv.DictReader(open(os.path.join(raw, p), encoding='utf-8-sig'), delimiter=d)

wages = {}
for s in json.load(open(os.path.join(raw, 'bls/nat.json')))['Results']['series']:
    if s['data']: wages[s['seriesID']] = s['data'][0]
wages.update(json.load(open(os.path.join(raw, 'bls/states.json'))))
def wage(sid):
    w = wages.get(sid)
    assert w and w['year'] == '2025', sid
    return int(w['value'])

skills = {c: {} for c in CAREERS + [CSR]}
for f in ('onet/essential_skills.csv', 'onet/transferable_skills.csv'):
    for r in rd(f):
        c = r['O*NET-SOC Code']
        if c in skills:
            skills[c].setdefault(r['Element Name'], {})[r['Scale ID']] = float(r['Data Value'])
zones = {r['O*NET-SOC Code']: int(r['Job Zone']) for r in rd('onet/job_zones.csv')}
tasks, titles = {c: [] for c in skills}, {}
for r in rd('onet/task_statements.csv'):
    c = r['O*NET-SOC Code']
    if c in tasks:
        titles[c] = r['Title']
        tasks[c].append((r['Task ID'], r['Task'], r['Task Type']))
label = {str(int(float(r['Task ID']))): r['human_labels'] for r in rd('gpt/full_labelset.tsv', '\t') if r['O*NET-SOC Code'] == CSR}
expo = {r['O*NET-SOC Code']: round(float(r['human_rating_beta']), 2) for r in rd('gpt/occ_level.csv')}

out = {'wageYear': 'May 2025', 'states': list(STATES.values()),
 'csr': {'skills': {k: v['LV'] for k, v in skills[CSR].items()}, 'exposure': expo[CSR],
         'tasks': [{'t': t, 'label': label[i]} for i, t, k in tasks[CSR] if i in label]},
 'careers': []}
for c in CAREERS:
    soc = c[:7].replace('-', '')
    out['careers'].append({'code': c, 'title': titles[c], 'zone': zones.get(c), 'exposure': expo.get(c),
      'median': wage(f'OEUN0000000000000{soc}13'),
      'startPay': {'United States': wage(f'OEUN0000000000000{soc}12'),
                   **{n: wage(f'OEUS{f}00000000000{soc}12') for f, n in STATES.items()}},
      'skills': {k: [v['IM'], v['LV']] for k, v in skills[c].items() if v.get('IM', 0) >= 3},
      'tasks': [t for _, t, k in tasks[c] if k == 'Core']})
json.dump(out, open('data/data.json', 'w'), separators=(',', ':'))
for c in out['careers']: print(c['code'], c['title'], 'zone', c['zone'], 'exp', c['exposure'], c['startPay']['United States'], c['median'], min(c['startPay'].values()), len(c['tasks']), len(c['skills']))
print('CSR', expo[CSR], [(t['label']) for t in out['csr']['tasks']], out['csr']['skills'])
