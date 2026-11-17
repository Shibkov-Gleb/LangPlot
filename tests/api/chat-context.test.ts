import { describe, expect, it } from 'vitest';
import source from '../../content/lessons/last-row.json';
import { ContentPackageV2 } from '../../packages/shared/src/content';
import { initialState } from '../../packages/shared/src/engine';
import { characterContext, selectStoryMemory } from '../../apps/api/src/chat-context';
describe('Character context', () => {
  it('uses the course level, correct contact and selected ticket opening', () => {
    const content = ContentPackageV2.parse(source);
    content.scenes.find((scene) => scene.id === 'line-1')!.caption = 'A visible gesture from Owen.';
    const state = {
      ...initialState(content),
      sceneId: 'phone',
      flags: { kept: true },
      visited: ['arrival', 'line-1', 'line-3', 'phone'],
    };
    const context = characterContext(content, state);
    expect(context.level).toBe('A2');
    expect(context.knownFacts.join(' ')).toContain('23-летний');
    expect(context.knownFacts.join(' ')).toContain('мастерской');
    expect(context.character?.id).toBe('mae');
    expect(context.opening).toContain('What time');
    expect(context.knownFacts.join(' ')).toContain('Read the first name');
    expect(context.knownFacts.join(' ')).not.toContain('Last stop. Is this yours?');
    expect(context.story?.current.events.join(' ')).toContain('Last stop. Is this yours?');
    expect(context.story?.current.events.join(' ')).toContain('A visible gesture from Owen.');
    expect(context.practice?.vocabulary.map((word) => word.word)).toContain('passenger');
    expect(context.practice?.grammar[0]?.skillId).toBe('g04');
    expect(characterContext(content, { ...state, flags: { kept: false } }).opening).toContain(
      'Did you give',
    );
  });
  it('does not pass unseen character lines or other characters facts into the prompt', () => {
    const content = ContentPackageV2.parse(source);
    content.characters
      .find((c) => c.id === 'lev')!
      .knownFacts.push('A private fact only Lev knows.');
    content.scenes.find((s) => s.id === 'line-3')!.text = 'A later secret from Mae.';
    const context = characterContext(content, {
      ...initialState(content),
      sceneId: 'phone',
      flags: { kept: true },
      visited: ['arrival', 'phone'],
    });
    expect(context.knownFacts.join(' ')).not.toContain('private fact');
    expect(context.knownFacts.join(' ')).not.toContain('later secret');
    expect(context.story?.current.events.join(' ')).not.toContain('later secret');
    expect(context.story?.current.events.join(' ')).not.toContain('private fact');
  });
  it('retrieves older relevant memories and the recent story, including Russian name queries', () => {
    const episodes = Array.from({ length: 30 }, (_, i) => ({
      number: i + 1,
      title: 'Chapter ' + (i + 1),
      events: [
        i === 7
          ? 'Dot Kerr is mentioned in an already read document.'
          : 'An unrelated later conversation.',
      ],
    }));
    const result = selectStoryMemory(episodes, 'Помнишь Дот Керр?');
    expect(result.map((x) => x.number)).toContain(8);
    expect(result.map((x) => x.number)).toEqual(expect.arrayContaining([1, 27, 28, 29, 30]));
    expect(result.length).toBeLessThanOrEqual(12);
  });
});
