# Yeti Studio

A playful 3D art-toy studio on Sui: fund clean water, splash your yeti, style him head-to-toe, cue a dance move and export a clip or remix link. Built for Lofi's CLAY Hackathon III (Free entry).

## How the Studio Works

1. Your yeti starts out bare in plain fur, ready for a makeover.
2. Dial in any SUI or USDC donation, sent directly from your built-in passkey wallet to the Lofi Foundation's clean-water fund.
3. A yellow jerrycan splashes water over him, he shakes dry and the full 3D wardrobe unlocks.
4. Sculpt proportions, layer fur patterns, customize face & horns, mix outfits, pick a dance move, choose a stage and drop in a caption or sign.
5. Export a crisp PNG poster, record a 10-second loop video, copy a remix URL, or click **Mint Yeti NFT** to store your 3D Yeti snapshot on Walrus and mint a wallet-visible Sui Display NFT!

Want to test-drive first? Click **Practice pour (demo)** to unlock the studio locally without sending an on-chain transaction.

## Local Development

```bash
npm install
npm run dev      # starts Vite at http://localhost:5180 (includes /api/fee-cover)
npm test         # runs unit, Walrus fallback, fee-cover & pose-rigging tests
npm run build    # outputs production bundle to dist/
```

## Passkey Wallet, Gas Cover & On-Chain Flow

- **Direct clean-water transfer:** `src/config.js` stores the official donation address published at <https://donate.lofifoundation.com>. Every donation goes straight on-chain to that treasury.
- **Quick Passkey Wallet (`src/passkey.js`):** Powered by WebAuthn passkeys via `@mysten/sui`, with no browser extension or recovery phrase needed. Create a wallet in-browser, top it up with SUI or USDC on Sui mainnet and withdraw any remaining balance whenever you like.
- **Address-Balance Gas Cover (`api/fee-cover.js` + `src/feeCover.js`):** Set `STUDIO_GAS_KEY` (`suiprivkey1...`) and `VITE_PACKAGE` in your server environment to sponsor gas on `post`, `post_with_snapshot`, `mint_yeti` and `sync_remixes` using Sui address-balance gas (`gasPayment: []`). Donations (`give` / `give_more`) are never co-signed; the studio falls back smoothly to self-paid gas whenever fee cover is unconfigured.
- **Domain-scoped credentials:** WebAuthn passkeys are cryptographically bound to the hosting origin (`location.hostname`), so deploy on your final production domain before onboarding real users.

## Walrus Snapshot Storage & Display NFT Minting

- **Multi-Publisher Walrus Testnet Snapshots (`src/walrus.js`):** Clicking **Mint Yeti NFT** in the Save & Share drawer renders a crisp 1080x1080 PNG snapshot of your styled Yeti and uploads it directly from the browser across a fallback list of Walrus Testnet publishers (`VITE_WALRUS_PUBLISHERS`, defaulting to `publisher.walrus-testnet.walrus.space`, `walrus-testnet-publisher.nodes.guru` and `walrus-testnet-publisher.stakely.io`), returning a permanent aggregator URL (`VITE_WALRUS_AGGREGATOR`) with graceful local preview fallback if all publishers are offline.
- **Wallet-Visible `YetiNFT` (`move/sources/studio.move`):**
  - `give` / `give_more` route the full coin to the clean-water treasury and mint a non-transferable `Can` object for the donor.
  - `mint_yeti` mints an owned `YetiNFT` directly to your Passkey wallet with `name`, `look_code`, `walrus_blob_id`, `image_url`, `creator`, `parent_id` and `remixes`, incrementing parent remix counts on the shared `Wall`.
  - `setup_display` registers Sui Display V2 templates (`sui::display_registry`) so `YetiNFT` renders its Walrus PNG snapshot, title, description and creator natively inside Sui wallets.
  - `post` / `post_with_snapshot` publish styled Yetis with their `walrus_blob_id` to the community `Wall`, where Wall cards display Walrus snapshots, live remix counts and one-tap **Remix** buttons.
- Running without a published package works out of the box: donations execute as standard Sui transfers while **Mint Yeti NFT** still uploads your PNG to Walrus and shows a live Walrus snapshot preview.

To deploy the contract:

1. Start `npm run dev` and open `http://localhost:5180/tools/publish.html`.
2. Choose `testnet` or `mainnet` and sign with Slush Wallet.
3. Copy `.env.example` to `.env`, paste the returned `VITE_PACKAGE` and `VITE_WALL` values and rebuild.
4. `move/bytecode.json` ships precompiled; recompile with `cd move && sui move build --dump-bytecode-as-base64 > bytecode.json` if you modify `move/sources/studio.move`.

## Creative Pipeline & Architecture

- `tools/bake.mjs`: SDF-sculpted body and wardrobe geometry baked into `src/assets/yeti.bin` (`npm run bake`).
- `src/fur.js`, `src/moves.js`, `src/wardrobe.js`: layered shell fur renderer, procedural dance animations and wearable catalog.
- `src/scenes.js`, `src/places.js`, `src/city.js`, `src/kit.js`, `src/stage.js`: interactive 3D backdrops, camera controls and water-pour simulation.
- `src/look.js`: compact URL codec for zero-backend remix links.
- `src/beat.js`, `src/export.js`: Web Audio groove synth and canvas-to-PNG/video exporter.
- `npm run thumbs`: regenerates UI swatch thumbnails (requires Python and Playwright).

## Disclaimer

Yeti Studio is an independent community-built hackathon project and is not officially affiliated with or endorsed by the Lofi Foundation.
