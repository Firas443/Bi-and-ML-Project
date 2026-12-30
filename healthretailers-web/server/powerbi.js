// Names of the security roles in the semantic model. Admin has no role of its own there: it is all six together.
const MODEL_ROLES = {
  Direction: 'Direction générale',
  Commercial: 'Responsable commercial',
  Client: 'Responsable relation client',
  Stock: 'Responsable approvisionnement / stock',
  Achats: 'Responsable achats',
  Finance: 'Responsable financier / caisse',
};

const API = 'https://api.powerbi.com/v1.0/myorg';

async function call(fetchFn, aadToken, path, body) {
  const res = await fetchFn(`${API}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${aadToken}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    throw new Error(`Power BI ${res.status} on ${path} (request ${res.headers.get('requestid')}): ${await res.text()}`);
  }
  return res.json();
}

/** Embed token for one user, always bound to the security role of the semantic model that matches theirs. */
export async function getEmbed({ workspaceId, reportId }, aadToken, email, access, fetchFn = fetch) {
  const report = await call(fetchFn, aadToken, `/groups/${workspaceId}/reports/${reportId}`);
  const { token, expiration } = await call(fetchFn, aadToken, '/GenerateToken', {
    reports: [{ id: report.id }],
    datasets: [{ id: report.datasetId }],
    identities: [
      {
        username: email,
        roles: access.role === 'Admin' ? Object.values(MODEL_ROLES) : [MODEL_ROLES[access.role]],
        datasets: [report.datasetId],
      },
    ],
  });
  return { reportId: report.id, embedUrl: report.embedUrl, token, expiration };
}
