"""Actual Scope Intelligence user flow, static build with configured policy."""
from pathlib import Path
import os,json,mimetypes
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];DIST=ROOT/'dist';OUT=ROOT/'test-results'
headers={h['key']:h['value'] for h in json.loads((ROOT/'vercel.json').read_text())['headers'][0]['headers']}
checks=[]
def check(name,cond):
    assert cond,name
    checks.append(name)
def route(r):
    u=urlparse(r.request.url);f=DIST/(u.path.lstrip('/') or 'index.html')
    if u.hostname!='localhost' or not f.is_file() or DIST not in f.resolve().parents:r.abort();return
    r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream',headers=headers)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':1440,'height':950},accept_downloads=True);ctx.route('**/*',route)
    page=ctx.new_page();errors=[];requests=[]
    page.on('pageerror',lambda e:errors.append(str(e)));page.on('request',lambda r:requests.append(r.url))
    page.goto('http://localhost:4178/?workspace=classic')
    page.get_by_role('button',name='Scope intelligence',exact=True).click()
    check('empty intelligence workspace offers actual review',page.get_by_role('heading',name='Begin with a real client request.').is_visible())
    page.get_by_role('button',name='Start review').click()
    old='Build a website. Budget $500. Add booking.'
    new='Build a website. Budget $900. No booking. Add contact form. Deadline 2027-02-01. Deadline 2027-03-01.'
    page.locator('#request').fill(old);page.get_by_role('button',name='Review request',exact=True).click()
    page.get_by_role('button',name='Scope intelligence',exact=True).click()
    page.get_by_role('button',name='Save scope version').click()
    check('version saved in memory',page.locator('.intelligence-strip').inner_text().find('1/8')>=0)
    check('initial version and current identical',page.locator('#scope-diff .diff-totals').inner_text().startswith('0'))
    page.get_by_role('button',name='Back to workbench').click()
    page.locator('#request').fill(new);page.once('dialog',lambda d:d.accept());page.get_by_role('button',name='Analyze as project revision',exact=True).click()
    page.get_by_role('button',name='Scope intelligence',exact=True).click()
    budget=page.locator('#scope-diff .diff-card').filter(has_text='Budget boundary')
    check('price changed $500 to $900',budget.locator('.diff-pair').inner_text().find('$500')>=0 and budget.locator('.diff-pair').inner_text().find('$900')>=0)
    check('booking change shown as explicit exclusion',page.locator('#scope-diff .diff-card').filter(has=page.locator('.diff-header strong',has_text='Booking feature')).inner_text().find('Excluded:')>=0)
    check('newly removed dependent is visible',page.locator('#scope-diff .diff-card').filter(has=page.locator('.diff-header strong',has_text='Booking model')).inner_text().find('Removed')>=0)
    with page.expect_download() as dl:page.get_by_role('button',name='Export change review').click()
    review=Path(dl.value.path()).read_text()
    check('actual change review export includes scope delta and review warning','REVIEW REQUIRED' in review and 'Before: $500' in review and 'After: $900' in review and 'Potential impact:' in review)
    check('conflict dates visibly compared',page.locator('.intelligence-module').filter(has=page.get_by_role('heading',name="Resolve, don't guess.")).locator('.conflict-preview button').count()==2)
    page.screenshot(path=str(OUT/'intelligence-diff-desktop.png'),full_page=True)
    page.get_by_role('button',name='Review conflicting decision').click()
    q=page.locator('.question').filter(has_text='What is the exact date')
    q.get_by_role('textbox',name='Your confirmed answer').fill('2027-03-01')
    q.get_by_role('button',name='Confirm answer').click()
    check('human resolution confirms field',page.locator('.ledger-card').filter(has_text='Delivery timing').locator('.badge').inner_text()=='Confirmed')
    page.get_by_role('button',name='Scope intelligence',exact=True).click()
    check('conflict count resolves after human review',page.get_by_text('No detected source conflicts').is_visible())
    page.get_by_role('button',name='Save scope version').click()
    check('two saved versions retained',page.locator('.intelligence-strip').inner_text().find('2/8')>=0)
    quote='Budget $900.';pos=new.index(quote)
    good={'field':'budget','proposed':'$900','origin':'model','span':{'sourceId':'S01','start':pos,'end':pos+len(quote),'quote':quote}}
    bad={**good,'proposed':'$10000'}
    page.locator('#candidate-json').fill(json.dumps([good,bad]))
    page.get_by_role('button',name='Verify proposals').click()
    check('real proposal gate accepts exact and rejects forged value',page.locator('.proposal-result').count()==2 and 'Verified explicit' in page.locator('.proposal-result').nth(0).inner_text() and 'Rejected' in page.locator('.proposal-result').nth(1).inner_text())
    page.locator('#candidate-json').fill('{bad JSON')
    page.get_by_role('button',name='Verify proposals').click()
    check('invalid candidate JSON visible',page.get_by_role('alert').is_visible())
    page.get_by_role('button',name='Run live local replay').click()
    check('actual local replay repeatability shown',page.locator('.live-replay').is_visible() and 'Repeatable: yes' in page.locator('.live-replay').inner_text())
    check('real benchmark charts visible',page.locator('meter').count()==8)
    page.screenshot(path=str(OUT/'intelligence-lab-desktop.png'),full_page=True)
    with page.expect_download() as dl:page.get_by_role('button',name='Export private archive').click()
    data=json.loads(Path(dl.value.path()).read_text())
    check('downloaded archive retains both original snapshots',len(data['snapshots'])==2 and data['snapshots'][0]['analysis']['sources'][0]['text']==old and data['snapshots'][1]['analysis']['sources'][0]['text']==new)
    check('no external network or data persistence',all(urlparse(r).hostname=='localhost' for r in requests) and page.evaluate('localStorage.length===0 && sessionStorage.length===0'))
    check('desktop no overflow or runtime errors',page.evaluate('document.documentElement.scrollWidth<=innerWidth') and not errors)
    page.get_by_role('button',name='Back to workbench').click()
    page.once('dialog',lambda d:d.accept())
    page.get_by_role('button',name='Clear session').click()
    page.get_by_role('button',name='Scope intelligence',exact=True).click()
    check('clear session removes active workspace',page.get_by_role('heading',name='Begin with a real client request.').is_visible())
    page.get_by_role('button',name='Start review').click()
    page.locator('#request').fill('वेबसाइट बनानी है। बजट पांच हजार रुपए।')
    page.get_by_role('button',name='Review request',exact=True).click()
    check('unsupported language caution displayed',page.get_by_text('English-first analysis:',exact=False).is_visible())
    check('unknown language input does not mark scope ready',page.locator('.readiness strong').inner_text()=='Blocked')
    ctx.close()
    for width in [320,390]:
        ctx=b.new_context(viewport={'width':width,'height':844},has_touch=True,is_mobile=True);ctx.route('**/*',route);page=ctx.new_page();page.goto('http://localhost:4178/?workspace=classic')
        page.locator('#request').fill('Build an API. Budget $500.');page.get_by_role('button',name='Review request',exact=True).click()
        page.get_by_role('button',name='Scope intelligence',exact=True).click()
        page.get_by_role('button',name='Save scope version').click()
        check(f'{width}px mobile intelligence workflow and no overflow',page.get_by_role('heading',name='What changed?').is_visible() and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        page.screenshot(path=str(OUT/f'intelligence-mobile-{width}.png'),full_page=True)
        ctx.close()
    b.close()
(OUT/'browser-intelligence-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Local Chromium fixture, configured static CSP; no public or physical-phone test.'},indent=2))
print(json.dumps({'passed':len(checks),'checks':checks},indent=2))
