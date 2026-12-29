from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import os,json,mimetypes,time
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
def check(n,c): assert c,n;checks.append(n)
def route(r):
 u=urlparse(r.request.url);f=D/(u.path.lstrip('/') or 'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);ctx.route('**/*',route);page=ctx.new_page();errs=[];req=[];page.on('pageerror',lambda e:errs.append(str(e)));page.on('request',lambda r:req.append(r.url));page.goto('http://localhost:4178/')
  demo=page.get_by_role('button',name='Run fictional clinic demo');check(f'{w}px fictional demo visible on first screen',demo.is_visible() and demo.bounding_box()['y']<h)
  page.screenshot(path=str(O/f'quick-demo-{w}-intake.png'))
  demo.click();page.get_by_role('button',name='Dismiss notification').click()
  check(f'{w}px one action reveals actual graph and fictional label',page.locator('.signal-graph').is_visible() and page.get_by_text('FICTIONAL DEMO',exact=True).is_visible())
  shortcut=page.get_by_role('button',name='1 local AI suggestion',exact=False);check(f'{w}px AI suggestion surfaced before scroll',shortcut.is_visible() and shortcut.bounding_box()['y']<h)
  page.screenshot(path=str(O/f'quick-demo-{w}-review.png'),full_page=False)
  shortcut.click();check(f'{w}px AI shortcut works and preserves exact quote',page.locator('details.ai-review').evaluate('(x)=>x.open') and page.locator('.local-scout article blockquote').inner_text()=='Our funding envelope has not been agreed yet.')
  check(f'{w}px no provider requests, runtime error or overflow',not errs and not any('/api/' in r for r in req) and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  ctx.close()
 b.close()
(O/'browser-quick-demo-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Actual Chromium first-screen controls at 1440/390/320; not actual human comprehension time.'},indent=2));print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
