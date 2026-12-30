// On-chain Sui interactions (lazy-loaded when the user opens the donation or wallet flow).
import { SuiGrpcClient } from '@mysten/sui/grpc';
import { SuiGraphQLClient } from '@mysten/sui/graphql';
import { Transaction, TransactionDataBuilder, coinWithBalance } from '@mysten/sui/transactions';
import { fromBase64, normalizeSuiAddress, normalizeStructTag } from '@mysten/sui/utils';
import * as key from './passkey.js';
import { TREASURY, NETWORK, FULLNODE, GRAPHQL, MAINNET_FULLNODE, COINS, PACKAGE, WALL } from './config.js';
import { picUrl } from './walrus.js';
import { getCoverAddress, signWithCover } from './feeCover.js';

export { key };

const client = new SuiGrpcClient({ network: NETWORK, baseUrl: FULLNODE });
const mainnetClient = new SuiGrpcClient({ network: 'mainnet', baseUrl: MAINNET_FULLNODE });

// Convert a decimal string (e.g. '2.5') into exact base units as a BigInt without float rounding.
export function units(text, decimals) {
  const m = /^(\d{1,9})(?:\.(\d*))?$/.exec(String(text).trim());
  if (!m || (m[2] || '').length > decimals) return null;
  const n = BigInt(m[1] + (m[2] || '').padEnd(decimals, '0'));
  return n > 0n ? n : null;
}

const fetchCanId = async (signer) =>
  (await client.listOwnedObjects({ owner: signer.address, type: `${PACKAGE}::studio::Can`, limit: 1 }))
    .objects[0]?.objectId;

export function donation(coin, amount, can) {
  const meta = COINS[coin];
  const baseUnits = units(amount, meta.decimals);
  const tx = new Transaction();
  if (!baseUnits) throw new Error('Enter a valid positive amount.');
  const paymentCoin = coinWithBalance({ type: meta.type, balance: baseUnits });
  if (PACKAGE && can) {
    tx.moveCall({
      target: `${PACKAGE}::studio::give_more`,
      typeArguments: [meta.type],
      arguments: [tx.object(can), paymentCoin]
    });
  } else if (PACKAGE) {
    tx.moveCall({
      target: `${PACKAGE}::studio::give`,
      typeArguments: [meta.type],
      arguments: [paymentCoin]
    });
  } else {
    tx.transferObjects([paymentCoin], TREASURY);
  }
  return tx;
}

// Persist signed transaction bytes before broadcast so interrupted submissions can be
// safely retried or queried by digest without risking a duplicate transfer.
const PENDING_KEY = 'yeti-studio-pending';
export const pending = {
  get: () => {
    try {
      return JSON.parse(localStorage.getItem(PENDING_KEY));
    } catch {
      return null;
    }
  },
  set: (value) => {
    try {
      if (value) localStorage.setItem(PENDING_KEY, JSON.stringify(value));
      else localStorage.removeItem(PENDING_KEY);
    } catch {
      // Storage unavailable (e.g., private browsing).
    }
  }
};

export class Unsure extends Error {}

async function settle({ digest, bytes, signature, signatures }) {
  const sigs = Array.isArray(signatures) && signatures.length ? signatures : [signature];
  let submitError = null;
  try {
    await client.executeTransaction({ transaction: fromBase64(bytes), signatures: sigs });
  } catch (err) {
    submitError = err;
  }
  let res;
  try {
    res = await client.waitForTransaction({
      digest,
      timeout: submitError ? 15000 : 60000,
      include: { effects: true, balanceChanges: true, transaction: true }
    });
  } catch {
    throw new Unsure(
      'Sui has not confirmed the transaction yet. Hold off on sending another transfer and check status again shortly.'
    );
  }
  const txResult = res.Transaction ?? res.FailedTransaction;
  if (!txResult.status.success) {
    pending.set(null);
    throw new Error(
      'Transaction was rejected on Sui. Your donation was not sent; only the network gas fee was consumed.'
    );
  }
  return txResult;
}

async function submitSignedTx(signer, tx, note) {
  tx.setSenderIfNotSet(signer.address);
  let built;
  try {
    built = await tx.build({ client });
  } catch (err) {
    console.error(err);
    throw new Error(
      /insufficient|balance|gas/i.test(err?.message || '')
        ? 'Not enough balance in your wallet to cover this amount plus Sui gas.'
        : 'Could not reach the Sui network right now. Nothing was sent.'
    );
  }
  const { bytes, signature } = await signer.sign(built);
  const record = { digest: TransactionDataBuilder.getDigestFromBytes(built), bytes, signature, ...note };
  if (note) pending.set(record);
  return settle(record);
}

