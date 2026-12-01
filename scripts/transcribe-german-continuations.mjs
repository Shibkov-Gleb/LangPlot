import fs from'node:fs';
const lower=process.argv.find(a=>a.startsWith('--level='))?.slice(8)??'a2';
if(!['a2','b1'].includes(lower))throw Error('Unknown level');
const bindings=JSON.parse(fs.readFileSync('content/editorial/de-'+lower+'-v2/speech-bindings.json','utf8'));
const manifest=JSON.parse(fs.readFileSync('apps/web/public/assets/voices/de-'+lower+'-gemini/manifest.json','utf8'));
const secret=process.env.GEMINI_API_KEY||process.env.GEMINI_API||process.env.GOOGLE_API_KEY;if(!secret)throw Error('Missing configured Gemini key');
const roles=lower==='a2'?['michail','artjom','lena','mara','jan','nora','conrad','older-michail']:['artjom','lena','eva','michail','robert','mara','conrad','doctor','archived-artjom','older-michail','helper-woman'];
const samples=roles.map(speaker=>bindings.find(b=>b.speaker===speaker&&b.text.length>60&&b.text.length<130&&manifest.clips[b.key]?.text===b.text)??bindings.find(b=>b.speaker===speaker&&b.text.length>25&&b.text.length<130&&manifest.clips[b.key]?.text===b.text)).filter(Boolean);
if(lower==='a2')samples.push(...bindings.filter(b=>['Du warst ein Jugendlicher, als wir uns kennengelernt haben.','Du frierst. Soll ich eine zweite Decke holen?','Und heute sehen wir uns endlich wieder.'].includes(b.text)&&manifest.clips[b.key]?.text===b.text));
for(const emotion of ['warm','concerned']){const b=bindings.find(b=>b.emotion===emotion&&b.text.length>35&&manifest.clips[b.key]?.text===b.text);if(b)samples.push(b);}
const output=[],norm=s=>s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'');
for(const b of samples){const clip=manifest.clips[b.key];let result;
 for(let attempt=0;attempt<3;attempt++)try{const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':secret},body:JSON.stringify({contents:[{parts:[{text:'Transcribe the speech exactly in the original language. Return only the transcript, no introduction, translation or commentary.'},{inlineData:{mimeType:'audio/mpeg',data:fs.readFileSync('apps/web/public/'+clip.path).toString('base64')}}]}],generationConfig:{temperature:0,maxOutputTokens:400}}),signal:AbortSignal.timeout(90000)});const data=await r.json();result={status:r.status,transcript:data.candidates?.[0]?.content?.parts?.filter(p=>p.text).map(p=>p.text).join('')?.trim(),...(r.ok?{}:{error:data.error?.status})};break;}catch(e){if(attempt===2)result={error:e.name};}
 const row={key:b.key,speaker:b.speaker,source:b.text,path:clip.path,...result,exact:!!result.transcript&&norm(result.transcript)===norm(b.text)};output.push(row);fs.writeFileSync('.local/german-rework-2026/'+lower+'-transcripts.json',JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(row));if(result.status&&result.status!==200)break;
}
