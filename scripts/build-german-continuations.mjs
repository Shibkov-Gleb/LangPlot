/** Compile authored continuations while retaining the imported, declarative plot graph. */
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import{expandGermanGrammar}from'./german-continuation-grammar.mjs';
const read=p=>JSON.parse(readFileSync(p,'utf8'));
const write=(p,v)=>writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const level=process.argv.find(a=>a.startsWith('--level='))?.slice(8)??'A2';
assert(['A2','B1'].includes(level));
const lower=level.toLowerCase(),prefix='de-'+lower,editor='content/editorial/'+prefix+'-v2/';
const source=read(editor+'source.json'),edition=read(editor+'edition.json');
const groups=read(editor+'groups.json');
const overrides=existsSync(editor+'scene-overrides.json')?read(editor+'scene-overrides.json'):{};
const grammarSpans=existsSync(editor+'grammar-spans.json')?read(editor+'grammar-spans.json'):{};
const firstWordGroup=new Map();
for(const [i,g]of groups.entries())for(const n of g.sources)for(const b of source.blocks.filter(b=>b.number===n&&!b.conditional))for(const w of b.words)if(!firstWordGroup.has(w.id))firstWordGroup.set(w.id,i);
const legacySupport=read('content/courses/'+prefix+'-language-support.json');
const oldLines=new Map(legacySupport.lines.map(l=>[l.packageId+'\0'+l.sceneId,l]));
const oldBank=read('content/courses/'+prefix+'-review.json');
const bank=Array.isArray(oldBank)?oldBank:oldBank.D;
const skill=id=>'de.'+lower+'.'+id.toLowerCase();
const flag=n=>'de.'+lower+'.choice-'+n;
const script=new Map();let unit;
for(const raw of readFileSync(editor+'script.txt','utf8').split(/\r?\n/)){
 if(!raw.trim())continue;
 if(raw.startsWith('# ')){const[id,background,title]=raw.slice(2).split('|');assert(!script.has(id),id);unit={id,background,title,lines:[],grammar:[]};script.set(id,unit);}
 else if(raw.startsWith('! '))unit.stage=raw.slice(2);
 else if(raw.startsWith('? ')){const[key,speaker,prompt,answer,wrong,translation]=raw.slice(2).split('|');assert(prompt.includes('____')&&answer&&wrong&&translation,raw);unit.grammar.push({key,speaker,prompt,answer,wrong,translation});}
 else{const[who,text,translation]=raw.split('|');assert(who&&text&&translation&&!/[А-Яа-яЁё]/u.test(text),raw);const[speaker,emotion='neutral']=who.split('/');unit.lines.push({speaker,text,translation,emotion});}
}
const roles={A:['artjom','Артём'],M:['michail','Михаил'],L:['lena','Лена'],R:['mara','Мара'],J:['jan','Ян'],N:['nora','Нора'],C:['conrad','Конрад'],E:['eva','Эва'],B:['robert','Роберт'],O:['older-michail','Старший Михаил, запись'],T:['investigator','Следователь'],W:['waiter','Официант'],V:['seller','Продавец'],K:['clerk','Сотрудница'],Z:['witness','Свидетель'],S:['specialist','Специалист'],P:['player','Игрок'],H:['neighbour','Соседка'],U:['stranger','Неизвестный']};
if(level==='B1')roles.N=['doctor','Врач новой медицинской команды'];
const roleByName=new Map(Object.values(roles).map(([id,name])=>[name,id]));
roles.F=['hotel-clerk','Администратор'];roles.Q=['saleswoman','Продавщица'];roles.D=['driver','Водитель'];roles.G=['craftsman','Мастер'];
roles.X=['archived-artjom','Архивный Артём'];roles.Y=['helper-woman','Жительница'];roles.I=['helper-man','Житель'];
for(const[name,id]of Object.entries({'Архивный Артём':'archived-artjom','Женщина':'helper-woman','Мужчина':'helper-man','Житель':'helper-man','Лена, защищённая связь':'lena','Лена, связь':'lena','Сохранённая запись Лены':'lena','Сохранённый ответ Артёма':'artjom','Радио':'radio','Запись':'radio','Старший Михаил':'older-michail','Врач':level==='B1'?'doctor':'nora','Прохожий':'passerby','Работодатель':'employer','Организатор':'organizer','Сосед':'male-neighbour','Игрок':'player','Водитель':'driver'}))roleByName.set(name,id);
for(const[name,id]of Object.entries({'Продавщица':'saleswoman','Пассажир':'witness','Администратор':'hotel-clerk','Мастер':'craftsman','Сотрудник':'worker'}))roleByName.set(name,id);
const sourceWords=new Map(source.blocks.flatMap(b=>b.words).map(w=>[skill(w.id),w]));
const activeWords=new Set(source.blocks.flatMap(b=>b.words.filter(w=>w.mode==='А').map(w=>skill(w.id))));
const practices=new Map(source.blocks.flatMap(b=>b.practices).map(p=>[skill(p.id),p]));
function reviewPrompt(template){
 if(template.prompt.includes('____'))return template.prompt;
 const word=sourceWords.get(template.skill);assert(word,template.skill+' review word');
 return template.prompt+'\n«'+word.title+'» означает: ____.';
}
const contexts=[];
if(existsSync(editor+'task-lines.txt'))for(const raw of readFileSync(editor+'task-lines.txt','utf8').split(/\r?\n/)){
 if(!raw||raw.startsWith('#'))continue;
 const[source,key,who,text,mask,translation,caption,replyWho,reply,replyTranslation]=raw.split('|');
 assert(source&&key&&who&&text&&mask&&translation&&caption&&text.includes(mask),raw);
 assert(!replyWho||(reply&&replyTranslation),raw);
 contexts.push({source,key,who,text,mask,translation,caption,replyWho,reply,replyTranslation});
}
const guide=expandGermanGrammar(read('content/courses/'+prefix+'-study-guide.json'),level);guide.lessons={};
const articles=new Map(guide.grammar.map(g=>[g.key,g]));
const profiles=read('content/courses/'+prefix+'-v2-voices.json');
const audioPath='apps/web/public/assets/voices/'+prefix+'-gemini/manifest.json';
const audio=existsSync(audioPath)?read(audioPath):{clips:{}};
const speechKey=(speaker,text,emotion)=>createHash('sha256').update(speaker+'\0'+text+(emotion==='neutral'?'':'\0'+emotion)).digest('hex').slice(0,24);
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function token(text,candidates){for(const t of candidates.filter(Boolean)){if(t.length<2||t.length>180||/[А-Яа-я]/u.test(t))continue;const m=new RegExp('(?<![\\p{L}\\p{N}])'+escape(t)+'(?![\\p{L}\\p{N}])','iu').exec(text);if(m)return m[0];}}
const lemma=w=>w.title.split(',')[0].replace(/[†‡]/g,'').replace(/ \([^)]*\)/g,'').replace(/^(der|die|das) /,'');
function wordToken(text,w){return token(text,[practices.get(skill(w.id))?.answer,lemma(w)]);}
function distractors(sk,answer,existing=[]){
 const old=bank.find(t=>t.skill===sk);
 const candidates=[...existing,...old?.wrong??[],old?.answer,...bank.filter(t=>t.skill.split('.').slice(0,-1).join('.')===sk.split('.').slice(0,-1).join('.')).map(t=>t.answer)];
 const values=[...new Set(candidates.filter(x=>x&&x!==answer&&/[А-Яа-я]/u.test(x)===/[А-Яа-я]/u.test(answer)))].slice(0,2);
 assert(values.length===2,sk+' distractors '+answer);return values;
}
const support={schemaVersion:1,language:'de',level,lines:[],vocabulary:legacySupport.vocabulary},bindings=[],metrics=[],sourceMap=[],reviewPackages=[];
const phones=new Map(readFileSync(editor+'phone.txt','utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#')).map(raw=>{const[id,speaker,a,b,reply]=raw.split('|');assert(id&&roles[speaker]&&a&&b&&reply,raw);return[id,{speaker,openings:[a,b],reply}];}));
const catalog={language:'de',level,title:source.title,edition:edition.id,prologue:true,sections:[]};
const asset=id=>existsSync('apps/web/public/assets/german/rework-2026/'+id+'.webp')?'assets/german/rework-2026/'+id+'.webp':'assets/german/a1-v2/'+id+'.webp';
// Distinct recurring service roles keep distinct faces. Main cast always uses its own portrait.
const faceAliases={waiter:'waiter-neutral',seller:'seller-neutral',clerk:'school-clerk-neutral',neighbour:'sofia-neutral',player:'player-neutral',stranger:'stranger-neutral',investigator:'investigator-neutral',witness:'witness-neutral',specialist:'specialist-neutral','hotel-clerk':'hotel-clerk-neutral',doctor:'doctor-neutral',worker:'craftsman-neutral',passerby:'information-neutral',employer:'representative-neutral',organizer:'depot-clerk-neutral','male-neighbour':'market-clerk-neutral'};
for(let gi=0;gi<groups.length;gi++)for(const alternate of [false,...(groups[gi].route?[true]:[])]){
 const group=groups[gi],nums=group.sources,number=gi+1,slug=prefix+'-v2-'+String(number).padStart(3,'0')+(alternate?'b':''),packageId='langplot.de.'+lower+'.'+slug;
 const originals=nums.map(n=>read('content/lessons/'+prefix+'-'+String(n).padStart(3,'0')+(alternate?'b':'')+'.json'));
 const notes=new Map(),resources=new Map(),characters=new Map(),scenes=[];
 const blocks=nums.map(n=>source.blocks.find(b=>b.number===n&&!!b.alternate===alternate&&!b.conditional));
 for(const p of originals)for(const n of p.lesson.notes)notes.set(n.key,structuredClone(n));
 for(const n of notes.values())if(n.example)n.example=n.example.replace(/^[A-Za-zÄÖÜäöüß]+(?: (?:fragt|sagt))?: /,'');
 const resource=(id,path,mediaType='image')=>{resources.set(id,{id,path,mediaType});return id;};
 const background=id=>resource('bg-'+id,asset(id));
 let currentBg;
 function character(id,name){
  if(roles[id])id=roles[id][0];
  if(!characters.has(id))characters.set(id,{id,name:id==='mara'&&level==='A2'&&nums[0]<=12?'Незнакомка':name??Object.values(roles).find(r=>r[0]===id)?.[1]??id,knownFacts:[]});
  return id;
 }
 function make(id,layout,text,target,extra={}){const scene={id,layout,phase:layout==='task'?'practice':layout==='phone'?'phone':layout==='gate'?'phone':layout==='arrival'?'arrival':layout==='end'?'end':'dialogue',text,resourceId:currentBg,marks:[],choices:target?[{id:'next',label:'Далее',target,setFlags:{}}]:[],...extra};scenes.push(scene);return scene;}
 function mark(text){return [...notes.values()].flatMap(n=>{const w=sourceWords.get(n.key);const t=w?wordToken(text,w):token(text,[n.example]);return t?[{text:t,note:n.key}]:[];});}
 function voiceLine(s,translation,emotion='neutral'){
  assert(translation&&s.speakerId,'Missing translated speaker '+slug+'/'+s.id);
  s.marks=mark(s.text);
  let face=faceAliases[s.speakerId]??(s.speakerId+(emotion==='neutral'?'':('-'+emotion)));
  if(['artjom','lena'].includes(s.speakerId))face=s.speakerId+'-2038-'+emotion;
  if(s.speakerId==='michail')face='michail-2038-'+emotion;
  if(s.speakerId==='mara')face='mara-'+emotion;
  if(!existsSync('apps/web/public/'+asset(face)))face=(faceAliases[s.speakerId]??(s.speakerId+'-neutral'));
  if(s.speakerId!=='radio')s.portraitId=resource('portrait-'+face,asset(face));
  const key=speechKey(s.speakerId,s.text,emotion),clip=audio.clips[key];
  if(clip?.text===s.text&&clip.speaker===s.speakerId&&clip.protocol)s.voiceId=resource('voice-'+key,clip.path,'audio');
  support.lines.push({packageId,sceneId:s.id,source:s.text,translation});
  bindings.push({packageId,slug,sceneId:s.id,speaker:s.speakerId,text:s.text,emotion,key});
 }
 function task(id,prompt,answer,sk,target,caption,existing=[],speaker){
  const wrong=distractors(sk,answer,existing),options=[answer,...wrong];
  const shift=parseInt(createHash('md5').update(id).digest('hex').slice(0,2),16)%3;options.push(...options.splice(0,shift));
  return make(id,'task',prompt,null,{phase:sk.includes('.g')?'grammar':'practice',caption,objectiveIds:[sk],...(speaker?{speakerId:character(speaker)}:{}),marks:mark(prompt),exercise:{skill:sk,correct:'correct',feedback:notes.get(sk)?.meaning??'Проверьте форму и попробуйте ещё раз.',review:false},choices:options.map((label,i)=>({id:label===answer?'correct':'wrong-'+i,label,target:label===answer?target:id,setFlags:{}}))});
 }
 const integrated=new Set(),practicedByPath={normal:new Set(),iv:new Set()},readByPath={normal:new Set(),iv:new Set()};
 const contextKeys=nums.map(n=>String(n)+(alternate?'b':''));
 const reservedByPath={normal:new Set(contexts.filter(c=>contextKeys.includes(c.source)).map(c=>skill(c.key))),iv:new Set(contexts.filter(c=>contextKeys.map(k=>k+'iv').includes(c.source)).map(c=>skill(c.key)))};
 for(let bi=0;bi<nums.length;bi++){
  const n=nums[bi],old=originals[bi],b=blocks[bi];assert(b,n+' source');
  const key=String(n)+(alternate?'b':''),edit=script.get(key);assert(edit?.stage&&edit.lines.length>=8,key+' authored expansion');
  currentBg=background(edit.background);
  const head='u'+n+'-',last=bi===nums.length-1;
  const removable=s=>/(?:^|\.)(?:listening|word-\d+|vocab-\d+|grammar(?:-reply)?)$/.test(s.id)||(/(?:^|\.)converge$/.test(s.id)&&s.layout==='reading')||(bi>0&&/(?:^|\.)memory-[ab]$/.test(s.id))||(!last&&['gate','phone','end'].includes(s.id));
  const byId=new Map(old.scenes.map(s=>[s.id,s]));
  const nextEntry=()=> 'u'+nums[bi+1]+'-'+originals[bi+1].entrySceneId;
  function resolve(id,seen=new Set()){
   if(!last&&['gate','phone','end'].includes(id))return nextEntry();
   const s=byId.get(id);assert(s,'Unknown original target '+id);
   if(!removable(s))return last&&['gate','phone','end'].includes(id)?id:head+id;
   assert(!seen.has(id),'Removal cycle '+id);seen.add(id);
   const edge=s.exercise?s.choices.find(c=>c.id===s.exercise.correct):s.choices[0];assert(edge,id+' successor');return resolve(edge.target,seen);
  }
  const grammarEdits=new Map();
  for(const suffix of ['', 'iv']){
   const e=suffix?script.get(key+'iv'):edit;if(suffix&&!old.scenes.some(s=>s.id==='iv.line-4'))continue;
   assert(e?.stage&&e.lines.length>=8,key+suffix+' authored expansion');
   for(const g of e.grammar){const sk=skill(g.key);if(!notes.has(sk)){const original=bank.find(t=>t.skill===sk);const article=articles.get(sk);assert(article&&original,sk);notes.set(sk,{key:sk,kind:'grammar',title:article.title,meaning:original.feedback,example:g.prompt.replace('____',g.answer)});}grammarEdits.set(suffix+'.'+sk,g);}
  }
  for(const original of old.scenes){
   if(removable(original))continue;
   const s=structuredClone(original);s.id=last&&['gate','phone','end'].includes(original.id)?original.id:head+original.id;
   const changes=overrides[key]??{};
   s.choices=s.choices.map(c=>({...c,target:resolve(c.target),...(changes.journals?.[c.id]?{journalEntry:changes.journals[c.id]}:{})}));
   const iv=original.id.startsWith('iv.'),e=iv?script.get(key+'iv'):edit;
   const role=old.characters.find(c=>c.id===s.speakerId);
   if(s.speakerId)s.speakerId=character(roleByName.get(role?.name)??s.speakerId,role?.name);
   currentBg=background(e.background);s.resourceId=currentBg;delete s.voiceId;delete s.cueId;delete s.portraitId;delete s.dimLights;
   if(s.layout==='arrival'){
    s.text=e.stage;
    if(bi>0){s.layout='reading';s.phase='dialogue';s.caption=e.title;}
   }
   if(changes.text?.[original.id])s.text=changes.text[original.id];
   if(changes.captions?.[original.id])s.caption=changes.captions[original.id];
   if(changes.backgrounds?.[original.id])s.resourceId=background(changes.backgrounds[original.id]);
   if(/(?:^|\.)memory-[ab]$/.test(original.id))s.text=s.text.replace(/\s*В памяти героя:[\s\S]*$/u,'').trim();
   if(original.id.includes('consequence-')){const journal=changes.journals?.[original.id.replace('consequence-','decision-')];if(journal)s.text=journal;}
   if(level==='B1'&&n===149)for(const c of s.choices){if(c.setFlags['de.b1.regime']===true)c.journalEntry='Михаил жив и получил контроль над сетью. Принудительный запуск разрешён Артёмом.';else if(c.setFlags['de.b1.alive']===false)c.journalEntry='Артём сознательно разрушил закрытую кабину. Михаил погиб; его захват власти остановлен.';else if(c.setFlags['de.b1.alive']===true&&c.setFlags['de.b1.regime']===false)c.journalEntry='Михаил вышел живым после добровольной внутренней передачи доступа. Помощь и независимая проверка продолжаются.';}
   if(s.layout==='line'){
    const translation=changes.translations?.[original.id]??oldLines.get(old.manifest.id+'\0'+original.id)?.translation;
    // Anonymous extracted epilogue quotations are attributed in editorial end-lines.json.
    if(!s.speakerId){const overrides=existsSync(editor+'end-lines.json')?read(editor+'end-lines.json'):{};const item=overrides[original.id];assert(item,'Attribute finale quotation '+original.id);s.speakerId=character(item.speaker);if(item.caption)s.caption=item.caption;voiceLine(s,item.translation);}
    else voiceLine(s,translation);
   }
   scenes.push(s);
   // A letter has one actual provenance, never a menu showing a dead person's new reply.
   if(level==='B1'&&n===162&&original.id==='document'){
    const resume=s.choices[0].target;
    s.text='Лена сохранила дату и происхождение листа. Они видны перед чтением.';s.caption='Личная запись · происхождение проверено';s.choices[0].target=s.id+'-provenance';
    make(s.id+'-provenance','branch','Продолжить',null,{choices:[{id:'living-letter',label:'Продолжить',target:s.id+'-alive',setFlags:{},condition:{flag:'de.b1.alive',equals:true}},{id:'dated-record',label:'Продолжить',target:s.id+'-dead',setFlags:{},condition:{flag:'de.b1.alive',equals:false}}]});
    make(s.id+'-alive','reading','Ich werde antworten müssen. Ich werde bleiben.',resume,{caption:'Михаил · новая записка после выхода из кабины, 2042'});
    make(s.id+'-dead','reading','Wenn du ankommst, sag wenigstens, dass du angekommen bist.',resume,{caption:'Михаил · сохранённая запись до кражи прототипа, 2042. Нового ответа нет.'});
   }
   if(original.id==='line-4'||original.id==='iv.line-4'){
    const resume=s.choices[0].target,root=head+(iv?'iv-':''),chain=[];
    for(let li=0;li<e.lines.length;li++){
     const l=e.lines[li],id=root+'x'+li,spoken={id,layout:'line',phase:'dialogue',text:l.text,speakerId:character(l.speaker),resourceId:currentBg,marks:[],choices:[]};
     for(const w of b.words.filter(w=>w.mode==='А')){const sk=skill(w.id),t=wordToken(l.text,w),practiced=practicedByPath[iv?'iv':'normal'];if(!practiced.has(sk)&&t){const tid=id+'-word';task(tid,l.text.replace(t,'____'),t,sk,id,'Восстановите слово в следующей реплике',[],l.speaker);chain.push(tid);integrated.add(sk);practiced.add(sk);break;}}
     voiceLine(spoken,l.translation,l.emotion);scenes.push(spoken);chain.push(id);
    }
    for(const ctx of contexts.filter(c=>c.source===key+(iv?'iv':''))){
     assert(activeWords.has(skill(ctx.key))&&notes.has(skill(ctx.key)),key+' active context '+ctx.key+' must be in this lesson');
     const sk=skill(ctx.key),id=root+'ctx-'+ctx.key.toLowerCase().replace('.','-'),said=id+'-said',practiced=practicedByPath[iv?'iv':'normal'];
     const[who,emotion='neutral']=ctx.who.split('/');
     if(!practiced.has(sk)){task(id,ctx.text.replace(ctx.mask,'____'),ctx.mask,sk,said,ctx.caption,[],who);chain.push(id);practiced.add(sk);integrated.add(sk);}
     const spoken=make(said,'line',ctx.text,null,{speakerId:character(who),caption:ctx.caption});voiceLine(spoken,ctx.translation,emotion);spoken.marks=spoken.marks.filter(m=>m.text!==ctx.mask);spoken.marks.push({text:ctx.mask,note:sk});chain.push(said);
     if(ctx.replyWho){const[replyWho,replyEmotion='neutral']=ctx.replyWho.split('/');const reaction=make(id+'-reaction','line',ctx.reply,null,{speakerId:character(replyWho)});voiceLine(reaction,ctx.replyTranslation,replyEmotion);chain.push(reaction.id);}
    }
    for(const g of e.grammar){const id=root+'g-'+g.key.toLowerCase().replace('.','-'),said=id+'-said',sk=skill(g.key);task(id,g.prompt,g.answer,sk,said,'Сформулируйте следующую реплику',[g.wrong],g.speaker);chain.push(id);const full=g.prompt.replace('____',g.answer);const spoken=make(said,'line',full,null,{speakerId:character(g.speaker),marks:[{text:full,note:sk}]});voiceLine(spoken,g.translation);spoken.marks.push({text:full,note:sk});chain.push(said);}
    s.choices[0].target=chain[0];for(let ci=0;ci<chain.length;ci++){const node=scenes.find(s=>s.id===chain[ci]);if(!node.exercise)node.choices=[{id:'next',label:'Далее',target:chain[ci+1]??resume,setFlags:{}}];}
   }
  }
  // Remaining vocabulary is a clearly labelled reading exercise, never a fictitious NPC recital.
  for(const suffix of ['', 'iv.']){
   const doc=scenes.find(s=>s.id===head+suffix+'document');if(!doc)continue;
   currentBg=doc.resourceId;
   const resume=doc.choices[0].target,chain=[];
   const seen=readByPath[suffix?'iv':'normal'];
   const receptive=b.words.filter(w=>w.mode!=='А'&&firstWordGroup.get(w.id)===gi&&!seen.has(w.id));
   for(const w of b.words)seen.add(w.id);
   if(receptive.length){const id=head+suffix+'reading-notes';make(id,'reading',receptive.map(w=>w.example.replace(/^[A-Za-zÄÖÜäöüß]+: /,'')).join('\n'),null,{caption:'Учебный журнал · примеры для узнавания выражений, не факты биографии героев',marks:receptive.map(w=>{const example=w.example.replace(/^[A-Za-zÄÖÜäöüß]+: /,'');const t=wordToken(example,w)??example;assert(t.length<=180,skill(w.id)+' readable expression');return{text:t,note:skill(w.id)};})});chain.push(id);}
   const practiced=practicedByPath[suffix?'iv':'normal'];
   for(const w of b.words.filter(w=>w.mode==='А'&&!practiced.has(skill(w.id))&&!reservedByPath[suffix?'iv':'normal'].has(skill(w.id)))){
    const sk=skill(w.id),p=practices.get(sk),id=head+suffix+'practice-'+w.id.toLowerCase().replace('.','-');
    const m=/^(.*?)  \[([^\]]+)\]$/.exec(p?.text??'');
    const t=wordToken(w.example,w);assert(t||m,w.id+' contextual form');
    const prompt=m?m[1]:w.example.replace(t,'____'),answer=m?p.answer:t;
    assert(prompt.includes('____'),id+' actual gap');
    task(id,prompt,answer,sk,id+'-read','Учебная запись · восстановите фразу; она не добавляет фактов в дело',m?m[2].split('; '):[]);practiced.add(sk);
    chain.push(id);make(id+'-read','reading',prompt.replace('____',answer),null,{caption:'Проверьте восстановленную фразу',marks:[{text:answer,note:sk}]});chain.push(id+'-read');
   }
   // Original grammar task is used only when no hand-written contextual replacement exists.
   const grammarTask=old.scenes.find(s=>s.id===suffix+'grammar');
   if(grammarTask&&!script.get(key+(suffix?'iv':''))?.grammar.some(g=>skill(g.key)===grammarTask.exercise.skill)){
    const sk=grammarTask.exercise.skill,id=head+suffix+'grammar-check',answer=grammarTask.choices.find(c=>c.id===grammarTask.exercise.correct).label;
    task(id,grammarTask.text,answer,sk,id+'-read','Проверьте конструкцию в учебной записи',grammarTask.choices.filter(c=>c.id!==grammarTask.exercise.correct).map(c=>c.label));chain.push(id);
    make(id+'-read','reading',grammarTask.text.replace('____',answer),null,{marks:[{text:grammarTask.text.replace('____',answer),note:sk}],caption:'Полная конструкция'});chain.push(id+'-read');
   }
   if(chain.length){doc.choices[0].target=chain[0];for(let ci=0;ci<chain.length;ci++){const s=scenes.find(s=>s.id===chain[ci]);if(!s.exercise)s.choices=[{id:'next',label:'Далее',target:chain[ci+1]??resume,setFlags:{}}];}}
  }
  sourceMap.push({source:n,alternate,slug,firstScene:head+old.entrySceneId,lastScene:head+'decision'});
 }
 if(existsSync(editor+'conditional-lines.json'))for(const memory of read(editor+'conditional-lines.json').filter(m=>nums.includes(m.source))){
  const base='u'+memory.source+'-',resume=base+(memory.conditional?'iv.':'')+'line-1',root=base+(memory.conditional?'iv-':'')+'import-memory';
  for(const s of scenes)for(const c of s.choices)if(c.target===resume)c.target=root;
  currentBg=scenes.find(s=>s.id===resume).resourceId;
  const branch=(id,key,yes,no)=>make(id,'branch','Продолжить',null,{choices:[true,false].map(v=>({id:v?'yes':'no',label:'Продолжить',target:v?yes:no,setFlags:{},condition:{flag:key,equals:v}}))});
  branch(root,memory.known?'known.'+memory.flag:memory.flag,memory.known?root+'-choice':root+'-yes-0',memory.known?resume:root+'-no-0');
  if(memory.known)branch(root+'-choice',memory.flag,root+'-yes-0',root+'-no-0');
  for(const outcome of ['yes','no'])for(const [i,l]of memory[outcome].entries()){const id=root+'-'+outcome+'-'+i;const s=make(id,'line',l[1],i+1<memory[outcome].length?root+'-'+outcome+'-'+(i+1):resume,{speakerId:character(l[0])});voiceLine(s,l[2]);}
 }
 // Prefer an actual, mandatory spoken context to a detached workbook example.
 for(const[sceneId,spans]of Object.entries(grammarSpans)){
  const scene=scenes.find(s=>s.id===sceneId);if(!scene)continue;
  for(const span of spans){assert(scene.text.includes(span.text)&&notes.has(span.note),slug+'/'+sceneId+' grammar span');scene.marks.push(span);}
 }
 // Optional memories and choice answers cannot replace compulsory vocabulary practice.
 const prepared=new Map();
 for(const oldTask of [...scenes].filter(s=>s.exercise&&/-practice-v/.test(s.id))){
  const sk=oldTask.exercise.skill,w=sourceWords.get(sk),iv=oldTask.id.includes('-iv.');
  const candidate=scenes.find(s=>s.layout==='line'&&/^u\d+-(?:iv[.-])?(?:line-\d+|x\d+)$/.test(s.id)&&s.id.includes('-iv')===iv&&(prepared.get(s.id)??0)<2&&wordToken(s.text,w));
  if(!candidate)continue;
  const mask=wordToken(candidate.text,w),readBack=scenes.find(s=>s.id===oldTask.id+'-read');
  assert(readBack?.choices[0],oldTask.id+' workbook successor');
  const after=readBack.choices[0].target;
  for(const s of scenes)for(const c of s.choices)if(c.target===oldTask.id)c.target=after;
  scenes.splice(scenes.indexOf(oldTask),1);scenes.splice(scenes.indexOf(readBack),1);
  const id=oldTask.id+'-in-dialogue';
  for(const s of scenes)for(const c of s.choices)if(c.target===candidate.id)c.target=id;
  currentBg=candidate.resourceId;
  task(id,candidate.text.replace(mask,'____'),mask,sk,candidate.id,'Подготовьте реплику · '+notes.get(sk).meaning,[],candidate.speakerId);
  prepared.set(candidate.id,(prepared.get(candidate.id)??0)+1);integrated.add(sk);
 }
 const last=originals.at(-1),phone=phones.get(String(nums.at(-1))+(alternate?'b':''))??phones.get(String(nums.at(-1)));assert(phone,slug+' authored phone');
 const contact=character(phone.speaker),lesson={...last.lesson,notes:[...notes.values()],contact,contactRole:'Личная переписка после сцены',openings:phone.openings,reply:phone.reply,
  phoneContext:'Продолжай этот личный разговор на естественном немецком '+level+'. Достоверны только твои собственные реплики в сценах, явно переданные тебе документы и выбранное первое сообщение. Спроси о неизвестном; не раскрывай невидимый маршрут, чужие мысли или будущие события. Учебные примеры не являются фактами биографии. Допустимый текущий документ: '+blocks.at(-1).document.text,
  presentation:{location:'Линденфельд',time:level==='A2'?'2038 год':nums[0]>=101&&nums[0]<=112?'2054 год · ограниченный переход':nums[0]>=150?'После решения у кабины':'2042 год',duration:'10–15 минут',finishTitle:number===groups.length?'История завершена':'Продолжение следует'},
  carryFlags:[...new Set(originals.flatMap(p=>p.lesson.carryFlags))],exportFlags:[...new Set([...originals.flatMap(p=>p.lesson.exportFlags),...nums.map(flag)])],reviewTemplates:[],settingVariants:[],phoneVariants:[],phoneMode:'live'};
 if(level==='A2'&&number===groups.length)lesson.phoneVariants=[{when:{flag:flag(140),equals:false},contact,role:'Запись до согласованной паузы',context:'Последняя сохранённая беседа. Михаил попросил дистанцию; новых сообщений нет.',openings:phone.openings,reply:phone.reply,mode:'history',history:{label:'Последняя запись · перед просьбой о паузе, 2038',ownerName:'Михаил',messages:[{from:'contact',text:'Wenn du eine Pause brauchst, frage ich nicht jeden Tag nach.'},{from:'player',text:'Danke. Ich melde mich, wenn ich bereit bin.'}]}}];
 if(group.route)lesson.initialFlags={'story.route-f':alternate};
 if(level==='B1'&&nums.at(-1)>=149){
  const before={label:'2042 · запись служебной линии до решения у кабины',ownerName:'Артём',messages:[{from:'contact',text:'Wir bestätigen nur, was wirklich geschieht.'},{from:'player',text:'Ich habe beide Sätze verstanden.'}]};
  const lastSignal={label:'2042 · последняя принятая передача до потери связи',ownerName:'Артём',messages:[{from:'contact',text:'Ich weiß nicht, wo du ankommst.'},{from:'player',text:'Ich auch nicht.'},{from:'contact',text:'Wenn du einen Weg findest, melde dich.'},{from:'player',text:'Auch wenn ich wieder kaum ein Wort verstehe.'}]};
  lesson.phoneVariants=[{when:{flag:'de.b1.regime',equals:true},contact,role:'Датированная запись · до захвата сети',context:'Сохранённые реплики служебной линии, не новая переписка.',openings:phone.openings,reply:phone.reply,mode:'history',history:before}];
  if(nums.at(-1)>=169){lesson.phoneMode='history';lesson.phoneHistory=lastSignal;}
 }
 const packageData={schemaVersion:5,manifest:{...last.manifest,id:packageId,version:edition.version,title:group.title??script.get(String(nums[0])+(alternate?'b':''))?.title,status:'draft',description:source.title+' · переработанная редакция · урок '+number},entrySceneId:'u'+nums[0]+'-'+originals[0].entrySceneId,characters:[...characters.values()],learningObjectives:[...notes.values()].map(n=>({id:n.key,description:n.meaning})),resources:[...resources.values()],scenes,lesson};
 lesson.reviewTemplates=[...new Map([...bank.filter(t=>notes.has(t.skill)).map(t=>[t.skill,{...t,prompt:reviewPrompt(t),wrong:distractors(t.skill,t.answer),caption:'Повторение учебной записи текущей главы'}]),...scenes.filter(s=>s.exercise).map(s=>[s.exercise.skill,{skill:s.exercise.skill,prompt:s.text,answer:s.choices.find(c=>c.id===s.exercise.correct).label,wrong:distractors(s.exercise.skill,s.choices.find(c=>c.id===s.exercise.correct).label,s.choices.filter(c=>c.id!==s.exercise.correct).map(c=>c.label)),feedback:s.exercise.feedback,caption:'Повторение в журнале текущего дела · '+s.caption}])]).values()];
 const output='content/lessons/'+slug+'.json';if(edition.published&&existsSync(output)){const previous=read(output);assert(previous.manifest.version!==edition.version||JSON.stringify(previous)===JSON.stringify(packageData),'Immutable '+slug);}write(output,packageData);
 guide.lessons[slug]={grammarKeys:[...notes.values()].filter(n=>n.kind==='grammar').map(n=>n.key),vocabulary:[...new Set(blocks.map(b=>b.topic))]};
 if(!alternate){if(!catalog.sections.length||group.section!==groups[gi-1]?.section)catalog.sections.push({title:group.section,lessons:[]});catalog.sections.at(-1).lessons.push({number,slug});}
 else catalog.sections.at(-1).lessons.at(-1).routes=[{route:'D',slug:slug.slice(0,-1)},{route:'F',slug}];
 reviewPackages.push({number,alternate,templates:lesson.reviewTemplates});
 metrics.push({slug,sources:nums,lines:scenes.filter(s=>s.layout==='line').length,choices:scenes.filter(s=>s.layout==='choice').length,active:[...new Set(blocks.flatMap(b=>b.words.filter(w=>w.mode==='А').map(w=>skill(w.id))))].length,integrated:integrated.size});
}
const review={};for(const route of ['D','F']){const map=new Map(bank.map(t=>[t.skill,{...t,prompt:reviewPrompt(t),wrong:distractors(t.skill,t.answer),caption:'Реконструкция учебного журнала · '+t.caption}]));for(const p of reviewPackages.filter(p=>!groups[p.number-1].route||p.alternate===(route==='F')))for(const t of p.templates)map.set(t.skill,t);review[route]=[...map.values()];}
write('content/courses/'+prefix+'-v2-catalog.json',catalog);write('content/courses/'+prefix+'-v2-language-support.json',support);write('content/courses/'+prefix+'-v2-study-guide.json',guide);write('content/courses/'+prefix+'-v2-review.json',review);write(editor+'speech-bindings.json',bindings);write(editor+'source-map.json',sourceMap);mkdirSync('.local/german-rework-2026',{recursive:true});write('.local/german-rework-2026/'+lower+'-metrics.json',metrics);console.log(JSON.stringify({level,lessons:groups.length,packages:metrics.length,bindings:bindings.length,integrated:metrics.reduce((v,m)=>v+m.integrated,0)}));
