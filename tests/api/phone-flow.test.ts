import './german-v3-fixture';
import{beforeAll,afterAll,it,expect}from'vitest';
import{readFileSync}from'node:fs';import{randomUUID}from'node:crypto';import{execFileSync}from'node:child_process';import path from'node:path';import type{Server}from'node:http';import type{PrismaClient}from'../../apps/api/node_modules/@prisma/client';
import{initialLessonState,PlayablePackage}from'../../packages/shared/src/index';import{registrationConsents}from'../registration-consents';
const schema='langplot_phone_'+randomUUID().replaceAll('-',''),p=PlayablePackage.parse(JSON.parse(readFileSync('content/lessons/de-a1-v3-001.json','utf8')));
let db:PrismaClient,server:Server,base='',cookie='',userId='',versionId='';
async function request(route:string,method='GET',body?:unknown){const r=await fetch(base+route,{method,headers:{'Content-Type':'application/json',Origin:'http://localhost:3000',...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});return{status:r.status,data:await r.json(),headers:r.headers};}
async function seed(legacy=false){const row=await db.playthrough.create({data:{userId,contentVersionId:versionId,language:'de',runNumber:await db.playthrough.count({where:{userId,contentVersionId:versionId}})+1,state:{...initialLessonState(p),sceneId:'phone',visited:p.scenes.filter(s=>['line','reading'].includes(s.layout)).map(s=>s.id).concat(['phone'])}as never}});if(legacy)await db.chatExchange.create({data:{playthroughId:row.id,requestId:randomUUID(),text:'Hallo, Lena. Ich bin Artjom.',reply:'Hallo, Artjom. Ja, ich bin Lena.',status:'completed'}});return row;}
beforeAll(async()=>{process.loadEnvFile(path.resolve('.env'));const url=new URL(process.env.TEST_DATABASE_URL??process.env.DATABASE_URL!);url.searchParams.set('schema',schema);process.env.DATABASE_URL=url.toString();process.env.NODE_ENV='test';process.env.CHAT_PROVIDER='none';process.env.LOCAL_DEMO_MODE='true';
 execFileSync(process.execPath,[path.resolve('apps/api/node_modules/prisma/build/index.js'),'migrate','deploy','--schema',path.resolve('apps/api/prisma/schema.prisma')],{env:process.env,stdio:'pipe',windowsHide:true});
 ({db}=await import('../../apps/api/src/db.js'));const{app,finishRoutes}=await import('../../apps/api/src/app.js');(await import('../../apps/api/src/routes.js')).registerCoreRoutes();(await import('../../apps/api/src/chat-routes.js')).registerChatRoutes();finishRoutes();server=app.listen(0,'127.0.0.1');await new Promise<void>(r=>server.on('listening',r));const a=server.address();if(!a||typeof a==='string')throw Error('No address');base='http://127.0.0.1:'+a.port+'/api';
 const r=await request('/session/register','POST',{...registrationConsents,name:'Проверка телефона',email:'phone@api.invalid',password:'Phone!2026'});expect(r.status).toBe(200);cookie=r.headers.get('set-cookie')!.split(';')[0]!;userId=r.data.user.id;const v=await db.contentVersion.create({data:{packageId:p.manifest.id,version:p.manifest.version,language:'de',level:'A1',status:'draft',data:p as never}});versionId=v.id;
},120000);
afterAll(async()=>{if(server)await new Promise<void>(r=>server.close(()=>r()));if(db){if(!/^langplot_phone_[a-f0-9]+$/.test(schema))throw Error('Unsafe schema');await db.$executeRawUnsafe('DROP SCHEMA "'+schema+'" CASCADE');await db.$disconnect();}});
it('completes a template without a configured model, repeats no introduction and writes once',async()=>{
 const row=await seed(),start=await request('/plays/'+row.id+'/messages');expect(start.data.phone).toMatchObject({completed:false,revision:0});
 const choice=start.data.phone.replies[0],input={requestId:randomUUID(),text:choice.text,replyId:choice.id,phoneRevision:0};const a=await request('/plays/'+row.id+'/messages','POST',input),b=await request('/plays/'+row.id+'/messages','POST',input);
 expect(a.status,JSON.stringify(a.data)).toBe(200);expect(a.data.exchange).toMatchObject({source:'script',status:'completed',reply:'Danke, Artjom.'});expect(a.data.phone).toMatchObject({completed:true,revision:1});expect(b.data).toEqual(a.data);
 expect(await db.chatExchange.count({where:{playthroughId:row.id}})).toBe(1);expect(await db.learningAttempt.count({where:{userId}})).toBe(0);expect(await db.conversationMemory.count({where:{playthroughId:row.id}})).toBe(1);
 const end=await request('/plays/'+row.id+'/actions','POST',{requestId:randomUUID(),revision:0,choiceId:'finish'});expect(end.status,JSON.stringify(end.data)).toBe(200);
});
it('asks for the missing confirmation and keeps the lesson locked until that goal is met',async()=>{
 const row=await seed(),start=await request('/plays/'+row.id+'/messages'),choice=start.data.phone.replies[1];
 const a=await request('/plays/'+row.id+'/messages','POST',{requestId:randomUUID(),text:choice.text,replyId:choice.id,phoneRevision:0});expect(a.data.phone).toMatchObject({completed:false,stepId:'confirm',revision:1});expect(a.data.exchange.reply).toBe('Artjom Voronov?');
 const finish=await request('/plays/'+row.id+'/actions','POST',{requestId:randomUUID(),revision:0,choiceId:'finish'});expect(finish.data.error.code).toBe('CHAT_REQUIRED');
 const next=a.data.phone.replies[0],b=await request('/plays/'+row.id+'/messages','POST',{requestId:randomUUID(),text:next.text,replyId:next.id,phoneRevision:1});expect(b.data.phone.completed).toBe(true);expect((await request('/plays/'+row.id+'/messages')).data.messages).toHaveLength(2);
});
it('recognizes manually typed templates but refuses changed text paired with a template ID',async()=>{
 const row=await seed();const a=await request('/plays/'+row.id+'/messages','POST',{requestId:randomUUID(),text:'  HALLO, LENA.  ICH BIN ARTJOM! '});expect(a.status).toBe(200);expect(a.data.exchange.source).toBe('script');
 const other=await seed(),b=await request('/plays/'+other.id+'/messages','POST',{requestId:randomUUID(),text:'Ich bin nicht Artjom.',replyId:'answer-0',phoneRevision:0});expect(b.status).toBe(409);expect(await db.chatExchange.count({where:{playthroughId:other.id}})).toBe(0);
 const own=await request('/plays/'+other.id+'/messages','POST',{requestId:randomUUID(),text:'Ich suche ein Café.'});expect(own.status).toBe(503);expect(await db.phoneProgress.count({where:{playthroughId:other.id}})).toBe(0);
});
it('serializes two answers for one phone revision',async()=>{
 const row=await seed(),body={text:'Hallo, Lena. Ich bin Artjom.',replyId:'answer-0',phoneRevision:0};const r=await Promise.all([1,2].map(()=>request('/plays/'+row.id+'/messages','POST',{...body,requestId:randomUUID()})));expect(r.map(r=>r.status).sort()).toEqual([200,409]);expect(await db.chatExchange.count({where:{playthroughId:row.id}})).toBe(1);
});
it('preserves the previous conversation and completion when adding the new flow',async()=>{
 const row=await seed(true),before=await db.chatExchange.findMany({where:{playthroughId:row.id}}),r=await request('/plays/'+row.id+'/messages');expect(r.data.phone).toMatchObject({completed:true,stepId:'done'});expect(await db.chatExchange.findMany({where:{playthroughId:row.id}})).toEqual(before);
});
it('initializes one phone when two reads arrive together',async()=>{
 const row=await seed();const responses=await Promise.all([request('/plays/'+row.id+'/messages'),request('/plays/'+row.id+'/messages')]);expect(responses.map(r=>r.status)).toEqual([200,200]);expect(responses[0]!.data.phone).toEqual(responses[1]!.data.phone);expect(await db.phoneProgress.count({where:{playthroughId:row.id}})).toBe(1);
});
it('retries a failed former template in the existing exchange',async()=>{
 const row=await seed(),requestId=randomUUID();await db.chatExchange.create({data:{playthroughId:row.id,requestId,text:'Hallo, Lena. Ich bin Artjom.',status:'failed',errorCode:'PROVIDER_UNAVAILABLE'}});const r=await request('/plays/'+row.id+'/messages','POST',{requestId,text:'Hallo, Lena. Ich bin Artjom.'});expect(r.status,JSON.stringify(r.data)).toBe(200);expect(r.data.exchange).toMatchObject({source:'script',status:'completed'});expect(await db.chatExchange.count({where:{playthroughId:row.id}})).toBe(1);
});
