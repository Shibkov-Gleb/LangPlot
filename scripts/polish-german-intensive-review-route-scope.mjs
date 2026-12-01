import{read,write}from'./german-intensive-data.mjs';
for(const level of['a1','a2','b1']){
 const root='content/editorial/de-'+level+'-v4/',rows=read(root+'scene-overrides.json'),units=read(root+'units.json');
 for(const[id,row]of Object.entries(rows)){
  if(!row.marks)continue;
  const originalId=id.endsWith('b')?id.slice(0,-1):id;
  const versions=units.flatMap(u=>u.nodes.filter(n=>n.id===originalId).map(n=>({text:n.text,route:u.route})));
  if(new Set(versions.map(v=>v.text)).size>1){const match=versions.find(v=>v.text===row.source);if(match)row.route=match.route;}
 }
 write(root+'scene-overrides.json',rows);
}
