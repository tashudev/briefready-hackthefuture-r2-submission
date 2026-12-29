from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import mimetypes,json
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
def ck(n,c):assert c,n;checks.append(n)
def route(r):
 u=urlparse(r.request.url);f=D/(u.path.lstrip('/')or'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0]or'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600,accept_downloads=True);c.route('**/*',route);page=c.new_page();page.set_default_timeout(7000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://localhost:4178/');page.get_by_role('button',name='Method & evidence').click()
  root=page.get_by_role('region',name='Proof Arena')
  ck(f'{w} no fake precomputed score',root.get_by_text('Awaiting a challenge',exact=True).is_visible())
  root.get_by_role('button',name='Run judge challenge').click()
  ck(f'{w} actual reproducible scorecard','/30' in root.inner_text() and '30/30' in root.inner_text())
  ck(f'{w} actual conditional evidence and forged quote rejected','Rejected' in root.inner_text() and 'Human review required.' in root.inner_text())
  page.evaluate('scrollTo(0,0)');page.screenshot(path=str(O/f'Proof-Arena-{w}.png'),full_page=False)
  root.get_by_role('button',name='Failure observatory').click();ck(f'{w} inspect test verdicts',root.locator('.pa-list article').count()==30)
  root.get_by_role('button',name='Research sources').click();ck(f'{w} primary source references from saved metadata',root.get_by_text('Open primary source',exact=False).count()>=1)
  with page.expect_download() as dl:root.get_by_role('button',name='Export evidence passport').click()
  x=json.loads(Path(dl.value.path()).read_text());ck(f'{w} export is reproducible and not approved',x['proof']['verified']==30 and not x['run']['scopeMutated'])
  root.locator('.pa-right').get_by_role('button',name='Leave open',exact=True).click();ck(f'{w} human review remains open',root.locator('.pa-right').get_by_role('status').inner_text()=='Left open. No approval recorded.')
  root.get_by_role('button',name='Research Agent').click()
  ar=page.get_by_role('main',name='Research Agent');ar.get_by_role('button',name='Run saved source discovery').click()
  ck(f'{w} integrated agent actual saved discovery',ar.get_by_text('Saved public source metadata',exact=True).is_visible() and 'discovered' in ar.inner_text())
  ck(f'{w} no errors or overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'recovery-proof-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks},indent=2));print(len(checks))
