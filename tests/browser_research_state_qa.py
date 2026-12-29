"""Local Chromium race regression. Mocked API transport, no external provider contacted."""
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import json,mimetypes,os
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
def ck(name,p):assert p,name;checks.append(name)
def route(r):
 u=urlparse(r.request.url)
 if u.path=='/api/research-agent':
  pending.append(r);return
 f=D/(u.path.lstrip('/') or 'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  pending=[];c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);c.route('**/*',route)
  page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://localhost:4178/');page.get_by_role('button',name='Method & evidence').click();page.get_by_role('button',name='Research Agent').click();agent=page.get_by_role('main',name='Research Agent')
  agent.get_by_role('button',name='Run live public research').click();page.get_by_text('CURRENT REQUEST IN PROGRESS',exact=True).wait_for()
  ck(f'{w} saved run disabled while live request pending',not agent.get_by_role('button',name='Run saved source discovery').is_enabled())
  agent.get_by_role('textbox',name='Research objective').fill('Public architecture references for API validation')
  agent.get_by_role('button',name='Run saved source discovery').click()
  agent.get_by_text('Saved public source metadata',exact=True).wait_for()
  if pending:
   try:pending[0].fulfill(status=200,content_type='application/json',body=json.dumps({'sources':[{'id':'stale','name':'stale source','license':'MIT','disposition':'candidate'}],'selected':['stale'],'queries':[],'state':'live public metadata'}))
   except:pass
  page.wait_for_timeout(100)
  ck(f'{w} stale live result never overwrites changed objective and saved results',agent.get_by_text('Saved public source metadata',exact=True).is_visible() and not agent.get_by_text('stale source',exact=True).count())
  agent.get_by_role('button',name='Run live public research').click();page.get_by_text('CURRENT REQUEST IN PROGRESS',exact=True).wait_for()
  page.wait_for_timeout(80);assert len(pending)>=1
  pending[-1].fulfill(status=200,content_type='application/json',body=json.dumps({'sources':[],'selected':[],'queries':[{'provider':'GitHub','topic':'public research','status':'unavailable','count':0}],'state':'providers unavailable','trace':[]}))
  agent.get_by_text('LIVE PROVIDERS UNAVAILABLE',exact=True).wait_for()
  ck(f'{w} explicit unavailable, absent source claims',agent.get_by_text('All live providers were unavailable for this request. No current evidence was discovered.',exact=True).is_visible())
  ck(f'{w} no page errors or overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'browser-research-state-qa.json').write_text(json.dumps({'checks':checks,'passed':len(checks),'scope':'Mocked local browser research-state race and unavailable provider handling'},indent=2));print(len(checks))
