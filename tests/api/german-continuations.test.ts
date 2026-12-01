import './german-v3-fixture';
import{registrationConsents}from'../registration-consents';
import{beforeAll,afterAll,it,expect}from'vitest';
import{readFileSync}from'node:fs';
import{randomUUID}from'node:crypto';
import{execFileSync}from'node:child_process';
import path from'node:path';
import type{Server}from'node:http';
import type{PrismaClient}from'../../apps/api/node_modules/@prisma/client';
import{PlayablePackage,initialLessonState}from'../../packages/shared/src/index';
const schema='langplot_de_cont_'+randomUUID().replaceAll('-',''),read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
let db:PrismaClient,server:Server,base='',cookie='',userId='',first:any,archiveIds:string[]=[];
async function request(route:string,method='GET',body?:unknown){const r=await fetch(base+route,{method,headers:{'Content-Type':'application/json',Origin:'http://localhost:3000',...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});return{status:r.status,data:await r.json(),headers:r.headers};}
async function seed(slug:string,flags:Record<string,boolean>,extra:Record<string,unknown>={},owner=userId){
 const p=PlayablePackage.parse(read('content/lessons/'+slug+'.json'));
 const v=await db.contentVersion.upsert({where:{packageId_version:{packageId:p.manifest.id,version:p.manifest.version}},create:{packageId:p.manifest.id,version:p.manifest.version,language:'de',level:p.manifest.level,status:'draft',data:p as never},update:{}});
 const runs=await db.playthrough.count({where:{userId:owner,contentVersionId:v.id}});
 return db.playthrough.create({data:{userId:owner,contentVersionId:v.id,language:'de',runNumber:runs+1,state:{...initialLessonState(p),sceneId:'end',visited:['arrival','phone','end'],flags,...extra}as never}});
}
beforeAll(async()=>{
 process.loadEnvFile(path.resolve('.env'));const url=new URL(process.env.TEST_DATABASE_URL??process.env.DATABASE_URL!);url.searchParams.set('schema',schema);process.env.DATABASE_URL=url.toString();process.env.NODE_ENV='test';process.env.CHAT_PROVIDER='local';process.env.LOCAL_DEMO_MODE='true';process.env.LANGPLOT_COURSE_PREVIEW='all';
 execFileSync(process.execPath,[path.resolve('apps/api/node_modules/prisma/build/index.js'),'migrate','deploy','--schema',path.resolve('apps/api/prisma/schema.prisma')],{env:process.env,stdio:'pipe',windowsHide:true});
 ({db}=await import('../../apps/api/src/db.js'));const{app,finishRoutes}=await import('../../apps/api/src/app.js');(await import('../../apps/api/src/routes.js')).registerCoreRoutes();(await import('../../apps/api/src/chat-routes.js')).registerChatRoutes();finishRoutes();server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.on('listening',r));const a=server.address();if(!a||typeof a==='string')throw Error('No address');base='http://127.0.0.1:'+a.port+'/api';
 const r=await request('/session/register','POST',{...registrationConsents,name:'Проверка продолжений',email:'continuations@api.invalid',password:'Course!2026'});expect(r.status).toBe(200);cookie=r.headers.get('set-cookie')!.split(';')[0]!;userId=r.data.user.id;
 await seed('de-a1-110',{'de.a1.choice-17':true,'de.a1.choice-34':false});
 for(const lev of ['a2','b1']){const row=await seed('de-'+lev+'-001',{}, {journal:['Сохранённое прежнее решение.']});archiveIds.push(row.id);await db.chatExchange.create({data:{playthroughId:row.id,requestId:randomUUID(),text:'Die alte Nachricht.',reply:'Die alte Antwort.',status:'completed'}});}
 await db.courseOnboarding.create({data:{userId,language:'de',level:'B1',edition:'last-transition-2026',page:3,completedAt:new Date()}});
},120000);
afterAll(async()=>{delete process.env.LANGPLOT_COURSE_PREVIEW;if(server)await new Promise<void>(r=>server.close(()=>r()));if(db){if(!/^langplot_de_cont_[a-f0-9]+$/.test(schema))throw Error('Unsafe schema');await db.$executeRawUnsafe('DROP SCHEMA "'+schema+'" CASCADE');await db.$disconnect();}});
it('opens fresh editions and freezes only known personal choices from the same user',async()=>{
 for(const[lev,count]of[['a2',121],['b1',135]]as const){const r=await request('/courses/de/'+lev);expect(r.status).toBe(200);expect(r.data.lessons).toHaveLength(count);expect(r.data.lessons[0]).toMatchObject({completed:false,locked:false});expect(r.data.archiveAvailable).toBe(true);}
 const other=await db.user.create({data:{name:'Другой пользователь'}});await seed('de-a1-110',{'de.a1.choice-17':false,'de.a1.choice-34':true},{},other.id);
 const r=await request('/lessons/de-a2-v3-001/plays','POST',{});expect(r.status).toBe(200);first=r.data.play;
 expect(first.state.storyImport.facts).toEqual({'de.a1.choice-17':true,'de.a1.choice-34':false});expect(first.state.storyImport.sources[0]).toMatchObject({level:'A1',edition:'legacy'});
 expect(first.state.flags).toMatchObject({'import.de.a1.choice-17':true,'import.de.a1.choice-34':false,'known.import.de.a1.choice-34':true});expect(first.state.flags['known.import.de.a1.choice-109']).toBeUndefined();
 const intro=await request('/plays/'+first.id+'/prologue');expect(intro.data.pages).toHaveLength(4);expect(intro.data.required).toBe(true);expect((await request('/plays/'+first.id+'/prologue','PATCH',{page:3,completed:true,revision:0})).status).toBe(200);
 await seed('de-a1-110',{'de.a1.choice-17':false,'de.a1.choice-34':true});
 const reloaded=await request('/plays/'+first.id);expect(reloaded.data.play.state.storyImport).toEqual(first.state.storyImport);
 const snapshot=first.state.storyImport;await seed('de-a2-v3-121',{'de.a2.choice-105':false,'de.a2.choice-117':true,'de.a2.choice-122':false,'de.a2.choice-139':false,'de.a2.choice-140':false},{storyImport:snapshot});
 const b=await request('/lessons/de-b1-v3-001/plays','POST',{});expect(b.status).toBe(200);expect(b.data.play.state.storyImport.facts).toMatchObject({...snapshot.facts,'de.a2.choice-140':false});expect(b.data.play.state.storyImport.sources.map((s:any)=>s.level)).toEqual(['A1','A2']);
 for(const key of ['de.b1.rights','de.b1.proof','de.b1.consent','de.b1.alive'])expect(b.data.play.state.flags[key]).toBeUndefined();
},60000);
it('archives both old courses without changing their messages, theory, statistics or state',async()=>{
 for(const[i,lev]of ['a2','b1'].entries()){
  const id=archiveIds[i]!,before=await db.playthrough.findUniqueOrThrow({where:{id}});
  expect((await request('/courses/de/'+lev+'/archive')).status).toBe(200);expect((await request('/plays/'+id+'/archive')).data.decisions).toEqual(['Сохранённое прежнее решение.']);
  const messages=await request('/plays/'+id+'/messages');expect(messages.status,JSON.stringify(messages.data)).toBe(200);expect(messages.data.messages[0].reply).toBe('Die alte Antwort.');expect((await request('/lessons/de-'+lev+'-001/theory?playId='+id)).data.archived).toBe(true);
  for(const[route,body]of [['/plays/'+id+'/actions',{requestId:randomUUID(),revision:0,choiceId:'next'}],['/plays/'+id+'/messages',{requestId:randomUUID(),text:'Hallo.'}],['/plays/'+id+'/replay',{}],['/plays/'+id+'/review',{}]]as const){const r=await request(route,'POST',body);expect(r.status,route+' '+JSON.stringify(r.data)).toBe(409);expect(r.data.error.code).toBe('EDITION_ARCHIVED');}
  expect(await db.playthrough.findUniqueOrThrow({where:{id}})).toEqual(before);expect(await db.chatExchange.count({where:{playthroughId:id}})).toBe(1);expect(await db.playEvent.count({where:{playthroughId:id}})).toBe(0);
 }
});
it('records an independent wrong answer once and preserves the pinned story through acknowledgement',async()=>{
 const p=PlayablePackage.parse(read('content/lessons/de-a2-v3-001.json')),s=p.scenes.find(s=>s.exercise?.mode==='recall')!;
 const original=await db.playthrough.findUniqueOrThrow({where:{id:first.id}}),state=original.state as any;await db.playthrough.update({where:{id:first.id},data:{state:{...state,sceneId:s.id,visited:p.scenes.filter(s=>s.layout==='line'||s.layout==='reading').map(s=>s.id)}as never}});
 const input={requestId:randomUUID(),revision:0,choiceId:s.choices.find(c=>c.id!==s.exercise!.correct)!.id};const a=await request('/plays/'+first.id+'/actions','POST',input),again=await request('/plays/'+first.id+'/actions','POST',input);
 expect(a.status).toBe(200);expect(again.data).toEqual(a.data);expect(a.data.play.state.storyImport).toEqual(first.state.storyImport);expect(a.data.play.state.flags).toEqual(state.flags);expect(await db.learningAttempt.count({where:{userId,sourceId:'lesson:'+first.id+':'+input.requestId}})).toBe(1);
 const ack=await request('/plays/'+first.id+'/actions','POST',{requestId:randomUUID(),revision:a.data.play.revision,choiceId:'continue-exercise'});expect(ack.status).toBe(200);expect(ack.data.play.state.storyImport).toEqual(first.state.storyImport);
});
it('serves dated regime phone history and finishes without creating an exchange',async()=>{
 await db.user.update({where:{id:userId},data:{role:'ADMIN'}});
 const row=await seed('de-b1-v3-135',{'de.b1.regime':true,'de.b1.alive':true},{sceneId:'phone'});
 const r=await request('/plays/'+row.id);expect(r.status).toBe(200);expect(r.data.play.view.phoneMode).toBe('history');expect(r.data.play.view.phoneHistory.label).toContain('2042');
 const send=await request('/plays/'+row.id+'/messages','POST',{requestId:randomUUID(),text:'Bist du da?'});expect(send.status).toBe(409);expect(send.data.error.code).toBe('CHAT_READ_ONLY');
 const p=PlayablePackage.parse(read('content/lessons/de-b1-v3-135.json')),phone=p.scenes.find(s=>s.id==='phone')!;
 const end=await request('/plays/'+row.id+'/actions','POST',{requestId:randomUUID(),revision:0,choiceId:phone.choices[0]!.id});expect(end.status,JSON.stringify(end.data)).toBe(200);let current=end.data.play;
 for(let i=0;current.state.sceneId!=='end'&&i<30;i++){const next=await request('/plays/'+row.id+'/actions','POST',{requestId:randomUUID(),revision:current.revision,choiceId:current.view.choices[0].id});expect(next.status,JSON.stringify(next.data)).toBe(200);current=next.data.play;}
 expect(current.state.sceneId).toBe('end');expect(await db.chatExchange.count({where:{playthroughId:row.id}})).toBe(0);
});

