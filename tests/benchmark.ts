/** Pre-frozen synthetic audit; labels cover specified fields only, not every possible claim. */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {analyze,extract,MAX_INPUT,type Status} from '../src/engine.ts';
type Fixture={id:string;text:string;labels:Record<string,Status>};
const v2=process.argv.includes('--v2'),v3=process.argv.includes('--v3'),v4=process.argv.includes('--v4');
const bytes=readFileSync(new URL(v4?'./fixtures-v4.json':v3?'./fixtures-v3.json':v2?'./fixtures-v2.json':'./fixtures.json',import.meta.url));
const fixtures=JSON.parse(bytes.toString()) as Fixture[];
const statuses:Status[]=['confirmed','unclear','missing'];
type Cell={actual:Status;predicted:Status};
function score(cells:Cell[]){
 const unsupported=cells.filter(c=>c.predicted==='confirmed'&&c.actual!=='confirmed').length;
 const confirmed=cells.filter(c=>c.predicted==='confirmed').length;
 const totalMissing=cells.filter(c=>c.actual==='missing').length;
 const foundMissing=cells.filter(c=>c.actual==='missing'&&c.predicted==='missing').length;
 const f1=statuses.map(s=>{
 const tp=cells.filter(c=>c.actual===s&&c.predicted===s).length;
 const fp=cells.filter(c=>c.actual!==s&&c.predicted===s).length;
 const fn=cells.filter(c=>c.actual===s&&c.predicted!==s).length;
 return {label:s,tp,fp,fn,f1:2*tp/(2*tp+fp+fn||1)};
 });
 return {labeledCells:cells.length,accuracy:cells.filter(c=>c.actual===c.predicted).length/cells.length,unsupportedConfirmed:unsupported,predictedConfirmed:confirmed,unsupportedRate:confirmed?unsupported/confirmed:0,missingRecall:foundMissing/(totalMissing||1),missingFound:foundMissing,missingTotal:totalMissing,macroF1:f1.reduce((sum,x)=>sum+x.f1,0)/f1.length,classMetrics:f1};
}
const baseline:Cell[]=[],verified:Cell[]=[],failures:object[]=[];
let quoteCount=0,validQuotes=0,exceptions=0,maxQuestions=0;
const durations:number[]=[];
for(const f of fixtures){
 try{
 const start=performance.now(),a=analyze(f.text);durations.push(performance.now()-start);
 // Deliberately simple ablation: mark all rule-mentioned fields confirmed,
 // ignoring uncertainty, independent gate, conflicts and decision relationships.
 const naive=new Set(extract({id:'S01',kind:'request',text:f.text}).map(c=>c.field));
 for(const [field,actual] of Object.entries(f.labels)){
  const predicted=a.requirements.find(r=>r.id===field)?.status??'missing';
  baseline.push({actual,predicted:naive.has(field as never)?'confirmed':'missing'});
  verified.push({actual,predicted});
  if(predicted!==actual)failures.push({fixture:f.id,field,expected:actual,observed:predicted});
 }
 for(const r of a.requirements.filter(r=>r.status==='confirmed'))for(const s of r.spans){quoteCount++;const src=a.sources.find(x=>x.id===s.sourceId);if(src?.text.slice(s.start,s.end)===s.quote)validQuotes++;}
 maxQuestions=Math.max(maxQuestions,a.queue.length);
 if(a.requirements.some(r=>r.status==='confirmed'&&!r.spans.length))throw Error('Confirmed without quote');
 }catch(e){exceptions++;failures.push({fixture:f.id,error:String(e)});}
}
function percentile(a:number[],p:number){const x=[...a].sort((x,y)=>x-y);return x[Math.min(x.length-1,Math.ceil(x.length*p)-1)]}
const latency=durations.length?{p50Ms:percentile(durations,.5),p95Ms:percentile(durations,.95),maxMs:Math.max(...durations)}:null;
const sizeTests=[100,500,1000,3000,6000,MAX_INPUT].map(n=>{
 const text='Build an API. '.repeat(Math.ceil(n/14)).slice(0,n);
 const runs=Array.from({length:20},()=>{const s=performance.now();analyze(text);return performance.now()-s});
 return {characters:n,p50Ms:percentile(runs,.5),p95Ms:percentile(runs,.95)};
});
const report={scope:(v4?'12 fresh team-authored cases frozen before third revision;':v3?'20 cases (diagnostic re-run after third revision);':v2?'40 cases (diagnostic re-run after second revision);':'48 original cases (diagnostic re-run after first audit);')+' labels only for listed slots. Author/team-created, not independent external validation. Baseline is a naive confirmed-on-keyword ablation, not an LLM comparison. No claims of production adoption.',fixtureSha256:createHash('sha256').update(bytes).digest('hex'),fixtures:fixtures.length,baseline:score(baseline),verified:score(verified),exactQuoteChecks:{valid:validQuotes,total:quoteCount},maxQuestions,exceptions,latency,sizeTests,failures,environment:{node:process.version,platform:process.platform,arch:process.arch}};
writeFileSync(new URL(v4?'../docs/benchmark-v4.json':v3?'../docs/benchmark-v3.json':v2?'../docs/benchmark-v2.json':'../docs/benchmark.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
