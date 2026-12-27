"""Replay complete test matches with guandan-rl. No saved user data is read."""
import subprocess,json,random
from pathlib import Path
import guanyan_ai as ai
w=Path(__file__).resolve().parent
def verify(row):
 first=row['steps'][0]['entry'][0]
 start=row['steps'][0]['req']
 L=start['L']
 game=ai.core.Game(1)
 game.set_view([L,L],(start['bank']+first)%2,L,row['initial'],first)
 count=0
 for turn in row['steps']:
  p,*m=turn['entry']
  assert game.phase==1 and p==game.current
  req=turn['req']
  assert req['h']==[sorted(game.hand(p)),[],[],[]]
  build,mode=ai.prepare(req)
  sample=build(random.Random(req['seed']))
  assert sorted(sample.hand(sample.current))==sorted(game.hand(p))
  assert ai.move(sample.last_move())==ai.move(game.last_move())
  ai.play(game,m)
  count+=1
 order,win,gain,*_=game.last_result()
 out=row['end']
 assert gain*(1 if win==0 else -1)==out['score'],(gain,win,out)
 assert list(order[:len(out['order'])])==out['order']
 return count
if __name__=='__main__':
 p=subprocess.Popen(['node',str(w/'match-audit.cjs'),'--stream'],stdout=subprocess.PIPE,text=True,encoding='utf8')
 games=moves=0
 try:
  for line in p.stdout:
   moves+=verify(json.loads(line));games+=1
  assert p.wait()==0 and games==52
 finally:
  if p.poll() is None:p.kill()
 print('guandan-rl cross-check',games,'games,',moves,'moves')
