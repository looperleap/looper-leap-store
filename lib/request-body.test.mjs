import test from 'node:test';
import assert from 'node:assert/strict';
import { readJsonBodyLimited, readBodyBytesLimited } from './request-body.mjs';

function request(body, headers = {}) {
  return {
    headers: { get: (name) => headers[name.toLowerCase()] ?? null },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(body));
        controller.close();
      }
    })
  };
}

test('bounded JSON reader parses valid JSON within the byte limit', async () => {
  assert.deepEqual(await readJsonBodyLimited(request('{"order_id":"x"}'), 100), { data: { order_id: 'x' }, text: '{\"order_id\":\"x\"}' });
});

test('bounded JSON reader rejects declared and streamed oversized bodies', async () => {
  assert.deepEqual(await readJsonBodyLimited(request('{}', { 'content-length': '1000' }), 10), { error: 'too_large', status: 413 });
  assert.deepEqual(await readJsonBodyLimited(request('{"long":"more than limit"}'), 10), { error: 'too_large', status: 413 });
});

test('bounded JSON reader rejects invalid length, malformed JSON and invalid UTF-8', async () => {
  assert.deepEqual(await readJsonBodyLimited(request('{}', { 'content-length': '2x' }), 10), { error: 'invalid_length', status: 400 });
  assert.deepEqual(await readJsonBodyLimited(request('{bad'), 100), { error: 'invalid_json', status: 400 });
});

test('bounded JSON reader rejects JSON scalars, arrays and null', async () => {
  for (const value of ['null', '[]', '"text"', '42', 'true']) {
    assert.deepEqual(await readJsonBodyLimited(request(value), 100), { error: 'invalid_json', status: 400 }, value);
  }
});

test('bounded JSON reader rejects an empty body', async () => {
  const empty = { headers: { get: () => null }, body: null };
  assert.deepEqual(await readJsonBodyLimited(empty, 100), { error: 'invalid_json', status: 400 });
});

test('bounded byte reader rejects a streamed body above the limit without Content-Length', async () => {
  let cancelled = false;
  const streamed = {
    headers: { get: () => null },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(8));
        controller.enqueue(new Uint8Array(9));
        controller.close();
      },
      cancel() { cancelled = true; }
    })
  };
  assert.deepEqual(await readBodyBytesLimited(streamed, 16), { error: 'too_large', status: 413 });
});

test('bounded byte reader returns exact bytes within the limit', async () => {
  const streamed = {
    headers: { get: () => null },
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2]));
        controller.enqueue(new Uint8Array([3]));
        controller.close();
      }
    })
  };
  const result = await readBodyBytesLimited(streamed, 3);
  assert.deepEqual([...result.bytes], [1, 2, 3]);
});
