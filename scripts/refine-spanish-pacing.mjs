import fs from 'node:fs';
const read=p=>JSON.parse(fs.readFileSync(p));
for(const level of ['a1','a2','b1']){
 const dir='content/editorial/es-'+level+'-v2/',groups=read(dir+'play-groups.json'),metrics=read(dir+'metrics.json').filter(m=>!m.slug.endsWith('b')),units=read(dir+'units.json'),authored=new Map();
 if(fs.existsSync(dir+'pacing-refinement.json'))throw Error('Pacing already refined: '+level);
 for(const f of fs.readdirSync(dir+'dialogue-drafts'))for(const u of read(dir+'dialogue-drafts/'+f).units)authored.set(u.source,u);
 const weight=n=>{const u=units.find(u=>u.number===n&&u.route==='D'),b=authored.get(String(n));return (b?.lines.reduce((sum,l)=>sum+l.text.split(/\s+/).length,0)??40)/({a1:75,a2:95,b1:115}[level])+u.block.words.length*.3+.5;};
 const pieces=[];
 for(const [i,ns]of groups.entries()){
  const minutes=metrics[i].estimatedMinutes;
  if(minutes>16.5&&ns.length>1&&!(level==='b1'&&ns[0]>=173)){
   let cut=1,score=Infinity;for(let j=1;j<ns.length;j++){const a=ns.slice(0,j).reduce((s,n)=>s+weight(n),0),b=ns.slice(j).reduce((s,n)=>s+weight(n),0),v=Math.max(a,b)+Math.abs(a-b)*.25;if(v<score){cut=j;score=v;}}
   const total=ns.reduce((s,n)=>s+weight(n),0),left=ns.slice(0,cut),right=ns.slice(cut);for(const part of [left,right])pieces.push({ns:part,minutes:(minutes-1.5)*part.reduce((s,n)=>s+weight(n),0)/total+1.5});
  }else pieces.push({ns,minutes});
 }
 const alt=n=>units.some(u=>u.number===n&&u.route==='F'),section=n=>units.find(u=>u.number===n&&u.route==='D').section;
 const combined=[];for(const piece of pieces){const previous=combined.at(-1);if(previous&&(previous.minutes<8.5||piece.minutes<8.5)&&previous.minutes+piece.minutes-1.5<=15.5&&section(previous.ns[0])===section(piece.ns[0])&&alt(previous.ns[0])===alt(piece.ns[0])&&!(level==='b1'&&piece.ns[0]>=173)){previous.ns.push(...piece.ns);previous.minutes+=piece.minutes-1.5;}else combined.push(piece);}
 fs.writeFileSync(dir+'pacing-refinement.json',JSON.stringify({before:groups,after:combined.map(p=>p.ns),estimates:combined.map(p=>Number(p.minutes.toFixed(1)))},null,2)+'\n');
 fs.writeFileSync(dir+'play-groups.json',JSON.stringify(combined.map(p=>p.ns),null,2)+'\n');console.log(level,groups.length,'→',combined.length);
}
