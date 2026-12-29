from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json,os,mimetypes
ROOT=Path(__file__).resolve().parents[1];DIST=ROOT/'dist';OUT=ROOT/'test-results';checks=[];calls=[]
def check(n,c):assert c,n;checks.append(n)
def route(r):
 u=urlparse(r.request.url)
 if u.hostname=='localhost' and u.path=='/api/adaption-scout':
  body=r.request.post_data_json;calls.append(body)
  if len(calls)==1:r.fulfill(status=200,content_type='application/json',body=json.dumps({'proposals':[{'clauseId':'C1','field':'deliverable','reason':'explicit','question':'What deliverable?'},{'clauseId':'C2','field':'bookingType','reason':'Ambiguous','question':'Appointments or events?'},{'clauseId':'C99','field':'budget','reason':'forged','question':'Budget?'}]}))
  else:r.fulfill(status=503,content_type='application/json',body='{"error":"unavailable"}')
  return
 f=DIST/(u.path.lstrip('/') or 'index.html')
 if u.hostname!='localhost' or not f.is_file() or DIST not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(1440,900),(390,844)]:
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);ctx.route('**/*',route);page=ctx.new_page()
  errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.goto('http://localhost:4178/?workspace=classic')
  page.screenshot(path=str(OUT/f'v2-{w}-start.png'))
  page.locator('#request').fill('Build a website. Add booking and payments. Delivery ASAP.')
  page.get_by_role('button',name='Review request',exact=True).click()
  page.get_by_role('button',name='Dismiss notification').click()
  check(f'{w}px ready analysis visible',page.locator('.readiness').is_visible())
  page.screenshot(path=str(OUT/f'v2-{w}-review.png'),full_page=False)
  page.locator('.ai-review summary').first.click()
  check(f'{w}px model cannot send without explicit consent',page.get_by_role('button',name='Run Adaption review').is_disabled())
  check(f'{w}px no default external inference',len(calls)==(0 if w==1440 else 1))
  page.get_by_role('checkbox').check()
  page.get_by_role('button',name='Run Adaption review').click()
  if w==1440:
   page.locator('.ai-results').wait_for()
   check('provider response validates known, new and forged IDs',page.locator('.ai-result-status').all_text_contents()==['Verified existing evidence','New suggestion — review manually','Rejected'])
   check('provider response cannot change readiness',page.locator('.readiness strong').inner_text()=='Blocked')
   page.locator('.ai-review').screenshot(path=str(OUT/'v2-ai-review.png'))
   page.locator('.ai-results article').filter(has_text='bookingType').get_by_role('button',name='Review this decision').click()
   check('AI suggestion opens human decision, not confirmation',page.locator('.question.expanded').filter(has_text='booking').count()==1 and page.locator('.readiness strong').inner_text()=='Blocked')
  else:
   page.get_by_role('alert').wait_for()
   check('provider error leaves offline ledger usable',page.locator('.readiness strong').inner_text()=='Blocked' and 'unavailable' in page.get_by_role('alert').inner_text())
  check(f'{w}px no horizontal overflow or app errors',page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errs)
  ctx.close()
 b.close()
(OUT/'browser-ai-v2-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Actual V2 Chromium through mock same-origin provider transport. Live Adaption web chat experiment is separately recorded; app provider secret/config not enabled.'},indent=2))
print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
