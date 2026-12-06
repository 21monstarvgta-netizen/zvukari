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
async function validSession(token, secret) {
  if (typeof token !== 'string') return false;
  const [payload, mac, extra] = token.split('.');
  if (!payload || !mac || extra || !(await equal(mac, await signature(payload, secret)))) return false;
  try {
    const data = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return data.sub === 'DJArthur' && Number.isInteger(data.exp) && data.exp > Math.floor(Date.now()/1000);
  } catch { return false; }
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
    if (request.method !== 'POST') return reply({error:'Not found'},404,origin);
    if (!env.ADMIN_USERNAME || !env.ADMIN_PASSWORD || !env.SESSION_SECRET) return reply({error:'Auth is not configured'},503,origin);
    const route = new URL(request.url).pathname;
    if (route === '/repo') {
      let data; try { data = await request.json(); } catch { return reply({error:'Bad request'},400,origin); }
      if (!(await validSession(data.session, env.SESSION_SECRET))) return reply({error:'Сеанс входа истёк. Войди заново.'},401,origin);
      if (!['GET','PUT'].includes(data.method) || !/^(instruments\.json|visibility\.json|uploads\/[a-z0-9-]+\/[a-z0-9.-]+)$/.test(data.path || '')) return reply({error:'Bad request'},400,origin);
      if (typeof data.token !== 'string' || !data.token.startsWith('github_pat_')) return reply({error:'Неверный формат ключа GitHub'},400,origin);
      const url = 'https://api.github.com/repos/21monstarvgta-netizen/zvukari/contents/' + data.path;
      try {
        const upstream = await fetch(url, {method:data.method, headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer ' + data.token,'User-Agent':'zvukari-admin','Content-Type':'application/json'}, body:data.method==='PUT'?JSON.stringify(data.body):undefined});
        const result = await upstream.json().catch(()=>({}));
        return reply(result,upstream.status,origin);
      } catch { return reply({error:'GitHub API сейчас недоступен серверу.'},502,origin); }
    }
    if (route !== '/login') return reply({error:'Not found'},404,origin);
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
