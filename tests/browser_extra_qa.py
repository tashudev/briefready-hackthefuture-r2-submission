"""Expanded browser regression, including denied clipboard and cancelled destructive flows."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import os,json,mimetypes
ROOT=Path(__file__).resolve().parents[1];DIST=ROOT/'dist';OUT=ROOT/'test-results'
results=[]
def check(name,condition):
    assert condition,name
    results.append(name)
def route_page(route):
    u=urlparse(route.request.url);f=DIST/(u.path.lstrip('/') or 'index.html')
    if u.hostname!='localhost' or not f.is_file() or DIST not in f.resolve().parents:route.abort();return
    mime=mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
    route.fulfill(status=200,body=f.read_bytes(),content_type=mime)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
    ctx=b.new_context(viewport={'width':1280,'height':800},accept_downloads=True)
    ctx.route('**/*',route_page)
    page=ctx.new_page();errors=[];reqs=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:reqs.append(r.url))
    page.goto('http://localhost:4178/?workspace=classic')
    t='Build an API. Target users are warehouse teams. Budget $1200. Deadline 2027-02-30.'
    page.locator('#request').fill(t)
    page.get_by_role('button',name='Review request',exact=True).click()
    check('calendar-invalid deadline remains unclear',page.locator('.ledger-card').filter(has_text='Delivery timing').locator('.badge').inner_text()=='Unclear')
    page.get_by_role('button',name='Dismiss notification').click()
    q=page.locator('.question').filter(has_text='What is the exact date')
    q.get_by_role('button',name='Answer',exact=True).click()
    q.get_by_role('textbox',name='Your confirmed answer').fill('2027-04-31')
    q.get_by_role('button',name='Confirm answer').click()
    check('invalid user date rejected visibly',q.get_by_role('alert').is_visible())
    q.get_by_role('textbox',name='Your confirmed answer').fill('2027-03-31')
    q.get_by_role('button',name='Confirm answer').click()
    row=page.locator('.ledger-card').filter(has_text='Delivery timing')
    check('valid date resolves exact field',row.locator('.badge').inner_text()=='Confirmed')
    row.get_by_role('button',name='Inspect Delivery timing A-deadline evidence').click()
    check('selected answer evidence accurate',page.locator('mark').inner_text()=='2027-03-31')
    row.get_by_role('button',name='Reopen').click()
    check('reopen clears stale answer highlight',page.locator('mark').count()==0)
    check('reopen restores original unclear state',row.locator('.badge').inner_text()=='Unclear')
    q=page.locator('.question').filter(has_text='What is the exact date')
    q.get_by_role('button',name='Undecided',exact=True).click()
    check('undecided stays unresolved',row.get_by_text('Undecided',exact=True).is_visible())
    page.get_by_role('button',name='Review brief',exact=True).click()
    page.locator('#brief').fill('User-edited draft, intentionally incomplete')
    # Deny clipboard deterministically to exercise real fallback.
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value:{writeText:()=>Promise.reject(new Error('denied'))}, configurable:true})")
    page.get_by_role('button',name='Copy',exact=True).click()
    fallback=page.locator('#full-copy');fallback.wait_for()
    val=fallback.input_value()
    check('clipboard rejection retains full authoritative ledger','Verified ledger' in val and 'TO BE CONFIRMED' in val and t in val)
    with page.expect_download() as dl:page.get_by_role('button',name='Export brief').click()
    check('manual copy identical to download',Path(dl.value.path()).read_text()==val)
    page.once('dialog',lambda d:d.dismiss())
    page.get_by_role('button',name='Clear session').click()
    check('cancel reset retains edited draft',page.locator('#brief').input_value()=='User-edited draft, intentionally incomplete')
    check('cancel reset retains original source',page.locator('#request').input_value()==t)
    page.locator('#request').fill('Build a dashboard.')
    page.once('dialog',lambda d:d.dismiss())
    page.get_by_role('button',name='Analyze new request').click()
    check('cancel new analysis retains original source',t in page.locator('.source-frozen').inner_text())
    check('cancel new analysis retains edited handoff',page.locator('#brief').input_value()=='User-edited draft, intentionally incomplete')
    page.get_by_role('button',name='Restore generated draft').click()
    check('restore draft returns generated ledger',t in page.locator('#brief').input_value() and 'User-edited draft' not in page.locator('#brief').input_value())
    page.get_by_role('button',name='Method & evidence').click()
    check('all attribution links use safe external navigation',page.locator('.reference-list a').count()==14 and page.locator('.reference-list a').evaluate_all("(links)=>links.every(a=>a.protocol==='https:'&&a.rel.includes('noopener'))"))
    page.get_by_role('button',name='Back to workbench').click()
    check('method navigation preserves review state',t in page.locator('.source-frozen').inner_text())
    check('no application runtime errors',not errors)
    check('no external request from working flow',all(urlparse(x).hostname=='localhost' for x in reqs))
    check('no raw data persistence',page.evaluate('localStorage.length===0 && sessionStorage.length===0'))
    ctx.close()
    for width in [768,1024,360]:
        ctx=b.new_context(viewport={'width':width,'height':850},has_touch=width<768)
        ctx.route('**/*',route_page);page=ctx.new_page()
        page.goto('http://localhost:4178/?workspace=classic')
        page.locator('#request').fill('Build a website. Add booking. Budget ₹5000.')
        page.get_by_role('button',name='Review request',exact=True).click()
        check(f'{width}px responsive review no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        ctx.close()
    b.close()
(OUT/'browser-extra-qa.json').write_text(json.dumps({'passed':len(results),'checks':results,'scope':'Chromium emulation; local exact static assets; no public deployment claimed'},indent=2))
print(json.dumps({'passed':len(results),'checks':results},indent=2))
