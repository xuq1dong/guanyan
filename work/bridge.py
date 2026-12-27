"""HTTP entry point for the local Guanyan training board. No static file server."""
import json, sys, os, webbrowser, http.client, socket
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
ROOT=Path(__file__).resolve().parent
PORT=18765
HOST=f'127.0.0.1:{PORT}'
URL='http://'+HOST
class LocalServer(ThreadingHTTPServer):
 # Windows SO_REUSEADDR can let a second process bind the live loopback socket.
 allow_reuse_address=os.name!='nt'
 allow_reuse_port=False
 def server_bind(self):
  if os.name=='nt':self.socket.setsockopt(socket.SOL_SOCKET,socket.SO_EXCLUSIVEADDRUSE,1)
  super().server_bind()

class Bridge(BaseHTTPRequestHandler):
 server_version='Guanyan/2'
 def setup(self):
  super().setup()
  self.connection.settimeout(15)
 def reply(self,status,data):
  html=type(data) is bytes
  if not html:data=json.dumps(data,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
  self.send_response(status)
  self.send_header('Content-Type',('text/html' if html else 'application/json')+'; charset=utf-8')
  self.send_header('Content-Length',str(len(data)))
  self.send_header('Cache-Control','no-store')
  self.send_header('X-Content-Type-Options','nosniff')
  self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; worker-src blob:; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  self.end_headers()
  try:self.wfile.write(data)
  except (BrokenPipeError,ConnectionError):pass
 def do_GET(self):
  if self.headers.get('Host')!=HOST:return self.reply(403,{})
  path=self.path.split('?')[0]
  if path=='/':return self.reply(200,(ROOT/'ai_index.html').read_bytes())
  if path=='/api/status':return self.reply(200,dict(app='guanyan',ready=ai is not None,model='guandan-medium',version='1.16.2'))
  if path=='/favicon.ico':return self.reply(204,b'')
  self.reply(404,{})
 def do_POST(self):
  if self.headers.get('Host')!=HOST or self.headers.get('Origin')!=URL or self.headers.get('X-Guanyan')!='1':
   return self.reply(403,{})
  if self.path not in ('/api/analyze','/api/review','/api/options','/api/study'):return self.reply(404,{})
  if self.headers.get_content_type()!='application/json':return self.reply(415,{})
  try:
   n=int(self.headers.get('Content-Length','0'))
   if not 0<n<=80000:return self.reply(413,{})
   request=json.loads(self.rfile.read(n))
   if self.path=='/api/review':
    i=request.get('i')
    if type(i) is not int or not 0<=i<200:return self.reply(422,{})
    hands=json.loads((ROOT/'review.json').read_text(encoding='utf8'))
    return self.reply(200,dict(h=hands[i]))
   if ai is None:return self.reply(503,dict(error='本机模型加载失败'))
   if self.path=='/api/study':
    import distribution
    lock=distribution.STUDY_LOCK
    if not lock.acquire(blocking=False):return self.reply(503,dict(error='另一个分牌对照还在运行，请稍后重试'))
    try:response=distribution.live(request)
    finally:lock.release()
    return self.reply(200,response)
   if not ai.LOCK.acquire(timeout=8):return self.reply(503,dict(error='模型正忙，请稍后重试'))
   try:response=ai.options(request) if self.path=='/api/options' else ai.analyse(request)
   finally:ai.LOCK.release()
  except ValueError as ex:
   msg=str(ex)
   return self.reply(422,dict(error=msg if any('\u4e00'<=s<='\u9fff' for s in msg) else '模型未能识别牌局'))
  except Exception:
   return self.reply(422,dict(error='模型未能解析牌局'))
  self.reply(200,response)
 def log_message(self,*a):pass

def main():
 global ai
 launch='--open' in sys.argv
 try:server=LocalServer(('127.0.0.1',PORT),Bridge)
 except OSError:
  try:
   con=http.client.HTTPConnection('127.0.0.1',PORT,timeout=10)
   try:
    con.request('GET','/api/status')
    if json.loads(con.getresponse().read(1024))['app']=='guanyan':
     if launch:webbrowser.open(URL+'/')
     return
   finally:con.close()
  except Exception:pass
  raise SystemExit('Port 18765 is already in use.')
 try:import guanyan_ai as ai
 except Exception as exc:
  ai=None
  print('Model startup failed:',repr(exc),flush=True)
 print('Guanyan  '+URL+'/   |   guandan-rl '+('ready' if ai else 'offline')+'   |   Ctrl+C to stop',flush=True)
 if launch:webbrowser.open(URL+'/')
 with server:
  try:server.serve_forever()
  except KeyboardInterrupt:pass
if __name__=='__main__':main()
