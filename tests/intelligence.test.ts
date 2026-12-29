import test from 'node:test';import assert from 'node:assert/strict';
import {analyze,extract} from '../src/engine.ts';
import {appendSnapshot,archiveJson,compareScope,makeSnapshot,reviewModelProposals,runLocalReplay,SNAPSHOT_LIMIT} from '../src/intelligence.ts';
test('version snapshot is independent of current analysis and retains evidence',()=>{
 const a=analyze('Build an API. Budget $500.');const s=makeSnapshot(a,'1','2026-12-28T04:45:00Z');
 a.sources[0].text='changed';assert.equal(s.analysis.sources[0].text,'Build an API. Budget $500.');
});
test('scope diff flags price, removal and new deliverable dependency',()=>{
 const before=analyze('Build a website. Budget $500. Add booking.');
 const after=analyze('Build a website. Budget $900. No booking. Add contact form.');
 const dif=compareScope(before,after);
 assert.equal(dif.find(x=>x.field==='budget')?.kind,'Changed');
 assert.equal(dif.find(x=>x.field==='booking')?.after?.excluded,true);
 assert.equal(dif.find(x=>x.field==='bookingType')?.kind,'Removed');
 assert.equal(dif.find(x=>x.field==='contact')?.kind,'Added');
 assert.ok(dif.find(x=>x.field==='contact')?.impact.includes('Contact destination'));
});
test('same input is unchanged; human confirmation constitutes a revision',()=>{
 const text='Build an API. Budget $500.';const a=analyze(text);
 assert.deepEqual(compareScope(a,analyze(text)),[]);
 assert.equal(compareScope(a,analyze(text,{deadline:{state:'answered',text:'2027-01-02'}})).find(x=>x.field==='deadline')?.kind,'Changed');
});
test('snapshot cap does not silently discard source evidence',()=>{
 const a=analyze('Build an API.');let h=[];
 for(let i=0;i<SNAPSHOT_LIMIT;i++)h=appendSnapshot(h,makeSnapshot(a,String(i)));
 assert.throws(()=>appendSnapshot(h,makeSnapshot(a,'new')),/maximum/);
 assert.throws(()=>appendSnapshot([],makeSnapshot(a,'1')).concat(appendSnapshot([makeSnapshot(a,'1')],makeSnapshot(a,'1'))),/Duplicate/);
 assert.equal(JSON.parse(archiveJson(h,a)).snapshots.length,SNAPSHOT_LIMIT);
});
test('hybrid boundary checks model candidate quote, field and origin without modifying analysis',()=>{
 const a=analyze('Build an API. Budget $500. Maybe add booking.');
 const src=a.sources[0];const exact=extract(src).find(x=>x.field==='budget')!;
 const conditional=extract(src).find(x=>x.field==='booking')!;
 const model={...exact,origin:'model'};
 const output=reviewModelProposals(JSON.stringify([model,{...model,proposed:'$900'},{...model,origin:'answer'},{...model,span:{...model.span,quote:'forged'}},{...conditional,origin:'model'}]),a);
 assert.deepEqual(output.map(x=>x.status),['Verified explicit','Rejected','Rejected','Rejected','Unclear']);
 assert.equal(a.requirements.find(x=>x.id==='budget')?.value,'$500');
});
test('proposal schema and max length reject invalid data',()=>{
 const a=analyze('Build an API.');
 assert.throws(()=>reviewModelProposals('{broken',a),/Invalid JSON/);
 assert.throws(()=>reviewModelProposals('{}',a),/array/);
 assert.throws(()=>reviewModelProposals(JSON.stringify(Array(31).fill({})),a),/at most/);
 assert.throws(()=>reviewModelProposals('x'.repeat(24001),a),/exceeds/);
});
test('local replay measures repeatability and exact quotes without claiming accuracy',()=>{
 const r=runLocalReplay('Build an API. Budget $500.',5);
 assert.equal(r.runs,5);assert.equal(r.consistent,true);assert.equal(r.exact,r.total);assert.ok(r.p95Ms>=r.p50Ms);
});
test('shareable change review states potential impact and keeps exact raw request out',async()=>{
 const {changeReview}=await import('../src/intelligence.ts');
 const baseline=makeSnapshot(analyze('Build an API. Budget $500. PRIVATE unrelated note xyz.'),'1');
 const next=analyze('Build an API. Budget $900. Deadline ASAP.');
 const report=changeReview(baseline,next);
 assert.match(report,/Budget boundary — Changed/);assert.match(report,/Before: \$500/);assert.match(report,/After: \$900/);assert.match(report,/Potential impact:/);assert.match(report,/REVIEW REQUIRED/);
 assert.doesNotMatch(report,/PRIVATE unrelated note xyz/);
});
test('crash scenarios surface cancellation/refund issues and suppress explicitly excluded payment',async()=>{
 const {crashScenarios}=await import('../src/intelligence.ts');
 const a=analyze('Build a website. Add booking. Add payment.');
 assert.ok(crashScenarios(a).some(x=>x.field==='bookingCancellation'));
 assert.ok(crashScenarios(a).some(x=>x.field==='paymentRefund'));
 const b=analyze('Build a website. Add booking. No payments.');
 assert.ok(!crashScenarios(b).some(x=>x.field==='paymentRefund'));
 const resolved=analyze('Build a website. Add booking. Add payment.',{bookingCancellation:{state:'answered',text:'Cancellation allowed until 24 hours before slot.'},paymentRefund:{state:'answered',text:'Full refund within 7 days authorized by administrator.'}});
 assert.ok(!crashScenarios(resolved).some(x=>x.field==='bookingCancellation'||x.field==='paymentRefund'));
});
test('acceptance generator only proposes for confirmed nonexcluded evidence; review never means executed',async()=>{
 const {generateAcceptance,acceptanceReviewText}=await import('../src/intelligence.ts');
 const a=analyze('Build an API. No payments. Maybe add booking. Budget $500.');
 const proposals=generateAcceptance(a);
 assert.ok(proposals.some(x=>x.field==='deliverable'));assert.ok(!proposals.some(x=>x.field==='payment'||x.field==='booking'));
 assert.ok(proposals.every(x=>x.origin==='proposal'&&x.evidence.length));
 const result=acceptanceReviewText(a,{'AT-deliverable':{state:'approved',condition:'Return valid JSON.'}});
 assert.match(result,/Reviewer-approved condition \(not executed\)/);assert.match(result,/Return valid JSON/);assert.match(result,/Proposed \/ not agreed/);
});
test('vague cancellation/refund review cannot falsely close crash test',async()=>{
 const {crashScenarios}=await import('../src/intelligence.ts');
 const a=analyze('Build a website. Add booking. Add payment.',{bookingCancellation:{state:'answered',text:'I do not know'},paymentRefund:{state:'answered',text:'Whatever the customer wants'}});
 assert.ok(crashScenarios(a).some(x=>x.field==='bookingCancellation'));
 assert.ok(crashScenarios(a).some(x=>x.field==='paymentRefund'));
});
