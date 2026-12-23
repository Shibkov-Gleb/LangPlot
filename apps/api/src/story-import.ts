// V8 compatibility: existing editions retain their original behavior.
import {GameState,PlayablePackage,type GameState as State} from '@langplot/shared';
import {db} from './db.js';
import {allLessons,isCourseFinale,type ReadyLesson} from './course-catalog.js';
type Import=NonNullable<State['storyImport']>;
const decisions={A1:[17,34,109,110],A2:[105,117,122,139,140]};
const empty=():Import=>({version:1,sources:[],facts:{}});
async function lastFinale(userId:string,level:'A1'|'A2',language:'de'|'en'='de'){
 const ids=[...allLessons.values()].filter(l=>l.course.language===language&&l.course.level===level&&isCourseFinale(l)).map(l=>l.content.manifest.id);
 const rows=await db.playthrough.findMany({where:{userId,historyOnly:false,contentVersion:{packageId:{in:ids}}},include:{contentVersion:true},orderBy:[{updatedAt:'desc'},{createdAt:'desc'},{id:'asc'}]});
 for(const row of rows){const content=PlayablePackage.parse(row.contentVersion.data),state=GameState.parse(row.state);if(!state.flags['review.only']&&content.scenes.some(s=>s.terminal&&s.id===state.sceneId))return{row,content,state};}
}
function append(target:Import,final:NonNullable<Awaited<ReturnType<typeof lastFinale>>>,level:'A1'|'A2'){
 const lesson=[...allLessons.values()].find(l=>l.content.manifest.id===final.content.manifest.id)!;
 target.sources.push({level,edition:lesson.course.edition,playId:final.row.id,contentVersion:final.content.manifest.id+'@'+final.content.manifest.version,completedAt:final.row.updatedAt.toISOString()});
 for(const n of decisions[level]){const key='de.'+level.toLowerCase()+'.choice-'+n;if(typeof final.state.flags[key]==='boolean')target.facts[key]=final.state.flags[key]!;}
}
export async function germanStoryImport(lesson:ReadyLesson,userId:string,flags:Record<string,boolean>={}):Promise<Import|undefined>{
 if((lesson.content.schemaVersion === 7 || lesson.content.schemaVersion === 8)&&lesson.course.language==='en'&&lesson.course.level==='B1'){
  if(lesson.number>1){
   const first=[...allLessons.values()].find(l=>l.course===lesson.course&&l.number===1)!;
   const rows=await db.playthrough.findMany({where:{userId,historyOnly:false,contentVersion:{packageId:first.content.manifest.id}},include:{contentVersion:true},orderBy:[{updatedAt:'desc'},{id:'asc'}]});
   for(const row of rows){const content=PlayablePackage.parse(row.contentVersion.data),state=GameState.parse(row.state);if(!state.flags['review.only']&&content.scenes.some(s=>s.terminal&&s.id===state.sceneId))return state.storyImport??empty();}
   return empty();
  }
  const prior=await db.playthrough.findMany({where:{userId,historyOnly:false,contentVersion:{packageId:lesson.content.manifest.id}},orderBy:[{updatedAt:'desc'},{id:'asc'}],select:{state:true}});
  for(const row of prior){const state=GameState.parse(row.state);if(!state.flags['review.only']&&state.storyImport)return state.storyImport;}
  const target=empty(),final=await lastFinale(userId,'A2','en');
  if(final){const source=[...allLessons.values()].find(l=>l.content.manifest.id===final.content.manifest.id)!;target.sources.push({level:'A2',edition:source.course.edition,playId:final.row.id,contentVersion:final.content.manifest.id+'@'+final.content.manifest.version,completedAt:final.row.updatedAt.toISOString()});for(const[key,value]of Object.entries(flags))if(key.startsWith('a2.'))target.facts[key]=value;}
  return target;
 }
 if((lesson.content.schemaVersion!==5&&(lesson.content.schemaVersion !== 6 && (lesson.content.schemaVersion !== 7 && lesson.content.schemaVersion !== 8)))||lesson.course.language!=='de'||!['A2','B1'].includes(lesson.course.level))return;
 if(lesson.number>1){
  const route=lesson.route??(flags['story.route-f']?'F':'D');
  const previous=[...allLessons.values()].filter(l=>l.course===lesson.course&&l.number<lesson.number&&(!l.route||l.route===route));
  const rows=await db.playthrough.findMany({where:{userId,historyOnly:false,contentVersion:{packageId:{in:previous.map(l=>l.content.manifest.id)}}},include:{contentVersion:true},orderBy:[{updatedAt:'desc'},{id:'asc'}]});
  const candidates=rows.flatMap(row=>{const p=PlayablePackage.parse(row.contentVersion.data),state=GameState.parse(row.state),l=previous.find(l=>l.content.manifest.id===p.manifest.id)!;return !state.flags['review.only']&&p.scenes.some(s=>s.terminal&&s.id===state.sceneId)?[{state,number:l.number,route:l.route}]:[];}).sort((a,b)=>b.number-a.number);
  const closest=candidates.find(c=>!lesson.route||!c.route||c.route===lesson.route);
  return closest?.state.storyImport??empty();
 }
 const target=empty();
 if(lesson.course.level==='B1'){
  const a2=await lastFinale(userId,'A2');
  if(a2){
   if(a2.state.storyImport){const prior=a2.state.storyImport;target.sources.push(...prior.sources.filter(s=>s.level==='A1'));for(const n of decisions.A1){const key='de.a1.choice-'+n;if(prior.facts[key]!==undefined)target.facts[key]=prior.facts[key]!;}}
   else{const a1=await lastFinale(userId,'A1');if(a1)append(target,a1,'A1');}
   append(target,a2,'A2');return target;
  }
 }
 const a1=await lastFinale(userId,'A1');if(a1)append(target,a1,'A1');return target;
}
export function importFlags(snapshot:Import|undefined){
 const flags:Record<string,boolean>={};if(!snapshot)return flags;
 for(const[key,value]of Object.entries(snapshot.facts)){flags['import.'+key]=value;flags['known.import.'+key]=true;if(key.startsWith('a2.')){flags[key]=value;flags['known.'+key]=true;}}
 return flags;
}
