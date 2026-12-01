// V8 compatibility: existing editions retain their original behavior.
import {
  lessonContact,
  lastRowTicket,
  lessonChatPractice,
  phoneOpening,
  sceneSetting,
  type ContentPackage,
  type GameState,
} from '@langplot/shared';
import type { ChatContext, StoryEpisode } from '@langplot/agents';
import { storyBackground } from './story-atlas.js';
import {editionForPackage} from './course-editions.js';

export function observedStory(content: ContentPackage, state: GameState): string[] {
  if (content.schemaVersion === 1) return [];
  const events = state.visited.flatMap((id) => {
    const scene = content.scenes.find((s) => s.id === id);
    if (scene && 'learningOnly' in scene && scene.learningOnly) return [];
    if (!scene || !['arrival', 'line', 'reading', 'choice', 'end'].includes(scene.layout))
      return [];
    if (scene.layout === 'arrival'||(content.schemaVersion === 7 || content.schemaVersion === 8)&&/^u\d+-arrival$/.test(scene.id)) {
      const setting = sceneSetting(content,state,scene);
      return ['Setting: ' + (setting?.arrivalText ?? scene.text)];
    }
    const speaker = content.characters.find((c) => c.id === scene.speakerId);
    const visibleText =
      (scene.caption && scene.layout !== 'end'
        ? '[Visible scene context: ' + scene.caption + '] '
        : '') + scene.text;
    if (scene.layout === 'choice') {
      const chosen = scene.choices.filter(
        (choice) =>
          state.choices.includes(choice.id) &&
          Object.entries(choice.setFlags).every(([key, value]) => state.flags[key] === value),
      );
      return [
        'Decision context: ' + visibleText,
        ...(chosen.length === 1 ? ['The learner chose: ' + chosen[0]!.label] : []),
      ];
    }
    return [
      (speaker
        ? `${speaker.name} (${speaker.id}): `
        : scene.layout === 'reading'
          ? 'Read document: '
          : 'Chapter outcome: ') + visibleText,
    ];
  });
  if ((content.manifest.id === 'langplot.en.a2.last-row'||(content.schemaVersion === 7 || content.schemaVersion === 8)&&content.lesson.interaction==='last-row') && state.flags.kept) {
    events.push(
      `Visible ticket: ${lastRowTicket.issuer}; ${lastRowTicket.stop}; ${lastRowTicket.label}; ARRIVAL ${lastRowTicket.arrival}; FARE ${lastRowTicket.fare}. These are all printed fields; there is no passenger name. The first name in Mae's radio instruction belongs to the roll call, not the ticket.`,
    );
  }
  return events;
}

export function selectStoryMemory(episodes: StoryEpisode[], query: string): StoryEpisode[] {
  const stop = new Set([
    'the',
    'and',
    'that',
    'this',
    'what',
    'was',
    'were',
    'have',
    'with',
    'about',
    'you',
    'your',
    'can',
    'tell',
    'мне',
    'что',
    'как',
    'это',
  ]);
  const transliteration: Record<string, string> = {
    а: 'a',
    б: 'b',
    в: 'v',
    г: 'g',
    д: 'd',
    е: 'e',
    ё: 'e',
    ж: 'zh',
    з: 'z',
    и: 'i',
    й: 'y',
    к: 'k',
    л: 'l',
    м: 'm',
    н: 'n',
    о: 'o',
    п: 'p',
    р: 'r',
    с: 's',
    т: 't',
    у: 'u',
    ф: 'f',
    х: 'h',
    ц: 'ts',
    ч: 'ch',
    ш: 'sh',
    щ: 'sh',
    ъ: '',
    ы: 'y',
    ь: '',
    э: 'e',
    ю: 'yu',
    я: 'ya',
  };
  const searchable =
    query.toLowerCase() +
    ' ' +
    query.toLowerCase().replace(/[а-яё]/g, (letter) => transliteration[letter] ?? letter);
  const tokens = [...new Set(searchable.match(/[\p{L}\p{N}]{3,}/gu) ?? [])].filter(
    (t) => !stop.has(t),
  );
  const score = (text: string) =>
    tokens.reduce((n, token) => n + (text.toLowerCase().includes(token) ? token.length : 0), 0);
  const ranked = episodes
    .map((episode) => ({ episode, score: score(episode.title + ' ' + episode.events.join(' ')) }))
    .sort((a, b) => b.score - a.score || b.episode.number - a.episode.number);
  const selected = new Set([
    ...episodes.slice(0, 1),
    ...episodes.slice(-4),
    ...ranked
      .filter((x) => x.score > 0)
      .slice(0, 7)
      .map((x) => x.episode),
  ]);
  return [...selected]
    .sort((a, b) => a.number - b.number)
    .map((episode) => {
      const events =
        episode.events.length <= 8
          ? episode.events
          : episode.events
              .map((text, i) => ({ text, i, score: score(text) }))
              .sort((a, b) => b.score - a.score || b.i - a.i)
              .slice(0, 8)
              .sort((a, b) => a.i - b.i)
              .map((e) => e.text);
      return { ...episode, events };
    });
}

export function characterContext(
  content: ContentPackage,
  state: GameState,
  previous: StoryEpisode[] = [],
): Omit<ChatContext, 'text' | 'retry' | 'history'> {
  const scene = content.scenes.find((s) => s.id === state.sceneId)!;
  if (content.schemaVersion === 1)
    return {
      language: content.manifest.language,
      level: content.manifest.level,
      scene: { id: scene.id, text: scene.text },
      knownFacts: content.characters[0]?.knownFacts ?? [],
    };
  const contact = lessonContact(content, state);
  const phoneScene = content.scenes.find((s) => s.id === content.lesson.phone)!;
  const character = content.characters.find((c) => c.id === (contact?.id ?? phoneScene.speakerId));
  const opening = phoneOpening(content, state)!;
  const referenceReply = content.schemaVersion === 2 ? content.lesson.reply : contact!.reply;
  const ownLines = content.scenes
    .filter(
      (s) =>
        !!character &&
        state.visited.includes(s.id) &&
        s.layout === 'line' &&
        !('learningOnly' in s && s.learningOnly) &&
        s.speakerId === character.id,
    )
    .map((s) => s.text);
  const topic = contact?.context ?? phoneScene.text;
  const limitedKnowledge = !!editionForPackage(content.manifest.id)?.limitedKnowledge;
  return {
    language: content.manifest.language,
    level: content.manifest.level,
    character: {
      id: character?.id ?? 'contact',
      name: character?.name ?? 'Собеседник',
      role: contact?.role ?? 'Собеседник',
    },
    scene: { id: phoneScene.id, text: topic },
    topic,
    opening,
    referenceReply,
    story: {
      current: { title: content.manifest.title, events: limitedKnowledge ? ownLines.map(text => 'Own observed line: '+text) : observedStory(content, state) },
      previous,
    },
    practice: lessonChatPractice(content, state),
    knownFacts: [
      'The current conversation starts with: ' + opening,
      ...(character?.knownFacts ?? []),
      ...(content.manifest.id.startsWith('langplot.en.a2.')
        ? storyBackground.map((fact) => 'Established prologue background: ' + fact)
        : []),
      ...ownLines,
    ].slice(0, 24),
  };
}
