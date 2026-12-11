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

  const { sessionCode, name } = req.body ?? {};
  if (!sessionCode || !name?.trim()) {
    return res.status(400).json({ error: 'Missing sessionCode or name' });
  }

  const entry = JSON.stringify({ id: crypto.randomUUID(), name: name.trim(), timestamp: Date.now() });
  await kv(['rpush', `checkin:${sessionCode.toUpperCase()}`, entry]);
  // Auto-expire check-ins after 24 hours
  await kv(['expire', `checkin:${sessionCode.toUpperCase()}`, '86400']);

  res.status(200).json({ ok: true });
}
