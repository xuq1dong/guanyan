"""Paired starting hands with the GUI default of 500 simulations per candidate.
The first 24 deals also have an earlier 100-simulation baseline. See compare.py.
"""
import os,subprocess,sys
from pathlib import Path
w=Path(__file__).resolve().parent
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
if len(sys.argv)>1:
 from compare import batch,rl,ipc
 i=int(sys.argv[1])
 try:
  rl.endgame['threads']=2
  batch('paired'+str(i),i,72,4,500,108,108,True,False)
 finally:
  ipc.stdin.close();ipc.wait()
else:
 jobs=[subprocess.Popen([sys.executable,'-X','utf8',str(Path(__file__).resolve()),str(i)],creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0)) for i in range(4)]
 assert [p.wait() for p in jobs]==[0]*4
 print('Paired matches complete',flush=True)
