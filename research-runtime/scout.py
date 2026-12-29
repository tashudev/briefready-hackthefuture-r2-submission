"""Read-only public metadata scout, fixed topic queries; never uploads the project brief."""
import json,urllib.request,urllib.parse,concurrent.futures,datetime,sys
TOPICS={
 'traceability':('requirements traceability','software requirements traceability link recovery','sentence-transformers'),
 'ambiguity':('requirements ambiguity','natural language software requirements ambiguity detection','natural language inference'),
 'dependencies':('requirements dependency detection','software requirements dependency detection','sentence-transformers'),
 'multilingual':('multilingual natural language inference','multilingual natural language inference XNLI','multilingual nli')}
def utc():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def get(url):
 req=urllib.request.Request(url,headers={'User-Agent':'BriefReady-research-audit/1.0','Accept':'application/json'})
 with urllib.request.urlopen(req,timeout=12) as f:return json.loads(f.read(2_000_000))
DIRECT={'traceability':['awslabs/duvet','ardoco/ardoco'],'ambiguity':['OpenReqEU/prs-improving-requirements-quality','jonase-eldho/nlp_assignment'],'dependencies':['OpenReqEU/dependency-detection','ardoco/ardoco'],'multilingual':[]}
MODELS={'multilingual':['MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli','MoritzLaurer/mDeBERTa-v3-base-mnli-xnli'],'ambiguity':[],'traceability':[],'dependencies':[]}
def query(t,p):
 q=TOPICS[t];enc=urllib.parse.urlencode;items=[]
 if p=='github':
  found=[]
  for repo in DIRECT[t]:
   try:found.append(get('https://api.github.com/repos/'+repo))
   except Exception:pass
  try:found.extend(get('https://api.github.com/search/repositories?'+enc({'q':q[0]+' in:name,description','per_page':6,'sort':'stars'})).get('items',[]))
  except Exception:
   if not found:raise
  for x in found:
   items.append(dict(id=str(x['id']),name=x['full_name'],kind='repository',url=x['html_url'],description=(x.get('description') or '')[:300],license=(x.get('license') or {}).get('spdx_id') or 'unknown',archived=bool(x.get('archived')),topic=t,provider='GitHub',observedAt=utc()))
 elif p=='crossref':
  for x in get('https://api.crossref.org/works?'+enc({'query.bibliographic':q[1],'rows':4,'select':'DOI,title,publisher,published,type,license,URL'})).get('message',{}).get('items',[]):
   if x.get('DOI'):items.append(dict(id=x['DOI'],name=(x.get('title') or ['Untitled'])[0][:250],kind='paper',url='https://doi.org/'+x['DOI'],description=(x.get('publisher') or '')+' · '+(x.get('type') or ''),license=(x.get('license') or [{}])[0].get('URL','unknown'),archived=False,topic=t,provider='Crossref',observedAt=utc()))
 elif p=='huggingface':
  found=[]
  for m in MODELS[t]:
   try:found.append(get('https://huggingface.co/api/models/'+m))
   except Exception:pass
  try:found.extend(get('https://huggingface.co/api/models?'+enc({'search':q[2],'limit':5,'full':'true','sort':'downloads','direction':-1})))
  except Exception:
   if not found:raise
  for x in found:
   mid=x.get('id','')
   if mid:items.append(dict(id=mid,name=mid,kind='model',url='https://huggingface.co/'+mid,description=str(x.get('pipeline_tag') or '')+' · '+' '.join(str(y)for y in x.get('tags',[])[:8]),license=(x.get('cardData') or {}).get('license') or next((y[8:] for y in x.get('tags',[]) if y.startswith('license:')),'unknown'),archived=False,topic=t,provider='Hugging Face',observedAt=utc()))
 return dict(topic=t,provider=p,query=q[['github','crossref','huggingface'].index(p)],status='ok',items=items)
def run(topics):
 if not isinstance(topics,list) or not 1<=len(topics)<=2 or len(set(topics))!=len(topics) or any(x not in TOPICS for x in topics):raise ValueError('invalid generic topic identifiers')
 def safe(j):
  try:return query(*j)
  except Exception as e:return dict(topic=j[0],provider=j[1],query=TOPICS[j[0]][['github','crossref','huggingface'].index(j[1])],status='unavailable',error=type(e).__name__,items=[])
 with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:qs=list(pool.map(safe,[(t,p)for t in topics for p in ['github','crossref','huggingface']]))
 return dict(mode='live public metadata',observedAt=utc(),queries=qs,rawBriefTransmitted=False)
if __name__=='__main__':print(json.dumps(run(sys.argv[1:] or ['traceability','multilingual']),ensure_ascii=False,indent=2))
