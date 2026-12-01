import fs from'node:fs';import{read,write}from'./english-intensive-data.mjs';
const dir='content/editorial/en-a1-v3/',all=read(dir+'vocabulary.json'),groups=read(dir+'groups.json'),grammarWords=all.filter(w=>w.reviewReason?.includes('как грамматика')),removed=new Set(grammarWords.map(w=>w.key));
const put=all.filter(w=>/^put \((upright|flat)\)$/.test(w.title));if(put.length===2){put[0].title='put';put[0].meaning='ставить, класть, помещать — общий английский глагол';removed.add(put[1].key);}
const words=all.filter(w=>!removed.has(w.key));
for(const w of words){if(w.title==='drive / go by vehicle'){w.title='drive';w.meaning='вести машину; ехать за рулём';}if(w.title==='above / up')w.meaning='над, выше / вверх';if(w.title==='below / down')w.meaning='под, ниже / вниз';if(w.title==='be broken'){w.novel=false;w.reviewReason='Закрепление уже знакомого broken с глаголом be, без нового значения.';}}
for(const g of groups){g.words=g.words.filter(k=>!removed.has(k));g.newVocabulary=g.words.filter(k=>words.find(w=>w.key===k).novel);g.reviewVocabulary=g.words.filter(k=>!words.find(w=>w.key===k).novel);}
groups[5].grammarKeys=[...new Set([...groups[5].grammarKeys,'a1.g20'])];groups[7].grammarKeys=groups[7].grammarKeys.map(k=>k==='a1.g20'?'a1.g21':k);
const ledger=grammarWords.map(w=>({key:w.key,title:w.title,meaning:w.meaning,coveredBy: /^(my|your|his|her|our|their)/i.test(w.title)?'a1.g21':'a1.g03'}));if(put.length===2)ledger.push({key:put[1].key,title:'put (flat)',meaning:put[1].meaning,coveredBy:put[0].key});
const prior=fs.existsSync(dir+'grammar-vocabulary.json')?read(dir+'grammar-vocabulary.json'):[];
write(dir+'vocabulary.json',words);write(dir+'groups.json',groups);write(dir+'grammar-vocabulary.json',[...new Map([...prior,...ledger].map(w=>[w.key,w])).values()]);console.log('Removed redundant English pronoun/put entries:',removed.size,'; concepts retained in grammar or one common verb.');
