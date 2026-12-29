from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import mimetypes,json
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
def ck(n,c):assert c,n;checks.append(n)
def route(r):
 u=urlparse(r.request.url);f=D/(u.path.lstrip('/')or'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0]or'application/octet-stream')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600,accept_downloads=True);c.route('**/*',route);page=c.new_page();page.set_default_timeout(7000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://localhost:4178/');page.get_by_role('button',name='Run fictional clinic demo').click();page.get_by_role('button',name='Method & evidence').click()
  root=page.locator('details.dd-shell');root.locator('summary').first.click()
  ck(f'{w} shared project scope',root.get_by_text('Current scope',exact=True).is_visible())
  root.get_by_role('button',name='Save current scope version').click()
  ck(f'{w} snapshot captured',root.get_by_text('Revision 1',exact=True).is_visible())
  root.get_by_role('textbox',name='Proposed client brief').fill('Build a website for clinic staff. Budget $900. Deadline 2027-05-17. Add payment.')
  root.get_by_role('button',name='Compare revision').click()
  ck(f'{w} nonmutating comparison','Simulated only.' in root.inner_text())
  page.once('dialog',lambda dialog:dialog.dismiss());root.get_by_role('button',name='Review and apply revision').click()
  ck(f'{w} canceled application retained original',root.get_by_text('Revision 1',exact=True).is_visible() and root.get_by_text('Current scope',exact=True).is_visible())
  root.get_by_role('button',name='Risk register / why not').click()
  ck(f'{w} risk listing visible',root.get_by_text('Why did the system not confirm this?',exact=True).is_visible())
  root.locator('.dd-list summary').first.click()
  ck(f'{w} why-not next action exposed','Next action:' in root.inner_text() and 'Unassigned' in root.inner_text())
  root.get_by_role('button',name='Citation QA').click();root.locator('.dd-list summary').first.click()
  ck(f'{w} exact source highlighted',root.locator('.dd-source mark').count()>0 and root.locator('.dd-source mark').first.is_visible())
  root.scroll_into_view_if_needed();page.screenshot(path=str(O/f'V16-Dossier-{w}.png'),full_page=False)
  root.get_by_role('button',name='Handoff & pilot').click()
  for label,suffix in [('Download decision report','.md'),('Download Jira issue draft CSV','.csv'),('Download Slack message draft','.txt')]:
   with page.expect_download() as dl:root.get_by_role('button',name=label).click()
   ck(f'{w} {label}',dl.value.suggested_filename.endswith(suffix) and Path(dl.value.path()).stat().st_size>30)
  ck(f'{w} no fictional impact','Not measured with customers' in root.inner_text())
  ck(f'{w} no JS errors or overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'decision-dossier-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks},indent=2));print(len(checks))
