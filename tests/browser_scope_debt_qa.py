from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import os,json,mimetypes
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
def check(n,c):assert c,n;checks.append(n)
def route(r):
 u=urlparse(r.request.url);f=D/(u.path.lstrip('/') or 'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);c.route('**/*',route);page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto('http://localhost:4178/')
  page.locator('#guided-input').fill('Build an API. Target users are logistics operators. Budget $750. Deadline 2027-04-10.')
  page.get_by_role('button',name='Analyze request',exact=False).click()
  debt=page.locator('[aria-label="Scope Debt details"]')
  delta=page.locator('.restore-delta b')
  check(f'{w} initial open gate and acceptance counts',delta.all_inner_texts()==['1','1'] and '0 other dependent fields · 4/4' in debt.inner_text())
  page.locator('#guided-answer').fill('Returns valid JSON for an accepted request and rejects malformed input.')
  page.get_by_role('button',name='Confirm decision',exact=False).click()
  check(f'{w} zero blockers not confused with acceptance',delta.all_inner_texts()==['1','0'] and '0 other dependent fields · 5/5' in debt.inner_text())
  page.get_by_role('button',name='Scope intelligence',exact=True).click()
  page.get_by_role('button',name='Detailed tools').click()
  page.get_by_role('button',name='Approve condition').first.click()
  page.get_by_role('navigation').get_by_role('button',name='Review',exact=True).click()
  check(f'{w} one actual approval reduces pending count', '4/5 proposed acceptance' in debt.inner_text())
  page.get_by_role('button',name='Full evidence workspace').click()
  check(f'{w} Workbench shares actual live counts', '0 open required decisions' in debt.inner_text() and '4/5 proposed acceptance' in debt.inner_text())
  page.get_by_role('navigation').get_by_role('button',name='Scope Intelligence',exact=False).click()
  page.get_by_role('button',name='Run fictional universe demo').click()
  if w<600:page.get_by_role('button',name='Inspector',exact=True).click()
  check(f'{w} requested scenario open and pending counts', '12/12 proposed acceptance' in debt.inner_text() and page.locator('.ru-delta').inner_text().replace(' ','')=='0→3')
  page.get_by_role('button',name='Alternative',exact=False).click()
  if w<600:page.get_by_role('button',name='Inspector',exact=True).click()
  check(f'{w} alternative zero blockers, nonzero proposed conditions', '12/12 proposed acceptance' in debt.inner_text() and page.locator('.ru-delta').inner_text().replace(' ','')=='0→0')
  page.get_by_role('navigation').get_by_role('button',name='Review',exact=True).click()
  check(f'{w} scenario does not mutate prior live review','4/5 proposed acceptance' in debt.inner_text() and delta.all_inner_texts()==['1','0'])
  page.get_by_role('button',name='Start a new request').click()
  page.locator('#guided-input').fill('Build an API. Target users are logistics operators. Budget $750. Deadline 2027-04-10.')
  page.once('dialog',lambda d:d.accept())
  page.get_by_role('button',name='Analyze request',exact=False).click()
  check(f'{w} new request restores original debt and clears approvals', delta.all_inner_texts()==['1','1'] and '4/4 proposed acceptance' in debt.inner_text())
  check(f'{w} no runtime errors or horizontal overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'browser-scope-debt-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Actual local production bundle, three viewport widths; fictional input and scenarios, no external provider.'},indent=2));print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
