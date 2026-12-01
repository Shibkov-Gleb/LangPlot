import { RunnableLambda } from '@langchain/core/runnables';
import { setTimeout as delay } from 'node:timers/promises';
import { ChatResult, type ChatPractice, type ConversationMemory } from '@langplot/shared';
export interface StoryEpisode {
  number: number;
  title: string;
  events: string[];
}
export interface ChatContext {
  language: 'en' | 'de' | 'es';
  scene: { id: string; text: string };
  knownFacts: string[];
  history: { text: string; reply: string }[];
  text: string;
  retry: boolean;
  level?: 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
  character?: { id: string; name: string; role: string };
  opening?: string;
  topic?: string;
  referenceReply?: string;
  story?: { current: { title: string; events: string[] }; previous: StoryEpisode[] };
  practice?: ChatPractice;
  turnId?: string;
  memory?: ConversationMemory;
  memoryHistory?: { id: string; text: string; reply: string }[];
  learningProfile?: { mode: 'guided'|'free'; vocabulary: string[]; grammar: string[]; patterns: string[] };
  phone?:{goal:string;completed:boolean;step:string;replies:{intent:string;text:string}[]};
}
export interface ChatProvider {
  readonly name: string;
  respond(context: ChatContext, signal?: AbortSignal): Promise<ChatResult>;
}
export class LocalChatProvider implements ChatProvider {
  readonly name = 'local-deterministic';
  async respond(context: ChatContext, signal?: AbortSignal): Promise<ChatResult> {
    await delay(context.text === '/timeout' && !context.retry ? 15000 : 650, undefined, { signal });
    if (context.text === '/error' && !context.retry) throw new Error('PROVIDER_UNAVAILABLE');
    const greeting = /^(hi|hello|hey|hallo|guten tag|hola|buenos días|buenas tardes)[!.\s]*$/i.test(
      context.text,
    );
    const memory = context.turnId ? {version:1 as const,facts:[...(context.memory?.facts??[]).slice(-31),{key:'report:'+context.turnId,value:context.text.slice(0,400),kind:'reported' as const,sourceTurnId:context.turnId,quote:context.text.slice(0,500)}],answeredQuestions:context.memory?.answeredQuestions??[],closed:false} : undefined;
    if (context.referenceReply)
      return {
        reply: context.referenceReply,
        messages: [context.referenceReply],
        intent: greeting ? 'greeting' : 'message',
        observations: [],
        suggestedFlags: {},
        ...(memory?{memory}:{}),
      };
    return {
      reply:
        context.language === 'es'
          ? greeting
            ? '¡Hola! Tu mensaje ha llegado.'
            : 'Gracias. Tu mensaje se ha guardado.'
          : context.language === 'de'
            ? greeting
              ? 'Hallo! Deine Nachricht ist angekommen. Dies ist ein technischer Test.'
              : 'Danke! Deine Nachricht wurde gespeichert. Das Gespräch ist ein lokaler Test, keine Sprachbewertung.'
            : greeting
              ? 'Hello! Your message has arrived. This is a technical test.'
              : 'Thank you! Your message has been saved. This conversation is a local test, not a language assessment.',
      intent: greeting ? 'greeting' : context.text.includes('?') ? 'question' : 'message',
      observations: [],
      suggestedFlags: {},
      ...(memory?{memory}:{}),
    };
  }
}
export function createCharacterChat(provider: ChatProvider) {
  return RunnableLambda.from<ChatContext, ChatContext>((input) => ({
    ...input,
    scene: { id: input.scene.id, text: input.scene.text.slice(0, 2000) },
    knownFacts: input.knownFacts.slice(0, 24).map((f) => f.slice(0, 1000)),
    story: input.story
      ? {
          current: {
            title: input.story.current.title,
            events: input.story.current.events.slice(-32).map((e) => e.slice(0, 900)),
          },
          previous: input.story.previous.slice(0, 12).map((episode) => ({
            ...episode,
            events: episode.events.slice(0, 8).map((e) => e.slice(0, 700)),
          })),
        }
      : undefined,
    history: input.history
      .slice(-10)
      .map((m) => ({ text: m.text.slice(0, 1000), reply: m.reply.slice(0, 1000) })),
  })).pipe(
    RunnableLambda.from<ChatContext, ChatResult>(async (context, config) =>
      ChatResult.parse(await provider.respond(context, config?.signal)),
    ),
  );
}
