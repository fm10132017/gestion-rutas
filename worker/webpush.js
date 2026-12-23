// Web Push sin librerías: cifrado aes128gcm (RFC 8291) y firma VAPID (RFC 8292) con WebCrypto.
const te = new TextEncoder();
export const b64u = buf => { let s = ''; for (const c of new Uint8Array(buf)) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
export const ub64 = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const hmac = async (key, data) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));

// Claves VAPID nuevas: { pub: clave pública base64url (sin comprimir, 65 bytes), jwk: clave privada }
export async function nuevasClaves() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) };
}

export async function cifrar(keys, texto) {
  const ua = ub64(keys.p256dh), auth = ub64(keys.auth);
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hmac(await hmac(auth, ecdh), cat(te.encode('WebPush: info\0'), ua, asPub, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16)), prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(te.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(te.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(te.encode(texto), new Uint8Array([2]))));
  const h = new Uint8Array(21); h.set(salt); new DataView(h.buffer).setUint32(16, 4096); h[20] = 65;
  return cat(h, asPub, ct);
}

export async function vapid(endpoint, claves, sub) {
  const enc = o => b64u(te.encode(JSON.stringify(o)));
  const t = enc({ typ: 'JWT', alg: 'ES256' }) + '.' + enc({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub });
  const key = await crypto.subtle.importKey('jwk', claves.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(t));
  return `vapid t=${t}.${b64u(sig)}, k=${claves.pub}`;
}

// Envía un aviso; devuelve el código HTTP del servicio de notificaciones (201 = entregado, 404/410 = suscripción vencida).
export async function enviar(s, msg, claves, sub) {
  const r = await fetch(s.endpoint, {
    method: 'POST', body: await cifrar(s.keys, JSON.stringify(msg)),
    headers: { Authorization: await vapid(s.endpoint, claves, sub), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '172800', Urgency: 'normal', ...(msg.tag ? { Topic: msg.tag } : {}) },
  });
  return r.status;
}
