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

  const { code } = req.query;
  if (!code) return res.status(400).json({ error: 'Missing code' });

  const key = `session:${code.toUpperCase()}`;
  const result = await kv(['get', key]);

  if (!result.result) return res.status(404).json({ error: 'Session not found' });

  let state;
  try {
    state = typeof result.result === 'string' ? JSON.parse(result.result) : result.result;
  } catch {
    return res.status(500).json({ error: 'Corrupt session data' });
  }

  res.status(200).json({ state });
}
