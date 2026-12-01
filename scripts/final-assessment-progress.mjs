import fs from'node:fs';import{pathToFileURL}from'node:url';
import{root,editorial,read,hash}from'./assessment-data.mjs';import{issuesFor}from'./generate-final-assessments.mjs';
import{needsMetadataAudit}from'./final-assessment-metadata-audit.mjs';
export function progress(rows=read(root+'index.json')){
 const courses={},pending=[];let ready=0,drafted=0,reviewed=0,translated=0,completePackages=0;
 for(const row of rows){const input=read(root+'inputs/'+row.slug+'.json'),file=editorial+'drafts/'+row.slug+'.json',draft=fs.existsSync(file)?read(file):{},byId=new Map((draft.questions??[]).map(q=>[q.id,q]));let complete=0;const left=[];
  const course=courses[row.language+'-'+row.level]??={packages:0,questions:0,drafted:0,ready:0,completePackages:0};course.packages++;course.questions+=input.questions.length;
  for(const s of input.questions){const q=byId.get(s.id),local=q&&draft.hash===row.hash&&!issuesFor(q,s,input).length&&draft.questionIssues?.[q.id]?.hash!==hash(q);if(local){drafted++;course.drafted++;}const native=local&&draft.reviewed?.[q.id]===hash(q),ru=native&&draft.translationReviewVersion===2&&draft.translationReviewed?.[q.id]===hash(q)&&!needsMetadataAudit(q,draft);if(native)reviewed++;if(ru){translated++;ready++;complete++;course.ready++;}else left.push({id:s.id,stage:!local?'authoring':!native?'native':needsMetadataAudit(q,draft)?'metadata':'translation'});}
  if(complete===input.questions.length){completePackages++;course.completePackages++;}else pending.push({slug:row.slug,left});
 }
 return{packages:rows.length,completePackages,questions:rows.reduce((n,r)=>n+r.questions,0),drafted,reviewed,translated,ready,courses,pending};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const result=progress();console.log(JSON.stringify({...result,pending:process.argv.includes('--details')?result.pending.slice(0,4):result.pending.length},null,2));}
