"""Release-specific regression with configured static headers and dependency UI."""
from pathlib import Path
import json,os,mimetypes
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];DIST=ROOT/'dist';OUT=ROOT/'test-results'
headers={h['key']:h['value'] for h in json.loads((ROOT/'vercel.json').read_text())['headers'][0]['headers']}
results=[]
def check(name,condition):
    assert condition,name
    results.append(name)
def route(r):
    u=urlparse(r.request.url);f=DIST/(u.path.lstrip('/') or 'index.html')
    if u.hostname!='localhost' or not f.is_file() or DIST not in f.resolve().parents:r.abort();return
    r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream',headers=headers)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':1440,'height':950},accept_downloads=True)
    ctx.route('**/*',route);page=ctx.new_page();runtime=[]
    page.on('pageerror',lambda e:runtime.append(str(e)))
    response=page.goto('http://localhost:4178/?workspace=classic')
    check('static header fixture sets CSP',response.headers.get('content-security-policy')==headers['Content-Security-Policy'])
    check('static header fixture denies unsafe permissions','camera=()' in response.headers['permissions-policy'])
    check('configured CSP blocks actual inline script injection',page.evaluate("""()=>{const e=document.createElement('script');e.textContent='window.__cspProbe=true';document.body.appendChild(e);return typeof window.__cspProbe==='undefined'}"""))
    page.locator('#request').fill('Build a website. No payments, add booking. Deadline 2027-03-01. Deadline 2027-04-01.')
    page.get_by_role('button',name='Review request',exact=True).click()
    page.get_by_role('button',name='Dismiss notification').click()
    pay=page.locator('.ledger-card').filter(has_text='Payment feature')
    book=page.locator('.ledger-card').filter(has_text='Booking feature')
    check('mixed clause exclusion only applies to payments','Excluded' in pay.inner_text() and 'Excluded' not in book.inner_text())
    page.locator('.decision-graph summary').click()
    graph=page.locator('.decision-graph')
    check('actual booking dependency is visible','Booking feature' in graph.inner_text() and 'Booking model' in graph.inner_text())
    check('excluded payment has no dependent edge','Payment method' not in graph.inner_text())
    row=page.locator('.ledger-card').filter(has_text='Delivery timing')
    check('two conflicting source statements visible',row.locator('.conflict-preview button').count()==2)
    row.locator('.conflict-preview button').nth(1).click()
    check('conflict receipt second date exact','2027-04-01' in page.locator('mark').inner_text())
    page.get_by_role('button',name='Review brief',exact=True).click()
    with page.expect_download() as dl:page.get_by_role('button',name='Export brief').click()
    txt=Path(dl.value.path()).read_text()
    check('handoff explicitly separates exclusions, assumptions and next steps',all(x in txt for x in ['## Explicit exclusions','## Open assumptions (not agreed)','## Next steps']))
    check('no runtime errors with configured headers',not runtime)
    page.screenshot(path=str(OUT/'release-graph.png'),full_page=True)
    ctx.close()
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    ctx.route('**/*',route);page=ctx.new_page()
    page.goto('http://localhost:4178/?workspace=classic')
    page.locator('#request').fill('Build a website. Add booking. No payments.')
    page.get_by_role('button',name='Review request',exact=True).click()
    page.locator('.decision-graph summary').click()
    check('390px expanded graph no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    check('expanded graph child control visible',page.locator('.graph-edge').first.is_visible())
    page.screenshot(path=str(OUT/'release-mobile-graph.png'),full_page=True)
    ctx.close();b.close()
(OUT/'browser-release-qa.json').write_text(json.dumps({'passed':len(results),'checks':results,'scope':'Local fixture applies vercel.json headers to exact static bytes. Not verification of publicly deployed host.'},indent=2))
print(json.dumps({'passed':len(results),'checks':results},indent=2))
