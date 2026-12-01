import fs from 'node:fs';import assert from 'node:assert/strict';
const read=p=>JSON.parse(fs.readFileSync(p)),norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const tokens=s=>norm(s).match(/[a-z]+/g)??[];
const stop=new Set('el la los las un una de del al a en por para que se me te le les su mi y o no con'.split(' '));
const irregular={ser:['soy','eres','es','somos','son','era','fue'],estar:['estoy','estas','esta','estamos','estan','estaba','estuvo'],ir:['voy','vas','va','vamos','van','fui','fue','ido'],tener:['tengo','tienes','tiene','tenemos','tienen','tuve','tuvo'],hacer:['hago','haces','hace','hacemos','hacen','hice','hizo','hecho'],decir:['digo','dices','dice','decimos','dicen','dije','dijo','dicho'],poder:['puedo','puedes','puede','podemos','pueden','pude','pudo'],poner:['pongo','pones','pone','pusieron','puesto'],saber:['se','sabes','sabe','sabemos','saben','supe','supo'],ver:['veo','ves','ve','vemos','ven','vi','vio','visto'],dar:['doy','das','da','damos','dan','di','dio'],venir:['vengo','vienes','viene','venimos','vienen','vine','vino'],querer:['quiero','quieres','quiere','queremos','quieren','quise','quiso'],doler:['duele','duelen'],sentir:['siento','sientes','siente','sentimos','sienten']};
const stem=s=>s.replace(/(?:arse|erse|irse|ar|er|ir)$/,'').replace(/(?:ados|adas|idos|idas|ado|ada|ido|ida|os|as|o|a|es|s)$/,'');
const suspicious=[],errors=[];let tasks=0;
for(const level of ['a1','a2','b1']){const prefix='es-'+level+'-v2',c=read('content/courses/'+prefix+'-catalog.json');for(const row of c.sections.flatMap(s=>s.lessons))for(const route of row.routes??[row]){const slug=route.slug,p=read('content/lessons/'+slug+'.json');
 for(const s of p.scenes){if(s.layout==='line'&&/[а-яё]/i.test(s.text))errors.push({slug,scene:s.id,error:'Russian inside Spanish utterance'});if(/\b(?:missing|undefined|kuitancia|journal)\b/i.test(s.text+' '+(s.support?.translation??'')))errors.push({slug,scene:s.id,error:'Foreign placeholder'});
  if(s.exercise?.mode!=='recall')continue;const n=p.lesson.notes.find(n=>n.key===s.exercise.skill);if(n?.kind!=='word')continue;tasks++;const answer=s.choices.find(c=>c.id===s.exercise.correct).label;if(/^(?:missing|falta|undefined)$/i.test(answer)&&!['faltar','la falta'].includes(n.title))errors.push({slug,scene:s.id,error:'Placeholder used as a vocabulary answer'});
  const canonical=tokens(n.title.replace(/\([^)]*\)/g,'')),forms=tokens(answer),content=canonical.filter(t=>!stop.has(t));const meaningful=content.length?content:canonical;
  const aligned=meaningful.some(a=>forms.some(b=>a===b||(irregular[a]??[]).includes(b)||stem(a).length>=3&&(b.startsWith(stem(a))||stem(b).length>=3&&a.startsWith(stem(b)))));
  if(!aligned&&meaningful.length&&forms.length)suspicious.push({slug,scene:s.id,key:n.key,title:n.title,answer,model:s.support.model});
 }
}}
fs.writeFileSync('.local/spanish-learning-2026/vocabulary-audit.json',JSON.stringify({tasks,errors,suspicious},null,2)+'\n');console.log(JSON.stringify({tasks,errors,suspiciousCount:suspicious.length,sample:suspicious.slice(0,8)},null,2));assert.equal(errors.length,0,'Invalid Spanish vocabulary contexts');
