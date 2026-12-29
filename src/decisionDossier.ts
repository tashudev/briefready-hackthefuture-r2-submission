import {analyze, type Analysis, type FieldId, type Requirement} from './engine.ts';
import {compareScope, type Snapshot} from './intelligence.ts';
import {compareDecisionSources} from './decisionProof.ts';
import {universe} from './mission.ts';
export function evidenceReceipts(a:Analysis,r:Requirement){
 return r.spans.map(s=>{const source=a.sources.find(x=>x.id===s.sourceId);return {...s,valid:!!source&&s.start>=0&&s.end<=source.text.length&&s.start<s.end&&source.text.slice(s.start,s.end)===s.quote,sourceText:source?.text??'',line:source?source.text.slice(0,s.start).split('\n').length:0};});
}
export function riskRegister(a:Analysis){
 return a.queue.filter(r=>r.status!=='confirmed').map(r=>({field:r.id,label:r.label,priority:r.priority,required:r.required,status:r.status,why:r.reason,question:r.question,nextAction:r.question,owner:'Unassigned — confirm with project owner',receipts:evidenceReceipts(a,r),impact:r.blocks}));
}
export function dossier(a:Analysis,history:Snapshot[]){
 const all=a.requirements.flatMap(r=>evidenceReceipts(a,r));const risk=riskRegister(a);
 const revisions=[...history.map(x=>({id:x.id,at:x.at,analysis:x.analysis})),{id:'current',at:null,analysis:a}];
 const timeline=revisions.map((v,i)=>({id:v.id,at:v.at,blockers:v.analysis.blockers.length,confirmed:v.analysis.counts.confirmed,changes:i?compareScope(revisions[i-1].analysis,v.analysis):[]}));
 return {readiness:a.readiness,confirmed:a.counts.confirmed,blockers:a.blockers.length,risk,receipts:all,verified:all.filter(x=>x.valid).length,timeline,openOwners:risk.length,scopeMutated:false,measurement:'Observed session counts only; not a measured customer outcome.'};
}
export function previewRevision(a:Analysis,text:string){
 const next=analyze(text);
 return {next,findings:compareDecisionSources(a.sources[0].text,text),impact:universe(a,next),scopeMutated:false,requiresHumanApproval:true};
}
export function decisionReport(a:Analysis,history:Snapshot[]){
 const d=dossier(a,history);
 return ['# BriefReady decision dossier','Human review required. Not a contract. Private source excerpts are included: review before sharing.','', 'Readiness: '+d.readiness,'Confirmed: '+d.confirmed,'Blockers: '+d.blockers,'Exact receipts: '+d.verified+'/'+d.receipts.length,'','## Decisions',...a.requirements.flatMap(r=>['### '+r.label+' — '+r.status,r.reason,...evidenceReceipts(a,r).map(s=>s.valid?'Source '+s.sourceId+' line '+s.line+' ['+s.start+','+s.end+'): '+s.quote:'Source integrity failed — excluded from evidence'),...(r.status!=='confirmed'?['Next action: '+r.question,'Owner: unassigned']:[]),'']),'## Version history',...d.timeline.map(x=>x.id+' — '+x.confirmed+' confirmed, '+x.blockers+' blockers, '+x.changes.length+' changes'),'','No time or cost savings are claimed. Pilot metrics: time to approved scope, reopened decisions, reviewer minutes.'].join('\n');
}
export function safeCsvCell(v:string){ const safe=/^[\s]*[=+\-@]/.test(v)?"'"+v:v;return '"'+safe.replace(/"/g,'""')+'"';}
export function issueDraftCsv(a:Analysis){return ['Summary,Description,Issue Type',...riskRegister(a).map(r=>[r.label,r.nextAction+' | Reason: '+r.why+' | Owner: unassigned','Task'].map(safeCsvCell).join(','))].join('\n');}
export function slackDraft(a:Analysis){const d=dossier(a,[]);return ['BriefReady scope review — human approval pending',d.readiness+' · '+d.confirmed+' confirmed · '+d.blockers+' blockers',...d.risk.slice(0,8).map(x=>'• '+x.label+': '+x.nextAction),'No issue or message has been sent.'].join('\n');}
