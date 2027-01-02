import { existsSync, readFileSync } from 'node:fs';
import { ROLES } from '../shared/pages.js';

const REQUIRED = [
  'ENTRA_TENANT_ID',
  'ENTRA_CLIENT_ID',
  'ENTRA_CLIENT_SECRET',
  'POWERBI_WORKSPACE_ID',
  'POWERBI_REPORT_ID',
  'SESSION_SECRET',
];

export function parseAccess(json) {
  const access = new Map();
  for (const [email, account] of Object.entries(JSON.parse(json))) {
    if (!Object.hasOwn(ROLES, account.role)) throw new Error(`access.json: unknown role "${account.role}"`);
    access.set(email.toLowerCase(), account);
  }
  return access;
}

/** The link given by Power BI under File > Embed report > Website or portal; the full <iframe> code is accepted too. */
export function parseEmbedUrl(text) {
  // The address of the report page in the browser works as well.
  const report = text.match(/^https:\/\/app\.powerbi\.com\/groups\/[^/]+\/reports\/([0-9a-f-]{36})/i);
  if (report) return `https://app.powerbi.com/reportEmbed?reportId=${report[1]}&autoAuth=true`;
  const found = text.match(/https:\/\/[^"'\s]+/)?.[0].replaceAll('&amp;', '&');
  const url = found && new URL(found);
  if (url?.origin !== 'https://app.powerbi.com' || url.pathname !== '/reportEmbed' || !url.searchParams.get('reportId')) {
    throw new Error('POWERBI_EMBED_URL must be the "Website or portal" link: https://app.powerbi.com/reportEmbed?reportId=...');
  }
  return url.href;
}

export function loadConfig(env = process.env, accessFile = new URL('../access.json', import.meta.url)) {
  const baseUrl = (env.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
  const embedUrl = env.POWERBI_EMBED_URL && parseEmbedUrl(env.POWERBI_EMBED_URL);
  const missing = (embedUrl ? ['SESSION_SECRET'] : REQUIRED).filter((key) => !env[key]);
  if (env.SESSION_SECRET && env.SESSION_SECRET.length < 32) missing.push('SESSION_SECRET (32 caractères minimum)');
  const hasAccess = existsSync(accessFile);
  if (!hasAccess) missing.push('access.json');
  return {
    missing,
    baseUrl,
    embedUrl,
    tenantId: env.ENTRA_TENANT_ID,
    clientId: env.ENTRA_CLIENT_ID,
    clientSecret: env.ENTRA_CLIENT_SECRET,
    workspaceId: env.POWERBI_WORKSPACE_ID,
    reportId: env.POWERBI_REPORT_ID,
    sessionSecret: env.SESSION_SECRET,
    access: hasAccess ? parseAccess(readFileSync(accessFile, 'utf8')) : new Map(),
  };
}
