// Vercel serverless CORS proxy for ShiftAuth
// Client sends: { _path: "/nonce", ...actualBody }
// Proxy strips _path, forwards to signin.gillavr.com/<path>

const SHIFT_HOSTS = [
  'https://signin.gillavr.com',
  'https://gillavr.pages.dev'
];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  // Extract _path from body, default to /signin
  const { _path = '/signin', ...body } = req.body || {};
  const subPath = _path.startsWith('/') ? _path : '/' + _path;
  const bodyText = JSON.stringify(body);

  for (const host of SHIFT_HOSTS) {
    try {
      const url = host + subPath;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyText
      });
      const text = await resp.text();
      res.status(resp.status).send(text);
      return;
    } catch (e) {
      // try next host
    }
  }

  res.status(502).json({ ok: false, reason: 'all ShiftAuth hosts failed' });
}
