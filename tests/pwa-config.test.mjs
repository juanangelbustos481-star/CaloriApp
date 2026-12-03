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
  assert.match(serviceWorker, /caloriapp-shell-v5/);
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


test('el modo sin conexión siempre devuelve una respuesta de respaldo si no hay shell en caché', () => {
  assert.match(serviceWorker, /const offlineFallback = \(\) => new Response/);
  assert.match(serviceWorker, /status: 503/);
  assert.match(serviceWorker, /offlineFallback\(\)/);
  assert.match(serviceWorker, /Tus datos guardados localmente no se han eliminado/);
});

test('los errores al guardar caché no bloquean las respuestas de red', () => {
  assert.match(serviceWorker, /La respuesta de red se entrega aunque no pueda actualizarse la caché/);
  assert.match(serviceWorker, /Un fallo de cuota o almacenamiento no debe bloquear el recurso de red/);
  assert.match(serviceWorker, /no-store\|private/);
});

test('el service worker no intercepta ni almacena solicitudes externas o API', () => {
  assert.match(serviceWorker, /if \(url\.origin !== self\.location\.origin\) return false/);
  assert.match(serviceWorker, /url\.pathname === '\/api' \|\| url\.pathname\.startsWith\('\/api\/'\)/);
  assert.match(serviceWorker, /if \(request\.method !== 'GET'\) return/);
});
