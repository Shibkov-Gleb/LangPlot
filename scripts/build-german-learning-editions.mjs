/** A separate edition: preserve the plot graph, explicitly teach before retrieval. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>{fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const opening=read('content/editorial/german-v3-opening.json');
const pacingSplits=read('content/editorial/german-v3-pacing-splits.json');
const levels=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
const editionIds={a1:'first-day-learning-2026',a2:'foreign-tomorrow-learning-2026',b1:'last-transition-learning-2026'};
const clone=v=>structuredClone(v);
for(const lev of levels){
 const oldRoot='content/editorial/de-'+lev+'-v2/',out='content/editorial/de-'+lev+'-v3/',prefix='de-'+lev+'-v3';
 const edition=fs.existsSync(out+'edition.json')?read(out+'edition.json'):{id:editionIds[lev],version:'0.1.0',published:false};write(out+'edition.json',edition);
 const source=read(oldRoot+'source.json'),oldMap=read(oldRoot+'source-map.json'),oldCatalog=read('content/courses/de-'+lev+'-v2-catalog.json');
 const oldGuide=read('content/courses/de-'+lev+'-v2-study-guide.json'),oldSupport=read('content/courses/de-'+lev+'-v2-language-support.json');
 const translations=new Map(oldSupport.lines.map(l=>[l.packageId+'\0'+l.sceneId,l]));
 const allNotes=new Map(),packages=new Map(),unitMap=new Map(),sourceMap=[],bindings=[],curriculum=[];
 const oldSpeech=read(oldRoot+'speech-bindings.json'),voiceByScene=new Map(oldSpeech.map(b=>[b.slug+'\0'+b.sceneId,b]));
 const voiceManifest=read('apps/web/public/assets/voices/de-'+lev+'-gemini/manifest.json');
 const authoredPhones=fs.existsSync(out+'phones.json')?read(out+'phones.json'):{};
 const editedTitles=new Map(fs.readFileSync(oldRoot+'script.txt','utf8').split(/\r?\n/).filter(l=>l.startsWith('# ')).map(l=>{const[id,,title]=l.slice(2).split('|');return[id,title];}));
 for(const row of oldMap){
  let p=packages.get(row.slug);if(!p){p=read('content/lessons/'+row.slug+'.json');packages.set(row.slug,p);for(const n of p.lesson.notes)allNotes.set(n.key,n);}
  const nodes=p.scenes.filter(s=>{
   let owner=s.id;
   if(s.exercise&&s.id.includes('in-dialogue')){let cursor=s;const seen=new Set();while(cursor?.exercise&&!seen.has(cursor.id)){seen.add(cursor.id);owner=cursor.choices.find(c=>c.id===cursor.exercise.correct)?.target;cursor=p.scenes.find(n=>n.id===owner);}}
   return owner?.startsWith('u'+row.source+'-')||(s.id==='arrival'&&row.firstScene==='arrival');
  });
  assert(nodes.some(s=>s.id===row.firstScene),row.slug+'/'+row.firstScene);
  const skills=[...new Set(nodes.flatMap(s=>s.exercise&&!s.exercise.review?[s.exercise.skill]:[]))];
  const block=source.blocks.find(b=>b.number===row.source&&!!b.alternate===row.alternate&&!b.conditional);
  unitMap.set(row.source+(row.alternate?'b':''),{...row,p,nodes,skills,block});
 }
 // Group by new learning load, never by a desired marketing lesson count.
 const groups=[],knownByRoute={D:new Set(),F:new Set()};let current=[];
 const routeNumbers=new Set(oldMap.filter(m=>m.alternate).map(m=>m.source));
 const cap=lev==='a1'?8:lev==='a2'?10:12;
 function close(){if(current.length){groups.push(current);for(const route of ['D','F'])for(const n of current)for(const k of unitMap.get(n+(route==='F'&&routeNumbers.has(n)?'b':'')).skills)knownByRoute[route].add(k);current=[];}}
 for(const row of oldMap.filter(m=>!m.alternate)){
  const combined=[...current,row.source],skills=new Set(combined.flatMap(n=>unitMap.get(String(n)).skills));
  const freshByRoute=['D','F'].map(route=>[...new Set(combined.flatMap(n=>unitMap.get(n+(route==='F'&&routeNumbers.has(n)?'b':'')).skills))].filter(k=>!knownByRoute[route].has(k)));
  if(current.length&&(pacingSplits[lev].includes(row.source)||freshByRoute.some(fresh=>fresh.filter(k=>k.includes('.v')).length>cap||fresh.filter(k=>k.includes('.g')).length>1)||combined.length>3||routeNumbers.has(row.source)!==routeNumbers.has(current[0])||lev==='a1'&&row.source<=6))close();
  current.push(row.source);if(lev==='a1'&&row.source<=5)close();
 }close();
 const guide={...clone(oldGuide),lessons:{}},support={...clone(oldSupport),lines:[]};
 const catalog={...clone(oldCatalog),edition:edition.id,sections:[]};
 const originalAtlas=read('content/courses/de-'+lev+'-v2-story.json'),atlas={...clone(originalAtlas),chapters:[],discoveries:[]};
 const sceneRelocations=new Map(),oldSceneToNew=new Map(),seenWords={D:new Set(),F:new Set()},seenGrammar={D:new Set(),F:new Set()};
 const originalBank=read('content/courses/de-'+lev+'-v2-review.json');
 for(const bank of Array.isArray(originalBank)?[originalBank]:Object.values(originalBank))for(const t of bank)if(!t.prompt.includes('____'))t.prompt+='\n«'+allNotes.get(t.skill)?.title+'» означает: ____.';
 const baseResources=new Map(),metrics=[];
 for(const [gi,nums]of groups.entries())for(const alternate of routeNumbers.has(nums[0])?[false,true]:[false]){
  const route=alternate?'F':'D',number=gi+1,slug=prefix+'-'+String(number).padStart(3,'0')+(alternate?'b':''),units=nums.map(n=>unitMap.get(n+(alternate?'b':'')));
  const notes=new Map(),resources=new Map(),characters=new Map(),redirects=new Map(),sceneOwners=new Map(),practiceGroups=new Map(),practiceModels=new Map(),speech=new Map();let scenes=[];
  const first=units[0],last=units.at(-1),removedCoreTasks=[];
  for(const u of units){
   for(const w of u.block?.words??[]){const key='de.'+lev+'.'+w.id.toLowerCase();if(allNotes.has(key))notes.set(key,clone(allNotes.get(key)));}
   for(const r of u.p.resources)resources.set(r.id,clone(r));for(const c of u.p.characters)characters.set(c.id,{...clone(c),knownFacts:[]});
   const rename=id=>id==='arrival'?'u'+u.source+'-arrival':id;
   for(const original of u.nodes){const s=clone(original);s.id=rename(s.id);s.choices=s.choices.map(c=>({...c,target:rename(c.target)}));s.introduces=[];s.learningOnly=false;scenes.push(s);sceneOwners.set(s.id,u);
    const tr=translations.get(u.p.manifest.id+'\0'+original.id);if(tr)speech.set(s.id,{translation:tr.translation});
    const b=voiceByScene.get(u.slug+'\0'+original.id);if(b)speech.set(s.id,{...b,translation:tr?.translation??b.translation});
    for(const mark of s.marks??[])if(allNotes.has(mark.note))notes.set(mark.note,clone(allNotes.get(mark.note)));
    if(s.exercise&&allNotes.has(s.exercise.skill))notes.set(s.exercise.skill,clone(allNotes.get(s.exercise.skill)));
   }
   sourceMap.push({source:u.source,alternate,slug,firstScene:rename(u.firstScene),lastScene:'u'+u.source+'-decision'});
  }
  const ids=new Set(scenes.map(s=>s.id));
  // A source-unit exit now leads to the following source, not to the old package's phone.
  for(let ui=0;ui<units.length;ui++){
   const u=units[ui],next=units[ui+1],target=next?(next.firstScene==='arrival'?'u'+next.source+'-arrival':next.firstScene):'gate';
   for(const s of scenes.filter(s=>sceneOwners.get(s.id)===u))for(const c of s.choices)if(!ids.has(c.target))c.target=c.target==='end'&&/epilogue/.test(s.id)?'end':target;
  }
  // The first five scenes are individually authored, with narrower honest grammar titles.
  for(const u of units){if(lev!=='a1'||u.source>5)continue;const authored=opening[u.source];
   const core=scenes.filter(s=>new RegExp('^u'+u.source+'-l\\d+(?:-said|-task\\d+)?$').test(s.id));
   const removed=new Set(core.map(s=>s.id)),lastCore=core.filter(s=>s.layout==='line').at(-1),resume=lastCore?.choices[0]?.target??'u'+u.source+'-document';
   removedCoreTasks.push(...core.filter(s=>s.exercise));
   const entry='u'+u.source+'-dialogue-0';for(const id of removed)redirects.set(id,entry);
   scenes=scenes.filter(s=>!removed.has(s.id));
   const template=core.find(s=>s.resourceId)??u.nodes[0];
   for(const [i,[speaker,text,translation]] of authored.lines.entries()){
    const id='u'+u.source+'-dialogue-'+i;
    const actor=characters.get(speaker);assert(actor,slug+' '+speaker);
    const oldFace=u.p.scenes.find(s=>s.speakerId===speaker&&s.portraitId)?.portraitId;
    const s={id,layout:'line',phase:'dialogue',text,speakerId:speaker,resourceId:template.resourceId,...(oldFace?{portraitId:oldFace}:{}),marks:[],introduces:[],learningOnly:false,choices:[{id:'next',label:'Далее',target:i+1<authored.lines.length?'u'+u.source+'-dialogue-'+(i+1):resume,setFlags:{}}]};
    scenes.push(s);sceneOwners.set(id,u);speech.set(id,{speaker,text,emotion:'neutral',translation});
   }
   const arrival=scenes.find(s=>s.id===(u.firstScene==='arrival'?'u'+u.source+'-arrival':u.firstScene));if(arrival)arrival.text=authored.stage;
   notes.set(authored.grammar.key,{...authored.grammar,kind:'grammar'});delete notes.get(authored.grammar.key).key;notes.get(authored.grammar.key).key=authored.grammar.key;
  }
  function resolve(id,seen=new Set()) {assert(!seen.has(id),'Redirect loop '+slug+'/'+id);if(!redirects.has(id))return id;seen.add(id);return resolve(redirects.get(id),seen);}
  const originalTasks=[...scenes.filter(s=>s.exercise&&!s.exercise.review),...removedCoreTasks];
  const byId=()=>new Map(scenes.map(s=>[s.id,s]));
  // Collect the old checks, then let every original complete reply play FIRST.
  for(const task of originalTasks){redirects.set(task.id,task.choices.find(c=>c.id===task.exercise.correct).target);}
  const snapshot=byId();
  function nextDecision(id,seen=new Set()){
   id=resolve(id);if(seen.has(id))return null;seen.add(id);const s=snapshot.get(id);if(!s)return null;if(s.layout==='choice')return s.id;
   for(const c of s.choices){const found=nextDecision(c.target,new Set(seen));if(found)return found;}return null;
  }
  for(const task of originalTasks){
   const key=task.exercise.skill,u=sceneOwners.get(task.id),note=notes.get(key);let fullNode=snapshot.get(resolve(task.id));
   if(lev==='a1'&&u.source<=5){const correct=task.choices.find(c=>c.id===task.exercise.correct);const candidates=scenes.filter(s=>s.id.startsWith('u'+u.source+'-dialogue-'));const match=candidates.find(s=>s.text.toLowerCase().includes(correct.label.toLowerCase()));if(match)fullNode=match;if(note.kind==='word'){task.text=u.source===1&&key.endsWith('v01.01')?'____, Artjom.':u.source===1&&key.endsWith('v01.14')?'____, ich bin Artjom.':u.source===1&&key.endsWith('v01.15')?'____, danke.':'____.';}task.caption='Выразите этот смысл: '+note.meaning;}
   practiceModels.set(task.id,{model:fullNode?.text??task.text.replaceAll('____',task.choices.find(c=>c.id===task.exercise.correct).label),translation:speech.get(fullNode?.id)?.translation??'Значение выражения: '+note.meaning});
   const decision=nextDecision(task.id)??'u'+u.source+'-decision';
   if(fullNode&&!fullNode.text.includes('____')&&['line','reading'].includes(fullNode.layout)){fullNode.introduces.push(key);notes.set(key,notes.get(key)??clone(allNotes.get(key)));}
   const list=practiceGroups.get(decision)??[];if(!list.some(t=>t.exercise.skill===key))list.push(task);practiceGroups.set(decision,list);
  }
  scenes=scenes.filter(s=>!s.exercise);
  for(const s of scenes)for(const c of s.choices)c.target=resolve(c.target);
  // Mark actual examples, including receptive vocabulary. Never count an answer option.
  for(const s of scenes)if(['line','reading'].includes(s.layout))for(const m of s.marks??[])s.introduces.push(m.note);
  // Some receptive words existed only in the old notes. Give them a visible,
  // explicitly educational context rather than silently counting the dictionary.
  for(const u of units){const decision=scenes.find(s=>s.id==='u'+u.source+'-decision');if(!decision)continue;const chain=[];
   for(const w of u.block?.words??[]){const key='de.'+lev+'.'+w.id.toLowerCase(),n=notes.get(key);if(!n||scenes.some(s=>s.introduces.includes(key)))continue;const id='read-'+u.source+'-'+w.id.toLowerCase().replace('.','-'),text=n.title+' — '+n.meaning+(n.example?'\n'+n.example:'');const s={id,layout:'reading',phase:'reading',text,caption:'Языковая заметка к сцене · для узнавания',resourceId:decision.resourceId,marks:[{text:n.title,note:key}],introduces:[key],learningOnly:true,choices:[]};scenes.push(s);chain.push(s);}
   if(chain.length){for(const s of scenes)if(!chain.includes(s))for(const c of s.choices)if(c.target===decision.id)c.target=chain[0].id;for(const[i,s]of chain.entries())s.choices=[{id:'next',label:'Далее',target:chain[i+1]?.id??decision.id,setFlags:{}}];}
  }
  const allSkills=[...new Set(originalTasks.map(s=>s.exercise.skill))];
  // New openings explicitly mark the current constructions and familiar words.
  if(lev==='a1')for(const u of units.filter(u=>u.source<=5))for(const s of scenes.filter(s=>s.id.startsWith('u'+u.source+'-dialogue-'))){
   for(const note of notes.values()){
    if(note.kind==='grammar'&&note.key===opening[u.source].grammar.key){const phrase=note.example.replace(/[.!?]$/,'');if(s.text.toLowerCase().includes(phrase.toLowerCase())){const i=s.text.toLowerCase().indexOf(phrase.toLowerCase()),text=s.text.slice(i,i+phrase.length);s.marks.push({text,note:note.key});s.introduces.push(note.key);}}
    if(note.kind==='word'){const title=note.title.split(',')[0];if(title.length>1){const rx=new RegExp('(^|[^\\p{L}])('+title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')(?=$|[^\\p{L}])','iu'),m=s.text.match(rx);if(m){s.marks.push({text:m[2],note:note.key});s.introduces.push(note.key);}}}
   }
  }
  // A rehearsal and a later retrieval have separate roles. All branches receive their own models.
  for(const [decision,tasks]of practiceGroups){
   const target=scenes.find(s=>s.id===decision);if(!target)continue;
   const chain=[],fresh=tasks.filter(t=>!seenWords[route].has(t.exercise.skill)&&!seenGrammar[route].has(t.exercise.skill));
   for(const [i,t]of tasks.entries()){
    const key=t.exercise.skill,note=notes.get(key),answer=t.choices.find(c=>c.id===t.exercise.correct).label;
    const modelNode=snapshot.get(resolve(t.id)),model=lev==='a1'&&sceneOwners.get(t.id).source<=5?t.text.replaceAll('____',answer):modelNode?.text.includes('____')?undefined:modelNode?.text;
    const full=practiceModels.get(t.id)?.model??model??t.text.replaceAll('____',answer),base='learn-'+t.id,context=sceneOwners.get(t.id);
    const translated=practiceModels.get(t.id)?.translation??speech.get(modelNode?.id)?.translation??'Значение выражения: '+note.meaning;
    const explain=note.kind==='grammar'?note.meaning:'«'+note.title+'» — '+note.meaning+'. Сначала прочитайте фразу целиком и сопоставьте слово с ситуацией.';
    const exempl={id:base+'-example',layout:'reading',phase:'grammar',text:full,caption:note.kind==='grammar'?'Разберём конструкцию перед самостоятельным ответом':'Пример перед самостоятельным ответом',resourceId:t.resourceId,marks:[{text:full.slice(0,Math.min(full.length,180)),note:key}],introduces:[key],learningOnly:true,choices:[]};
    // This compulsory support also covers a path where the dialogue example was optional.
    scenes.push(exempl);chain.push(exempl);
    speech.set(exempl.id,{translation:translated});
    if(fresh.includes(t)){
     const options=[note.meaning,...[...notes.values()].filter(n=>n.key!==key&&n.kind===note.kind&&n.meaning!==note.meaning).map(n=>n.meaning)].filter((v,i,a)=>a.indexOf(v)===i).slice(0,3);while(options.length<3)options.push(options.length===1?'Другое значение':'Здесь нет такого значения');
     const rehearsal={id:base+'-together',layout:'task',phase:'practice',text:note.kind==='grammar'?'Сопоставьте образец и правило. Какое объяснение подходит?':'Что означает «'+note.title+'» в этом примере?',resourceId:t.resourceId,marks:[],introduces:[],learningOnly:true,objectiveIds:[key],support:{model:full,translation:translated,explanation:explain},exercise:{skill:key,correct:'model',feedback:explain,review:false,mode:'supported',requires:[]},choices:options.map((label,j)=>({id:j===0?'model':'other-'+j,label:label.slice(0,300),target:j===0?'':base+'-together',setFlags:{}}))};
     if(note.kind==='grammar'){rehearsal.text=t.text;rehearsal.support.model=full;rehearsal.choices=t.choices.map(c=>({...c,id:c.id===t.exercise.correct?'model':c.id,target:c.id===t.exercise.correct?'':rehearsal.id,setFlags:{}}));}
     scenes.push(rehearsal);chain.push(rehearsal);
    }
   }
   // Retrieval follows the entire set of examples and rehearsals, not the first sight of a word.
   for(const t of tasks){const key=t.exercise.skill,note=notes.get(key),n=clone(t);n.id='recall-'+t.id;n.marks=[];n.support={model:practiceModels.get(t.id)?.model??t.text.replaceAll('____',t.choices.find(c=>c.id===t.exercise.correct).label),translation:practiceModels.get(t.id)?.translation??note.meaning,explanation:note.meaning};n.exercise={...n.exercise,mode:'recall',requires:[key]};n.introduces=[];n.learningOnly=true;n.caption=(lev==='a1'&&sceneOwners.get(t.id).source<=5?t.caption:note.kind==='grammar'?'Выберите форму по смыслу знакомой реплики':'Продолжите реплику знакомым словом');for(const c of n.choices)c.target=c.id===n.exercise.correct?'':n.id;scenes.push(n);chain.push(n);}
   if(chain.length){for(const s of scenes)if(!chain.includes(s))for(const c of s.choices)if(c.target===decision)c.target=chain[0].id;for(const [i,n]of chain.entries())if(n.exercise)n.choices.find(c=>c.id===n.exercise.correct).target=chain[i+1]?.id??decision;else n.choices=[{id:'next',label:'Далее',target:chain[i+1]?.id??decision,setFlags:{}}];}
  }
  for(const s of scenes){s.introduces=[...new Set(s.introduces??[])];if(s.layout==='arrival'&&s.id!==(first.firstScene==='arrival'?'u'+first.source+'-arrival':first.firstScene))s.layout='reading';}
  const finalSource=last.source,body=last.block,phoneActor=(lev==='b1'&&finalSource>=149?'lena':[...characters.values()].find(c=>c.name===body?.contact)?.id)??last.p.lesson.contact;
  const phoneSource=body?.opening??last.p.lesson.openings?.[0]??'Hallo.';
  const authored=lev==='a1'&&number<=5?opening[finalSource]?.phone:undefined;
  const phone=authoredPhones[slug];
  const roleId=authored?number===5?'sofia':'lena':phone?.contact??phoneActor;
  if(!characters.has(roleId)){const actor=[...packages.values()].flatMap(p=>p.characters).find(c=>c.id===roleId);assert(actor,slug+' phone actor '+roleId);characters.set(roleId,{...clone(actor),knownFacts:[]});}
  const openings=phone?.openings??(authored?[authored.opening,authored.opening]:[phoneSource,phoneSource]);
  if(![...notes.values()].some(n=>n.kind==='grammar')){
   const key=[...seenGrammar[route]].at(-1),note=allNotes.get(key),bank=Array.isArray(originalBank)?originalBank:originalBank[route],template=bank.find(t=>t.skill===key);
   assert(note&&template,slug+' needs a contextual grammar review');notes.set(key,clone(note));
   const model=note.example??template.prompt.replaceAll('____',template.answer),exampleId='grammar-revisit-example',taskId='grammar-revisit';
   for(const s of scenes)for(const c of s.choices)if(c.target==='gate')c.target=exampleId;
   scenes.push({id:exampleId,layout:'reading',phase:'grammar',text:model,resourceId:scenes[0].resourceId,caption:'Вспомним знакомую конструкцию',marks:[{text:model,note:key}],introduces:[key],learningOnly:true,choices:[{id:'next',label:'Далее',target:taskId,setFlags:{}}]},
    {id:taskId,layout:'task',phase:'grammar',text:template.prompt,resourceId:scenes[0].resourceId,marks:[],introduces:[],learningOnly:true,objectiveIds:[key],support:{model,translation:note.meaning,explanation:note.meaning},exercise:{skill:key,correct:'correct',feedback:template.feedback,review:false,mode:'recall',requires:[key]},choices:[template.answer,...template.wrong].map((label,i)=>({id:i===0?'correct':'other-'+i,label,target:i===0?'gate':taskId,setFlags:{}}))});
  }
  const relevantGrammar=[...notes.values()].filter(n=>n.kind==='grammar');
  const articles=relevantGrammar.map(n=>{const g=clone(oldGuide.grammar.find(g=>g.key===n.key));assert(g,'Grammar '+n.key);if(lev==='a1'&&number<=5){g.title=n.title;g.overview=n.meaning;g.sections.unshift({title:'В этом разговоре',paragraphs:[n.meaning],examples:[{en:n.example,ru:'Сопоставьте смысл фразы с коротким пояснением выше.'}]});}return g;});
  const context=authored?.context??phone?.context??last.p.lesson.phoneContext;
  const l={...clone(last.p.lesson),notes:[...notes.values()],contact:roleId,openings,phoneContext:context,decisionFlag:'de.'+lev+'.choice-'+finalSource,carryFlags:[...new Set(units.flatMap(u=>u.p.lesson.carryFlags??[]))],exportFlags:[...new Set(units.flatMap(u=>u.p.lesson.exportFlags??[]))],initialFlags:{...(first.p.lesson.initialFlags??{}),'story.route-f':alternate},settingVariants:clone(first.p.lesson.settingVariants??[]),phoneVariants:[],phoneMode:'live',assumedSkills:[],grammarGuides:articles,phoneSupport:{mode:lev==='a1'&&number<=5?'guided':'free',openingTranslation:phone?.translations??(authored?[authored.translation,authored.translation]:['','']),replies:(authored?.replies??phone?.replies??[]).map(r=>Array.isArray(r)?{text:r[0],translation:r[1]}:r),patterns:authored?.patterns??phone?.patterns??relevantGrammar.flatMap(n=>n.example?[n.example]:[])}};
  l.presentation={...l.presentation,duration:'10–15 минут'};
  if(last.p.schemaVersion>=5){
   if(lev==='b1'&&finalSource>=149){l.phoneVariants=clone(last.p.lesson.phoneVariants).filter(v=>v.mode==='history');if(finalSource>=169){l.phoneMode=last.p.lesson.phoneMode;l.phoneHistory=last.p.lesson.phoneHistory;}}
   if(lev==='a2'&&finalSource===140)l.phoneVariants=clone(last.p.lesson.phoneVariants);
  }
  if(l.phoneMode==='history')l.presentation.duration='5–8 минут · эпилог';
  const backdrop=scenes.find(s=>s.layout!=='branch')?.resourceId??scenes[0].resourceId;
  scenes.push({id:'gate',layout:'gate',phase:'phone',text:'Подготовка к разговору',resourceId:backdrop,marks:[],introduces:[],learningOnly:false,choices:[{id:'next',label:'Далее',target:'phone',setFlags:{}}]}, {id:'phone',layout:'phone',phase:'phone',text:context,resourceId:backdrop,speakerId:roleId,marks:[],introduces:[],learningOnly:false,choices:[{id:'finish',label:'Завершить урок',target:finalSource===(lev==='a1'?110:lev==='a2'?140:170)?last.p.scenes.find(s=>s.id==='phone').choices[0].target:'end',setFlags:{}}]}, {id:'end',layout:'end',phase:'end',text:finalSource===(lev==='a1'?110:lev==='a2'?140:170)?'История завершена.':'Вы завершили занятие.',resourceId:backdrop,marks:[],introduces:[],learningOnly:false,terminal:true,choices:[]});
  // Normalize first-source aliases and discard unreachable legacy scaffolding.
  for(const s of scenes)for(const c of s.choices)c.target=resolve(c.target);
  const entry=resolve(first.firstScene==='arrival'?'u'+first.source+'-arrival':first.firstScene),index=new Map(scenes.map(s=>[s.id,s])),reachable=new Set();
  function walk(id){if(reachable.has(id))return;reachable.add(id);const s=index.get(id);assert(s,slug+' missing '+id);for(const c of s.choices)walk(c.target);}walk(entry);
  // The gate is consumed by the engine before its explicit phone edge.
  scenes=scenes.filter(s=>reachable.has(s.id));assert(scenes.some(s=>s.id==='gate'),slug+' gate');
  const objectives=new Map(units.flatMap(u=>u.p.learningObjectives).map(o=>[o.id,o]));for(const n of notes.values())if(!objectives.has(n.key))objectives.set(n.key,{id:n.key,description:n.title+' — '+n.meaning.slice(0,350)});
  for(const s of scenes.filter(s=>s.layout==='choice'))for(const c of s.choices){
   if(phone?.choices?.[s.id+'/'+c.id])c.translation=phone.choices[s.id+'/'+c.id];
   const immediate=c.journalEntry?.split(/[.;]/)[0];
   if(!(lev==='a1'&&number<=5)&&immediate&&/^(?:Артём|Михаил|Он|Она|Они|Игрок)\b/.test(immediate)&&/(?:просит|решает|выбирает|отказывается|остаётся|остается|передаёт|передает|показывает|записывает|помогает|идёт|идет|слушает|принимает|сохраняет|даёт|дает|проверяет|объясняет|уточняет|оставляет|читает|берёт|берет|говорит|пишет|переспрашивает)/.test(immediate)&&!/позже|позднее|в финале|впоследствии|сможет|будет|узнает/.test(immediate))c.translation=immediate+'.';
  }
  const p={schemaVersion:6,manifest:{...clone(first.p.manifest),id:'langplot.de.'+lev+'.'+slug,version:edition.version,title:authored&&units.length===1?opening[finalSource].title:editedTitles.get(String(nums[0])+(alternate?'b':''))??first.block.title,description:'Новая учебная редакция · урок '+number},entrySceneId:entry,characters:[...characters.values()],learningObjectives:[...objectives.values()],resources:[],scenes,lesson:l};
  for(const u of units)for(const old of u.nodes){const renamed=old.id==='arrival'?'u'+u.source+'-arrival':old.id,id=resolve(renamed),node=scenes.find(s=>s.id===id);if(node)sceneRelocations.set(u.p.manifest.id+'\0'+old.id,{packageId:p.manifest.id,sceneId:id,text:node.text});}
  for(const s of scenes){
   const b=speech.get(s.id);if(!b||s.layout!=='line')continue;
   const speaker=b.speaker??s.speakerId,text=s.text,emotion=b.emotion??'neutral',key=createHash('sha256').update(speaker+'\0'+text+(emotion==='neutral'?'':'\0'+emotion)).digest('hex').slice(0,24),clip=voiceManifest.clips[key];
   if(clip&&clip.text===text&&clip.speaker===speaker){const id='voice-'+key;s.voiceId=id;resources.set(id,{id,path:clip.path,mediaType:'audio'});}else delete s.voiceId;
   bindings.push({slug,sceneId:s.id,speaker,text,emotion,key});
  }
  const used=new Set(scenes.flatMap(s=>[s.resourceId,s.portraitId,s.voiceId,s.cueId]).filter(Boolean));if(l.ambienceId)used.add(l.ambienceId);for(const v of l.settingVariants)used.add(v.resourceId);p.resources=[...resources.values()].filter(r=>used.has(r.id));
  for(const s of scenes){const b=speech.get(s.id);if(b?.translation&&['line','reading'].includes(s.layout))support.lines.push({packageId:p.manifest.id,sceneId:s.id,source:s.text,translation:b.translation});for(const u of units)if(u.nodes.some(old=>old.id===s.id||(old.id==='arrival'&&s.id==='u'+u.source+'-arrival'))){sceneRelocations.set(u.p.manifest.id+'\0'+(s.id==='u'+u.source+'-arrival'&&u.firstScene==='arrival'?'arrival':s.id),{packageId:p.manifest.id,sceneId:s.id,text:s.text});}}
  const tasks=scenes.filter(s=>s.exercise&&s.exercise.mode==='recall'),bank=Array.isArray(originalBank)?originalBank:originalBank[route];l.reviewTemplates=[...new Map([...bank.filter(t=>notes.has(t.skill)).map(t=>[t.skill,clone(t)]),...tasks.map(s=>[s.exercise.skill,{skill:s.exercise.skill,prompt:s.text.includes('____')?s.text:s.text+'\n____',answer:s.choices.find(c=>c.id===s.exercise.correct).label,wrong:s.choices.filter(c=>c.id!==s.exercise.correct).map(c=>c.label).concat(['Другой вариант','Проверьте контекст']).slice(0,2),feedback:s.exercise.feedback,caption:'Повторение знакомой реплики'}])]).values()];
  for(const t of l.reviewTemplates)if(!t.prompt.includes('____'))t.prompt+='\n«'+notes.get(t.skill).title+'» означает: ____.';
  const freshV=allSkills.filter(k=>k.includes('.v')&&!seenWords[route].has(k)),freshG=allSkills.filter(k=>k.includes('.g')&&!seenGrammar[route].has(k));
  allSkills.forEach(k=>(k.includes('.v')?seenWords[route]:seenGrammar[route]).add(k));if(!alternate&&!routeNumbers.has(nums[0])){for(const k of allSkills)(k.includes('.v')?seenWords.F:seenGrammar.F).add(k);}
  curriculum.push({slug,number,route,sources:nums,newVocabulary:freshV,newGrammar:freshG,allSkills,phoneContact:roleId,phoneContext:context});
  guide.lessons[slug]={grammarKeys:relevantGrammar.map(n=>n.key),vocabulary:[...new Set(units.map(u=>u.block?.topic).filter(Boolean))]};
  if(!alternate){if(!catalog.sections.length||catalog.sections.at(-1).title!==(oldCatalog.sections.find(s=>s.lessons.some(l=>l.slug===first.slug||l.routes?.some(r=>r.slug===first.slug)))?.title??'История'))catalog.sections.push({title:oldCatalog.sections.find(s=>s.lessons.some(l=>l.slug===first.slug||l.routes?.some(r=>r.slug===first.slug)))?.title??'История',lessons:[]});catalog.sections.at(-1).lessons.push({number,slug});}else catalog.sections.at(-1).lessons.at(-1).routes=[{route:'D',slug:slug.slice(0,-1)},{route:'F',slug}];
  atlas.chapters.push({packageId:p.manifest.id,goal:authored?.context??'Продолжить расследование и самостоятельно применить знакомые фразы.',recap:'События этой главы и личное решение сохранены в журнале.',sources:[{packageId:p.manifest.id,sceneId:entry,text:scenes.find(s=>s.id===entry).text}]});
  if(edition.published&&fs.existsSync('content/lessons/'+slug+'.json'))assert(JSON.stringify(read('content/lessons/'+slug+'.json'))===JSON.stringify(p),'Immutable '+slug);
  write('content/lessons/'+slug+'.json',p);metrics.push({slug,sources:nums,newWords:freshV.length,newGrammar:freshG.length,lines:scenes.filter(s=>s.layout==='line').length,supported:scenes.filter(s=>s.exercise?.mode==='supported').length,recall:tasks.length,missingVoices:scenes.filter(s=>s.layout==='line'&&!s.voiceId).length});
 }
 // Rebind existing discoveries to exact retained sources in the new edition.
 for(const d of originalAtlas.discoveries){const refs=d.sources.map(s=>sceneRelocations.get(s.packageId+'\0'+s.sceneId)).filter(Boolean);if(refs.length)atlas.discoveries.push({...clone(d),sources:refs});}
 const discoveryIds=new Set(atlas.discoveries.map(d=>d.id));for(const d of atlas.discoveries)d.resolves=d.resolves.filter(id=>discoveryIds.has(id));
 const guidesByKey=new Map(guide.grammar.map(g=>[g.key,g]));if(lev==='a1')for(const a of Object.values(opening)){const n=a.grammar,g=guidesByKey.get(n.key);g.title=n.title;g.overview=n.meaning;}
 const coursesRoot='content/courses/'+prefix+'-';
 write(coursesRoot+'catalog.json',catalog);write(coursesRoot+'study-guide.json',guide);write(coursesRoot+'language-support.json',support);write(coursesRoot+'story.json',atlas);write(coursesRoot+'review.json',originalBank);write(coursesRoot+'voices.json',read('content/courses/de-'+lev+'-v2-voices.json'));
 write(out+'source-map.json',sourceMap);write(out+'curriculum.json',curriculum);write(out+'speech-bindings.json',bindings);write(out+'metrics.json',metrics);write(out+'groups.json',groups);
 console.log(JSON.stringify({level:lev,lessons:groups.length,packages:metrics.length,newVoices:metrics.reduce((n,m)=>n+m.missingVoices,0),maxNewWords:Math.max(...metrics.map(m=>m.newWords)),maxGrammar:Math.max(...metrics.map(m=>m.newGrammar)),discoveries:atlas.discoveries.length,oldDiscoveries:originalAtlas.discoveries.length}));
}
