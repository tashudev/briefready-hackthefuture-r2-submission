import React from 'react';
import {analyze,type Analysis,type FieldId} from './engine.ts';
import './judge-walkthrough.css';

export const JUDGE_DEMO='Build a website for clinic staff. 3 pages: home, services and bookings. Add appointment booking and payment. Payment method UPI. Budget ₹50,000. Deadline 2027-05-16. Deadline 2027-06-01. Hosting on Vercel. Client supplies content. Acceptance criteria: staff can create appointments and receive confirmation. Booking cancellation policy: cancel up to 24 hours before appointment; release the reserved slot. Refund policy: refund cancelled appointments within 7 days after staff approval.';
export const JUDGE_REVISION=JUDGE_DEMO.replace('Deadline 2027-05-16. Deadline 2027-06-01.','Deadline 2027-06-01. Deadline 2027-06-15.');
export function isJudgeDemo(s?:string){return s===JUDGE_DEMO||s===JUDGE_REVISION}
export function JudgeWalkthrough({analysis,onAnswer,onRevision,onScope,onHandoff,onProof,onOwn}:{analysis:Analysis;onAnswer:(id:FieldId,text:string)=>boolean;onRevision:(text:string)=>void;onScope:()=>void;onHandoff:()=>void;onProof:()=>void;onOwn:()=>void}){
 const original=analysis.sources[0]?.text??'';
 const revised=original===JUDGE_REVISION;
 const field=analysis.requirements.find(r=>r.id==='deadline');
 const resolved=field?.decision==='answered';
 const startCount=analyze(original).blockers.length;
 const exact=field?.spans.filter(s=>analysis.sources.some(src=>src.id===s.sourceId&&src.text.slice(s.start,s.end)===s.quote))??[];
 const choices=field?.spans.filter(s=>s.sourceId==='S01').map(s=>s.quote.match(/\d{4}-\d{2}-\d{2}/)?.[0]).filter((v):v is string=>Boolean(v))??[];
 return <section className="judge-walkthrough" aria-label="Interactive judge walkthrough">
  <div className="jw-heading"><div><div className="jw-kicker"><i/> JUDGE WALKTHROUGH · FICTIONAL CLINIC</div><h2>One brief. Two deadlines. One decision.</h2><p>Try the same engine a real client uses. Nothing is approved for you.</p></div><button className="jw-quiet" onClick={onOwn}>Try your own brief ↗</button></div>
  <div className="jw-steps" aria-label="Review path"><span>01 · Source received</span><span className={!resolved?'jw-active':''}>02 · Evidence reviewed</span><span className={resolved?'jw-active':''}>03 · Human decision</span><span>{revised?'04 · Revision received':'04 · Change impact'}</span></div>
  <div className="jw-grid"><div className="jw-evidence"><small>ACTUAL SOURCE RECEIPTS</small>{exact.map(s=><div key={s.sourceId+':'+s.start}><blockquote>{s.quote}</blockquote><span>{s.sourceId} · {s.start}–{s.end}</span></div>)}</div>
  <div className="jw-outcome"><small>{revised?'REVISION · RE-REVIEW REQUIRED':'LIVE ENGINE RESULT'}</small><h3>{resolved?'Human decision recorded':field?.status==='unclear'?'Conflicting dates. Do not assume.':'Review required.'}</h3><p>{field?.reason}</p><div className="jw-count"><b>{startCount}</b><span>→</span><b>{analysis.blockers.length}</b><small>open blockers in this version</small></div>
  {!resolved?<><p className="jw-instruction">Act as the fictional client: choose the agreed delivery date.</p><div className="jw-actions">{choices.map(date=><button key={date} className="jw-primary" onClick={()=>onAnswer('deadline',date)}>Confirm {date}</button>)}</div></>:<p className="jw-instruction">Recorded answer: {field?.value}. Source quotes remain intact.</p>}
  <div className="jw-actions">{resolved&&!revised&&<button className="jw-primary" onClick={()=>onRevision(JUDGE_REVISION)}>Introduce conflicting revision →</button>}<button className="jw-quiet" onClick={onScope}>Inspect change impact ↗</button><button className="jw-quiet" onClick={onHandoff}>Open actual handoff ↗</button><button className="jw-quiet" onClick={onProof}>Audit this same brief ↗</button></div></div></div>
  <footer>Local evidence engine · synthetic source · no automatic contract approval or external requests.</footer>
 </section>
}
