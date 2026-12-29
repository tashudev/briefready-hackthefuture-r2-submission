from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import mimetypes,json
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
fixture=json.loads((R/'tests/v17-public-provider-fixture.json').read_text())
def ck(n,c):assert c,n;checks.append(n)
def route(r):
 u=urlparse(r.request.url)
 if u.path=='/api/research-agent':r.fulfill(status=200,content_type='application/json',body=json.dumps(fixture));return
 f=D/(u.path.lstrip('/')or'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0]or'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600,accept_downloads=True);c.route('**/*',route);page=c.new_page();page.set_default_timeout(10000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://localhost:4178/');page.get_by_role('button',name='Run fictional clinic demo').click()
  btn=page.get_by_role('button',name='Editable brief & copy',exact=False);confirm=page.get_by_role('button',name='Confirm decision',exact=False)
  ck(f'{w} primary and secondary distinct',btn.evaluate("e=>getComputedStyle(e).backgroundColor")!=confirm.evaluate("e=>getComputedStyle(e).backgroundColor"))
  if w<600:ck(f'{w} mobile decision is above graph',page.locator('.guided-main').bounding_box()['y']<page.locator('.signal-canvas').bounding_box()['y'])
  page.screenshot(path=str(O/f'V18-Review-{w}.png'),full_page=False)
  page.get_by_role('button',name='Workbench',exact=True).click()
  ck(f'{w} focused next decision visible in workbench',page.locator('.rw-next-action').is_visible())
  page.screenshot(path=str(O/f'V18-Workbench-{w}.png'),full_page=False)
  page.get_by_role('button',name='Method & evidence').click();pa=page.get_by_role('region',name='Proof Arena');pa.get_by_role('button',name='Run judge challenge',exact=False).click()
  ck(f'{w} current verdict summary separate',pa.get_by_role('region',name='Current challenge result').is_visible())
  with page.expect_download() as dl:pa.get_by_role('button',name='Export evidence passport',exact=False).click()
  raw=Path(dl.value.path()).read_text();pobj=json.loads(raw)
  ck(f'{w} actual downloaded passport has digest and old proof schema',pobj['format']=='briefready-evidence-passport-v2' and len(pobj['integrity']['digest'])==64 and pobj['proof']['verified']==30)
  details=pa.locator('.passport-inspector');details.locator('summary').click();details.get_by_role('button',name='Verify current evidence').click()
  details.get_by_text('Integrity check passed',exact=True).wait_for()
  ck(f'{w} actual current evidence verifies',True)
  details.get_by_role('button',name='Run tamper test').click();details.get_by_text('Verification failed',exact=True).wait_for()
  ck(f'{w} tamper case fails visibly',details.get_by_text('Digest mismatch:',exact=False).is_visible() and details.get_by_text('Exact source receipt mismatch:',exact=False).is_visible())
  page.screenshot(path=str(O/f'V18-Passport-Tamper-{w}.png'),full_page=False)
  details.get_by_label('Passport JSON file').set_input_files(dl.value.path());details.get_by_text('Integrity check passed',exact=True).wait_for()
  ck(f'{w} imported exported file verified in browser',True)
  wider=pa.locator('.wider-audit');wider.locator('summary').click();wider.get_by_role('button',name='Run all 60 scope cases').click();wider.get_by_text('Frozen holdout',exact=True).wait_for()
  ck(f'{w} wider benchmark separately shows 30 of 30',wider.get_by_text('30/30',exact=True).count()==2 and wider.get_by_text('No failed cases in this run',exact=False).is_visible())
  wider.get_by_role('button',name='All cases and labels').click();ck(f'{w} all 60 labels are inspectable',wider.locator('.pa-list article').count()==60)
  wider.get_by_role('button',name='Failures only').click();page.screenshot(path=str(O/f'V18-WiderAudit-{w}.png'),full_page=False)
  pa.get_by_role('button',name='Research Agent',exact=False).click();page.get_by_role('button',name='Run live public research',exact=False).click()
  short=page.get_by_role('region',name='Current research shortlist');short.wait_for()
  health=page.get_by_role('region',name='Source Health')
  ck(f'{w} candidate shortlist before current health',short.bounding_box()['y']<health.bounding_box()['y'])
  ck(f'{w} failed providers visible even collapsed',health.get_by_text('4/6',exact=True).is_visible() and health.locator('.ra-issues').get_by_text('unavailable',exact=False).count()==2)
  page.screenshot(path=str(O/f'V18-Research-{w}.png'),full_page=False)
  ck(f'{w} no JS errors or overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'v18-judge-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Actual production browser bundle; hosted researcher uses recorded public provider fixture (not fresh network).'},indent=2));print(len(checks))
