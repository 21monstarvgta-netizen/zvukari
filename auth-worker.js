// Cloudflare Worker: set ADMIN_USERNAME, ADMIN_PASSWORD, SESSION_SECRET,
// SITE_ORIGIN as secrets/environment variables before deploying.
const encoder = new TextEncoder();
const reply = (body, status, origin) => new Response(status === 204 ? null : JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
    'Cache-Control': 'no-store'
  }
});
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function signature(data, secret) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  return b64url(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(data))));
}
async function equal(a, b) {
  const da = await crypto.subtle.digest('SHA-256', encoder.encode(a));
  const db = await crypto.subtle.digest('SHA-256', encoder.encode(b));
  const x = new Uint8Array(da), y = new Uint8Array(db);
  let diff = 0; for (let i=0;i<x.length;i++) diff |= x[i]^y[i];
  return diff === 0;
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (!env.SITE_ORIGIN || origin !== env.SITE_ORIGIN) return new Response('Forbidden', {status:403});
    if (request.method === 'OPTIONS') return reply({}, 204, origin);
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/login') return reply({error:'Not found'},404,origin);
    if (!env.ADMIN_USERNAME || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) return reply({error:'Auth is not configured'},503,origin);
    const raw = await request.text();
    if (raw.length > 2048) return reply({error:'Bad request'},400,origin);
    let data; try { data = JSON.parse(raw); } catch { return reply({error:'Bad request'},400,origin); }
    const username = String(data.username||'');
    const password = String(data.password||'');
    const [validUser,validPassword] = await Promise.all([equal(username,env.ADMIN_USERNAME),equal(password,env.ADMIN_PASSWORD)]);
    if (!validUser || !validPassword) return reply({error:'Неверный логин или пароль'},401,origin);
    const payload = b64url(encoder.encode(JSON.stringify({sub:username,exp:Math.floor(Date.now()/1000)+8*3600})));
    const token = `${payload}.${await signature(payload,env.SESSION_SECRET)}`;
    return reply({session:token},200,origin);
  }
};
