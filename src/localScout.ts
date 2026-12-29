import training from '../docs/local-scout/train.json' with {type:'json'};
import {indexedSourceClauses,type Analysis,type FieldId} from './engine.ts';
export type ScoutCandidate={field:FieldId;clauseId:string;quote:string;similarity:number;question:string};
const stop=new Set(['the','to','a','an','of','it','is','our','we','and','for','this','that','be','on','with','must','can','will','have']);
function features(t:string){
 const words=t.toLowerCase().normalize('NFKC').replace(/[^a-z0-9$£₹]+/g,' ').trim().split(/\s+/).filter(Boolean);
 const out=new Map<string,number>();
 const put=(k:string,w:number)=>out.set(k,(out.get(k)??0)+w);
 for(const w of words.filter(w=>!stop.has(w))){put('w:'+w,2.3);const z='^'+w+'$';for(let i=0;i+3<=z.length;i++)put('c:'+z.slice(i,i+3),.65)}
 for(let i=0;i+1<words.length;i++)if(!stop.has(words[i])||!stop.has(words[i+1]))put('b:'+words[i]+' '+words[i+1],1.2);
 return out;
}
const docs=Object.entries(training).flatMap(([field,examples])=>examples.map(text=>({field,features:features(text)})));
const df=new Map<string,number>();for(const d of docs)for(const k of d.features.keys())df.set(k,(df.get(k)??0)+1);
const idf=(k:string)=>Math.log(1+docs.length/(1+(df.get(k)??0)));
function normalized(f:Map<string,number>){const o=new Map<string,number>();let n=0;for(const [k,v] of f){if(!df.has(k))continue;const z=v*idf(k);o.set(k,z);n+=z*z}if(n)for(const[k,v]of o)o.set(k,v/Math.sqrt(n));return o}
const model=docs.map(d=>({field:d.field,vector:normalized(d.features)}));
export const SCOUT_THRESHOLD=.22,SCOUT_MARGIN=.045;
// Conservative domain gates prevent superficial n-gram similarity from suggesting
// unrelated fields. This is candidate eligibility, never an evidence confirmation.
const domainAnchors:Record<string,RegExp>={
 budget:/\b(spend|spending|budget|cost|costs|funding|allocation|allocate|amount|financial|expenditure|expense|cap|price|pay|ceiling)\b|[$£₹]/i,
 deadline:/\b(deadline|due|delivery|deliver|delivered|launch|ship|release|finish|finished|completion|ready|handover|hand it over|week|month|friday|before|no later)\b/i,
 hosting:/\b(host|hosting|cloud|server|infrastructure|deploy|deployment|deployed|vps|domain|publish)\b/i,
 audience:/\b(users?|customers?|audience|staff|operators?|students?|workers?|technicians?|families|shopkeepers|retailers|managers|faculty|team|intended)\b/i,
 acceptance:/\b(acceptance|accept|accepted|approve|approves|sign.off|done|finished|complete|completed|completion|checks?|criteria|tests?|judged|verify|verified|demonstrated)\b/i,
 bookingCancellation:/\b(booking|bookings|appointment|appointments|reservation|reservations|reschedule|scheduled|cancel|cancelled|cancellation|slot|booked)\b/i,
 paymentRefund:/\b(refund|refunds|refundable|reimburse|reimbursement|repayment|payment|payments|money|purchase|charge|transaction|paid|buyer)\b/i,
 security:/\b(security|confidential|encrypt|encrypted|private|sensitive|authorized|unauthorized|access|protect|restricted|safeguard|records|approved personnel)\b/i,
 other:/.*/
};
function eligible(field:string,text:string){
 if(!domainAnchors[field]?.test(text))return false;
 // An included payment or booking feature is not evidence of its refund or cancellation policy.
 if(field==='paymentRefund'&&!/\b(refunds?|refundable|non-refundable|reimburse(?:ment|d|s)?|repay(?:ment|s)?|money back|revers(?:ed|al|e|ing)|return(?:ed|ing)? (?:the |customers?'? )?(?:money|payments?|amount|charge)|sent back)\b/i.test(text))return false;
 if(field==='bookingCancellation'&&!/\b(cancel(?:led|lation|lations|ling)?|reschedule|withdraw|retract|back out|calling off|release (?:a |the )?(?:booked|reserved|scheduled)?)\b/i.test(text))return false;

 if(field==='deadline'&&/\b(what counts as|definition of done|consider it done|sign.off|acceptance)\b/i.test(text))return false;
 return true
}
export function classifyScout(text:string){const q=normalized(features(text)),best=new Map<string,number>();for(const d of model){if(!eligible(d.field,text))continue;let score=0;for(const[k,v] of q)score+=v*(d.vector.get(k)??0);best.set(d.field,Math.max(score,best.get(d.field)??0))}const ranked=[...best].sort((a,b)=>b[1]-a[1]);const [top,runner]=ranked;const margin=top[1]-(runner?.[1]??0);return {field:top[0],similarity:top[1],margin,accepted:top[0]!=='other'&&top[1]>=SCOUT_THRESHOLD&&margin>=SCOUT_MARGIN}}
export function localScout(a:Analysis):ScoutCandidate[]{
 const out:ScoutCandidate[]=[];const seen=new Set<string>();
 for(const c of indexedSourceClauses(a.sources[0])){
  const label=classifyScout(c.span.quote);if(!label.accepted)continue;
  const r=a.requirements.find(x=>x.id===label.field&&x.status!=='confirmed');
  if(!r||seen.has(r.id)||r.excluded)continue;seen.add(r.id);
  out.push({field:r.id,clauseId:c.id,quote:c.span.quote,similarity:label.similarity,question:r.question})
 }
 return out.sort((a,b)=>b.similarity-a.similarity).slice(0,5)
}
