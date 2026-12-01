import {vi} from 'vitest';

// Historical behavior tests explicitly target the third edition. Current-release
// activation and read-only migration are tested against the real catalogue in
// german-intensive.test.ts. Keep this snapshot independent of later releases.
vi.mock('../../apps/api/src/course-editions.js',async importOriginal=>{
 const actual=await importOriginal<typeof import('../../apps/api/src/course-editions.js')>();
 const courseEditions=actual.courseEditions.filter(e=>!(e.language==='de'&&e.prefix.endsWith('-v4'))).map(e=>e.language==='de'?{...e,active:e.prefix.endsWith('-v3'),archived:!e.prefix.endsWith('-v3')}:e);
 const runtimeEditions=courseEditions.filter(e=>e.active||process.env.LANGPLOT_COURSE_PREVIEW==='all'||process.env.LANGPLOT_COURSE_PREVIEW?.split(',').includes(e.id));
 return{...actual,courseEditions,runtimeEditions,readableEditions:courseEditions.filter(e=>e.active||e.archived||runtimeEditions.includes(e)),editionForPackage:(id:string)=>courseEditions.find(e=>id.startsWith('langplot.'+e.language+'.'+e.level.toLowerCase()+'.'+e.prefix+'-')),editionFor:(language:string,level:string,id:string)=>courseEditions.find(e=>e.language===language&&e.level===level&&e.id===id)};
});
