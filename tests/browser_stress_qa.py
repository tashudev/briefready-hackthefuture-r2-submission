"""Bounded CPU-browser experiment; no simulated server-concurrency claims."""
from pathlib import Path
import json,os,mimetypes,time,statistics
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];DIST=ROOT/'dist';OUT=ROOT/'test-results'
checks=[];timings=[]
def check(n,c):
    assert c,n
    checks.append(n)
def route(r):
    u=urlparse(r.request.url);f=DIST/(u.path.lstrip('/') or 'index.html')
    if u.hostname!='localhost' or not f.is_file() or DIST not in f.resolve().parents:r.abort();return
    r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--enable-precise-memory-info'])
    ctx=b.new_context(viewport={'width':1280,'height':900});ctx.route('**/*',route)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('http://localhost:4178/?workspace=classic')
    def heap():
        try:return page.evaluate('performance.memory?.usedJSHeapSize ?? null')
        except:return None
    heap_start=heap()
    for n in [100,1000,3000,6000,12000]:
        text=('Build an API. Budget $500. Maybe add booking. '*1000)[:n]
        samples=[]
        for i in range(3):
            page.locator('#request').fill(text)
            st=time.perf_counter()
            page.get_by_role('button',name='Review request' if i==0 and n==100 else 'Analyze new request',exact=True).click()
            page.locator('.readiness').wait_for()
            samples.append((time.perf_counter()-st)*1000)
        timings.append({'characters':n,'runs':3,'p50UiMs':round(statistics.median(samples),2),'maxUiMs':round(max(samples),2),'observedJsHeapBytes':heap()})
        check(f'{n} character review completes',page.locator('.readiness').is_visible())
        check(f'{n} character queue stays bounded',page.locator('.question').count()<=5)
    for i in range(5):
        page.locator('#request').fill(f'Build an API. Budget ${500+i}.')
        page.get_by_role('button',name='Analyze new request',exact=True).click()
    check('repeated reanalysis keeps request current','$504' in page.locator('.source-frozen').inner_text())
    check('no runtime errors across increments',not errors)
    check('no raw web storage',page.evaluate('localStorage.length===0&&sessionStorage.length===0'))
    heap_end=heap();ctx.close();b.close()
report={'passed':len(checks),'checks':checks,'scope':'Local Chromium; measured fill/click to rendered readiness, includes Playwright overhead; JS heap where browser exposes it, not process memory or load capacity. Five input sizes x three sequential runs; no server load claim.','timings':timings,'jsHeapStartBytes':heap_start,'jsHeapEndBytes':heap_end}
(OUT/'browser-stress-qa.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
