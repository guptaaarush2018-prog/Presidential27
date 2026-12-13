import json,urllib.request,sys,time
socs=['151232','292052','319092','472111','413021','292072','435031','319097','232011','499021','211093']
fips='01 02 04 05 06 08 09 10 11 12 13 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33 34 35 36 37 38 39 40 41 42 44 45 46 47 48 49 50 51 53 54 55 56'.split()
ids=['OEUS%s00000000000%s12'%(f,s) for s in socs for f in fips]
ids=['OEUN0000000000000%s%s'%(s,d) for s in ['211093','499021'] for d in ('12','13')]+ids
out={};msgs=[]
for i in range(0,len(ids),25):
    r=urllib.request.Request('https://api.bls.gov/publicAPI/v1/timeseries/data/',json.dumps({'seriesid':ids[i:i+25]}).encode(),{'Content-Type':'application/json'})
    d=json.load(urllib.request.urlopen(r,timeout=60))
    if d['status']!='REQUEST_SUCCEEDED': print('FAIL',i,d['message']);break
    for s in d['Results']['series']: out[s['seriesID']]=s['data'][0] if s['data'] else None
    time.sleep(.5)
json.dump(out,open(sys.argv[1],'w'))
print(len(ids),len(out),'missing',[k for k,v in out.items() if not v or v['value']=='-'])
