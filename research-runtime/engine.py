"""Bounded agent orchestration with inspectable decisions. No arbitrary tools."""
import re,json,hashlib
from pathlib import Path
from scout import TOPICS,DIRECT,MODELS,run,utc
ROOT=Path(__file__).resolve().parent
SIGNALS={
'traceability':r'\bevidence\b|traceab|audit|provenance|source|receipt|acceptance|requirement',
'ambiguity':r'ambigu|uncertain|clarif|contradic|conflict|negation|vague|scope',
'dependencies':r'dependenc|impact|graph|change|risk|relationship',
'multilingual':r'multilingual|hindi|hinglish|english|translation|nli|semantic|भाषा|हिंदी'}
RELEVANCE={
'traceability':('traceability','trace link','requirements','evidence','provenance','coverage'),
'ambiguity':('ambiguity','requirements','contradiction','uncertainty','nlp','nli'),
'dependencies':('dependency','dependencies','requirements','ontology','impact','graph','detection'),
'multilingual':('multilingual','xnli','nli','natural language inference','sentence-transformer','zero-shot')}
PERMISSIVE={'MIT','APACHE-2.0','BSD-2-CLAUSE','BSD-3-CLAUSE','ISC','CC0-1.0'}
QUESTIONS={
'traceability':'How can every derived statement be traced to exact source evidence?',
'ambiguity':'Which method detects missing, uncertain or conflicting requirements?',
'dependencies':'How can typed dependencies expose the actual impact of a scope change?',
'multilingual':'Which multilingual inference approach adds value without unsafe confirmations?'}
def plan(brief):
 if not isinstance(brief,str) or not 1<=len(brief.strip())<=3000:raise ValueError('Provide a research objective of 1–3000 characters.')
 scores={k:len(re.findall(v,brief,re.I)) for k,v in SIGNALS.items()}
 chosen=[k for k,v in sorted(scores.items(),key=lambda a:(-a[1],a[0])) if v>0][:2]
 if not chosen:return {'topics':[],'questions':[],'status':'clarification required','scores':scores,'reason':'No supported research objective found. Choose traceability, ambiguity, dependencies or multilingual inference.'}
 return {'topics':chosen,'questions':[QUESTIONS[k] for k in chosen],'status':'ready','scores':scores,'reason':'Local topic matching; only allowlisted topic IDs are sent to the scout.'}
def cached(topics):
 queries=[]
 for name in ['snapshot-a.json','snapshot-b.json']:
  path=ROOT/name
  try:
   data=json.loads(path.read_text());queries.extend(q for q in data['queries'] if q['topic'] in topics)
  except Exception:pass
 return {'mode':'saved public metadata snapshot','observedAt':utc(),'queries':queries,'rawBriefTransmitted':False}
def assess(item):
 combined=(item['name']+' '+item.get('description','')).lower()
 matches=[x for x in RELEVANCE[item['topic']] if x in combined]
 score=len(matches);lic=str(item.get('license','unknown')).upper();kind=item['kind'];primary=item['name'].lower() in [x.lower() for x in DIRECT[item['topic']]+MODELS[item['topic']]]
 if item.get('archived'):state,reason='rejected','Archived repository; do not choose as an active dependency.'
 elif not primary and (score==0 or (kind=='repository' and score<2)):state,reason='rejected','Insufficient objective matches in provider metadata; inspect only if new evidence emerges.'
 elif primary and score==0:state,reason='reference only','Known primary research anchor; metadata alone cannot establish suitability. Inspect original method and license.'
 elif kind=='paper':state,reason='reference only','Bibliographic metadata verified; full method and reuse rights need review before adapting.'
 elif lic not in PERMISSIVE:state,reason='reference only','License is unknown or not on the conservative reuse allowlist; no imported code or weights.'
 elif kind=='model':state,reason='evaluation required','License metadata permits consideration, but model has not passed this project benchmark.'
 else:state,reason='candidate','Relevant public metadata and permissive license; inspect code and pin the version before reuse.'
 return dict(**item,relevance=score,primaryAnchor=primary,matchedTerms=matches,disposition=state,reason=reason)
