// Vercel serverless CORS proxy for ShiftAuth
// vercel.json rewrites /api/shiftauth/* → this function
// req.url will be /api/shiftauth/nonce, /api/shiftauth/signin, etc.

const SHIFT_HOSTS = [
  'https://signin.gillavr.com',
  'https://gillavr.pages.dev'
];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  // Parse sub-path from req.url
  // e.g. /api/shiftauth/nonce → /nonce
  //      /api/shiftauth       → /signin  (default)
  const rawUrl = req.url || '';
  const afterBase = rawUrl.replace(/^\/api\/shiftauth/, '').split('?')[0];
  const subPath = afterBase && afterBase !== '/' ? afterBase : '/signin';

  const bodyText = req.method !== 'GET' && req.body
    ? JSON.stringify(req.body)
    : undefined;

  for (const host of SHIFT_HOSTS) {
    try {
      const url = host + subPath;
      const resp = await fetch(url, {
        method: req.method === 'GET' ? 'GET' : 'POST',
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
