# Gestión de Rutas

App de registro y análisis para decidir sobre rutas contratadas, futuras y por contingencias.

- `public/` tiene la app: `index.html`, datos de la red vial MTC (`red.json`), ubigeos (`ubigeo.json`), íconos y `manifest.json`.
- Se publica en Cloudflare Workers como sitio estático (`wrangler.jsonc`). Cada push a `main` despliega la app.

## Despliegue

Cloudflare Workers (worker `gestion-rutas`) está conectado a este repositorio: cada push a `main` publica la app en https://gestion-rutas.fm10132017.workers.dev
