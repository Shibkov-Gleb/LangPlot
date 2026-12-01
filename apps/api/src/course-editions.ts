import {existsSync,readFileSync} from 'node:fs';
import {z} from 'zod';
const read=(file:string)=>JSON.parse(readFileSync(new URL('../../../content/'+file,import.meta.url),'utf8'));
export const courseEditions=z.array(z.object({language:z.enum(['en','de','es']),level:z.enum(['A1','A2','B1']),id:z.string(),prefix:z.string(),active:z.boolean(),archived:z.boolean().default(false),limitedKnowledge:z.boolean()})).parse(read('courses/editions.json'));
// Unpublished editorial files must not affect the running catalogue.
export const runtimeEditions=courseEditions.filter(e=>e.active||process.env.LANGPLOT_COURSE_PREVIEW==='all'||process.env.LANGPLOT_COURSE_PREVIEW?.split(',').includes(e.id));
export const readableEditions=courseEditions.filter(e=>e.active||e.archived||runtimeEditions.includes(e));
export const editionForPackage=(id:string)=>courseEditions.find(e=>id.startsWith('langplot.'+e.language+'.'+e.level.toLowerCase()+'.'+e.prefix+'-'));
export const editionFor=(language:string,level:string,id:string)=>courseEditions.find(e=>e.language===language&&e.level===level&&e.id===id);
export function editionData(e:typeof courseEditions[number],suffix:string):unknown|undefined{
 const file='courses/'+e.prefix+'-'+suffix+'.json';return existsSync(new URL('../../../content/'+file,import.meta.url))?read(file):undefined;
}
