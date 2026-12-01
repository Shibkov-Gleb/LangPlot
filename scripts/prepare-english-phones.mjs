import fs from'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),write=(p,d)=>fs.writeFileSync(p,JSON.stringify(d,null,2)+'\n');
const cache=read('content/editorial/english-local-translations.json'),extra=new Set(read('content/editorial/english-extra-translations.json'));
const tr=text=>{extra.add(text);return cache[text]??'';};
const endingCondition=e=>({flag:'b1.ending.'+e.toLowerCase(),equals:true});
for(const level of['a1','a2','b1']){
 const dir='content/editorial/en-'+level+'-v2/',rows=fs.readFileSync(dir+'phones.txt','utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#')),source=level==='a2'?null:read(dir+'source.json'),out={};
 for(const row of rows){const[key,opening,a,b,contact]=row.split('|');let answer=level==='b1'?source.blocks.find(b=>String(b.number)+b.ending===key)?.model:a,response=level==='b1'?a:b;
  if(level==='b1'&&key==='276'){answer='Some preparation is ready. I need to check the remaining conditions before choosing.';response='Then we will use only the preparation that has actually been confirmed.';}
  if(level==='b1'&&key==='287S')answer='Were you with him at the end?';
  if(level==='b1'&&key==='286S')answer='The people are outside, but the crossing is breaking under us.';
  if(level==='b1'&&key==='288E')answer='Yes. I may just need to talk.';
  if(!answer||!response)throw Error('Incomplete phone '+level+'/'+key);
  const translation=tr(opening);out[key]={...(contact?{contact}:{}),opening,translation,goal:translation?'Ответьте собеседнику: «'+translation+'»':'Коротко ответьте собеседнику по известным фактам.',answers:[[answer,tr(answer)]],reply:response,replyTranslation:tr(response)};
 }
 if(level==='a2')out['1']={contact:'mae',opening:"Hi, Lev. It's Mae. What time is on your ticket?",translation:'Привет, Лев. Это Мэй. Какое время указано на твоём билете?',goal:'Сообщите Мэй время на билете или подтвердите, что билет остался у Оуэна.',answers:[['It says 6:10 PM.','На нём написано 18:10.']],reply:"Thanks, Lev. I'll check the station log.",replyTranslation:'Спасибо, Лев. Я проверю станционный журнал.',flow:{id:'en-a2-last-row-phone',version:'1.0.0',goal:'Сообщите Мэй время на билете или подтвердите, что билет остался у Оуэна.',entry:'start',nodes:[{id:'start',replies:[{id:'ticket-kept',text:'It says 6:10 PM.',translation:'На нём написано 18:10.',intent:'report-ticket-time',response:[{text:"Thanks, Lev. I'll check the station log.",translation:'Спасибо, Лев. Я проверю станционный журнал.'}],next:'done',completes:true,evidenceAny:['6:10','18:10','six ten'],when:{flag:'kept',equals:true}},{id:'ticket-given',text:'Yes. Owen has my ticket.',translation:'Да. Мой билет у Оуэна.',intent:'report-ticket-given',response:[{text:"Thanks, Lev. I'll check the station log.",translation:'Спасибо, Лев. Я проверю станционный журнал.'}],next:'done',completes:true,evidenceAny:['owen'],when:{flag:'kept',equals:false}}]},{id:'done',replies:[{id:'thanks',text:'Thanks, Mae. Goodbye.',translation:'Спасибо, Мэй. До свидания.',intent:'goodbye',response:[{text:'Goodbye, Lev.',translation:'До свидания, Лев.'}],next:'done',completes:true,evidenceAny:[]}]}]}};
 if(level==='b1'){
  const p=out['282'],old=read('content/lessons/b1-282.json');const choices=old.scenes.find(s=>s.id==='decision').choices;
  p.flow={id:'en-b1-choice-phone',version:'1.0.0',goal:'Подтвердите Мэй принятое вами решение.',entry:'start',nodes:[{id:'start',replies:choices.map(c=>{const flag=Object.keys(c.setFlags).find(k=>k.startsWith('b1.ending.')&&c.setFlags[k]);if(!flag)throw Error('Missing ending');return{id:'confirm-'+flag.at(-1),text:c.label,translation:tr(c.label)||'pending',intent:'confirm-'+flag.at(-1),response:[{text:p.reply,translation:p.replyTranslation||'pending'}],next:'done',completes:true,evidenceAny:[],when:{flag,equals:true}};})},{id:'done',replies:[{id:'thanks',text:'Thank you.',translation:'Спасибо.',intent:'goodbye',response:[{text:'Stay with us.',translation:'Оставайся с нами.'}],next:'done',completes:true,evidenceAny:[]}]}]};
 }
 if(level==='b1'){
  for(let n=283;n<=288;n++){
   const variants=['R','E','S'].map(e=>({e,p:out[n+e]}));const base=structuredClone(variants[1].p);
   const goals=variants.map(({e,p})=>({when:endingCondition(e),goal:(n===287&&e==='R'?'Вы отвечаете за Илью в его разговоре с Анной. ':n===287&&e==='S'?'После подтверждения гибели вы отвечаете за Анну, живую мать Льва. ':n===288&&e==='S'?'Вы отвечаете за Мэй, живую свидетельницу, в разговоре с Анной. ':'')+'Ответьте собеседнику по тому, что вам известно.'}));
   base.flow={id:'en-b1-finale-'+n,version:'1.0.0',goal:base.goal,goalVariants:goals,entry:'start',nodes:[{id:'start',replies:variants.map(({e,p})=>({id:'report-'+e.toLowerCase(),intent:'report-'+e.toLowerCase(),text:p.answers[0][0],translation:p.answers[0][1]||'pending',response:[{text:p.reply,translation:p.replyTranslation||'pending'}],next:'done',completes:true,evidenceAny:[],when:endingCondition(e)}))},{id:'done',replies:[{id:'thanks',text:'Thank you. Goodbye.',translation:'Спасибо. До свидания.',intent:'goodbye',response:[{text:'Goodbye.',translation:'До свидания.'}],next:'done',completes:true,evidenceAny:[]}]}]};
   // Keep each route's own contact. Existing phone variants select the living speaker.
   base.variants=Object.fromEntries(variants.map(({e,p})=>[e,p]));out[n]=base;for(const e of['R','E','S'])delete out[n+e];
  }
 }
 write(dir+'phones.json',out);
}
write('content/editorial/english-extra-translations.json',[...extra]);
