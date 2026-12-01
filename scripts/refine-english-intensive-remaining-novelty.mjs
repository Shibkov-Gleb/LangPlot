import{read,write}from'./english-intensive-data.mjs';import{wordUse}from'./english-intensive-language.mjs';
for(const[level,key,n]of[['a1','a1.v13.22',52],['b1','b1.v10.19',20],['b1','b1.v19.19',54]]){
 const p='content/editorial/en-'+level+'-v3/',gs=read(p+'groups.json'),vs=read(p+'vocabulary.json');vs.find(w=>w.key===key).novel=false;
 for(const g of gs){g.newVocabulary=g.newVocabulary.filter(k=>k!==key);if(g.words.includes(key)&&!g.reviewVocabulary.includes(key))g.reviewVocabulary.push(key);}
 write(p+'groups.json',gs);write(p+'vocabulary.json',vs);
}
for(const[level,n,source,title,meaning,speaker,en,ru,line]of[
 ['a1',52,156,'card reader','терминал для банковской карты','person-2bd52022','Yes. The card reader is here.','Да. Терминал для карты здесь.',null],
 ['b1',20,68,'lampshade','абажур','lev','This one must be easier on your eyes. The lampshade points the light down.','Эта, должно быть, глазам приятнее. Абажур направляет свет вниз.',3]
]){
 const p='content/editorial/en-'+level+'-v3/',gs=read(p+'groups.json'),vs=read(p+'vocabulary.json'),key=level+'.extra.'+title.replaceAll(' ','-');
 if(!vs.some(w=>w.key===key))vs.push({key,title,meaning,novel:true});for(const f of['words','newVocabulary'])if(!gs[n-1][f].includes(key))gs[n-1][f].push(key);
 const file=p+'drafts/'+String(n).padStart(3,'0')+'.json',d=read(file),seg=d.units.find(u=>u.source===String(source)).segments[0];let index=line;
 if(index===null){index=seg.lines.findIndex(l=>l[1]===en);if(index<0){index=seg.lines.length;seg.lines.push([speaker,en,ru,'']);}}
 else{seg.lines[index][1]=en;seg.lines[index][2]=ru;}
 d.uses=d.uses.filter(u=>u.key!==key);d.uses.push(wordUse(vs.find(w=>w.key===key),String(source),'main',seg.lines,index,gs[n-1].words.map(k=>vs.find(w=>w.key===k))));
 write(file,d);write(p+'groups.json',gs);write(p+'vocabulary.json',vs);
}
