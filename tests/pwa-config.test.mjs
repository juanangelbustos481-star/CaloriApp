import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.tsx', import.meta.url), 'utf8');
const serviceWorker = await readFile(new URL('../public/sw.js', import.meta.url), 'utf8');
const manifest = JSON.parse(await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));

test('la app registra y comprueba actualizaciones del service worker', () => {
  assert.match(main, /navigator\.serviceWorker\.register\('\/sw\.js'\)/);
  assert.match(main, /registration\.update\(\)/);
  assert.match(main, /controllerchange/);
  assert.match(main, /if \(!hadController \|\| refreshing\) return/);
});

test('la actualización del service worker activa el nuevo shell y limpia cachés anteriores', () => {
  assert.match(serviceWorker, /caloriapp-shell-v4/);
  assert.match(serviceWorker, /self\.skipWaiting\(\)/);
  assert.match(serviceWorker, /self\.clients\.claim\(\)/);
  assert.match(serviceWorker, /key !== CACHE/);
});

test('el manifiesto declara instalación independiente y ámbito coherente', () => {
  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.prefer_related_applications, false);
  assert.ok(manifest.icons.some(icon => icon.src === '/icon.svg' && icon.purpose === 'any'));
});
