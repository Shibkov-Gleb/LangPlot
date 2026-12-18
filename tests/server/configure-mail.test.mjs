import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// Keep the CLI isolated from the real account, including when a developer has a local .env.
function run(scenario, apply = true) {
  const child = spawnSync(process.execPath, ['--input-type=module', '-'], {
    encoding: 'utf8',
    env: {
      UNISENDER_GO_API_KEY: 'unit-test-key',
      MAIL_FROM_EMAIL: 'news@example.org',
      MAIL_PUBLIC_ORIGIN: 'https://example.org',
    },
    input: `
      const scenario = ${JSON.stringify(scenario)};
      const url = 'https://example.org/api/marketing/provider-webhook';
      const events = ['delivered', 'unsubscribed', 'soft_bounced', 'hard_bounced', 'spam'];
      let hook = scenario === 'active' ? {
        url, status: 'active', event_format: 'json_post', events: { email_status: events },
      } : null;
      globalThis.fetch = async (target, options) => {
        if (target === url) return Response.json({ ok: scenario !== 'offline' });
        const method = new URL(target).pathname.split('/').slice(-2).join('/');
        const reply = (data) => Response.json({status: 'success', ...data});
        if (method.startsWith('domain/validate-')) return reply({});
        if (method === 'domain/list.json') return reply({domains: [{
          domain:'example.org', 'verification-record': {status:'confirmed'}, dkim: {status:'active'}
        }]});
        if (method === 'webhook/list.json') return reply({objects:hook ? [hook] : []});
        if (method === 'webhook/set.json') {
          hook = JSON.parse(options.body);
          console.log('SET',hook.max_parallel);
          if (hook.url !== url || hook.max_parallel < 5 || hook.max_parallel > 100)
            throw Error('Invalid webhook');
          if (scenario === 'partial') hook.events.email_status = ['delivered'];
          return reply({object:hook});
        }
        throw Error('Unexpected request');
      };
      if (${apply}) process.argv.push('--apply');
      await import('./scripts/configure-mail.mjs');
    `,
  });
  assert.ifError(child.error);
  assert.doesNotMatch(child.stdout + child.stderr, /unit-test-key/);
  return child;
}

test('configures a valid webhook and reports the verified state after activation', () => {
  const result = run('missing');
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /SET 5\b/);
  assert.match(result.stdout, /"webhookReady": true/);
});

test('does not replace a working webhook or write in check mode', () => {
  for (const result of [run('active'), run('missing', false)]) {
    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, /SET/);
  }
});

test('fails on unavailable site or a provider missing required events', () => {
  const offline = run('offline');
  assert.equal(offline.status, 1);
  assert.doesNotMatch(offline.stdout, /SET/);
  const partial = run('partial');
  assert.equal(partial.status, 1);
  assert.match(partial.stdout, /"webhookReady": false/);
});
