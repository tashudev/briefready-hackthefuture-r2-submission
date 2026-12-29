import React,{useRef} from 'react';
export type FeatureRoute='review'|'judge'|'workbench'|'handoff'|'universe'|'scope-tools'|'proof'|'passport'|'reliability'|'reasoning'|'research'|'dossier';
const sections:{title:string;items:{id:FeatureRoute;name:string;description:string}[]}[]=[
 {title:'01 · Understand & decide',items:[
  {id:'review',name:'Source intake & review',description:'Paste a brief; inspect exact receipts and resolve decisions.'},
  {id:'judge',name:'Two-minute judge walkthrough',description:'Fictional conflicting deadlines, human answer and revision.'},
  {id:'workbench',name:'Integrity Workbench',description:'Requirement ledger, dependency graph and decision replay.'},
  {id:'handoff',name:'Editable handoff',description:'Edit, copy or export the current review. Requires a brief.'}]},
 {title:'02 · Compare & investigate',items:[
  {id:'universe',name:'Scope Universe',description:'Compare real or fictional scenarios without overwriting scope.'},
  {id:'scope-tools',name:'Detailed scope tools',description:'Time Machine, diff, conflicts, hybrid verification, reliability, crash and acceptance.'},
  {id:'dossier',name:'Project decision dossier',description:'Revision history, risks, citation QA and handoff drafts.'},
  {id:'research',name:'Research Agent',description:'Saved evidence and opt-in live discovery, with JSON export.'}]},
 {title:'03 · Verify & challenge',items:[
  {id:'proof',name:'Proof Arena',description:'Challenge a brief with the genuine local evidence gate.'},
  {id:'passport',name:'Verify a passport',description:'Import local JSON or audit first to verify and export current evidence.'},
  {id:'reliability',name:'Reliability audit',description:'Run the authored 60-case synthetic comparison.'},
  {id:'reasoning',name:'Reasoning Studio',description:'Compare rule and local advisory paths; abstain when unsupported.'}]}
];
export function FeatureMap({onOpen}:{onOpen:(id:FeatureRoute)=>void}){
 const ref=useRef<HTMLDetailsElement>(null);
 return <details ref={ref} className="br-feature-map" onKeyDown={e=>{if(e.key==='Escape'&&ref.current?.open){ref.current.open=false;ref.current.querySelector('summary')?.focus();e.stopPropagation()}}}>
  <summary aria-label="Explore all BriefReady tools"><span className="round-label">FINAL · SCOPE DEBT</span><span className="br-feature-label">All tools <span aria-hidden="true">⌄</span></span></summary>
  <div className="br-feature-panel" aria-label="BriefReady feature map"><div className="br-feature-heading"><div><small>REVIEWER GUIDE · LOCAL BY DEFAULT</small><h2>Explore the complete workflow.</h2><p>Open any existing tool. Nothing is approved, audited or sent automatically.</p></div><button type="button" className="br-feature-close" aria-label="Close feature map" onClick={()=>{if(ref.current){ref.current.open=false;ref.current.querySelector('summary')?.focus()}}}>×</button></div>
  <div className="br-feature-grid">{sections.map(s=><section key={s.title}><h3>{s.title}</h3>{s.items.map(x=><button type="button" key={x.id} onClick={()=>{if(ref.current)ref.current.open=false;onOpen(x.id)}}><b>{x.name} <span aria-hidden="true">↗</span></b><small>{x.description}</small></button>)}</section>)}</div>
  <p className="br-feature-foot">Optional hosted critic and cloud storage are not required for the local product; availability depends on separate configuration.</p>
  </div>
 </details>
}
