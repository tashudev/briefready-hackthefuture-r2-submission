import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {analyze,extract} from '../src/engine.ts';
const file=new URL('../benchmarks/v18-scope-60-frozen.json',import.meta.url),data=readFileSync(file),fixture=JSON.parse(data);
const group=process.argv[2]||'diagnostic';if(!['diagnostic','holdout','all'].includes(group))throw Error('Use diagnostic, holdout or all');
const rows=fixture.cases.filter(x=>group==='all'||x.group===group).map(c=>{
 const start=performance.now(),a=analyze(c.text),r=a.requirements.find(r=>r.id===c.field),durationMs=Math.round((performance.now()-start)*1000)/1000;
 const candidate=extract({id:'S01',kind:'request',text:c.text}).find(x=>x.field===c.field);
 const expected=c.expectedStatus,actual=r?.excluded?'excluded':r?.status??'missing',baseline=candidate?'confirmed':'missing';
 const valueOk=!c.expectedValueContains||String(r?.value??'').toLowerCase().includes(c.expectedValueContains.toLowerCase());
 const baselineValueOk=!c.expectedValueContains||String(candidate?.proposed??'').toLowerCase().includes(c.expectedValueContains.toLowerCase());
 const exact=(r?.spans??[]).every(s=>a.sources.find(x=>x.id===s.sourceId)?.text.slice(s.start,s.end)===s.quote);
 return {case:c,actual,actualValue:r?.value??null,baseline,baselineValue:candidate?.proposed??null,passed:actual===expected&&valueOk&&exact,baselinePassed:baseline===expected&&baselineValueOk,unsafeConfirmed:actual==='confirmed'&&(expected!=='confirmed'||!valueOk),baselineUnsafe:baseline==='confirmed'&&(expected!=='confirmed'||!baselineValueOk),exact,receiptCount:r?.spans.length??0,durationMs};
});
const times=rows.map(x=>x.durationMs).sort((a,b)=>a-b);const at=p=>times[Math.max(0,Math.ceil(times.length*p)-1)];
const result={format:'briefready-v18-scope-audit-v1',fixtureSha256:createHash('sha256').update(data).digest('hex'),scope:fixture.scope,group,total:rows.length,evidenceCorrect:rows.filter(x=>x.passed).length,naiveCorrect:rows.filter(x=>x.baselinePassed).length,evidenceUnsafeConfirmations:rows.filter(x=>x.unsafeConfirmed).length,naiveUnsafeConfirmations:rows.filter(x=>x.baselineUnsafe).length,evidenceAbstentions:rows.filter(x=>x.actual==='unclear'||x.actual==='missing').length,receipts:rows.reduce((s,x)=>s+x.receiptCount,0),allReceiptsExact:rows.every(x=>x.exact),localP50Ms:at(.5),localP95Ms:at(.95),rows};
writeFileSync(new URL('../test-results/v18-scope-'+group+'.json',import.meta.url),JSON.stringify(result,null,2));
console.log(JSON.stringify({...result,rows:undefined,failures:rows.filter(x=>!x.passed).map(x=>({id:x.case.id,expected:x.case.expectedStatus,actual:x.actual,value:x.actualValue,wanted:x.case.expectedValueContains}))},null,2));
