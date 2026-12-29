import test from 'node:test';
import assert from 'node:assert/strict';
import {analyze} from '../src/engine.ts';
import {scopeDebt} from '../src/scopeDebt.ts';
import {generateAcceptance} from '../src/intelligence.ts';
const text='Build an API. Target users are logistics operators. Budget $750. Deadline 2027-04-10.';
test('actual decision clears open debt while new conditions remain unapproved',()=>{
 const a=analyze(text),b=analyze(text,{acceptance:{state:'answered',text:'Returns valid JSON for an accepted request and rejects malformed input.'}});
 assert.deepEqual(scopeDebt(a),{open:1,dependent:0,pending:4,conditions:4});
 assert.deepEqual(scopeDebt(b),{open:0,dependent:0,pending:5,conditions:5});
 const [p,q]=generateAcceptance(b);
 assert.equal(scopeDebt(b,{[p.id]:{state:'approved',condition:p.condition},[q.id]:{state:'rejected',condition:q.condition},'stale':{state:'approved',condition:'old'}}).pending,4);
 assert.equal(scopeDebt(b,{[p.id]:{state:'draft',condition:p.condition}}).pending,5);
});
test('derived dependency lens deduplicates reachable fields and excludes roots from other-field count',()=>{
 // Deliberately constructed graph for closure logic; not a claim about parser extraction.
 const a=analyze(text);
 a.dependencyEdges=[{from:'acceptance',to:'budget'},{from:'acceptance',to:'deadline'},{from:'budget',to:'deadline'},{from:'deadline',to:'audience'}];
 assert.equal(scopeDebt(a).dependent,3);
});
