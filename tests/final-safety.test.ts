import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,assertCandidate,extract,type FieldId} from '../src/engine.ts';
import {judgeRun,evaluateArena} from '../src/proofArena.ts';
import {sealPassport,verifyPassport} from '../src/evidencePassport.ts';
import {researchRun} from '../api/research-agent.mjs';
import scout from '../api/adaption-scout.mjs';
const state=(source:string,field:FieldId)=>analyze(source).requirements.find(r=>r.id===field);
const req='Build an API for staff.';
const checkReceipt=(source:string)=>{const a=analyze(source);for(const r of a.requirements)for(const s of r.spans)assert.equal(a.sources.find(x=>x.id===s.sourceId)!.text.slice(s.start,s.end),s.quote);};
test('incidental expenses are not a project budget',()=>{
 for(const text of ['Stripe charges $25 per month.', 'The previous quote was $400.', 'There is a $50 hosting fee.']) assert.notEqual(state(req+' '+text,'budget')?.status,'confirmed',text);
});
test('proposed or rejected figures remain open',()=>{
 for(const text of ['Budget $5000 is proposed, not committed.','Budget $1200 was rejected.','Draft budget $7000.','Budget $2000 is unapproved.']) {
  const src=req+' '+text;assert.equal(state(src,'budget')?.status,'unclear',text);checkReceipt(src);
 }
});
test('competing dates and draft timing are never silently reduced to the first date',()=>{
 for(const text of ['Deadline 2027-05-16 and 2027-05-19.','Proposed deadline 2027-05-16.','Deadline 15 April or 20 April.'])assert.equal(state(req+' '+text,'deadline')?.status,'unclear',text);
});
test('date uncertainty is explained accurately, not as generic vague wording',()=>{
 assert.match(state(req+' Deadline 2027-02-30.','deadline')!.reason,/invalid|impossible|calendar/i);
 assert.match(state(req+' Deadline 03/04/2027.','deadline')!.reason,/ambiguous|date format/i);
});
test('review answer does not launder conflicting or unapproved amounts/dates',()=>{
 for(const [field,text] of [['budget','Budget $500 or $600.'],['budget','Budget $5000 proposed, not committed.'],['deadline','Deadline 2027-05-16 and 2027-05-17.'],['deadline','Proposed deadline 2027-05-16.']] as const)
  assert.notEqual(analyze(req,{[field]:{state:'answered',text}}).requirements.find(x=>x.id===field)?.status,'confirmed',text);
});
test('explicit, coherent review answers still resolve fields',()=>{
 for(const [field,text] of [['budget','$500'],['budget','Budget up to $1500.'],['deadline','2027-05-16'],['deadline','No fixed deadline.']] as const)assert.equal(analyze(req,{[field]:{state:'answered',text}}).requirements.find(x=>x.id===field)?.status,'confirmed',text);
});
test('conflicting cancellation policy remains open instead of combining opposite commitments',()=>{
 const a=analyze('Build a website for staff. Add appointment booking and payments. Booking cancellation policy is allowed until 24 hours. Booking cancellation policy is not allowed.');
 assert.equal(a.requirements.find(x=>x.id==='bookingCancellation')?.status,'unclear');
});
test('single explicit policy retains the complete supported condition',()=>{
 const r=state('Build a website for staff. Add appointment booking. Booking cancellation policy is allowed until 24 hours before the slot.','bookingCancellation');
 assert.equal(r?.status,'confirmed');assert.match(r!.value!,/24 hours before the slot/);
});
test('legitimate agreed budget ranges retain both endpoints',()=>{
 const r=state(req+' Budget $400 to $600.','budget');assert.equal(r?.status,'confirmed');assert.match(r!.value!,/\$400 to \$600/);
});
test('short or forged source spans remain rejected on new guard paths',()=>{
 const source={id:'S01',kind:'request' as const,text:'Budget $5000 is proposed, not committed.'};
 const c=extract(source).find(x=>x.field==='budget')!;
 const clipped={...c,span:{sourceId:source.id,start:0,end:12,quote:source.text.slice(0,12)},proposed:'$5000'};
 assert.equal(assertCandidate(clipped,[source]),null);
});
const run=()=>judgeRun('Build an API for staff. Budget $1400 subject to approval. Deadline 2027-05-16.');
test('re-sealing a changed status and money value does not validate an unsupported claim',async()=>{
 const changed=run();const budget=changed.analysis.requirements.find(x=>x.id==='budget')!;
 budget.status='confirmed';budget.value='$1400';const sealed=await sealPassport({run:changed,proof:evaluateArena()});
 const verified=await verifyPassport(sealed);
 assert.equal(verified.digestMatches,true);assert.equal(verified.ok,false);
});
test('re-sealed duplicate requirement identities cannot pass as valid evidence ledger',async()=>{
 const changed=run();const budget=changed.analysis.requirements.find(x=>x.id==='budget')!;
 changed.analysis.requirements.push(structuredClone(budget));changed.receiptCount+=budget.spans.length;
 const verified=await verifyPassport(await sealPassport({run:changed,proof:evaluateArena()}));
 assert.equal(verified.digestMatches,true);assert.equal(verified.ok,false);
});
test('every research provider unavailable is explicit, never a completed review',async()=>{
 const result=await researchRun('traceability ambiguity',async()=>new Response('unavailable',{status:503}));
 assert.equal(result.state,'providers unavailable');assert.equal(result.sources.length,0);assert.ok(result.queries.every(q=>q.status==='unavailable'));assert.equal(result.rawBriefTransmitted,false);
});
test('production hosted scout cannot spend a configured key even if accidentally enabled',async()=>{
 const names=['VERCEL_ENV','BRIEFREADY_ADAPTION_ENABLED','ADAPTION_API_KEY'] as const;const before=Object.fromEntries(names.map(n=>[n,process.env[n]]));
 const originalFetch=globalThis.fetch;let calls=0;let code=0;
 try{
   process.env.VERCEL_ENV='production';process.env.BRIEFREADY_ADAPTION_ENABLED='true';process.env.ADAPTION_API_KEY='synthetic-not-a-key';
   globalThis.fetch=async()=>{calls++;return new Response('{}',{status:503})};
   const res={setHeader(){},status(n:number){code=n;return this},json(){return this}};
   await scout({method:'POST',body:{consent:true,clauses:[{id:'C1',text:'Build an API.'}]}},res);
   assert.equal(code,503);assert.equal(calls,0);
 }finally{globalThis.fetch=originalFetch;for(const n of names){if(before[n]===undefined)delete process.env[n];else process.env[n]=before[n]}}
});
test('independent judge diagnostic: alternatives for payment method remain unresolved',()=>{
 const text='Build a store for our bookshop. Payment method UPI or card; we will decide which. Refunds can be requested within 10 days. Budget ₹45,000.';
 assert.notEqual(state(text,'paymentMethod')?.status,'confirmed');checkReceipt(text);
});
test('independent judge diagnostic: mixed Hindi negation cannot confirm login',()=>{
 const text='Build a website for a physiotherapy clinic. हमें अभी login नहीं चाहिए. Add appointment booking. Deadline 2027-06-30.';
 const auth=state(text,'auth');assert.ok(auth?.status!=='confirmed'||auth.excluded);checkReceipt(text);
});
test('explicit budget and separately identified fee/currency facts are preserved, not conflated',()=>{
 for(const text of ['Budget $1000 including $50 hosting fees.','Budget $1000 plus $100 tax.','Budget ₹80000, equivalent to $950.']){
   const r=state(req+' '+text,'budget');assert.equal(r?.status,'confirmed',text);assert.equal(r?.value,text);
 }
 assert.equal(state(req+' Budget $1000. Stripe charges €25/month.','budget')?.value,'$1000');
 assert.equal(state(req+' Budget $1000 or $1500 depending on fees.','budget')?.status,'unclear');
});
test('a re-sealed fake benchmark score does not pass deterministic benchmark replay',async()=>{
 const proof=evaluateArena();proof.verified=999;
 const verified=await verifyPassport(await sealPassport({run:run(),proof}));
 assert.equal(verified.digestMatches,true);assert.equal(verified.ok,false);
 assert.ok(verified.errors.some(x=>x.includes('Benchmark replay mismatch')));
});
test('full policy text appears in actual editable brief export, not first match',async()=>{
 const {briefText}=await import('../src/engine.ts');
 const source='Build a website for staff. Add appointment booking and payments. Booking cancellation policy: cancel up to 24 hours before appointment. Refund cancelled appointments within 7 days after staff approval.';
 const a=analyze(source);const handoff=briefText(a);
 assert.match(handoff,/Booking cancellation policy: Booking cancellation policy: cancel up to 24 hours before appointment/);
 assert.match(handoff,/Refund policy: Refund cancelled appointments within 7 days after staff approval/);
});
test('explicit policy existence plus exact condition is not a contradictory commitment',()=>{
 const bare='Build a website for staff. Add appointment booking. ';
 assert.equal(state(bare+'Cancellation policy applies to appointment booking. Cancellations are allowed up to 48 hours before.','bookingCancellation')?.status,'confirmed');
 assert.equal(state(bare+'Cancellation policy is TBD. Cancellations are allowed up to 48 hours before.','bookingCancellation')?.status,'unclear');
});
test('year-first dates with mixed padding retain the year and enforce the calendar',()=>{
 for(const text of ['2027-2-30','2027/02/30','2027-2-29','2027-02-30T00:00:00Z']){
  const r=state(req+' Deadline '+text+'.','deadline');assert.equal(r?.status,'unclear',text);assert.match(r!.reason,/invalid|calendar/i,text);
  assert.notEqual(analyze(req,{deadline:{state:'answered',text}}).requirements.find(x=>x.id==='deadline')?.status,'confirmed',text);
 }
 for(const text of ['2027-2-5','2027/2/5','2028-2-29']){
  const r=state(req+' Deadline '+text+'.','deadline');assert.equal(r?.status,'confirmed',text);assert.equal(r?.value,text);
 }
});
test('contracted feature negation cannot become affirmative agreement',()=>{
 for(const [clause,field] of [["Login isn't required.",'auth'],["Payments aren’t needed.",'payment'],["Booking isn't in scope.",'booking']] as const){
   const r=state('Build a website for volunteers. '+clause,field);
   assert.ok(r?.status!=='confirmed'||r.excluded,clause);
 }
 const a=analyze("Build a website for volunteers. Login isn't required, add contact form.");
 assert.equal(a.requirements.find(r=>r.id==='auth')?.excluded,true);
 assert.equal(a.requirements.find(r=>r.id==='contact')?.excluded,false);
 checkReceipt("Build a website for volunteers. Login isn't required, add contact form.");
});
test('explicit locale format must be unambiguous and agree with the calendar in the exact date receipt',()=>{
 for(const d of ['12/31/2027 in DD/MM/YYYY format','31/12/2027 in MM/DD/YYYY format','07/08/2027 in DD/MM/YYYY format and MM/DD/YYYY format']){
  const r=state(req+' Deadline '+d+'.','deadline');assert.equal(r?.status,'unclear',d);
  assert.notEqual(analyze(req,{deadline:{state:'answered',text:d}}).requirements.find(x=>x.id==='deadline')?.status,'confirmed',d);
 }
 for(const d of ['07/08/2027 in DD/MM/YYYY format','12/31/2027 in MM/DD/YYYY format','31/12/2027 in DD/MM/YYYY format']){
  const source=req+' Deadline '+d+'.';const r=state(source,'deadline');
  assert.equal(r?.status,'confirmed',d);assert.ok(r?.value?.includes(d),d);checkReceipt(source);
 }
});
test('separate or competing locale context does not silently confirm a numeric date',()=>{
 for(const d of ['07/08/2027; date format DD/MM/YYYY','07/08/2027. Date format DD/MM/YYYY. Date format MM/DD/YYYY','07/08/2027 in DD/MM/YYYY format and 08/07/2027']){
  assert.equal(state(req+' Deadline '+d+'.','deadline')?.status,'unclear',d);
 }
});
