"""Keyboard and selected small-text contrast checks on the exact local build."""
from pathlib import Path
import json,os,mimetypes
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1];DIST=ROOT/'dist';OUT=ROOT/'test-results';results=[]
def check(name,cond):
    assert cond,name
    results.append(name)
def route(r):
    u=urlparse(r.request.url);f=DIST/(u.path.lstrip('/') or 'index.html')
    if u.hostname!='localhost' or not f.is_file() or DIST not in f.resolve().parents:r.abort();return
    r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
def tab_to(page,element,limit=110):
    for _ in range(limit):
        if element.evaluate('el=>document.activeElement===el'):return True
        page.keyboard.press('Tab')
    return False
def ratio(page,selector):
    return page.locator(selector).first.evaluate("""e=>{const rgb=s=>(s.match(/[\\d.]+/g)||[]).slice(0,3).map(Number);const lum=c=>c.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);let bg=e;while(bg&&getComputedStyle(bg).backgroundColor==='rgba(0, 0, 0, 0)')bg=bg.parentElement;const a=lum(rgb(getComputedStyle(e).color)),b=lum(rgb(bg?getComputedStyle(bg).backgroundColor:'rgb(255,255,255)'));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)}""")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('BRIEFREADY_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    c=b.new_context(viewport={'width':1440,'height':900});c.route('**/*',route);page=c.new_page();page.goto('http://localhost:4178/?workspace=classic')
    loc=page.locator('#request')
    check('keyboard reaches labelled intake',tab_to(page,loc))
    page.keyboard.insert_text('Build an API. Target users are operators. Budget $300. Deadline 2027-03-01.')
    button=page.get_by_role('button',name='Review request',exact=True)
    check('keyboard reaches review action',tab_to(page,button))
    check('focus indicator visible',button.evaluate("e=>getComputedStyle(e).outlineStyle!=='none' && parseFloat(getComputedStyle(e).outlineWidth)>=2"))
    page.keyboard.press('Enter')
    q=page.locator('.question').filter(has_text='What concrete conditions')
    ans=q.get_by_role('button',name='Answer',exact=True)
    check('keyboard reaches next decision answer',tab_to(page,ans))
    page.keyboard.press('Enter')
    text=q.get_by_role('textbox',name='Your confirmed answer')
    check('keyboard reaches labelled answer',tab_to(page,text))
    page.keyboard.insert_text('Returns valid JSON for the supplied input.')
    confirm=q.get_by_role('button',name='Confirm answer')
    check('keyboard reaches confirm action',tab_to(page,confirm))
    page.keyboard.press('Enter')
    check('keyboard-only interaction resolves readiness',page.locator('.readiness strong').inner_text()=='Ready to discuss')
    check('readiness change is announced semantically',page.locator('.readiness').get_attribute('aria-live')=='polite')
    check('confirmed badge text contrast >=4.5',ratio(page,'.badge.confirmed')>=4.5)
    check('review button text contrast >=4.5',ratio(page,'button.primary')>=4.5)
    c.close();b.close()
(OUT/'browser-keyboard-qa.json').write_text(json.dumps({'passed':len(results),'checks':results,'scope':'Keyboard flow and sampled contrast; no comprehensive WCAG certification or actual assistive technology test.'},indent=2))
print(results)
