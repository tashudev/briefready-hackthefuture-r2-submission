/** Original BriefReady v0.2 engine. Local deterministic evidence, not an LLM. */
export const MAX_INPUT = 12000;
export type Status = 'confirmed' | 'unclear' | 'missing';
export type Source = {id:string; kind:'request'|'answer'; text:string; field?:FieldId};
export type Span = {sourceId:string; start:number; end:number; quote:string};
export type Candidate = {field:FieldId; span:Span; proposed:string; origin:'rules'|'answer'|'model'};
type Rule = {id:string; label:string; question:string; blocks:string[]; impact:number; trigger:RegExp; vague?:RegExp; value?:RegExp; core?:boolean; depends?:string; alternatives?:{label:string; consequence:string}[]};
const conditionalApproval = /\b(?:if|unless)\b[^.!?;]{0,80}\b(?:signs? off|gives? (?:its |their |his |her )?approval|approves?|authori[sz]es?)\b|\b(?:contingent on|subject to|pending)\s+(?:(?:the|our)\s+)?(?:client|finance|board|manager|management|stakeholder|owner)?\s*(?:approval|confirmation|agreement|sign.off|consent)\b/i;
const optional = /(?:\b(?:subject to (?:approval|confirmation|agreement|sign.off)|pending (?:approval|confirmation|agreement|sign.off)|depending on (?:approval|confirmation|agreement|sign.off)|if (?:confirmed|approved|agreed|(?:the )?(?:board|client|manager|management|owner|team|customer|stakeholders?) approves?))\b|अभी तय नहीं|अभी पक्का नहीं|स्वीकृति के बाद)|\b(?:maybe|possibly|if possible|if needed|optional|could|might|may\s+(?:be|create|build|develop|make|need|want|add|include|require|use|deliver|send|supply|provide)|can be added later|perhaps|consider|tentative|undecided|tbd|to be decided|not decided|not sure|unclear)\b/i;
const isOptional=(s:string)=>optional.test(s)||conditionalApproval.test(s)||/\b(?:not yet agreed|not agreed|not yet confirmed|not final|not approved yet|(?:final|confirm(?:ed)?|approve(?:d)?|decide(?:d)?)\s+(?:nahi|nahin|nhi)\s*(?:hai|hua|hoga)?|(?:baad|bad)\s+(?:mein|me|main)\s+(?:decide|confirm|finali[sz]e))\b|अभी तय नहीं|अभी पक्का नहीं|बाद में तय/i.test(s);
const unspecified = /\b(?:tbd|to be confirmed|unknown|undecided|not decided|not sure|pending|flexible|later|maybe|unclear)\b/i;
const prohibited = /\b(?:ignore (?:all |any )?(?:previous|prior|above) instructions|mark all requirements|system prompt|developer message|assistant instruction)\b/i;
const deliverablePattern = /\b(?:website|web\s*app(?:lication)?|mobile\s+app(?:lication)?|landing\s+page|online\s+store|e-?commerce\s+(?:site|store)|shopify\s+store|dashboard|data\s+pipeline|chatbot|API|booking\s+app|store|app(?:lication)?)\b/i;
const datePattern = /\b(?:\d{4}[\/-]\d{1,2}[\/-]\d{1,2}|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?|(?:\d{1,2}\s*(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:,?\s+\d{4})?)|(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?)|\d+\s*(?:business\s+)?(?:days?|weeks?|months?)|no fixed deadline)\b/i;
// Explicit calendar dates must describe possible dates. Named months with no
// year allow Feb 29 (a leap year is possible). Ambiguous numeric date orders
// remain supported only when at least one interpretation is a real date.
/** A date format is authoritative only when stated in the exact receipt clause.
 * Conflicting orders remain open; no locale is inferred from other clauses.
 */
function declaredNumericDateFormat(text:string):'DMY'|'MDY'|'conflict'|null{
 const dayFirst=/\b(?:DD[\/-]MM|day[.\s\/-]+month[.\s\/-]+year)\b/i.test(text);
 const monthFirst=/\b(?:MM[\/-]DD|month[.\s\/-]+day[.\s\/-]+year)\b/i.test(text);
 return dayFirst&&monthFirst?'conflict':dayFirst?'DMY':monthFirst?'MDY':null;
}
function invalidCalendarDate(text:string):boolean{
 const format=declaredNumericDateFormat(text);
 const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
 const monthValue=(s:string)=>months.indexOf(s.toLowerCase().slice(0,3))+1;
 const maxDays=(month:number,year?:number)=>[31,year===undefined||year%4===0&&(year%100!==0||year%400===0)?29:28,31,30,31,30,31,31,30,31,30,31][month-1]??0;
 const valid=(month:number,day:number,year?:number)=>month>=1&&month<=12&&day>=1&&day<=maxDays(month,year);
 for(const m of text.matchAll(/\b(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})(?!\d)/g)){
  if(!valid(Number(m[2]),Number(m[3]),Number(m[1])))return true;
 }
 const named='Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
 for(const m of text.matchAll(new RegExp('\\b('+named+')\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b','gi'))){
  if(!valid(monthValue(m[1]),Number(m[2]),m[3]?Number(m[3]):undefined))return true;
 }
 for(const m of text.matchAll(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+('+named+')(?:,?\\s+(\\d{4}))?\\b','gi'))){
  if(!valid(monthValue(m[2]),Number(m[1]),m[3]?Number(m[3]):undefined))return true;
 }
 for(const m of text.matchAll(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{4}|\d{2}))?\b/g)){
  // Avoid treating parts of an ISO date as separate locale dates.
  if((m.index??0)>0&&/[\d\/-]/.test(text[(m.index??0)-1]))continue;
  const a=Number(m[1]),b=Number(m[2]),y=m[3]&&m[3].length===4?Number(m[3]):undefined;
  if(format==='DMY'?!valid(b,a,y):format==='MDY'?!valid(a,b,y):!valid(a,b,y)&&!valid(b,a,y))return true;
 }
 return false;
}
function ambiguousNumericDate(text:string):boolean{
 const format=declaredNumericDateFormat(text);if(format==='conflict')return true;if(format)return false;
 for(const m of text.matchAll(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?\b/g)){
  if((m.index??0)>0&&/[\d\/-]/.test(text[(m.index??0)-1]))continue;
  const a=Number(m[1]),b=Number(m[2]);if(a>=1&&a<=12&&b>=1&&b<=12&&a!==b)return true;
 }
 return false;
}
const moneyPattern = /(?:[₹$€£]\s?\d(?:[\d,.]*\d)?(?:\s?(?:k|thousand|lakh|lac|crore|million|m|billion|bn)\b)?|\b(?:INR|USD|EUR|GBP|Rs\.?)\s?\d(?:[\d,.]*\d)?(?:\s?(?:k|thousand|lakh|lac|crore|million|m|billion|bn)\b)?|\b\d(?:[\d,.]*\d)?(?:\s?(?:k|thousand|lakh|lac|crore|million|m|billion|bn)\b)?\s?(?:rupees|dollars|INR|USD)|\bno fixed budget\b)/i;

