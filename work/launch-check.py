"""Execute with Guanyan/app/runtime/python.exe -B -X utf8 work/launch-check.py."""
import bridge,threading,sys,http.client,json,guanyan_ai,os
from contextlib import closing
bridge.ai=guanyan_ai
server_cls=getattr(bridge,'LocalServer',bridge.ThreadingHTTPServer)
with server_cls(('127.0.0.1',0),bridge.Bridge) as server:
 bridge.PORT=server.server_address[1]
 bridge.HOST=f'127.0.0.1:{bridge.PORT}'
 bridge.URL='http://'+bridge.HOST
 requests=[]
 bridge.webbrowser.open=requests.append
 t=threading.Thread(target=server.serve_forever,args=(.1,),daemon=True)
 t.start()
 def get_status():
  with closing(http.client.HTTPConnection('127.0.0.1',bridge.PORT,timeout=3)) as c:
   c.request('GET','/api/status')
   res=c.getresponse()
   assert res.status==200 and json.loads(res.read())['ready']
 def unexpected(*a):
  raise AssertionError('Second launch created a second listener')
 server_cls.serve_forever=unexpected
 try:
  get_status()
  sys.argv[:]=['bridge.py','--open']
  for k in range(3):
   bridge.main()
   get_status()
  assert requests==[bridge.URL+'/']*3,requests
  print('Duplicate launch opens existing server OK')
 finally:
  server.shutdown()
  t.join()
