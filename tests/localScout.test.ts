import test from 'node:test';import assert from 'node:assert/strict';
import {analyze} from '../src/engine.ts';import {classifyScout,localScout} from '../src/localScout.ts';
import holdout from '../docs/local-scout/holdout.json' with {type:'json'};
test('synthetic held-out text classifier abstains on unknowns and preserves precision',()=>{
 const outcomes=holdout.map(([text,expected])=>({expected,...classifyScout(text)}));
 const accepted=outcomes.filter(x=>x.accepted);assert.ok(accepted.length>=20);assert.ok(accepted.every(x=>x.field===x.expected));assert.ok(outcomes.filter(x=>x.expected==='other').every(x=>!x.accepted));
});
test('local AI proposes an exact source clause but never sets a confirmed requirement',()=>{
 const a=analyze('Build an API. We can only allocate a fixed sum for this work.');
 const before=JSON.stringify(a);const local=localScout(a);assert.ok(local.some(x=>x.field==='budget'&&x.quote==='We can only allocate a fixed sum for this work.'));assert.equal(JSON.stringify(a),before);assert.notEqual(a.requirements.find(r=>r.id==='budget')?.status,'confirmed');
});
test('local AI does not surface already-confirmed or explicitly excluded requirements',()=>{
 const a=analyze('Build an API. Budget $500. No payments.');assert.ok(localScout(a).every(x=>a.requirements.find(r=>r.id===x.field)?.status!=='confirmed'));assert.ok(localScout(a).every(x=>!a.requirements.find(r=>r.id===x.field)?.excluded))
});
test('feature-only wording cannot be used as refund or cancellation policy evidence',()=>{
 const a=analyze('Build a website for clinic staff. 3 pages: home, services and bookings. Add appointment booking and payment. Payment method UPI. Our funding envelope has not been agreed yet. Deadline 2027-05-16. Hosting on Vercel. Client supplies content. Acceptance criteria: staff can create appointments and receive confirmation.');
 assert.ok(localScout(a).some(x=>x.field==='budget'&&x.quote==='Our funding envelope has not been agreed yet.'));
 assert.ok(!localScout(a).some(x=>x.field==='paymentRefund'||x.field==='bookingCancellation'));
});
