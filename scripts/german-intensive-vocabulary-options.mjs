import fs from'node:fs';import{read,lemma}from'./german-intensive-data.mjs';
const level=process.argv[2]??'a1',levels=['a1','a2','b1'],known=new Set();
for(const l of levels.slice(0,levels.indexOf(level)+1))for(const name of ['vocabulary','supplements']){const p='content/editorial/de-'+l+'-v4/'+name+'.json';if(fs.existsSync(p))for(const w of read(p))known.add(lemma(w.title));}
console.log(read('.local/german-intensive-20261124/goethe-'+level+'-headwords.json').filter(w=>!known.has(lemma(w.title))).map(w=>w.title).join(' | '));
