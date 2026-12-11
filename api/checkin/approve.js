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

  const { sessionCode, entryId } = req.body ?? {};
  if (!sessionCode || !entryId) return res.status(400).json({ error: 'Missing fields' });

  const key = `checkin:${sessionCode.toUpperCase()}`;
  const data = await kv(['lrange', key, '0', '-1']);
  const entries = (data.result ?? []).map((s) => {
    try { return JSON.parse(s); } catch { return null; }
  }).filter(Boolean);

  const target = entries.find((e) => e.id === entryId);
  if (!target) return res.status(404).json({ error: 'Entry not found' });

  // Remove the entry from Redis
  await kv(['lrem', key, '1', JSON.stringify(target)]);

  res.status(200).json({ ok: true });
}
