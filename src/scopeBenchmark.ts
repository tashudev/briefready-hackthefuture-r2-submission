import fixture from '../benchmarks/v18-scope-60-frozen.json' with {type:'json'};
import {analyze,extract,type FieldId} from './engine.ts';
export const SCOPE_FIXTURE_SHA='51c0de0e1516ced0c6b938d04a625032dcd643da6f5428906bc3ae97866b15df';
export type BenchmarkGroup='diagnostic'|'holdout'|'all';
export function evaluateScopeBenchmark(group:BenchmarkGroup){
 const rows=fixture.cases.filter(c=>group==='all'||c.group===group).map(c=>{
  const start=performance.now(),a=analyze(c.text),r=a.requirements.find(x=>x.id===c.field),durationMs=Math.round((performance.now()-start)*1000)/1000;
  const candidate=extract({id:'S01',kind:'request',text:c.text}).find(x=>x.field===c.field);
  const actual=r?.excluded?'excluded':r?.status??'missing',baseline=candidate?'confirmed':'missing';
  const valueOk=!c.expectedValueContains||String(r?.value??'').toLowerCase().includes(c.expectedValueContains.toLowerCase());
  const baselineValueOk=!c.expectedValueContains||String(candidate?.proposed??'').toLowerCase().includes(c.expectedValueContains.toLowerCase());
  const exact=(r?.spans??[]).every(s=>a.sources.find(x=>x.id===s.sourceId)?.text.slice(s.start,s.end)===s.quote);
  return {case:c,actual,actualValue:r?.value??null,baseline,baselineValue:candidate?.proposed??null,passed:actual===c.expectedStatus&&valueOk&&exact,baselinePassed:baseline===c.expectedStatus&&baselineValueOk,unsafeConfirmed:actual==='confirmed'&&(c.expectedStatus!=='confirmed'||!valueOk),baselineUnsafe:baseline==='confirmed'&&(c.expectedStatus!=='confirmed'||!baselineValueOk),exact,receiptCount:r?.spans.length??0,durationMs};
 });
 const t=rows.map(x=>x.durationMs).sort((a,b)=>a-b),at=(p:number)=>t[Math.max(0,Math.ceil(t.length*p)-1)];
 return {group,total:rows.length,evidenceCorrect:rows.filter(r=>r.passed).length,naiveCorrect:rows.filter(r=>r.baselinePassed).length,evidenceUnsafeConfirmations:rows.filter(r=>r.unsafeConfirmed).length,naiveUnsafeConfirmations:rows.filter(r=>r.baselineUnsafe).length,evidenceAbstentions:rows.filter(r=>r.actual==='missing'||r.actual==='unclear').length,receipts:rows.reduce((n,r)=>n+r.receiptCount,0),allReceiptsExact:rows.every(r=>r.exact),localP50Ms:at(.5),localP95Ms:at(.95),rows,fixtureSha256:SCOPE_FIXTURE_SHA,scope:fixture.scope};
}
