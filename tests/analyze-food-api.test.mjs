import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/analyze-food.js';

function responseMock() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

const validImage = 'data:image/jpeg;base64,AAAAAAAAAAAAAAAA';

test('el endpoint de análisis solo acepta POST', async () => {
  const res = responseMock();
  await handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, 'POST');
});

test('el endpoint no revela secretos cuando falta la clave del servidor', async () => {
  const previous = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  const res = responseMock();
  try {
    await handler({ method: 'POST', body: { imageDataUrl: validImage } }, res);
    assert.equal(res.statusCode, 503);
    assert.doesNotMatch(JSON.stringify(res.body), /sk-[A-Za-z0-9]/);
    assert.equal(res.headers['Cache-Control'], 'no-store, max-age=0');
  } finally {
    if (previous === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previous;
  }
});

test('el endpoint rechaza imágenes externas, incompletas y demasiado grandes', async () => {
  const previous = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = 'test-secret';
  const originalFetch = globalThis.fetch;
  let fetchCalled = false;
  globalThis.fetch = async () => { fetchCalled = true; throw new Error('No debe llamar al servicio'); };
  try {
    for (const imageDataUrl of ['https://example.com/image.jpg', 'data:image/jpeg;base64,abc', 'data:image/gif;base64,AAAA', 'data:image/jpeg;base64,' + 'A'.repeat(4_000_001)]) {
      const res = responseMock();
      await handler({ method: 'POST', body: { imageDataUrl } }, res);
      assert.equal(res.statusCode, 400);
    }
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
    if (previous === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previous;
  }
});

test('el endpoint normaliza resultados y no devuelve la clave de OpenAI', async () => {
  const previous = process.env.OPENAI_API_KEY;
  const originalFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = 'test-secret';
  let authorization = '';
  globalThis.fetch = async (_url, options) => {
    authorization = options.headers.Authorization;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ items: [
        { name: 'Tacos', portion: '2 piezas', amount: 2, unit: 'pieza', calories: 420, protein: 18, carbs: 45, fat: 17, confidence: 1.8, note: 'Estimación' },
        { name: 'Salsa', calories: -10, protein: 0, carbs: 0, fat: 0, confidence: -1 }
      ] }) } }] })
    };
  };
  const res = responseMock();
  try {
    await handler({ method: 'POST', body: { imageDataUrl: validImage } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(authorization, 'Bearer test-secret');
    assert.equal(res.body.items[0].confidence, 1);
    assert.equal(res.body.items[1].calories, 0);
    assert.equal(res.body.items[1].confidence, 0);
    assert.equal(res.body.items[1].unit, 'porción');
    assert.doesNotMatch(JSON.stringify(res.body), /test-secret/);
    assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');
  } finally {
    globalThis.fetch = originalFetch;
    if (previous === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previous;
  }
});
