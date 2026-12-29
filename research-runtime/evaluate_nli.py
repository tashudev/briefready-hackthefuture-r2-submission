from pathlib import Path
import json,statistics,sys
from nli import infer,model_ready,MODELS
R=Path(__file__).resolve().parent
suites={k:json.loads((R/f'nli-{k}.json').read_text())for k in ['frozen','fresh']}
out={'scope':'Synthetic raw NLI same pair benchmark; model outputs advisory, no production accuracy claim','models':[]}
for key in MODELS:
 if not model_ready(key):continue
 model={'key':key,'name':MODELS[key],'suites':{}}
 try:
  for label,rows in suites.items():
   rr=[dict(expected=e,premise=a,hypothesis=b,**infer(key,a,b))for e,a,b in rows]
   model['suites'][label]={'correct':sum(x['expected']==x['prediction']for x in rr),'total':len(rr),'medianMs':statistics.median(x['latencyMs']for x in rr),'falseContradictions':sum(x['prediction']=='contradiction' and x['expected']!='contradiction'for x in rr),'missedContradictions':sum(x['prediction']!='contradiction' and x['expected']=='contradiction'for x in rr),'rows':rr}
 except Exception as e:model['error']=type(e).__name__+': '+str(e)[:200]
 out['models'].append(model)
 print(key,[(n,x['correct'],x['total'],x['medianMs'])for n,x in model['suites'].items()],model.get('error',''))
(R.parent/'test-results/nli-two-model-comparison.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
