from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import mimetypes,json
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
fixture=json.loads((R/'tests/v17-public-provider-fixture.json').read_text())
def ck(n,c):assert c,n;checks.append(n)
def route(r):
 u=urlparse(r.request.url)
 if u.path=='/api/nli-critique':
  calls.append(r.request.post_data_json);r.fulfill(status=503,content_type='application/json',body='{"error":"fixture unavailable"}');return
 if u.path=='/api/research-agent':
  r.fulfill(status=200,content_type='application/json',body=json.dumps(fixture));return
 f=D/(u.path.lstrip('/')or'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0]or'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  calls=[];c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600,accept_downloads=True);c.route('**/*',route);page=c.new_page();page.set_default_timeout(7000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://localhost:4178/');page.get_by_role('button',name='Run fictional clinic demo').click()
  ck(f'{w} core output visible as first-screen action',page.get_by_role('button',name='Editable brief & copy',exact=False).is_visible())
  page.screenshot(path=str(O/f'V17-Review-{w}.png'),full_page=False)
  page.get_by_role('button',name='Editable brief & copy',exact=False).click()
  ck(f'{w} editable output present',page.get_by_text('Your editable scope brief',exact=True).is_visible())
  ck(f'{w} copy action accessible',page.get_by_role('button',name='Copy',exact=True).is_visible())
  page.get_by_role('button',name='Method & evidence').click();page.get_by_role('button',name='Current project dossier',exact=False).click()
  root=page.locator('details.dd-shell');root.get_by_role('button',name='Save current scope version').click()
  ck(f'{w} previous revision saved',root.get_by_text('Revision 1',exact=True).is_visible())
  # New unrelated request must clear history only after human confirmation.
  page.get_by_role('button',name='Review',exact=True).click();page.get_by_role('button',name='Start a new request',exact=False).click();page.get_by_role('textbox',name='Original client request').fill('Build an API for library staff. Budget ₹50k. Deadline 2027-05-20.')
  page.once('dialog',lambda d:d.accept());page.get_by_role('button',name='Analyze request',exact=False).click()
  page.get_by_role('button',name='Method & evidence').click();page.get_by_role('button',name='Current project dossier',exact=False).click();root=page.locator('details.dd-shell')
  ck(f'{w} prior project history isolated',root.get_by_text('Revision 1',exact=True).count()==0 and root.get_by_text('Current scope',exact=True).is_visible())
  studio=page.get_by_role('region',name='AI Reasoning Studio')
  ck(f'{w} no fictional revision prefilling real project',studio.get_by_role('textbox',name='Source B').input_value()=='')
  studio.get_by_role('textbox',name='Source A').fill('Deadline 2027-05-20.');studio.get_by_role('textbox',name='Source B').fill('Deadline 2027-05-21.')
  studio.get_by_role('button',name='Compare independent paths',exact=False).click()
  ck(f'{w} private comparison no unapproved runtime call',calls==[] and studio.get_by_text('External critic not run.',exact=False).is_visible())
  studio.get_by_role('checkbox',name='Allow advisory model to receive selected excerpts (Adaption if hosted)').check()
  studio.get_by_role('button',name='Compare independent paths',exact=False).click()
  studio.get_by_text('External AI runtime is unavailable',exact=False).wait_for()
  ck(f'{w} explicit consent bounded runtime call',len(calls)==1 and calls[0]['consent'] is True and len(calls[0]['premise'])<100)
  pa=page.get_by_role('region',name='Proof Arena');pa.get_by_role('textbox',name='Challenge brief').fill('hello')
  pa.get_by_role('button',name='Execute evidence audit',exact=False).click()
  ck(f'{w} empty evidence not called exact pass',pa.get_by_text('None — clarify',exact=True).is_visible() and pa.get_by_text('No matching source receipts.',exact=False).is_visible())
  pa.get_by_role('button',name='Research Agent',exact=False).click();page.get_by_role('button',name='Run live public research',exact=False).click()
  health=page.get_by_role('region',name='Source Health');health.get_by_text('Current source reliability.',exact=True).wait_for()
  ck(f'{w} current provider health visibly 4/6',health.get_by_text('4/6',exact=True).is_visible() and health.get_by_text('2/6',exact=True).is_visible())
  ck(f'{w} unavailable providers visible',health.get_by_text('unavailable · 0 records',exact=True).count()==2)
  page.screenshot(path=str(O/f'V17-Current-Source-Health-{w}.png'),full_page=False)
  ck(f'{w} no JS error or overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'v17-judge-flow-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Production bundle in browser with privacy-safe mocked hosted provider responses; actual local NLI and actual deployed networks separately tested.'},indent=2));print(len(checks))
