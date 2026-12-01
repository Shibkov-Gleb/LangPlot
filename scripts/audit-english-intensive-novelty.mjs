import{read,write}from'./english-intensive-data.mjs';import{lexicalForms}from'./english-intensive-language.mjs';
const plain=s=>s.toLowerCase().replace(/\([^)]*\)/g,'').trim(),adjectives=new Set('young old big small tall short long fast slow high low large wide narrow easy hard hot cold warm cool rich poor dark light cheap expensive good bad happy sad strong weak clean dirty early late heavy thin thick deep shallow near'.split(' '));
const knownForms=new Map(),report=[];
// Reviewed by meaning: checked = «клетчатый», shorts = clothing, news, fees/feed,
// job nouns and lexicalized activity nouns are distinct entries, not inflections.
const sameUnit=new Set(['a1.v13.22','v02.09','v15.18','v15.20','v08.19','b1.v10.19','b1.v19.19']);
for(const level of['a1','a2','b1']){const dir='content/editorial/en-'+level+'-v3/',words=read(dir+'vocabulary.json'),groups=read(dir+'groups.json'),changes=[];
 for(const w of words){const title=plain(w.title);if(!/^[a-z]{3,}$/.test(title))continue;const base=knownForms.get(title);if(w.novel&&base&&base!==title){changes.push({key:w.key,title:w.title,base,action:sameUnit.has(w.key)?'review':'distinct-sense-kept'});if(process.argv.includes('--apply')&&sameUnit.has(w.key)){w.novel=false;w.reviewReason='Форма уже знакомой активной единицы: '+base+'.';}}
  for(let form of lexicalForms(title)){if(!adjectives.has(title)&&(form===title+'er'||form===title+'est'))continue;knownForms.set(form,knownForms.get(form)??title);if(form==='canceled')knownForms.set('cancelled',title);if(form==='traveled')knownForms.set('travelled',title);}
 }
 const downgraded=new Set(changes.filter(c=>c.action==='review').map(c=>c.key)),sparse=groups.filter(g=>g.newVocabulary.filter(k=>!downgraded.has(k)).length<10).map(g=>({number:g.number,sources:g.sources,new:g.newVocabulary.filter(k=>!downgraded.has(k)).length}));
 report.push({level,changes,sparse});if(process.argv.includes('--apply')){for(const g of groups){g.newVocabulary=g.words.filter(k=>words.find(w=>w.key===k).novel);g.reviewVocabulary=g.words.filter(k=>!words.find(w=>w.key===k).novel);}write(dir+'vocabulary.json',words);write(dir+'groups.json',groups);}
}
write('.local/english-intensive-2026/novelty-audit.json',report);console.log(report.map(r=>({level:r.level,inflectedForms:r.changes.length,lessonsToCombine:r.sparse.length,examples:r.changes.slice(0,8)})));
