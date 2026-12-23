// Servidor de la app: entrega los archivos de la carpeta web y maneja los avisos de listas nuevas (Web Push).
// - /api/avisos/clave   clave pública VAPID para suscribirse
// - /api/avisos/alta    guarda la suscripción del teléfono o PC y los tipos de lista elegidos
// - /api/avisos/baja    la borra
// - /api/avisos/prueba  envía un aviso de prueba solo a esa suscripción
// - cada 15 minutos (cron) compara web/ultimas.json con lo ya avisado y, si hay una lista nueva, avisa.
import { DurableObject } from 'cloudflare:workers';
import { nuevasClaves, enviar } from './webpush.js';

const TNOM = { auto: 'Automotriz', mar: 'Marino', avi: 'Aviación', asfa: 'Asfaltos', quim: 'Productos químicos' };
const SUB = 'https://lista-precios-petroperu-app.fm10132017.workers.dev';
const SERVICIOS = /(^|\.)(googleapis\.com|mozilla\.com|mozaws\.net|notify\.windows\.com|push\.apple\.com)$/;
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const fecha = s => { const [a, m, d] = s.split('-').map(Number); return `${d} de ${MES[m - 1]} de ${a}`; };
const POR_TURNO = 40;  // envíos por turno (límite de subpedidos del plan gratuito)

export class Avisos extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS subs(ep TEXT PRIMARY KEY, p256dh TEXT, auth TEXT, tipos TEXT, alta INTEGER);
      CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT);
      CREATE TABLE IF NOT EXISTS cola(id INTEGER PRIMARY KEY AUTOINCREMENT, ep TEXT, msg TEXT);`);
  }
  get(k) { const r = this.sql.exec('SELECT v FROM kv WHERE k=?', k).toArray()[0]; return r ? JSON.parse(r.v) : null; }
  set(k, v) { this.sql.exec('INSERT OR REPLACE INTO kv VALUES(?,?)', k, JSON.stringify(v)); }
  async claves() { let c = this.get('vapid'); if (!c) { c = await nuevasClaves(); this.set('vapid', c); } return c; }
  async clave() { return (await this.claves()).pub; }
  alta(s, tipos) {
    const u = new URL(s?.endpoint || 'x:');
    if (u.protocol !== 'https:' || !SERVICIOS.test(u.hostname) || !s.keys?.p256dh || !s.keys?.auth) throw new Error('Suscripción no válida');
    tipos = (Array.isArray(tipos) ? tipos : Object.keys(TNOM)).filter(t => TNOM[t]);
    const n = this.sql.exec('SELECT COUNT(*) n FROM subs').one().n;
    if (n > 20000) throw new Error('Límite de suscripciones');
    this.sql.exec('INSERT OR REPLACE INTO subs VALUES(?,?,?,?,?)', s.endpoint, s.keys.p256dh, s.keys.auth, tipos.join(','), Date.now());
    return { ok: true, tipos };
  }
  baja(ep) { this.sql.exec('DELETE FROM subs WHERE ep=?', String(ep || '')); return { ok: true }; }
  fila(ep) { const r = this.sql.exec('SELECT * FROM subs WHERE ep=?', ep).toArray()[0]; return r && { endpoint: r.ep, keys: { p256dh: r.p256dh, auth: r.auth } }; }
  async prueba(ep) {
    const s = this.fila(String(ep || '')); if (!s) throw new Error('No está suscrito');
    const st = await enviar(s, { title: 'Avisos activados', body: 'Te avisaremos aquí cuando salga una nueva lista de precios.', url: '/', tag: 'pp-prueba' }, await this.claves(), SUB);
    if (st === 404 || st === 410) this.baja(s.endpoint);
    return { ok: st >= 200 && st < 300, estado: st };
  }
  async revisar(ult) {
    const prev = this.get('avisadas');
    this.set('avisadas', { ...(prev || {}), ...ult });
    if (!prev) return { inicial: true };  // primera vez: solo registra, no avisa listas viejas
    const nuevas = [];
    for (const t in ult) {
      const a = ult[t], p = prev[t];
      if (!TNOM[t] || !p || a.lis === p.lis || a.vig < p.vig) continue;
      nuevas.push(t);
      const msg = JSON.stringify({ title: `Nueva lista de precios · ${TNOM[t]}`, body: `${a.lis} · vigente desde el ${fecha(a.vig)}. Toca para verla.`, url: `/?tipo=${t}`, tag: 'pp-' + t });
      this.sql.exec(`INSERT INTO cola(ep,msg) SELECT ep,? FROM subs WHERE (','||tipos||',') LIKE ?`, msg, `%,${t},%`);
    }
    if (nuevas.length) await this.ctx.storage.setAlarm(Date.now() + 500);
    return { nuevas };
  }
  async alarm() {
    const claves = await this.claves(), rows = this.sql.exec('SELECT * FROM cola ORDER BY id LIMIT ?', POR_TURNO).toArray();
    for (const r of rows) {
      this.sql.exec('DELETE FROM cola WHERE id=?', r.id);
      const s = this.fila(r.ep); if (!s) continue;
      try { const st = await enviar(s, JSON.parse(r.msg), claves, SUB); if (st === 404 || st === 410) this.baja(r.ep); }
      catch (e) { console.log('aviso fallido', e.message); }
    }
    if (this.sql.exec('SELECT COUNT(*) n FROM cola').one().n) await this.ctx.storage.setAlarm(Date.now() + 1000);
  }
}

const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const avisos = env => env.AVISOS.get(env.AVISOS.idFromName('avisos'));
async function revisar(env) {
  const r = await env.ASSETS.fetch('https://app.local/ultimas.json');
  return r.ok ? avisos(env).revisar(await r.json()) : { error: 'sin ultimas.json' };
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      const st = avisos(env), p = u.pathname.replace(/\/$/, '');
      if (p === '/api/avisos/clave') return json({ clave: await st.clave() });
      if (p === '/api/avisos/revisar') return json(await revisar(env));
      if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);
      const o = req.headers.get('Origin'); if (o && new URL(o).host !== u.host) return json({ error: 'Origen no permitido' }, 403);
      const b = await req.json();
      if (p === '/api/avisos/alta') return json(await st.alta(b.sub, b.tipos));
      if (p === '/api/avisos/baja') return json(await st.baja(b.endpoint));
      if (p === '/api/avisos/prueba') return json(await st.prueba(b.endpoint));
      return json({ error: 'No existe' }, 404);
    } catch (e) { return json({ error: String(e.message || e) }, 400); }
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(revisar(env)); },
};
