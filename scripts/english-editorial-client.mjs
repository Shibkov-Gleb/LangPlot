import fs from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
const slots='.local/english-intensive-2026/api-slots/';fs.mkdirSync(slots,{recursive:true});
async function acquire(){for(;;){for(let i=0;i<10;i++){const file=slots+i+'.json';try{fs.writeFileSync(file,JSON.stringify({pid:process.pid}),{flag:'wx'});return()=>{try{fs.unlinkSync(file);}catch{}};}catch{try{const p=JSON.parse(fs.readFileSync(file));try{process.kill(p.pid,0);}catch(e){if(e.code==='ESRCH')fs.unlinkSync(file);}}catch{}}}await delay(800);}}
export async function editorialJson(system,input,maxTokens=10000){
 const key=process.env.YANDEX_API_KEY,folder=process.env.YANDEX_FOLDER_ID;if(!key||!folder)throw Error('Editorial provider not configured');const release=await acquire();
 try{for(let attempt=0;attempt<8;attempt++){
  let res;try{res=await fetch('https://ai.api.cloud.yandex.net/v1/chat/completions',{method:'POST',redirect:'error',headers:{Authorization:'Api-Key '+key,'Content-Type':'application/json','OpenAI-Project':folder,'x-data-logging-enabled':'false'},body:JSON.stringify({model:'gpt://'+folder+'/'+(process.env.ENGLISH_EDITORIAL_MODEL??process.env.YANDEX_MODEL??'deepseek-v4.1-flash/latest'),messages:[{role:'system',content:system},{role:'user',content:typeof input==='string'?input:JSON.stringify(input)}],response_format:{type:'json_object'},max_tokens:Math.round(maxTokens),temperature:0.4,reasoning_effort:'none',chat_template_kwargs:{thinking:false,enable_thinking:false}}),signal:AbortSignal.timeout(240000)});}catch(e){if(attempt<7){await delay(3000);continue;}throw e;}
  if(!res.ok){if([429,500,502,503,504].includes(res.status)&&attempt<7){await delay(Math.min(40000,5000*(attempt+1)));continue;}let problem;try{problem=await res.json();}catch{}throw Error('EDITORIAL_HTTP_'+res.status+' '+String(problem?.error?.message??problem?.message??'').slice(0,250));}
  const d=await res.json(),content=d.choices?.[0]?.message?.content??'';if(/^Я не могу|I (?:cannot|can't) (?:discuss|help)/i.test(content.trim()))throw Error('EDITORIAL_REFUSAL');try{return JSON.parse(content);}catch(e){if(attempt===7)throw e;maxTokens=Math.min(24000,maxTokens+4000);}
 }throw Error('Editorial attempts exhausted');}finally{release();}
}
