// Vercel serverless function — ShiftAuth CORS proxy
const SHIFT_TARGETS = [
  'https://signin.gillavr.com/signin',
  'https://gillavr.pages.dev/signin'
];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const body = JSON.stringify(req.body);

  for (const target of SHIFT_TARGETS) {
    try {
      const resp = await fetch(target, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body
      });
      const text = await resp.text();
      res.status(resp.status).send(text);
      return;
    } catch (e) {
      // try next
    }
  }

  res.status(502).json({ ok: false, reason: 'all ShiftAuth endpoints failed' });
}
