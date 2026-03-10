/**
 * @file sw.js
 * @description Service Worker de la PWA de Revisión por Pares.
 *
 * Estrategias de caché implementadas:
 * 1. Las peticiones a `/api/` nunca pasan por caché (siempre van directo al servidor).
 * 2. Las peticiones de navegación (HTML) intentan la red primero; si falla, sirven
 *    `index.html` desde el caché (garantizando que la app carga offline).
 * 3. El resto de assets usan "Caché primero, Red como respaldo" para carga instantánea.
 *
 * Al instalar una nueva versión, se actualiza el nombre del caché y se elimina el anterior.
 */

/** Nombre del caché. Incrementar versión para forzar actualización en todos los dispositivos. */
const NOMBRE_CACHE = 'peer-review-pwa-v12';

/** Lista de assets precargados en la instalación del SW. */
const ASSETS_PRECARGADOS = [
    '/',
    '/index.html',
    '/css/main.css',
    '/js/main.js',
    '/js/persistence/db.js',
    '/js/logic/sync_service.js',
    '/js/ui/author_view.js',
    '/js/ui/editor_view.js',
    '/js/ui/revisor_view.js',
    '/manifest.json',
    '/icon.png'
];

// ── Evento: Install ────────────────────────────────────────────────────────
/**
 * Se dispara al instalar el SW. Precarga todos los assets en el caché
 * y activa el SW inmediatamente sin esperar a que se cierre la pestaña.
 */
self.addEventListener('install', (evento) => {
    self.skipWaiting(); // Activar inmediatamente sin esperar
    evento.waitUntil(
        caches.open(NOMBRE_CACHE).then((cache) => {
            console.log('[SW] Precacheando assets del sistema...');
            return cache.addAll(ASSETS_PRECARGADOS);
        })
    );
});

// ── Evento: Activate ───────────────────────────────────────────────────────
/**
 * Se dispara al activar el SW. Elimina cachés de versiones anteriores
 * para liberar espacio y evitar datos obsoletos.
 */
self.addEventListener('activate', (evento) => {
    evento.waitUntil(
        caches.keys().then((nombresCache) => {
            return Promise.all(
                nombresCache
                    .filter((nombre) => nombre !== NOMBRE_CACHE)
                    .map((nombre) => {
                        console.log(`[SW] Eliminando caché obsoleto: ${nombre}`);
                        return caches.delete(nombre);
                    })
            );
        })
    );
});

// ── Evento: Fetch ──────────────────────────────────────────────────────────
/**
 * Intercepta todas las peticiones de red y decide la estrategia.
 */
self.addEventListener('fetch', (evento) => {
    const url = new URL(evento.request.url);

    // Ignorar peticiones no HTTP (ej. chrome-extension://)
    if (!url.protocol.startsWith('http')) return;

    // 1️⃣  API: Siempre directo a red, NUNCA caché
    if (url.pathname.includes('/api/')) {
        evento.respondWith(
            fetch(evento.request).catch(() => {
                // Si el servidor está caído, devolver respuesta de error controlada
                return new Response(JSON.stringify({ error: 'Servidor no disponible (offline)' }), {
                    status: 503,
                    headers: { 'Content-Type': 'application/json' }
                });
            })
        );
        return;
    }

    // 2️⃣  Navegación HTML: Red primero, index.html como respaldo offline
    if (evento.request.mode === 'navigate') {
        evento.respondWith(
            fetch(evento.request).catch(() =>
                caches.match('/index.html') || caches.match('/')
            )
        );
        return;
    }

    // 3️⃣  Resto de assets: Caché primero, Red como respaldo y actualización dinámica
    evento.respondWith(
        caches.match(evento.request).then((respuestaCacheada) => {
            return respuestaCacheada || fetch(evento.request).then((respuestaRed) => {
                // Guardar dinámicamente en caché si la respuesta es válida
                if (respuestaRed.ok) {
                    const copia = respuestaRed.clone();
                    caches.open(NOMBRE_CACHE).then((cache) => cache.put(evento.request, copia));
                }
                return respuestaRed;
            });
        })
    );
});
