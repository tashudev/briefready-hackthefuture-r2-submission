import {classifyScout,SCOUT_THRESHOLD,SCOUT_MARGIN} from '../src/localScout.ts';
import fs from 'node:fs';
import train from '../docs/local-scout/train.json' with {type:'json'};
const evaluate=(name)=>{
 const fixtures=JSON.parse(fs.readFileSync(new URL('../docs/local-scout/'+name+'.json',import.meta.url),'utf8'));
 const cases=fixtures.map(([text,expected])=>({text,expected,...classifyScout(text)}));
 const hits=cases.filter(x=>x.accepted&&x.field===x.expected),accepted=cases.filter(x=>x.accepted),positives=cases.filter(x=>x.expected!=='other');
 return {name,fixtureCount:cases.length,positiveCases:positives.length,accepted:accepted.length,correct: hits.length,incorrect:accepted.length-hits.length,abstained:cases.length-accepted.length,precision:accepted.length?hits.length/accepted.length:null,recall:positives.length?hits.length/positives.length:null,unknownFalseSuggestions:cases.filter(x=>x.expected==='other'&&x.accepted).length,cases};
};
const report={method:'Word/character TF-IDF nearest neighbor with conservative category eligibility and abstention; synthetic team-authored samples; no real user or general ML performance claim',trainingExamples:Object.values(train).reduce((n,x)=>n+x.length,0),threshold:SCOUT_THRESHOLD,margin:SCOUT_MARGIN,holdout:evaluate('holdout'),challenge:evaluate('challenge'),finalFresh:evaluate('final-fresh')};
fs.writeFileSync(new URL('../docs/local-scout/results.json',import.meta.url),JSON.stringify(report,null,2));
for(const x of [report.holdout,report.challenge,report.finalFresh]) console.log(JSON.stringify(Object.fromEntries(Object.entries(x).filter(([k])=>k!=='cases'))));
