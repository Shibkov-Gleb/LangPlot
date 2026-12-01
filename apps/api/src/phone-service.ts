// V8 compatibility: existing editions retain their original behavior.
import{existsSync,readFileSync}from'node:fs';
import{PhoneFlow,PhoneSession,phoneProgress,lessonContact,lessonPhoneMode,type PlayablePackage,type GameState}from'@langplot/shared';
import type{Prisma}from'@prisma/client';
import{db}from'./db.js';

type Client=Prisma.TransactionClient;
const registryFile=new URL('../../../content/courses/phone-flows.json',import.meta.url);
const registry:Record<string,unknown>=existsSync(registryFile)?JSON.parse(readFileSync(registryFile,'utf8')):{};
export function authoredPhone(content:PlayablePackage,state:GameState){
 if(lessonPhoneMode(content,state)==='history')return;
 return (content.schemaVersion === 7 || content.schemaVersion === 8)&&content.lesson.phoneFlow?content.lesson.phoneFlow:registry[content.manifest.id+'@'+content.manifest.version]?PhoneFlow.parse(registry[content.manifest.id+'@'+content.manifest.version]):undefined;
}
export async function phoneSession(tx:Client,playId:string,content:PlayablePackage,state:GameState){
 const contactId=lessonContact(content,state)?.id??'mae',where={playthroughId_contactId:{playthroughId:playId,contactId}};
 const saved=await tx.phoneProgress.findUnique({where});
 if(saved)return{row:saved,session:PhoneSession.parse(saved.state),contactId};
 const flow=authoredPhone(content,state);if(!flow)return;
 // Preserve completion already granted by the previous phone implementation.
 const legacy=await tx.chatExchange.findFirst({where:{playthroughId:playId,status:'completed'},select:{id:true}});
 const session:PhoneSession={flow,stepId:legacy?flow.nodes.find(n=>n.id==='done')?.id??flow.entry:flow.entry,revision:0,completed:!!legacy,legacyCompletion:!!legacy};
 // The phone can be opened by its panel and a reload at the same time. Prisma's
 // emulated empty-update upsert races here; PostgreSQL owns the uniqueness check.
 await tx.phoneProgress.createMany({data:{playthroughId:playId,contactId,state:session as never},skipDuplicates:true});
 const row=await tx.phoneProgress.findUniqueOrThrow({where});
 return{row,session:PhoneSession.parse(row.state),contactId};
}
export async function phoneView(playId:string,content:PlayablePackage,state:GameState){
 const session=await db.$transaction(tx=>phoneSession(tx,playId,content,state));
 return session?phoneProgress(session.session,state.flags):undefined;
}
export async function phoneCompleted(tx:Client,playId:string,content:PlayablePackage,state:GameState){
 if(lessonPhoneMode(content,state)==='history')return true;
 const phone=await phoneSession(tx,playId,content,state);if(phone)return phone.session.completed;
 return!!await tx.chatExchange.findFirst({where:{playthroughId:playId,status:'completed'},select:{id:true}});
}
