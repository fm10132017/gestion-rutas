// Lo ejecuta wrangler en cada despliegue ("build" en wrangler.jsonc).
// Renueva la versión V de public/sw.js. Si V no cambia, el navegador no detecta
// la versión nueva y no sale el aviso "VERSIÓN NUEVA DE LA APP".
import { readFileSync, writeFileSync } from 'node:fs';

const sw = new URL('../public/sw.js', import.meta.url), linea = /^const V = '\d+'/m;
const txt = readFileSync(sw, 'utf8');
if (!linea.test(txt)) throw new Error('No se encontró la línea "const V" en public/sw.js');
const v = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
writeFileSync(sw, txt.replace(linea, `const V = '${v}'`));
console.log('Versión de la app:', v);
