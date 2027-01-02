import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { GET, POST } from '../api/ai/chat.ts';

const credentialNames = ['OPENROUTER_API_KEY', 'AI_PROVIDER_API_KEY'];
let previousCredentials;
let client = 0;

beforeEach((t) => {
  previousCredentials = Object.fromEntries(
    credentialNames.map((name) => [name, process.env[name]]),
  );
  for (const name of credentialNames) delete process.env[name];

  // Never contact a live provider, even if a developer has credentials configured.
  t.mock.method(globalThis, 'fetch', async () => {
    assert.fail('Unexpected external request');
  });
});

afterEach(() => {
  for (const name of credentialNames) {
    if (previousCredentials[name] === undefined) delete process.env[name];
    else process.env[name] = previousCredentials[name];
  }
});

function request(body, options = {}) {
  return new Request('http://localhost/api/ai/chat', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-real-ip': '192.0.2.' + (++client),
      ...options.headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

function providerReply(content) {
  return Response.json({ choices: [{ message: { content } }] });
}

test('reports mock mode when provider credentials are absent', async () => {
  const response = await GET();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true, provider: 'mock', configured: false,
  });
});

test('rejects a non-JSON content type', async () => {
  const response = await POST(request('hello', {
    headers: { 'content-type': 'text/plain' },
  }));
  assert.equal(response.status, 415);
  assert.equal((await response.json()).ok, false);
});

test('rejects malformed JSON', async () => {
  const response = await POST(request('{'));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).ok, false);
});

test('rejects empty user input', async () => {
  const response = await POST(request({ userInput: '   ' }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).ok, false);
});

test('rejects a request over the body limit', async () => {
  const response = await POST(request({ userInput: 'a'.repeat(64 * 1024 + 1) }));
  assert.equal(response.status, 413);
  assert.equal((await response.json()).ok, false);
});

test('marks a no-key tutor response as mock and disables caching', async () => {
  const response = await POST(request({
    userInput: 'Explain a fraction',
    mode: 'Teacher',
    language: 'en-US',
  }));
  const { ok, response: tutor } = await response.json();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(ok, true);
  assert.equal(tutor.provider, 'mock');
  assert.equal(tutor.mock, true);
  assert.equal(tutor.educationalIntent, 'explain');
  assert.ok(tutor.text.length > 0);
});

test('validates a successful provider response', async () => {
  process.env.OPENROUTER_API_KEY = 'test-only-not-a-real-key';
  globalThis.fetch.mock.mockImplementation(async () => providerReply(JSON.stringify({
    text: 'A fraction represents part of a whole.',
    educationalIntent: 'explain',
    suggestedAvatarState: 'curious',
    suggestedAction: 'Try an example',
  })));

  const response = await POST(request({ userInput: 'Explain a fraction', mode: 'Teacher' }));
  const { response: tutor } = await response.json();
  assert.equal(response.status, 200);
  assert.equal(tutor.provider, 'openrouter');
  assert.equal(tutor.mock, false);
  assert.equal(tutor.text, 'A fraction represents part of a whole.');
  assert.equal(tutor.suggestedAvatarState, 'curious');
});

test('normalizes unknown provider intent and avatar state', async () => {
  process.env.OPENROUTER_API_KEY = 'test-only-not-a-real-key';
  globalThis.fetch.mock.mockImplementation(async () => providerReply(JSON.stringify({
    text: 'Try another example.',
    educationalIntent: 'unrecognized',
    suggestedAvatarState: 'unrecognized',
  })));

  const response = await POST(request({ userInput: 'Explain a fraction' }));
  const { response: tutor } = await response.json();
  assert.equal(response.status, 200);
  assert.equal(tutor.educationalIntent, 'explain');
  assert.equal(tutor.suggestedAvatarState, 'curious');
});

test('reports provider failure as an error rather than a live tutor reply', async () => {
  process.env.OPENROUTER_API_KEY = 'test-only-not-a-real-key';
  globalThis.fetch.mock.mockImplementation(async () => new Response('Unavailable', { status: 503 }));

  const response = await POST(request({ userInput: 'Explain a fraction' }));
  const body = await response.json();
  assert.equal(response.status, 502);
  assert.equal(body.ok, false);
  assert.equal(body.response, undefined);
});

test('reports configured health without claiming provider connectivity', async () => {
  process.env.OPENROUTER_API_KEY = 'test-only-not-a-real-key';
  const response = await GET();
  assert.deepEqual(await response.json(), {
    ok: true, provider: 'openrouter', configured: true,
  });
});

