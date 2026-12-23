# Gestión de Rutas

App de registro y análisis para decidir sobre rutas contratadas, futuras y por contingencias.

- `public/` es la app: la pestaña **Análisis de Rutas** es la "Simulación de Costos" de la app Lista de Precios (precio de lista + flete terrestre, mapa de rutas MTC y reporte PDF), con portada, ícono y avisos.
- `worker/` sirve los archivos y los avisos (notificaciones push) con un Durable Object.
- Los datos (`data*.json`, `mapa.json`, `red_mtc.json`, `ultimas.json`) se copian cada hora desde la app Lista de Precios (`.github/workflows/sincronizar-datos.yml`).

## Despliegue

Cloudflare Workers (worker `gestion-rutas`) está conectado a este repositorio: cada push a `main` publica la app en https://gestion-rutas.fm10132017.workers.dev
