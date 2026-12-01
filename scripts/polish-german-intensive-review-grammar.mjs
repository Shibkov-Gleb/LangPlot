import assert from 'node:assert/strict';
import { read, write } from './german-intensive-data.mjs';
// These chapters revisit existing constructions in the story rather than introduce
// a new grammar unit. Bind the actual example so their theory is also accessible.
const patterns = {
 a1: [['g18.2', /Tut dein Kopf weh\?/]],
 a2: [
  ['g01.1', /\b(?:habe|hast|hat|haben|habt|bin|bist|ist|sind)\b[^.!?]{0,120}\b(?:erzählt|erkannt|gesehen|bemerkt|geklopft|gehört|gespielt|erlaubt|befohlen|gefunden|gesagt|gearbeitet|gemacht|geworden|gewartet|verstanden|gelernt|gebracht|geschrieben|vergessen|übernommen|aufgehört|geplant|bekommen)\b/i],
  ['g18.1', /\bwenn\b[^.!?]{4,125}/i],
  ['g17.1', /\b(?:weil|dass)\b[^.!?]{4,125}/i],
  ['g08.1', /\b(?:Du|du|Ich|ich|Wir|wir|Sie|sie|Das|das) (?:musst|muss|müssen|kann|können|soll|sollte|will|wollte|möchte|darf|dürfen)\b[^.!?]{3,115}/],
  ['g30.1', /\b(?:älter|kleiner|größer|besser|wichtiger|näher)\b[^.!?]{0,100}/],
  ['g25.1', /\b(?:mit|von|aus|bei|nach) (?:dem|der|den|einem|einer|meinem|meiner|deinem|deiner) [\p{L}]+/iu],
 ],
 b1: [
  ['g02.1', /\b(?:habe|hast|hat|haben|hatte|hatten|war|waren|wurde|wurden|konnte|konnten|wusste|wollte|wollten|blieb|blieben)\b[^.!?]{3,120}/i],
  ['g05.1', /\b(?:könnte|könnten|wäre|wären|hätte|hätten|würde|würden)\b[^.!?]{3,120}/i],
  ['g21.1', /\b[wW]enn\b[^.!?]{4,130}/],
  ['g22.1', /, (?:der|die|das|denen|dessen|deren)\b[^.!?]{4,100}/],
  ['g04.1', /\b(?:[wW]erde ich|[iI]ch werde|[wW]ir werden)\b[^.!?]{4,100}/],
  ['g14.1', /\b(?:gehört zu|entscheidest,|warten auf|warte auf|gehören zu|entscheiden über|sich um|dich um|mich um|an unseren|zu unseren)\b[^.!?]{0,90}/],
  ['g27.1', /\bnicht (?:nur|das ganze|meine|seine|deine|die ganze)\b[^.!?]{3,100}/],
  ['g19.1', /\b(?:[tT]rotzdem|[oO]bwohl|[jJ]edoch)\b[^.!?]{3,115}/],
  ['g25.1', /\b(?:[dD]en Code geben wir Ihnen nicht|[iI]ch lege die Entscheidung in andere Hände)\b/],
 ]
};
const changes = [], missing=[];
for(const level of ['a1','a2','b1']) {
 const root='content/editorial/de-'+level+'-v4/', study=read('content/courses/de-'+level+'-v4-study-guide.json'), overrides=read(root+'scene-overrides.json'), units=read(root+'units.json'), additions=read(root+'dialogue-additions.json');
 for(const [slug, info] of Object.entries(study.lessons).filter(([,x])=>!x.grammarKeys.length)) {
  const p=read('content/lessons/'+slug+'.json'); let selected;
  for(const [key,pattern] of patterns[level]) {
   const line=p.scenes.filter(s=>s.layout==='line'&&!s.id.includes('answer')&&!/-(?:yes|no|closed|open|import)-/.test(s.id)).find(s=>pattern.test(s.text));
   if(line){selected={line,key:'de.'+level+'.'+key,span:line.text.match(pattern)[0]};break;}
  }
  if(!selected){missing.push(slug);continue;}
  const {line,key,span}=selected, variant=slug.endsWith('b'), id=line.id+(variant?'b':'');
  const old=units.flatMap(u=>u.nodes).find(s=>s.id===line.id&&s.text===(overrides[id]?.source??overrides[line.id]?.source??line.text));
  assert(span.length<=180);
  if(old){const existing=overrides[id]??overrides[line.id]??{};
   overrides[id]={...existing, source:old.text, ...(variant?{route:'F'}:{}), marks:[...(existing.marks??old.marks??[]).filter(m=>m.note!==key),{note:key,text:span}]};
  }else{const added=Object.values(additions).flat().find(l=>l[1]===line.text);assert(added,'No source for '+line.id);added[3]={...added[3],[key]:span};}
  changes.push({slug,scene:line.id,key,text:line.text,span});
 }
 write(root+'scene-overrides.json',overrides);write(root+'dialogue-additions.json',additions);
}
write('.local/german-intensive-20261124/review-grammar-bindings.json',changes);
console.log({bound:changes.length,missing});
assert.equal(missing.length,0,'Manually bind the remaining review constructions');
