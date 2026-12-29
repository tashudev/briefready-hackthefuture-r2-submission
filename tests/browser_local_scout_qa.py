from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json,os,mimetypes
ROOT=Path(__file__).resolve().parents[1];DIST=ROOT/'dist';OUT=ROOT/'test-results'
checks=[]
def check(n,c): assert c,n; checks.append(n)
def route(r):
 u=urlparse(r.request.url);f=DIST/(u.path.lstrip('/') or 'index.html')
 if u.hostname!='localhost' or not f.is_file() or DIST not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);ctx.route('**/*',route)
  page=ctx.new_page();page.set_default_timeout(8000);errors=[];req=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:req.append(r.url))
  page.goto('http://localhost:4178/')
  page.locator('#guided-input').fill('Build an API. We can only allocate a fixed sum for this work.')
  page.get_by_role('button',name='Analyze request').click()
  page.locator('.ai-review > summary').click()
  row=page.locator('.local-scout article').filter(has_text='budget')
  check(f'{w}px locally classified new budget suggestion',row.is_visible())
  check(f'{w}px exact source evidence and suggestion label',row.locator('blockquote').inner_text()=='We can only allocate a fixed sum for this work.' and row.get_by_text('Review suggestion',exact=True).is_visible())
  check(f'{w}px does not send inference request',not any('/api/' in x for x in req))
  if w in (1440,390):
   toast=page.get_by_role('button',name='Dismiss notification');
   if toast.is_visible():toast.click()
   page.locator('.local-scout').screenshot(path=str(OUT/('local-scout.png' if w==1440 else 'local-scout-mobile.png')))
  row.get_by_role('button',name='Review this decision').click()
  check(f'{w}px model suggestion opens explicit human review',page.locator('.question.expanded').filter(has_text='budget').count()==1)
  check(f'{w}px model proposal not confirmed',page.locator('.ledger-card').filter(has_text='Budget').locator('.badge').inner_text()!='Confirmed')
  check(f'{w}px no error or horizontal overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  ctx.close()
 b.close()
(OUT/'browser-local-scout-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Chromium emulation actual browser-local nearest-neighbor model, exact synthetic source, no network/provider call or auto-confirmation.'},indent=2));print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
