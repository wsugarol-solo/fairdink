const KV_URL = process.env.FAIRDINK_ONLINE_KIOSK_KV_REST_API_URL || process.env.KV_REST_API_URL;
const KV_TOKEN = process.env.FAIRDINK_ONLINE_KIOSK_KV_REST_API_TOKEN || process.env.KV_REST_API_TOKEN;

async function kv(cmd) {
  const res = await fetch(`${KV_URL}/${cmd.map(encodeURIComponent).join('/')}`, {
    headers: { Authorization: `Bearer ${KV_TOKEN}` },
  });
  return res.json();
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();

  const { session } = req.query;
  if (!session) return res.status(400).json({ error: 'Missing session' });

  const data = await kv(['lrange', `checkin:${session.toUpperCase()}`, '0', '-1']);
  const entries = (data.result ?? []).map((s) => {
    try { return JSON.parse(s); } catch { return null; }
  }).filter(Boolean);

  res.status(200).json({ entries });
}
