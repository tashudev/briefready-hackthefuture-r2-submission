import {test} from 'node:test';import assert from 'node:assert/strict';
import {analyze,briefText} from '../src/engine.ts';
import {compareDecisionSources} from '../src/decisionProof.ts';
const get=(text:string,field:string)=>analyze(text).requirements.find(x=>x.id===field)!;
const diagnostic=[
 ['conditional approval','Include online payments if our finance manager signs off.','payment','unclear',null],
 ['conditional range','Budget is $1000 to $1500 depending on the scope.','budget','unclear',null],
 ['agreed range','Budget $1000 to $1500.','budget','confirmed','Budget $1000 to $1500.'],
 ['relative date','Deadline 2 weeks after content arrives.','deadline','unclear',null],
 ['numeric shorthand','Budget ₹50k.','budget','confirmed','₹50k'],
 ['named year','Deadline 15 Jan 2027.','deadline','confirmed','15 Jan 2027'],
 ['role-specific conflict','Staff must sign in, but patients must not have an account.','auth','unclear',null],
 ['superseded date','Original delivery 2027-01-15 was superseded by 2027-02-15.','deadline','unclear',null],
 ['budget approximation','Budget around $1500.','budget','unclear',null],
 ['ceiling','Budget must not exceed $5000.','budget','confirmed','Budget must not exceed $5000.'],
 ['Indian magnitude','Budget no more than ₹2 lakh.','budget','confirmed','Budget no more than ₹2 lakh.'],
 ['ambiguous locale','Deadline 03/04/2027.','deadline','unclear',null],
 ['explicit date format','Deadline 01/31/2027.','deadline','confirmed','01/31/2027'],
 ['deposit versus total','Budget deposit $500 and total $1700.','budget','unclear',null],
 ['excluded payment','No payment integration.','payment','confirmed','No payment integration.'],
 ['unrelated content','Please say hello.','budget','missing',null],
] as const;
for(const [name,txt,field,status,expected]of diagnostic)test(name,()=>{const r=get('Build a website for clinic staff. '+txt,field);assert.equal(r.status,status);assert.equal(r.value,expected);const source='Build a website for clinic staff. '+txt;assert.ok(r.spans.every(s=>source.slice(s.start,s.end)===s.quote))});
test('lakh and numeric currency values compare without truncation',()=>{assert.ok(compareDecisionSources('Budget ₹2 lakh.','Budget ₹200000.').findings.some(f=>f.field==='budget'&&f.kind==='matching'));assert.ok(compareDecisionSources('Budget ₹50k.','Budget ₹60k.').findings.some(f=>f.field==='budget'&&f.kind==='conflict'))});
test('named date order comparison retains year',()=>{assert.ok(compareDecisionSources('Deadline January 15, 2027.','Deadline 15 Jan 2027.').findings.some(f=>f.field==='deadline'&&f.kind==='matching'));assert.ok(compareDecisionSources('Deadline 15 Jan 2027.','Deadline 15 Jan 2028.').findings.some(f=>f.field==='deadline'&&f.kind==='conflict'))});
test('role-specific auth must not be declared identical from feature inclusion',()=>{assert.ok(compareDecisionSources('Staff must sign in.','Patients must sign in.').findings.some(f=>f.field==='auth'&&f.kind==='clarify'))});
test('deliverable checklist explicitly denotes scope not implementation completion',()=>assert.match(briefText(analyze('Build a website.')),/Checked items indicate confirmed scope, not completed development/));
