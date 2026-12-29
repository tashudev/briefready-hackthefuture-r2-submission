from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import os,json,mimetypes
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
def check(n,c):
 assert c,n
 checks.append(n)
def route(r):
 u=urlparse(r.request.url);f=D/(u.path.lstrip('/') or 'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600,accept_downloads=True);c.route('**/*',route);page=c.new_page();errs=[];req=[];page.on('pageerror',lambda e:errs.append(str(e)));page.on('request',lambda r:req.append(r.url));page.goto('http://localhost:4178/')
  page.get_by_role('button',name='2-minute judge walkthrough').click();panel=page.locator('.judge-walkthrough');panel.wait_for()
  check(f'{w}: actual initial conflict and two exact receipts',panel.get_by_text('Conflicting dates. Do not assume.',exact=True).is_visible() and panel.locator('blockquote').count()==2 and panel.locator('.jw-count b').all_inner_texts()==['1','1'])
  page.screenshot(path=str(O/f'V18-Judge-Walkthrough-{w}.png'))
  panel.get_by_role('button',name='Confirm 2027-06-01').click()
  check(f'{w}: explicit human answer resolves actual blocker, original evidence retained',panel.get_by_text('Human decision recorded',exact=True).is_visible() and panel.locator('.jw-count b').all_inner_texts()==['1','0'] and panel.locator('blockquote').count()==3)
  page.screenshot(path=str(O/f'V18-Judge-Decision-{w}.png'))
  page.once('dialog',lambda d:d.dismiss());panel.get_by_role('button',name='Introduce conflicting revision').click()
  check(f'{w}: cancel preserves confirmed answer',panel.get_by_text('Human decision recorded',exact=True).is_visible())
  page.once('dialog',lambda d:d.accept());panel.get_by_role('button',name='Introduce conflicting revision').click()
  check(f'{w}: accepted revision reopens the actual conflicting date',panel.get_by_text('Conflicting dates. Do not assume.',exact=True).is_visible() and panel.locator('.jw-count b').all_inner_texts()==['1','1'] and '2027-06-15' in panel.locator('.jw-evidence').inner_text())
  page.screenshot(path=str(O/f'V18-Judge-Revision-{w}.png'))
  panel.get_by_role('button',name='Audit this same brief').click()
  check(f'{w}: same revised text loaded in proof arena','Deadline 2027-06-15.' in page.locator('.pa-left textarea').input_value())
  page.get_by_role('button',name='Execute evidence audit').click()
  check(f'{w}: actual independent audit finds unresolved blocker','1 open blockers' in page.locator('.pa-run-result').inner_text())
  with page.expect_download() as d:page.get_by_role('button',name='Export evidence passport').click()
  check(f'{w}: real evidence passport downloaded',d.value.suggested_filename=='Proof-Arena-evidence-passport.json')
  page.get_by_role('navigation').get_by_role('button',name='Review',exact=True).click();panel.wait_for()
  panel.get_by_role('button',name='Open actual handoff').click()
  with page.expect_download() as d:page.get_by_role('button',name='Export brief').click()
  check(f'{w}: actual handoff exported with unresolved date',d.value.suggested_filename=='BriefReady-scope-review.txt' and '2027-06-15' in Path(d.value.path()).read_text())
  page.get_by_role('navigation').get_by_role('button',name='Review',exact=True).click();panel.wait_for()
  panel.get_by_role('button',name='Try your own brief').click()
  check(f'{w}: user can submit own brief without demo prefill',page.locator('#guided-input').input_value()=='')
  check(f'{w}: no external or API requests, error or horizontal overflow',not errs and not any('/api/' in r for r in req) and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'v18-walkthrough-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Actual Chromium fictional walkthrough, 1440/390/320; manual real engine, no time-to-completion research.'},indent=2));print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
