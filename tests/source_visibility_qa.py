from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import json,mimetypes
R=Path(__file__).resolve().parents[1];D=R/'dist';O=R/'test-results';checks=[];ratios=[]
def ck(n,c):assert c,n;checks.append(n)
def route(r):
 u=urlparse(r.request.url);f=D/(u.path.lstrip('/')or'index.html')
 if u.hostname!='localhost' or not f.is_file() or D not in f.resolve().parents:r.abort();return
 r.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(f.name)[0]or'application/octet-stream')
ratio_js="""el=>{const rgb=s=>s.match(/[0-9.]+/g).slice(0,3).map(Number);const lum=s=>rgb(s).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);const fg=getComputedStyle(el).color;let b=el,bg;while(b){bg=getComputedStyle(b).backgroundColor;if(bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')break;b=b.parentElement}const x=lum(fg),y=lum(bg);return {ratio:(Math.max(x,y)+.05)/(Math.min(x,y)+.05),fg,bg,size:getComputedStyle(el).fontSize}}"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);c.route('**/*',route);page=c.new_page();page.goto('http://localhost:4178/')
  page.get_by_role('button',name='Method & evidence').click()
  page.get_by_role('region',name='Proof Arena').get_by_role('button',name='Research Agent').click()
  agent=page.get_by_role('main',name='Research Agent')
  health=agent.get_by_role('region',name='Source Health')
  ck(f'{w} actual source health visible','12/12' in health.inner_text() and '27/27' in health.inner_text() and '4/4' in health.inner_text())
  agent.get_by_role('button',name='Run saved source discovery').click()
  row=agent.locator('.rw-coverage').first
  for loc in [row.locator('button'),row.locator('span'),health.locator('.ra-health-metrics b').first,agent.locator('.ra-trace-step small').first]:
   v=loc.evaluate(ratio_js);ratios.append({'width':w,**v});ck(f'{w} contrast {v["fg"]} on {v["bg"]} >= 4.5',v['ratio']>=4.5)
  page.evaluate('scrollTo(0,0)');page.screenshot(path=str(O/f'Source-Health-{w}.png'),full_page=False)
  agent.locator('.rw-canvas').screenshot(path=str(O/f'Source-List-{w}.png'))
  ck(f'{w} no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'source-visibility-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'ratios':ratios},indent=2));print(len(checks),'checks, min contrast',min(x['ratio']for x in ratios))
