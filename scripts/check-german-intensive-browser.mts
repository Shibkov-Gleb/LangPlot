import { chromium, expect } from '@playwright/test';
import { PrismaClient } from '../apps/api/node_modules/@prisma/client/index.js';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import {createRequire} from 'node:module';
const {registrationConsents}=createRequire(import.meta.url)('../tests/registration-consents.ts');
const base=process.env.GERMAN_BASE_URL??'http://127.0.0.1:3700',out='.local/german-intensive-20261124/screenshots';fs.mkdirSync(out,{recursive:true});
process.loadEnvFile('.env'); const url=new URL(process.env.DATABASE_URL!);if(!['127.0.0.1','localhost'].includes(url.hostname))throw Error('Local DB required');url.searchParams.set('schema','langplot_german_intensive_20261124');
const db=new PrismaClient({datasourceUrl:url.toString()}),browser=await chromium.launch({headless:true,channel:'msedge'}),context=await browser.newContext({baseURL:base,viewport:{width:1440,height:1000},reducedMotion:'reduce',extraHTTPHeaders:{'X-LangPlot-QA':'1'}}),page=await context.newPage();
const errors:string[]=[],external:string[]=[],injected:string[]=[],report:any[]=[];let userId='';
const committed=new Map<string,any>();page.on('response',async r=>{if(r.request().method()==='POST'&&r.url().endsWith('/actions')&&r.ok()){const data=await r.json().catch(()=>null);if(data?.play)committed.set(data.play.id,data.play);}});
page.setDefaultNavigationTimeout(90000);page.setDefaultTimeout(90000);
await context.route('**/*',route=>{const u=route.request().url();return u.startsWith(base)||u.startsWith('data:')?route.continue():route.abort();});
page.on('pageerror',e=>errors.push(e.message));context.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('data:')){if(new URL(r.url()).hostname.endsWith('kaspersky-labs.com'))injected.push(r.url());else external.push(r.url());}});
page.on('requestfailed',r=>fs.appendFileSync('.local/german-intensive-20261124/browser-network.log',r.url()+' '+r.failure()?.errorText+'\n'));
async function api(route:string,method='GET',data?:any){const r=await context.request.fetch('/api'+route,{method,...(data===undefined?{}:{data})});const json=await r.json();if(!r.ok())throw Error(method+' '+route+' '+r.status()+' '+JSON.stringify(json));return json;}
async function shot(name:string){if(name.includes('phone'))await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();window.scrollTo(0,0);});await page.screenshot({path:out+'/'+name+'.png',fullPage:true});}
async function current(id:string){return(await api('/plays/'+id)).play;}
async function changed(id:string,revision:number){await expect.poll(()=>committed.get(id)?.revision??-1,{timeout:15000}).toBeGreaterThan(revision);return committed.get(id);}
try{
 await expect.poll(async()=>{try{return(await context.request.get('/api/health')).status();}catch{return 0;}},{timeout:60000,intervals:[500,1000,2000]}).toBe(200);
 const registered=await api('/session/register','POST',{...registrationConsents,name:'Немецкий — проверка игры',email:randomUUID()+'@browser.invalid',password:'German!2026'});userId=registered.user.id;
 await db.user.update({where:{id:userId},data:{role:'ADMIN'}});
 await page.goto(base+'/courses/de/a1',{waitUntil:'domcontentloaded'});console.log('Course document loaded');await expect(page.getByRole('heading',{name:'Уроки курса'})).toBeVisible({timeout:90000});await shot('01-course-a1');console.log('Course rendered');
 const initial=(await api('/lessons/de-a1-v4-001/plays','POST',{})).play,prologue=await api('/plays/'+initial.id+'/prologue');
 await api('/plays/'+initial.id+'/prologue','PATCH',{page:prologue.pages.length-1,completed:true,revision:prologue.progress.revision});
 await page.goto(base+'/play/de-a1-v4-001',{waitUntil:'domcontentloaded'});await expect(page.locator('.lr-stage')).toBeVisible({timeout:90000});console.log('Lesson rendered');
 const mute=page.getByRole('button',{name:'Выключить звук',exact:true});if(await mute.count())await mute.click();await expect(page.getByRole('button',{name:'Включить звук',exact:true})).toBeVisible();await shot('02-arrival');
 let play=await current(initial.id),word=false,grammar=false,wrong=false,decision=false,turns=0;
 const raw=JSON.parse(fs.readFileSync('content/lessons/de-a1-v4-001.json','utf8'));
 while(play.view.layout!=='end'&&turns++<180){
  const scene=raw.scenes.find((s:any)=>s.id===play.state.sceneId),before=play.revision;
  if(play.view.layout==='phone'){
   await expect(page.locator('.lr-phone')).toBeVisible();let phone=(await api('/plays/'+play.id+'/messages')).phone;
   for(let i=0;!phone.completed&&i<8;i++){
    const help=page.locator('.lr-phone-examples');if(await help.getAttribute('open')===null)await help.locator('summary').click();
    await help.locator('button').first().click();await page.getByRole('button',{name:'Отправить сообщение',exact:true}).click();
    await expect.poll(async()=>(await api('/plays/'+play.id+'/messages')).phone.revision).toBeGreaterThan(phone.revision);phone=(await api('/plays/'+play.id+'/messages')).phone;
   }
   expect(phone.completed).toBe(true);expect((await api('/plays/'+play.id+'/messages')).messages[0].reply).toBe('Danke, Artjom.');await expect(page.getByRole('button',{name:'Завершить урок',exact:true})).toBeEnabled();await shot('07-phone-desktop');
   await page.setViewportSize({width:390,height:844});await shot('08-phone-mobile');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await page.reload();await expect(page.getByRole('button',{name:'Завершить урок',exact:true})).toBeEnabled();expect((await api('/plays/'+play.id+'/messages')).phone.completed).toBe(true);
   await page.getByRole('button',{name:'Завершить урок',exact:true}).click();play=await changed(play.id,before);await page.setViewportSize({width:1440,height:1000});continue;
  }
  if(play.view.layout==='line'){
   await expect(page.locator('.lr-speech')).toContainText(play.view.text);
   if(!word&&await page.locator('.lr-mark:not(.is-rule)').count()){
    await page.locator('.lr-mark:not(.is-rule)').first().click();await expect(page.locator('.lr-note')).toBeVisible();await shot('03-word-translation');await page.getByRole('button',{name:'Закрыть подсказку'}).click();word=true;
    if(play.view.translation){await page.getByRole('button',{name:'Перевести реплику',exact:true}).click();await expect(page.locator('#lr-sentence-translation')).toContainText(play.view.translation);}
   }
   if(!grammar&&await page.locator('.lr-mark.is-rule').count()){
    await page.locator('.lr-mark.is-rule').first().click();const card=page.locator('.lr-note');const switcher=card.getByRole('button',{name:'Грамматика',exact:true});if(await switcher.count())await switcher.click();
    await card.getByRole('button',{name:'Читать больше'}).click();await expect(page.locator('.lr-theory-dialog')).toBeVisible();await expect(page.locator('.lr-theory-dialog table').first()).toBeVisible();await shot('04-grammar-full');await page.keyboard.press('Escape');grammar=true;
   }
  }
  if(scene.exercise){
   if(play.state.exerciseResult){await page.getByRole('button',{name:'Продолжить',exact:true}).press('Enter');}
   else{
    expect(play.view.learningSupport).toBeUndefined();expect(play.view.answerExplanation).toBeUndefined();expect(JSON.stringify(play.view)).not.toContain(scene.practice.solution.text);
    await expect(page.locator('.lr-options>button')).toHaveCount(scene.choices.length);
    if(!wrong){await shot('05-independent-practice');const idx=scene.choices.findIndex((c:any)=>c.id!==scene.exercise.correct);await page.locator('.lr-options>button').nth(idx).click();play=await changed(play.id,before);await expect(page.locator('#lr-answer-feedback')).toBeVisible();await shot('06-answer-breakdown');await page.reload();await expect(page.locator('#lr-answer-feedback')).toContainText(scene.practice.solution.translation);wrong=true;continue;}
    await page.locator('.lr-options>button').nth(scene.choices.findIndex((c:any)=>c.id===scene.exercise.correct)).click();
   }
  }else if(play.view.layout==='choice'){
   if(!decision){await shot('05a-story-choice');decision=true;}
   await page.locator('.lr-options>button').first().click();
  }else{
   const next=page.getByRole('button',{name:play.view.layout==='arrival'?'Войти в историю':'Дальше',exact:true});if(turns===1)await next.press('ArrowRight');else await next.click();
  }
  play=await changed(play.id,before);
 }
 expect(play.view.layout).toBe('end');expect(word&&grammar&&wrong&&decision).toBe(true);await shot('09-completion');
 await page.getByRole('button',{name:'Пройти ещё раз',exact:true}).click();await expect.poll(async()=>(await api('/lessons/de-a1-v4-001/plays','POST',{})).play.runNumber).toBe(2);
 const old=await current(initial.id);expect(old.view.layout).toBe('end');expect((await api('/plays/'+initial.id+'/messages')).messages.length).toBeGreaterThan(0);
 report.push({level:'A1',complete:true,turns,clickableWord:word,fullGrammar:grammar,wrongFeedbackReload:wrong,independentReplay:true});
 for(const level of['a2','b1']){
  await page.setViewportSize({width:390,height:844});await page.goto(base+'/courses/de/'+level,{waitUntil:'domcontentloaded'});await expect(page.getByRole('heading',{name:'Уроки курса'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await shot('10-course-'+level+'-mobile');
  const p=(await api('/lessons/de-'+level+'-v4-001/plays','POST',{})).play,intro=await api('/plays/'+p.id+'/prologue');await api('/plays/'+p.id+'/prologue','PATCH',{page:intro.pages.length-1,completed:true,revision:intro.progress.revision});
  await page.goto(base+'/play/de-'+level+'-v4-001',{waitUntil:'domcontentloaded'});await expect(page.locator('.lr-stage')).toBeVisible();await shot('11-'+level+'-arrival-mobile');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);report.push({level:level.toUpperCase(),mobileCourse:true,mobileArrival:true});
 }
 expect(errors).toEqual([]);expect(external).toEqual([]);fs.writeFileSync('.local/german-intensive-20261124/browser-report.json',JSON.stringify({report,errors,external},null,2));console.log(JSON.stringify({report,errors,external},null,2));
}catch(e){await shot('failure');fs.writeFileSync('.local/german-intensive-20261124/browser-failure.json',JSON.stringify({error:String(e),url:page.url(),text:await page.locator('body').innerText().catch(()=>''),errors,external},null,2));throw e;}finally{await browser.close();if(userId)await db.user.delete({where:{id:userId}});await db.$disconnect();}
