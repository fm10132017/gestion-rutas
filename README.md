# Gestión de Rutas

App de registro y análisis para decidir sobre rutas contratadas, futuras y por contingencias.

- `public/` es la app: portada (logo, título e Ingresar) y la pestaña **Análisis de Rutas** = "Simulación de Costos" de Lista de Precios con precios de lista Automotriz (precio de lista + flete terrestre, mapa de rutas MTC y reporte PDF).
- `worker/` sirve los archivos y los avisos (notificaciones push) con un Durable Object.
- Los datos (`data*.json`, `mapa.json`, `red_mtc.json`, `ultimas.json`) se copian cada hora desde la app Lista de Precios (`.github/workflows/sincronizar-datos.yml`).

## Despliegue

Cloudflare Workers (worker `gestion-rutas`) está conectado a este repositorio: cada push a `main` publica la app en https://gestion-rutas.fm10132017.workers.dev

En cada despliegue, `scripts/version-sw.mjs` (paso `build` de `wrangler.jsonc`) renueva la versión de `public/sw.js`: así a los usuarios les sale el aviso **VERSIÓN NUEVA DE LA APP**.
