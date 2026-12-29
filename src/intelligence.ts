/** Scope Intelligence: pure, local and bounded revision/proposal/evaluation utilities. */
import {analyze,createAssertionGate,type Analysis,type FieldId,type Requirement} from './engine.ts';
export const SNAPSHOT_LIMIT=8;
export type Snapshot={id:string;label:string;at:string;analysis:Analysis};
export type Change={field:FieldId;label:string;kind:'Added'|'Removed'|'Changed'|'Evidence changed';before:Requirement|null;after:Requirement|null;impact:string[]};
export function makeSnapshot(analysis:Analysis,id:string,at=new Date().toISOString()):Snapshot{
 return {id,label:'Scope '+id,at,analysis:structuredClone(analysis)};
}
export function appendSnapshot(history:Snapshot[],snapshot:Snapshot):Snapshot[]{
 // Bounded in-memory history. Refuse to evict evidence silently.
 if(history.length>=SNAPSHOT_LIMIT)throw new Error('Eight saved snapshots maximum. Export the archive or clear the session.');
 if(history.some(r=>r.id===snapshot.id))throw new Error('Duplicate revision ID.');
 return [...history,snapshot];
}
const semantic=(r:Requirement)=>JSON.stringify([r.status,r.value?.trim().toLowerCase().replace(/\s+/g,' '),r.excluded,r.decision]);
const evidence=(r:Requirement)=>JSON.stringify(r.spans.map(s=>[s.sourceId,s.quote]));
export function compareScope(before:Analysis,after:Analysis):Change[]{
 const fields=new Set([...before.requirements.map(r=>r.id),...after.requirements.map(r=>r.id)]);
 return [...fields].flatMap(field=>{
  const a=before.requirements.find(r=>r.id===field)??null,b=after.requirements.find(r=>r.id===field)??null;
  const kind:Change['kind']|null=!a?'Added':!b?'Removed':semantic(a)!==semantic(b)?'Changed':evidence(a)!==evidence(b)?'Evidence changed':null;
  if(!kind)return [];
  const dependent=[...before.dependencyEdges,...after.dependencyEdges].filter(e=>e.from===field).map(e=>after.requirements.find(r=>r.id===e.to)?.label??before.requirements.find(r=>r.id===e.to)?.label??e.to);
  return [{field,label:b?.label??a!.label,kind,before:a,after:b,impact:[...new Set([...(a?.blocks??[]),...(b?.blocks??[]),...dependent])]}];
 });
}
export function archiveJson(history:Snapshot[],current:Analysis):string{
 return JSON.stringify({format:'briefready-scope-archive-v1',notice:'Private source text is included. Review before sharing. Not a contract.',snapshots:history,current},null,2);
}
export type ProposalResult={index:number;field:string;status:'Verified explicit'|'Unclear'|'Rejected';reason:string;quote?:string};
export function reviewModelProposals(raw:string,analysis:Analysis):ProposalResult[]{
 if(raw.length>24000)throw new Error('Proposal input exceeds 24,000 characters.');
 let parsed:unknown;try{parsed=JSON.parse(raw);}catch{throw new Error('Invalid JSON. Paste an array of proposed candidate records.');}
 if(!Array.isArray(parsed)||parsed.length>30)throw new Error('Expected an array of at most 30 candidates.');
 const gate=createAssertionGate(analysis.sources.filter(s=>s.kind==='request'));
 return parsed.map((value,index)=>{
  const c=value&&typeof value==='object'?value as Record<string,unknown>:{};
  const field=typeof c.field==='string'?c.field:'Unknown field';
  // An external proposal is never allowed to impersonate a human decision.
  const v=c.origin==='model'?gate(c):null;
  return v?{index,field,status:v.status==='confirmed'?'Verified explicit':'Unclear',reason:'Exact clause and current semantic rule validated; no automatic change to ledger.',quote:v.span.quote}:{index,field,status:'Rejected',reason:'Invalid origin, field, quote, span or unsupported claim.'};
 });
}
export function runLocalReplay(text:string,runs=9){
 const count=Math.max(1,Math.min(20,Math.floor(runs)));const times:number[]=[];
 let serialized='',consistent=true,exact=0,total=0;
 for(let i=0;i<count;i++){
  const start=performance.now();const a=analyze(text);times.push(performance.now()-start);
  const s=JSON.stringify(a);if(i===0)serialized=s;else if(s!==serialized)consistent=false;
  if(i===0)for(const r of a.requirements.filter(x=>x.status==='confirmed'))for(const span of r.spans){total++;if(a.sources.find(x=>x.id===span.sourceId)?.text.slice(span.start,span.end)===span.quote)exact++;}
 }
 times.sort((a,b)=>a-b);
 return {runs:count,p50Ms:times[Math.ceil(count*.5)-1],p95Ms:times[Math.ceil(count*.95)-1],consistent,exact,total,characters:text.length};
}

