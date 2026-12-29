from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json,os,mimetypes
ROOT=Path(__file__).resolve().parents[1];DIST=ROOT/'dist';OUT=ROOT/'test-results';checks=[]
def check(n,c):assert c,n;checks.append(n)
def route(r):
 u=urlparse(r.request.url);f=DIST/(u.path.lstrip('/') or 'index.html')
 if u.hostname!='localhost' or not f.is_file() or DIST not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600,accept_downloads=True);ctx.route('**/*',route);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto('http://localhost:4178/')
  check(f'{w}px actual guided default',page.locator('.guided-intake').is_visible())
  page.screenshot(path=str(OUT/f'guided-{w}-intake.png'),full_page=False)
  page.locator('#guided-input').fill('Build an API. Target users are logistics operators. Budget $750. Deadline 2027-04-10.')
  page.get_by_role('button',name='Analyze request',exact=False).click()
  check(f'{w}px evidence-backed next question visible',page.locator('.guided-main h2').inner_text().startswith('What concrete conditions'))
  check(f'{w}px explicit blocker count',page.locator('.guided-live').inner_text().find('1\nOpen blockers')>=0)
  page.screenshot(path=str(OUT/f'guided-{w}-decision.png'),full_page=False)
  page.get_by_role('button',name='Inspect original evidence').click()
  check(f'{w}px exact original input inspectable',page.locator('.guided-proof pre').inner_text().startswith('Build an API.'))
  page.locator('#guided-answer').fill('maybe')
  page.get_by_role('button',name='Confirm decision',exact=False).click()
  check(f'{w}px vague answer refused',page.get_by_role('alert').is_visible())
  page.locator('#guided-answer').fill('Returns valid JSON for an accepted request and rejects malformed input.')
  page.get_by_role('button',name='Confirm decision',exact=False).click()
  check(f'{w}px real user answer moves to ready',page.locator('.guided-flow-head .guided-kicker').inner_text()=='READY TO DISCUSS')
  page.screenshot(path=str(OUT/f'guided-{w}-ready.png'),full_page=False)
  page.get_by_role('button',name='Open editable handoff').click()
  check(f'{w}px handoff fully usable',page.locator('#brief').is_visible())
  with page.expect_download() as dl:page.get_by_role('button',name='Export brief').click()
  check(f'{w}px report actual file includes source answer', 'Returns valid JSON' in Path(dl.value.path()).read_text())
  page.get_by_role('button',name='Review',exact=True).click()
  check(f'{w}px return to guided preserves resolved scope',page.locator('.guided-flow-head .guided-kicker').inner_text()=='READY TO DISCUSS')
  page.get_by_role('button',name='Scope intelligence',exact=True).click();page.get_by_role('button',name='Detailed tools').click()
  check(f'{w}px advanced modules reachable',page.get_by_role('heading',name='What changed?').is_visible())
  check(f'{w}px no runtime errors or horizontal overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  ctx.close()
 b.close()
(OUT/'browser-guided-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Actual Chromium guided default, synthetic unfamiliar API request, desktop and phone emulations.'},indent=2));print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
