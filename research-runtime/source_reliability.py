"""Two bounded public-metadata runs, then verify shortlist via official API metadata."""
from engine import execute
from scout import get,utc
from urllib.parse import quote
import json,time
from pathlib import Path
R=Path(__file__).resolve().parent
objective='Improve requirements traceability and dependency detection for project scope changes.'
runs=[]
for _ in range(2):
 start=time.perf_counter();r=execute(objective,'live')
 runs.append({'runId':r['runId'],'elapsedMs':round((time.perf_counter()-start)*1000),'queries':r['queries'],'sourceIds':[s['kind']+':'+s['id'] for s in r['sources']],'shortlisted':[s for s in r['sources'] if s['id'] in r['selected']]})
a,b=map(lambda r:set(r['sourceIds']),runs)
verify=[]
for s in runs[-1]['shortlisted']:
 try:
  if s['kind']=='repository':
   d=get('https://api.github.com/repos/'+s['name']);ok=d.get('full_name','').lower()==s['name'].lower();license=(d.get('license')or{}).get('spdx_id','unknown')
  elif s['kind']=='paper':
   d=get('https://api.crossref.org/works/'+quote(s['id'],safe='/'))['message'];ok=d.get('DOI','').lower()==s['id'].lower();license=(d.get('license')or[{}])[0].get('URL','unknown')
  elif s['kind']=='model':
   d=get('https://huggingface.co/api/models/'+s['id']);ok=d.get('id','').lower()==s['id'].lower();license=(d.get('cardData')or{}).get('license') or 'unknown'
  else:ok=False;license='unknown'
  verify.append({'name':s['name'],'url':s['url'],'identityVerified':ok,'declaredLicense':license,'observedAt':utc()})
 except Exception as e:verify.append({'name':s['name'],'url':s['url'],'identityVerified':False,'error':type(e).__name__})
report={'scope':'Two observed runs for the same generic objective; provider status, source ID overlap and direct API identity recheck; no long-term availability guarantee or legal license opinion','checkedAt':utc(),'runs':runs,'overlap':len(a&b),'union':len(a|b),'jaccard':round(len(a&b)/max(1,len(a|b)),3),'verified':verify,'queriesOk':sum(q['status']=='ok'for r in runs for q in r['queries']),'queriesTotal':sum(len(r['queries'])for r in runs)}
(R.parent/'test-results/source-reliability.json').write_text(json.dumps(report,indent=2,ensure_ascii=False));print(json.dumps({k:v for k,v in report.items()if k!='runs'},indent=2))
