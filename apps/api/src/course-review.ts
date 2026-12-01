// V8 compatibility: existing editions retain their original behavior.
import { readFileSync } from 'node:fs';
import {z} from 'zod';
import { ContentPackageV4,pastReviewTemplates, type PlayablePackage } from '@langplot/shared';
import {readableEditions,editionData,editionForPackage} from './course-editions.js';

const reviewSchema = ContentPackageV4.shape.lesson.shape.reviewTemplates
  .removeDefault()
  .element.array();
const banks = new Map(
  [
    ['en', 'A1'],
    ['en', 'B1'],
    ['de', 'A1'],
    ['de', 'A2'],
    ['de', 'B1'],
    ['es', 'A1'],
    ['es', 'A2'],
    ['es', 'B1'],
  ].map(([language, level]) => [
    language + '/' + level,
    reviewSchema.parse(
      JSON.parse(
        readFileSync(
          new URL(
            '../../../content/courses/' + language + '-' + level!.toLowerCase() + '-review.json',
            import.meta.url,
          ),
          'utf8',
        ),
      ),
    ),
  ]),
);

// Use a shared bank so that a saved lesson does not carry the entire vocabulary.
const editionReviews=new Map(readableEditions.flatMap(e=>{const raw=editionData(e,'review') as Record<string,unknown>|undefined;return raw?[[e.id,{D:reviewSchema.parse(raw.D),F:reviewSchema.parse(raw.F)}] as const]:[]}));
const timelineSchema=z.array(z.object({number:z.number().int().positive(),slug:z.string(),route:z.enum(['D','F']),shared:z.boolean(),templates:reviewSchema}).strict());
const editionTimelines=new Map(readableEditions.flatMap(e=>{const raw=editionData(e,'review-timeline');return raw?[[e.id,timelineSchema.parse(raw)]as const]:[]}));
export function withCourseReview(
  content: PlayablePackage,
  flags: Record<string, boolean> = {},
): PlayablePackage {
  if ((content.schemaVersion !== 4 && content.schemaVersion !== 5 && (content.schemaVersion !== 6 && (content.schemaVersion !== 7 && content.schemaVersion !== 8)))) return content;
  const edition=editionForPackage(content.manifest.id);
  if (edition) {
    if(content.schemaVersion===8&&!flags['review.only']){
      const timeline=editionTimelines.get(edition.id),slug=content.manifest.id.split('.').at(-1)!;
      const available=timeline?pastReviewTemplates(timeline,slug,flags['story.route-f']?'F':'D'):undefined;
      return available?replaceBank(content,available):content;
    }
    if (!flags['review.only']) return content;
    return replaceBank(content,editionReviews.get(edition.id)?.[flags['story.route-f']?'F':'D']??content.lesson.reviewTemplates);
  }
  const { language, level } = content.manifest;
  const bank = banks.get(language + '/' + level);
  if (!bank) return content;
  const prefix = level.toLowerCase();
  const slugPrefix = language === 'en' ? prefix : language + '-' + prefix;
  if (
    !content.manifest.id.startsWith('langplot.' + language + '.' + prefix + '.' + slugPrefix + '-')
  )
    return content;
  return replaceBank(content,bank);
}
function replaceBank(content:Extract<PlayablePackage,{schemaVersion:4|5|6|7|8}>,bank:Extract<PlayablePackage,{schemaVersion:4}>['lesson']['reviewTemplates']):PlayablePackage{
 if((content.schemaVersion === 6 || (content.schemaVersion === 7 || content.schemaVersion === 8)))return{...content,lesson:{...content.lesson,reviewTemplates:bank}};
 if(content.schemaVersion===5)return{...content,lesson:{...content.lesson,reviewTemplates:bank}};
 return{...content,lesson:{...content.lesson,reviewTemplates:bank}};
}
