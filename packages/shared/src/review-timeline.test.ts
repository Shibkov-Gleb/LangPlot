import{describe,it,expect}from'vitest';import{pastReviewTemplates,type ReviewChapter}from'./review-timeline';
const t=(skill:string,text:string)=>({skill,prompt:text+' ____',answer:'hier',wrong:['dort','oben']as[string,string],caption:'Восстановите смысл',feedback:'Разбор',practice:{hint:'Вспомните ситуацию',solution:{text:text+' hier',translation:'Полный перевод',explanation:'Разбор'}}});
const chapters:ReviewChapter[]=[
 {number:1,slug:'first',route:'D',shared:true,templates:[t('old-word','First'),t('rule','First rule')]},
 {number:2,slug:'technical',route:'D',shared:false,templates:[t('tech','Technical')]},
 {number:2,slug:'people',route:'F',shared:false,templates:[t('people','People')]},
 {number:3,slug:'join',route:'D',shared:true,templates:[t('rule','Current rule')]},
 {number:4,slug:'future',route:'D',shared:true,templates:[t('future','Spoiler'),t('rule','Future rule')]}
];
describe('contextual review timeline',()=>{
 it('includes earlier mistakes without exposing future material',()=>{const bank=pastReviewTemplates(chapters,'join','D')!;expect(bank.map(t=>t.skill)).toEqual(['old-word','rule','tech']);expect(bank.find(t=>t.skill==='rule')?.prompt).toBe('Current rule ____');expect(JSON.stringify(bank)).not.toContain('Spoiler');});
 it('keeps the two investigation paths separate',()=>{const bank=pastReviewTemplates(chapters,'join','F')!;expect(bank.map(t=>t.skill)).toContain('people');expect(bank.map(t=>t.skill)).not.toContain('tech');});
 it('has no access to the other path while on a branch',()=>{expect(pastReviewTemplates(chapters,'technical','D')?.map(t=>t.skill)).toEqual(['old-word','rule','tech']);});
 it('retains complete feedback for a scheduled review',()=>{expect(pastReviewTemplates(chapters,'first','D')?.[0]?.practice?.solution.translation).toBe('Полный перевод');});
 it('does not substitute an unrelated edition for an unknown pinned package',()=>{expect(pastReviewTemplates(chapters,'missing','D')).toBeUndefined();});
});
