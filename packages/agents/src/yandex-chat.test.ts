import { afterEach, describe, expect, it, vi } from 'vitest';
import { YandexChatProvider } from './deepseek-chat';
import type { ChatContext } from './chat';

const folder = 'b1g0o1gthcov14l97rcu';
const context: ChatContext = {
  language: 'en',
  scene: { id: 'phone', text: 'The bus has arrived.' },
  knownFacts: [],
  history: [{ text: 'Hello.', reply: 'Hi.' }],
  text: 'How are you?',
  retry: false,
};
const result = (content: unknown) =>
  new Response(
    JSON.stringify({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }],
    }),
  );
afterEach(() => vi.unstubAllGlobals());
describe('Yandex AI Studio chat', () => {
  it('sends generation and review only to Yandex with content logging disabled', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(result({ messages: ['I am well.'], intent: 'message', factsUsed: [] }))
      .mockResolvedValueOnce(result({ allowed: true }));
    vi.stubGlobal('fetch', fetch);
    expect((await new YandexChatProvider('private-key', folder).respond(context)).messages).toEqual(
      ['I am well.'],
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url, init] of fetch.mock.calls) {
      expect(url).toBe('https://ai.api.cloud.yandex.net/v1/chat/completions');
      expect(init.redirect).toBe('error');
      expect(init.headers).toMatchObject({
        Authorization: 'Api-Key private-key',
        'OpenAI-Project': folder,
        'x-data-logging-enabled': 'false',
      });
      const body = JSON.parse(init.body);
      expect(body.model).toBe(`gpt://${folder}/deepseek-v4.1-flash/latest`);
      expect(body.reasoning_effort).toBe('none');
      expect(body).not.toHaveProperty('thinking');
      expect(init.body).not.toContain('private-key');
    }
  });
  it('fails without falling back to the foreign API', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 403 }));
    vi.stubGlobal('fetch', fetch);
    await expect(new YandexChatProvider('key', folder).respond(context)).rejects.toThrow(
      'PROVIDER_UNAVAILABLE',
    );
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]![0]).toBe('https://ai.api.cloud.yandex.net/v1/chat/completions');
  });
  it('rejects missing folders and model paths that could escape the selected resource', () => {
    for (const value of ['', 'https://example.com', 'b1g0o1gthcov14l97rcu/other'])
      expect(() => new YandexChatProvider('key', value)).toThrow('YANDEX_FOLDER');
    expect(() => new YandexChatProvider('key', folder, '../../other')).toThrow(
      'INVALID_CHAT_MODEL',
    );
  });
});
