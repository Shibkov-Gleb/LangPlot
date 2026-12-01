import{read,write}from'./german-intensive-data.mjs';
const result=[];
for(const l of['a1','a2','b1'])for(const c of read('content/editorial/de-'+l+'-v4/curriculum.json')){
 const p=read('content/lessons/'+c.slug+'.json'),texts=p.scenes.filter(s=>s.layout==='line'||s.layout==='reading').map(s=>s.text),n=s=>s.toLowerCase().replace(/[.!?«»“”]/g,'').replace(/\s+/g,' ').trim();
 for(const s of p.scenes.filter(s=>s.exercise)){
  const solution=s.practice.solution.text;
  if(texts.some(t=>n(t).includes(n(solution))))result.push({level:l,slug:c.slug,key:s.exercise.skill,text:solution,reason:'Primary repeats an entire narrative example'});
 }
 for(const s of p.scenes.filter(s=>s.layout==='reading'&&!/[а-яё]/i.test(s.text)))if(!/[.!?:;]/.test(s.text)&&s.text.split(/\s+/).length>=4&&!/\b(?:ist|sind|hat|haben|wird|werden|kann|können|muss|müssen|bleibt|gilt|steht|liegen|kommen|bitte|Bitte)\b/.test(s.text))result.push({level:l,slug:c.slug,scene:s.id,text:s.text,reason:'Check possible word row'});
}
write('.local/german-intensive-20261124/editorial-audit.json',result);console.log(result.length+' editorial checks');console.log([...new Map(result.map(r=>[r.key??r.scene,r])).values()]);