def execute(brief,mode='snapshot'):
 p=plan(brief);trace=[dict(stage='plan',status=p['status'],detail=p['reason'])]
 if not p['topics']:return {'plan':p,'trace':trace,'sources':[],'selected':[],'questions':[],'state':'clarification required','scopeMutated':False}
 data=run(p['topics']) if mode=='live' else cached(p['topics'])
 trace.append(dict(stage='scout',status=data['mode'],detail=f"{sum(q['status']=='ok' for q in data['queries'])}/{len(data['queries'])} provider queries completed; generic topic requests only."))
 flat=[];seen=set()
 for q in data['queries']:
  for item in q['items']:
   key=(item['kind'],item['id'])
   if key in seen:continue
   seen.add(key);flat.append(assess(item))
 priority={'candidate':0,'evaluation required':1,'reference only':2,'rejected':3}
 flat.sort(key=lambda x:(priority[x['disposition']],-x['relevance'],x['name'].lower()))
 selected=[]
 for t in p['topics']:
  choices=sorted([x for x in flat if x['topic']==t and x['disposition']!='rejected'],key=lambda x:(not x['primaryAnchor'],priority[x['disposition']],-x['relevance']))
  for kind in ['repository','paper','model']:
   top=next((x for x in choices if x['kind']==kind),None)
   if top:selected.append(top['id'])
 trace.append(dict(stage='verify',status='complete',detail=f"{len(flat)} unique records checked for topic relevance, lifecycle and declared license; '{'candidate'}' is not code approval."))
 # Historical actual measurements are separated by benchmark task. No fabricated model comparison.
 models=[{'model':'Original local TF-IDF','task':'multilingual field suggestion','correct':6,'total':16,'status':'historical measured; synthetic'},
 {'model':'Unicode local TF-IDF','task':'multilingual field suggestion','correct':16,'total':16,'status':'historical measured; synthetic'},
 {'model':'External MiniLM int8','task':'NLI sentence-pair classification','correct':10,'total':18,'status':'historical measured; different task; advisory only'}]
 try:
  for m in json.loads((ROOT.parent/'docs/research-agent/nli-comparison.json').read_text())['models']:
   z=m['suites']['fresh'];models.append({'model':m['name'],'task':'fresh NLI pair classification','correct':z['correct'],'total':z['total'],'status':'actual recovered CPU benchmark · median '+str(round(z['medianMs'],2))+' ms · advisory'})
 except Exception:pass
 trace.append(dict(stage='evaluate',status='partial evidence',detail='Historical measured local results kept separate by task. Newly discovered models require actual rerun on the frozen benchmark.'))
 trace.append(dict(stage='recommend',status='proposed',detail=f"{len(selected)} evidence-backed candidates for human inspection. No new model or imported algorithm selected as production-ready."))
 trace.append(dict(stage='approval',status='required',detail='Inspect candidate source/license and benchmark before approving an implementation plan. No project edits performed.'))
 return {'plan':p,'trace':trace,'queries':[{k:v for k,v in q.items() if k!='items'}|{'count':len(q['items'])} for q in data['queries']],'sources':flat,'selected':selected,'models':models,'questions':p['questions'],'state':'approval required','scopeMutated':False,'rawBriefTransmitted':False,'mode':data['mode'],'runId':hashlib.sha256(json.dumps([p['topics'],data['observedAt'],selected]).encode()).hexdigest()[:12],
 'ablation':{'unfilteredScouting':len(flat),'prequalified':sum(x['disposition']=='candidate' for x in flat),'evaluationRequired':sum(x['disposition']=='evaluation required' for x in flat),'referenceOnly':sum(x['disposition']=='reference only' for x in flat),'rejected':sum(x['disposition']=='rejected' for x in flat),'note':'Counts describe verification filtering, not a measured business impact.'}}
