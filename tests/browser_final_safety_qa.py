"""Actual production-bundle browser QA. All data is synthetic; no hosted calls."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import mimetypes,json,subprocess,os
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[]
def ck(n,c):
    assert c,n
    checks.append(n)
def route(r):
    u=urlparse(r.request.url);f=D/(u.path.lstrip('/')or'index.html')
    if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
    r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0]or'application/octet-stream')
def reseal(path,target,mode):
    code="""import fs from 'node:fs';import {sealPassport} from './src/evidencePassport.ts';const p=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));if(process.argv[3]==='claim'){const r=p.run.analysis.requirements.find(x=>x.id==='budget');r.status='confirmed';r.value='$1400';}else{p.proof.verified=999;}fs.writeFileSync(process.argv[2],JSON.stringify(await sealPassport(p)));"""
    subprocess.run(['node','--experimental-strip-types','--input-type=module','-e',code,str(path),str(target),mode],cwd=R,check=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox'])
    for w,h in [(1440,900),(390,844),(320,844)]:
        c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600,accept_downloads=True)
        c.route('**/*',route);page=c.new_page();page.set_default_timeout(10000);errors=[];requests=[]
        page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url))
        page.goto('http://localhost:4178/')
        page.get_by_role('button',name='Method & evidence').click();pa=page.get_by_role('region',name='Proof Arena')
        pa.get_by_label('Challenge brief').fill('Build an API for staff. Stripe charges $25/month. Budget $1400 proposed, not committed. Deadline 2027-02-30.')
        pa.get_by_role('button',name='Execute evidence audit',exact=False).click()
        pa.get_by_role('region',name='Current challenge result').wait_for()
        ck(f'{w} current challenge indicates unresolved requirements','open blockers' in pa.locator('.pa-run-result').inner_text())
        ck(f'{w} explicit proposed budget remains unclear',pa.locator('.pa-list article').filter(has_text='Budget boundary').get_by_text('unclear',exact=True).count()==1)
        ck(f'{w} impossible date remains unclear',pa.locator('.pa-list article').filter(has_text='Delivery timing').get_by_text('unclear',exact=True).count()==1)
        ck(f'{w} visible impossible-date reason',pa.locator('.pa-warning').get_by_text('Invalid calendar date:',exact=False).is_visible())
        with page.expect_download() as dl:pa.get_by_role('button',name='Export evidence passport',exact=False).click()
        path=Path(dl.value.path());obj=json.loads(path.read_text())
        ck(f'{w} actual export retains proposed not confirmed',next(x for x in obj['run']['analysis']['requirements'] if x['id']=='budget')['status']=='unclear')
        details=pa.locator('.passport-inspector');details.locator('summary').click();details.get_by_role('button',name='Verify current evidence').click()
        details.get_by_text('Integrity check passed',exact=True).wait_for();ck(f'{w} genuine export verifies',True)
        for mode,expected in [('claim','Scope replay mismatch:'),('benchmark','Benchmark replay mismatch:')]:
            path2=O/f'final-safety-resealed-{mode}-{w}.json';reseal(path,path2,mode)
            details.get_by_label('Passport JSON file').set_input_files(path2);details.get_by_text('Verification failed',exact=True).wait_for()
            ck(f'{w} re-sealed {mode} denied despite matching digest',details.get_by_text('Digest: matches',exact=True).is_visible() and details.get_by_text(expected,exact=False).count()>=1)
        pa.get_by_label('Challenge brief').fill('   ')
        ck(f'{w} empty change clears stale result and export',pa.locator('.pa-run-result').count()==0 and pa.get_by_role('button',name='Export evidence passport',exact=False).count()==0 and pa.get_by_role('button',name='Execute evidence audit',exact=False).is_disabled())
        pa.get_by_label('Challenge brief').fill('Build an API for staff. Budget $900. Deadline 2027-05-16.')
        pa.get_by_role('button',name='Execute evidence audit',exact=False).click()
        ck(f'{w} fresh result after input edit',pa.locator('.pa-list article').filter(has_text='Budget boundary').get_by_text('confirmed',exact=True).count()==1)
        ck(f'{w} no outbound network, page errors or page overflow',not errors and all(urlparse(r).hostname=='localhost' for r in requests) and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        c.close()
    # Test real editable/copy/export handoff from actual intake, independent of Proof Arena.
    c=b.new_context(viewport={'width':1440,'height':900},accept_downloads=True,permissions=['clipboard-read','clipboard-write']);c.route('**/*',route);page=c.new_page();page.goto('http://localhost:4178/?workspace=classic')
    source='Build a website for staff. Add appointment booking and payments. Booking cancellation policy: cancel up to 24 hours before appointment. Refund cancelled appointments within 7 days after staff approval.'
    page.locator('#request').fill(source);page.get_by_role('button',name='Review request',exact=True).click()
    page.get_by_role('button',name='Review brief',exact=True).click()
    with page.expect_download() as dl:page.get_by_role('button',name='Export brief').click()
    output=Path(dl.value.path()).read_text()
    ck('actual handoff file preserves full cancellation and refund conditions','cancel up to 24 hours before appointment' in output and 'Refund cancelled appointments within 7 days after staff approval' in output)
    ck('original text remains intact after analysis and export',page.locator('#request').input_value()==source)
    c.close();b.close()
(O/'final-safety-browser.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Actual local production browser bundle; three desktop/mobile viewport sizes plus real handoff download. Synthetic fixtures, no live provider or user study.'},indent=2));print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
