import { readFileSync } from 'node:fs';
import {readableEditions as runtimeEditions,editionData} from './course-editions.js';
import {
  LanguageSupport,
  languageSupportIndex,
  GrammarAnnotations,
  grammarAnnotationsIndex,
} from '@langplot/shared';

const supports = ['en', 'de', 'es'].flatMap((language) =>
  ['a1', 'a2', 'b1'].map((level) =>
    LanguageSupport.parse(
      JSON.parse(
        readFileSync(
          new URL(
            '../../../content/courses/' + language + '-' + level + '-language-support.json',
            import.meta.url,
          ),
          'utf8',
        ),
      ),
    ),
  ),
);
const languageSupport = {
  // Edition support is appended; immutable legacy translations remain addressable.
  ...supports[0]!,
  lines: supports.flatMap((support) => support.lines),
  vocabulary: supports.flatMap((support) => support.vocabulary),
};
for(const e of runtimeEditions){const raw=editionData(e,'language-support');if(raw){const support=LanguageSupport.parse(raw);supports.push(support);languageSupport.lines.push(...support.lines);}}
const projectors = new Map(
  supports.flatMap((support) => {
    const project = languageSupportIndex(support);
    return [...new Set(support.lines.map((line) => line.packageId))].map(
      (id) => [id, project] as const,
    );
  }),
);
export const supportLesson: ReturnType<typeof languageSupportIndex> = (
  packageId,
  sceneId,
  view,
  answers,
) => projectors.get(packageId)?.(packageId, sceneId, view, answers) ?? view;
const storyLines = new Map(
  languageSupport.lines.map((line) => [line.packageId + '\0' + line.sceneId, line]),
);
export function translateStoryLine(packageId: string, sceneId: string, source: string) {
  const line = storyLines.get(packageId + '\0' + sceneId);
  return line?.source === source ? line.translation : undefined;
}
export const supportGrammar = grammarAnnotationsIndex(
  GrammarAnnotations.parse(
    JSON.parse(
      readFileSync(
        new URL('../../../content/courses/en-a2-grammar-marks.json', import.meta.url),
        'utf8',
      ),
    ),
  ),
);
const examples = new Map(
  supports.flatMap((support) =>
    support.vocabulary.map(
      (word) =>
        [
          support.language + '\0' + support.level + '\0' + word.title + '\0' + word.meaning,
          word.example,
        ] as const,
    ),
  ),
);
const packageExamples=new Map(supports.flatMap(support=>{
 const words=new Map(support.vocabulary.map(w=>[w.title+'\0'+w.meaning,w.example]));
 return [...new Set(support.lines.map(l=>l.packageId))].map(id=>[id,words]as const);
}));
export const independentExample = (
  title: string,
  meaning: string,
  language: string,
  level: string,
  packageId?:string,
) => packageId?packageExamples.get(packageId)?.get(title+'\0'+meaning):examples.get(language + '\0' + level + '\0' + title + '\0' + meaning);
