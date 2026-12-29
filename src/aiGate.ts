import {createAssertionGate,extract,indexedSourceClauses,type Analysis,type FieldId} from './engine.ts';
export type IndexedProposal={clauseId:string;field:string;reason:string;question:string};
export type IndexedReview={clauseId:string;field:string;quote:string;status:'Verified existing evidence'|'Unclear existing evidence'|'New suggestion — review manually'|'Rejected';reason:string;question:string};
const knownFields=['deliverable','audience','pages','style','deadline','budget','acceptance','content','hosting','contact','contactDestination','booking','bookingType','bookingCancellation','payment','paymentMethod','paymentRefund','auth','charts','tracking','offline','input','output','technology','security','performance','language'];
export function prepareIndexedRequest(analysis:Analysis){
 return indexedSourceClauses(analysis.sources[0]).map(c=>({id:c.id,text:c.span.quote}));
}
export function evaluateIndexedProposals(raw:unknown,analysis:Analysis):IndexedReview[]{
 if(!Array.isArray(raw)||raw.length>30)throw new Error('AI response must be an array of at most 30 proposals.');
 const clauses=indexedSourceClauses(analysis.sources[0]);const rules=extract(analysis.sources[0]);const gate=createAssertionGate([analysis.sources[0]]);
 const seen=new Set<string>();
 return raw.map(value=>{
  const v=value&&typeof value==='object'?value as Partial<IndexedProposal>:{};
  const clauseId=typeof v.clauseId==='string'?v.clauseId:'?',field=typeof v.field==='string'?v.field:'?';
  const c=clauses.find(x=>x.id===clauseId),key=clauseId+':'+field;
  if(!c||!knownFields.includes(field)||seen.has(key)||typeof v.reason!=='string'||v.reason.length>500||typeof v.question!=='string'||!v.question.trim()||v.question.length>350){
   return {clauseId,field,quote:'',status:'Rejected',reason:'Invalid clause ID, field, duplicate, or response shape.',question:''};
  }
  seen.add(key);
  // Never trust model-provided values or offsets. Deterministic candidate carries exact source.
  const existing=rules.find(x=>x.field===field&&x.span.start===c.span.start&&x.span.end===c.span.end);
  const checked=existing?gate({...existing,origin:'model'}):null;
  return {clauseId,field,quote:c.span.quote,status:checked?(checked.status==='confirmed'?'Verified existing evidence':'Unclear existing evidence'):'New suggestion — review manually',reason:checked?'Existing deterministic evidence corroborated. No state change.':'Model identified possible relevance; current semantic policy cannot confirm it. '+v.reason,question:v.question};
 });
}
export async function requestAdaption(analysis:Analysis,consent:boolean,fetcher:typeof fetch=fetch){
 if(!consent)throw new Error('Explicit consent is required before sending source clauses to Adaption.');
 const clauses=prepareIndexedRequest(analysis);
 if(!clauses.length)throw new Error('No source clauses to review.');
 const res=await fetcher('/api/adaption-scout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({consent:true,clauses}),signal:AbortSignal.timeout(25000)});
 if(!res.ok)throw new Error('Hosted AI unavailable; offline analysis remains intact.');
 const data:unknown=await res.json();
 if(!data||typeof data!=='object'||!('proposals' in data))throw new Error('Invalid provider response; offline analysis remains intact.');
 return evaluateIndexedProposals(data.proposals,analysis);
}
