import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ed25519Keypair } from '@mysten/sui/keypairs/ed25519';
import { Transaction } from '@mysten/sui/transactions';
import { toBase64 } from '@mysten/sui/utils';
import {
  inspectCoverRequest,
  processCover,
  resetCoverRateLimit
} from '../api/fee-cover.js';
import { getCoverAddress, signWithCover, resetCoverCache } from '../src/feeCover.js';

const PKG_ID = '0x000000000000000000000000000000000000000000000000000000000000beef';
const OTHER_PKG = '0x000000000000000000000000000000000000000000000000000000000000cafe';
const FAKE_OBJ = {
  objectId: '0x0000000000000000000000000000000000000000000000000000000000000123',
  version: '1',
  digest: '11111111111111111111111111111111'
};

async function buildSampleTx({
  sender,
  gasOwner,
  gasPayment = [],
  budget = 10_000_000,
  price = 1_000,
  calls = [{ target: `${PKG_ID}::studio::mint_yeti`, arguments: [] }],
  extraTransfer = false
}) {
  const tx = new Transaction();
  if (sender) tx.setSender(sender);
  if (gasOwner) tx.setGasOwner(gasOwner);
  tx.setGasPayment(gasPayment);
  tx.setGasBudget(budget);
  tx.setGasPrice(price);
  tx.setExpiration({ Epoch: 42 });
  for (const call of calls) {
    tx.moveCall(call);
  }
  if (extraTransfer) {
    tx.transferObjects([tx.gas], sender);
  }
  return tx.build();
}

test('inspectCoverRequest accepts valid address-balance mint_yeti and post_with_snapshot', async () => {
  const user = new Ed25519Keypair().toSuiAddress();
  const cover = new Ed25519Keypair().toSuiAddress();

  const mintBytes = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    calls: [{ target: `${PKG_ID}::studio::mint_yeti`, arguments: [] }]
  });
  assert.equal(inspectCoverRequest(mintBytes, cover, PKG_ID).ok, true);

  const claimBytes = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    calls: [{ target: `${PKG_ID}::studio::claim_studio_can`, arguments: [] }]
  });
  assert.equal(inspectCoverRequest(claimBytes, cover, PKG_ID).ok, true);

  const postAndSync = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    calls: [
      { target: `${PKG_ID}::studio::post_with_snapshot`, arguments: [] },
      { target: `${PKG_ID}::studio::sync_remixes`, arguments: [] }
    ]
  });
  assert.equal(inspectCoverRequest(postAndSync, cover, PKG_ID).ok, true);
});

test('inspectCoverRequest rejects non-empty gas payment', async () => {
  const user = new Ed25519Keypair().toSuiAddress();
  const cover = new Ed25519Keypair().toSuiAddress();
  const bytes = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    gasPayment: [FAKE_OBJ]
  });
  const res = inspectCoverRequest(bytes, cover, PKG_ID);
  assert.equal(res.ok, false);
  assert.match(res.reason, /empty payment/i);
});

test('inspectCoverRequest rejects give, give_more, wrong package, and non-MoveCall commands', async () => {
  const user = new Ed25519Keypair().toSuiAddress();
  const cover = new Ed25519Keypair().toSuiAddress();

  const giveBytes = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    calls: [{ target: `${PKG_ID}::studio::give`, arguments: [] }]
  });
  assert.equal(inspectCoverRequest(giveBytes, cover, PKG_ID).ok, false);

  const giveMoreBytes = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    calls: [{ target: `${PKG_ID}::studio::give_more`, arguments: [] }]
  });
  assert.equal(inspectCoverRequest(giveMoreBytes, cover, PKG_ID).ok, false);

  const wrongPkgBytes = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    calls: [{ target: `${OTHER_PKG}::studio::mint_yeti`, arguments: [] }]
  });
  assert.equal(inspectCoverRequest(wrongPkgBytes, cover, PKG_ID).ok, false);

  const transferBytes = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    calls: [{ target: `${PKG_ID}::studio::post`, arguments: [] }],
    extraTransfer: true
  });
  assert.equal(inspectCoverRequest(transferBytes, cover, PKG_ID).ok, false);
});

test('inspectCoverRequest rejects high budget, high price, wrong gas owner and >3 commands', async () => {
  const user = new Ed25519Keypair().toSuiAddress();
  const cover = new Ed25519Keypair().toSuiAddress();

  const highBudget = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    budget: 50_000_000
  });
  assert.equal(inspectCoverRequest(highBudget, cover, PKG_ID).ok, false);

  const highPrice = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    price: 25_000
  });
  assert.equal(inspectCoverRequest(highPrice, cover, PKG_ID).ok, false);

  const wrongOwner = await buildSampleTx({
    sender: user,
    gasOwner: user
  });
  assert.equal(inspectCoverRequest(wrongOwner, cover, PKG_ID).ok, false);

  const fourCalls = await buildSampleTx({
    sender: user,
    gasOwner: cover,
    calls: [
      { target: `${PKG_ID}::studio::post`, arguments: [] },
      { target: `${PKG_ID}::studio::post`, arguments: [] },
      { target: `${PKG_ID}::studio::post`, arguments: [] },
      { target: `${PKG_ID}::studio::post`, arguments: [] }
    ]
  });
  assert.equal(inspectCoverRequest(fourCalls, cover, PKG_ID).ok, false);
});

test('processCover serves status, co-signs valid tx, and enforces 20 req/min rate limit', async () => {
  resetCoverRateLimit();
  const coverKeypair = new Ed25519Keypair();
  const coverAddress = coverKeypair.toSuiAddress();
  const userAddress = new Ed25519Keypair().toSuiAddress();
  const env = {
    STUDIO_GAS_KEY: coverKeypair.getSecretKey(),
    VITE_PACKAGE: PKG_ID
  };

  const unconfigured = await processCover('GET', '', '127.0.0.1', {});
  assert.equal(unconfigured.status, 200);
  assert.equal(unconfigured.body.configured, false);

  const statusRes = await processCover('GET', '', '127.0.0.1', env);
  assert.equal(statusRes.status, 200);
  assert.equal(statusRes.body.configured, true);
  assert.equal(statusRes.body.coverAddress, coverAddress);

  const bytes = await buildSampleTx({
    sender: userAddress,
    gasOwner: coverAddress,
    calls: [{ target: `${PKG_ID}::studio::post_with_snapshot`, arguments: [] }]
  });
  const payload = JSON.stringify({ txBytes: toBase64(bytes) });

  for (let i = 0; i < 20; i++) {
    const res = await processCover('POST', payload, 'client-a', env);
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.signature, 'string');
    assert.ok(res.body.signature.length > 20);
  }

  const limited = await processCover('POST', payload, 'client-a', env);
  assert.equal(limited.status, 429);
});

test('client feeCover helpers fetch cover address and request co-signature', async () => {
  resetCoverCache();
  const coverAddr = '0x000000000000000000000000000000000000000000000000000000000000abcd';
  const addr = await getCoverAddress(async () => ({
    ok: true,
    json: async () => ({ configured: true, coverAddress: coverAddr })
  }));
  assert.equal(addr, coverAddr);

  const signed = await signWithCover(new Uint8Array([1, 2, 3]), async () => ({
    ok: true,
    json: async () => ({ signature: 'mock_sig_base64', coverAddress: coverAddr })
  }));
  assert.equal(signed.signature, 'mock_sig_base64');
  assert.equal(signed.coverAddress, coverAddr);
});