/** Shareable human review artifact. Scope values can contain client data, so
 * the UI labels this as an explicitly downloaded review, never a contract. */
export function changeReview(before:Snapshot,after:Analysis):string{
 const changes=compareScope(before.analysis,after);
 const describe=(r:Requirement|null)=>!r?'Not tracked':r.status==='confirmed'?(r.excluded?'Excluded: ':'')+(r.value??''):`${r.status.toUpperCase()} — ${r.reason}`;
 const actions=changes.filter(x=>x.kind!=='Evidence changed');
 return [
 '# BriefReady — Scope change review',
 `Baseline: ${before.label} · ${before.at}`,
 `Current readiness: ${after.readiness}`,
 'REVIEW REQUIRED — this document records differences, not agreement, pricing, or a signed commitment.',
 '',
 '## Change summary',`${changes.length} tracked changes; ${actions.length} potential scope/decision changes requiring review.`,
 '',
 ...changes.flatMap(c=>[
 `### ${c.label} — ${c.kind}`,`Before: ${describe(c.before)}`,`After: ${describe(c.after)}`,
 `Potential impact: ${c.impact.join(', ')||'Review scope'}`,
 ...(c.after?.status!=='confirmed'&&c.after?[ 'Open decision: '+c.after.question ]:[]),
 'Action: '+(c.kind==='Evidence changed'?'Verify updated wording.':'Confirm the change and its impact with the client.'),''
 ]),
 '## Current unresolved blockers',...(after.blockers.length?after.blockers.map(r=>'- '+r.question):['No tracked required blocker; review any additional needs.']),
 '', 'No raw request text or exact receipts are included in this separate change review. Individual scope values may still include client information. Review before sharing.'
 ].join('\n')
}

