import type { Player, PaymentMethod, RatingMode } from '../types';

function detectPaymentMethod(text: string): PaymentMethod | null {
  const t = text.toLowerCase();
  if (t.includes('gcash')) return 'GCash';
  if (t.includes('maya') || t.includes('paymaya')) return 'Maya';
  if (['BPI', 'BDO', 'UnionBank', 'InstaPay', 'GoTyme', 'SeaBank', 'Bank'].some(
    (k) => text.toLowerCase().includes(k.toLowerCase()),
  )) return 'Bank';
  if (t.includes('cash')) return 'Cash';
  return null;
}

function detectRating(raw: string, ratingMode: RatingMode): number {
  if (ratingMode === 'OFF') return 0;
  if (/^\+\s?1$/.test(raw.trim()) || /^NR$/i.test(raw.trim())) return 2.0;
  const n = parseFloat(raw);
  if (!isNaN(n)) {
    if (ratingMode === 'SCALE_1_5') return Math.min(5, Math.max(1, n));
    if (ratingMode === 'DUPR') return Math.min(8, Math.max(2, n));
  }
  return 2.0;
}

export interface ParsedParticipant {
  name: string;
  rating: number;
  paid: boolean;
  paymentMethod: PaymentMethod | null;
  isWaitlist: boolean;
}

export interface ReclubParseResult {
  clubName: string | null;
  sessionTitle: string | null;
  confirmed: ParsedParticipant[];
  waitlist: ParsedParticipant[];
}

const SKIP_STATUSES = /declined|not.going|cancelled/i;
const WAITLIST_RE = /waitlist/i;

/** Parse pasted Reclub meet detail text */
export function parseReclubText(text: string, ratingMode: RatingMode): ReclubParseResult {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  let clubName: string | null = null;
  let sessionTitle: string | null = null;
  const confirmed: ParsedParticipant[] = [];
  const waitlist: ParsedParticipant[] = [];
  let inWaitlist = false;

  for (const line of lines) {
    if (/^club\s*:/i.test(line)) { clubName = line.replace(/^club\s*:/i, '').trim(); continue; }
    if (/^(meet|session|event)\s*(title|name)?\s*:/i.test(line)) { sessionTitle = line.replace(/^(meet|session|event)\s*(title|name)?\s*:/i, '').trim(); continue; }
    if (WAITLIST_RE.test(line) && !line.includes(' ')) { inWaitlist = true; continue; }
    if (/^confirmed/i.test(line)) { inWaitlist = false; continue; }
    if (SKIP_STATUSES.test(line)) continue;

    const participantMatch = line.match(/^(.+?)\s{2,}(.*)/);
    if (!participantMatch) {
      const name = line.trim();
      if (name.length < 2) continue;
      (inWaitlist ? waitlist : confirmed).push({ name, rating: detectRating('NR', ratingMode), paid: false, paymentMethod: null, isWaitlist: inWaitlist });
      continue;
    }

    const namePart = participantMatch[1].trim();
    const restParts = participantMatch[2].trim().split(/\s+/);
    let rating = 2.0;
    let paid = false;
    let paymentMethod: PaymentMethod | null = null;

    for (const part of restParts) {
      if (/^paid$/i.test(part)) { paid = true; continue; }
      if (/^\d+(\.\d+)?$/.test(part) || /^\+\s?1$/i.test(part) || /^NR$/i.test(part)) { rating = detectRating(part, ratingMode); continue; }
      const pm = detectPaymentMethod(part);
      if (pm) { paymentMethod = pm; paid = true; }
    }
    if (!paid) { const pm = detectPaymentMethod(restParts.join(' ')); if (pm) { paymentMethod = pm; paid = true; } }

    (inWaitlist ? waitlist : confirmed).push({ name: namePart, rating, paid, paymentMethod, isWaitlist: inWaitlist });
  }

  return { clubName, sessionTitle, confirmed, waitlist };
}

// ---------------------------------------------------------------------------
// Reclub meet link fetcher — parses __NUXT_DATA__ from the meet page HTML
// ---------------------------------------------------------------------------

function extractMeetCode(input: string): string {
  const m = input.trim().match(/(?:reclub\.co\/m\/|^)([A-Z0-9]{4,8})$/i);
  if (!m) throw new Error('Enter a Reclub meet code (e.g. T53O1W) or full link (https://reclub.co/m/T53O1W)');
  return m[1].toUpperCase();
}

type Flat = unknown[];

/** Follow Nuxt reactive wrappers to get the underlying flat-array index. */
function unwrapIdx(arr: Flat, idx: number): number {
  const v = arr[idx];
  if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'string' &&
    ['Reactive', 'ShallowReactive', 'Ref'].includes(v[0] as string)) {
    return unwrapIdx(arr, v[1] as number);
  }
  return idx;
}

/** Read a string out of the flat array, following one level of index indirection. */
function strAt(arr: Flat, idx: number): string | null {
  const resolved = unwrapIdx(arr, idx);
  const v = arr[resolved];
  return typeof v === 'string' ? v : null;
}

/** Resolve a property value: if it's a number it's an index; return the raw value at that index. */
function propVal(arr: Flat, obj: Record<string, unknown>, key: string): unknown {
  const v = obj[key];
  if (typeof v === 'number') return arr[unwrapIdx(arr, v)];
  return v;
}

