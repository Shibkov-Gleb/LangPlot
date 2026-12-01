import type {ContentPackageV4} from './content';

type Template=ContentPackageV4['lesson']['reviewTemplates'][number];
export type ReviewChapter={number:number;slug:string;route:'D'|'F';shared:boolean;templates:Template[]};

/** Only earlier/current chapters of the pinned route can supply an in-lesson review. */
export function pastReviewTemplates(chapters:ReviewChapter[],slug:string,route:'D'|'F'):Template[]|undefined{
 const current=chapters.find(c=>c.slug===slug);
 if(!current)return undefined;
 const eligible=chapters.filter(c=>c.number<=current.number&&(c.shared||c.route===route)).sort((a,b)=>a.number-b.number);
 // A grammar rule can recur. Use the most recent available context, never a future one.
 return [...new Map(eligible.flatMap(c=>c.templates).map(t=>[t.skill,t])).values()];
}
