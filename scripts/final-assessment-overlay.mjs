import fs from'node:fs';import{createHash}from'node:crypto';import assert from'node:assert/strict';
const directory='content/editorial/final-assessments-20261125/';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sha=s=>createHash('sha256').update(s).digest('hex');
const independent=s=>s.exercise?.mode==='recall'&&!s.exercise.review;
function stable(value){if(Array.isArray(value))return value.map(stable);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>[k,stable(value[k])]));return value;}
/** Everything except the explicitly requested final-question presentation. */
export function preservedAssessmentPayload(input){const p=structuredClone(input);delete p.manifest.version;for(const s of p.scenes.filter(independent)){
 delete s.text;delete s.caption;delete s.support;delete s.practice;s.marks=[];
 const correct=s.exercise.correct;s.exercise.correct='correct';delete s.exercise.feedback;
 s.choices=[...new Map(s.choices.map(c=>{const next={...c,id:c.id===correct?'correct':'wrong',label:''};delete next.translation;return[next.id,next];})).values()].sort((a,b)=>a.id.localeCompare(b.id));
 }return stable(p);}
export const preservedAssessmentHash=p=>sha(JSON.stringify(preservedAssessmentPayload(p)));
export function applyQuestions(p,slug,overlay,version='1.1.0'){
 assert.equal(preservedAssessmentHash(p),overlay.preservedHash,'Non-assessment material changed before overlay: '+slug);
 const byId=new Map(overlay.questions.map(q=>[q.id,q]));assert.equal(byId.size,overlay.questions.length,'Duplicate assessment ID');
 const tasks=p.scenes.filter(independent);assert.equal(tasks.length,byId.size,'Question count changed '+slug);
 for(const s of tasks){const q=byId.get(s.id);assert(q,'Missing question '+slug+'/'+s.id);const oldCorrect=s.choices.find(c=>c.id===s.exercise.correct);assert(oldCorrect);assert(s.choices.length>=2);assert.equal(q.wrong.length,2);assert(s.choices.every(c=>!c.condition&&!c.journalEntry&&!Object.keys(c.setFlags??{}).length));assert(s.choices.every(c=>c.id===s.exercise.correct||c.target===s.id));
  const choices=[q.answer,...q.wrong].map((label,i)=>({id:'pick-'+sha(slug+'\0'+s.id+'\0'+label).slice(0,12),label,target:i?s.id:oldCorrect.target,setFlags:{}}));
  const correct=choices[0].id;choices.sort((a,b)=>sha(s.id+a.id).localeCompare(sha(s.id+b.id)));
  s.text=q.prompt;s.caption='Учебная ситуация. '+q.context;s.marks=[];delete s.support;
  s.exercise={...s.exercise,correct,feedback:q.explanation.slice(0,550)};s.choices=choices;
  const text=q.prompt.replace('____',q.answer==='—'?'':q.answer).replace(/ {2,}/g,' ').trim();
  s.practice={hint:q.hint,solution:{text,translation:q.translation,explanation:q.explanation}};
 }
 p.manifest.version=version;
 assert.equal(preservedAssessmentHash(p),overlay.preservedHash,'Assessment overlay changed protected material: '+slug);return p;
}
/** Existing source compilers reuse this published assessment layer verbatim. */
export function applyPublishedAssessments(p,slug){const releaseFile=directory+'release.json';if(!fs.existsSync(releaseFile))return p;const release=read(releaseFile);if(release.status!=='published'||!release.slugs.includes(slug))return p;return applyQuestions(p,slug,read(directory+'accepted/'+slug+'.json'),release.version);}