// Fetch current SUI, USDC and optional jerrycan object state for the connected wallet.
export async function loadBalances(signer) {
  const fetchCoin = async (coinType) =>
    BigInt((await client.getBalance({ owner: signer.address, coinType })).balance.balance);
  const [SUI, USDC, can] = await Promise.all([
    fetchCoin(COINS.SUI.type),
    fetchCoin(COINS.USDC.type),
    PACKAGE ? fetchCanId(signer) : null
  ]);
  return { SUI, USDC, can };
}

const GAS_RESERVE = 20000000n; // 0.02 SUI buffer for transaction gas

export function affords(balances, coin, amount) {
  const baseUnits = units(amount, COINS[coin].decimals);
  if (!baseUnits) return 'Enter a valid number like 3 or 2.5.';
  if (balances[coin] < baseUnits) return `Wallet balance is below ${amount} ${coin}.`;
  if (balances.SUI < (coin === 'SUI' ? baseUnits + GAS_RESERVE : GAS_RESERVE)) {
    return 'Keep at least 0.02 SUI in the wallet to cover Sui gas.';
  }
  return '';
}

export async function give(signer, balances, coin, amount) {
  const issue = affords(balances, coin, amount);
  if (issue) throw new Error(issue);
  const txResult = await submitSignedTx(signer, donation(coin, amount, balances.can), { coin, amount });
  pending.set(null);
  return { digest: txResult.digest, own: true, ...(received(txResult) || { coin, amount }) };
}

export async function again() {
  const record = pending.get();
  if (!record) return null;
  const txResult = await settle(record);
  pending.set(null);
  return {
    digest: txResult.digest,
    own: true,
    ...(received(txResult) || { coin: record.coin, amount: record.amount })
  };
}

// Compute withdrawable balances after reserving a small SUI buffer for gas.
export const spare = (balances) => ({
  SUI: balances.SUI > GAS_RESERVE ? balances.SUI - GAS_RESERVE : 0n,
  USDC: balances.USDC
});

export async function takeOut(signer, balances, recipient) {
  const to = String(recipient).trim();
  if (!/^0x[0-9a-f]{64}$/i.test(to)) {
    throw new Error('Enter a full 66-character Sui address starting with 0x.');
  }
  if (normalizeSuiAddress(to) === signer.address) {
    throw new Error('That address belongs to this same wallet.');
  }
  const available = spare(balances);
  const tx = new Transaction();
  const coins = Object.entries(available)
    .filter(([, amount]) => amount > 0n)
    .map(([coin, amount]) => coinWithBalance({ type: COINS[coin].type, balance: amount }));
  if (!coins.length || (!available.SUI && balances.SUI < GAS_RESERVE / 2n)) {
    throw new Error('Not enough balance available to withdraw after reserving SUI for gas.');
  }
  tx.transferObjects(coins, to);
  await submitSignedTx(signer, tx);
}

export const show = (n, coin) =>
  String(Math.floor(Number(n) / 10 ** (COINS[coin].decimals - 4)) / 1e4);

// Extract a verified treasury donation ({ coin, amount }) from transaction balance changes.
export function received(txResult) {
  if (!txResult?.status?.success) return null;
  for (const change of txResult.balanceChanges || []) {
    if (normalizeSuiAddress(change.address) !== TREASURY || BigInt(change.amount) <= 0n) continue;
    for (const [coin, meta] of Object.entries(COINS)) {
      if (normalizeStructTag(change.coinType) === normalizeStructTag(meta.type)) {
        return { coin, amount: String(Number(change.amount) / 10 ** meta.decimals) };
      }
    }
  }
  return null;
}

export async function check(input) {
  const digest = (/[1-9A-HJ-NP-Za-km-z]{43,44}/.exec(input) || [])[0];
  if (!digest) throw new Error('That does not look like a valid Sui transaction digest or link.');
  let res;
  try {
    res = await mainnetClient.getTransaction({ digest, include: { balanceChanges: true, effects: true } });
  } catch (err) {
    throw new Error(
      /not.?found|missing/i.test(String(err?.message || err))
        ? 'Could not locate that transaction on Sui mainnet.'
        : 'Could not reach Sui right now. Try again in a moment.'
    );
  }
  const verified = received(res.Transaction ?? res.FailedTransaction);
  if (!verified) {
    throw new Error('That transaction did not send SUI or USDC to the Lofi Foundation water fund.');
  }
  return { digest, own: false, ...verified };
}

