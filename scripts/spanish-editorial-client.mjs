import fs from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
const slots='.local/spanish-learning-2026/api-slots/';fs.mkdirSync(slots,{recursive:true});
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
async function acquire(){for(;;){for(let i=0;i<5;i++){const file=slots+i+'.json';try{fs.writeFileSync(file,JSON.stringify({pid:process.pid}),{flag:'wx'});return()=>{try{if(read(file).pid===process.pid)fs.unlinkSync(file);}catch{}};}catch{try{const p=read(file);try{process.kill(p.pid,0);}catch(e){if(e.code==='ESRCH')fs.unlinkSync(file);}}catch{}}}await delay(700);}}
export async function editorialJson(system,input,maxTokens=6500){
 const key=process.env.YANDEX_API_KEY,folder=process.env.YANDEX_FOLDER_ID;if(!key||!folder)throw Error('Editorial provider is not configured');
 const release=await acquire();try{for(let attempt=0;attempt<12;attempt++){
  let res;try{res=await fetch('https://ai.api.cloud.yandex.net/v1/chat/completions',{method:'POST',redirect:'error',headers:{Authorization:'Api-Key '+key,'Content-Type':'application/json','OpenAI-Project':folder,'x-data-logging-enabled':'false'},body:JSON.stringify({model:'gpt://'+folder+'/'+(process.env.SPANISH_EDITORIAL_MODEL??process.env.YANDEX_MODEL??'deepseek-v4.1-flash/latest'),messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(input)}],response_format:{type:'json_object'},max_tokens:Math.round(maxTokens),temperature:0.3,reasoning_effort:'none',chat_template_kwargs:{thinking:false,enable_thinking:false}}),signal:AbortSignal.timeout(240000)});}catch(error){if(attempt<11){await delay(3000);continue;}throw error;}
  if(!res.ok){if([429,500,502,503,504].includes(res.status)&&attempt<11){await delay(Math.min(45000,5000*(attempt+1)));continue;}let problem;try{problem=await res.json();}catch{}throw Error('EDITORIAL_HTTP_'+res.status+' '+String(problem?.error?.message??problem?.message??'').slice(0,500));}
  const data=await res.json();if(process.env.SPANISH_EDITORIAL_DIAGNOSTIC==='true')console.log(JSON.stringify({model:data.model,usage:data.usage,finish:data.choices?.[0]?.finish_reason,contentLength:data.choices?.[0]?.message?.content?.length??0}));try{const output=JSON.parse(data.choices[0].message.content);if(!output||typeof output!=='object')throw Error('Editorial response was not an object');return output;}catch(error){if(attempt>=9)throw error;maxTokens=Math.min(24000,Math.max(maxTokens+2000,maxTokens*1.5));await delay(1000);}
 }throw Error('Editorial retry budget exhausted');}finally{release();}
}
