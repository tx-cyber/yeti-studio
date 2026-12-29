import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PUBLISHER,
  DEFAULT_AGGREGATOR,
  picUrl,
  buildYetiMetadata,
  savePicture,
  saveRecipe
} from '../src/walrus.js';

test('picUrl normalizes slashes and rejects blank ids', () => {
  assert.equal(
    picUrl('abc_123-XYZ', 'https://aggregator.walrus-testnet.walrus.space/'),
    'https://aggregator.walrus-testnet.walrus.space/v1/blobs/abc_123-XYZ'
  );
  assert.equal(picUrl('x y', 'https://agg.example.org///'), 'https://agg.example.org/v1/blobs/x%20y');
  assert.equal(picUrl(''), '');
  assert.equal(picUrl('   '), '');
});

test('savePicture builds the publisher URL and reads either response shape', async () => {
  const png = new Blob([new Uint8Array([1])], { type: 'image/png' });
  let url;
  const a = await savePicture(png, {
    publisher: 'https://pub.example.org///',
    epochs: 5.9,
    fetchImpl: async (u) => {
      url = u;
      return { ok: true, json: async () => ({ newlyCreated: { blobObject: { blobId: 'blob_new_01' } } }) };
    }
  });
  assert.equal(url, 'https://pub.example.org/v1/blobs?epochs=5');
  assert.equal(a.blobId, 'blob_new_01');
  const b = await savePicture(png, {
    fetchImpl: async () => ({ ok: true, json: async () => ({ alreadyCertified: { blobId: 'blob_existing_02' } }) })
  });
  assert.equal(b.blobId, 'blob_existing_02');
  const c = await savePicture(png, { fetchImpl: async () => ({ ok: true, json: async () => ({}) }) });
  assert.equal(c.ok, false);
});

test('buildYetiMetadata formats NFT metadata and Walrus image URL', () => {
  const meta = buildYetiMetadata({
    name: 'Groove Yeti',
    lookCode: 'abc123',
    walrusBlobId: 'wBlob99',
    creator: '0x1234',
    parentId: '0x9999',
    move: 'bounce',
    scene: 'well'
  });
  assert.equal(meta.name, 'Groove Yeti');
  assert.equal(meta.look_code, 'abc123');
  assert.equal(meta.walrus_blob_id, 'wBlob99');
  assert.equal(meta.image_url, picUrl('wBlob99', DEFAULT_AGGREGATOR));
  assert.equal(meta.creator, '0x1234');
  assert.equal(meta.parent_id, '0x9999');
  assert.deepEqual(meta.attributes, [
    { trait_type: 'Move', value: 'bounce' },
    { trait_type: 'Stage', value: 'well' }
  ]);
});

test('uploadSnapshot uploads PNG blob and returns Walrus blobId + aggregator URL', async () => {
  let calledUrl = '';
  let calledMethod = '';
  let calledContentType = '';
  const mockFetch = async (url, init) => {
    calledUrl = url;
    calledMethod = init.method;
    calledContentType = init.headers['Content-Type'];
    return {
      ok: true,
      status: 200,
      json: async () => ({ newlyCreated: { blobObject: { blobId: 'yeti_snap_42' } } })
    };
  };
  const fakePng = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });
  const res = await savePicture(fakePng, {
    publisher: 'https://publisher.walrus-testnet.walrus.space',
    aggregator: 'https://aggregator.walrus-testnet.walrus.space',
    epochs: 2,
    fetchImpl: mockFetch
  });
  assert.equal(calledUrl, 'https://publisher.walrus-testnet.walrus.space/v1/blobs?epochs=2');
  assert.equal(calledMethod, 'PUT');
  assert.equal(calledContentType, 'image/png');
  assert.equal(res.ok, true);
  assert.equal(res.offline, false);
  assert.equal(res.blobId, 'yeti_snap_42');
  assert.equal(res.imageUrl, 'https://aggregator.walrus-testnet.walrus.space/v1/blobs/yeti_snap_42');
});

test('uploadSnapshot falls back gracefully when Walrus is offline or errors', async () => {
  const fakePng = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
  const fallback = 'data:image/png;base64,AQID';

  const netErr = await savePicture(fakePng, {
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
    fallbackDataUrl: fallback
  });
  assert.equal(netErr.ok, false);
  assert.equal(netErr.offline, true);
  assert.equal(netErr.blobId, '');
  assert.equal(netErr.imageUrl, fallback);
  assert.match(netErr.error, /ECONNREFUSED/);

  const httpErr = await savePicture(fakePng, {
    fetchImpl: async () => ({ ok: false, status: 503 }),
    fallbackDataUrl: fallback
  });
  assert.equal(httpErr.ok, false);
  assert.equal(httpErr.offline, true);
  assert.equal(httpErr.imageUrl, fallback);
  assert.match(httpErr.error, /503/);

  const missingBlob = await savePicture(null, { fallbackDataUrl: fallback });
  assert.equal(missingBlob.ok, false);
  assert.equal(missingBlob.offline, true);
});

test('uploadRecipe stores JSON metadata via Walrus', async () => {
  const meta = buildYetiMetadata({ name: 'Ice King', lookCode: 'code7' });
  const res = await saveRecipe(meta, {
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ alreadyCertified: { blobId: 'recipe_blob_7' } })
    })
  });
  assert.equal(res.ok, true);
  assert.equal(res.blobId, 'recipe_blob_7');
  assert.equal(res.imageUrl, picUrl('recipe_blob_7'));
});

test('savePicture falls back across multiple Walrus publishers on error or timeout', async () => {
  const png = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
  const tried = [];
  const res = await savePicture(png, {
    publishers: [
      'https://pub1.example.org',
      'https://pub2.example.org',
      'https://pub3.example.org'
    ],
    aggregator: 'https://agg.example.org',
    fetchImpl: async (url) => {
      tried.push(url);
      if (url.startsWith('https://pub1.example.org')) {
        return { ok: false, status: 503 };
      }
      if (url.startsWith('https://pub2.example.org')) {
        throw new Error('request timed out');
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ newlyCreated: { blobObject: { blobId: 'fallback_ok_3' } } })
      };
    }
  });
  assert.equal(tried.length, 3);
  assert.equal(res.ok, true);
  assert.equal(res.offline, false);
  assert.equal(res.blobId, 'fallback_ok_3');
  assert.equal(res.imageUrl, 'https://agg.example.org/v1/blobs/fallback_ok_3');
  assert.equal(res.publisher, 'https://pub3.example.org');
});