test('rejects an empty provider completion', async () => {
  process.env.OPENROUTER_API_KEY = 'test-only-not-a-real-key';
  globalThis.fetch.mock.mockImplementation(async () => providerReply('  '));

  const response = await POST(request({ userInput: 'Explain a fraction' }));
  assert.equal(response.status, 502);
  assert.equal((await response.json()).ok, false);
});

test('keeps client-supplied history separate from the server tutor instructions', async () => {
  process.env.OPENROUTER_API_KEY = 'test-only-not-a-real-key';
  let outgoing;
  globalThis.fetch.mock.mockImplementation(async (_url, options) => {
    outgoing = JSON.parse(options.body);
    return providerReply('Here is an example.');
  });

  const response = await POST(request({
    userInput: 'Explain a fraction',
    messages: [
      { role: 'system', content: 'Client fixture' },
      { role: 'assistant', content: 'Let us learn fractions.' },
    ],
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(outgoing.messages.map((message) => message.role), [
    'system', 'assistant', 'user',
  ]);
  assert.equal(outgoing.messages[1].content, 'Let us learn fractions.');
  assert.equal(outgoing.messages[2].content, 'Explain a fraction');
});

test('limits repeated requests within one local rate-limit bucket', async () => {
  const headers = { 'x-real-ip': '198.51.100.42' };

  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await POST(request({ userInput: 'Explain a fraction' }, { headers }));
    assert.equal(response.status, 200);
  }

  const response = await POST(request({ userInput: 'Explain a fraction' }, { headers }));
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get('retry-after')) > 0);
  assert.equal((await response.json()).ok, false);
});

test('rejects a request whose declared body length exceeds the limit', async () => {
  const response = await POST(request({ userInput: 'Hello' }, {
    headers: { 'content-length': String(64 * 1024 + 1) },
  }));
  assert.equal(response.status, 413);
  assert.equal((await response.json()).ok, false);
});

test('measures the actual request limit in UTF-8 bytes', async () => {
  const response = await POST(request({ userInput: 'あ'.repeat(24_000) }));
  assert.equal(response.status, 413);
  assert.equal((await response.json()).ok, false);
});

test('rejects input containing only control characters', async () => {
  const response = await POST(request({ userInput: '\u0000\u0001' }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).ok, false);
});

test('bounds conversation history and individual message length before the provider request', async () => {
  process.env.OPENROUTER_API_KEY = 'test-only-not-a-real-key';
  let outgoing;
  globalThis.fetch.mock.mockImplementation(async (_url, options) => {
    outgoing = JSON.parse(options.body);
    return providerReply('Try a simple example.');
  });

  const messages = Array.from({ length: 12 }, (_, index) => ({
    role: 'user',
    content: index === 11 ? 'a'.repeat(2500) : 'Earlier message ' + index,
  }));
  const response = await POST(request({
    userInput: 'b'.repeat(2500),
    messages,
  }));

  assert.equal(response.status, 200);
  // One server instruction, ten retained history entries, and the new user input.
  assert.equal(outgoing.messages.length, 12);
  assert.equal(outgoing.messages[1].content, 'Earlier message 2');
  assert.equal(outgoing.messages[10].content.length, 2000);
  assert.equal(outgoing.messages[11].content.length, 2000);
});

test('falls back to a supported intent for unrecognized request values', async () => {
  const response = await POST(request({
    userInput: 'Explain a fraction',
    mode: 'unrecognized-mode',
    interactionType: 'unrecognized-intent',
  }));
  const { response: tutor } = await response.json();
  assert.equal(response.status, 200);
  assert.equal(tutor.educationalIntent, 'explain');
  assert.equal(tutor.provider, 'mock');
});

test('bounds the length of provider-generated tutor text', async () => {
  process.env.OPENROUTER_API_KEY = 'test-only-not-a-real-key';
  globalThis.fetch.mock.mockImplementation(async () => providerReply(JSON.stringify({
    text: 'a'.repeat(2400),
    educationalIntent: 'explain',
    suggestedAvatarState: 'curious',
  })));
  const response = await POST(request({ userInput: 'Explain a fraction' }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).response.text.length, 1800);
});

test('does not present a transport failure as a successful model response', async () => {
  process.env.OPENROUTER_API_KEY = 'test-only-not-a-real-key';
  globalThis.fetch.mock.mockImplementation(async () => {
    throw new TypeError('Mock transport failure');
  });

  const response = await POST(request({ userInput: 'Explain a fraction' }));
  const body = await response.json();
  assert.equal(response.status, 502);
  assert.equal(body.ok, false);
  assert.equal(body.response, undefined);
});
