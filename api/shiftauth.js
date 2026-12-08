// Vercel serverless proxy for ShiftAuth + PlayFab
// _action: "playfab"      → LoginWithCustomID on title 1C9B1A (dev title, unrestricted)
// _action: "playfab-real" → LoginWithCustomID on title 1E8B93 (real Gilla title, may be blocked)
// _action: "signin"       → POST to signin.gillavr.com/signin (ShiftAuth)

const SHIFT_HOSTS = [
  'https://signin.gillavr.com',
  'https://gillavr.pages.dev'
];

async function playfabLogin(titleId, customId) {
  const pfBody = {
    TitleId: titleId,
    CustomId: customId || 'device-unknown',
    CreateAccount: true
  };
  const resp = await fetch(`https://${titleId}.playfabapi.com/Client/LoginWithCustomID`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-PlayFabSDK': 'UnitySDK-2.244.260922'
    },
    body: JSON.stringify(pfBody)
  });
  return { status: resp.status, text: await resp.text() };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { _action = 'signin', ...body } = req.body || {};

  if (_action === 'playfab' || _action === 'playfab-real') {
    // Server-side PlayFab LoginWithCustomID
    // 1C9B1A = open-source dev title (LoginWithCustomID enabled)
    // 1E8B93 = real live Gilla title (may have LoginWithCustomID restricted)
    const titleId = _action === 'playfab-real' ? '1E8B93' : '1C9B1A';
    try {
      const { status, text } = await playfabLogin(titleId, body.customId);
      res.status(status).send(text);
    } catch (e) {
      res.status(502).json({ ok: false, reason: 'PlayFab request failed: ' + e.message });
    }
    return;
  }

  // Default: forward to ShiftAuth /signin
  // Echo the outgoing body in a custom header so the browser can log exactly what we sent
  const bodyText = JSON.stringify(body);
  res.setHeader('X-Sent-Body', bodyText.slice(0, 512));

  for (const host of SHIFT_HOSTS) {
    try {
      const resp = await fetch(host + '/signin', {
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
