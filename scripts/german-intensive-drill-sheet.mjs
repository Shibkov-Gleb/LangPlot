import{batch}from'./german-intensive-batch.mjs';
/** Hand-authored independent sentences; captions never include the completed German model. */
export function sheet(level,text){const b=batch(level);for(const row of text.trim().split('\n').filter(Boolean)){const[k,de,ru,answer,wrong,caption]=row.split('|');b.drills([k,de,ru,answer,caption??'Новая учебная ситуация по теме сцены. Выберите выражение по смыслу и форме.',wrong].join('|'));}}