export type CrashScenario={id:string;field:FieldId;title:string;hypothesis:string;question:string;impact:string[];status:'Open risk'|'Needs clarification'};
const SCENARIOS:{field:FieldId;parent?:FieldId;title:string;hypothesis:string}[]=[
 {field:'bookingCancellation',parent:'booking',title:'Cancellation dispute',hypothesis:'A customer cancels after reserving capacity. Without an agreed cancellation window and slot behavior, availability and support expectations may conflict.'},
 {field:'bookingType',parent:'booking',title:'Wrong booking model',hypothesis:'A developer builds appointment slots but the client expects event reservations. Inventory and acceptance behavior may differ.'},
 {field:'paymentRefund',parent:'payment',title:'Refund disagreement',hypothesis:'A payment must be reversed; without refund policy and approval rules, client and developer may disagree about responsibility.'},
 {field:'paymentMethod',parent:'payment',title:'Checkout mismatch',hypothesis:'The implementation supports one payment method while the client expects another. Checkout and reconciliation may need rework.'},
 {field:'contactDestination',parent:'contact',title:'Lost inquiries',hypothesis:'A customer submits the contact form but the agreed recipient or destination is undefined.'},
 {field:'hosting',title:'Launch ownership gap',hypothesis:'Delivery is ready but the deployment owner and hosting arrangement are not agreed.'},
 {field:'acceptance',title:'Definition-of-done dispute',hypothesis:'The developer considers the project complete, but the client expects an unagreed test or outcome.'},
 {field:'deadline',title:'Delivery expectation mismatch',hypothesis:'The client and developer use different interpretations of the delivery window.'},
 {field:'budget',title:'Budget boundary dispute',hypothesis:'The parties disagree over whether an added requirement is included in the agreed budget.'},
];
export function crashScenarios(a:Analysis):CrashScenario[]{
 return SCENARIOS.flatMap(s=>{
  const r=a.requirements.find(x=>x.id===s.field),parent=s.parent?a.requirements.find(x=>x.id===s.parent):null;
  if(!r||r.status==='confirmed'||parent?.excluded||(s.parent&&!parent))return [];
  return [{id:'risk-'+s.field,field:s.field,title:s.title,hypothesis:s.hypothesis,question:r.question,impact:r.blocks,status:r.status==='missing'?'Open risk':'Needs clarification'}];
 });
}
export type AcceptanceProposal={id:string;field:FieldId;label:string;condition:string;evidence:Requirement['spans'];origin:'proposal'};
export type AcceptanceReview=Record<string,{condition:string;state:'approved'|'rejected'|'draft'}>;
const CONDITION:Partial<Record<FieldId,string>>={
 deliverable:'Demonstrate the agreed deliverable opening and completing its primary workflow. Confirm the specific pass/fail steps.',
 booking:'Complete one agreed booking workflow; verify reservation state and availability after the action.',
 bookingType:'Demonstrate the agreed booking model using a representative valid and invalid reservation.',
 bookingCancellation:'Exercise one cancellation within and one outside the agreed rules; verify slot/state behavior.',
 payment:'Exercise a successful and unsuccessful payment attempt in a safe test environment; verify resulting state.',
 paymentMethod:'Demonstrate the agreed payment method using test credentials; verify transaction outcome.',
 paymentRefund:'Exercise an allowed and disallowed test refund; verify state and recorded authorization.',
 contact:'Submit valid and invalid contact form input; verify validation and agreed destination.',
 contactDestination:'Submit a fictional inquiry and verify arrival at the agreed destination using a test environment.',
 budget:'Compare the proposed deliverables against the agreed budget boundary before approving changes.',
 deadline:'Compare the delivery plan and agreed delivery window; obtain explicit schedule confirmation.',
 acceptance:'Demonstrate the explicitly stated success criteria and record the agreed pass/fail outcomes.',
 auth:'Exercise an authorized and unauthorized access path in a test environment.',
 output:'Export representative data in the agreed format and validate that it can be read.',
 input:'Import representative valid and invalid data in the agreed format and check handling.',
 performance:'Run an agreed workload and environment; compare measured results with the stated target.',
 security:'Agree a concrete security test plan before claiming controls are satisfied.',
};
export function generateAcceptance(a:Analysis):AcceptanceProposal[]{
 return a.requirements.filter(r=>r.status==='confirmed'&&!r.excluded&&r.spans.length>0).map(r=>({id:'AT-'+r.id,field:r.id,label:r.label,condition:CONDITION[r.id]??'Review '+r.label+' against its exact agreed statement and specify a reproducible pass/fail example before acceptance.',evidence:structuredClone(r.spans),origin:'proposal'}));
}
export function acceptanceReviewText(a:Analysis,reviews:AcceptanceReview):string{
 return ['# BriefReady — Proposed acceptance test plan','These are proposed review conditions, not executed test results, contracts, or an assertion that the project is complete.','',...generateAcceptance(a).flatMap(p=>[p.id+' · '+p.label, 'Status: '+(reviews[p.id]?.state==='approved'?'Reviewer-approved condition (not executed)':reviews[p.id]?.state==='rejected'?'Rejected / revisit':'Proposed / not agreed'),reviews[p.id]?.condition??p.condition,...p.evidence.map(s=>'Evidence '+s.sourceId+' ['+s.start+','+s.end+'): '+s.quote),''])].join('\n')
}
