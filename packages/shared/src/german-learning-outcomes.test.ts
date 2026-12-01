import{readFileSync}from'node:fs';
import{describe,it,expect}from'vitest';
import{PlayablePackage}from'./content';
const read=(p:string)=>JSON.parse(readFileSync(new URL('../../../'+p,import.meta.url),'utf8'));
const expected={a1:{words:842,active:587},a2:{words:1098,active:748},b1:{words:1160,active:775}};
type Scenario='alive'|'dead'|'split-alive'|'split-dead'|'regime'|'repair'|'keep-check';
function walk(level:'a1'|'a2'|'b1',route:'D'|'F',scenario:Scenario='alive',pick=0){
 const catalog=read('content/courses/de-'+level+'-v3-catalog.json');
 const flags:Record<string,boolean>={'story.route-f':route==='F'},skills=new Set<string>(),exposed=new Set<string>(),visited:string[]=[],phones:string[]=[];
 for(const entry of catalog.sections.flatMap((s:any)=>s.lessons)){
  const slug=entry.routes?.find((r:any)=>r.route===route)?.slug??entry.slug,p=PlayablePackage.parse(read('content/lessons/'+slug+'.json'));
  if(p.schemaVersion!==6)throw Error('Expected reworked schema6');
  let s=p.scenes.find(s=>s.id===p.entrySceneId)!;let guard=0;
  while(!s.terminal){
   expect(++guard,slug+' cycle').toBeLessThan(1500);visited.push(slug+'/'+s.id);
   for(const mark of s.marks)exposed.add(mark.note);
   if(s.exercise)skills.add(s.exercise.skill);
   if(s.layout==='phone'){
    const variant=p.lesson.phoneVariants?.find(v=>(flags[v.when.flag]??false)===v.when.equals);
    phones.push(variant?.mode??p.lesson.phoneMode??'live');
   }
   const eligible=s.choices.filter(c=>!c.condition||(flags[c.condition.flag]??false)===c.condition.equals);
   let c=s.exercise?eligible.find(c=>c.id===s.exercise!.correct)!:eligible[0]!;
   if(s.layout==='choice'&&level==='a1')c=eligible[pick]!;
   if(s.layout==='choice'&&level==='b1'){
    const n=Number(/^u(\d+)-/.exec(s.id)?.[1]);let b=false;
    if(['dead','split-dead','regime'].includes(scenario)&&[122,141,145].includes(n))b=true;
    if(scenario==='regime'&&n===149)b=true;
    if(scenario.startsWith('split')&&n===166)b=true;
    if(scenario==='repair'&&n===152)b=true;
    if(scenario==='keep-check'&&n===158)b=true;
    c=eligible[b?1:0]!;
   }
   expect(c,slug+'/'+s.id).toBeDefined();Object.assign(flags,c.setFlags);s=p.scenes.find(s=>s.id===c.target)!;expect(s).toBeDefined();
  }
 }
 return{flags,skills,exposed,visited,phones};
}
describe('German learning editions: routes and outcomes',()=>{
 for(const level of ['a1','a2','b1']as const)for(const route of ['D','F']as const){
  it(level+' '+route+' teaches the entire programme on the visited path',()=>{
   const result=walk(level,route),source=read('content/editorial/de-'+level+'-v2/source.json');
   const words=new Map<string,string>();for(const b of source.blocks)for(const w of b.words)words.set('de.'+level+'.'+w.id.toLowerCase(),w.mode);
   expect(words.size).toBe(expected[level].words);
   const active=[...words].filter(([,m])=>m==='А').map(([k])=>k),receptive=[...words].filter(([,m])=>m!=='А').map(([k])=>k);
   expect(active.length).toBe(expected[level].active);
   expect(active.filter(k=>!result.skills.has(k))).toEqual([]);
   expect(receptive.filter(k=>!result.exposed.has(k))).toEqual([]);
   expect([...result.skills].filter(k=>k.includes('.g'))).toHaveLength(64);
  },30000);
 }
 for(const route of ['D','F']as const)for(const scenario of ['alive','dead','split-alive','split-dead','regime','repair','keep-check']as const){
  it('B1 '+route+' '+scenario+' reaches the intended ending without inventing a live phone',()=>{
   const r=walk('b1',route,scenario),f=r.flags;
   expect(f['de.b1.regime']).toBe(scenario==='regime');
   expect(f['de.b1.alive']).toBe(!['dead','split-dead'].includes(scenario));
   const ending=scenario==='regime'?3:scenario.startsWith('split')?2:scenario==='dead'?1:0;
   expect(r.visited.some(id=>id.endsWith('/u170-epilogue-'+ending+'-0'))).toBe(true);
   for(const other of [0,1,2,3].filter(n=>n!==ending))expect(r.visited.some(id=>id.endsWith('/u170-epilogue-'+other+'-0'))).toBe(false);
   expect(r.phones.at(-1)).toBe('history');
   if(scenario==='regime')expect(r.phones.slice(-4).every(m=>m==='history')).toBe(true);
   if(['repair','keep-check'].includes(scenario))expect(f['de.b1.checked']).toBe(true);
   if(scenario==='dead'||scenario==='split-dead'){
    expect(r.visited.some(id=>id.endsWith('/u162-document-dead'))).toBe(true);
    expect(r.visited.some(id=>id.endsWith('/u162-document-alive'))).toBe(false);
   }
   if(scenario==='regime')expect(r.visited.some(id=>id.includes('/u161-x'))).toBe(false);
  },30000);
 }
 for(const route of ['D','F']as const)it('A1 '+route+' alternative actions retain the active programme',()=>{const r=walk('a1',route,'alive',1),s=read('content/editorial/de-a1-v2/source.json'),active=s.blocks.flatMap((b:any)=>b.words).filter((w:any)=>w.mode==='А').map((w:any)=>'de.a1.'+w.id.toLowerCase());expect([...new Set<string>(active)].filter(k=>!r.skills.has(k))).toEqual([]);},30000);
 it('does not present unknown imported memories as a negative choice',()=>{
  const r=walk('a2','D');expect(r.visited.some(id=>id.includes('import-memory-yes')||id.includes('import-memory-no'))).toBe(false);
 });
 it('can schedule a contextual review for every current lesson skill, including a receptive word used in chat',()=>{
  for(const level of ['a1','a2','b1']){const catalog=read('content/courses/de-'+level+'-v3-catalog.json');for(const entry of catalog.sections.flatMap((s:any)=>s.lessons))for(const r of entry.routes??[entry]){
   const p=PlayablePackage.parse(read('content/lessons/'+r.slug+'.json'));if(p.schemaVersion!==6)throw Error('Expected schema6');
   const skills=new Set(p.lesson.reviewTemplates.map(t=>t.skill));expect(p.lesson.notes.filter(n=>!skills.has(n.key)),r.slug).toEqual([]);
  }}
 },30000);
});