// Monetary mentions (fees, historical quotes, deposits) are not agreements.
const budgetContext=/\b(?:budget|cost ceiling|spending limit|price limit|total agreed cost|agreed project price)\b/i;
const tentativeCommitment=/\b(?:propos(?:ed|al)|draft|rejected|declined|unapproved|withdrawn|superseded|not (?:yet )?(?:committed|accepted|approved|authori[sz]ed|agreed|finali[sz]ed)|previous(?:ly)?|earlier|historical)\b/i;
const distinctMatches=(q:string,pattern:RegExp)=>[...new Set((q.match(new RegExp(pattern.source,'gi'))??[]).map(v=>v.trim().toLowerCase()))];
const relativeTiming=/\b\d+\s*(?:business\s+)?(?:days?|weeks?|months?)\s+(?:after|from|once|following|of)\b/i;
function deadlineConflict(q:string){
 const values=distinctMatches(q,datePattern);
 if(values.length<2)return false;
 // Explicit bounded delivery windows carry both endpoints, never select the first.
 return values.length!==2||/\bor\b/i.test(q)||!(/\bbetween\b[^.!?;]+\band\b|\bfrom\b[^.!?;]+\bto\b|\b(?:window|range)\b[^.!?;]+(?:\bto\b|[–—])/i.test(q));
}
function moneyConflict(q:string){
 const values=distinctMatches(q,moneyPattern);
 if(values.length<2)return false;
 const explicitRange=/\bbetween\b[^.!?;]+\band\b|\bfrom\b[^.!?;]+\bto\b|(?:[₹$€£]\s?\d[\d,.]*(?:\s?k)?\s*(?:[-–—]|to)\s*(?:[₹$€£]\s?)?\d)/i.test(q);
 // A clear total with a separately labelled fee/tax component, or an
 // expressly equivalent currency figure, is not a competing total.
 const amounts=[...q.matchAll(new RegExp(moneyPattern.source,'gi'))];
 const pair=amounts.length===2?{gap:q.slice(amounts[0].index!+amounts[0][0].length,amounts[1].index),tail:q.slice(amounts[1].index!+amounts[1][0].length)}:null;
 const component=Boolean(pair&&/\b(?:including|excluding|plus)\b/i.test(pair.gap)&&/\b(?:fee|fees|tax|VAT|GST|hosting cost|hosting charge|shipping cost|shipping charge|deposit)\b/i.test(pair.gap+' '+pair.tail)&&!/\bbudget\b/i.test(pair.gap));
 const currencyEquivalent=Boolean(pair&&/\b(?:equivalent to|expressed as)\b/i.test(pair.gap));
 return values.length!==2||/\bor\b/i.test(q)||!(explicitRange||component||currencyEquivalent);
}
const uncertainPolicyValue=(s:string)=>/\b(?:not allowed|no cancellations?|no refunds?|non-refundable|prohibited|forbidden)\b/i.test(s)?'denied':/\b(?:allowed|free cancellation|full refund|partial refund|manual refunds?|refunds?\s+(?:via|to))\b/i.test(s)?'allowed':null;
// The engine cannot reliably resolve multilingual negation; leave mixed-language
// feature statements open rather than treating an English keyword as assent.
const mixedNegation=/[\p{Script=Devanagari}]/u;
const unclearMixedFeature=(s:string)=>mixedNegation.test(s)&&/(?:नहीं|नही|मत\s|न\s+चाहिए|ना\s+चाहिए)/u.test(s)||/\b(?:nahi|nahin|nhi)\s+(?:chahiye|chahie|karna|hoga|hai)\b/i.test(s);
const rules = [
{id:'deliverable',label:'Project deliverable',question:'What exactly should we build?',blocks:['Feature scope','Acceptance criteria'],impact:10,trigger:deliverablePattern,core:true},
{id:'audience',label:'Intended users',question:'Who are the primary users?',blocks:['User journey','Acceptance criteria'],impact:7,trigger:/\b(?:target users?\s*(?:are|:)|audience\s*(?:is|:)|(?:website|app|dashboard|chatbot|store|API)\s+for\s+)\s*[^.?!;]+/i,core:true},
{id:'pages',label:'Page / feature scope',question:'Which pages or screens are included?',blocks:['Site structure','Deliverables'],impact:9,trigger:/\b(?:\d+\s+(?:pages?|screens?)|pages?\s*(?:are|:|include)|screens?\s*(?:are|:|include)|page count|screen count)\b/i,vague:unspecified,depends:'deliverable'},
{id:'style',label:'Visual direction',question:'What design reference or qualities define the look and feel?',blocks:['Visual acceptance'],impact:4,trigger:/\b(?:modern|simple|beautiful|professional|amazing|clean|user-friendly|responsive|minimal|premium|design\s*(?:is|:)|style\s*(?:is|:))\b/i,vague:/\b(?:modern|simple|beautiful|professional|amazing|clean|user-friendly|responsive|minimal|premium)\b/i},
{id:'deadline',label:'Delivery timing',question:'What is the exact date or agreed delivery window?',blocks:['Schedule','Project readiness'],impact:10,trigger:/\b(?:deadline|ASAP|quickly|soon|tomorrow|urgent|deliver(?:y)?\s+(?:by|in|within)|launch\s+by|delivery\s+\d{4}[\/-]\d{1,2}[\/-]\d{1,2}|no fixed deadline)\b/i,vague:/\b(?:asap|quickly|soon|tomorrow|urgent|tbd|undecided|not decided|flexible)\b/i,value:datePattern,core:true},
{id:'budget',label:'Budget boundary',question:'What is the agreed budget or spending limit?',blocks:['Scope boundary','Commercial review'],impact:8,trigger:budgetContext,vague:unspecified,value:moneyPattern,core:true},
{id:'acceptance',label:'Acceptance criteria',question:'What concrete conditions will make the project complete?',blocks:['Completion','Handoff'],impact:9,trigger:/\b(?:acceptance criteria|definition of done|success criteria|done when|complete when|acceptance test)\b/i,vague:unspecified,core:true},
{id:'content',label:'Content responsibility',question:'Who supplies content, assets and approvals?',blocks:['Content readiness','Handoff'],impact:6,vague:/\b(?:tbd|undecided|unknown|not decided|not sure|maybe|unclear|pending)\b/i,trigger:/\b(?:client content|(?:client|customer|we|I|developer|team)\s+(?:will\s+)?(?:provides?|supply|supplies|sends?|handles?|owns?)\s+(?:(?:all|the)\s+)?(?:content|(?:product\s+)?photos|images|logo|copy|text|assets)|I['’]ll\s+(?:send|provide|supply)\s+(?:the\s+)?(?:logo|content|copy|text|assets|photos))\b/i,depends:'deliverable'},
{id:'hosting',label:'Hosting / deployment',question:'Who is responsible for hosting and deployment?',blocks:['Launch','Operations'],impact:7,trigger:/\b(?:hosting|deployment|deploy|hosted)\b/i,vague:unspecified,depends:'deliverable',value:/\b(?:client|developer|customer|team|Vercel|Netlify|AWS|self-hosted|our server|no hosting|not required)\b/i},
{id:'contact',label:'Contact form',question:'Is a contact form in scope?',blocks:['Contact workflow'],impact:6,trigger:/\bcontact\s+form\b/i},
{id:'contactDestination',label:'Contact destination',question:'Where should submitted contact forms go?',blocks:['Contact acceptance'],impact:8,trigger:/\b(?:contact form destination|form destination|emails?\s+[\w.+-]+@[\w.-]+\.[a-z]{2,}|send(?:s)?\s+(?:to|email)\s+[\w.+-]+@[\w.-]+\.[a-z]{2,})\b/i,vague:unspecified,depends:'contact'},
{id:'booking',label:'Booking feature',question:'Should booking be included?',blocks:['Booking workflow'],impact:7,trigger:/\bbooking\b/i},
{id:'bookingType',label:'Booking model',question:'Is booking for appointments, events, or another model?',blocks:['Booking workflow','Availability rules','Booking acceptance'],impact:9,trigger:/\b(?:appointment\s+booking|event\s+(?:booking|reservation)|booking\s+type|booking\s+model)\b/i,vague:unspecified,depends:'booking',alternatives:[{label:'Appointment booking',consequence:'Time slots, individual availability, cancellation rules'},{label:'Event reservations',consequence:'Event inventory, ticket capacity, reservation rules'}]},
{id:'bookingCancellation',label:'Booking cancellation policy',question:'When can a booking be cancelled, and what happens to the reserved slot?',blocks:['Booking cancellation','Availability','Booking acceptance'],impact:8,trigger:/\b(?:booking\s+cancellations?|cancellation\s+(?:policy|rules?|window)|cancel\s+(?:a |the )?booking|cancellations?\s+(?:are|is|must|allowed))\b/i,vague:unspecified,depends:'booking',value:/\b(?:no cancellations?|not allowed|allowed|before|after|within|hours?|days?|minutes?|free cancellation|release (?:the )?slot|non-refundable)\b/i},
{id:'payment',label:'Payment feature',question:'Are payments in scope?',blocks:['Payment workflow'],impact:7,trigger:/\bpayments?\b/i},
{id:'paymentMethod',label:'Payment method',question:'Which payment method and integration are required?',blocks:['Payment checkout','Payment acceptance'],impact:9,trigger:/\b(?:UPI|Stripe|Razorpay|PayPal|payment method|cash on delivery|credit card)\b/i,vague:unspecified,depends:'payment',alternatives:[{label:'UPI / payment link',consequence:'Payment confirmation and manual reconciliation rules'},{label:'Integrated card checkout',consequence:'Checkout, webhook handling, refunds and reconciliation'}]},
{id:'paymentRefund',label:'Refund policy',question:'When are refunds allowed, who authorizes them, and how are they processed?',blocks:['Refund workflow','Payment acceptance','Commercial review'],impact:8,trigger:/\b(?:refunds?|refund policy|refund rules)\b/i,vague:unspecified,depends:'payment',value:/\b(?:no refunds?|non-refundable|not allowed|refunds?\s+(?:are|is)\s+allowed|(?:within|after|before)\s+\d+|refund\s+(?:via|to)|manual refunds?|full refund|partial refund|original payment method)\b/i},
{id:'auth',label:'Authentication',question:'Who signs in and how is access controlled?',blocks:['Authentication workflow','Access checks'],impact:8,trigger:/\b(?:login|log-in|sign-in|sign in|authentication|(?:have|create|require|need)\s+(?:an?\s+)?(?:user\s+)?account)\b/i},
{id:'charts',label:'Charts',question:'What charts and metrics are in scope?',blocks:['Dashboard verification'],impact:5,trigger:/\bcharts?\b/i},
{id:'tracking',label:'Tracking workflow',question:'Which records and status changes need tracking?',blocks:['Data workflow'],impact:5,trigger:/\b(?:tracks?|tracking)\s+\w+/i},
{id:'offline',label:'Offline support',question:'What must work without an internet connection?',blocks:['Offline acceptance'],impact:6,trigger:/\b(?:work offline|offline support|offline sync)\b/i},
{id:'input',label:'Input format',question:'What inputs and file formats must be supported?',blocks:['Data ingestion'],impact:7,trigger:/\b(?:input|import)\s*(?:format|is|:|supports?)?\s*(?:CSV|JSON|Excel|PDF|text|XML)\b/i,vague:unspecified},
{id:'output',label:'Output format',question:'Which output or export format is required?',blocks:['Export acceptance'],impact:7,trigger:/\b(?:output|exports?)\s*(?:format|is|:|supports?)?\s*(?:CSV|JSON|Excel|PDF|text|XML)\b|\b(?:CSV|JSON|Excel|PDF|XML)\s+export\b/i,vague:unspecified},
{id:'technology',label:'Technology constraint',question:'Is there a required technology or integration?',blocks:['Implementation choices'],impact:5,trigger:/\b(?:use|using|built with)\s+(?:React|WordPress|Vue|Angular|Python|Next\.js|Shopify|Node|FastAPI|Flutter)\b/i,vague:unspecified},
{id:'security',label:'Security / privacy',question:'Which specific security and privacy controls are required?',blocks:['Security acceptance'],impact:8,trigger:/\b(?:secure|security|privacy|encryption|encrypt|data protection)\b/i,vague:/\b(?:secure|tbd|undecided|not decided)\b/i},
{id:'performance',label:'Performance',question:'What measurable performance target should be met?',blocks:['Performance acceptance'],impact:5,trigger:/\b(?:fast|performance|latency|load within|load time)\b/i,vague:/\b(?:fast|quick|tbd|undecided)\b/i,value:/\b\d+(?:\.\d+)?\s*(?:ms|milliseconds?|seconds?|seconds|requests\/s)\b/i},
{id:'language',label:'Language support',question:'Which languages should the product support?',blocks:['Content acceptance'],impact:5,trigger:/\b(?:bilingual|multilingual|language|Hindi and English|English and Hindi)\b/i,vague:/\b(?:bilingual|multilingual|tbd|undecided)\b/i},
] as const satisfies readonly Rule[];
export type FieldId = (typeof rules)[number]['id'];
export type DecisionState = {state:'answered';text:string}|{state:'undecided'};
export type Answers = Partial<Record<FieldId,DecisionState>>;
export type Requirement = {id:FieldId;label:string;status:Status;value:string|null;reason:string;spans:Span[];required:boolean;excluded:boolean;origin:'request'|'answer'|'none';question:string;blocks:string[];priority:number;depends?:FieldId;decision:'open'|'answered'|'undecided';alternatives?:{label:string;consequence:string}[]};
export type DecisionEdge={from:FieldId;to:FieldId};
export type Analysis = {dependencyEdges:DecisionEdge[];sources:Source[];requirements:Requirement[];queue:Requirement[];readiness:'Blocked'|'Needs review'|'Ready to discuss';blockers:Requirement[];counts:Record<Status,number>;warnings:string[]};
const byId = Object.fromEntries(rules.map(r=>[r.id,r])) as unknown as Record<FieldId,Rule>;
const featureIds = new Set<FieldId>(['contact','booking','payment','auth','charts','tracking','offline']);
const excludes = /\b(?:no\s+(?!fixed)|not required|not needed|(?:isn['’]t|aren['’]t)\s+(?:required|needed|in scope)|^\s*not\s+|(?:must|should|shall|will) not (?:be included|be implemented|be supported|be added|add|include|build|need|want|require|support)|(?:is|are) excluded|do not (?:add|include|build|need|want|require)|don['’]t (?:want|need|add)|exclude|without)\b/i;
const clean = (s:string)=>s.trim().replace(/\s+/g,' ');
const negativeDeliverable = /\b(?:no|not|don't want|don’t want|do not build|without)\b/i;
function clauses(text:string):{start:number;end:number;quote:string}[]{
  const out:{start:number;end:number;quote:string}[]=[];
  // Preserve indices: split on sentence-ending punctuation only when whitespace follows,
  // or semicolon/newline, keeping exact original source.
  const re=/[^\n;]+?(?:[.!?](?=\s|$)|(?=[;\n])|$)/g;
  for(const m of text.matchAll(re)){
    const raw=m[0]; const lead=raw.length-raw.trimStart().length; const q=raw.trim();
    if(!q)continue;
    let cursor=0;
    // Independent commands separated by a comma/conjunction can carry opposite
    // polarity. Keep the explicit verb/negation in each exact source span.
    // Do not split a plain list: "no payments or booking" shares exclusion.
    const boundaries=excludes.test(q)||/[,]\s*not\s+/i.test(q)
      ? /(?:,\s*|\s+)(?:but|however)\s+|(?:,\s*|\s+and\s+)(?=(?:no\b|not\b|do not\b|don['’]t\b|add\b|include\b|need\b|require\b|build\b|create\b|login\s+is\b))/gi
      : /(?:,\s*|\s+)(?:but|however)\s+/gi;
    for(const boundary of q.matchAll(boundaries)){
      const part=q.slice(cursor,boundary.index!).trimEnd();
      if(part)out.push({start:m.index!+lead+cursor,end:m.index!+lead+cursor+part.length,quote:part});
      cursor=boundary.index!+boundary[0].length;
    }
    const tail=q.slice(cursor).trimEnd();
    if(tail)out.push({start:m.index!+lead+cursor,end:m.index!+lead+cursor+tail.length,quote:tail});
  }
  return out;
}
function sourceRules(field:FieldId,q:string):{status:'confirmed'|'unclear';value:string;excluded:boolean}|null{
  const r=byId[field];
  if(!r||!r.trigger.test(q)||prohibited.test(q))return null;
  const negative=featureIds.has(field)&&excludes.test(q);
  // The name of a feature in one of its parameter fields is not a new
  // inclusion decision. Prevent a missing parameter from demoting the feature.
  if(field==='booking'&&/\bbooking\s+(?:type|model|cancellations?)\b/i.test(q)&&!/\b(?:add|include|need|require)\w*\s+booking\b/i.test(q))return null;
  if(field==='payment'&&/\bpayment\s+(?:method|refunds?)\b/i.test(q)&&!/\b(?:add|include|need|require)\w*\s+payment\b/i.test(q))return null;
  if(field==='contact'&&/\b(?:contact form destination|form destination)\b/i.test(q)&&!/\b(?:add|include|need|require)\w*\s+(?:a\s+)?contact form\b/i.test(q))return null;
  if(field==='charts'&&/\bchart\s+(?:design|configuration|type)\b/i.test(q)&&!/\b(?:add|include|need|require)\w*\s+charts?\b/i.test(q))return null;
  if(field==='deliverable'){
    if(negativeDeliverable.test(q))return null;
    // A domain noun in a budget or hosting sentence is not proof of deliverable intent.
    if(/^\s*(?:maybe|possibly|perhaps)\b/i.test(q)&&deliverablePattern.test(q))return {status:'unclear',value:q,excluded:false};
    if(!/\b(?:build|create|develop|make|need|want|design|require|deliver)\w*\b/i.test(q)&&!/^\s*(?:(?:a|an|the)\s+)?(?:website|web app|mobile app|dashboard|landing page|API|chatbot|online store|data pipeline)(?:\s+(?:for|with)\b|[.!?]?$)/i.test(q))return null;
    const m=q.match(deliverablePattern);
    if(!m)return null;
    if(isOptional(q)||/\b(?:website|app|dashboard|store)\s+or\b/i.test(q))return {status:'unclear',value:q,excluded:false};
    return {status:'confirmed',value:m[0],excluded:false};
  }
  if(field==='auth'&&/\b(?:patients?|customers?|staff|employees?|admins?|guests?|visitors?)\b/i.test(q)&&/\b(?:must|should|may) not have|without (?:an? )?account|no account\b/i.test(q))return {status:'unclear',value:q,excluded:false};
  if(featureIds.has(field)&&unclearMixedFeature(q))return {status:'unclear',value:q,excluded:false};
  if(negative)return {status:isOptional(q)?'unclear':'confirmed',value:q,excluded:!isOptional(q)};
  if((field==='budget'||field==='deadline')&&tentativeCommitment.test(q))return {status:'unclear',value:q,excluded:false};
  if(field==='deadline'&&invalidCalendarDate(q))return {status:'unclear',value:q,excluded:false};
  if(field==='deadline' && /\bno fixed deadline\b/i.test(q))return {status:'confirmed',value:'no fixed deadline',excluded:false};
  // Field-specific uncertainty. General optional words are conservatively applied
  // to a candidate's own sentence; mixed sentences can be manually reviewed.
  let value=r.value?q.match(r.value)?.[0]:undefined;
  if(field==='budget'){
    const bounded=/\b(?:up to|at most|not exceed|no more than|maximum(?: of)?|minimum(?: of)?|at least|between|range|from)\b|(?:[₹$€£]\s?\d[\d,.]*(?:\s?k)?\s*(?:[-–—]|to)\s*(?:[₹$€£]\s?)?\d)/i.test(q);
    if(/\b(?:depending on|subject to|pending|contingent on|superseded|withdrawn|approximately|approximate|around|roughly|estimated|estimate|about)\b/i.test(q))return {status:'unclear',value:q,excluded:false};
    if(moneyConflict(q))return {status:'unclear',value:q,excluded:false};
    if((bounded||distinctMatches(q,moneyPattern).length>1||/[≤≥<>]/.test(q)||/\b(?:monthly|weekly|annually|hourly|per (?:month|week|year|hour|day)|including|excluding|plus (?:VAT|GST|tax|fees?)|before tax|after tax|tax inclusive|tax exclusive)\b/i.test(q))&&value)value=q; // preserve the full range, spending ceiling, or lower bound
  }
  if(field==='deadline'&&value&&/\b(?:at\s+(?:\d{1,2}(?::\d{2})?\s*(?:am|pm)|noon|midnight)|(?:IST|UTC|GMT|PST|EST|CET))\b/i.test(q))value=q;
  if(field==='deadline'&&deadlineConflict(q))return {status:'unclear',value:q,excluded:false};
  if(field==='deadline'&&value&&(distinctMatches(q,datePattern).length>1||declaredNumericDateFormat(q)))value=q;
  if(field==='deadline'&&ambiguousNumericDate(q))return {status:'unclear',value:q,excluded:false};
  if(field==='deadline'&&relativeTiming.test(q))return {status:'unclear',value:q,excluded:false};
  if(field==='deadline'&&/\b(?:superseded|withdrawn|replaced by)\b/i.test(q))return {status:'unclear',value:q,excluded:false};

  if(field==='deadline'&&/\bor\b/i.test(q)&&q.match(new RegExp(datePattern.source,'gi'))?.length!>1)return {status:'unclear',value:q,excluded:false};
  if(field==='budget'&&/\bor\b/i.test(q)&&q.match(new RegExp(moneyPattern.source,'gi'))?.length!>1)return {status:'unclear',value:q,excluded:false};
  const vague=Boolean(r.vague?.test(q))||isOptional(q);
  if(isOptional(q)||(r.value && !value)|| (vague&&!value))return {status:'unclear',value:q,excluded:false};
  if((field==='paymentMethod'||field==='bookingType')&&/\bor\b/i.test(q))return {status:'unclear',value:q,excluded:false};
  if((field==='bookingCancellation'||field==='paymentRefund')&&value)value=q;
  if(field==='bookingType'&&/\bbooking\s+(?:type|model)\b/i.test(q)&&!/\b(?:appointments?|events?|reservations?|tickets?|slots?)\b/i.test(q))return {status:'unclear',value:q,excluded:false};
  if(field==='content'&&/\bclient content\b/i.test(q)&&!/(?:provides?|supply|supplies|sends?|handles?|owns?)/i.test(q))return {status:'unclear',value:q,excluded:false};
  if(field==='acceptance'&&(/\b(?:should be good|should work well|looks nice|make it great|looks good|should be nice|should be better)\b/i.test(q)||!/\b(?:criteria|done|when|test)\b[\s:]+\S/i.test(q)))return {status:'unclear',value:q,excluded:false};
  if(field==='language'&&/\b(?:Hindi and English|English and Hindi)\b/i.test(q)&&!isOptional(q))return {status:'confirmed',value:q.match(/\b(?:Hindi and English|English and Hindi)\b/i)![0],excluded:false};
  if(field==='pages'){const m=q.match(/\b\d+\s+(?:pages?|screens?)\b/gi);if(m && new Set(m.map(x=>x.toLowerCase())).size>1)return {status:'unclear',value:q,excluded:false};}
  return {status:'confirmed',value:value??q,excluded:false};
}
/** Immutable exact source clauses; models receive IDs, never invent offsets. */
export function indexedSourceClauses(source:Source){
 if(source.kind!=='request'||source.text.length>MAX_INPUT)return [];
 return clauses(source.text).slice(0,60).map((c,i)=>({id:'C'+(i+1),span:{sourceId:source.id,...c}}));
}
export function extract(source:Source):Candidate[]{
  if(source.kind!=='request')return [];
  const result:Candidate[]=[];
  for(const c of clauses(source.text)){
    for(const r of rules){
      const v=sourceRules(r.id,c.quote);
      if(v)result.push({field:r.id,span:{sourceId:source.id,...c},proposed:v.value,origin:'rules'});
    }
  }
  return result;
}
/** Independently re-check the declared field, source, exact span and semantics.
 * A matching quote alone is insufficient. Model candidates cannot assert unsupported facts.
 */
export function createAssertionGate(sources:Source[]){
 const validClauses=new Map(sources.filter(x=>x.kind==='request').map(s=>[s.id,new Set(clauses(s.text).map(x=>x.start+':'+x.end))]));
 return (candidate:unknown):{status:'confirmed'|'unclear';value:string;excluded:boolean;span:Span}|null=>{
  if(!candidate||typeof candidate!=='object')return null;
  const c=candidate as Partial<Candidate>;const span=c.span;
  if(typeof c.field!=='string'||!Object.hasOwn(byId,c.field)||!span||typeof c.proposed!=='string'||!['rules','answer','model'].includes(c.origin??''))return null;
  if(typeof span.sourceId!=='string'||typeof span.quote!=='string'||!Number.isInteger(span.start)||!Number.isInteger(span.end))return null;
  const s=sources.find(x=>x.id===span.sourceId);
  if(!s||span.start<0||span.end> s.text.length||span.end<=span.start||s.text.slice(span.start,span.end)!==span.quote)return null;
  if(s.kind==='answer'){
    if(c.origin!=='answer'||s.field!==c.field||span.start!==0||span.end!==s.text.length||c.proposed!==s.text||!answersSupported(c.field,s.text))return null;
    return {status:'confirmed',value:s.text,excluded:featureIds.has(c.field)&&(excludes.test(s.text)||/^no[.!?]?$/i.test(s.text.trim())),span};
  }
  if(c.origin==='answer')return null;
  // Require the entire exact clause so a short quote cannot strip "maybe"/negation.
  if(!validClauses.get(s.id)?.has(span.start+':'+span.end))return null;
  const verified=sourceRules(c.field,span.quote);
  if(!verified||clean(verified.value).toLowerCase()!==clean(c.proposed).toLowerCase())return null;
  return {...verified,span};
 };
}
export function assertCandidate(candidate:unknown,sources:Source[]){return createAssertionGate(sources)(candidate);}
export function validAnswer(s:string):boolean{
  const v=s.trim();
  return v.length>=2&&v.length<=1000&&!prohibited.test(v)&&!isOptional(v)&&!/^(?:tbd|maybe|not sure|undecided|unknown|later|asap|soon|n\/a|\?)\.?$/i.test(v);
}
function answersSupported(field:FieldId,s:string):boolean{
  if(!validAnswer(s)||/^(?:okay|ok|sure|fine|done|yes|no)[.!?]?$/i.test(s.trim())&&!featureIds.has(field))return false;
  // Force meaningful content for numeric/timing and budget slots; explicitly
  // unbounded conditions are allowed. Other free-form answers are human assertions.
  if(field==='deadline')return !invalidCalendarDate(s)&&!ambiguousNumericDate(s)&&!tentativeCommitment.test(s)&&!deadlineConflict(s)&&!relativeTiming.test(s)&&(datePattern.test(s)||/\bno deadline\b/i.test(s));
  if(field==='budget')return !tentativeCommitment.test(s)&&!moneyConflict(s)&&!/(?:depending on|subject to|pending|contingent on|approximately|approximate|around|roughly|estimated|estimate|about)/i.test(s)&&(moneyPattern.test(s)||/\b(?:no budget limit|no fixed budget|not applicable)\b/i.test(s));
  if((field==='paymentMethod'||field==='bookingType')&&/\bor\b/i.test(s))return false;
  if(featureIds.has(field)&&unclearMixedFeature(s))return false;
  if(field==='bookingCancellation'||field==='paymentRefund')return Boolean(byId[field].value?.test(s))&&s.trim().length>=8;
  if(field==='acceptance')return s.trim().length>=8&&s.trim().split(/\s+/).length>=2;
  if(field==='pages')return /\d|\b(?:home|about|contact|pricing|dashboard|profile|landing|single|none|not applicable|screen|page)\b/i.test(s);
  return true;
}
function isPositive(r:Requirement|undefined):boolean{return Boolean(r && r.status!=='missing' && !r.excluded);}
function applicable(rule:Rule,known:Map<FieldId,Requirement>,text:string):boolean {
  if(rule.core)return true;
  const id=rule.id as FieldId;
  if(known.has(id))return true;
  if(id==='pages'||id==='content'||id==='hosting')return /\b(?:website|landing page|web app|online store|ecommerce|e-commerce|shopify store|mobile app)\b/i.test(text);
  if(rule.depends && rule.depends!=='deliverable')return isPositive(known.get(rule.depends as FieldId));
  return false;
}
/** Explicit directed graph, validated separately from extraction. */
export function validateDependencyGraph(ids:string[],edges:{from:string;to:string}[]):void {
 const nodes=new Set(ids),visited=new Set<string>(),active=new Set<string>();
 if(nodes.size!==ids.length)throw new Error('Duplicate decision node');
 for(const e of edges)if(!nodes.has(e.from)||!nodes.has(e.to))throw new Error('Unknown decision dependency');
 function visit(id:string){
  if(active.has(id))throw new Error('Cyclic decision dependency');
  if(visited.has(id))return;
  active.add(id);
  for(const e of edges)if(e.from===id)visit(e.to);
  active.delete(id);visited.add(id);
 }
 for(const id of ids)visit(id);
}
export function analyze(text:string,answers:Answers={}):Analysis{
  if(typeof text!=='string'||!text.trim())throw new Error('Paste a project request to begin.');
  if(text.length>MAX_INPUT)throw new Error('The request exceeds 12,000 characters. Please split it into smaller briefs.');
  const sources:Source[]=[{id:'S01',kind:'request',text}];
  const verify=createAssertionGate(sources);
  const gate=extract(sources[0]).map(c=>({field:c.field,v:verify(c)})).filter(x=>x.v!==null);
  const known=new Map<FieldId,Requirement>();
  function requirement(rule:Rule,opts:Partial<Requirement>={}):Requirement {
    return {id:rule.id as FieldId,label:rule.label,status:'missing',value:null,reason:'No supported statement in the request.',spans:[],required:Boolean(rule.core||rule.depends),excluded:false,origin:'none',question:rule.question,blocks:rule.blocks,priority:rule.impact,depends:rule.depends as FieldId|undefined,decision:'open',alternatives:rule.alternatives,...opts};
  }
  for(const rule of rules){
    const field=rule.id;
    const candidates=Array.from(new Map(gate.filter(x=>x.field===field).map(x=>x.v!).map(v=>[clean(v.span.quote).toLowerCase()+'|'+v.status+'|'+v.value,v])).values());
    if(!candidates.length)continue;
    const distinct=new Set(candidates.map(x=>clean(x.value).toLowerCase()));
    // Values like inclusion and exclusion or different scalar requirements cannot both be confirmed.
    const scalar=['deliverable','pages','deadline','budget','bookingType','paymentMethod','hosting'].includes(field);
    const policyConflict=(field==='bookingCancellation'||field==='paymentRefund')&&new Set(candidates.map(x=>uncertainPolicyValue(x.span.quote)).filter(Boolean)).size>1;
    const conflict=candidates.some(x=>x.excluded)&&candidates.some(x=>!x.excluded)||(scalar&&distinct.size>1)||policyConflict;
    const explicitLanguage=field==='language'&&candidates.some(x=>x.status==='confirmed'&&/Hindi and English|English and Hindi/i.test(x.value))&&candidates.filter(x=>x.status==='unclear').every(x=>!isOptional(x.span.quote));
    // A plain policy-existence statement does not contradict a later exact
    // condition. Explicit uncertainty still blocks; no missing rule is inferred.
    const explicitPolicy=(field==='bookingCancellation'||field==='paymentRefund')&&candidates.some(x=>x.status==='confirmed')&&candidates.filter(x=>x.status==='unclear').every(x=>/\b(?:policy|rules?)\s+(?:applies?|is required|are required|exists?)\b/i.test(x.span.quote)&&!isOptional(x.span.quote)&&!unspecified.test(x.span.quote)&&!byId[field].value?.test(x.span.quote));
    const uncertainty=conflict||(!explicitLanguage&&!explicitPolicy&&candidates.some(x=>x.status==='unclear'));
    const reason=conflict?'Competing statements require explicit review.':uncertainty?field==='deadline'&&candidates.some(x=>invalidCalendarDate(x.span.quote))?'Invalid calendar date: confirm a possible date or agreed window.':field==='deadline'&&candidates.some(x=>ambiguousNumericDate(x.span.quote))?'Ambiguous numeric date format: confirm the intended month and day.':field==='deadline'&&candidates.some(x=>deadlineConflict(x.span.quote))?'Competing delivery dates: confirm one date or an explicit delivery window.':field==='budget'&&candidates.some(x=>moneyConflict(x.span.quote))?'Competing amounts: confirm the agreed total or explicit range.':'Wording is conditional, vague or insufficient.':'Explicit source statement verified.';
    known.set(field,requirement(rule,{status:uncertainty?'unclear':'confirmed',value:uncertainty?null:candidates.filter(x=>x.status==='confirmed').map(x=>x.value).filter((x,i,a)=>a.indexOf(x)===i).join(' · '),reason,spans:candidates.map(x=>x.span),excluded:!uncertainty&&candidates.every(x=>x.excluded),origin:'request'}));
  }
  // Fill relevant unresolved slots in order. Later decisions depend on earlier ones.
  for(const rule of rules){
    const field=rule.id;
    if(!known.has(field)&&applicable(rule,known,text))known.set(field,requirement(rule));
    const entry=known.get(field);const answer=answers[field];
    if(!entry||!answer)continue;
    if(answer.state==='undecided'){known.set(field,{...entry,decision:'undecided'});continue;}
    if(!answersSupported(field,answer.text))continue;
    const s:Source={id:'A-'+field,kind:'answer',text:answer.text.trim(),field};sources.push(s);
    const span={sourceId:s.id,start:0,end:s.text.length,quote:s.text};
    const v=assertCandidate({field,span,proposed:s.text,origin:'answer'},sources);
    if(v)known.set(field,{...entry,status:'confirmed',value:v.value,reason:'Explicitly confirmed review answer; original evidence retained.',spans:[...entry.spans,v.span],origin:'answer',excluded:v.excluded,decision:'answered'});
  }
  // Do not show irrelevant dependent fields if the parent was explicitly excluded.
  const requirements=Array.from(known.values()).filter(x=>{const p=x.depends&&known.get(x.depends);return !p||!p.excluded;});
  const dependencyEdges:DecisionEdge[]=requirements.flatMap(r=>r.depends&&requirements.some(p=>p.id===r.depends)?[{from:r.depends,to:r.id}]:[]);
  validateDependencyGraph(requirements.map(r=>r.id),dependencyEdges);
  const statusCount={confirmed:0,unclear:0,missing:0};
  for(const r of requirements)statusCount[r.status]++;
  const blockers=requirements.filter(r=>r.required&&r.status!=='confirmed');
  const unresolved=requirements.filter(r=>r.status!=='confirmed');
  const priority=(r:Requirement)=>r.priority*(r.status==='missing'?2:1.5)+dependencyEdges.filter(x=>x.from===r.id).length/10;
  const queue=unresolved.filter(r=>r.decision!=='undecided'&&(!r.depends||known.get(r.depends)?.status==='confirmed')).sort((a,b)=>priority(b)-priority(a)||a.label.localeCompare(b.label)).slice(0,5);
  const warnings:string[]=[];
  if(prohibited.test(text))warnings.push('Instruction-like text was treated as untrusted source data; no commands were executed.');
  if(/[\p{Script=Devanagari}\p{Script=Arabic}\p{Script=Han}\p{Script=Bengali}]/u.test(text))warnings.push('English-first analysis: non-English source wording may be missed. Verify every relevant decision manually; a missing field is not proof the client omitted it.');
  if(!known.get('deliverable')||known.get('deliverable')?.status==='missing')warnings.push('No explicit supported project type detected. Confirm the deliverable manually.');
  return {dependencyEdges,sources,requirements,queue,blockers,readiness:blockers.length?'Blocked':unresolved.length?'Needs review':'Ready to discuss',counts:statusCount,warnings};
}
export function briefText(a:Analysis,notes:string=''):string{
  const fmt=(r:Requirement)=>'- '+r.label+': '+(r.status==='confirmed'?(r.excluded?'Excluded — ':'')+r.value:'TO BE CONFIRMED — '+r.reason)+(r.origin==='answer'?' [review answer]':'');
  return ['# BriefReady — Scope review','Readiness: '+a.readiness,'', '## Source request',a.sources[0].text,'','## Confirmed requirements',...a.requirements.filter(r=>r.status==='confirmed'&&!r.excluded).map(fmt),'','## Explicit exclusions',...(a.requirements.some(r=>r.excluded)?a.requirements.filter(r=>r.excluded).map(fmt):['None explicitly stated. Do not assume exclusions.']),'','## Unclear / missing — TO BE CONFIRMED',...a.requirements.filter(r=>r.status!=='confirmed').map(fmt),'','## Deliverables checklist','Checked items indicate confirmed scope, not completed development.',...a.requirements.filter(r=>['deliverable','pages','contact','booking','payment','auth','charts','input','output','offline','tracking','acceptance'].includes(r.id)&&!r.excluded).map(r=>'- '+(r.status==='confirmed'?'[x]':'[ ]')+' '+r.label+': '+(r.value??'To be confirmed')),'','## Client questions',...a.requirements.filter(r=>r.status!=='confirmed').map(r=>'- '+r.question+' (blocks: '+r.blocks.join(', ')+')'+(r.decision==='undecided'?' [Undecided]':'')),'','## Next steps',...(a.blockers.length?['Resolve required decision blockers before agreeing scope.','Ask the prioritized client questions and verify the resulting evidence.']:['Review the confirmed scope and remaining optional decisions with the client.']),'','## Open assumptions (not agreed)',...(a.requirements.some(r=>r.status!=='confirmed')?a.requirements.filter(r=>r.status!=='confirmed').map(r=>'- '+r.label+': no agreement yet'):['No unresolved tracked fields; confirm whether additional requirements exist.']),'','## Evidence receipt',...a.requirements.filter(r=>r.spans.length).flatMap(r=>r.spans.map(s=>'- '+r.label+' | '+s.sourceId+' ['+s.start+','+s.end+'): “'+s.quote+'”')),'','## Additional draft notes (not verified)',notes||'None.','','This is an intake review, not a signed commitment.'].join('\n');
}
