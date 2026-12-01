import{afterEach,expect,it,vi}from'vitest';
import{existsSync,unlinkSync,writeFileSync,mkdirSync}from'node:fs';
import{generateSpeechBatch,speechBatchState}from'../../apps/api/src/tts-batch.js';
const line={key:'bbbbbbbbbbbbbbbbbbbbbbbb',speaker:'test-speaker',text:'This is a batch recipe regression fixture.',voice:'kore',language:'en-US',direction:'General American English, test fixture.'},model='gemini-3.8-flash-tts';
const state=speechBatchState([line],model);
afterEach(()=>{vi.unstubAllGlobals();if(existsSync(state.statePath))unlinkSync(state.statePath);});
it('does not retry a terminal location refusal or submit a replacement batch',async()=>{
 const fetch=vi.fn().mockResolvedValue(new Response(JSON.stringify({error:{message:'User location is not supported for the API use.'}}),{status:400}));vi.stubGlobal('fetch',fetch);
 await expect(generateSpeechBatch([line],[line],model,'local-test-secret','en-US',vi.fn(),new AbortController().signal)).rejects.toThrow('TTS_LOCATION_UNSUPPORTED');
 expect(fetch).toHaveBeenCalledTimes(1);
});
it('never labels a previously accepted recording with a changed actor voice',async()=>{
 mkdirSync(state.directory,{recursive:true});writeFileSync(state.statePath,JSON.stringify({jobs:[{name:'batches/recipetest',keys:[line.key],processed:false,model,recipes:{[line.key]:{...line,voice:'charon'}}}]}));
 const fetch=vi.fn().mockImplementation(async(url:string)=>new Response(JSON.stringify(!url.includes('response')?{done:true}:{done:true,response:{inlinedResponses:{inlinedResponses:[{metadata:{key:line.key},response:{candidates:[]}}]}}})));vi.stubGlobal('fetch',fetch);const save=vi.fn();
 await expect(generateSpeechBatch([line],[],model,'local-test-secret','en-US',save,new AbortController().signal,state.fingerprint)).rejects.toThrow('BATCH_RECIPE_CHANGED');
 expect(save).not.toHaveBeenCalled();expect(fetch).toHaveBeenCalledTimes(2);
});
it('polls only operation fields and downloads inline audio without duplicated metadata',async()=>{
 mkdirSync(state.directory,{recursive:true});writeFileSync(state.statePath,JSON.stringify({jobs:[{name:'batches/compactpoll',keys:[line.key],processed:false,model,recipes:{[line.key]:line}}]}));
 const urls:string[]=[];const fetch=vi.fn().mockImplementation(async(url:string)=>{urls.push(url);return new Response(JSON.stringify(url.includes('response')?{done:true,response:{inlinedResponses:{inlinedResponses:[{metadata:{key:line.key},response:{candidates:[{finishReason:'STOP',content:{parts:[{inlineData:{mimeType:'audio/L16;rate=24000',data:Buffer.from([0,0,1,0]).toString('base64')}}]}}]}}]}}}:{done:true}));});vi.stubGlobal('fetch',fetch);const save=vi.fn();
 await generateSpeechBatch([line],[],model,'local-test-secret','en-US',save,new AbortController().signal,state.fingerprint);
 expect(urls.map(url=>new URL(url).searchParams.get('fields'))).toEqual(['name,done,error','name,done,error,response']);expect(save).toHaveBeenCalledTimes(1);
});
