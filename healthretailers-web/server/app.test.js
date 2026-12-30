import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, test } from 'node:test';
import { MENUS, PAGES, ROLES, pagesFor } from '../shared/pages.js';
import { createApp } from './app.js';
import { loadConfig, parseAccess, parseEmbedUrl } from './config.js';
import { getEmbed } from './powerbi.js';

const servers = [];
after(() => servers.forEach((s) => s.close()));

async function start({ email = 'stock@example.com', tid = 'tenant', missing = [], ...options } = {}) {
  let nonce;
  const embeds = [];
  const app = createApp({
    config: {
      missing,
      baseUrl: 'http://localhost',
      tenantId: 'tenant',
      sessionSecret: 'x'.repeat(32),
      access: parseAccess('{"Stock@example.com":{"role":"Stock"}}'),
    },
    pkce: { generatePkceCodes: async () => ({ verifier: 'v', challenge: 'c' }), createNewGuid: () => crypto.randomUUID() },
    msal: {
      getAuthCodeUrl: async (r) => ((nonce = r.nonce), `https://login.example/?state=${r.state}`),
      acquireTokenByCode: async () => ({ idTokenClaims: { nonce, tid, preferred_username: email, name: 'Test' } }),
      acquireTokenByClientCredential: async () => ({ accessToken: 'aad' }),
    },
    embed: async (...args) => (embeds.push(args), { token: 'embed' }),
    ...options,
  });
  const server = app.listen(0);
  servers.push(server);
  await once(server, 'listening');
  let cookie = '';
  const get = async (path, init) => {
    const res = await fetch(`http://localhost:${server.address().port}${path}`, { redirect: 'manual', headers: { cookie }, ...init });
    const set = res.headers.getSetCookie();
    if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
    return res;
  };
  const signIn = async (page = 'stock') => {
    const res = await get(`/auth/login?page=${encodeURIComponent(page)}`);
    const state = new URL(res.headers.get('location')).searchParams.get('state');
    return get(`/auth/callback?code=abc&state=${state}`);
  };
  return { get, signIn, embeds };
}

test('no token without signing in', async () => {
  const { get, embeds } = await start();
  assert.equal((await get('/api/embed')).status, 401);
  assert.equal(embeds.length, 0);
});

test('a listed user gets a token and only the pages of their role', async () => {
  const { get, signIn, embeds } = await start();
  assert.equal((await signIn()).headers.get('location'), '/rapport/stock');
  assert.equal((await get('/api/embed')).status, 200);
  assert.equal(embeds[0][2], 'stock@example.com');
  assert.deepEqual(embeds[0][3], { role: 'Stock' });
  assert.deepEqual((await (await get('/api/session')).json()).pages, pagesFor('Stock'));
});

test('a tenant member who is not listed is refused', async () => {
  const { get, signIn, embeds } = await start({ email: 'other@example.com' });
  await signIn();
  assert.equal((await get('/api/embed')).status, 403);
  assert.equal(embeds.length, 0);
});

test('another tenant, a wrong state and a tampered cookie are refused', async () => {
  const other = await start({ tid: 'elsewhere' });
  assert.match((await other.signIn()).headers.get('location'), /echec/);
  assert.equal((await other.get('/api/embed')).status, 401);

  const forged = await start();
  await forged.get('/auth/login');
  assert.match((await forged.get('/auth/callback?code=abc&state=nope')).headers.get('location'), /echec/);

  const user = { user: { email: 'stock@example.com', exp: Date.now() + 1e6 } };
  const cookie = `hr=${Buffer.from(JSON.stringify(user)).toString('base64')}; hr.sig=bad`;
  assert.equal((await forged.get('/api/embed', { headers: { cookie } })).status, 401);
});

test('sign-in never redirects to an address taken from the URL', async () => {
  const { signIn } = await start();
  assert.equal((await signIn('//evil.example')).headers.get('location'), '/rapport/vue-ensemble');
});

