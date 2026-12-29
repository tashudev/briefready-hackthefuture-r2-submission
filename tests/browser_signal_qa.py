from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlparse
import mimetypes,json,os
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
def check(n,c): assert c,n; checks.append(n)
def route(r):
 u=urlparse(r.request.url);f=D/(u.path.lstrip('/') or 'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
sample='Build a website for local customers. 2 pages: home and booking. Budget $900. Deadline 2027-04-20. Add appointment booking. Acceptance criteria: customers can create a booking and receive confirmation. Hosting on Vercel. Client provides content.'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);ctx.route('**/*',route);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto('http://localhost:4178/')
  page.screenshot(path=str(O/f'signal-{w}-intake.png'))
  page.locator('#guided-input').fill(sample);page.get_by_role('button',name='Analyze request').click();dismiss=page.get_by_role('button',name='Dismiss notification');dismiss.click()
  check(f'{w}px actual cancellation question',page.locator('.guided-main h2').inner_text().startswith('When can a booking'))
  check(f'{w}px original source receipt linked to related requirement','Add appointment booking.' in page.locator('.source-node').inner_text() and 'Related source' in page.locator('.source-node').inner_text())
  check(f'{w}px requirement confirmed using real ledger','Confirmed' in page.locator('.requirement-node').inner_text())
  check(f'{w}px decision remains unresolved and test unapproved','Needs review' in page.locator('.decision-node').inner_text() and 'Human approval required' in page.locator('.acceptance-node').inner_text())
  page.screenshot(path=str(O/f'signal-{w}-graph.png'),full_page=w<600)
  page.locator('.source-node').click();check(f'{w}px source node highlights exact related receipt',page.locator('.guided-proof mark').inner_text()=='Add appointment booking.' and 'S01' in page.locator('.guided-proof').inner_text())
  page.get_by_role('button',name='Hide original evidence').click()
  page.locator('.signal-node.decision-node').click();check(f'{w}px graph decision button focuses real human question',page.locator('#guided-answer').evaluate('(e)=>document.activeElement===e'))
  page.locator('#guided-answer').fill('Customers may cancel 24 hours before the appointment and the slot must be released.');page.get_by_role('button',name='Confirm decision').click()
  check(f'{w}px human answer resolves blocker','READY TO DISCUSS' in page.locator('.guided-flow-head .guided-kicker').inner_text())
  page.get_by_role('button',name='Dismiss notification').click()
  page.screenshot(path=str(O/f'signal-{w}-ready.png'),full_page=w<600)
  check(f'{w}px no horizontal overflow or runtime errors',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  ctx.close()
 b.close()
(O/'browser-signal-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Actual Chromium design 02 SIGNAL graph, source, evidence, one human cancellation decision and verified review readiness; acceptance test is not executed.'},indent=2));print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
