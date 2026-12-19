/**
 * Integer-kobo, whole-unit, and Africa/Lagos calendar date helpers.
 */

const NAIRA_FORMATTER = new Intl.NumberFormat('en-NG');

/**
 * Parse a Naira input string/number into non-negative integer kobo.
 * Returns { ok: true, kobo } or { ok: false, error }.
 */
export function parseNairaToKobo(raw) {
  const str = String(raw ?? '').trim().replace(/,/g, '');
  if (!str) {
    return { ok: false, error: 'Enter an amount in Naira.' };
  }
  if (str.startsWith('-')) {
    return { ok: false, error: 'Amount cannot be negative.' };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return { ok: false, error: 'Use a valid Naira amount (up to 2 decimals).' };
  }
  const [wholePart, fracPart = ''] = str.split('.');
  const whole = Number.parseInt(wholePart, 10);
  const koboFrac = Number.parseInt(fracPart.padEnd(2, '0'), 10);
  const total = whole * 100 + koboFrac;
  if (!Number.isSafeInteger(total) || total < 0) {
    return { ok: false, error: 'Amount is too large.' };
  }
  return { ok: true, kobo: total };
}

/**
 * Format integer kobo as an input string (e.g. 500000 -> "5000", 500050 -> "5000.50").
 */
export function koboToInputString(kobo) {
  const safe = Number.isFinite(kobo) ? Math.max(0, Math.trunc(kobo)) : 0;
  const naira = Math.floor(safe / 100);
  const rem = safe % 100;
  if (rem === 0) {
    return String(naira);
  }
  return `${naira}.${String(rem).padStart(2, '0')}`;
}

/**
 * Parse a whole-unit integer input.
 */
export function parseWholeUnits(raw, { min = 0, label = 'Units' } = {}) {
  const str = String(raw ?? '').trim();
  if (!str) {
    return { ok: false, error: `${label} is required.` };
  }
  if (str.startsWith('-')) {
    return { ok: false, error: `${label} cannot be negative.` };
  }
  if (!/^\d+$/.test(str)) {
    return { ok: false, error: `${label} must be a whole number.` };
  }
  const value = Number.parseInt(str, 10);
  if (!Number.isSafeInteger(value) || value < min) {
    return {
      ok: false,
      error: min === 1 ? `${label} must be at least 1.` : `${label} cannot be less than ${min}.`,
    };
  }
  return { ok: true, value };
}

/**
 * Format integer kobo into Naira display text (e.g. ₦5,000 or -₦1,500).
 */
export function formatNaira(kobo) {
  const safe = Number.isFinite(kobo) ? Math.trunc(kobo) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const naira = Math.floor(abs / 100);
  const remKobo = abs % 100;
  if (remKobo === 0) {
    return `${sign}₦${NAIRA_FORMATTER.format(naira)}`;
  }
  return `${sign}₦${NAIRA_FORMATTER.format(naira)}.${String(remKobo).padStart(2, '0')}`;
}

/**
 * Return YYYY-MM-DD in Africa/Lagos timezone.
 */
export function getLagosDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Add whole days to a YYYY-MM-DD string safely in UTC calendar math.
 */
export function shiftLagosDate(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Format YYYY-MM-DD cleanly (e.g. "Dec 18, 2026").
 */
export function formatLagosDateLabel(dateStr) {
  try {
    const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    return new Intl.DateTimeFormat('en-NG', {
      timeZone: 'Africa/Lagos',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(dt);
  } catch {
    return dateStr;
  }
}

/**
 * Format timestamp nicely for receipt display in Africa/Lagos timezone.
 */
export function formatLagosTime(isoString) {
  try {
    return new Intl.DateTimeFormat('en-NG', {
      timeZone: 'Africa/Lagos',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}
