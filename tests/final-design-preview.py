from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import os, json, mimetypes
R=Path(__file__).resolve().parents[1]; D=R/'dist'; O=R/'design-preview';O.mkdir(exist_ok=True)
def route(r):
 u=urlparse(r.request.url);f=D/(u.path.lstrip('/') or 'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
summary=[]; detailed=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=w<600,has_touch=w<600,accept_downloads=True);c.route('**/*',route)
  page=c.new_page();errs=[];page.on('pageerror',lambda e:errs.append(str(e)))
  page.goto('http://localhost:4178/')
  root=page.get_by_role('navigation')
  def snap(k):
   page.evaluate('scrollTo(0,0)')
   toast=page.get_by_role('button',name='Dismiss notification')
   if toast.count() and toast.is_visible():toast.click()
   page.evaluate("scrollTo(0,0)")
   page.screenshot(path=str(O/f'{k}-{w}.png'),animations='disabled')
   overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth')
   summary.append([w,k,overflow])
   if k in ['02-Review','03-Workbench','04-Scope-Universe','05-Proof-Arena','06-Research']:
    page.screenshot(path=str(O/f'{k}-{w}-full.png'),animations='disabled',full_page=True)
   if k=='02-Review':
    bounds=page.evaluate('''()=>Array.from(document.querySelectorAll('.guided-main, .guided-context, .signal-canvas, .restore-ranked, #guided-answer, .guided-actions button')).map(e=>({control:e.className||e.id,left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right,top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom,fit:e.getBoundingClientRect().left>=0&&e.getBoundingClientRect().right<=innerWidth+1}))''')
    detailed.append({'width':w,'bounds':bounds});assert all(x['fit'] for x in bounds),(w,bounds)
  snap('01-Intake')
  page.get_by_role('button',name='Run fictional clinic demo').click();page.locator('.guided-main').wait_for();snap('02-Review')
  q=page.locator('.guided-main').bounding_box();graph=page.locator('.signal-canvas').bounding_box();print(w,'decision y',round(q['y']),'graph y',round(graph['y']),flush=True)
  nav=root.get_by_role('button',name='Workbench',exact=True);nav.click();snap('03-Workbench')
  root.get_by_role('button',name='Scope intelligence',exact=True).click();page.get_by_role('button',name='Run fictional universe demo').click();snap('04-Scope-Universe')
  root.get_by_role('button',name='Method & evidence',exact=True).click();page.get_by_role('button',name='Execute evidence audit').click();snap('05-Proof-Arena')
  page.get_by_role('button',name='Research Agent',exact=False).first.click();page.get_by_role('button',name='Run saved source discovery').click();snap('06-Research')
  print('errors',errs,flush=True);c.close()
 b.close()
(O/'checks.json').write_text(json.dumps({'overflow':summary,'internalBounds':detailed},indent=2));assert not any(x[2] for x in summary);print(summary,flush=True)
