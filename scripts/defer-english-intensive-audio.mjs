import{read,write}from'./english-intensive-data.mjs';
for(const level of['a1','a2','b1']){
 const path='content/editorial/en-'+level+'-v3/edition.json',edition=read(path);
 edition.audio={status:'deferred',decision:'user',date:'2026-11-23',reason:'Пользователь попросил пока не делать аудио после ответа провайдера HTTP 402. Существующие записи сохранены; новые записи не генерируются.'};
 write(path,edition);
}
