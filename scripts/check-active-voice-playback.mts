import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {chromium,expect} from '@playwright/test';
import {PrismaClient} from '../apps/api/node_modules/@prisma/client/index.js';
const {registrationConsents}=createRequire(import.meta.url)('../tests/registration-consents.ts');
process.loadEnvFile('.env');
const read=(p:string)=>JSON.parse(fs.readFileSync(p,'utf8'));
const out='.local/audio-completion-20261201',qa=read(out+'/qa-services.json');
const dbUrl=new URL(process.env.DATABASE_URL!);
assert(['localhost','127.0.0.1'].includes(dbUrl.hostname));
dbUrl.searchParams.set('schema',qa.schema);
const db=new PrismaClient({datasourceUrl:dbUrl.toString()}),base=qa.base;
const browser=await chromium.launch({channel:'msedge',headless:true});
await expect.poll(async()=>{try{return(await fetch(base+'/api/health',{signal:AbortSignal.timeout(2000)})).status;}catch{return 0;}},{timeout:120000}).toBe(200);
const report:any[]=fs.existsSync(out+'/browser-report.json')?read(out+'/browser-report.json'):[];
fs.mkdirSync(out+'/screenshots',{recursive:true});
try {
  for(const e of read('content/courses/editions.json').filter((e:any)=>e.active)) {
    const code=e.language+'-'+e.level.toLowerCase(),bindings=read('content/editorial/'+e.prefix+'/speech-bindings.json');
    if(process.env.COURSES&&!process.env.COURSES.split(',').includes(code))continue;
    const manifest=read('apps/web/public/assets/voices/'+code+'-gemini/manifest.json');
    const log=fs.existsSync(out+'/'+code+'.log')?fs.readFileSync(out+'/'+code+'.log','utf8'):'';
    const newKey=process.env.VOICE_KEY??/Generated \d+\/\d+ \S+ ([a-f0-9]{24})/.exec(log)?.[1];
    const target=newKey?bindings.find((b:any)=>b.key===newKey):bindings.find((b:any)=>b.slug===e.prefix+'-001');
    assert(target,'No playable sample for '+code);
    assert(manifest.clips[target.key],'Sample audio is not ready '+code);
    const pkg=read('content/lessons/'+target.slug+'.json');
    const distance=new Map<string,number>([[target.sceneId,0]]);
    for(let i=0;i<pkg.scenes.length;i++)for(const scene of pkg.scenes)for(const edge of scene.choices){
      const next=distance.get(edge.target);if(next!==undefined&&(distance.get(scene.id)??Infinity)>next+1)distance.set(scene.id,next+1);
    }
    const context=await browser.newContext({baseURL:base,viewport:{width:e.level==='B1'?390:1440,height:e.level==='B1'?844:1000},reducedMotion:'reduce',extraHTTPHeaders:{Origin:base,'X-LangPlot-QA':'1'}});
    const external:string[]=[],errors:string[]=[];let userId='';
    await context.route('**/*',route=>{const url=route.request().url();if(/^https?:/.test(url)&&!url.startsWith(base)){if(!/kaspersky/i.test(url))external.push(url);return route.abort();}return route.continue();});
    await context.addInitScript(()=>{(window as any).voiceSamples=[];const Original=window.Audio;window.Audio=class extends Original{constructor(src?:string){super(src);if(src?.includes('/assets/voices/'))(window as any).voiceSamples.push(this);}};});
    async function api(url:string,method='GET',data?:any){const r=await context.request.fetch('/api'+url,{method,...(data===undefined?{}:{data})});const v=await r.json();assert(r.ok(),url+' '+JSON.stringify(v));return v;}
    try {
      userId=(await api('/session/register','POST',{...registrationConsents,name:'Проверка аудио '+code,email:randomUUID()+'@voice-qa.invalid',password:'Audio!2026'})).user.id;
      await db.user.update({where:{id:userId},data:{role:'ADMIN',sound:true}});
      let play=(await api('/lessons/'+target.slug+'/plays','POST',{})).play;
      if(play.prologueAvailable){const intro=await api('/plays/'+play.id+'/prologue');await api('/plays/'+play.id+'/prologue','PATCH',{page:intro.pages.length-1,completed:true,revision:intro.progress.revision});}
      const visited=new Set();
      for(let i=0;play.state.sceneId!==target.sceneId&&i<300;i++) {
        const step=play.state.sceneId+(play.state.exerciseResult?'/feedback':'');
        assert(!visited.has(step),'Target not on traversed path '+code+'/'+target.sceneId);visited.add(step);
        const scene=pkg.scenes.find((s:any)=>s.id===play.state.sceneId);
        assert(scene&&!scene.terminal&&play.view.layout!=='phone','Target unreachable '+code);
        const choice=scene.exercise?scene.choices.find((c:any)=>c.id===scene.exercise.correct):scene.choices.filter((c:any)=>!c.condition||Boolean(play.state.flags[c.condition.flag])===c.condition.equals).sort((a:any,b:any)=>(distance.get(a.target)??Infinity)-(distance.get(b.target)??Infinity))[0];
        play=(await api('/plays/'+play.id+'/actions','POST',{requestId:randomUUID(),revision:play.revision,choiceId:play.state.exerciseResult?'continue-exercise':choice.id})).play;
      }
      assert.equal(play.state.sceneId,target.sceneId);
      assert.equal(play.view.text,target.text);
      assert.equal(play.view.speech,'/'+manifest.clips[target.key].path);
      assert(!play.view.speechPending);
      const page=await context.newPage();page.on('pageerror',err=>errors.push(err.message));
      await page.goto('/play/'+target.slug,{waitUntil:'domcontentloaded'});
      const repeat=page.getByRole('button',{name:'Повторить реплику',exact:true});await repeat.waitFor();
      await repeat.click();
      try {await expect.poll(()=>page.evaluate(()=>(window as any).voiceSamples.at(-1)?.currentTime??0),{timeout:15000}).toBeGreaterThan(0);}catch(error){
        await page.screenshot({path:out+'/screenshots/failure-'+code+'.png'});
        fs.writeFileSync(out+'/playback-failure.json',JSON.stringify({code,target,play,samples:await page.evaluate(()=>(window as any).voiceSamples.map((a:HTMLAudioElement)=>({src:a.src,paused:a.paused,time:a.currentTime,duration:a.duration,ready:a.readyState,network:a.networkState,error:a.error?.message}))),errors},null,2));
        throw error;
      }
      await repeat.click();await expect.poll(()=>page.evaluate(()=>(window as any).voiceSamples.at(-1)?.paused)).toBe(false);
      await page.getByRole('button',{name:'Выключить звук',exact:true}).click();
      await expect.poll(()=>page.evaluate(()=>(window as any).voiceSamples.every((a:HTMLAudioElement)=>a.paused))).toBe(true);
      await page.reload();await page.getByRole('button',{name:'Включить звук',exact:true}).waitFor();await expect(repeat).toBeDisabled();
      await page.getByRole('button',{name:'Включить звук',exact:true}).click();await repeat.click();
      await expect.poll(()=>page.evaluate(()=>(window as any).voiceSamples.at(-1)?.currentTime??0)).toBeGreaterThan(0);
      const range=await context.request.get(play.view.speech,{headers:{Range:'bytes=0-255'}});assert.equal(range.status(),206);assert.equal((await range.body()).length,256);
      await page.screenshot({path:out+'/screenshots/'+code+'.png'});
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
      const prior=report.findIndex(r=>r.course===code);if(prior>=0)report.splice(prior,1);
      report.push({course:code,scene:target.sceneId,path:play.view.speech,newRecording:!!newKey,playback:true,replay:true,muteReload:true,range:true,localOnly:true});
      console.log(code+' playback passed');
    } finally {await context.close();if(userId)await db.user.delete({where:{id:userId}});}
  }
} finally {await browser.close();await db.$disconnect();fs.writeFileSync(out+'/browser-report.json',JSON.stringify(report,null,2)+'\n');}
