from guanyan_ai import prepare,options,analyse
import random,json
from pathlib import Path
w=Path(__file__).parent
qs=json.loads((w/'drills.json').read_text(encoding='utf8'))
errors=[];compared=0;count=0;finished=0
for j,line in enumerate((w/'recorded.jsonl').read_text(encoding='utf8').splitlines()):
 row=json.loads(line);q=row['payload']
 try:
  g=prepare(q)[0](random.Random(q['seed']))
  assert options(q)['options']
  count+=1
  if 'expect' in row:
   orig=qs[row['expect']]
   ref=prepare(orig)[0](random.Random(q['seed']))
   assert g.encode()==ref.encode(),('mismatch',j)
   compared+=1
  elif finished<40:
   assert analyse(q)['top'] in options(q)['options']
   finished+=1
 except Exception as e:errors.append((j,str(e),q['out'],q['top']))
print('logs',count,'inputs matched',compared,'finished player selections',finished,'errors',len(errors),errors[:5])
assert not errors
