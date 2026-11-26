// Service worker: guarda la app en el teléfono para que abra al instante y funcione sin internet.
// Estrategia: responde desde la copia guardada y, en segundo plano, busca la versión nueva
// (la verás la próxima vez que abras la app).
// Cuando publiques cambios grandes, sube el número de VERSION para renovar todo de una vez.
// v2: arreglo de la pantalla que no respondía en iPhone.
// v3: solo borra cachés propias (kingseba17.github.io es compartido con otras apps tuyas).
const PREFIJO = 'mis-lucas-';
const VERSION = `${PREFIJO}v3`;

const ARCHIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js', 'js/analisis.js', 'js/calculos.js', 'js/captura.js', 'js/categorias.js', 'js/cuotas.js',
  'js/datos.js', 'js/db.js', 'js/ejemplo.js', 'js/formato.js', 'js/graficos.js', 'js/ideas.js',
  'js/respaldo.js', 'js/ui.js',
  'js/pantallas/agregar.js', 'js/pantallas/ajustes.js', 'js/pantallas/guia.js', 'js/pantallas/inicio.js',
  'js/pantallas/movimientos.js', 'js/pantallas/respaldo.js', 'js/pantallas/resumen.js',
  'js/pantallas/revisar.js', 'js/pantallas/valio.js',
  'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/icono-192.png', 'icons/icono-512.png',
  'icons/icono-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // Solo las versiones viejas de Mis Lucas: otras apps del mismo dominio tienen sus propias cachés.
      .then((claves) => Promise.all(claves.filter((k) => k.startsWith(PREFIJO) && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const pedido = e.request;
  const url = new URL(pedido.url);
  if (pedido.method !== 'GET' || url.origin !== self.location.origin) return; // nada externo

  // Abrir la app (cualquier página) = index.html. El # no llega aquí: los datos de Apple Pay nunca salen del teléfono.
  const clave = pedido.mode === 'navigate' ? './' : pedido;

  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const guardado = await cache.match(clave, { ignoreSearch: pedido.mode === 'navigate' });
      const red = fetch(pedido)
        .then((resp) => {
          if (resp.ok) cache.put(clave, resp.clone());
          return resp;
        })
        .catch(() => null);
      if (guardado) {
        e.waitUntil(red);
        return guardado;
      }
      return (await red) || new Response('Sin conexión', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }),
  );
});
