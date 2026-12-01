import{createRequire}from'node:module';
import{readFileSync,writeFileSync}from'node:fs';
import{createHash}from'node:crypto';
import assert from'node:assert/strict';
const require=createRequire(new URL('../apps/api/package.json',import.meta.url));
const{PrismaClient}=require('@prisma/client');const db=new PrismaClient();
try{
 const catalog=JSON.parse(readFileSync('content/courses/de-a1-legacy-catalog.json','utf8'));
 const ids=catalog.sections.flatMap(s=>s.lessons.flatMap(l=>(l.routes??[l]).map(r=>'langplot.de.a1.'+r.slug)));
 const plays=await db.playthrough.findMany({where:{contentVersion:{packageId:{in:ids}}},orderBy:{id:'asc'}});
 const chats=await db.chatExchange.findMany({where:{playthroughId:{in:plays.map(p=>p.id)}},orderBy:{id:'asc'}});
 const versions=await db.contentVersion.findMany({where:{packageId:{in:ids}},orderBy:{id:'asc'}});
 const onboarding=await db.$queryRaw`SELECT "userId", language, level, page, revision, "completedAt" FROM "CourseOnboarding" ORDER BY "userId", language, level`;
 const hash=createHash('sha256').update(JSON.stringify({plays,chats,versions,onboarding})).digest('hex');
 const report={date:new Date().toISOString(),counts:{plays:plays.length,chats:chats.length,versions:versions.length,onboarding:onboarding.length},hash};
 const target='.local/german-a1-v2/archive-integrity-before.json';
 if(process.argv.includes('--before'))writeFileSync(target,JSON.stringify(report,null,2)+'\n');
 else {const before=JSON.parse(readFileSync(target,'utf8'));assert.equal(hash,before.hash,'Legacy data changed during migration');writeFileSync('.local/german-a1-v2/archive-integrity-after.json',JSON.stringify({...report,unchanged:true},null,2)+'\n');}
 console.log(JSON.stringify(report));
}catch(error){console.error('Archive integrity check failed:',error.code??error.name);process.exitCode=1;}finally{await db.$disconnect();}
