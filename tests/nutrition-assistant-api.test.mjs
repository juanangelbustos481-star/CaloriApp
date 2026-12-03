import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/nutrition-assistant.js';

function responseMock() {
  return {
    headers: {}, statusCode: 200, body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

const previousKey = () => process.env.OPENAI_API_KEY;
const restoreKey = value => {
  if (value === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = value;
};

test('el asistente solo acepta solicitudes POST', async () => {
  const res = responseMock();
  await handler({ method: 'GET' }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, 'POST');
});

test('el asistente explica cuando falta la clave privada', async () => {
  const old = previousKey();
  delete process.env.OPENAI_API_KEY;
  const res = responseMock();
  try {
    await handler({ method: 'POST', body: { messages: [{ role: 'user', content: '¿Qué aportan las lentejas?' }] } }, res);
    assert.equal(res.statusCode, 503);
    assert.match(res.body.error, /todavía no está configurado/i);
    assert.doesNotMatch(JSON.stringify(res.body), /sk-[A-Za-z0-9]/);
  } finally { restoreKey(old); }
});

test('el asistente rechaza una conversación que empieza con el saludo del bot', async () => {
  const old = previousKey();
  process.env.OPENAI_API_KEY = 'test-secret';
  const originalFetch = globalThis.fetch;
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error('No debe consultar el servicio'); };
  const res = responseMock();
  try {
    await handler({ method: 'POST', body: { messages: [
      { role: 'assistant', content: '¡Hola! Soy el asistente.' },
      { role: 'user', content: '¿Qué aportan las lentejas?' }
    ] } }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(called, false);
  } finally {
    globalThis.fetch = originalFetch;
    restoreKey(old);
  }
});

test('el asistente devuelve una respuesta del modelo sin exponer la clave', async () => {
  const old = previousKey();
  const originalFetch = globalThis.fetch;
  process.env.OPENAI_API_KEY = 'test-secret';
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return { ok: true, json: async () => ({ choices: [{ message: { content: 'Las lentejas aportan fibra y proteína vegetal.' } }] }) };
  };
  const res = responseMock();
  try {
    await handler({ method: 'POST', body: { messages: [
      { role: 'user', content: '¿Qué aportan las lentejas?' }
    ] } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.reply, 'Las lentejas aportan fibra y proteína vegetal.');
    assert.equal(request.options.headers.Authorization, 'Bearer test-secret');
    assert.equal(request.body.messages[0].role, 'system');
    assert.equal(request.body.messages[1].role, 'user');
    assert.doesNotMatch(JSON.stringify(res.body), /test-secret/);
    assert.equal(res.headers['Cache-Control'], 'no-store, max-age=0');
  } finally {
    globalThis.fetch = originalFetch;
    restoreKey(old);
  }
});
