from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import mimetypes,json
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
def ck(n,c):assert c,n;checks.append(n)
def fixture(r):
 u=urlparse(r.request.url)
 if u.path=='/api/project-memory':
  body=r.request.post_data_json;actions.append(body['action']);act=body['action']
  if act=='status':result={'configured':connected}
  elif act=='login':result={'accessToken':'synthetic-browser-token'}
  elif act=='list':result={'rows':[{'id':'12345678-1234-4234-8234-123456789abc','title':'Fictional test','created_at':'2026-12-28T00:00:00Z'}]}
  elif act=='save':
   assert body['consent'] is True and body['archive']['format']=='briefready-scope-archive-v1'
   assert r.request.headers['authorization']=='Bearer synthetic-browser-token'
   result={'rows':[{'id':'mock-archive'}]}
  elif act=='revisions':result={'rows':[{'id':'mock-archive','created_at':'2026-12-28T00:00:00Z'}]}
  else:raise RuntimeError('Unexpected action '+act)
  r.fulfill(status=200,content_type='application/json',body=json.dumps(result));return
 f=D/(u.path.lstrip('/')or'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0]or'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  for connected in [False,True]:
   actions=[];c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);c.route('**/*',fixture);page=c.new_page();page.set_default_timeout(7000)
   page.goto('http://localhost:4178');page.get_by_role('button',name='Run fictional clinic demo').click();page.get_by_role('button',name='Method & evidence').click();root=page.locator('details.dd-shell');root.locator('summary').first.click();root.get_by_role('button',name='Handoff & pilot').click();mem=root.locator('.dd-cloud');mem.locator('summary').click()
   ck(f'{w} {connected} no automatic network sync',actions==[])
   mem.get_by_role('button',name='Check cloud configuration').click()
   if not connected:
    mem.get_by_text('Cloud memory is not connected on this build.',exact=False).wait_for();ck(f'{w} clear disabled state',True)
   else:
    mem.get_by_role('textbox',name='Account email').fill('fictional@example.invalid');mem.locator('input[type=password]').fill('not-a-real-password');mem.get_by_role('button',name='Sign in to Supabase').click()
    mem.get_by_label('My projects').select_option('12345678-1234-4234-8234-123456789abc')
    page.once('dialog',lambda d:d.dismiss());mem.get_by_role('button',name='Save archive to cloud').click();ck(f'{w} cancel uploads nothing','save' not in actions)
    page.once('dialog',lambda d:d.accept());mem.get_by_role('button',name='Save archive to cloud').click();mem.get_by_text('Archive 12/28',exact=False).wait_for();ck(f'{w} explicit mock save','save' in actions and 'revisions' in actions)
    mem.get_by_role('button',name='Sign out of cloud memory').click();ck(f'{w} local logout removes save control',mem.get_by_role('button',name='Save archive to cloud').count()==0)
   c.close()
 b.close()
(O/'cloud-memory-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Mock fixture only; no live Supabase connection or database authorization test.'},indent=2));print(len(checks))
