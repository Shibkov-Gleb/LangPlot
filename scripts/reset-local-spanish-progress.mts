/** One-time, explicitly requested reset of Spanish learning progress on local PostgreSQL. */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PrismaClient} from '../apps/api/node_modules/@prisma/client/default.js';
const url=new URL(process.env.DATABASE_URL!);
assert(['localhost','127.0.0.1','[::1]'].includes(url.hostname),'Local PostgreSQL only');
const marker='.local/spanish-learning-2026/progress-reset.json';
const apply=process.argv.includes('--apply');
const db=new PrismaClient();
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
try{
 if(fs.existsSync(marker)&&JSON.parse(fs.readFileSync(marker,'utf8')).completedAt){console.log('Spanish reset already completed; no changes.');}
 else await db.$transaction(async tx=>{
  const protectedRows=async()=>({
   users:await tx.user.findMany({orderBy:{id:'asc'}}),
   sessions:await tx.session.findMany({orderBy:{id:'asc'}}),
   enrollments:await tx.courseEnrollment.findMany({orderBy:[{userId:'asc'},{language:'asc'},{level:'asc'}]}),
   plays:await tx.playthrough.findMany({where:{language:{not:'es'}},orderBy:{id:'asc'}}),
   attempts:await tx.learningAttempt.findMany({where:{language:{not:'es'}},orderBy:{id:'asc'}}),
   skills:await tx.skillState.findMany({where:{language:{not:'es'}},orderBy:{id:'asc'}}),
   onboarding:await tx.courseOnboarding.findMany({where:{language:{not:'es'}},orderBy:[{userId:'asc'},{language:'asc'},{level:'asc'},{edition:'asc'}]}),
  });
  const before=hash(await protectedRows());
  const existing=fs.existsSync(marker)?JSON.parse(fs.readFileSync(marker,'utf8')):undefined;
  const targets=existing?.targets??{
   plays:(await tx.playthrough.findMany({where:{language:'es'},select:{id:true}})).map(x=>x.id),
   attempts:(await tx.learningAttempt.findMany({where:{language:'es'},select:{id:true}})).map(x=>x.id),
   skills:(await tx.skillState.findMany({where:{language:'es'},select:{id:true}})).map(x=>x.id),
   onboarding:await tx.courseOnboarding.findMany({where:{language:'es'},select:{userId:true,language:true,level:true,edition:true}}),
  };
  const counts=Object.fromEntries(Object.entries(targets).map(([key,rows])=>[key,(rows as unknown[]).length]));
  if(!apply){console.log(JSON.stringify({dryRun:true,counts,protectedHash:before}));return;}
  fs.mkdirSync('.local/spanish-learning-2026',{recursive:true});
  // Persist only selectors, never conversations. A retry cannot erase newly created runs.
  fs.writeFileSync(marker,JSON.stringify({startedAt:new Date().toISOString(),targets},null,2)+'\n');
  await tx.playthrough.deleteMany({where:{language:'es',id:{in:targets.plays}}});
  await tx.learningAttempt.deleteMany({where:{language:'es',id:{in:targets.attempts}}});
  await tx.skillState.deleteMany({where:{language:'es',id:{in:targets.skills}}});
  if(targets.onboarding.length)await tx.courseOnboarding.deleteMany({where:{language:'es',OR:targets.onboarding}});
  assert.equal(hash(await protectedRows()),before,'Non-Spanish progress or accounts changed');
  // Mark complete after commit, below; leave selectors available if the transaction rolls back.
  return{counts,protectedHash:before};
 },{isolationLevel:'Serializable',timeout:60000}).then(result=>{
  if(apply&&result){const state=JSON.parse(fs.readFileSync(marker,'utf8'));fs.writeFileSync(marker,JSON.stringify({...state,completedAt:new Date().toISOString(),...result},null,2)+'\n');console.log(JSON.stringify({reset:'Spanish only',...result}));}
 });
}finally{await db.$disconnect();}
