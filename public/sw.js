const CACHE = 'caloriapp-shell-v5';
const CORE = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then(async (cache) => {
        await Promise.all(CORE.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response.ok && response.type === 'basic') {
              await cache.put(url, response);
            }
          } catch {
            // Un recurso opcional que falle no debe impedir instalar la PWA.
          }
        }));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('caloriapp-') && key !== CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

const isCacheableAppAsset = (url) => {
  if (url.origin !== self.location.origin) return false;
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return false;
  if (url.pathname === '/manifest.webmanifest' || url.pathname === '/icon.svg') return true;
  return url.pathname.startsWith('/assets/');
};

const cacheSafeResponse = async (request, response) => {
  if (!response || !response.ok || response.type !== 'basic') return;
  const cacheControl = response.headers.get('Cache-Control') || '';
  if (/no-store|private/i.test(cacheControl)) return;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  } catch {
    // Un fallo de cuota o almacenamiento no debe bloquear el recurso de red.
  }
};

const offlineFallback = () => new Response(
  '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CaloriApp sin conexión</title><body style="font-family:system-ui,sans-serif;padding:2rem;line-height:1.5"><h1>CaloriApp</h1><p>No se pudo cargar la aplicación sin conexión en este dispositivo.</p><p>Conéctate a internet y vuelve a intentarlo. Tus datos guardados localmente no se han eliminado.</p></body></html>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
);

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // El HTML se solicita primero a la red; la copia guardada sirve como respaldo.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok && response.type === 'basic') {
            try {
              const cache = await caches.open(CACHE);
              await cache.put('/index.html', response.clone());
            } catch {
              // La respuesta de red se entrega aunque no pueda actualizarse la caché.
            }
          }
          return response;
        })
        .catch(async () => (await caches.match('/index.html')) || (await caches.match('/')) || offlineFallback())
    );
    return;
  }

  // Solo se guardan archivos estáticos versionados de la propia aplicación.
  // Nunca se cachean APIs, Supabase, OpenAI, Open Food Facts ni datos dinámicos.
  if (!isCacheableAppAsset(url)) return;

  event.respondWith(
    caches.match(request).then(async (cached) => {
      if (cached) return cached;
      const response = await fetch(request);
      await cacheSafeResponse(request, response);
      return response;
    })
  );
});
