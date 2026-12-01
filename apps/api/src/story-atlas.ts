import { readFileSync } from 'node:fs';
import { StoryAtlas } from '@langplot/shared';
import {readableEditions as runtimeEditions,editionData,editionFor} from './course-editions.js';
export const storyAtlas = StoryAtlas.parse(
  JSON.parse(
    readFileSync(new URL('../../../content/courses/en-a2-story.json', import.meta.url), 'utf8'),
  ),
);
export const storyBackground = storyAtlas.background;

const companionAtlases = new Map(
  (['A1', 'B1'] as const).map((level) => [
    level,
    StoryAtlas.parse(
      JSON.parse(
        readFileSync(
          new URL(
            '../../../content/courses/en-' + level.toLowerCase() + '-story.json',
            import.meta.url,
          ),
          'utf8',
        ),
      ),
    ),
  ]),
);

export function englishAtlas(level: string) {
  if (level === 'A2') return storyAtlas;
  if (level === 'A1' || level === 'B1') return companionAtlases.get(level);
  return undefined;
}

const germanAtlases = new Map(
  ['A1', 'A2', 'B1'].map((level) => [
    level,
    StoryAtlas.parse(
      JSON.parse(
        readFileSync(
          new URL(
            '../../../content/courses/de-' + level.toLowerCase() + '-story.json',
            import.meta.url,
          ),
          'utf8',
        ),
      ),
    ),
  ]),
);
const editionAtlases=new Map(runtimeEditions.flatMap(e=>{const raw=editionData(e,'story');return raw?[[e.id,StoryAtlas.parse(raw)]as const]:[]}));
export function courseAtlas(language: string, level: string, edition = 'legacy') {
  const configured=editionFor(language,level,edition);if(configured&&editionAtlases.has(configured.id))return editionAtlases.get(configured.id);
  return language === 'es'
    ? spanishAtlases.get(level)
    : language === 'de'
      ? germanAtlases.get(level)
      : englishAtlas(level);
}
const spanishAtlases = new Map(
  ['A1', 'A2', 'B1'].map((level) => [
    level,
    StoryAtlas.parse(
      JSON.parse(
        readFileSync(
          new URL(
            '../../../content/courses/es-' + level.toLowerCase() + '-story.json',
            import.meta.url,
          ),
          'utf8',
        ),
      ),
    ),
  ]),
);
