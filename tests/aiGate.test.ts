import test from 'node:test';import assert from 'node:assert/strict';
import {analyze} from '../src/engine.ts';
import {evaluateIndexedProposals,prepareIndexedRequest,requestAdaption} from '../src/aiGate.ts';
import {reviewModelProposals} from '../src/intelligence.ts';
import observed from '../docs/ai-experiments/adaption-chat-first-response.json' with {type:'json'};
test('real Adaption chat result is rejected by the exact gate rather than inventing confirmed facts',()=>{
 const a=analyze(observed.input);const r=reviewModelProposals(JSON.stringify(observed.observedCandidates),a);assert.equal(r.length,6);assert.ok(r.every(x=>x.status==='Rejected'));
});
test('indexed candidate gate uses canonical receipt, preserves unknowns and rejects hallucinated IDs',()=>{
 const a=analyze('Build a website. Add booking and payments. Delivery ASAP.');
 const clauses=prepareIndexedRequest(a);assert.equal(clauses[0].text,'Build a website.');
 const r=evaluateIndexedProposals([{clauseId:'C1',field:'deliverable',reason:'explicit',question:'Which pages?'},{clauseId:'C2',field:'bookingType',reason:'not specified',question:'Which model?'},{clauseId:'C99',field:'budget',reason:'guessed',question:'Budget?'}],a);
 assert.deepEqual(r.map(x=>x.status),['Verified existing evidence','New suggestion — review manually','Rejected']);assert.equal(r[0].quote,'Build a website.');assert.equal(a.requirements.find(x=>x.id==='bookingType')?.status,'missing');
});
test('duplicate model candidates and malformed text rejected',()=>{
 const a=analyze('Build an API.');const x={clauseId:'C1',field:'deliverable',reason:'explicit',question:'What API?'};
 assert.deepEqual(evaluateIndexedProposals([x,x,{...x,question:''}],a).map(r=>r.status),['Verified existing evidence','Rejected','Rejected']);
});
test('network is consent-gated; provider failure keeps original analysis and safe fallback',async()=>{
 const a=analyze('Build an API.');let attempts=0;
 const mock=async()=>{attempts++;return new Response('{}',{status:503})};
 await assert.rejects(requestAdaption(a,false,mock as typeof fetch),/consent/);assert.equal(attempts,0);
 await assert.rejects(requestAdaption(a,true,mock as typeof fetch),/unavailable/);assert.equal(attempts,1);assert.equal(a.requirements.find(x=>x.id==='deliverable')?.status,'confirmed');
});
test('actual same-origin client adapter handles valid provider mock without auto-confirming',async()=>{
 const a=analyze('Build an API.');let sent:unknown;
 const mock=async(_url:unknown,init?:RequestInit)=>{sent=JSON.parse(String(init?.body));return new Response(JSON.stringify({proposals:[{clauseId:'C1',field:'deliverable',reason:'explicit',question:'What inputs?'}]}))};
 const result=await requestAdaption(a,true,mock as typeof fetch);assert.equal(result[0].status,'Verified existing evidence');assert.equal((sent as {consent:boolean}).consent,true);
});
test('live indexed Adaption output identifies missed budget/temporal questions without auto-confirmation',async()=>{
 const {default:x}=await import('../docs/ai-experiments/adaption-indexed-second-response.json',{with:{type:'json'}});
 const a=analyze(x.input),before=JSON.stringify(a),r=evaluateIndexedProposals(x.proposals,a);
 assert.equal(r.length,5);
 assert.ok(r.some(y=>y.field==='budget'&&y.status==='New suggestion — review manually'));
 assert.ok(r.some(y=>y.field==='deadline'&&y.status==='Unclear existing evidence'));
 assert.equal(JSON.stringify(a),before);assert.ok(r.every(y=>y.status!=='Rejected'));
});
