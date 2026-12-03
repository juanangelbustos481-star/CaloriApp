import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, isRecord, isValidFood, readJsonStorage, readJsonStorageSafely, serializeCsv, writeJsonStorage, writeJsonStorageSafely } from '../src/lib/quality.js';

const validFood = { name: 'Manzana', portion: '1 pieza', calories: 95, protein: 0.5, carbs: 25, fat: 0.3 };

test('reconoce objetos planos y rechaza null, arrays y primitivos', () => {
  assert.equal(isRecord({ a: 1 }), true);
  assert.equal(isRecord(null), false);
  assert.equal(isRecord([]), false);
  assert.equal(isRecord('texto'), false);
});

test('acepta alimentos con valores dentro de los límites', () => {
  assert.equal(isValidFood(validFood), true);
  assert.equal(isValidFood({ ...validFood, calories: 10000 }), true);
});

test('rechaza alimentos incompletos, no numéricos y fuera de rango', () => {
  assert.equal(isValidFood({ ...validFood, name: '   ' }), false);
  assert.equal(isValidFood({ ...validFood, portion: 'x'.repeat(121) }), false);
  assert.equal(isValidFood({ ...validFood, calories: NaN }), false);
  assert.equal(isValidFood({ ...validFood, protein: -1 }), false);
  assert.equal(isValidFood({ ...validFood, carbs: 2001 }), false);
  assert.equal(isValidFood({ ...validFood, fat: Infinity }), false);
  assert.equal(isValidFood(null), false);
});

test('lee JSON válido y devuelve fallback ante contenido corrupto o excepción', () => {
  const storage = { getItem: () => '{"saved":true}' };
  assert.deepEqual(readJsonStorage(storage, 'x', {}), { saved: true });
  assert.deepEqual(readJsonStorage({ getItem: () => '{bad' }, 'x', ['fallback']), ['fallback']);
  assert.equal(readJsonStorage({ getItem: () => { throw new Error('blocked'); } }, 'x', 7), 7);
});

test('escribe JSON y devuelve false cuando el almacenamiento falla', () => {
  const data = new Map();
  const storage = { setItem: (key, value) => data.set(key, value) };
  assert.equal(writeJsonStorage(storage, 'x', { count: 2 }), true);
  assert.equal(data.get('x'), '{"count":2}');
  assert.equal(writeJsonStorage({ setItem: () => { throw new Error('quota'); } }, 'x', {}), false);
});

test('neutraliza fórmulas CSV y escapa comillas', () => {
  assert.equal(escapeCsvCell('=SUM(A1:A2)'), '"\'=SUM(A1:A2)"');
  assert.equal(escapeCsvCell(' texto'), '" texto"');
  assert.equal(escapeCsvCell('dijo "hola"'), '"dijo ""hola"""');
  assert.equal(escapeCsvCell(null), '""');
});

test('genera CSV con BOM UTF-8 y saltos CRLF', () => {
  const expected = '\uFEFF"nombre","valor"' + '\r\n' + '"Manzana","95"';
  assert.equal(serializeCsv([['nombre', 'valor'], ['Manzana', 95]]), expected);
});


test('maneja de forma segura un acceso al almacenamiento que lanza una excepción', () => {
  const blocked = () => { throw new Error('SecurityError'); };
  assert.deepEqual(readJsonStorageSafely(blocked, 'x', { safe: true }), { safe: true });
  assert.equal(writeJsonStorageSafely(blocked, 'x', { value: 1 }), false);
});

test('mantiene la lectura y escritura cuando el almacenamiento está disponible', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  assert.equal(writeJsonStorageSafely(() => storage, 'prefs', { compact: true }), true);
  assert.deepEqual(readJsonStorageSafely(() => storage, 'prefs', {}), { compact: true });
});
