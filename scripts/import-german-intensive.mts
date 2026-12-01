import fs from 'node:fs';
import assert from 'node:assert/strict';
import { PrismaClient } from '../apps/api/node_modules/@prisma/client/index.js';
import { PlayablePackage } from '../packages/shared/src/index.ts';
const read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8'));
process.loadEnvFile('.env');const url=new URL(process.env.DATABASE_URL!);assert(['127.0.0.1','localhost'].includes(url.hostname),'Local DB required');assert(['public',''].includes(url.searchParams.get('schema')??''),'Use the main local schema');
const editions=read('content/courses/editions.json');assert(['a1','a2','b1'].every(l=>editions.some((e:any)=>e.prefix==='de-'+l+'-v4'&&e.active)),'Activate the three verified editions together first');
const db=new PrismaClient();
try{
 const counts=async()=>({plays:await db.playthrough.count(),attempts:await db.learningAttempt.count(),skills:await db.skillState.count(),messages:await db.chatExchange.count()});
 const before=await counts(),packages=['a1','a2','b1'].flatMap(l=>read('content/editorial/de-'+l+'-v4/curriculum.json').map((r:any)=>PlayablePackage.parse(read('content/lessons/'+r.slug+'.json'))));
 const imported=await db.$transaction(async tx=>{
  const fresh=[];
  for(const p of packages){const old=await tx.contentVersion.findUnique({where:{packageId_version:{packageId:p.manifest.id,version:p.manifest.version}}});if(old){assert.deepEqual(PlayablePackage.parse(old.data),p,'An imported content version is immutable');}else fresh.push({packageId:p.manifest.id,version:p.manifest.version,language:p.manifest.language,level:p.manifest.level,status:p.manifest.status,data:p as never});}
  return(await tx.contentVersion.createMany({data:fresh,skipDuplicates:true})).count;
 },{timeout:60000});
 const after=await counts();assert.deepEqual(after,before,'Import must never mutate learner progress');
 const report={packages:packages.length,imported,progressBefore:before,progressAfter:after};fs.writeFileSync('.local/german-intensive-20261124/import-report.json',JSON.stringify(report,null,2));console.log(report);
}finally{await db.$disconnect();}
