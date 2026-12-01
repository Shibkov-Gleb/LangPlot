import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import raw from '../../../content/courses/en-a2-story.json';
import catalog from '../../../content/courses/catalog.json';
import { PlayablePackage } from './content';
import { initialState } from './engine';
import { StoryAtlas, storyProjection, type StoryRun } from './story';
import { selectStoryTimeline, type TimedStoryRun } from './story-timeline';
const atlas = StoryAtlas.parse(raw);
const entries = catalog[0]!.sections.flatMap((section) =>
  section.lessons.flatMap((entry) =>
    ('routes' in entry && entry.routes ? entry.routes : [entry]).map((v) => ({
      number: entry.number,
      slug: v.slug!,
      route: 'route' in v ? (v.route as 'D' | 'F') : undefined,
    })),
  ),
);
const contents = entries.map((entry) => ({
  ...entry,
  content: PlayablePackage.parse(
    JSON.parse(readFileSync('content/lessons/' + entry.slug + '.json', 'utf8')),
  ),
}));
function run(slug: string, visited: string[], finished = false): StoryRun {
  const c = contents.find((c) => c.slug === slug)!;
  return {
    ...c,
    state: { ...initialState(c.content), visited, sceneId: finished ? 'end' : visited.at(-1)! },
  };
}
const project = (runs: StoryRun[]) => storyProjection(atlas, runs, () => undefined, 'play');
describe('observed story journal', () => {
  it('covers every chapter, route and referenced source with local artwork', () => {
    expect(atlas.chapters).toHaveLength(105);
    expect(new Set(atlas.chapters.map((c) => c.packageId))).toEqual(
      new Set(contents.map((c) => c.content.manifest.id)),
    );
    for (const row of [...atlas.chapters, ...atlas.discoveries])
      for (const source of row.sources) {
        const c = contents.find((c) => c.content.manifest.id === source.packageId)!;
        expect(c, source.packageId).toBeDefined();
        expect(
          c.content.scenes.find((s) => s.id === source.sceneId)?.text,
          source.packageId + '/' + source.sceneId,
        ).toBe(source.text);
      }
    for (const page of atlas.prologue)
      expect(existsSync('apps/web/public' + page.image)).toBe(true);
    for (const c of atlas.characters)
      if (c.portrait) expect(existsSync('apps/web/public' + c.portrait)).toBe(true);
  });
  it('starts with a clear premise and only the initially introduced people', () => {
    const story = project([]);
    expect(story.current).toBeNull();
    expect(story.chapters).toEqual([]);
    expect(story.discoveries).toEqual([]);
    expect(story.characters.map((c) => c.id)).toEqual(['lev', 'ilya', 'owen', 'mae', 'anna']);
    expect(story.prologue[0]?.paragraphs.join(' ')).toContain('23 года');
    expect(JSON.stringify(story)).not.toContain('Мэй признаёт');
  });
  it('reveals the first voice, questions and identities only after their scenes', () => {
    const before = project([run('last-row', ['arrival', 'line-1'])]);
    expect(before.characters.some((c) => c.id === 'dot')).toBe(false);
    expect(before.questions).toEqual([]);
    expect(before.chapters[0]?.recap).toBeUndefined();
    const heard = project([run('last-row', ['arrival', 'line-1', 'line-4', 'line-5'])]);
    expect(heard.characters.some((c) => c.id === 'dot')).toBe(true);
    expect(heard.questions.map((q) => q.id)).toContain('who-answered');
    expect(heard.discoveries.some((d) => d.id === 'first-response')).toBe(false);
    const seen = project([run('last-row', ['line-4', 'line-5', 'line-6', 'kept'])]);
    expect(seen.discoveries.map((d) => d.id)).toContain('first-response');
    expect(seen.discoveries.map((d) => d.id)).toContain('ticket-kept');
    expect(seen.discoveries.map((d) => d.id)).not.toContain('ticket-given');
    expect(seen.characters.find((c) => c.id === 'dot')?.facts).toEqual([
      expect.objectContaining({ id: 'first-response' }),
    ]);
  });
  it('requires exact pinned dialogue and treats an answer as testimony', () => {
    const old = run('last-row', ['line-5']);
    old.content = structuredClone(old.content);
    old.content.scenes.find((s) => s.id === 'line-5')!.text = 'Different words.';
    expect(project([old]).questions).toEqual([]);
    const story = project([
      run('last-row', ['line-5']),
      run('episode-47', ['line-0', 'line-2', 'line-4']),
    ]);
    expect(story.questions.some((q) => q.id === 'who-answered')).toBe(false);
    expect(story.discoveries.find((d) => d.id === 'mae-used-tape')?.kind).toBe('testimony');
    expect(
      story.characters.find((c) => c.id === 'mae')?.facts.some((f) => f.id === 'mae-used-tape'),
    ).toBe(true);
  });
  it('keeps incompatible rescue outcomes and endings apart', () => {
    for (const [prefix, id] of [
      ['consequence-a-a', 'owen-rescued-aa'],
      ['consequence-a-b', 'owen-rescued-ab'],
      ['consequence-b-a', 'owen-rescued-ba'],
      ['consequence-b-b', 'owen-died'],
    ]) {
      const c = contents.find((c) => c.slug === 'episode-73')!.content;
      const visited = c.scenes.filter((s) => s.id.startsWith(prefix! + '-')).map((s) => s.id);
      expect(
        project([run('episode-73', visited)])
          .discoveries.filter((d) => d.id.startsWith('owen-rescued') || d.id === 'owen-died')
          .map((d) => d.id),
      ).toEqual([id]);
      expect(
        project([run('episode-73', visited)]).characters.find((c) => c.id === 'owen')?.role,
      ).toContain(id === 'owen-died' ? 'погиб' : 'Водитель');
      const current = project([run('episode-73', visited)]);
      expect(current.current?.context).toContain(
        current.discoveries.find((d) => d.id === id)!.text,
      );
    }
    for (const [path, id] of [
      ['h', 'public-ending'],
      ['f', 'families-ending'],
      ['p', 'personal-ending'],
    ]) {
      const c = contents.find((c) => c.slug === 'episode-85')!.content;
      const visited = c.scenes
        .filter((s) => s.id.startsWith('ending-' + path + '-'))
        .map((s) => s.id);
      expect(project([run('episode-85', visited)]).discoveries.map((d) => d.id)).toEqual([id]);
    }
  });
});
describe('story chronology', () => {
  const timed = (slug: string, start: number, end: number, finished = true): TimedStoryRun => ({
    ...run(slug, ['arrival'], finished),
    id: slug + '-' + start,
    createdAt: new Date(start * 1000),
    updatedAt: new Date(end * 1000),
  });
  it('uses only completed preceding runs from before the selected attempt', () => {
    const original = timed('last-row', 1, 2),
      replay = timed('last-row', 30, 31),
      current = timed('tea-at-the-door', 10, 11, false),
      future = timed('small-word', 20, 21);
    expect(
      selectStoryTimeline([original, replay, current, future], current).runs.map((r) => r.id),
    ).toEqual([original.id, current.id]);
    expect(selectStoryTimeline([original, replay, current, future], original).runs).toEqual([
      original,
    ]);
  });
  it('does not combine another route or a later common chapter on the old route', () => {
    const d = timed('episode-31d', 1, 2),
      lateD = timed('episode-47', 3, 4),
      f = timed('episode-31f', 10, 11);
    expect(selectStoryTimeline([d, lateD, f]).runs.map((r) => r.id)).toEqual([f.id]);
    expect(selectStoryTimeline([d, f], d).runs).toEqual([d]);
  });
  it('excludes review-only runs from course progress', () => {
    const a = timed('last-row', 1, 2),
      review = timed('episode-90', 3, 4);
    review.state.flags['review.only'] = true;
    expect(selectStoryTimeline([a, review]).runs.map((r) => r.id)).toEqual([a.id]);
    const finale = timed('episode-90', 2, 3),
      later = timed('episode-90', 8, 9);
    review.createdAt = new Date(5000);
    review.updatedAt = new Date(6000);
    expect(selectStoryTimeline([a, finale, review, later], review).runs.map((r) => r.id)).toEqual([
      a.id,
      finale.id,
    ]);
  });
  it('keeps common chapters before a later course fork', () => {
    const common = { ...timed('last-row', 1, 2), number: 50 };
    const fork = { ...timed('episode-31f', 3, 4), number: 71 };
    fork.state.flags['story.route-f'] = true;
    expect(selectStoryTimeline([common, fork], fork).runs.map((r) => r.number)).toEqual([50, 71]);
  });
});
