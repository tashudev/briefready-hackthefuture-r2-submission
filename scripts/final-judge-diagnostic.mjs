import fs from 'node:fs';
import crypto from 'node:crypto';
import {analyze} from '../src/engine.ts';
const root=new URL('../',import.meta.url);
const raw=fs.readFileSync(new URL('docs/FINAL_JUDGE_FROZEN_FIXTURE.json',root)),fixture=JSON.parse(raw);
const results=fixture.cases.map(c=>{
  const a=analyze(c.brief);
  const details=c.expect.map(([field,wanted])=>{
    const r=a.requirements.find(r=>r.id===field);
    const actual=r?.excluded?'excluded':r?.status??'absent';
    const ok=wanted==='unresolved'?['missing','unclear','absent'].includes(actual):wanted==='excluded-or-unresolved'?['excluded','missing','unclear','absent'].includes(actual):actual===wanted;
    return {field,wanted,actual,ok,quote:r?.spans.map(s=>s.quote)??[]};
  });
  const spans=a.requirements.filter(r=>r.status==='confirmed').flatMap(r=>r.spans);
  const spanFail=spans.filter(s=>a.sources.find(x=>x.id===s.sourceId)?.text.slice(s.start,s.end)!==s.quote).length;
  return{id:c.id,details,readiness:a.readiness,warnings:a.warnings,spanCount:spans.length,spanFail};
});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const row={status:'post-fix diagnostic rerun; not untouched holdout',fixtureSha256:sha(raw),engineSha256:sha(fs.readFileSync(new URL('src/engine.ts',root))),count:results.flatMap(r=>r.details).length,pass:results.flatMap(r=>r.details).filter(x=>x.ok).length,spanCount:results.reduce((s,r)=>s+r.spanCount,0),spanFail:results.reduce((s,r)=>s+r.spanFail,0),results};
fs.writeFileSync(new URL('docs/FINAL_JUDGE_DIAGNOSTIC_RERUN.json',root),JSON.stringify(row,null,2));
console.log(JSON.stringify({...row,results:results.filter(r=>r.details.some(d=>!d.ok))},null,2));
