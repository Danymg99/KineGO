/* Service Worker de KineGo: guarda los archivos en caché para abrir offline y se actualiza cuando hay red. */

const NOMBRE_CACHE = "kinego-v4";

const ARCHIVOS_APP = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./css/base.css",
  "./css/components.css",
  "./css/views.css",
  "./js/main.js",
  "./js/router.js",
  "./js/utils/dom.js",
  "./js/utils/format.js",
  "./js/utils/dates.js",
  "./js/utils/validate.js",
  "./js/store/models.js",
  "./js/store/storage.js",
  "./js/store/backup.js",
  "./js/modules/pacientes/index.js",
  "./js/modules/pacientes/ui.js",
  "./js/modules/valoraciones/index.js",
  "./js/modules/valoraciones/formulario.js",
  "./js/modules/agenda/index.js",
  "./js/modules/finanzas/index.js",
  "./js/modules/evoluciones/index.js",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(NOMBRE_CACHE)
      .then((cache) => cache.addAll(ARCHIVOS_APP))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(
          claves
            .filter((clave) => clave !== NOMBRE_CACHE)
            .map((clave) => caches.delete(clave))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  if (peticion.method !== "GET") {
    return;
  }

  const url = new URL(peticion.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  /* Estrategia red primero, caché de respaldo si no hay conexión. */
  evento.respondWith(
    fetch(peticion)
      .then((respuesta) => {
        if (respuesta && respuesta.status === 200) {
          const copia = respuesta.clone();
          caches.open(NOMBRE_CACHE).then((cache) => cache.put(peticion, copia));
        }
        return respuesta;
      })
      .catch(() =>
        caches.match(peticion).then((enCache) => enCache || caches.match("./index.html"))
      )
  );
});
