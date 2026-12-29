import {analyze,extract,assertCandidate,type Analysis,type FieldId} from './engine.ts';
import {localScout} from './localScout.ts';
import {universe} from './mission.ts';
import hard from '../tests/recovery-hard-frozen.json' with {type:'json'};
import snapshotA from '../docs/research-agent/snapshot-a.json' with {type:'json'};
import snapshotB from '../docs/research-agent/snapshot-b.json' with {type:'json'};
export const cases=[
 {id:'approval',title:'Conditional money',text:'Build a website for clinic staff. Budget $1400 subject to approval. Deadline 2027-05-16. Add payment.',field:'budget',expect:'unclear'},
 {id:'date',title:'Invalid calendar',text:'Build an API for staff. Deadline 2027-02-30. Budget $900.',field:'deadline',expect:'unclear'},
 {id:'negation',title:'Explicit exclusion',text:'Build a website for staff. Payments must not be included in the product. Budget $900.',field:'payment',expect:'excluded'},
 {id:'ambiguous',title:'Competing amounts',text:'Build a website for staff. Budget $900 or $1100. Deadline 2027-05-16.',field:'budget',expect:'unclear'},
 {id:'control',title:'Explicit evidence',text:'Build a website for staff. Budget $900. Deadline 2027-05-16. Add payment.',field:'budget',expect:'confirmed'},
 {id:'hindi',title:'Hindi uncertainty',text:'Build an app for staff. Budget ₹50000 अभी तय नहीं है।',field:'budget',expect:'unclear'},
] as const;
type Case={id:string;title:string;text:string;field:FieldId;expect:string};
const freshCases:Case[]=hard.map(([field,expect,text],i)=>({id:'fresh-'+(i+1),title:'Unseen boundary '+(i+1),field:field as FieldId,expect,text}));
const normalize=(r:ReturnType<typeof analyze>['requirements'][number]|undefined)=>r?.excluded?'excluded':r?.status??'missing';
export function evaluateChallenge(c:Case){
 const source={id:'S01',kind:'request' as const,text:c.text};
 const candidates=extract(source),a=analyze(c.text),observed=normalize(a.requirements.find(x=>x.id===c.field));
 const baseline=candidates.some(x=>x.field===c.field)?'confirmed':'missing';
 const ai=localScout(a);
 const exact=a.requirements.flatMap(r=>r.spans).every(s=>a.sources.find(x=>x.id===s.sourceId)?.text.slice(s.start,s.end)===s.quote);
 const raw=candidates.find(x=>x.field===c.field);
 const forged=raw?{...raw,span:{...raw.span,quote:raw.span.quote+' fabricated'}}:null;
 const rejected=forged?assertCandidate(forged,[source])===null:true;
 return {case:c,baseline,observed,passed:observed===c.expect&&exact&&rejected,baselinePassed:baseline===c.expect,exact,rejected,aiCandidates:ai.length,analysis:a};
}
export function evaluateArena(){const start=performance.now(),rows=[...cases,...freshCases].map(evaluateChallenge);return {rows,baseline:rows.filter(r=>r.baselinePassed).length,verified:rows.filter(r=>r.passed).length,total:rows.length,latencyMs:Math.round((performance.now()-start)*100)/100,freshCount:freshCases.length,scope:'Synthetic fixtures; rules-only naive confirmation compared to evidence-gated rules. Local ML provides candidates, not approved values.'}}
const vocabulary:Record<string,RegExp>={traceability:/traceab|evidence|source|audit|acceptance/i,ambiguity:/ambigu|uncertain|clarif|contradic|conflict|negation|budget|approval/i,dependencies:/dependenc|impact|graph|change|risk/i,multilingual:/multilingual|hindi|hinglish|english|semantic|nli|हिंदी/i};
export function researchSnapshot(objective:string){
 const topics=Object.entries(vocabulary).map(([k,re])=>({k,score:re.test(objective)?1:0})).filter(x=>x.score).map(x=>x.k).slice(0,2);
 const queries=[...snapshotA.queries,...snapshotB.queries].filter(q=>topics.includes(q.topic));
 const ids=new Set<string>();const sources=queries.flatMap(q=>q.items).filter(x=>{const id=x.kind+':'+x.id;if(ids.has(id))return false;ids.add(id);return true});
 const shortlist=sources.filter(x=>/awslabs\/duvet|OpenReqEU\/dependency-detection|ardoco\/ardoco|MoritzLaurer\/multilingual-MiniLM/i.test(x.name)).slice(0,6);
 return {topics,queries:queries.map(q=>({provider:q.provider,topic:q.topic,status:q.status,count:q.items.length})),sources:shortlist,total:sources.length,origin:'saved public API snapshot; not live search',rawBriefTransmitted:false};
}
export function judgeRun(text:string,base?:Analysis|null){
 const start=performance.now();const a=analyze(text),source=a.sources[0];const candidates=extract(source),ai=localScout(a);
 const challenged=a.requirements.filter(r=>r.status!=='confirmed'&&candidates.some(c=>c.field===r.id));
 const receiptCount=a.requirements.flatMap(r=>r.spans).length;
 const exact=a.requirements.flatMap(r=>r.spans).every(s=>a.sources.find(x=>x.id===s.sourceId)?.text.slice(s.start,s.end)===s.quote);
 const raw=candidates[0],forged=raw?assertCandidate({...raw,span:{...raw.span,quote:raw.span.quote+' invented'}},[source])===null:null;
 const research=researchSnapshot(a.blockers.map(x=>x.label+' '+x.question).join(' ')+' requirements traceability ambiguity');
 return {analysis:a,naive:candidates.length,ai,challenged,receiptCount,exact,forged,research,impact:base?universe(base,a):null,latencyMs:Math.round((performance.now()-start)*100)/100,scopeMutated:false,decision:'Human review required'};
}
