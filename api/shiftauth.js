// Vercel serverless proxy for ShiftAuth + PlayFab
// Handles two actions via _action in body:
//   _action: "playfab" → LoginWithCustomID on PlayFab title 1C9B1A
//   _action: "signin"  → POST to signin.gillavr.com/signin (ShiftAuth)

const SHIFT_HOSTS = [
  'https://signin.gillavr.com',
  'https://gillavr.pages.dev'
];

const PLAYFAB_TITLE = '1C9B1A'; // open-source/dev title that allows LoginWithCustomID

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { _action = 'signin', ...body } = req.body || {};

  if (_action === 'playfab') {
    // Server-side PlayFab LoginWithCustomID — avoids any browser origin restrictions
    const pfBody = {
      TitleId: PLAYFAB_TITLE,
      CustomId: body.customId || 'device-unknown',
      CreateAccount: true
    };
    try {
      const resp = await fetch(`https://${PLAYFAB_TITLE}.playfabapi.com/Client/LoginWithCustomID`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-PlayFabSDK': 'UnitySDK-2.244.260922'
        },
        body: JSON.stringify(pfBody)
      });
      const text = await resp.text();
      res.status(resp.status).send(text);
    } catch (e) {
      res.status(502).json({ ok: false, reason: 'PlayFab request failed: ' + e.message });
    }
    return;
  }

  // Default: forward to ShiftAuth /signin
  const bodyText = JSON.stringify(body);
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
