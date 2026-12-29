from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse
import mimetypes,json
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';O.mkdir(exist_ok=True)
checks=[]
def route(r):
 u=urlparse(r.request.url);f=D/(u.path.lstrip('/')or'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);c.route('**/*',route)
  page=c.new_page();page.goto('http://localhost:4178/')
  page.get_by_role('button',name='Run fictional clinic demo',exact=False).click()
  q=page.get_by_role('region',name='Ranked decision queue')
  assert q.get_by_role('button').count()>=3
  checks.append(f'{w} actual demo ranked decision queue')
  assert page.locator('.restore-delta').is_visible()
  checks.append(f'{w} actual baseline and current count')
  q.get_by_role('button',name='Budget boundary',exact=False).click()
  assert q.get_by_role('button',name='Budget boundary',exact=False).get_attribute('aria-pressed')=='true'
  checks.append(f'{w} rank selection changes active decision')
  page.screenshot(path=str(O/f'Recovery-Review-{w}.png'),full_page=True)
  c.close()
 b.close()
(O/'recovery-review-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks},indent=2));print(len(checks))
