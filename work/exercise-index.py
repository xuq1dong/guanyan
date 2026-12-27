"""Index earlier decision points by visible conditions only. No ranking or future action."""
from pathlib import Path
import json
from guanyan_ai import options
w=Path(__file__).parent
bank=json.loads((w/'drills.json').read_text(encoding='utf8'))
rows=[];forced=0
def add(i,t,q,moves):
 global forced
 if len(moves)<2:
  forced+=1;return
 assert all(isinstance(m[0],int) for m in moves)
 # id, number of public actions, acting hand size, last active seat or zero if leading,
 # has a bomb available, opponent down to one, number of official alternatives
 rows.append([i,t,q['n'][0],q['owner'] if q['top'] else 0,int(any(m[0]>=8 for m in moves)),int(q['n'][1]==1 or q['n'][3]==1),len(moves)])
for line in (w/'replay-states.jsonl').read_text(encoding='utf8').splitlines():
 r=json.loads(line);q=r['x']
 add(r['i'],r['t'],q,options(q)['options'])
for q in bank:add(q['i'],-1,q,q['options'])
print('active',len(rows),'skipped forced',forced,'largest',max(x[-1] for x in rows))
assert len(rows)+forced==3843
(w/'turns.json').write_text(json.dumps(rows,separators=(',',':')),encoding='utf8')
