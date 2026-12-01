import fs from'node:fs';
for(const level of['a1','b1']){
 const dir='content/editorial/en-'+level+'-v2/',examples=JSON.parse(fs.readFileSync(dir+'examples.json','utf8')),rows=fs.readFileSync(dir+'context-examples.txt','utf8').split(/\r?\n/).filter(l=>l&&!l.startsWith('#'));
 for(const line of rows){const[keys,en]=line.split('|');if(!en)throw Error(line);for(const key of keys.split(','))examples[level+'.'+key]={en,source:'authored-independent-context'};}
 fs.writeFileSync(dir+'examples.json',JSON.stringify(examples,null,2)+'\n');
 const source=JSON.parse(fs.readFileSync(dir+'source.json','utf8'));const missing=source.vocabulary.filter(n=>!examples[n.key]);if(missing.length)throw Error('Missing '+JSON.stringify(missing));
 console.log(level,Object.keys(examples).length,'complete');
}