test('signing out ends the session', async () => {
  const { get, signIn } = await start();
  await signIn();
  await get('/auth/logout', { method: 'POST' });
  assert.equal((await get('/api/embed')).status, 401);
});

test('Power BI errors stay on the server', async (t) => {
  t.mock.method(console, 'error', () => {});
  const { get, signIn } = await start({ embed: async () => { throw new Error('secret detail'); } });
  await signIn();
  const res = await get('/api/embed');
  assert.equal(res.status, 502);
  assert.doesNotMatch(await res.text(), /secret/);
});

test('missing settings are named in development only', async () => {
  const dev = await start({ missing: ['POWERBI_REPORT_ID'] });
  assert.deepEqual((await (await dev.get('/api/session')).json()).missing, ['POWERBI_REPORT_ID']);
  assert.equal((await dev.get('/api/embed')).status, 503);
  const live = await start({ missing: ['POWERBI_REPORT_ID'], production: true });
  assert.deepEqual((await (await live.get('/api/session')).json()).missing, []);
});

test('each token carries the user and their own model role', async () => {
  const bodies = [];
  const fetchFn = async (url, init) => {
    if (init.body) bodies.push(JSON.parse(init.body));
    return Response.json({ id: 'r', datasetId: 'd', embedUrl: 'u', token: 't', expiration: 'e' });
  };
  const ids = { workspaceId: 'w', reportId: 'r' };
  await getEmbed(ids, 'aad', 'a@example.com', { role: 'Stock' }, fetchFn);
  await getEmbed(ids, 'aad', 'b@example.com', { role: 'Admin' }, fetchFn);
  assert.deepEqual(bodies[0].identities, [{ username: 'a@example.com', roles: ['Responsable approvisionnement / stock'], datasets: ['d'] }]);
  assert.equal(bodies[1].identities[0].roles.length, Object.keys(ROLES).length - 1);
  assert.ok(bodies[1].identities[0].roles.every(Boolean));
});

test('the secure embed link needs no other setting and only Power BI is accepted', async () => {
  const link = 'https://app.powerbi.com/reportEmbed?reportId=r&autoAuth=true&ctid=t';
  assert.equal(parseEmbedUrl(`<iframe src="${link.replaceAll('&', '&amp;')}"></iframe>`), link);
  const id = '00000000-0000-0000-0000-000000000001';
  assert.equal(parseEmbedUrl(`https://app.powerbi.com/groups/me/reports/${id}/page2?experience=power-bi`), `https://app.powerbi.com/reportEmbed?reportId=${id}&autoAuth=true`);
  for (const bad of ['https://app.powerbi.com/view?r=public', 'https://app.powerbi.com.evil.example/reportEmbed?reportId=r', 'x']) {
    assert.throws(() => parseEmbedUrl(bad), /POWERBI_EMBED_URL/);
  }
  const { get } = await start({ config: loadConfig({ POWERBI_EMBED_URL: link }) });
  const res = await get('/api/session');
  assert.equal(res.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
  assert.equal((await res.json()).embedUrl, link);
  assert.equal((await get('/api/embed')).status, 404);
});

test('page and role data is consistent', () => {
  assert.throws(() => parseAccess('{"a@example.com":{"role":"Boss"}}'), /unknown role/);
  for (const menus of Object.values(ROLES)) for (const m of menus) assert.ok(MENUS.includes(m), m);
  assert.equal(new Set(PAGES.map((p) => p.name)).size, PAGES.length);
});

test('predictions are public, answered without the session, and refuse bad input', async () => {
  const { get } = await start({ missing: ['X'] });
  const post = (model, body) =>
    get(`/api/predictions/${model}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const customer = { type: 'laboratoire', recency: 60, tenure: 110, orders: 2, basket: 70, products: 3, discount: 20, margin: 15 };
  const res = await post('segments', customer);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).segments.length, 6);
  assert.equal((await post('segments', {})).status, 400);
  assert.equal((await post('ventes', customer)).status, 400);
});
