// Vercel serverless CORS proxy for ShiftAuth
// Handles any path: /api/shiftauth/nonce, /api/shiftauth/signin, etc.
// Strips /api/shiftauth prefix and forwards to the real ShiftAuth servers.

const SHIFT_HOSTS = [
  'https://signin.gillavr.com',
  'https://gillavr.pages.dev'
];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  // Extract sub-path: /api/shiftauth/nonce -> /nonce, /api/shiftauth/signin -> /signin
  const prefix = '/api/shiftauth';
  let subPath = req.url || '';
  // Strip query string from subPath for path determination
  const qIdx = subPath.indexOf('?');
  const qs = qIdx >= 0 ? subPath.slice(qIdx) : '';
  subPath = qIdx >= 0 ? subPath.slice(0, qIdx) : subPath;
  if (subPath.startsWith(prefix)) subPath = subPath.slice(prefix.length) || '/';
  if (!subPath.startsWith('/')) subPath = '/' + subPath;

  const bodyText = req.method !== 'GET' ? JSON.stringify(req.body) : undefined;

  for (const host of SHIFT_HOSTS) {
    try {
      const url = host + subPath + qs;
      const resp = await fetch(url, {
        method: req.method,
        headers: { 'Content-Type': 'application/json' },
        body: bodyText
      });
      const text = await resp.text();
      // Forward status and body verbatim
      res.status(resp.status).send(text);
      return;
    } catch (e) {
      // try next host
    }
  }

  res.status(502).json({ ok: false, reason: 'all ShiftAuth hosts failed' });
}
