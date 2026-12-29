from playwright.sync_api import sync_playwright
from pathlib import Path
import json
R=Path(__file__).resolve().parents[1];O=R/'test-results';checks=[]
def ck(n,c):assert c,n;checks.append(n)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',headless=True,args=['--no-sandbox'])
 for w,h in [(1440,900),(390,844),(320,844)]:
  c=b.new_context(viewport={'width':w,'height':h},is_mobile=w<600,has_touch=w<600);page=c.new_page();page.set_default_timeout(30000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://127.0.0.1:4192/')
  page.get_by_role('button',name='Method & evidence').click()
  studio=page.get_by_role('region',name='AI Reasoning Studio')
  with page.expect_response('**/api/nli-critique',timeout=30000) as response:studio.get_by_role('button',name='Compare independent paths').click()
  j=response.value.json();ck(f'{w} both actual pretrained CPU models',response.value.status==200 and len(j['models'])==2 and all(m['authority']=='advisory only' for m in j['models']))
  studio.get_by_text('PATH B · PRETRAINED CRITIC').wait_for()
  ck(f'{w} independent deterministic source conflict','1 conflicts' in studio.inner_text() and 'The deadline is May 16, 2027.' in studio.inner_text() and 'The deadline is May 17, 2027.' in studio.inner_text())
  page.wait_for_function("document.querySelector('.rs-model').innerText.includes('mDeBERTa')")
  ck(f'{w} actual model results shown',studio.get_by_text('mDeBERTa-v3-base int8',exact=False).count()>=2)
  if w==1440:studio.screenshot(path=str(O/'Final-Reasoning-Studio-Laptop.png'))
  else:studio.screenshot(path=str(O/f'Final-Reasoning-Studio-{w}.png'))
  studio.get_by_role('button',name='Leave open').click();ck(f'{w} human gate nonmutating',studio.get_by_role('status').inner_text()=='Left open. No decision recorded.')
  # The same browser navigates to the real integrated Research Agent.
  page.get_by_role('region',name='Proof Arena').get_by_role('button',name='Research Agent').click()
  agent=page.get_by_role('main',name='Research Agent')
  if w==1440:
   with page.expect_response('**/api/research-agent',timeout=60000) as resp:agent.get_by_role('button',name='Run live public research').click()
   live=resp.value.json()
   ck(f'{w} live agent actually discovers external public sources',resp.value.status==200 and live['mode']=='live public metadata' and len(live['queries'])>=3 and len(live['sources'])>=1 and not live['rawBriefTransmitted'] and not live['scopeMutated'])
   (O/'v15-live-agent-browser-evidence.json').write_text(json.dumps(live,indent=2))
   agent.get_by_text('Live source results',exact=True).wait_for();page.screenshot(path=str(O/'Final-Research-Agent-Laptop.png'),full_page=True)
  else:
   agent.get_by_role('button',name='Run saved source discovery').click();ck(f'{w} offline source discovery remains usable',agent.get_by_text('Saved public source metadata',exact=True).is_visible())
  ck(f'{w} no errors or horizontal overflow',not errors and page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  c.close()
 b.close()
(O/'final-live-integration-qa.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'scope':'Local browser, actual same-origin CPU inference and live public provider discovery; no deployment'},indent=2));print(len(checks))