it('keeps supported mistakes out of assessment and SRS, even on request retry',async()=>{
 const p=PlayablePackage.parse(read('content/lessons/de-a2-v3-001.json')),s=p.scenes.find(s=>s.exercise?.mode==='supported')!;
 const before=await db.playthrough.findUniqueOrThrow({where:{id:first.id}});
 const clean={...before.state as any,sceneId:s.id};delete clean.exerciseResult;await db.playthrough.update({where:{id:first.id},data:{state:clean as never}});
 const count=await db.learningAttempt.count({where:{userId}}),skills=await db.skillState.findMany({where:{userId}});
 const input={requestId:randomUUID(),revision:before.revision,choiceId:s.choices.find(c=>c.id!==s.exercise!.correct)!.id};
 const a=await request('/plays/'+first.id+'/actions','POST',input),b=await request('/plays/'+first.id+'/actions','POST',input);
 expect(a.status,JSON.stringify(a.data)).toBe(200);expect(b.data).toEqual(a.data);
 const events=await db.playEvent.findMany({where:{playthroughId:first.id,requestId:input.requestId}});
 expect(events).toHaveLength(1);expect(events[0]).toMatchObject({kind:'guided-practice',correct:null});
 expect(await db.learningAttempt.count({where:{userId}})).toBe(count);expect(await db.skillState.findMany({where:{userId}})).toEqual(skills);
});
it('commits one conversation memory with one message and isolates replay',async()=>{
 await db.user.update({where:{id:userId},data:{role:'ADMIN'}});
 const row=await seed('de-a1-v3-001',{}, {sceneId:'phone',visited:['phone']});
 const input={requestId:randomUUID(),text:'Hallo. Ich bin Artjom.'};
 const a=await request('/plays/'+row.id+'/messages','POST',input),b=await request('/plays/'+row.id+'/messages','POST',input);
 expect(a.status,JSON.stringify(a.data)).toBe(200);expect(b.data).toEqual(a.data);expect(a.data.exchange.status).toBe('completed');
 const messages=await db.chatExchange.findMany({where:{playthroughId:row.id}}),memory=await db.conversationMemory.findMany({where:{playthroughId:row.id}});
 expect(messages).toHaveLength(1);expect(memory).toHaveLength(1);expect(memory[0]!.lastExchangeId).toBe(messages[0]!.id);
 expect(JSON.stringify(memory[0]!.state)).toContain('Hallo. Ich bin Artjom.');
 await request('/plays/'+row.id+'/messages/'+input.requestId+'/cancel','POST',{});
 expect(await db.conversationMemory.findMany({where:{playthroughId:row.id}})).toEqual(memory);
 const p=PlayablePackage.parse(read('content/lessons/de-a1-v3-001.json'));
 await db.playthrough.update({where:{id:row.id},data:{state:{...initialLessonState(p),sceneId:'end',visited:['phone','end']}as never}});
 const r=await request('/plays/'+row.id+'/replay','POST',{});expect(r.status,JSON.stringify(r.data)).toBe(200);
 expect(r.data.play.runNumber).toBe(2);expect(await db.conversationMemory.count({where:{playthroughId:r.data.play.id}})).toBe(0);
 expect(await db.conversationMemory.findMany({where:{playthroughId:row.id}})).toEqual(memory);
 expect((await request('/lessons/de-a1-v3-001/theory?playId='+row.id)).data.grammarGuides[0].sections.length).toBeGreaterThan(1);
});

