import type {Analysis,FieldId} from './engine.ts';
import {generateAcceptance,type AcceptanceReview} from './intelligence.ts';

/** Separate evidence counts, never a composite score or effort estimate. */
export function scopeDebt(analysis:Analysis,reviews:AcceptanceReview={}){
 const blockers=new Set(analysis.blockers.map(r=>r.id));
 const reached=new Set<FieldId>(blockers),queue=[...blockers];
 while(queue.length){
  const field=queue.pop()!;
  for(const edge of analysis.dependencyEdges)if(edge.from===field&&!reached.has(edge.to)){
   reached.add(edge.to);queue.push(edge.to);
  }
 }
 const dependentFields=[...reached].filter(id=>!blockers.has(id)&&analysis.requirements.some(r=>r.id===id&&!r.excluded));
 const conditions=generateAcceptance(analysis);
 return {open: blockers.size,dependent: dependentFields.length,pending:conditions.filter(p=>reviews[p.id]?.state!=='approved').length,conditions:conditions.length};
}
