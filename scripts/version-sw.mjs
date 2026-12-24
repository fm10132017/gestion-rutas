// Antes de cada despliegue cambia la versión V de public/sw.js según el contenido de la app.
// Si V no cambia, el navegador no detecta la versión nueva y no sale el aviso "VERSIÓN NUEVA DE LA APP".
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const pub = new URL('../public/', import.meta.url);
const hash = createHash('sha256');
for (const f of ['index.html', 'distritos.json', 'manifest.webmanifest']) hash.update(readFileSync(new URL(f, pub)));
const h = hash.digest('hex').slice(0, 10);
const sw = new URL('sw.js', pub), txt = readFileSync(sw, 'utf8');
const nuevo = txt.replace(/^const V = '(\d+)[^']*'/m, `const V = '$1-${h}'`);
if (!nuevo.includes(`-${h}'`)) throw new Error('No se encontró la línea "const V" en public/sw.js');
writeFileSync(sw, nuevo);
console.log('Versión de la app:', nuevo.match(/^const V = '([^']*)'/m)[1]);