it('keeps the second archived edition readable and immutable at every level',async()=>{
 for(const lev of ['a1','a2','b1']){const row=await seed('de-'+lev+'-v2-001',{}, {sceneId:'phone',visited:['phone'],journal:['Архив второй редакции.']}),before=await db.playthrough.findUniqueOrThrow({where:{id:row.id}});
 const archive=await request('/courses/de/'+lev+'/archive');expect(archive.data.lessons.some((l:any)=>l.slug==='de-'+lev+'-v2-001'&&l.edition!=='legacy')).toBe(true);
 expect((await request('/plays/'+row.id+'/archive')).data.decisions).toEqual(['Архив второй редакции.']);
 expect((await request('/lessons/de-'+lev+'-v2-001/theory?playId='+row.id)).data.archived).toBe(true);
 for(const[route,body]of[['/plays/'+row.id+'/actions',{requestId:randomUUID(),revision:0,choiceId:'next'}],['/plays/'+row.id+'/messages',{requestId:randomUUID(),text:'Hallo.'}],['/plays/'+row.id+'/replay',{}]]as const){const r=await request(route,'POST',body);expect(r.status).toBe(409);expect(r.data.error.code).toBe('EDITION_ARCHIVED');}
 expect(await db.playthrough.findUniqueOrThrow({where:{id:row.id}})).toEqual(before);}
});
it('cancels pending generation without committing memory and retries exactly once',async()=>{
 const row=await seed('de-a1-v3-001',{}, {sceneId:'phone',visited:['phone']}),input={requestId:randomUUID(),text:'/timeout'};
 const pending=request('/plays/'+row.id+'/messages','POST',input);
 let exchange:any;for(let i=0;i<100;i++){exchange=await db.chatExchange.findFirst({where:{playthroughId:row.id}});if(exchange)break;await new Promise(r=>setTimeout(r,20));}expect(exchange.status).toBe('pending');
 expect((await request('/plays/'+row.id+'/messages/'+input.requestId+'/cancel','POST',{})).status).toBe(200);
 expect((await pending).data.exchange.status).toBe('cancelled');expect(await db.conversationMemory.count({where:{playthroughId:row.id}})).toBe(0);
 const retried=await request('/plays/'+row.id+'/messages','POST',input);expect(retried.data.exchange.status).toBe('completed');expect(await db.chatExchange.count({where:{playthroughId:row.id}})).toBe(1);expect(await db.conversationMemory.count({where:{playthroughId:row.id}})).toBe(1);
});
