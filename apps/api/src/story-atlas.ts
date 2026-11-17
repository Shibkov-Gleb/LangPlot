import { readFileSync } from 'node:fs';
import { StoryAtlas } from '@langplot/shared';
export const storyAtlas = StoryAtlas.parse(
  JSON.parse(
    readFileSync(new URL('../../../content/courses/en-a2-story.json', import.meta.url), 'utf8'),
  ),
);
export const storyBackground = storyAtlas.background;
