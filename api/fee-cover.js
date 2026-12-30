import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { TransactionDataBuilder } from '@mysten/sui/transactions';
import { fromBase64, normalizeSuiAddress } from '@mysten/sui/utils';

const MAX_BUDGET = 40_000_000n;
const MAX_GAS_PRICE = 10_000n;
const MAX_COMMANDS = 3;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 20;

const COVERED_CALLS = new Set(['claim_studio_can', 'post', 'post_with_snapshot', 'mint_yeti', 'sync_remixes']);

const hitsByOrigin = new Map();

export function resetCoverRateLimit() {
  hitsByOrigin.clear();
}

function checkRateLimit(originKey, now = Date.now()) {
  const key = String(originKey || 'anon');
  const recent = (hitsByOrigin.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) {
    hitsByOrigin.set(key, recent);
    return false;
  }
  recent.push(now);
  hitsByOrigin.set(key, recent);
  return true;
}

function resolveEnv(env = process.env) {
  const gasKey = String(env.STUDIO_GAS_KEY || '').trim();
  const pkgId = String(env.VITE_PACKAGE_ID || env.VITE_PACKAGE || env.STUDIO_PACKAGE_ID || '').trim();
  return { gasKey, pkgId };
}

export function inspectCoverRequest(bytes, coverAddr, pkgId) {
  if (!(bytes instanceof Uint8Array) || !bytes.length) {
    return { ok: false, reason: 'Transaction bytes are missing.' };
  }
  let data;
  try {
    data = TransactionDataBuilder.fromBytes(bytes);
  } catch {
    return { ok: false, reason: 'Could not decode Sui transaction bytes.' };
  }

  if (!data.sender) {
    return { ok: false, reason: 'Transaction must specify a sender.' };
  }

  const gas = data.gasData || {};
  if (!gas.owner || normalizeSuiAddress(gas.owner) !== normalizeSuiAddress(coverAddr)) {
    return { ok: false, reason: 'Gas owner does not match the studio fee cover wallet.' };
  }

  if (!Array.isArray(gas.payment) || gas.payment.length !== 0) {
    return { ok: false, reason: 'Fee cover requires address-balance gas with an empty payment list.' };
  }

  let budget;
  let price;
  try {
    budget = BigInt(gas.budget ?? 0);
    price = BigInt(gas.price ?? 0);
  } catch {
    return { ok: false, reason: 'Gas budget or price is invalid.' };
  }

  if (budget <= 0n || budget > MAX_BUDGET) {
    return { ok: false, reason: `Gas budget exceeds studio limit (${MAX_BUDGET} MIST).` };
  }
  if (price <= 0n || price > MAX_GAS_PRICE) {
    return { ok: false, reason: `Gas price exceeds studio limit (${MAX_GAS_PRICE} MIST).` };
  }

  const commands = data.commands || [];
  if (commands.length < 1 || commands.length > MAX_COMMANDS) {
    return { ok: false, reason: `Transaction must contain 1 to ${MAX_COMMANDS} commands.` };
  }

  const expectedPkg = normalizeSuiAddress(pkgId);
  for (const cmd of commands) {
    const call = cmd?.MoveCall;
    if (!call) {
      return { ok: false, reason: 'Fee cover only signs MoveCall commands.' };
    }
    if (normalizeSuiAddress(call.package) !== expectedPkg || call.module !== 'studio') {
      return { ok: false, reason: 'MoveCall target is outside the Yeti Studio package.' };
    }
    if (!COVERED_CALLS.has(call.function)) {
      return { ok: false, reason: `Function ${call.function} is not eligible for fee cover.` };
    }
  }

  return { ok: true, sender: normalizeSuiAddress(data.sender) };
}

export async function processCover(method, rawText, originKey = 'local', env = process.env) {
  const verb = String(method || 'GET').toUpperCase();
  if (verb === 'OPTIONS') {
    return { status: 204, body: null };
  }

  const { gasKey, pkgId } = resolveEnv(env);
  let keypair = null;
  if (gasKey) {
    try {
      keypair = Ed25519Keypair.fromSecretKey(gasKey);
    } catch {
      keypair = null;
    }
  }
  const coverAddress = keypair ? keypair.toSuiAddress() : '';
  const configured = Boolean(coverAddress && pkgId);

  if (verb === 'GET') {
    return { status: 200, body: { configured, coverAddress: configured ? coverAddress : '' } };
  }

  if (verb !== 'POST') {
    return { status: 405, body: { error: 'Method not allowed.' } };
  }

  if (!configured) {
    return { status: 503, body: { error: 'Studio fee cover is not configured.' } };
  }

  if (!checkRateLimit(originKey)) {
    return { status: 429, body: { error: 'Too many fee cover requests. Wait a minute and retry.' } };
  }

  let payload;
  try {
    payload = JSON.parse(rawText || '{}');
  } catch {
    return { status: 400, body: { error: 'Request body must be valid JSON.' } };
  }

  const encoded = payload.txBytes || payload.bytes;
  if (typeof encoded !== 'string' || !encoded.trim()) {
    return { status: 400, body: { error: 'Missing base64 txBytes.' } };
  }

  let txBytes;
  try {
    txBytes = fromBase64(encoded.trim());
  } catch {
    return { status: 400, body: { error: 'Invalid base64 transaction bytes.' } };
  }

  const check = inspectCoverRequest(txBytes, coverAddress, pkgId);
  if (!check.ok) {
    return { status: 400, body: { error: check.reason } };
  }

  const { signature } = await keypair.signTransaction(txBytes);
  return { status: 200, body: { signature, coverAddress } };
}

function readNodeBody(req) {
  if (typeof req.body === 'string') return Promise.resolve(req.body);
  if (req.body && typeof req.body === 'object') return Promise.resolve(JSON.stringify(req.body));
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export default async function handler(req, res) {
  const originKey =
    (req.headers?.['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown';
  const rawText = req.method === 'POST' ? await readNodeBody(req) : '';
  const { status, body } = await processCover(req.method, rawText, originKey, process.env);

  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  if (body === null) {
    res.end();
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}
