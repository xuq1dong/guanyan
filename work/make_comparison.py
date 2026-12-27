import json,subprocess,statistics
from stats import D,read,summary
validation=json.loads((D/'validation.json').read_text(encoding='utf8'))
stats=json.loads((D/'stats.json').read_text(encoding='utf8'))
stats['holdout']=json.loads((D/'holdout_stats.json').read_text(encoding='utf8'))
stats['snapshot']=json.loads((D/'snapshot-stats.json').read_text(encoding='utf8'))
stats['checked']=json.loads((D/'crosscheck-summary.json').read_text(encoding='utf8'))
assert stats['checked']['done']==200 and not stats['checked']['issues']
rr=[json.loads(line) for line in (D/'holdout.jsonl').read_text(encoding='utf8').splitlines()]
pp=[json.loads(line) for line in (D/'snapshot-check.jsonl').read_text(encoding='utf8').splitlines()]
assert len(rr)==len(pp)==400
assert all(a['i']==b['i'] and a['actions'][2]==b['net'] for a,b in zip(rr,pp))
for source in ['all','rule','network']:
 useful=[b for a,b in zip(rr,pp) if a['spread'] and (source=='all' or a['src']==source)]
 stats['snapshot'][source]['usable']=[sum(b['loss'][j]==0 for b in useful) for j in range(3)]
a=read('end');b=read('paired');c=read('full')
audit=json.loads((D/'paired-results.json').read_text(encoding='utf8'))
stats['candidates']=json.loads((D/'candidate-results.json').read_text(encoding='utf8'))['counts']
stats['opening']=json.loads((D/'opening-results.json').read_text(encoding='utf8'))
checks=[json.loads(line) for line in (D/'opening-check.jsonl').read_text(encoding='utf8').splitlines()]
assert sorted(q['i'] for q in checks)==list(range(72))
for x in checks:b[x['i']]['check']=x
stats['wide']=json.loads((D/'wide-audit.json').read_text(encoding='utf8'))
stats['independent']=json.loads((D/'independent-results.json').read_text(encoding='utf8'))
wide=sorted([json.loads(l) for i in range(2) for l in (D/f'wide{i}.jsonl').read_text().splitlines()],key=lambda r:r['i'])
assert len(wide)==len(b)==72
for x,q in zip(wide,b):
 assert q['i']==x['i'] and q['ours']==x['chosen'][0]
 q['wide']=x
assert len(a)==200 and len(b)==audit['summary']['n']==72 and len(c)==24
assert all(x['seed']==y['seed'] and x['hands']==y['hands'] for x,y in zip(b,c))
assert all(x['amount']==500 for x in b) and all(x['amount']==100 for x in c)
assert audit['summary']==summary(b) and audit['low']==summary(c)
stats.update(full=audit['summary'],low=audit['low'],high=audit['high'],fresh=audit['fresh'],delta=audit['delta'],audit=audit,time={agent:statistics.median(v[agent+'_ms'] for v in validation['latency']['end']) for agent in ['rl','gy']},mask=validation['changed'],actions=validation['actions']+audit['actions'])
script="""
const E=require('./core.cjs'),fs=require('fs');
const ai=fs.readFileSync('./ai.js','utf8').replace('/*DRILLS*/',()=>fs.readFileSync('./drills.json','utf8'));
const get=new Function('E','clone',ai+'\\nreturn drills.map(d=>{const p=drillPos(d.i);return {decl:p.decl,table:p.table}})');
console.log(JSON.stringify(get(E,structuredClone)));
"""
metadata=json.loads(subprocess.check_output(['node','-e',script],cwd=D,encoding='utf8'))
for q,x in zip(a,metadata):
 assert sorted(x['table'])==(q['view']['top'][2] if q['view']['top'] else [])
 q.update(x)
for q in b+c: assert q['view']['top'] is None
for q in a+b+c:q['seed']=str(q['seed'])
data=json.dumps(dict(stats=stats,end=a,full=b,extra=c),separators=(',',':'),ensure_ascii=False)
assert '</script' not in data.lower()
text=(D/'comparison.html').read_text(encoding='utf8').replace('/*DATA*/',data).replace('/*TRAINLINK*/',(D/'decision.js').read_text(encoding='utf8'))
(D.parent/'outputs'/'掼研-同牌换边对比.html').write_text(text,encoding='utf8')
print('Comparison report created', len(text))
