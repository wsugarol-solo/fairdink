const KV_URL = process.env.FAIRDINK_ONLINE_KIOSK_KV_REST_API_URL || process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.FAIRDINK_ONLINE_KIOSK_KV_REST_API_TOKEN || process.env.KV_REST_API_TOKEN;

async function kv(cmd) {
  const res = await fetch(`${KV_URL}/${cmd.map(encodeURIComponent).join('/')}`, {
    headers: { Authorization: `Bearer ${KV_TOKEN}` },
  });
  return res.json();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  if (!KV_URL || !KV_TOKEN) {
    return res.status(503).json({ error: 'Cloud storage not configured' });
  }

  const { sessionCode, state } = req.body ?? {};
  if (!sessionCode || !state) {
    return res.status(400).json({ error: 'Missing sessionCode or state' });
  }

  try {
    const key = `session:${sessionCode.toUpperCase()}`;
    const payload = JSON.stringify(state);
    const setResult = await kv(['set', key, payload]);
    if (setResult.error) throw new Error(setResult.error);
    await kv(['expire', key, '86400']);
    res.status(200).json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message || 'KV write failed' });
  }
}
