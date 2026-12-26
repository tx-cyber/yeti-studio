// Browser-side storage for Yeti pictures and recipes on the Walrus testnet.
import { WALRUS_PUBLISHER, WALRUS_PUBLISHERS, WALRUS_AGGREGATOR } from './config.js';

export const DEFAULT_PUBLISHER = WALRUS_PUBLISHER;
export const DEFAULT_PUBLISHERS = WALRUS_PUBLISHERS;
export const DEFAULT_AGGREGATOR = WALRUS_AGGREGATOR;

const GIVE_UP_MS = 20000;

function join(base, ...parts) {
  const head = String(base || '').replace(/\/+$/, '');
  return [head, ...parts.map((p) => encodeURIComponent(p))].join('/');
}

// Publisher replies nest the id under one of several keys; look in each one.
function findId(json) {
  if (!json || typeof json !== 'object') return '';
  const hit = Object.values(json)
    .map((v) => v?.blobObject?.blobId ?? v?.blobId)
    .find((v) => typeof v === 'string' && v);
  return hit || '';
}

export function picUrl(id, aggregator = DEFAULT_AGGREGATOR) {
  const key = String(id ?? '').trim();
  return key ? join(aggregator, 'v1', 'blobs', key) : '';
}

export function buildYetiMetadata({
  name,
  lookCode,
  walrusBlobId = '',
  imageUrl = '',
  creator = '',
  parentId = null,
  move = '',
  scene = ''
} = {}) {
  const cleanName = String(name || 'Yeti').trim() || 'Yeti';
  const resolvedImage = imageUrl || picUrl(walrusBlobId);
  return {
    name: cleanName,
    description:
      'A custom 3D Yeti crafted in Yeti Studio by a clean-water supporter. Open the look code to remix it in 3D.',
    image_url: resolvedImage,
    walrus_blob_id: walrusBlobId,
    look_code: String(lookCode || ''),
    creator: String(creator || ''),
    parent_id: parentId || null,
    attributes: [
      ...(move ? [{ trait_type: 'Move', value: move }] : []),
      ...(scene ? [{ trait_type: 'Stage', value: scene }] : [])
    ]
  };
}

function pickPublishers(publisher, publishers) {
  if (Array.isArray(publishers) && publishers.length) {
    return publishers.map((u) => String(u || '').trim()).filter(Boolean);
  }
  if (publisher) return [String(publisher).trim()];
  return DEFAULT_PUBLISHERS;
}

async function put(body, type, { publisher, publishers, aggregator, epochs, fetchImpl, fallbackDataUrl, timeoutMs }) {
  const fail = (error) => ({ ok: false, offline: true, blobId: '', imageUrl: fallbackDataUrl || '', error });
  if (!body) return fail('No snapshot image was captured.');
  if (typeof fetchImpl !== 'function') return fail('Network fetch is unavailable in this environment.');
  const targets = pickPublishers(publisher, publishers);
  const n = Math.max(1, Math.floor(Number(epochs) || 1));
  const limitMs = Math.max(100, Number(timeoutMs) || GIVE_UP_MS);
  let lastError = 'Walrus unreachable right now. Using local snapshot preview.';

  for (const pub of targets) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), limitMs);
    try {
      const res = await fetchImpl(`${join(pub, 'v1', 'blobs')}?epochs=${n}`, {
        method: 'PUT',
        headers: { 'Content-Type': body.type || type },
        body,
        signal: ctl.signal
      });
      if (!res?.ok) {
        lastError = `Walrus publisher returned ${res?.status || 'an error'}. Using local snapshot preview.`;
        continue;
      }
      const blobId = findId(await res.json());
      if (!blobId) {
        lastError = 'Walrus response did not include a blob ID. Using local snapshot preview.';
        continue;
      }
      return {
        ok: true,
        offline: false,
        blobId,
        imageUrl: picUrl(blobId, aggregator || DEFAULT_AGGREGATOR),
        publisher: pub
      };
    } catch (err) {
      lastError = err?.message
        ? `Walrus unreachable (${err.message}). Using local snapshot preview.`
        : 'Walrus unreachable right now. Using local snapshot preview.';
    } finally {
      clearTimeout(timer);
    }
  }
  return fail(lastError);
}

/** Save a rendered PNG Blob. Resolves to { ok, offline, blobId, imageUrl, error? } and never rejects. */
export function savePicture(blob, opts = {}) {
  return put(blob, 'image/png', { fetchImpl: globalThis.fetch, epochs: 1, ...opts });
}

/** Save a JSON recipe (look metadata) the same way. */
export function saveRecipe(obj, opts = {}) {
  const text = JSON.stringify(obj);
  const body = typeof Blob === 'undefined' ? { type: 'application/json', text } : new Blob([text], { type: 'application/json' });
  return put(body, 'application/json', { fetchImpl: globalThis.fetch, epochs: 1, ...opts });
}
