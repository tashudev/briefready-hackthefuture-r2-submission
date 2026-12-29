/** Run actual reproducible release checks. No instructions to rank or ignore failures. */
import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);const out=new URL('../test-results/',import.meta.url);mkdirSync(out,{recursive:true});
const steps=[
 ['engine-unit','npm',['test']],
 ['production-build','npm',['run','build']],
 ['frozen-original','npm',['run','benchmark']],
 ['frozen-v2','npm',['run','benchmark','--','--v2']],
 ['frozen-v3','npm',['run','benchmark','--','--v3']],
 ['frozen-v4','npm',['run','benchmark','--','--v4']],
 ['polarity-diagnostic','node',['--experimental-strip-types','tests/gap-challenge.mjs']],
 ['fresh-release-challenge','node',['--experimental-strip-types','tests/release-challenge.mjs']],
 ['local-model-evaluation','node',['--experimental-strip-types','tests/scout-evaluate.mjs']],
 ['dependency-audit','npm',['audit','--json']],
 ...['browser_qa','browser_extra_qa','browser_release_qa','browser_keyboard_qa','browser_intelligence_qa','browser_stress_qa','browser_crash_acceptance_qa','browser_ai_v2_qa','browser_guided_qa','browser_local_scout_qa','browser_signal_qa','browser_judge_journey_qa','browser_quick_demo_qa','recovery_review_qa','recovery_workspace_qa','recovery_proof_qa','source_visibility_qa','decision_dossier_qa','cloud_memory_qa','v17_judge_flow_qa','v18_judge_qa','v18_walkthrough_qa'].map(f=>[f,'python',['tests/'+f+'.py']])
];
const results=[];
for(const [id,cmd,args] of steps){
 const start=performance.now();const r=spawnSync(cmd,args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
 const log=id+'.log';writeFileSync(new URL(log,out),(r.stdout??'')+'\n'+(r.stderr??'')+(r.error?'\n'+r.error.message:''));
 const row={id,command:[cmd,...args],exitCode:r.status,passed:r.status===0,elapsedMs:Math.round(performance.now()-start),log};results.push(row);
 console.log(JSON.stringify(row));
}
const readJson=(p)=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
const benchmarkFiles=['benchmark.json','benchmark-v2.json','benchmark-v3.json','benchmark-v4.json'];
const benchmarks=benchmarkFiles.map(f=>{const r=readJson('docs/'+f);return {file:f,briefs:r.fixtures,labeled:r.verified.labeledCells,unsupported:r.verified.unsupportedConfirmed,exact:r.exactQuoteChecks,failures:r.failures.length,scope:r.scope}});
const browserNames=['browser-qa','browser-extra-qa','browser-release-qa','browser-keyboard-qa','browser-intelligence-qa','browser-stress-qa','browser-crash-acceptance-qa','browser-ai-v2-qa','browser-guided-qa','browser-local-scout-qa','browser-signal-qa','browser-judge-journey-qa','browser-quick-demo-qa','recovery-review-qa','recovery-workspace-qa','recovery-proof-qa','source-visibility-qa','decision-dossier-qa','cloud-memory-qa','v17-judge-flow-qa','v18-judge-qa','v18-walkthrough-qa'];
const browsers=browserNames.map(f=>{const step=results.find(x=>x.id===f.replaceAll('-','_')); if(!step?.passed)return {file:f+'.json',passed:0,scope:'Suite failed; see fresh log'};const r=readJson('test-results/'+f+'.json');return {file:f+'.json',passed:r.passed,scope:r.scope}});
const report={format:'briefready-release-evaluation-v1',generated:new Date().toISOString(),scope:'Local production build and configured header fixture; team-authored synthetic evaluation; no production URL, external-user validation or evaluator endorsement',steps:results,benchmarks,browsers,limitations:['English-first deterministic semantic rules plus small local TF-IDF suggestion classifier, synthetic evaluation only','Two live external synthetic Adaption trials; opt-in server adapter covered by mock transport; live API credential not configured','Local in-memory revision history; no durable collaboration','Physical devices and public deployment not tested','Synthetic test labels not independent user evidence']};
writeFileSync(new URL('release-evaluation.json',out),JSON.stringify(report,null,2));
if(results.some(r=>!r.passed)||benchmarks.some(r=>r.failures))process.exitCode=1;
