import cookieSession from 'cookie-session';
import express from 'express';
import helmet from 'helmet';
import { PAGES, pagesFor } from '../shared/pages.js';
import { predict } from './models.js';
import { checkPassword } from './passwords.js';
import { getEmbed } from './powerbi.js';

const SESSION_MS = 8 * 60 * 60 * 1000;
const POWERBI_SCOPE = ['https://analysis.windows.net/powerbi/api/.default'];
const LOGIN_SCOPES = ['openid', 'profile', 'email'];

/** `msal` is a ConfidentialClientApplication and `pkce` a CryptoProvider; both are injected so tests need no network. */
export function createApp({ config, msal, pkce, production = false, embed = getEmbed }) {
  const app = express();
  const https = config.baseUrl.startsWith('https://');
  const configured = config.missing.length === 0;
  const redirectUri = `${config.baseUrl}/auth/callback`;

  if (https) app.set('trust proxy', 1);
  app.use(
    helmet({
      // Vite's dev server needs inline scripts, so the policy only applies to the built site.
      contentSecurityPolicy: production && {
        directives: {
          'frame-src': ['https://app.powerbi.com'],
          'upgrade-insecure-requests': https ? [] : null,
        },
      },
      strictTransportSecurity: https,
      // The secure embed link signs in through a popup, which the default 'same-origin' breaks.
      crossOriginOpenerPolicy: { policy: config.embedUrl ? 'same-origin-allow-popups' : 'same-origin' },
    }),
  );

  app.use(['/api', '/auth'], (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // Public like the home page: it answers with a prediction, never with the sales behind the models.
  app.post('/api/predictions/:model', express.json({ limit: '2kb' }), (req, res) => {
    const result = predict(req.params.model, req.body);
    if (!result) return res.status(400).json({ error: 'bad_input' });
    res.json(result);
  });

  if (!configured) {
    app.get('/api/session', (req, res) =>
      res.json({ configured: false, missing: production ? [] : config.missing, pages: PAGES.map((p) => p.slug) }),
    );
    app.use(['/api', '/auth'], (req, res) => res.status(503).json({ error: 'not_configured' }));
    return app;
  }

  app.use(
    ['/api', '/auth'],
    cookieSession({ name: 'hr', keys: [config.sessionSecret], maxAge: SESSION_MS, httpOnly: true, sameSite: 'lax', secure: https }),
  );

  // The cookie's maxAge is only a browser hint, so the expiry is also checked here.
  const currentUser = (req) => (req.session?.user?.exp > Date.now() ? req.session.user : null);

  app.get('/api/session', (req, res) => {
    const user = currentUser(req);
    const access = user && config.access.get(user.email);
    res.json({
      configured: true,
      signIn: config.embedUrl ? 'password' : 'microsoft',
      user: user && { name: user.name, role: access?.role },
      pages: access ? pagesFor(access.role) : [],
      embedUrl: access && config.embedUrl,
    });
  });

  app.post('/auth/logout', (req, res) => {
    req.session = null;
    res.redirect(303, '/');
  });

  // Secure embed: the site account decides the pages; Power BI still asks for its own sign-in and filters the data.
  if (config.embedUrl) {
    app.post('/auth/login', express.json({ limit: '2kb' }), async (req, res) => {
      const { name, password } = req.body ?? {};
      if (typeof name !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'bad_input' });
      const email = name.trim().toLowerCase();
      if (!(await checkPassword(password, config.access.get(email)?.password))) return res.status(401).json({ error: 'bad_login' });
      req.session = { user: { email, name: email, exp: Date.now() + SESSION_MS } };
      res.status(204).end();
    });
    app.use(['/api', '/auth'], (req, res) => res.status(404).json({ error: 'not_found' }));
    return app;
  }

  app.get('/api/embed', async (req, res) => {
    const user = currentUser(req);
    if (!user) return res.status(401).json({ error: 'signed_out' });
    const access = config.access.get(user.email);
    if (!access) return res.status(403).json({ error: 'no_access' });
    try {
      // An embed token never outlives the Entra token behind it, so a cached one would shorten it.
      const { accessToken } = await msal.acquireTokenByClientCredential({ scopes: POWERBI_SCOPE, skipCache: true });
      res.json(await embed(config, accessToken, user.email, access));
    } catch (error) {
      console.error('Embed token failed:', error.message);
      res.status(502).json({ error: 'powerbi_unavailable' });
    }
  });

  app.get('/auth/login', async (req, res) => {
    const page = PAGES.find((p) => p.slug === req.query.page) ?? PAGES[0];
    const { verifier, challenge } = await pkce.generatePkceCodes();
    const state = pkce.createNewGuid();
    const nonce = pkce.createNewGuid();
    req.session = { login: { verifier, state, nonce, slug: page.slug } };
    res.redirect(
      await msal.getAuthCodeUrl({ scopes: LOGIN_SCOPES, redirectUri, state, nonce, codeChallenge: challenge, codeChallengeMethod: 'S256' }),
    );
  });

  app.get('/auth/callback', async (req, res) => {
    const login = req.session?.login;
    req.session = null;
    if (!login || typeof req.query.code !== 'string' || req.query.state !== login.state) return res.redirect('/rapport?connexion=echec');
    try {
      const { idTokenClaims: claims } = await msal.acquireTokenByCode({
        code: req.query.code,
        scopes: LOGIN_SCOPES,
        redirectUri,
        codeVerifier: login.verifier,
      });
      if (claims.nonce !== login.nonce || claims.tid !== config.tenantId) throw new Error('ID token does not match this sign-in');
      req.session = {
        user: { email: claims.preferred_username.toLowerCase(), name: claims.name, exp: Date.now() + SESSION_MS },
      };
      res.redirect(`/rapport/${login.slug}`);
    } catch (error) {
      console.error('Sign-in failed:', error.message);
      res.redirect('/rapport?connexion=echec');
    }
  });

  app.use(['/api', '/auth'], (req, res) => res.status(404).json({ error: 'not_found' }));
  return app;
}
