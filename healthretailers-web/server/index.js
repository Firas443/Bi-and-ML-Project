import { fileURLToPath } from 'node:url';
import { ConfidentialClientApplication, CryptoProvider } from '@azure/msal-node';
import express from 'express';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const production = process.argv.includes('--production');
const config = loadConfig();
const configured = config.missing.length === 0;

const app = createApp({
  config,
  production,
  pkce: new CryptoProvider(),
  msal:
    configured &&
    !config.embedUrl &&
    new ConfidentialClientApplication({
      auth: {
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        authority: `https://login.microsoftonline.com/${config.tenantId}`,
      },
    }),
});

if (production) {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  // A kept copy of the page keeps its old security headers, which can break the Power BI sign-in window.
  const headers = { 'Cache-Control': 'no-store' };
  app.use(express.static(dist, { index: false }));
  app.get(['/', '/rapport', '/rapport/:page'], (req, res) => res.sendFile('index.html', { root: dist, headers, cacheControl: false, etag: false, lastModified: false }));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
}

const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Health Retailers: http://localhost:${port}`);
  if (!configured) console.log(`Not connected to Power BI yet. Missing: ${config.missing.join(', ')}`);
});
