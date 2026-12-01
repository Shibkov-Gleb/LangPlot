import fs from'node:fs';import{spawnSync}from'node:child_process';
const editions={a1:'long-route-learning-2026',a2:'last-roll-call-learning-2026',b1:'between-stops-learning-2026'},status=process.argv.includes('--status'),record=process.argv.includes('--record');
function run(args){const result=spawnSync(process.execPath,['--env-file=.env','--import','tsx','apps/api/src/generate-voices.ts',...args],{stdio:'inherit',windowsHide:true});if(result.status!==0)process.exit(result.status??1);}
if(!status){
 const accepted=JSON.parse(fs.readFileSync('content/editorial/english-accepted-batches.json','utf8'));
 for(const c of accepted.courses){const state=JSON.parse(fs.readFileSync(c.state,'utf8'));if(state.jobs.some(j=>!j.processed))run(['--course='+c.course,'--edition='+c.edition,'--batch','--harvest-only','--resume-batch='+c.fingerprint,'--require-directed','--write-queue']);}
}
for(const[level,edition]of Object.entries(editions))run(['--course=en-'+level,'--edition='+edition,'--require-directed','--write-queue',...(status||!record?['--dry-run']:['--batch','--concurrency=1','--max-wait-ms=60000'])]);
