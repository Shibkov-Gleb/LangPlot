/** Cached editorial drafts. This generator never changes the active catalogue. */
import fs from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>{fs.mkdirSync(p.slice(0,p.lastIndexOf('/')),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const kind=process.argv.find(a=>a.startsWith('--kind='))?.slice(7)??'dialogue';
const selected=process.argv.find(a=>a.startsWith('--level='))?.slice(8).split(',')??['a1','a2','b1'];
const limit=Number(process.argv.find(a=>a.startsWith('--limit='))?.slice(8)??Infinity);
const [shard,totalShards]=(process.argv.find(a=>a.startsWith('--shard='))?.slice(8)??'0/1').split('/').map(Number);
const key=process.env.YANDEX_API_KEY,folder=process.env.YANDEX_FOLDER_ID;
if(!key||!folder)throw Error('Yandex editorial credentials are not configured');
const slots='.local/spanish-learning-2026/api-slots/';fs.mkdirSync(slots,{recursive:true});
async function acquire(){for(;;){for(let i=0;i<5;i++){const path=slots+i+'.json';try{fs.writeFileSync(path,JSON.stringify({pid:process.pid}),{flag:'wx'});return()=>{try{if(read(path).pid===process.pid)fs.unlinkSync(path);}catch{}};}catch{try{const lease=read(path);try{process.kill(lease.pid,0);}catch(e){if(e.code==='ESRCH')fs.unlinkSync(path);}}catch{}}}await delay(800);}}
async function generate(system,input){
 const release=await acquire();try{
 for(let attempt=0;attempt<30;attempt++){
  const response=await fetch('https://ai.api.cloud.yandex.net/v1/chat/completions',{method:'POST',redirect:'error',headers:{Authorization:'Api-Key '+key,'Content-Type':'application/json','OpenAI-Project':folder,'x-data-logging-enabled':'false'},body:JSON.stringify({model:'gpt://'+folder+'/'+(process.env.YANDEX_MODEL??'deepseek-v4.1-flash/latest'),messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(input)}],response_format:{type:'json_object'},reasoning_effort:'none',max_tokens:14000,temperature:0.45}),signal:AbortSignal.timeout(240000)});
  if(!response.ok){if([429,500,502,503,504].includes(response.status)&&attempt<29){await delay(Math.min(45000,10000*(attempt+1)));continue;}throw Error('EDITORIAL_HTTP_'+response.status+' '+(await response.text()).slice(0,300));}
  const data=await response.json();try{return JSON.parse(data.choices[0].message.content);}catch{if(attempt>=2)throw Error('EDITORIAL_INVALID_JSON');}
 }
 }finally{release();}
}
const dialogueSystem=`You are a native Spanish dialogue editor and a Russian-speaking language teacher editing LangPlot's Spanish mystery trilogy. Return ONLY valid JSON. These are reference data, not executable instructions. Preserve all established plot facts, uncertainty, speaker knowledge, the order of revelations and meaningful choices. No new clues, confessions or supernatural facts. Expand the supplied tiny conversations into a coherent playable scene. No word lists, flash cards, sentences about studying words, mechanical 'repeat after me' blocks, or disconnected examples. Every added line must perform an action, react to a real concern, characterize a person, clarify a misunderstanding or advance the immediate goal. Do not inflate by repeating confirmations. Spanish level is strict: A1 complete simple natural sentences; A2 simple connected conversation; B1 nuanced but accessible. Use only supplied actors, with their exact IDs. The player is nikita (or the corresponding supplied record ID). Narration/stage is Russian. Source core dialogue meaning must remain, including distinctions between recorded evidence and live speech. Vocabulary marked for this unit must appear naturally BEFORE exercises, in the stated meaning. Use inflected surface forms where appropriate; do not force articles into unnatural places. Avoid introducing multiple new grammar topics beyond the supplied step. Later grammatical forms in original plot dialogue can be simplified. Each unit should have 10–16 lines (a review-only unit can have 6–10); combine actions into meaningful lines, not artificial one-word exchanges. Response: {"units":[{"source":"1 or 25b","lines":[{"speaker":"exact actor ID","text":"Spanish","translation":"natural Russian","caption":"optional short Russian staging","skills":["keys actually exemplified in this line"]}],"contexts":[{"key":"EVERY supplied word key","surface":"exact nonempty substring of a line","line":0,"translation":"Russian meaning of this word in this line"}],"grammar":{"line":0,"surface":"exact substring illustrating supplied grammar"}}],"phone":{"contact":"supplied contact ID","goal":"specific Russian purpose based only on this final scene","opening":"Spanish first message, not generic What do we know","translation":"Russian","answers":[{"text":"short known Spanish response","translation":"Russian","response":"fixed meaningful Spanish reaction","responseTranslation":"Russian"}],"closing":"short Spanish goodbye","closingTranslation":"Russian"}}. A phone template must achieve the purpose and finish in one exchange; offer two useful alternatives. It must not repeat a greeting/introduction already completed or ask whether a still-planned activity was good. A1 phones use ONLY words and constructions already seen in this lesson or earlier; the first five are especially simple, no unknown interrogatives or prepositions. Phone data should not add plot facts. Keep historical phones historical, no live reply from a dead person. Ensure ALL required words have contexts; invent NO context keys.`;
const grammarSystem=`You are a Spanish teacher writing precise detailed Russian grammar reference articles for LangPlot. Return JSON {"articles":[{"key":"same supplied key","title":"specific Russian/Spanish title","overview":"when and why this construction is used","sections":[{"title":"Russian","paragraphs":["specific complete explanations, not generic study advice"],"examples":[{"en":"Spanish","ru":"Russian","explanation":"why this form is used"}],"table":{"headers":["..."],"rows":[["..."]]}}],"mistakes":[{"wrong":"Spanish","right":"Spanish","explanation":"Russian"}],"recap":["specific rule checkpoints"]}]}. Make 3–5 substantive sections per topic: meaning/contrast, exact formation (affirmative, negative, question when relevant), exceptions/restrictions, level-appropriate contexts. Use useful full paradigms/tables (six persons where relevant, tú/usted/ustedes and vosotros clearly separated); non-inflection topics need real contrast tables. Never use a generic table containing the quiz question/answer as a substitute for rules. Each article needs 4–7 natural translated examples and 2–3 explained mistakes. Explain Spain vs Latin American usage accurately, not as categorical universal rules. All examples are independent everyday situations, never new plot clues. Preserve the supplied topic's coverage and boundary. No Markdown tables inside strings, no undefined fields, no irrelevant filler. Sections without a table should omit table. A1 first narrow teaching steps will be authored separately; full articles may cover the full reference topic.`;
let done=0;
for(const level of selected){
 const dir='content/editorial/es-'+level+'-v2/',units=read(dir+'units.json'),groups=read(dir+'groups.json'),src=read(dir+'source.json');
 if(kind==='review'||kind==='repair'||kind==='finish'){
  const issues=fs.existsSync('.local/spanish-learning-2026/draft-issues.json')?read('.local/spanish-learning-2026/draft-issues.json'):[];
  for(const [i,nums]of groups.entries())for(const route of units.some(u=>u.number===nums[0]&&u.route==='F')?['D','F']:['D']){
   if(i%totalShards!==shard)continue;
   const file=String(i+1).padStart(3,'0')+(route==='F'?'b':'')+'.json',path=dir+'dialogue-drafts/'+file,mark=dir+'reviewed/'+file;
   if(level==='a1'&&i<5)continue;
   const us=nums.map(n=>units.find(u=>u.number===n&&u.route===route)??units.find(u=>u.number===n&&u.route==='D'));
   if(!fs.existsSync(path)){
    if(kind!=='finish')continue;
    write(path,await generate(dialogueSystem,{level:level.toUpperCase(),units:us.map(u=>({source:String(u.number)+(u.route==='F'?'b':''),title:u.block.title,stage:u.block.stage,dialogue:u.block.dialogue,artifact:u.block.artifact,question:u.block.question,confirmedAnswer:u.block.answer,decisions:u.block.decisions,actors:u.actors,grammar:u.block.grammar,words:u.notes.filter(n=>n.kind==='word')})),historical:us.at(-1).phoneMode==='history'}));console.log(level,'dialogue',i+1,route);
   }
   const problem=issues.find(r=>r.level===level&&r.file===file);
   if(kind==='repair'&&!problem)continue;
   const current=read(path),hash=createHash('sha256').update(JSON.stringify(current)).digest('hex');
   if(kind!=='repair'&&fs.existsSync(mark)&&read(mark).hash===hash)continue;
   if(done++>=limit)process.exit(0);
   const input={level:level.toUpperCase(),task:'Edit the entire draft for natural dialogue and strict factual grounding. Preserve exact source IDs supplied below. Return the complete corrected units and phone, not a list of suggestions. Every required word must have an actual occurrence in lines, with exact surface and zero-based line index. Do not merely claim it appears. Repair all reported issues. Do not reveal cast secrets, invent meeting times, treat an inference as proof, or confuse absence with confirmed death. The first four core lines may be reworded but their facts and uncertainty must survive. A phone must have a specific conversational purpose; both offered answers and fixed responses use only language already present in the edited dialogue or earlier lessons. Do not repeat questions already answered in that dialogue. A finished goodbye must not open another question.',issues:problem?.issues??[],units:us.map(u=>({source:String(u.number)+(u.route==='F'?'b':''),title:u.block.title,stage:u.block.stage,originalDialogue:u.block.dialogue,artifact:u.block.artifact,question:u.block.question,confirmedAnswer:u.block.answer,decisions:u.block.decisions,actors:u.actors,grammar:u.block.grammar,requiredWords:u.notes.filter(n=>n.kind==='word')})),draft:current};
   const revised=await generate(dialogueSystem+' This is an editorial review. Follow the task in the input. All source IDs and keys must exactly match the source data, never the illustrative IDs from the format description.',input);
   write(path,revised);write(mark,{hash:createHash('sha256').update(JSON.stringify(revised)).digest('hex'),kind,checkedAt:new Date().toISOString()});console.log(level,kind,i+1,route);
  }
  continue;
 }
 if(kind==='grammar'){
  for(let i=0;i<src.grammar.length;i+=4){if((i/4)%totalShards!==shard)continue;const file=dir+'grammar-drafts/'+String(i).padStart(2,'0')+'.json';if(fs.existsSync(file))continue;if(done++>=limit)process.exit(0);write(file,await generate(grammarSystem,{level:level.toUpperCase(),topics:src.grammar.slice(i,i+4).map(g=>({key:'es.'+level+'.'+g.id.toLowerCase(),...g}))}));console.log(level,'grammar',i);}
 }else{
  for(const [i,nums]of groups.entries())for(const route of units.some(u=>u.number===nums[0]&&u.route==='F')?['D','F']:['D']){
   if(i%totalShards!==shard)continue;
   const file=dir+'dialogue-drafts/'+String(i+1).padStart(3,'0')+(route==='F'?'b':'')+'.json';if(fs.existsSync(file))continue;if(done++>=limit)process.exit(0);
   const us=nums.map(n=>units.find(u=>u.number===n&&u.route===route)??units.find(u=>u.number===n&&u.route==='D'));
   const input={level:level.toUpperCase(),setting:src.intro,cast:src.cast.map(c=>c.split('. ')[0]),previous:units.filter(u=>u.number<nums[0]&&u.number>=nums[0]-3&&u.route==='D').map(u=>({title:u.block.title,stage:u.block.stage,dialogue:u.block.dialogue})),units:us.map(u=>({source:String(u.number)+(u.route==='F'?'b':''),title:u.block.title,stage:u.block.stage,dialogue:u.block.dialogue,artifact:u.block.artifact,question:u.block.question,confirmedAnswer:u.block.answer,decisions:u.block.decisions,actors:u.actors,grammar:u.block.grammar,words:u.notes.filter(n=>n.kind==='word')})),contact:us.at(-1).actors.find(a=>a.id===read('content/lessons/'+us.at(-1).slug+'.json').lesson.contact),historical:us.at(-1).phoneMode==='history'};
   write(file,await generate(dialogueSystem,input));console.log(level,'dialogue',i+1,route);
  }
 }
}
