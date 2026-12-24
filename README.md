# Gestión de Rutas

App de registro y análisis para decidir sobre rutas contratadas, futuras y por contingencias.

- `public/` es la app: portada (logo, título e Ingresar) y la pestaña **Análisis de Rutas** = "Simulación de Costos" de Lista de Precios con precios de lista Automotriz (precio de lista + flete terrestre, mapa de rutas MTC y reporte PDF).
- `worker/` sirve los archivos y los avisos (notificaciones push) con un Durable Object.
- Los datos (`data*.json`, `mapa.json`, `red_mtc.json`, `ultimas.json`) se copian cada hora desde la app Lista de Precios (`.github/workflows/sincronizar-datos.yml`).

## Despliegue

Cloudflare Workers (worker `gestion-rutas`) está conectado a este repositorio: cada push a `main` publica la app en https://gestion-rutas.fm10132017.workers.dev

Antes de publicar cambios de la app hay que ejecutar `node scripts/version-sw.mjs` e incluir `public/sw.js` en el commit: sin una versión nueva ahí, a los usuarios no les sale el aviso **VERSIÓN NUEVA DE LA APP**.
