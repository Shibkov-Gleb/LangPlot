import fs from'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');
const registry=read('content/courses/phone-flows.json'),translations=fs.existsSync('content/editorial/german-phone-flow-translations.json')?read('content/editorial/german-phone-flow-translations.json'):{},texts=new Set(),pending=[],flows=[];
for(const level of['a1','a2','b1']){
 const questions=new Map(fs.readFileSync('content/editorial/german-v3-phones-'+level+'.txt','utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#')).map(l=>{const[k,en,,purpose]=l.split('|');return[en,{key:k,purpose}];}));
 const answers=new Map(fs.readFileSync('content/editorial/german-phone-replies-'+level+'.txt','utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#')).map(l=>{const[k,answer,response]=l.split('|');return[k,{answer,response}];}));
 const phones=read('content/editorial/de-'+level+'-v3/phones.json');
 for(const[slug,p]of Object.entries(phones)){
  const lesson=read('content/lessons/'+slug+'.json'),key=lesson.manifest.id+'@'+lesson.manifest.version;if(registry[key]&&(!process.argv.includes('--refresh-draft')||!registry[key].id.endsWith('-goal')))continue;
  if(lesson.lesson.phoneMode==='history'&&lesson.lesson.phoneVariants.every(v=>!v.mode||v.mode==='history'))continue;
  const q=questions.get(p.openings[0]),answer=q&&answers.get(q.key);if(!answer){pending.push({slug,opening:p.openings[0]});continue;}
  const pause=level==='a1'?'Einen Moment, bitte.':'Das kann ich noch nicht bestätigen. Ich möchte es erst prüfen.',pauseReply=level==='a1'?'In Ordnung. Wir können später weiter sprechen.':'Verstanden. Dann bleibt diese Frage offen. Du musst jetzt nichts behaupten.';
  const replies=[[answer.answer,answer.response,'answer-goal'],[pause,pauseReply,'ask-for-time']].map(([text,response,intent],i)=>{texts.add(text);texts.add(response);return{id:'answer-'+i,text,translation:translations[text]??'',intent,response:[{text:response,translation:translations[response]??''}],next:'done',completes:true,evidenceAny:intent==='ask-for-time'?['moment','zeit','später','prüfen','pause','bestätigen']:[]};});
  flows.push([key,{id:slug+'-goal',version:'1.0.0',goal:'Ответьте собеседнику: «'+p.translations[0]+'» Если пока не готовы подтвердить сведение, попросите время.',entry:'start',nodes:[{id:'start',replies},{id:'done',replies:[{id:'thanks',text:'Danke. Bis später.',translation:'Спасибо. До встречи.',intent:'goodbye',response:[{text:'Bis später.',translation:'До встречи.'}],next:'done',completes:true,evidenceAny:[]}]}]}]);
 }
}
write('.local/english-rework-2026/german-phone-texts.json',[...texts]);
write('.local/english-rework-2026/german-phone-pending.json',pending);console.log({authored:flows.length,unmatched:pending.length,texts:texts.size});
if(pending.length){console.log(pending);process.exitCode=1;}
if(!process.argv.includes('--collect')){for(const[key,flow]of flows){if(flow.nodes.some(n=>n.replies.some(r=>!r.translation||r.response.some(l=>!l.translation))))throw Error('Translate before building '+key);registry[key]=flow;}write('content/courses/phone-flows.json',registry);}
