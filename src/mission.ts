import {analyze,type Analysis,type FieldId,type Requirement} from './engine.ts';
import {compareScope,crashScenarios,generateAcceptance} from './intelligence.ts';
import {scopeDebt} from './scopeDebt.ts';
export const UNIVERSE_EXAMPLE={
 baseline:'Build a website for clinic staff. 3 pages: home, services and bookings. Add appointment booking and payment. Payment method UPI. Budget $1400. Deadline 2027-05-16. Hosting on Vercel. Client supplies content. Booking cancellation allowed until 24 hours before and release the slot. Refunds allowed within 7 days through the original channel, authorized by clinic owner. Acceptance criteria: staff can create appointments and receive confirmation.',
 request:'Build a website for clinic staff. 4 pages: home, services, bookings and reports. Add appointment booking, waiting list, and payment. Payment method UPI. Add authentication. Budget TBD. Deadline 2027-05-16. Hosting on Vercel. Client supplies content. Acceptance criteria: staff can create appointments and receive confirmation.',
 alternative:'Build a website for clinic staff. 4 pages: home, services, bookings and reports. Add appointment booking. No payment. Add authentication. Budget $1800. Deadline 2027-05-16. Hosting on Vercel. Client supplies content. Booking cancellation allowed until 48 hours before and release the slot. Acceptance criteria: staff can create appointments and receive confirmation.'
};
export type Node={id:string;field:FieldId;ring:1|2|3;type:'change'|'dependency'|'risk'|'acceptance';label:string;state:string;before?:Requirement|null;after?:Requirement|null;detail:string};
export type Edge={from:string;to:string;type:'diff'|'dependency'|'derived'};
export function metrics(a:Analysis){return {blockers:a.blockers.length,confirmed:a.counts.confirmed,links:a.dependencyEdges.length,risks:crashScenarios(a).length,acceptance:generateAcceptance(a).length}}
const req=(a:Analysis,f:FieldId)=>a.requirements.find(r=>r.id===f)??null;
export function universe(base:Analysis,after:Analysis){
 const changes=compareScope(base,after),semantic=changes.filter(c=>c.kind!=='Evidence changed');
 const seeds=(semantic.length?semantic:changes).map(c=>c.field);
 const graph=[...new Map([...base.dependencyEdges,...after.dependencyEdges].map(e=>[e.from+'>'+e.to,e])).values()];
 const closure=(field:FieldId)=>{const seen=new Set<FieldId>();const q=[field];while(q.length){const x=q.pop()!;for(const e of graph)if(e.from===x&&!seen.has(e.to)){seen.add(e.to);q.push(e.to)}}seen.delete(field);return seen};
 const roots=new Set(seeds.filter(f=>!seeds.some(other=>other!==f&&closure(other).has(f))));if(!roots.size)seeds.forEach(f=>roots.add(f));
 const descendants=new Set<FieldId>();roots.forEach(f=>closure(f).forEach(x=>{if(!roots.has(x))descendants.add(x)}));
 const impacted=new Set([...roots,...descendants]),nodes:Node[]=[],edges:Edge[]=[];
 for(const f of roots){const c=changes.find(x=>x.field===f)!;nodes.push({id:'field-'+f,field:f,ring:1,type:'change',label:c.label,state:c.kind,detail:'Actual scoped difference.',before:c.before,after:c.after});edges.push({from:'center',to:'field-'+f,type:'diff'})}
 for(const f of descendants){const a=req(base,f),b=req(after,f);nodes.push({id:'field-'+f,field:f,ring:2,type:'dependency',label:b?.label??a?.label??f,state:changes.find(c=>c.field===f)?.kind??'Dependency review',detail:'Reachable dependency; review impact, not an asserted new value.',before:a,after:b})}
 for(const e of graph)if(impacted.has(e.from)&&impacted.has(e.to))edges.push({from:'field-'+e.from,to:'field-'+e.to,type:'dependency'});
 const ra=crashScenarios(base),rb=crashScenarios(after);
 for(const id of new Set([...ra,...rb].map(x=>x.id))){const a=ra.find(x=>x.id===id),b=rb.find(x=>x.id===id),r=b??a!;if(!impacted.has(r.field))continue;nodes.push({id:'risk-'+id,field:r.field,ring:3,type:'risk',label:r.title,state:a&&b?'Still open':b?'New risk':'Risk closed',detail:r.hypothesis,before:req(base,r.field),after:req(after,r.field)});edges.push({from:'field-'+r.field,to:'risk-'+id,type:'derived'})}
 const aa=generateAcceptance(base),ab=generateAcceptance(after);
 for(const id of new Set([...aa,...ab].map(x=>x.id))){const a=aa.find(x=>x.id===id),b=ab.find(x=>x.id===id),r=b??a!;if(!impacted.has(r.field))continue;nodes.push({id:'test-'+id,field:r.field,ring:3,type:'acceptance',label:r.label+' test',state:!a?'New condition':!b?'Removed condition':'Re-review condition',detail:r.condition,before:req(base,r.field),after:req(after,r.field)});edges.push({from:'field-'+r.field,to:'test-'+id,type:'derived'})}
 return {changes,semantic:semantic.length,nodes,edges,roots:[...roots],descendants:[...descendants],before:metrics(base),after:metrics(after),debt:scopeDebt(after)};
}
export const simulate=(base:Analysis,requested:string,alternative:string)=>({requested:universe(base,analyze(requested)),alternative:universe(base,analyze(alternative))});
export const show=(r:Requirement|null|undefined)=>r?r.status==='confirmed'?(r.excluded?'Excluded · ':'')+r.value:r.status+' · '+r.reason:'Not tracked';
export function focusedPath(edges:Edge[],selected:string){const nodes=new Set([selected]);for(const reverse of [true,false]){const seen=new Set([selected]),q=[selected];while(q.length){const x=q.pop()!;for(const e of edges){const a=reverse?e.to:e.from,b=reverse?e.from:e.to;if(a===x&&!seen.has(b)){seen.add(b);nodes.add(b);q.push(b)}}}}return nodes}
export function judgeMission(base:Analysis,requested:string,alternative:string){const comparison=simulate(base,requested,alternative);return {comparison,verdict:comparison.requested.after.blockers?'HUMAN CLARIFICATION REQUIRED':'HUMAN REVIEW REQUIRED',scopeMutated:false,proposalOnly:true,researchObjective:'Research requirements ambiguity, dependency impact and traceability for unresolved scope decisions. No customer details.',memory:base.sources.map(s=>({id:s.id,text:s.text}))}}
