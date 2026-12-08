// Vercel serverless proxy for ShiftAuth + PlayFab
// _action: "playfab"      → LoginWithCustomID on title 1C9B1A (dev title, unrestricted)
// _action: "playfab-real" → LoginWithCustomID on title 1E8B93 (real Gilla title, may be blocked)
// _action: "nonce"        → POST to signin.gillavr.com/nonce  (step 1 of 3-step auth)
// _action: "challenge"    → POST to signin.gillavr.com/challenge (step 2 of 3-step auth)
// _action: "signin"       → POST to signin.gillavr.com/signin (ShiftAuth step 3)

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

async function shiftPost(path, body) {
  const bodyText = JSON.stringify(body);
  for (const host of SHIFT_HOSTS) {
    try {
      const resp = await fetch(host + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyText
      });
      return { status: resp.status, text: await resp.text(), host };
    } catch (e) {
      // try next host
    }
  }
  throw new Error('all ShiftAuth hosts failed for ' + path);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { _action = 'signin', ...body } = req.body || {};

  if (_action === 'playfab' || _action === 'playfab-real') {
    const titleId = _action === 'playfab-real' ? '1E8B93' : '1C9B1A';
    try {
      const { status, text } = await playfabLogin(titleId, body.customId);
      res.status(status).send(text);
    } catch (e) {
      res.status(502).json({ ok: false, reason: 'PlayFab request failed: ' + e.message });
    }
    return;
  }

  if (_action === 'nonce') {
    try {
      const { status, text, host } = await shiftPost('/nonce', body);
      res.setHeader('X-Shift-Host', host);
      res.setHeader('X-Sent-Body', JSON.stringify(body).slice(0, 256));
      res.status(status).send(text);
    } catch (e) {
      res.status(502).json({ ok: false, reason: e.message });
    }
    return;
  }

  if (_action === 'challenge') {
    try {
      const { status, text, host } = await shiftPost('/challenge', body);
      res.setHeader('X-Shift-Host', host);
      res.setHeader('X-Sent-Body', JSON.stringify(body).slice(0, 256));
      res.status(status).send(text);
    } catch (e) {
      res.status(502).json({ ok: false, reason: e.message });
    }
    return;
  }

  if (_action === 'probe') {
    // Raw probe: try GET and POST on multiple paths to discover what endpoints exist
    const paths = ['/signin', '/nonce', '/challenge', '/ticket', '/login', '/auth', '/'];
    const results = {};
    for (const path of paths) {
      for (const method of ['GET', 'POST']) {
        const key = method + ' ' + path;
        for (const host of SHIFT_HOSTS) {
          try {
            const opts = { method, headers: { 'Content-Type': 'application/json' } };
            if (method === 'POST') opts.body = JSON.stringify({ appId: 'gilla' });
            const r = await fetch(host + path, opts);
            const t = await r.text();
            results[key] = { status: r.status, body: t.slice(0, 100), host };
            break;
          } catch (e) {
            results[key] = { error: e.message };
          }
        }
      }
    }
    res.status(200).json(results);
    return;
  }

  // Default: forward to ShiftAuth /signin (step 3)
  const bodyText = JSON.stringify(body);
  res.setHeader('X-Sent-Body', bodyText.slice(0, 512));

  try {
    const { status, text, host } = await shiftPost('/signin', body);
    res.setHeader('X-Shift-Host', host);
    res.status(status).send(text);
  } catch (e) {
    res.status(502).json({ ok: false, reason: e.message });
  }
}