function parseMeetHtml(html: string, ratingMode: RatingMode): ReclubParseResult {
  const scriptMatch = html.match(/<script[^>]+id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!scriptMatch) throw new Error('Could not find meet data in page. The meet may require login.');

  const arr: Flat = JSON.parse(scriptMatch[1]);

  // Find the meet object (has both "referenceCode" and "participants" keys)
  let meetObj: Record<string, unknown> | null = null;
  // Find the container that has usersMap + group
  let containerObj: Record<string, unknown> | null = null;

  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const o = v as Record<string, unknown>;
    if ('participants' in o && 'referenceCode' in o && 'name' in o) meetObj = o;
    if ('usersMap' in o && 'meet' in o && 'group' in o) containerObj = o;
  }

  if (!meetObj || !containerObj) throw new Error('Could not parse participant data from meet page.');

  // Meet / session name
  const sessionTitle = typeof meetObj.name === 'number'
    ? (arr[unwrapIdx(arr, meetObj.name)] as string | null) ?? null
    : null;

  // Club / group name
  const clubName = (() => {
    if (typeof containerObj.group !== 'number') return null;
    const groupIdx = unwrapIdx(arr, containerObj.group);
    const groupObj = arr[groupIdx];
    if (!groupObj || typeof groupObj !== 'object' || Array.isArray(groupObj)) return null;
    const g = groupObj as Record<string, unknown>;
    return typeof g.name === 'number' ? strAt(arr, g.name as number) : null;
  })();

  // Build userId → name map from usersMap
  const userNames = new Map<number, string>();
  if (typeof containerObj.usersMap === 'number') {
    const umIdx = unwrapIdx(arr, containerObj.usersMap);
    const um = arr[umIdx];
    if (um && typeof um === 'object' && !Array.isArray(um)) {
      for (const [uidStr, uIdx] of Object.entries(um as Record<string, unknown>)) {
        if (typeof uIdx !== 'number') continue;
        const userObj = arr[unwrapIdx(arr, uIdx)];
        if (!userObj || typeof userObj !== 'object' || Array.isArray(userObj)) continue;
        const uo = userObj as Record<string, unknown>;
        const name = typeof uo.name === 'number' ? strAt(arr, uo.name as number) : null;
        if (name) userNames.set(parseInt(uidStr), name);
      }
    }
  }

  // Resolve participants array
  const confirmed: ParsedParticipant[] = [];
  const waitlist: ParsedParticipant[] = [];

  if (typeof meetObj.participants === 'number') {
    const pArrIdx = unwrapIdx(arr, meetObj.participants);
    const pArr = arr[pArrIdx];
    if (Array.isArray(pArr)) {
      for (const pIdx of pArr) {
        if (typeof pIdx !== 'number') continue;
        const pObj = arr[pIdx];
        if (!pObj || typeof pObj !== 'object' || Array.isArray(pObj)) continue;
        const p = pObj as Record<string, unknown>;

        const statusVal = propVal(arr, p, 'status');   // 1 = confirmed, 2 = waitlisted
        const refType = propVal(arr, p, 'referenceType'); // 1/2 = user, 3 = +1 guest
        const refId = propVal(arr, p, 'referenceId');

        let name: string | null = null;

        if (refType === 3) {
          // +1 / guest — name is in externalReference.name
          const extRef = propVal(arr, p, 'externalReference');
          if (extRef && typeof extRef === 'object' && !Array.isArray(extRef)) {
            const er = extRef as Record<string, unknown>;
            name = typeof er.name === 'number' ? strAt(arr, er.name as number)
              : typeof er.name === 'string' ? er.name : null;
          }
        } else if (typeof refId === 'number') {
          name = userNames.get(refId) ?? null;
        }

        if (!name) continue;

        const pp: ParsedParticipant = {
          name,
          rating: ratingMode === 'OFF' ? 0 : 2.0,
          paid: false,
          paymentMethod: null,
          isWaitlist: statusVal === 2,
        };

        if (statusVal === 1) confirmed.push(pp);
        else waitlist.push(pp);
      }
    }
  }

  return { clubName, sessionTitle, confirmed, waitlist };
}

export async function fetchReclubMeet(input: string, ratingMode: RatingMode): Promise<ReclubParseResult> {
  const code = extractMeetCode(input);
  const res = await fetch(`/api/reclub/m/${code}`, { headers: { Accept: 'text/html' } });
  if (!res.ok) throw new Error(`Could not load meet (HTTP ${res.status}). Check the link and try again.`);
  const html = await res.text();
  return parseMeetHtml(html, ratingMode);
}

// ---------------------------------------------------------------------------

export function parsedToPlayer(
  pp: ParsedParticipant,
  ratingMode: RatingMode,
  startingGamesPlayed: number,
): Omit<Player, 'id'> {
  return {
    name: pp.name,
    rating: ratingMode === 'OFF' ? 0 : pp.rating,
    ratingMode,
    status: 'active',
    gamesPlayed: startingGamesPlayed,
    roundsWaited: 0,
    consecutiveGames: 0,
    manualSwapBoost: false,
    paid: pp.paid,
    paymentMethod: pp.paymentMethod,
    wins: 0,
    losses: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    partnersPlayed: {},
    opponentsPlayed: {},
    fixedPartnerId: null,
    restGamesRemaining: 0,
    queuedAt: Date.now(),
  };
}

/** Normalize a raw rating string input (from the Quick-Add form) */
export function normalizeRating(raw: string, ratingMode: RatingMode): number {
  if (ratingMode === 'OFF') return 0;
  return detectRating(raw, ratingMode);
}
