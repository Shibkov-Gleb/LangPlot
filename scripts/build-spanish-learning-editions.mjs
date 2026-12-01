/** Spanish V7: contextual dialogue, teach before recall, authored phone goals. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {characterDescriptions} from './spanish-presentation.mjs';
import {spanishGrammarMarks} from './spanish-grammar-marks.mjs';
import {applyPublishedAssessments} from './final-assessment-overlay.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),clone=structuredClone;
const write=(p,v)=>{fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const levels=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
const through=Number(process.argv.find(a=>a.startsWith('--through='))?.slice(10)??Infinity);
const draftPhones=process.argv.includes('--draft-phones');
const norm=t=>t.normalize('NFKC').toLocaleLowerCase('es').replace(/[.!?¿¡]+$/g,'').trim();
const modelTranslations=new Map(read('content/editorial/spanish-grammar-model-translations.json').map(r=>[r.text,r.translation]));
const assets=fs.existsSync('content/editorial/spanish-art-index.json')?read('content/editorial/spanish-art-index.json'):[];
const art=id=>assets.find(a=>a.id===id)?.path??({treasury:'assets/spanish/treasury.webp','cadiz-port':'assets/spanish/cargo.webp',vault:'assets/spanish/treasury.webp',archive:'assets/spanish-v2/lima-archive.webp',transfer:'assets/spanish/seville.webp'}[id]);
const backdrop=(lev,u)=>{
 const text=u.block.title+' '+u.block.stage;
 const opening=u.block.stage.split(/[.!?]/)[0];
 if(/больниц|клиник|приём.*врач|медицинск.*кабинет/i.test(opening))return art('clinic');
 if(/кухн|готовят ужин|режут овощ/i.test(opening))return art('base-kitchen');
 if(lev==='a1')return u.number<=3?art('airport'):u.number<=5?art('transfer'):/puert|порт|причал|барж|судн|корабл/i.test(text)?art('cadiz-port'):/хранилищ|подзем|тоннел|туннел|печать/i.test(text)?art('vault'):/мастерск|реставрац|ремонт/i.test(text)?art('workshop'):/комнат|кроват|столешниц|шкаф|письменн/i.test(text)?art('pension-room'):art('seville-courtyard');
 if(lev==='a2')return /гостиниц|отел|внутренн.*двор|кафе|завтрак|стол.*ужин/i.test(opening)?art('veracruz-courtyard'):/кабинет|зеркал|отражен|галере/i.test(text)?art('cabinet'):/архив|читальн/i.test(text)?art('veracruz-archive'):/подзем|тоннел|туннел|хранилищ/i.test(text)?art('vault'):art('veracruz-port');
 return /мост|троп|настил|горн.*дорог|склон|обрыв/i.test(opening)?art('mountain-passage'):/архив|экран/i.test(opening)?art('lima-archive'):/подзем|источник|хранилищ|камера|печать/i.test(opening)?art('vault'):art('lima-courtyard');
};
function flowFor(p,slug){return{id:slug+'-phone',version:'1.0.0',goal:p.goal,entry:'start',nodes:[{id:'start',replies:p.answers.slice(0,4).map((a,i)=>({id:'answer-'+i,text:a.text,translation:a.translation,intent:'answer-goal-'+i,response:[{text:a.response,translation:a.responseTranslation}],next:'done',completes:true,evidenceAny:[]}))},{id:'done',replies:[{id:'goodbye',text:p.closing??'Hasta luego.',translation:p.closingTranslation??'До скорого.',intent:'goodbye',response:[{text:p.closing??'Hasta luego.',translation:p.closingTranslation??'До скорого.'}],next:'done',completes:true,evidenceAny:[]}]}]};}
function cleanStage(t){return t?.replace(/Первое действие игрока[^.]*\./g,'').replace(/объяснение произношения открывается после ответа\./g,'').replace(/Учебные карточки[^.]*\./g,'').trim();}
for(const lev of levels){
 const prefix='es-'+lev+'-v2',dir='content/editorial/'+prefix+'/',edition=read(dir+'edition.json'),src=read(dir+'source.json'),units=read(dir+'units.json'),groups=read(dir+(fs.existsSync(dir+'play-groups.json')?'play-groups.json':'groups.json'));
 const authoredUnits=new Map(),authoredPhones=new Map();
 for(const file of fs.readdirSync(dir+'dialogue-drafts').filter(f=>f.endsWith('.json'))){const d=read(dir+'dialogue-drafts/'+file);for(const u of d.units)authoredUnits.set(String(u.source),u);if(d.phone)authoredPhones.set(String(d.units.at(-1).source),d.phone);}
 if(fs.existsSync(dir+'phones.json'))for(const[k,p]of Object.entries(read(dir+'phones.json')))authoredPhones.set(k,p);
 const oldStudy=read('content/courses/es-'+lev+'-study-guide.json'),oldAtlas=read('content/courses/es-'+lev+'-story.json'),oldSupport=read('content/courses/es-'+lev+'-language-support.json');
 const translations=new Map(oldSupport.lines.map(l=>[l.packageId+'\0'+l.sceneId,l.translation]));
 const fullGrammar=fs.readdirSync(dir+'grammar-drafts').filter(f=>f.endsWith('.json')).flatMap(f=>read(dir+'grammar-drafts/'+f).articles);
 for(const g of fullGrammar)for(const s of g.sections)if(s.table)s.table.rows=s.table.rows.map(row=>row.map(cell=>String(cell??'').trim()||'—'));
 assert.equal(fullGrammar.length,src.grammar.length,'Incomplete grammar '+lev);
 const overrides={...(fs.existsSync(dir+'opening.json')?read(dir+'opening.json'):{}),...(fs.existsSync(dir+'scene-overrides.json')?read(dir+'scene-overrides.json'):{})};
 const guide={version:1,grammar:fullGrammar,lessons:{}},language={schemaVersion:1,language:'es',level:lev.toUpperCase(),lines:[],vocabulary:[]},catalog={language:'es',level:lev.toUpperCase(),title:oldAtlas.title,edition:edition.id,prologue:true,sections:[]};
 const atlas={...clone(oldAtlas),chapters:[],discoveries:[]},allActors=new Map(),allNotes=new Map(),oldPackages=new Map(),relocations=new Map(),speech=[],curriculum=[],metrics=[],warnings=[];
 for(const u of units){u.p=read('content/lessons/'+u.slug+'.json');oldPackages.set(u.slug,u.p);for(const a of u.p.characters)allActors.set(a.id,a);for(const n of u.p.lesson.notes)allNotes.set(n.key,n);}
 const voiceProfiles=read('content/courses/es-'+lev+'-voices.json'),voiceManifest=read('apps/web/public/assets/voices/es-'+lev+'-gemini/manifest.json');
 if(fs.existsSync(dir+'voice-overrides.json'))Object.assign(voiceProfiles.voices,read(dir+'voice-overrides.json'));
 write('content/courses/'+prefix+'-voices.json',voiceProfiles);
 const seen={D:new Set(),F:new Set()};
 for(const[gi,nums]of groups.slice(0,through).entries())for(const route of units.some(u=>u.number===nums[0]&&u.route==='F')?['D','F']:['D']){
  const number=gi+1,slug=prefix+'-'+String(number).padStart(3,'0')+(route==='F'?'b':''),sourceKey=n=>String(n)+(route==='F'&&units.some(u=>u.number===n&&u.route==='F')?'b':'');
  const draft={units:nums.map(n=>authoredUnits.get(sourceKey(n))),phone:authoredPhones.get(sourceKey(nums.at(-1)))};
  const us=nums.map(n=>units.find(u=>u.number===n&&u.route===route)??units.find(u=>u.number===n&&u.route==='D')),first=us[0],last=us.at(-1),packageId='langplot.es.'+lev+'.'+slug;
  const scenes=[],resources=new Map(),characters=new Map(),notes=new Map(),redirect=new Map(),localSpeech=new Map(),lineTr=new Map(),practice=[],covered=new Set(),unitStarts=new Map(),unitEnds=new Map();
  const rename=(u,id)=>'u'+u.number+'-'+id;
  const backgroundFor=new Map();
  for(const u of us){
   for(const r of u.p.resources)resources.set(r.id,clone(r));for(const a of u.p.characters)characters.set(a.id,{...clone(a),knownFacts:[]});for(const n of u.p.lesson.notes)notes.set(n.key,clone(n));
   const path=backdrop(lev,u),bg=path?'setting-'+u.number:u.p.scenes.find(s=>s.resourceId)?.resourceId;backgroundFor.set(u.number,bg);if(path)resources.set(bg,{id:bg,path,mediaType:'image'});
   const key=String(u.number)+(u.route==='F'?'b':''),authored=overrides[key]??draft.units.find(x=>String(x.source)===key);assert(authored,'Missing unit '+key);assert(authored.lines.length>=(u.block.words.length?6:4),'Tiny dialogue '+slug+'/'+key);
   const core=u.p.scenes.filter(s=>/^line-\d+$/.test(s.id)).sort((a,b)=>Number(a.id.slice(5))-Number(b.id.slice(5)));assert(core.length,'No source dialogue '+u.slug);
   const originCore=new Set(core.map(s=>s.id));
   const removals=new Set(u.p.scenes.filter(s=>s.exercise||/^(word-\d+|model-\d+|meaning|production)$/.test(s.id)||(s.id==='meaning-check'&&(!/[а-яё]/i.test(s.text)||lev==='a1'&&[2,6].includes(u.number)))).map(s=>s.id));
   for(const original of u.p.scenes){
    const id=rename(u,original.id);
    if(['gate','phone','end'].includes(original.layout)){redirect.set(id,us[us.indexOf(u)+1]?rename(us[us.indexOf(u)+1],us[us.indexOf(u)+1].p.entrySceneId):original.layout==='end'?'end':'gate');continue;}
    if(originCore.has(original.id))continue;
    if(removals.has(original.id)){const edge=original.exercise?original.choices.find(c=>c.id===original.exercise.correct):original.choices[0];redirect.set(id,edge?rename(u,edge.target):'gate');continue;}
    const s={...clone(original),id,resourceId:bg,introduces:[],learningOnly:false,choices:original.choices.map(c=>({...clone(c),id:rename(u,c.id),target:rename(u,c.target)})),location:u.p.lesson.presentation.location,time:u.p.lesson.presentation.time};
    if(lev==='a1'&&u.number===1&&original.id==='greeting-0'){s.text='Mucho gusto, Nikita.';s.marks=[{text:'Mucho gusto',note:'es.a1.v01.22'}];}if(lev==='a1'&&u.number===1&&original.id==='greeting-1'){s.text='De nada, Nikita.';s.marks=[{text:'De nada',note:'es.a1.v01.11'}];}delete s.voiceId;delete s.portraitId;s.marks=s.marks??[];if(s.layout==='arrival'){s.text=cleanStage(authored.stage??s.text);if(u!==first)s.layout='reading';}
    if(original.id==='artifact'&&authored.artifact){s.layout='reading';s.text=authored.artifact.text;s.caption=authored.artifact.caption;}
    if(s.caption)s.caption=cleanStage(s.caption);scenes.push(s);const tr=(lev==='a1'&&u.number===1&&original.id==='greeting-0'?'Очень приятно, Никита.':lev==='a1'&&u.number===1&&original.id==='greeting-1'?'Не за что, Никита.':undefined)??(original.id==='artifact'?authored.artifact?.translation:undefined)??translations.get(u.p.manifest.id+'\0'+original.id)??[...notes.values()].find(n=>norm(n.title)===norm(s.text))?.meaning;if(tr)lineTr.set(id,tr);if(s.layout==='line')localSpeech.set(id,{speaker:s.speakerId??'reader',text:s.text,translation:tr,emotion:'neutral'});
   }
   // Keep every original incoming/outgoing branch; replacement lines are not a new plot graph.
   const segments=core.map(()=>[]);authored.lines.forEach((line,i)=>segments[Math.min(i,core.length-1)].push({...line,index:i}));
   for(const[i,original]of core.entries()){
    const segment=segments[i];assert(segment.length,'Incomplete dialogue '+key);
    for(const[j,a]of segment.entries()){
     const id=j===0?rename(u,original.id):rename(u,'expanded-'+a.index),next=segment[j+1]?rename(u,'expanded-'+segment[j+1].index):rename(u,original.choices[0].target);
     const speaker=allActors.has(a.speaker)?a.speaker:original.speakerId;assert(speaker&&allActors.has(speaker),'Unknown speaker '+a.speaker+' in '+slug);
     characters.set(speaker,{...clone(allActors.get(speaker)),knownFacts:[]});
     const journal=/учебный журнал/i.test(allActors.get(speaker).name);
     const s={id,layout:journal?'reading':'line',phase:'dialogue',text:a.text,...(journal?{}:{speakerId:speaker}),resourceId:bg,marks:[],introduces:[],learningOnly:false,choices:[{id:'next',label:'Далее',target:next,setFlags:{}}],location:u.p.lesson.presentation.location,time:u.p.lesson.presentation.time,...(a.caption?{caption:a.caption}:{})};
     for(const ctx of authored.contexts??[])if(ctx.line===a.index){if(!notes.has(ctx.key)&&allNotes.has(ctx.key))notes.set(ctx.key,clone(allNotes.get(ctx.key)));const note=notes.get(ctx.key);assert(note?.kind==='word','Unexpected context '+ctx.key);let surface=ctx.surface;if(!s.text.includes(surface)){const at=norm(s.text).indexOf(norm(surface));if(at>=0)surface=s.text.slice(at,at+surface.length);}
      assert(s.text.includes(surface),'Context surface missing '+slug+'/'+ctx.key);s.marks.push({text:surface,note:ctx.key});s.introduces.push(ctx.key);covered.add(ctx.key);note.example=s.text;
      practice.push({u,key:ctx.key,model:s.text,translation:a.translation,surface,meaning:ctx.translation??note.meaning,grammar:false,speaker});
     }
     const grammarKey='es.'+lev+'.'+u.block.grammar.id.toLowerCase();
     // A homograph can have a different meaning elsewhere (recuerdo: noun/verb).
     // Single words keep their authored context; exact phrases may be marked again.
     for(const ctx of (authored.contexts??[]).filter(c=>c.surface.includes(' '))){const token=ctx.surface.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),pattern=new RegExp('(?<![\\p{L}\\p{N}])'+token+'(?![\\p{L}\\p{N}])','giu');for(const match of s.text.matchAll(pattern))s.marks.push({text:match[0],note:ctx.key});}
     if(notes.has('es.a1.v01.21')){const note=notes.get('es.a1.v01.21');note.title='me llamo…';note.meaning='меня зовут…';for(const m of s.text.matchAll(/Me llamo [\p{L}-]+/giu))s.marks.push({text:m[0],note:note.key});}
     s.marks=[...new Map(s.marks.map(m=>[m.note+'\0'+m.text,m])).values()];
     s.marks.push(...spanishGrammarMarks(s.text,lev,grammarKey));s.introduces.push(...s.marks.filter(m=>m.note===grammarKey).map(m=>m.note));
     if(authored.grammar?.line===a.index&&s.text.includes(authored.grammar.surface)){s.marks.push({text:authored.grammar.surface,note:grammarKey});s.introduces.push(grammarKey);}
     scenes.push(s);lineTr.set(id,a.translation);localSpeech.set(id,{speaker,text:s.text,translation:a.translation,emotion:'neutral'});
    }
   }
   // The first choice must follow complete examples of both introductions.
   if(lev==='a1'&&u.number===1){const action=scenes.find(s=>s.id===rename(u,'first-action'));if(action){for(const s of scenes.filter(s=>s.id!==action.id))for(const c of s.choices)if(c.target===action.id)c.target=rename(u,core[1].id);const tail=scenes.find(s=>s.id===rename(u,'expanded-'+(authored.lines.length-1)));tail.choices[0].target=action.id;for(const s of scenes.filter(s=>/^u1-greeting-/.test(s.id)))s.choices[0].target=rename(u,'artifact');}}
   for(const note of u.p.lesson.notes.filter(n=>n.kind==='word'))assert((authored.contexts??[]).some(c=>c.key===note.key)||seen[route].has(note.key)||covered.has(note.key),'Unintroduced word '+slug+'/'+note.key);
   const gt=u.p.scenes.find(s=>s.exercise&&!s.exercise.review&&s.exercise.skill==='es.'+lev+'.'+u.block.grammar.id.toLowerCase());
   if(gt){const correct=gt.choices.find(c=>c.id===gt.exercise.correct),model=gt.text.includes('____')?gt.text.replace('____',correct.label):u.block.grammar.models[0];practice.push({u,key:gt.exercise.skill,model,translation:translations.get(u.p.manifest.id+'\0'+u.p.scenes.find(s=>s.text===model)?.id)??modelTranslations.get(model),surface:correct.label,meaning:u.block.grammar.explanation,grammar:true,original:gt});}
   unitStarts.set(u.number,rename(u,u.p.entrySceneId));unitEnds.set(u.number,rename(u,'artifact'));
  }
  function resolve(id,seen=new Set()){if(!redirect.has(id))return id;assert(!seen.has(id),'Redirect loop '+slug+'/'+id);seen.add(id);return resolve(redirect.get(id),seen);}
  // Practice after the complete scene, with contextual models kept in its support.
  const assessmentKey=item=>item.grammar?item.key+'-q'+createHash('sha256').update(item.original.text+'\0'+item.surface).digest('hex').slice(0,8):item.key;
  const inserted=[];const tested=new Set();let repeated=0,supportedWords=0;
  for(const u of us){
   const available=[...new Map(practice.filter(p=>p.u===u&&!tested.has(assessmentKey(p))).map(p=>[assessmentKey(p),p])).values()],repeat=available.filter(p=>seen[route].has(assessmentKey(p)));
   const repeats=repeat.slice(0,Math.max(0,2-repeated));repeated+=repeats.length;
   const items=available.filter(p=>!seen[route].has(assessmentKey(p))||repeats.includes(p));for(const p of items)tested.add(assessmentKey(p));
   const chain=[],recall=[];
   for(const item of items){
    const {model,translation,surface,meaning}=item,parentKey=item.key,key=assessmentKey(item);
    if(item.grammar&&!notes.has(key))notes.set(key,{...clone(notes.get(parentKey)),key,example:model});
    const note=notes.get(key),stem='practice-'+u.number+'-'+key.replaceAll('.','-'),bg=backgroundFor.get(u.number),fresh=!seen[route].has(key);
    let prompt,answers,answer;
    if(item.grammar){const gt=item.original;prompt=gt.text;answers=gt.choices.map(c=>c.label);answer=gt.choices.find(c=>c.id===gt.exercise.correct).label;
     // A narrow, complete explanation/model precedes the first supported answer.
     const full=model.includes('____')?model.replace('____',answer):model;
     const example={id:stem+'-example',layout:'reading',phase:'grammar',text:full,caption:cleanStage(u.block.grammar.explanation),resourceId:bg,marks:[{text:full.slice(0,180),note:parentKey}],introduces:[key,parentKey],learningOnly:true,choices:[]};chain.push(example);scenes.push(example);lineTr.set(example.id,translation);
    }else{const at=model.indexOf(surface);assert(at>=0,slug+' missing surface');prompt=model.slice(0,at)+'____'+model.slice(at+surface.length);answer=surface;answers=[surface,...practice.filter(p=>!p.grammar&&p.u.number<=u.number&&p.key!==key).map(p=>p.surface)].filter((x,i,a)=>a.findIndex(y=>norm(x)===norm(y))===i).slice(0,3);}
    if(answers.length<2)answers.push(norm(answer)==='hola'?'gracias':'hola');
    const base={layout:'task',phase:'practice',text:prompt,resourceId:bg,...(item.speaker?{speakerId:item.speaker}:{}),marks:[],introduces:[],learningOnly:true,objectiveIds:[key],support:{model,translation,explanation:meaning}};
    function task(mode){const id=stem+'-'+mode,choices=answers.map((label,i)=>({id:'option-'+i,label,target:id,setFlags:{}})).sort((a,b)=>createHash('sha256').update(id+a.id).digest('hex').localeCompare(createHash('sha256').update(id+b.id).digest('hex'))),correct='option-'+answers.indexOf(answer);return{...clone(base),id,caption:mode==='supported'?'Попробуйте с опорой на услышанную реплику':item.grammar?'Выберите форму по смыслу реплики':'Восстановите выражение: «'+meaning+'»',exercise:{skill:key,correct,feedback:meaning,review:false,mode,requires:mode==='recall'?[key]:[]},choices};}
    if(fresh&&(item.grammar||supportedWords<({a1:4,a2:3,b1:2}[lev]))){if(!item.grammar)supportedWords++;const s=task('supported');chain.push(s);scenes.push(s);}const r=task('recall');recall.push(r);scenes.push(r);
   }
   chain.push(...recall);if(!chain.length)continue;
   // Attach after the artifact, so choices before that source remain meaningful.
   const artifact=scenes.find(s=>s.id===rename(u,'artifact'));
   const anchor=artifact??scenes.filter(s=>s.id.startsWith('u'+u.number+'-')&&s.layout==='line').at(-1);assert(anchor,'No practice anchor '+slug);
   const target=resolve(anchor.choices[0].target);anchor.choices[0].target=chain[0].id;
   for(const[i,s]of chain.entries())s.choices=s.exercise?s.choices.map(c=>({...c,target:c.id===s.exercise.correct?chain[i+1]?.id??target:s.id})):[{id:'next',label:'Далее',target:chain[i+1]?.id??target,setFlags:{}}];
   inserted.push(...chain);
  }
  const raw=clone(last.p.lesson),readyPhone=overrides[String(last.number)]?.phone??draft.phone;
  if(!readyPhone&&draftPhones)warnings.push({slug,kind:'draft-phone-not-for-release'});
  const phone=readyPhone??(draftPhones?{contact:raw.contact,goal:'Редакторский черновик переписки',opening:'¿Qué hemos confirmado?',translation:'Что мы подтвердили?',answers:[{text:'Vamos a comprobarlo.',translation:'Давай проверим.',response:'De acuerdo.',responseTranslation:'Хорошо.'}],closing:'Hasta luego.',closingTranslation:'До скорого.'}:undefined);
  assert(phone?.answers?.length,'Missing phone '+slug);const contact=allActors.has(phone.contact)?phone.contact:raw.contact,mode=raw.phoneMode??'live';
  const lesson={...raw,notes:[...notes.values()],carryFlags:[...new Set(us.flatMap(u=>u.p.lesson.carryFlags??[]))],exportFlags:[...new Set(us.flatMap(u=>[u.p.lesson.decisionFlag,...(u.p.lesson.exportFlags??[])]).filter(Boolean))],initialFlags:{...(first.p.lesson.initialFlags??{}),'story.route-f':route==='F'},gate:'gate',phone:'phone',settingVariants:[],assumedSkills:[],grammarGuides:[...new Set(us.map(u=>'es.'+lev+'.'+u.block.grammar.id.toLowerCase()))].map(k=>clone(fullGrammar.find(g=>g.key===k))),phoneMode:mode,presentation:{...raw.presentation,duration:'10–15 минут',finishTitle:'Урок '+number+' завершён'},phoneContext:cleanStage(raw.phoneContext)+'\nЦель переписки: '+phone.goal,openings:[phone.opening,phone.opening],phoneOpeningTranslations:[{text:phone.opening,translation:phone.translation}],reply:phone.answers[0].response,phoneFlow:flowFor(phone,slug),phoneSupport:{mode:lev==='a1'&&number<=5?'guided':'free',openingTranslation:[phone.translation,phone.translation],replies:phone.answers.map(a=>({text:a.text,translation:a.translation})),patterns:[...new Set(phone.answers.map(a=>a.text).concat(us.flatMap(u=>(overrides[String(u.number)]??draft.units.find(x=>String(x.source)===String(u.number)+(u.route==='F'?'b':'')))?.lines.map(l=>l.text)??[])))].slice(0,20)},reviewTemplates:[]};
  if(lesson.phoneVariants?.length){
   // Do not erase conditional historical or living-contact states in the finale.
   lesson.phoneVariants=lesson.phoneVariants.map(v=>({...v,context:cleanStage(v.context)}));
   if(lev==='b1'&&last.number>=177)warnings.push({slug,kind:'conditional-phone-editorial',sources:nums});
  }
  if(lev==='b1'&&last.number>=177){
   const death={flag:'es.b1.death-confirmed',equals:true};
   const histories={
    178:{contact:'ines',ownerName:'Никита',label:'До закрытия источника · сохранённый разговор',messages:[{from:'contact',text:'La salida de las cajas no garantiza la salida de las personas.',translation:'Выход ящиков не гарантирует выход людей.'},{from:'player',text:'Primero comprobamos cómo saldrá cada persona.',translation:'Сначала проверим, как выйдет каждый человек.'}]},
    179:{contact:'denis',ownerName:'Инес',label:'После закрытия · запись разговора живых свидетелей',messages:[{from:'contact',text:'No quiero que el informe oculte lo que pasó.',translation:'Я не хочу, чтобы отчёт скрыл произошедшее.'},{from:'player',text:'La muerte de Nikita quedará en el informe. El origen del material sigue sin explicación.',translation:'Смерть Никиты будет указана в отчёте. Происхождение материала остаётся необъяснённым.'}]},
    180:{contact:'denis',ownerName:'Инес',label:'После экспедиции · сохранённый разговор',messages:[{from:'contact',text:'El archivo es anterior a la expedición. No es un mensaje nuevo de Nikita.',translation:'Архив создан до экспедиции. Это не новое сообщение Никиты.'},{from:'player',text:'Conservaremos el original. Todavía no sabemos de dónde salió.',translation:'Мы сохраним оригинал. Пока мы не знаем, откуда он взялся.'}]}
   };
   if(histories[last.number]){const {contact:historicalContact,...history}=histories[last.number];lesson.phoneVariants=[{when:death,contact:historicalContact,role:'Сохранённый разговор',context:'Архивная запись. Никита погиб; новых ответов от его лица не бывает.',openings:[history.messages[0].text,history.messages[0].text],reply:'Это сохранённая запись.',mode:'history',history}];if(!characters.has(historicalContact))characters.set(historicalContact,clone(allActors.get(historicalContact)));}
   else{lesson.phoneVariants=[{when:death,contact:'denis',role:'Друг Никиты',context:'Никита подтвердил опасное решение, но ещё жив. Денис просит только подтвердить, что решение понято. Не выдавать его за уже погибшего.',openings:['¿Has entendido lo que acabas de decidir?','¿Has entendido lo que acabas de decidir?'],reply:'Te he entendido.'}];lesson.phoneOpeningTranslations.push({text:'¿Has entendido lo que acabas de decidir?',translation:'Ты понимаешь решение, которое только что принял?'});lesson.phoneFlow.goalVariants=[{when:death,goal:'Подтвердить, что решение принято осознанно. До действия ещё можно вернуться к подготовке.'}];const start=lesson.phoneFlow.nodes[0];for(const r of start.replies)r.when={flag:death.flag,equals:false};start.replies.push({id:'confirm-understood',text:'Sí. He entendido el riesgo.',translation:'Да. Я понимаю риск.',intent:'confirm-understood',response:[{text:'Te he entendido. Aún podemos hablar antes de actuar.',translation:'Я тебя понял. До действия мы ещё можем поговорить.'}],next:'done',completes:true,evidenceAny:[],when:death});}
  }
  if(!characters.has(contact))characters.set(contact,{...clone(allActors.get(contact)),knownFacts:[]});
  const bg=backgroundFor.get(last.number);
  scenes.push({id:'gate',layout:'gate',phase:'phone',text:'Сообщение после сцены',resourceId:bg,marks:[],introduces:[],learningOnly:false,choices:[{id:'next',label:'Далее',target:'phone',setFlags:{}}]},
   {id:'phone',layout:'phone',phase:'phone',text:phone.goal,resourceId:bg,marks:[],introduces:[],learningOnly:false,choices:[{id:'finish',label:'Завершить урок',target:'end',setFlags:{}}]},
   {id:'end',layout:'end',phase:'end',text:'Урок завершён. История, теория и переписка сохранены.',resourceId:bg,marks:[],introduces:[],learningOnly:false,terminal:true,choices:[]});
  for(const s of scenes){for(const c of s.choices)c.target=resolve(c.target);if(['line','task'].includes(s.layout)&&s.speakerId){const actor=characters.get(s.speakerId);const id=actor?.name.match(/Никит/) ?'nikita':actor?.name.match(/Денис/)?'denis':s.speakerId;const path=art('portrait-'+id);if(path){const rid='portrait-'+id;resources.set(rid,{id:rid,path,mediaType:'image'});s.portraitId=rid;}}
   if(s.layout==='choice')for(const c of s.choices){const at=c.label.indexOf(' — ');if(at>=0){c.translation=c.label.slice(at+3);c.label=c.label.slice(0,at);}else{const tr=oldSupport.lines.find(l=>l.packageId===us.find(u=>s.id.startsWith('u'+u.number+'-'))?.p.manifest.id&&l.source===c.label);if(tr)c.translation=tr.translation;}}
   const tr=lineTr.get(s.id);if(tr&&['line','reading'].includes(s.layout))language.lines.push({packageId,sceneId:s.id,source:s.text,translation:tr});
   if(s.layout==='line'||s.layout==='reading'&&/\p{Script=Latin}/u.test(s.text)&&!/[а-яё]/i.test(s.text)){
    const b=localSpeech.get(s.id),speaker=s.layout==='reading'?'reader':b?.speaker??s.speakerId??'reader',key=createHash('sha256').update(speaker+'\0'+s.text).digest('hex').slice(0,24),clip=voiceManifest.clips[key];
    speech.push({slug,sceneId:s.id,speaker,text:s.text,emotion:'neutral',key});if(clip&&clip.text===s.text&&clip.speaker===speaker&&clip.model===voiceProfiles.model&&clip.voice===voiceProfiles.voices[speaker]?.voice&&clip.protocol&&fs.existsSync('apps/web/public/'+clip.path)){s.voiceId='voice-'+key;resources.set(s.voiceId,{id:s.voiceId,path:clip.path,mediaType:'audio'});}
   }
  }
  const lookup=new Map(scenes.map(s=>[s.id,s])),reachable=new Set();function visit(id){if(reachable.has(id))return;const s=lookup.get(id);assert(s,'Missing target '+slug+'/'+id);reachable.add(id);s.choices.forEach(c=>visit(c.target));}const entry=resolve(unitStarts.get(first.number));visit(entry);const finalScenes=scenes.filter(s=>reachable.has(s.id));
  for(let i=speech.length-1;i>=0&&speech[i].slug===slug;i--)if(!reachable.has(speech[i].sceneId))speech.splice(i,1);
  const tasks=finalScenes.filter(s=>s.exercise?.mode==='recall');lesson.reviewTemplates=tasks.map(s=>({skill:s.exercise.skill,prompt:s.text.includes('____')?s.text:s.text+'\n____',answer:s.choices.find(c=>c.id===s.exercise.correct).label,wrong:s.choices.filter(c=>c.id!==s.exercise.correct).map(c=>c.label).concat(['Не помню','Другая форма']).slice(0,2),feedback:s.exercise.feedback,caption:'Знакомая ситуация · восстановите реплику'}));
  const used=new Set(finalScenes.flatMap(s=>[s.resourceId,s.voiceId,s.portraitId,s.cueId]).filter(Boolean));if(lesson.ambienceId)used.add(lesson.ambienceId);for(const v of finalScenes.flatMap(s=>s.settingVariants??[]))used.add(v.resourceId);
  const allSkills=[...new Set(tasks.map(s=>s.exercise.skill))],fresh=allSkills.filter(k=>!seen[route].has(k));
  const spoken=finalScenes.filter(s=>s.layout==='line').reduce((n,s)=>n+s.text.split(/\s+/).length,0),estimated=spoken/({a1:75,a2:95,b1:115}[lev])+tasks.length*0.2+finalScenes.filter(s=>s.exercise?.mode==='supported').length*0.12+1.5+us.length*0.6+fresh.filter(k=>notes.get(k)?.kind==='word').length*0.1+fresh.filter(k=>notes.get(k)?.kind==='grammar').length*0.75;
  const durationMin=Math.max(3,Math.floor(estimated*0.85)),durationMax=Math.max(durationMin+2,Math.ceil(estimated*1.15));lesson.presentation.duration=durationMin+"–"+durationMax+" минут";
  if(characters.has('person-b3b66a6d8'))characters.get('person-b3b66a6d8').name='Ана';
  if(contact==='person-b3b66a6d8')lesson.contactRole='Сотрудница информационной стойки';
  const p={schemaVersion:7,manifest:{...clone(first.p.manifest),id:packageId,version:edition.version,title:first.block.title.replace(/^Повторение: «(.+)»$/,'$1'),description:catalog.title+' · учебная редакция · урок '+number},entrySceneId:entry,resources:[...resources.values()].filter(r=>used.has(r.id)),characters:[...characters.values()],learningObjectives:[...notes.values()].map(n=>({id:n.key,description:n.title})),scenes:finalScenes,lesson};
  applyPublishedAssessments(p,slug);
  if(edition.published&&fs.existsSync('content/lessons/'+slug+'.json'))assert.deepEqual(read('content/lessons/'+slug+'.json'),p,'Immutable '+slug);write('content/lessons/'+slug+'.json',p);
  guide.lessons[slug]={grammarKeys:lesson.grammarGuides.map(g=>g.key),vocabulary:[...new Set(us.flatMap(u=>oldStudy.lessons[u.slug]?.vocabulary??[u.block.topic]))]};
  if(route==='D'){if(catalog.sections.at(-1)?.title!==first.section)catalog.sections.push({title:first.section,lessons:[]});catalog.sections.at(-1).lessons.push({number,slug});}else catalog.sections.at(-1).lessons.at(-1).routes=[{route:'D',slug:slug.slice(0,-1)},{route:'F',slug}];
  allSkills.forEach(k=>{seen[route].add(k);if(k.includes('.g'))seen[route].add(k.replace(/-q[\da-f]+$/,''));});if(!units.some(u=>u.number===first.number&&u.route==='F'))allSkills.forEach(k=>{seen.F.add(k);if(k.includes('.g'))seen.F.add(k.replace(/-q[\da-f]+$/,''));});
  curriculum.push({number,slug,route,sources:nums,newVocabulary:fresh.filter(k=>notes.get(k)?.kind==='word'),newGrammar:fresh.filter(k=>notes.get(k)?.kind==='grammar'),allSkills});
  for(const u of us)for(const original of u.p.scenes){const dest=lookup.get(resolve(rename(u,original.id)));if(dest&&reachable.has(dest.id))relocations.set(u.p.manifest.id+'\0'+original.id,{packageId,sceneId:dest.id,text:dest.text});}
  atlas.chapters.push({packageId,goal:p.manifest.title,recap:us.map(u=>cleanStage(u.block.stage)).join('\n'),sources:[{packageId,sceneId:entry,text:lookup.get(entry).text}]});
  metrics.push({slug,lines:finalScenes.filter(s=>s.layout==='line').length,spokenWords:spoken,recall:tasks.length,supported:finalScenes.filter(s=>s.exercise?.mode==='supported').length,newVocabulary:fresh.filter(k=>notes.get(k)?.kind==='word').length,estimatedMinutes:Number(estimated.toFixed(1)),missingVoices:finalScenes.filter(s=>s.layout==='line'&&!s.voiceId).length});
 }
 for(const d of oldAtlas.discoveries){const sources=d.sources.map(s=>relocations.get(s.packageId+'\0'+s.sceneId)).filter(Boolean);if(sources.length)atlas.discoveries.push({...clone(d),sources});}
  for(const c of atlas.characters){const recorded=/запись|экран|сейчас/i.test(c.name),canonical=/Никит/.test(c.name)?'nikita':/Денис/.test(c.name)?'denis':c.id,path=art('portrait-'+canonical),bio=characterDescriptions[canonical];if(path)c.portrait='/'+path;if(bio&&!recorded){c.name=bio[0];c.role=bio[1];c.description=bio[2];}}
 const prologueFile=dir+'prologue.json';if(fs.existsSync(prologueFile))atlas.prologue=read(prologueFile);
 const bank=[...new Map(curriculum.flatMap(c=>read('content/lessons/'+c.slug+'.json').lesson.reviewTemplates).map(t=>[t.skill,t])).values()];
 for(const[suffix,data]of Object.entries({catalog,'study-guide':guide,'language-support':language,story:atlas,review:{D:bank,F:bank}}))write('content/courses/'+prefix+'-'+suffix+'.json',data);
 write(dir+'curriculum.json',curriculum);write(dir+'speech-bindings.json',speech);write(dir+'metrics.json',metrics);write(dir+'editorial-warnings.json',warnings);write(dir+'source-map.json',[...relocations].map(([source,destination])=>({source,...destination})));
 console.log(lev,groups.length,'lessons',curriculum.length,'packages',speech.length,'spoken lines');
}
