import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const port = 4179;
const origin = 'http://127.0.0.1:' + port;
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore', env: { ...process.env, CI: '1' } });
after(() => server.kill('SIGTERM'));

async function get(path) {
  let lastError;
  for (let attempt = 0; attempt < 40; attempt++) {
    try { return await fetch(origin + path); }
    catch (error) { lastError = error; await new Promise(resolve => setTimeout(resolve, 250)); }
  }
  throw lastError;
}

test('sirve la aplicación compilada y sus recursos PWA', async () => {
  const response = await get('/');
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<html lang="es">/);
  assert.match(html, /CaloriApp/);
  assert.match(html, /<script[^>]+type="module"[^>]+src="\/assets\//);
  assert.match(html, /\/manifest\.webmanifest/);
  const script = html.match(/src="([^"]+\.js)"/)?.[1];
  const stylesheet = html.match(/href="([^"]+\.css)"/)?.[1];
  assert.ok(script, 'el HTML debe enlazar el JavaScript compilado');
  assert.ok(stylesheet, 'el HTML debe enlazar los estilos compilados');
  for (const path of [script, stylesheet, '/manifest.webmanifest', '/sw.js', '/icon.svg']) {
    const asset = await get(path);
    assert.equal(asset.status, 200, path + ' debe responder correctamente');
    assert.ok((await asset.text()).length > 0, path + ' no debe estar vacío');
  }
});

test('el manifiesto conserva la configuración instalable de CaloriApp', async () => {
  const response = await get('/manifest.webmanifest');
  assert.equal(response.status, 200);
  const manifest = await response.json();
  assert.equal(manifest.name, 'CaloriApp');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.prefer_related_applications, false);
  assert.equal(manifest.theme_color, '#628e45');
  assert.equal(manifest.orientation, 'any');
  assert.equal(manifest.icons[0].purpose, 'any');
  assert.ok(manifest.icons.some(icon => icon.src === '/icon.svg'));
});

test('el service worker se publica y excluye APIs del caché estático', async () => {
  const response = await get('/sw.js');
  assert.equal(response.status, 200);
  const source = await response.text();
  assert.match(source, /caloriapp-shell-v5/);
  assert.match(source, /addEventListener\('install'/);
  assert.match(source, /addEventListener\('fetch'/);
  assert.match(source, /startsWith\('\/api\/'\)/);
  assert.match(source, /no-store\|private/i);
});
