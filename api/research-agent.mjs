// Read-only bounded public-metadata scout for protected previews.
// The user's raw brief is used only to select fixed generic topic IDs.
import comparison from '../docs/research-agent/nli-comparison.json' with {type:'json'};
const TOPICS={
 traceability:{signal:/\bevidence\b|traceab|audit|provenance|source|receipt|acceptance|requirement/gi,github:'requirements traceability',paper:'software requirements traceability link recovery',model:'sentence-transformers',repos:['awslabs/duvet','ardoco/ardoco'],models:[],terms:['traceability','trace link','requirements','evidence','provenance','coverage'],question:'How can every derived statement be traced to exact source evidence?'},
 ambiguity:{signal:/ambigu|uncertain|clarif|contradic|conflict|negation|vague|scope/gi,github:'requirements ambiguity',paper:'natural language software requirements ambiguity detection',model:'natural language inference',repos:['OpenReqEU/prs-improving-requirements-quality','jonase-eldho/nlp_assignment'],models:[],terms:['ambiguity','requirements','contradiction','uncertainty','nlp','nli'],question:'Which method detects missing, uncertain or conflicting requirements?'},
 dependencies:{signal:/dependenc|impact|graph|change|risk|relationship/gi,github:'requirements dependency detection',paper:'software requirements dependency detection',model:'sentence-transformers',repos:['OpenReqEU/dependency-detection','ardoco/ardoco'],models:[],terms:['dependency','dependencies','requirements','ontology','impact','graph','detection'],question:'How can typed dependencies expose the impact of a scope change?'},
 multilingual:{signal:/multilingual|hindi|hinglish|english|translation|nli|semantic|भाषा|हिंदी/gi,github:'multilingual natural language inference',paper:'multilingual natural language inference XNLI',model:'multilingual nli',repos:[],models:['MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli','MoritzLaurer/mDeBERTa-v3-base-mnli-xnli'],terms:['multilingual','xnli','nli','natural language inference','sentence-transformer','zero-shot'],question:'Which multilingual inference approach adds value without unsafe confirmations?'}
};
const allowed=new Set(['MIT','APACHE-2.0','BSD-2-CLAUSE','BSD-3-CLAUSE','ISC','CC0-1.0']);
const now=()=>new Date().toISOString();
const enc=o=>new URLSearchParams(o).toString();
const str=(v,n=300)=>typeof v==='string'?v.slice(0,n):'';
const safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(x);
export function planObjective(brief){
 if(typeof brief!=='string'||!brief.trim()||brief.length>3000)throw Error('Provide a 1–3000 character objective');
 const scores=Object.fromEntries(Object.entries(TOPICS).map(([k,v])=>[k,[...brief.matchAll(v.signal)].length]));
 const topics=Object.keys(scores).filter(k=>scores[k]>0).sort((a,b)=>scores[b]-scores[a]||a.localeCompare(b)).slice(0,2);
 return {topics,scores,status:topics.length?'ready':'clarification required',questions:topics.map(k=>TOPICS[k].question),reason:'Only allowlisted generic topics are sent to public providers.'};
}
async function get(url,fetcher){
 const r=await fetcher(url,{headers:{'User-Agent':'BriefReady-research-audit/1.0','Accept':'application/json'},signal:AbortSignal.timeout(8000),redirect:'error'});
 if(!r.ok)throw Error('HTTP '+r.status);const data=await r.text();if(data.length>2_000_000)throw Error('Response too large');return JSON.parse(data);
}
function mapRepo(x,topic){if(!safeId(x?.full_name)||!x.id)return null;return {id:String(x.id),name:x.full_name,kind:'repository',url:'https://github.com/'+x.full_name,description:str(x.description),license:str(x.license?.spdx_id)||'unknown',archived:x.archived===true,topic,provider:'GitHub',observedAt:now()}}
function mapPaper(x,topic){if(typeof x?.DOI!=='string'||!/^10\.\d{4,9}\/[^\s]+$/.test(x.DOI))return null;return {id:x.DOI,name:str(x.title?.[0],250)||'Untitled',kind:'paper',url:'https://doi.org/'+encodeURI(x.DOI),description:str(x.publisher)+' · '+str(x.type),license:str(x.license?.[0]?.URL)||'unknown',archived:false,topic,provider:'Crossref',observedAt:now()}}
function mapModel(x,topic){if(!safeId(x?.id))return null;return {id:x.id,name:x.id,kind:'model',url:'https://huggingface.co/'+x.id,description:str(x.pipeline_tag)+' · '+(Array.isArray(x.tags)?x.tags.slice(0,8).join(' '):''),license:str(x.cardData?.license)||str(x.tags?.find?.(t=>typeof t==='string'&&t.startsWith('license:'))?.slice(8))||'unknown',archived:false,topic,provider:'Hugging Face',observedAt:now()}}
async function query(topic,provider,fetcher){
 const t=TOPICS[topic];let requests=[],transform,queryText;
 if(provider==='github'){
  queryText=t.github;requests=[...t.repos.map(x=>({url:'https://api.github.com/repos/'+x,extract:x=>[x]})),{url:'https://api.github.com/search/repositories?'+enc({q:t.github+' in:name,description',per_page:'6',sort:'stars'}),extract:x=>x.items??[]}];transform=mapRepo;
 }else if(provider==='crossref'){
  queryText=t.paper;requests=[{url:'https://api.crossref.org/works?'+enc({'query.bibliographic':t.paper,rows:'4',select:'DOI,title,publisher,published,type,license,URL'}),extract:x=>x.message?.items??[]}];transform=mapPaper;
 }else{
  queryText=t.model;requests=[...t.models.map(x=>({url:'https://huggingface.co/api/models/'+x,extract:x=>[x]})),{url:'https://huggingface.co/api/models?'+enc({search:t.model,limit:'5',full:'true',sort:'downloads',direction:'-1'}),extract:x=>Array.isArray(x)?x:[]}];transform=mapModel;
 }
 const results=await Promise.allSettled(requests.map(async q=>q.extract(await get(q.url,fetcher))));
 const ok=results.filter(x=>x.status==='fulfilled');const items=ok.flatMap(x=>x.value).map(x=>transform(x,topic)).filter(Boolean);
 return {topic,provider,query:queryText,status:ok.length===requests.length?'ok':ok.length?'partial':'unavailable',subrequests:requests.length,successfulSubrequests:ok.length,count:items.length,items};
}
function assess(item){
 const t=TOPICS[item.topic],hay=(item.name+' '+item.description).toLowerCase(),matchedTerms=t.terms.filter(x=>hay.includes(x)),primaryAnchor=t.repos.concat(t.models).some(x=>x.toLowerCase()===item.name.toLowerCase());
 let disposition,reason;
 if(item.archived){disposition='rejected';reason='Archived repository.'}
 else if(!primaryAnchor&&(matchedTerms.length===0||(item.kind==='repository'&&matchedTerms.length<2))){disposition='rejected';reason='Insufficient metadata relevance.'}
 else if(item.kind==='paper'){disposition='reference only';reason='Bibliographic metadata; inspect original method and reuse rights.'}
 else if(!allowed.has(item.license.toUpperCase())||primaryAnchor&&matchedTerms.length===0){disposition='reference only';reason='Unknown or restricted license, or insufficient evidence. No code import.'}
 else if(item.kind==='model'){disposition='evaluation required';reason='Needs evaluation on the frozen project benchmark.'}
 else {disposition='candidate';reason='Relevant provider metadata and permissive declared license. Inspect and pin before use.'}
 return {...item,relevance:matchedTerms.length,matchedTerms,primaryAnchor,disposition,reason};
}
export async function researchRun(brief,fetcher=fetch){
 const plan=planObjective(brief),trace=[{stage:'plan',status:plan.status,detail:plan.reason}];
 if(!plan.topics.length)return {plan,trace,queries:[],sources:[],selected:[],models:[],state:'clarification required',scopeMutated:false,rawBriefTransmitted:false};
 const queries=await Promise.all(plan.topics.flatMap(t=>['github','crossref','huggingface'].map(p=>query(t,p,fetcher))));
 const allUnavailable=queries.every(q=>q.status==='unavailable');
 const map=new Map();for(const q of queries)for(const x of q.items){const k=x.kind+':'+x.id;if(!map.has(k))map.set(k,assess(x))}
 const priority={candidate:0,'evaluation required':1,'reference only':2,rejected:3},sources=[...map.values()].sort((a,b)=>priority[a.disposition]-priority[b.disposition]||b.relevance-a.relevance||a.name.localeCompare(b.name));
 const selected=[];for(const topic of plan.topics)for(const kind of ['repository','paper','model']){const x=sources.filter(x=>x.topic===topic&&x.kind===kind&&x.disposition!=='rejected').sort((a,b)=>Number(b.primaryAnchor)-Number(a.primaryAnchor)||priority[a.disposition]-priority[b.disposition]||b.relevance-a.relevance)[0];if(x)selected.push(x.id)}
 trace.push({stage:'scout',status:'live public metadata',detail:queries.filter(x=>x.status==='ok').length+'/'+queries.length+' complete provider queries; partial and unavailable queries shown separately.'},{stage:'verify',status:allUnavailable?'unavailable':'complete',detail:allUnavailable?'No provider records received; no current metadata was verified.':sources.length+' unique metadata records inspected for relevance, declared license and archive state.'},{stage:'evaluate',status:'evaluation required',detail:'Discovered models are not evaluated automatically. Refer to actual independent model benchmarks.'},{stage:'recommend',status:allUnavailable?'unavailable':'proposed',detail:selected.length+' shortlisted for human inspection.'},{stage:'approval',status:'required',detail:'No code, model or scope change executed.'});
 const counts=Object.fromEntries(Object.keys(priority).map(k=>[k,sources.filter(x=>x.disposition===k).length]));
 return {plan,trace,queries:queries.map(({items,...q})=>q),sources,selected,models:comparison.models.map(m=>({model:m.name,correct:m.suites.fresh.correct,total:m.suites.fresh.total,task:'Fresh NLI sentence-pair classification',status:'Measured local CPU benchmark; advisory only, not hosted inference'})),questions:plan.questions,state:allUnavailable?'providers unavailable':'approval required',scopeMutated:false,rawBriefTransmitted:false,mode:'live public metadata',runId:crypto.randomUUID(),ablation:{unfilteredScouting:sources.length,prequalified:counts.candidate,evaluationRequired:counts['evaluation required'],referenceOnly:counts['reference only'],rejected:counts.rejected,note:'Metadata filtering only; not a measured business impact.'}};
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json');
 if(req.method!=='POST'){res.status(405).json({error:'POST required'});return}
 try{let x=req.body;if(typeof x==='string')x=JSON.parse(x);if(!x||x.consent!==true||x.mode!=='live'||typeof x.brief!=='string'||x.brief.length>3000){res.status(400).json({error:'Explicit consent and supported objective required'});return}
 res.status(200).json(await researchRun(x.brief));}catch{res.status(503).json({error:'Public source research unavailable; saved metadata remains distinct.'})}
}
