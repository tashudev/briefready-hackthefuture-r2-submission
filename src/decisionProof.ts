import {analyze,type Requirement,type FieldId} from './engine.ts';
const feature=new Set<FieldId>(['contact','booking','payment','auth','charts','tracking','offline']);
const tidy=(s:string)=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!?।]+$/,'');
const uncertain=/\b(?:if|unless|maybe|perhaps|could|might|tentative|tbd|pending|not sure|not decided|possibly|provisional|estimate|roughly|approximately|subject to)\b|शायद|अभी तय नहीं|लगभग/i;
function value(r:Requirement){if(r.status!=='confirmed'||!r.value||r.spans.some(s=>uncertain.test(s.quote)))return null;const v=tidy(r.value);
 if(feature.has(r.id)){if(r.id==='auth'&&r.spans.some(s=>/\b(?:staff|employees?|patients?|customers?|admins?|guests?|only|except)\b/i.test(s.quote)))return null;return ['feature',r.excluded?'excluded':'included'];}
 if(r.id==='budget'){
  const m=v.match(/^([$₹€£]|inr|usd|eur|gbp|rs\.?)\s*([\d,.]+)(?:\s*(k|thousand|lakh|lac|crore|million|m|billion|bn))?$/i);
  if(m&&!r.spans.some(s=>/\b(?:per|monthly|annually|hourly|range|from|up to|at least|at most|no more than|not exceed|maximum|minimum|deposit|tax|excluding|including|between)\b|[≤≥<>]/i.test(s.quote))){
   const c:Record<string,string>={'$':'usd','₹':'inr','€':'eur','£':'gbp','rs':'inr','rs.':'inr'};const factors:Record<string,number>={k:1000,thousand:1000,lakh:100000,lac:100000,crore:10000000,million:1000000,m:1000000,billion:1000000000,bn:1000000000};
   const n=Number(m[2].replace(/,/g,''))*(m[3]?factors[m[3].toLowerCase()]:1);if(Number.isFinite(n)&&Number.isSafeInteger(Math.round(n*100)))return ['money:'+ (c[m[1]]??m[1]),String(n)];
  }
 }
 if(r.id==='deadline'){
  if(r.spans.some(s=>/\b(?:at\s+(?:\d{1,2}(?::\d{2})?\s*(?:am|pm)|noon|midnight)|IST|UTC|GMT|PST|EST|CET)\b/i.test(s.quote)))return null;
  if(/^\d{4}-\d\d-\d\d$/.test(v))return ['date',v];
  const month='Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
  const q=r.spans.map(s=>s.quote).join(' ');const first=q.match(new RegExp('\\b('+month+')\\s+(\\d{1,2})(?:st|nd|rd|th)?[,]?\\s+(\\d{4})\\b','i'));const second=q.match(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+('+month+')[,]?\\s+(\\d{4})\\b','i'));
  if(first||second){const mn=first?first[1]:second![2],day=Number(first?first[2]:second![1]),year=Number(first?first[3]:second![3]),n=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(mn.slice(0,3).toLowerCase()),d=new Date(Date.UTC(year,n,day));if(d.getUTCFullYear()===year&&d.getUTCMonth()===n&&d.getUTCDate()===day)return ['date',d.toISOString().slice(0,10)]}
 }
 return null;
}
export function compareDecisionSources(left:string,right:string){
 const a=analyze(left),b=analyze(right);
 const findings=a.requirements.flatMap(r=>{const s=b.requirements.find(x=>x.id===r.id);if(!s||!r.spans.length||!s.spans.length)return [];
  const x=value(r),y=value(s);let kind:'conflict'|'clarify'|'matching'='clarify';
  if(x&&y&&x[0]===y[0])kind=x[1]===y[1]?'matching':'conflict';
  else if(r.status==='confirmed'&&s.status==='confirmed'&&r.excluded===s.excluded&&JSON.stringify(r.spans.map(z=>tidy(z.quote)))===JSON.stringify(s.spans.map(z=>tidy(z.quote)))&&!r.spans.concat(s.spans).some(z=>uncertain.test(z.quote)))kind='matching';
  return [{field:r.id,label:r.label,kind,left:r.spans.filter(z=>left.slice(z.start,z.end)===z.quote),right:s.spans.filter(z=>right.slice(z.start,z.end)===z.quote),question:'Which source governs '+r.label.toLowerCase()+'? '+r.question}];
 });
 return {findings,conflicts:findings.filter(f=>f.kind==='conflict').length,clarify:findings.filter(f=>f.kind==='clarify').length,matching:findings.filter(f=>f.kind==='matching').length,scopeMutated:false};
}