async function submitCoveredTx(signer, makeTx) {
  const coverAddr = await getCoverAddress();
  if (coverAddr) {
    let built;
    try {
      const tx = makeTx();
      tx.setSender(signer.address);
      tx.setGasOwner(coverAddr);
      tx.setGasPayment([]);
      built = await tx.build({ client });
    } catch {
      built = null;
    }
    if (built) {
      const { bytes, signature } = await signer.sign(built);
      try {
        const { signature: coverSig } = await signWithCover(built);
        return await settle({
          digest: TransactionDataBuilder.getDigestFromBytes(built),
          bytes,
          signatures: [signature, coverSig]
        });
      } catch (err) {
        if (err instanceof Unsure) throw err;
        // Fall back to self-paid gas if fee cover co-signing is unavailable.
      }
    }
  }
  return submitSignedTx(signer, makeTx());
}

async function ensureCanId(signer) {
  let can = await fetchCanId(signer);
  if (can) return can;
  const txResult = await submitCoveredTx(signer, () => {
    const tx = new Transaction();
    tx.moveCall({ target: `${PACKAGE}::studio::claim_studio_can`, arguments: [] });
    return tx;
  });
  can =
    (await fetchCanId(signer)) ||
    txResult?.effects?.changedObjects?.find((obj) => obj.idOperation === 'Created')?.objectId;
  if (!can) throw new Error('Could not unlock a starter studio can right now. Please try again.');
  return can;
}

// Optional Move wall & Display NFT integration
export async function post(signer, { name, look, walrusBlobId = '', parent }) {
  if (!PACKAGE || !WALL) throw new Error('Publish the Move package and set VITE_PACKAGE + VITE_WALL first.');
  const can = await ensureCanId(signer);
  const makeTx = () => {
    const tx = new Transaction();
    tx.moveCall({
      target: `${PACKAGE}::studio::post_with_snapshot`,
      arguments: [
        tx.object(WALL),
        tx.object(can),
        tx.pure.string(name || 'Yeti'),
        tx.pure.string(look),
        tx.pure.string(walrusBlobId || ''),
        tx.pure.option('id', parent || null)
      ]
    });
    return tx;
  };
  return (await submitCoveredTx(signer, makeTx)).digest;
}

export async function mintYeti(signer, { name, lookCode, walrusBlobId = '', imageUrl, parentId = null }) {
  if (!PACKAGE || !WALL) {
    throw new Error('Publish the Move package and set VITE_PACKAGE + VITE_WALL to mint on-chain.');
  }
  const can = await ensureCanId(signer);
  const makeTx = () => {
    const tx = new Transaction();
    tx.moveCall({
      target: `${PACKAGE}::studio::mint_yeti`,
      arguments: [
        tx.object(WALL),
        tx.object(can),
        tx.pure.string((name || 'Yeti').slice(0, 40)),
        tx.pure.string(lookCode),
        tx.pure.string(walrusBlobId || ''),
        tx.pure.string(imageUrl),
        tx.pure.option('id', parentId || null)
      ]
    });
    return tx;
  };
  const txResult = await submitCoveredTx(signer, makeTx);
  const created = txResult?.effects?.changedObjects?.find(
    (obj) => obj.idOperation === 'Created' || obj.outputState === 'ObjectWrite'
  );
  return { digest: txResult.digest, nftId: created?.objectId || '' };
}

export async function wall() {
  if (!PACKAGE) return [];
  const gql = new SuiGraphQLClient({ url: GRAPHQL, network: NETWORK });
  const query =
    'query($p: String!, $m: String!) { posted: events(last: 24, filter: { type: $p }) { nodes { contents { json } } } minted: events(last: 24, filter: { type: $m }) { nodes { contents { json } } } }';
  const { data } = await gql.query({
    query,
    variables: {
      p: `${PACKAGE}::studio::Posted`,
      m: `${PACKAGE}::studio::YetiMinted`
    }
  });
  const posted = (data?.posted?.nodes || []).map((node) => {
    const j = node.contents.json;
    const blobId = j.walrus_blob_id || '';
    return {
      id: j.yeti,
      maker: j.maker,
      name: j.name || 'Yeti',
      look: j.look,
      walrusBlobId: blobId,
      imageUrl: picUrl(blobId),
      parentId: j.parent || null,
      kind: 'wall'
    };
  });
  const minted = (data?.minted?.nodes || []).map((node) => {
    const j = node.contents.json;
    const blobId = j.walrus_blob_id || '';
    return {
      id: j.nft_id,
      maker: j.creator,
      name: j.name || 'Yeti',
      look: j.look_code,
      walrusBlobId: blobId,
      imageUrl: j.image_url || picUrl(blobId),
      parentId: j.parent_id || null,
      kind: 'nft'
    };
  });
  const entries = [...minted, ...posted];
  const counts = new Map();
  for (const item of entries) {
    if (item.parentId) counts.set(item.parentId, (counts.get(item.parentId) || 0) + 1);
  }
  return entries
    .map((item) => ({ ...item, remixes: counts.get(item.id) || 0 }))
    .reverse();
}
