from http.server import SimpleHTTPRequestHandler,HTTPServer
from pathlib import Path
import json
from engine import execute
ROOT=Path(__file__).resolve().parents[1]/'dist'
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
 def log_message(self,*args):pass
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  self.send_header('X-Content-Type-Options','nosniff')
  super().end_headers()
 def send_json(self,status,value):
  data=json.dumps(value).encode();self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
 def do_POST(self):
  if self.path not in ('/api/nli-critique','/api/research-agent'):return self.send_json(404,{'error':'Not found'})
  if self.headers.get('Host') not in ('127.0.0.1:4192','localhost:4192') or self.headers.get('Origin') not in ('http://127.0.0.1:4192','http://localhost:4192'):return self.send_json(403,{'error':'Local origin required'})
  try:
   n=int(self.headers.get('Content-Length','0'))
   if not 1<=n<=40000:raise ValueError()
   x=json.loads(self.rfile.read(n))
   if x.get('consent') is not True:raise ValueError()
   if self.path=='/api/research-agent':
    if x.get('mode') not in ('live','snapshot'):raise ValueError()
    return self.send_json(200,execute(x.get('brief'),x['mode']))
   if not all(isinstance(x.get(k),str) and 1<=len(x[k].strip())<=1000 for k in ('premise','hypothesis')):raise ValueError()
   from nli import compare
   return self.send_json(200,compare(x['premise'],x['hypothesis']))
  except ValueError:return self.send_json(400,{'error':'Invalid input or consent'})
  except Exception:return self.send_json(503,{'error':'Runtime unavailable'})
if __name__=='__main__':HTTPServer(('127.0.0.1',4192),Handler).serve_forever()
