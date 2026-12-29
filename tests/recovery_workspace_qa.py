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
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);c.route('**/*',route);page=c.new_page();page.set_default_timeout(7000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://localhost:4178/');page.get_by_role('button',name='Run fictional clinic demo').click()
  page.get_by_role('button',name='Workbench',exact=True).click()
  root=page.get_by_role('main',name='Integrity Workbench')
  ck(f'{w} actual workbench canvas','Scope Integrity Graph' in root.inner_text() and root.locator('.rw-chain>div').count()==4)
  root.get_by_role('button',name='Budget boundary',exact=False).first.click()
  ck(f'{w} selected field updates',root.locator('.rw-canvas h2').inner_text()=='Budget boundary')
  root.get_by_role('button',name='AI',exact=True).click();ck(f'{w} AI inspector works',root.get_by_text('AI accountability',exact=True).is_visible())
  root.get_by_role('button',name='Coverage',exact=True).click();ck(f'{w} coverage actual fields',root.locator('.rw-coverage').count()>3)
  root.get_by_role('button',name='Evidence',exact=True).click();page.evaluate('scrollTo(0,0)');page.screenshot(path=str(O/f'Recovery-Workbench-{w}.png'),full_page=True)
  page.get_by_role('button',name='Scope intelligence',exact=True).click()
  root=page.get_by_role('main',name='Scope Universe')
  root.get_by_role('button',name='Run fictional universe demo').click()
  ck(f'{w} genuine three scenario metrics',[x.inner_text()for x in root.locator('.ru-scenarios strong').all()]==['0','3','0'])
  chart=root.get_by_role('group',name='Three orbital impact layers')
  ck(f'{w} orbital graph actual nodes',chart.locator('.ru-planet').count()>=20)
  page.evaluate('scrollTo(0,0)');page.screenshot(path=str(O/f'Recovery-Universe-{w}.png'),full_page=True)
  chart.get_by_role('button',name='Inspect Budget boundary',exact=True).click()
  ck(f'{w} actual evidence and before after','Budget boundary' in root.locator('.ru-detail').inner_text())
  if w<760:root.get_by_role('button',name='Universe',exact=True).click()
  ck(f'{w} focus active',chart.get_by_role('button',name='Inspect Budget boundary',exact=True).get_attribute('aria-pressed')=='true')
  root.get_by_role('button',name='Clear focus').click()
  ck(f'{w} focus reversible',chart.get_by_role('button',name='Inspect Budget boundary',exact=True).get_attribute('aria-pressed')=='false')
  ck(f'{w} no page errors or overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'recovery-workspace-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks},indent=2));print(len(checks))
