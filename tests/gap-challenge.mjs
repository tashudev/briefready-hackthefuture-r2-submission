import {analyze} from '../src/engine.ts';
import fs from 'node:fs';
const rows=JSON.parse(fs.readFileSync(new URL('./gap-challenge.json',import.meta.url),'utf8'));
const failures=[];let total=0;
for(const row of rows){const a=analyze(row.text);for(const [field,expected] of Object.entries(row.expected)){total++;const r=a.requirements.find(x=>x.id===field);const observed={status:r?.status??'missing',excluded:r?.excluded??false};if(JSON.stringify(expected)!==JSON.stringify(observed))failures.push({id:row.id,field,expected,observed});}}
const report={scope:'Targeted team-authored diagnostic rerun; not independent held-out evidence.',briefs:rows.length,total,failures,passed:total-failures.length};
fs.writeFileSync(new URL('../docs/gap-challenge-diagnostic.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));if(failures.length)process.exitCode=1;
