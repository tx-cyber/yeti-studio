import { toBase64 } from '@mysten/sui/utils';

const ENDPOINT = '/api/fee-cover';

let cachedCover = undefined;

export function resetCoverCache() {
  cachedCover = undefined;
}

export async function getCoverAddress(fetchImpl = globalThis.fetch) {
  if (cachedCover !== undefined) return cachedCover;
  if (typeof fetchImpl !== 'function') {
    cachedCover = '';
    return '';
  }
  try {
    const res = await fetchImpl(ENDPOINT, { method: 'GET', headers: { Accept: 'application/json' } });
    if (!res?.ok) {
      cachedCover = '';
      return '';
    }
    const json = await res.json();
    cachedCover = json?.configured && typeof json.coverAddress === 'string' ? json.coverAddress : '';
    return cachedCover;
  } catch {
    cachedCover = '';
    return '';
  }
}

export async function signWithCover(bytes, fetchImpl = globalThis.fetch) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('Network fetch is unavailable for fee cover.');
  }
  const txBytes = bytes instanceof Uint8Array ? toBase64(bytes) : String(bytes || '');
  const res = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ txBytes })
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (!res?.ok || !json?.signature) {
    throw new Error(json?.error || `Fee cover rejected transaction (${res?.status || 'network error'}).`);
  }
  return { signature: json.signature, coverAddress: json.coverAddress || '' };
}
