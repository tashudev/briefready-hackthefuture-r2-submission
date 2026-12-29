import React,{useEffect,useMemo,useState} from 'react';
import {analyze,type Analysis,type FieldId,MAX_INPUT,validAnswer} from './engine.ts';
import {AiReview} from './AiReview.tsx';
import {JudgeWalkthrough,JUDGE_DEMO,isJudgeDemo} from './JudgeWalkthrough.tsx';
import {localScout} from './localScout.ts';
import {scopeDebt} from './scopeDebt.ts';
import type {AcceptanceReview} from './intelligence.ts';
const sample='Build a website for clinic staff. 3 pages: home, services and bookings. Add appointment booking and payment. Payment method UPI. Our funding envelope has not been agreed yet. Deadline 2027-05-16. Hosting on Vercel. Client supplies content. Acceptance criteria: staff can create appointments and receive confirmation.';
export function GuidedExperience({analysis,reviews,input,setInput,onStart,onRevision,onAnswer,onUndecided,onClassic,onHandoff,onIntelligence,onAiReview,onProof}:{analysis:Analysis|null;reviews:AcceptanceReview;input:string;setInput:(x:string)=>void;onStart:(x?:string)=>void;onRevision:(x?:string)=>void;onAnswer:(id:FieldId,text:string)=>boolean;onUndecided:(id:FieldId)=>void;onClassic:()=>void;onHandoff:()=>void;onIntelligence:()=>void;onAiReview:(id:FieldId)=>void;onProof:()=>void}){
 const [answer,setAnswer]=useState('');const [error,setError]=useState('');const [editMode,setEditMode]=useState(false);const [showProof,setShowProof]=useState(false);
 const [chosen,setChosen]=useState<FieldId|null>(null);
 const queue=analysis?.queue??[];
 const question=queue.find(r=>r.id===chosen)??queue[0];
 const baseline=useMemo(()=>analysis?analyze(analysis.sources[0].text):null,[analysis?.sources[0].text]);
 const debt=analysis?scopeDebt(analysis,reviews):null;
 const localSuggestions=useMemo(()=>analysis?localScout(analysis):[],[analysis]);
 const next=()=>{if(!question)return;if(!validAnswer(answer)||!onAnswer(question.id,answer)){setError('Enter a specific decision, or leave it open.');return;}setAnswer('');setError('');setShowProof(false)};
 const state=analysis?.readiness??'Not analyzed';const answered=analysis?.requirements.filter(r=>r.decision==='answered').length??0;
 const source=analysis?.sources[0];
 const receipts=question?.spans??[];
 const sourceText=source?.text??'';
 const demoActive=sourceText===sample||isJudgeDemo(sourceText);
 const aiCount=useMemo(()=>analysis?localScout(analysis).length:0,[analysis]);
 const openAI=()=>{const details=document.querySelector<HTMLDetailsElement>('details.ai-review');if(details){details.open=true;details.scrollIntoView({block:'start',behavior:'smooth'});}};
 const related=question?.depends?analysis?.requirements.find(r=>r.id===question.depends):question??analysis?.requirements.find(r=>r.id==='deliverable');
 const nodeRequirement=related?.value?related.label+': '+related.value:related?.label??'Scope review';
 const relatedReceipt=related?.spans.slice().sort((a,b)=>a.quote.length-b.quote.length)[0];
 const scopeText=receipts[0]?.quote??relatedReceipt?.quote??sourceText;
 const proofSpan=receipts[0]??relatedReceipt;
 const proofSource=proofSpan?analysis?.sources.find(x=>x.id===proofSpan.sourceId):source;
 const proofText=proofSource?.text??sourceText;
 const proofExact=proofSpan&&proofSource&&proofText.slice(proofSpan.start,proofSpan.end)===proofSpan.quote;

 const shorten=(v:string)=>v.length>155?v.slice(0,155)+'…':v;
 const openProof=()=>{setShowProof(true);requestAnimationFrame(()=>document.querySelector('.guided-context')?.scrollIntoView({block:'nearest',behavior:'smooth'}))};
 const focusDecision=()=>document.getElementById('guided-answer')?.focus();

 useEffect(()=>{setAnswer('');setError('');setShowProof(false)},[sourceText,question?.id]);
 useEffect(()=>setEditMode(false),[sourceText]);
 return <main className="guided-shell signal-shell">
  <div className="guided-topline"><span>Review brief {demoActive&&<span className="demo-marker">FICTIONAL DEMO</span>}</span><div className="guided-entry-actions">{analysis&&!editMode&&<button className="guided-secondary guided-brief-action" onClick={onHandoff}>Editable brief &amp; copy →</button>}<button className="guided-link" onClick={onClassic}>Full evidence workspace ↗</button></div></div>
  {!analysis||editMode?<div className="guided-intake">
  <div className="intake-heading"><div className="signal-overline"><i/> THE SCOPE DECISION PLATFORM <span> / SOURCE INTAKE</span></div><h1>Before you build,<br className="br-intake-break"/> <em>know what’s agreed.</em></h1><p>Paste a client brief. BriefReady separates verified requirements from unanswered decisions, shows what each answer affects, and prepares an accountable handoff.</p><div className="br-intro-points"><span><i>01</i> Exact source evidence</span><span><i>02</i> Prioritized decisions</span><span><i>03</i> Reviewable handoff</span></div></div>
  <div className="guided-editor"><div className="br-intake-label">YOUR BRIEF <span>Private by default</span></div><div className="editor-title"><span className="document-icon">▤</span><div><label htmlFor="guided-input">Original client request</label><small>Unedited input</small></div></div><textarea id="guided-input" value={input} maxLength={MAX_INPUT} onChange={e=>setInput(e.target.value)} placeholder="Paste the client's request here…
For example: project objective, delivery date, budget, features, exclusions."/><div className="guided-meta"><small>{input.length.toLocaleString()} / {MAX_INPUT.toLocaleString()} characters</small><small>Local by default</small></div><div className="intake-actions"><button className="guided-primary" disabled={!input.trim()} onClick={()=>{onStart(input);setEditMode(false)}}>Analyze request <span>→</span></button>{analysis&&<button className="guided-secondary" disabled={!input.trim()} onClick={()=>{onRevision(input);setEditMode(false)}}>Analyze as project revision</button>}<button className="guided-link sample" onClick={()=>{onStart(sample);setEditMode(false)}}>Run fictional clinic demo ↗</button><button className="guided-link jw-launch" onClick={()=>{onStart(JUDGE_DEMO);setEditMode(false)}}>2-minute judge walkthrough ↗</button></div>{analysis&&<button className="guided-link" onClick={()=>setEditMode(false)}>Return to review</button>}</div>
  <aside className="intake-process signal-preview"><div className="signal-canvas-head"><span>Evidence path</span><span className="signal-label">AWAITING SOURCE</span></div><h2 className="br-path-head">Every decision<br/>needs a receipt<span>.</span></h2><p className="br-path-note">The review is a traceable chain, not an AI-written summary.</p><div className="signal-empty-flow"><div><i className="node-icon">“</i><b>Client source</b><small>Original text</small></div><i className="signal-vline"/><div><i className="node-icon">≡</i><b>Requirements</b><small>Exact evidence check</small></div><i className="signal-vline"/><div><i className="node-icon coral">?</i><b>Decision review</b><small>Human confirmation</small></div><i className="signal-vline"/><div><i className="node-icon">✓</i><b>Acceptance</b><small>Reviewable conditions</small></div></div><div className="signal-privacy"><span>◉</span> Local-first. Hosted AI requires explicit opt-in.</div></aside></div>:<>
  {isJudgeDemo(sourceText)&&<JudgeWalkthrough analysis={analysis} onAnswer={onAnswer} onRevision={onRevision} onScope={onIntelligence} onHandoff={onHandoff} onProof={onProof} onOwn={()=>{setInput('');setEditMode(true)}}/>}
  <div className="guided-flow-head"><div><div className="guided-kicker"><i/> {state.toUpperCase()}</div><h1>{question?'Resolve the critical decision.':'Ready for a human review.'}</h1><p className="signal-subtitle">Review the next unresolved decision. Keep verified evidence and human answers separate.</p></div><div className="guided-live" aria-label="Current review totals" aria-live="polite"><div><b>{analysis.blockers.length}</b><small>Open blockers</small></div><div><b>{answered}</b><small>Reviewed answers</small></div><div><b>{analysis.counts.confirmed}</b><small>Confirmed fields</small></div></div></div>
  <div className="signal-quick-actions">{aiCount>0&&<button className="signal-ai-action" onClick={openAI}>✳ {aiCount} local AI {aiCount===1?'suggestion':'suggestions'} <small>Human review required</small> ↗</button>}{demoActive&&<span className="signal-demo-caption">Fictional clinic · try a decision, then compare scope</span>}</div><div className="guided-path"><span className="done">✓ Source</span><i/><span className={question?'current':'done'}>02 Clarify</span><i/><span className={!question?'current':''}>03 Handoff</span></div>
  <div className="guided-review signal-review">
   <section className="signal-canvas" aria-label="Interactive evidence dependency path">
    <div className="signal-canvas-head"><span>Evidence path</span><span className="signal-label">LIVE SCOPE</span></div>
    {localSuggestions.length>0&&<button className="restore-ai-quote" onClick={()=>onAiReview(localSuggestions[0].field)}><b>✳ Local AI candidate · human review required</b><span>“{localSuggestions[0].quote}”</span></button>}<div className="signal-legend"><span className="ok"><i/> Confirmed</span><span className="warn"><i/> Needs review</span><span className="neutral"><i/> Not approved</span></div>
    <div className="signal-graph">
     <button className="signal-node source-node" onClick={openProof}><div className="node-title"><i>“</i> Source quote</div><p>{shorten(scopeText)}</p><small>{receipts.length?'Exact receipt':relatedReceipt?'Related source':'Context only'}</small></button>
     <span className="signal-arrow" aria-hidden="true">→</span>
     <button className={'signal-node requirement-node '+(related?.status==='confirmed'?'confirmed':'pending')} onClick={onClassic}><div className="node-title"><i>▤</i> Requirement</div><p>{shorten(nodeRequirement)}</p><small>{related?.status==='confirmed'?'Confirmed':related?.excluded?'Excluded':related?.status==='unclear'?'Unclear':'Missing'}</small></button>
     <span className="signal-arrow" aria-hidden="true">→</span>
     <button className={'signal-node decision-node '+(question?'pending':'confirmed')} onClick={question?focusDecision:onHandoff}><div className="node-title"><i>⌘</i> Decision</div><p>{question?shorten(question.question):'Review checkpoint'}</p><small>{question?'Needs review':analysis.blockers.length?'Open blockers':'Ready to discuss'}</small></button>
     <span className="signal-arrow" aria-hidden="true">→</span>
     <button className="signal-node acceptance-node" onClick={onIntelligence}><div className="node-title"><i>♢</i> Acceptance</div><p>Review proposed test conditions.</p><small>Human approval required</small></button>
    </div>
    <div className="signal-graph-note"><span>ⓘ</span> Stages and the active field are shown here. Actual dependency edges and proposed acceptance conditions remain inspectable.</div>
   </section>
   <div className="signal-inspector"><section className="guided-main"><div className="br-focus-label"><span>DECISION FOCUS</span><span>{question?'Human review required':'Handoff checkpoint'}</span></div>
    {question?<><div className="guided-kicker"><i/> {question.status==='unclear'?'CLARIFICATION NEEDED':'MISSING DECISION'}</div><h2>{question.question}</h2><p className="guided-why">This decision influences {question.blocks.join(', ')}.</p>{question.alternatives?.length?<div className="guided-options">{question.alternatives.map(x=><button className={answer===x.label?'selected':''} key={x.label} onClick={()=>{setAnswer(x.label);setError('')}}><span className="guided-radio"/><span><b>{x.label}</b><small>{x.consequence}</small></span></button>)}</div>:null}
     <label htmlFor="guided-answer">Your confirmed answer</label><textarea id="guided-answer" value={answer} onChange={e=>{setAnswer(e.target.value);setError('')}} rows={question.alternatives?.length?2:4} maxLength={1000} placeholder="Enter what the client actually agreed…"/>
     {error&&<p role="alert" className="guided-error">{error}</p>}<div className="guided-actions"><button className="guided-primary" onClick={next}>Confirm decision <span>→</span></button><button className="guided-secondary" onClick={()=>{onUndecided(question.id);setAnswer('');setError('');setShowProof(false)}}>Leave open</button></div><small className="guided-caption">This records a review answer, not a contract or executed test.</small>
    </>:<><div className="guided-kicker">REVIEW CHECKPOINT</div><h2>{analysis.blockers.length?'Some decisions remain open.':'Review your scope.'}</h2><p className="guided-why">{analysis.blockers.length?'Undecided blockers remain unresolved. Reopen them in the evidence workspace before agreement.':'All required tracked gates have explicit support. Review details with the client; this is not a contract.'}</p><button className="guided-primary" onClick={onHandoff}>Open editable handoff <span>→</span></button><button className="guided-link" onClick={onClassic}>Review full evidence ledger</button></>}
   <div className="restore-delta" aria-live="polite"><div><small>ORIGINAL INTAKE</small><b>{baseline?.blockers.length??0}</b></div><strong>→</strong><div><small>CURRENT REVIEW</small><b key={analysis.blockers.length}>{analysis.blockers.length}</b></div><span>Scope Debt · open required decisions</span></div><p className="br-debt-note" aria-label="Scope Debt details" aria-live="polite"><b>{debt?.dependent??0}</b> other dependent fields · <b>{debt?.pending??0}/{debt?.conditions??0}</b> proposed acceptance conditions not approved. Counts are separate; approval is not execution.</p></section>
   <aside className="guided-context"><span className="guided-context-label">{receipts.length?'EXACT EVIDENCE':relatedReceipt?'RELATED SOURCE':'CLIENT SOURCE'}</span>{receipts.length?receipts.slice(0,2).map((r,i)=><blockquote key={i}>{r.quote}</blockquote>):<blockquote>{relatedReceipt?.quote??(sourceText.length>220?sourceText.slice(0,220)+'…':sourceText)}</blockquote>}<small>{receipts.length?'Exact evidence receipt.':relatedReceipt?'This confirms the related field, not the open decision.':'The requested decision has no direct supporting source statement yet.'}</small><button className="guided-link" onClick={()=>setShowProof(!showProof)}>{showProof?'Hide':'Inspect'} original evidence {showProof?'−':'+'}</button>{showProof&&<div className="guided-proof"><pre>{proofExact?<>{proofText.slice(0,proofSpan.start)}<mark>{proofSpan.quote}</mark>{proofText.slice(proofSpan.end)}</>:proofText}</pre>{proofExact&&<small>{proofSpan.sourceId} · [{proofSpan.start}, {proofSpan.end})</small>}{question&&<p>{question.reason}</p>}</div>}<div className="guided-impact"><span className="guided-context-label">DECISION IMPACT</span>{question?.blocks.map(x=><div key={x}><i/> {x}</div>)}{!question&&<div><i/> Review current scope</div>}</div><button className="guided-link" onClick={()=>setEditMode(true)}>Start a new request ↗</button></aside>
  </div>
  <section className="restore-ranked" aria-label="Ranked decision queue"><div><b>Decision queue</b><small>Ranked by required impact and dependencies</small></div><div className="restore-ranked-items">{queue.slice(0,6).map((r,i)=><button key={r.id} aria-pressed={question?.id===r.id} onClick={()=>setChosen(r.id)}><small>{String(i+1).padStart(2,'0')} · {r.required?'BLOCKER':'REVIEW'}</small><b>{r.label}</b><span>{r.blocks.join(' · ')}</span></button>)}</div></section>
  </div>
  <AiReview key={sourceText} analysis={analysis} onReview={onAiReview}/>
  <div className="guided-tools"><button onClick={onIntelligence}><b>Scope intelligence</b><span>Diff · crash test · acceptance</span><i>↗</i></button><button onClick={onClassic}><b>Evidence ledger</b><span>Exact receipts and open decisions</span><i>↗</i></button><button onClick={onHandoff}><b>Handoff</b><span>Editable scope and export</span><i>↗</i></button></div>
 </>}
 <div className="guided-footer"><span>Private by default. Hosted AI only by explicit opt-in.</span><span>Team Pramana / HackTheFuture</span></div>
 </main>
}
