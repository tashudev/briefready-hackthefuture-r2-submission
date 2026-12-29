import {analyze,extract,MAX_INPUT} from './engine.ts';
import {evaluateArena} from './proofArena.ts';
// Canonical, local-only integrity check. A digest is not an authenticated signature.
const FORMAT='briefready-evidence-passport-v2',MAX_BYTES=2_000_000;
type Dict=Record<string,unknown>;
export type Integrity={algorithm:'SHA-256';digest:string;meaning:string};
export type Passport=Dict&{format:string;integrity:Integrity};
type Verification={ok:boolean;digestMatches:boolean;receiptsChecked:number;errors:string[];meaning:string};
const obj=(v:unknown):v is Dict=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const MEANING='Consistency against the included payload only. Not an authenticated signature, proof of source authorship, or approved scope.';
function canonical(x:unknown,depth=0):string{
 if(depth>60)throw Error('Passport nesting exceeds limit');
 if(x===null||typeof x==='boolean'||typeof x==='string')return JSON.stringify(x);
 if(typeof x==='number'){if(!Number.isFinite(x))throw Error('Invalid numeric value');return JSON.stringify(x)}
 if(Array.isArray(x))return '['+x.map(v=>canonical(v,depth+1)).join(',')+']';
 if(obj(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k],depth+1)).join(',')+'}';
 throw Error('Unsupported passport value');
}
async function digest(payload:Dict){const bytes=new TextEncoder().encode(canonical(payload));if(bytes.length>MAX_BYTES)throw Error('Passport exceeds size limit');const hash=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')}
export async function sealPassport(input:Dict):Promise<Passport>{
 const payload:Dict=JSON.parse(JSON.stringify({...input,format:FORMAT}));
 delete payload.integrity;
 return {...payload,format:FORMAT,integrity:{algorithm:'SHA-256',digest:await digest(payload),meaning:MEANING}};
}
export async function verifyPassport(raw:unknown):Promise<Verification>{
 const result:Verification={ok:false,digestMatches:false,receiptsChecked:0,errors:[],meaning:MEANING};
 try{
  if(typeof raw==='string'){if(new TextEncoder().encode(raw).length>MAX_BYTES)throw Error('Passport exceeds size limit');raw=JSON.parse(raw)}
  if(!obj(raw)||raw.format!==FORMAT||!obj(raw.integrity)||raw.integrity.algorithm!=='SHA-256'||typeof raw.integrity.digest!=='string'||!/^[a-f0-9]{64}$/.test(raw.integrity.digest))throw Error('Invalid or unsupported passport');
  const {integrity,...payload}=raw;result.digestMatches=await digest(payload)===integrity.digest;
  if(!result.digestMatches)result.errors.push('Digest mismatch: payload differs from the recorded integrity receipt.');
  const run=payload.run;
  if(!obj(run)||!obj(run.analysis)||!Array.isArray(run.analysis.sources)||!Array.isArray(run.analysis.requirements))throw Error('Missing source or requirement ledger');
  const sources=new Map<string,string>();for(const source of run.analysis.sources){if(!obj(source)||typeof source.id!=='string'||typeof source.text!=='string'||sources.has(source.id))throw Error('Invalid or duplicate source identity');sources.set(source.id,source.text)}
  const identities=new Set<string>();
  if(run.scopeMutated!==false)result.errors.push('Passport claims scope mutation; this verifier expects non-mutating evidence.');
  for(const req of run.analysis.requirements){
   if(!obj(req)||typeof req.id!=='string'||!Array.isArray(req.spans))throw Error('Invalid requirement ledger');
   if(identities.has(req.id))result.errors.push('Duplicate requirement identity: '+req.id);
   identities.add(req.id);
   if(!['confirmed','unclear','missing'].includes(String(req.status)))result.errors.push('Invalid requirement status: '+req.id);
   if(req.status==='confirmed'&&req.spans.length===0)result.errors.push('Confirmed requirement has no evidence: '+req.id);
   for(const span of req.spans){
    result.receiptsChecked++;
    if(!obj(span)||typeof span.sourceId!=='string'||typeof span.quote!=='string'||!Number.isInteger(span.start)||!Number.isInteger(span.end)){result.errors.push('Invalid receipt structure: '+req.id);continue}
    const source=sources.get(span.sourceId),start=span.start as number,end=span.end as number;
    if(source===undefined||start<0||end<=start||end>source.length||source.slice(start,end)!==span.quote)result.errors.push('Exact source receipt mismatch: '+req.id);
   }
  }
  // A valid digest and exact quote alone do not verify the *meaning* assigned
  // to that quote. The Proof Arena export is a non-mutating, request-only run;
  // re-analyze its original source and compare the complete claimed ledger.
  // This still does not authenticate the original source's author or consent.
  const original=run.analysis.sources[0];
  if(run.analysis.sources.length!==1||!obj(original)||original.kind!=='request'||original.id!=='S01'||typeof original.text!=='string'||original.text.length>MAX_INPUT)result.errors.push('Unexpected source ledger for a non-mutating challenge.');
  else{
   const replay=analyze(original.text);
   const project=(r:Dict)=>({id:r.id,status:r.status,value:r.value,excluded:r.excluded,required:r.required,origin:r.origin,decision:r.decision,spans:r.spans});
   if(canonical(replay.requirements.map(r=>project(r)))!==canonical(run.analysis.requirements.map(r=>project(r as Dict))))
     result.errors.push('Scope replay mismatch: claimed values, decisions or receipts differ from deterministic analysis.');
   if(canonical(replay.counts)!==canonical(run.analysis.counts)||replay.readiness!==run.analysis.readiness||canonical(replay.dependencyEdges)!==canonical(run.analysis.dependencyEdges)||canonical(replay.blockers.map(r=>r.id))!==canonical((run.analysis.blockers as Dict[]).map(r=>r.id)))
     result.errors.push('Scope replay mismatch: readiness, counts or dependencies differ.');
   if(run.naive!==extract(replay.sources[0]).length||run.exact!==true||run.decision!=='Human review required')result.errors.push('Scope replay mismatch: unsupported run summary.');
  }
  // Reported deterministic benchmark labels and totals must also reproduce.
  // Timing is a measurement of the original run, not independently attested.
  if(!obj(payload.proof))result.errors.push('Missing benchmark evidence.');
  else {
   const expected=evaluateArena(), claimed=payload.proof;
   if(claimed.baseline!==expected.baseline||claimed.verified!==expected.verified||claimed.total!==expected.total||claimed.freshCount!==expected.freshCount||canonical(claimed.rows)!==canonical(JSON.parse(JSON.stringify(expected.rows))))
    result.errors.push('Benchmark replay mismatch: reported labels or totals do not reproduce.');
  }
  if(typeof run.receiptCount!=='number'||run.receiptCount!==result.receiptsChecked)result.errors.push('Receipt count mismatch.');
  if(result.receiptsChecked===0)result.errors.push('No exact receipts to verify; clarify the brief.');
  result.ok=result.digestMatches&&result.errors.length===0;
  return result;
 }catch(e){result.errors.push((e as Error).message);return result}
}
export function tamperCopy(passport:Passport):Passport{
 const changed:Passport=structuredClone(passport);const run=changed.run as Dict;
 const a=run.analysis as Dict;const reqs=a.requirements as Dict[];
 const req=reqs.find(r=>Array.isArray(r.spans)&&r.spans.length);
 if(req){const s=(req.spans as Dict[])[0];s.quote=String(s.quote)+' [tampered]';}else changed.scope='tampered scope';
 return changed;
}
