export async function readBodyBytesLimited(request, maxBytes) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new TypeError('A positive request body limit is required.');
  }
  const contentLength = request.headers.get('content-length');
  if (contentLength !== null) {
    if (!/^\\d+$/.test(contentLength)) return { error: 'invalid_length', status: 400 };
    if (Number(contentLength) > maxBytes) return { error: 'too_large', status: 413 };
  }
  if (!request.body) return { error: 'invalid_body', status: 400 };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { error: 'too_large', status: 413 };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes };
}

export async function readJsonBodyLimited(request, maxBytes) {
  const body = await readBodyBytesLimited(request, maxBytes);
  if (body.error) {
    return body.error === 'invalid_body'
      ? { error: 'invalid_json', status: 400 }
      : body;
  }
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(body.bytes);
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { error: 'invalid_json', status: 400 };
    }
    return { data, text };
  } catch {
    return { error: 'invalid_json', status: 400 };
  }
}
