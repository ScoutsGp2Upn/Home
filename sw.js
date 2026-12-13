// Service worker: permite abrir la app sin conexión (los datos viven en IndexedDB)
const CACHE = 'bitacora-v52';
const pad = n => String(n).padStart(2, '0');
const ART = [
  ...Array.from({ length: 16 }, (_, i) => `assets/manada/m${pad(i + 1)}.png`), 'assets/manada/hero.png',
  ...Array.from({ length: 18 }, (_, i) => `assets/tropa/t${pad(i + 1)}.png`), 'assets/tropa/mapa.jpg',
  ...Array.from({ length: 4 }, (_, i) => `assets/clan/c${pad(i + 1)}.png`),
  ...['c1-brujula', 'c2-sendero', 'c3-mochila', 'c4-fogata', 'c5-montana', 'c6-tienda'].map(n => `assets/comunidad/${n}.svg`)
];
const FILES = [
  './', 'index.html', 'css/styles.css', 'manifest.json',
  'js/config.js', 'js/db.js', 'js/api.js', 'js/forms.js', 'js/catalogo.js', 'js/insignias.js', 'js/pdfmap.js', 'js/pdf.js', 'js/informe.js', 'js/evaluacion.js', 'js/aviso.js', 'js/inventario.js', 'js/finanzas.js', 'js/equipo.js', 'js/app.js',
  'lib/pdf-lib.min.js', 'assets/flor-de-lis.jpg', 'assets/logo-grupo.jpg',
  'pdfs/P3.3.1_Hoja_Caminata_v1.1.pdf', 'pdfs/P5.1_PlantillaEspecialidad_v2.0.pdf',
  'pdfs/P6.4_PlantillaActadeConsejodeNivel_v2.0.pdf', 'pdfs/P9.5_Plantilla_Formato_CiclodePrograma_2026V2.pdf',
  'pdfs/P6.2_PlantillaProyecto_V1.0.pdf', 'pdfs/Formato_Progresion_Manada_PJOS.pdf', 'pdfs/Formato_Progresion_Tropa_PJOS.pdf',
  'pdfs/P1.4_MatrizDiagnosticoInicialCR_v1.3.pdf', 'pdfs/P6.1_PlantillaEvento_v1.0.pdf', 'pdfs/P6.3_PlantillaPrograma_v2.0.pdf',
  ...ART
];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then(r => {
        if (r.status === 200) {
          const copy = r.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return r;
      })
      .catch(() => caches.match(req).then(m => m || caches.match(req.url.split('?')[0])))
  );
});
