import fs from 'node:fs';
import assert from 'node:assert/strict';
import {read} from './english-intensive-data.mjs';
// Rough generator output is deliberately never a publication fallback.
export function acceptedDraft(directory,name,{sealed=false}={}){
 const manual=directory+'drafts/'+name+'.json';
 if(fs.existsSync(manual)){
  const d=read(manual);
  if(d.editorial?.manual||(sealed&&d.editorial?.revision===7&&d.editorial?.reviewed&&d.editorial?.editorReviewed))return d;
 }
 const polished=directory+'polished/'+name+'.json';
 assert(!sealed&&fs.existsSync(polished),'Missing accepted editorial scene '+directory+name);
 const d=read(polished);
 assert(d.editorial?.revision===7&&d.editorial?.reviewed===true&&d.editorial?.editorReviewed===true,'Scene needs editorial acceptance '+name);
 return d;
}
