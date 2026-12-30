import bin from './assets/yeti.bin?url';
import { loadModels } from './body.js';
import { Yeti, MOODS, MOUTHS, HORNS } from './yeti.js';
import { Stage } from './stage.js';
import { SCENES } from './scenes.js';
import { MOVES } from './moves.js';
import { PATTERNS, HAIRS } from './fur.js';
import { SHAPE } from './lists.js';
import { ITEMS, SLOTS, COLOURS, FURS, SKINS, PRINTS } from './wardrobe.js';
import { START, EVEN, LOOKS, clean, encode, decode, surprise, nameOf, words } from './look.js';
import { Beat } from './beat.js';
import { overlay } from './poster.js';
import { SIZES, photo, film, blobOf, snapshot, save, videoType } from './export.js';
import { COINS, TREASURY, FOUNDATION, PACKAGE, WALL } from './config.js';
import { savePicture } from './walrus.js';
import { renderSVG } from 'uqr';
import { h, on, pick, grid, dots, go, tool, thumb, ICON } from './ui.js';

const WALL_OPEN = !!(PACKAGE && WALL);
const $ = (id) => document.getElementById(id), panel = $('panel'), body = document.body;
const store = { get: () => { try { return JSON.parse(localStorage.getItem('yeti-studio')) || {}; } catch { return {}; } }, set: (v) => { try { localStorage.setItem('yeti-studio', JSON.stringify({ ...store.get(), ...v })); } catch { /* private window */ } } };
const saved = store.get(), guest = decode((/[#&]y=([\w-]+)/.exec(location.hash) || [])[1]);
const guestParent = (/[#&]p=(0x[0-9a-f]+)/i.exec(location.hash) || [])[1] || null;
const S = { gave: saved.gave || null, practice: false, look: guest ? guest.look : clean({ ...START, ...(saved.gave ? saved.look : {}) }), by: saved.by || '', from: guest ? guest.by || 'someone' : '', parentId: guestParent, mint: null, wallItems: null, tab: 'looks', slot: 'top', part: 'fur', view: 'give', coin: 'SUI', amount: '3', size: 'tall', stamp: true, past: [] };
const open = () => !!S.gave || S.practice;
if (open()) S.view = 'dress';

const phone = matchMedia('(max-width: 900px), (pointer: coarse)').matches;
const beat = new Beat();
let stage, yeti, takeover = null, mute = false, teasing = 0;

// ---------------------------------------------------------------- look
function show() {
  if (!stage) return;
  stage.setScene(S.look.scene, S.look.bg, S.look.bg2);
  yeti.apply(S.look);
  paintWords();
  if (open() && !teasing && S.past.length) store.set({ look: S.look });
}
function change(patch, live) {
  // Dragging a slider or a colour is one step for undo, however many small changes it makes
  const what = live ? Object.keys(patch).join() + (patch.shape ? live : '') : '', now = performance.now();
  if (!live || change.what !== what || now - change.at > 1500) { S.past.push(S.look); if (S.past.length > 60) S.past.shift(); }
  change.what = what; change.at = now;
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  S.look = clean({ ...S.look, ...patch });
  if (!live) beat.pop();
  show(); if (!live) draw(); tools();
}
const signed = () => !!(S.look.hold && S.look.hold[0] === 'sign');
function paintWords() {
  const c = $('words'), r = Math.min(devicePixelRatio, 2), w = innerWidth, k = innerHeight, m = margins(), key = [w, k, r, m.left, m.right, m.words, m.bottom, S.look.caption, S.look.style, signed(), S.view].join();
  if (paintWords.key === key) return; paintWords.key = key;
  c.width = w * r; c.height = k * r;
  const x = c.getContext('2d'); x.scale(r, r);
  const iw = w - m.left - m.right, top = m.words, ih = k - top - m.bottom, bw = Math.min(iw, ih * 0.95);
  if (upright() && (S.view === 'share' || S.view === 'pay')) return; // the picture on the panel shows them
  overlay(x, w, k, S.look, { onSign: signed(), box: { x: m.left + (iw - bw) / 2, y: top, w: bw, h: ih } });
}

// ---------------------------------------------------------------- size
const upright = () => innerWidth <= 720 && innerHeight > innerWidth;
function margins() {
  const text = S.look.caption.trim() && !signed(), rack = S.view === 'give' && !open();
  const pour = body.classList.contains('pouring');
  if (upright()) { const sheet = sheetHeight(); return { left: 8, right: 8, top: (pour ? 20 : 62) + (text ? Math.min(innerHeight * 0.07, innerWidth * 0.17) : 0), bottom: pour ? 40 : sheet + (rack ? 96 : 34), words: 58 }; }
  const side = $('can').offsetWidth + 30, low = innerHeight < 480;
  return { left: low ? (text ? 62 : 30) : 24, right: body.classList.contains('pouring') ? 24 : side, top: (body.classList.contains('pouring') ? innerHeight * 0.04 : low ? 12 : 46) + (text ? innerHeight * 0.095 : 0), bottom: rack ? (low ? 62 : 112) : low ? 8 : 34, words: low ? 6 : 22 };
}
const sheetHeight = () => Math.round(innerHeight * ({ give: innerHeight < 700 ? 0.6 : 0.53, pay: 0.62, dress: 0.48, share: 0.72, wall: 0.72 }[S.view] || 0.62));
function resize() {
  document.documentElement.style.setProperty('--sheet-h', sheetHeight() + 'px');
  if (!stage) return;
  if (!stage.clip) stage.size(innerWidth, innerHeight, ratio); else { stage.w = innerWidth; stage.h = innerHeight; }
  Object.assign(want, margins()); paintWords();
}
let ratio = Math.min(devicePixelRatio || 1, phone ? 1.75 : 2);
const want = {};

// ---------------------------------------------------------------- panel
let view = '';
const shortAddr = (a) => (a ? a.slice(0, 6) + '…' + a.slice(-4) : '');
function walletBar() {
  if (S.who) {
    return h('div', { class: 'wallet-bar on' },
      h('span', { class: 'wallet-id' }, h('i', { class: 'wallet-dot' }), h('code', {}, shortAddr(S.who.address))),
      h('div', { class: 'wallet-actions' },
        WALL_OPEN && S.view !== 'wall' && h('button', { class: 'wallet-btn pale', onclick: openWall }, 'Yeti Wall'),
        h('a', { class: 'wallet-link', href: `https://suiscan.xyz/testnet/account/${S.who.address}`, target: '_blank', rel: 'noopener' }, 'SuiScan ↗'),
        h('button', { class: 'wallet-btn pale', onclick: signOutPasskey }, 'Sign out')
      )
    );
  }
  return h('div', { class: 'wallet-bar' },
    h('span', { class: 'wallet-tag' }, 'Passkey · Mint NFT & Wall (0 SUI)'),
    h('button', { class: 'wallet-btn', disabled: !!S.busy, onclick: connectPasskey }, 'Connect')
  );
}
function draw() {
  const keep = panel.querySelector('.scroll')?.scrollTop, chips = panel.querySelector('.chips')?.scrollLeft, same = view === S.view + S.tab + S.slot + S.part, had = document.activeElement?.getAttribute?.('aria-label');
  view = S.view + S.tab + S.slot + S.part;
  const topBar = ['give', 'dress', 'share', 'wall'].includes(S.view) ? walletBar() : null;
  panel.replaceChildren(h('div', { class: 'in' }, topBar, VIEWS[S.view]()));
  if (same && keep) panel.querySelector('.scroll').scrollTop = keep;
  if (panel.querySelector('.chips')) panel.querySelector('.chips').scrollLeft = chips || 0;
  if (had) [...panel.querySelectorAll('[aria-label]')].find((e) => e.getAttribute('aria-label') === had)?.focus({ preventScroll: true });
  rack(); resize();
}
const visit = (v) => { S.view = v; S.error = ''; draw(); };
const short = TREASURY.slice(0, 6) + '…' + TREASURY.slice(-4);

function gauge() {
  const c = COINS[S.coin], top = 0.16, pos = (a) => 1 - (Math.min(Math.max(+a || 0, 0), c.max) / c.max) ** 0.5 * (1 - top);
  const water = h('div', { class: 'water' }), big = h('b', {}), g = h('div', { class: 'gauge', role: 'slider', tabindex: 0, 'aria-label': 'Donation amount', 'aria-valuemin': 1, 'aria-valuemax': c.max }, water, h('em', {}, 'Drag to dial your donation'), c.amounts.filter((a) => a !== 3).map((a) => [h('i', { style: `top:${pos(a) * 100}%` }), h('span', { style: `top:${pos(a) * 100}%` }, a)]), big);
  const put = () => { water.style.setProperty('--level', pos(S.amount) * 100 + '%'); big.classList.toggle('long', S.amount.length > 4); big.replaceChildren(good() ? S.amount.slice(0, 9) : '?', h('small', {}, S.coin)); g.setAttribute('aria-valuenow', S.amount); g.setAttribute('aria-valuetext', `${S.amount} ${S.coin}`); const own = panel.querySelector('.own'); if (own && document.activeElement !== own) own.value = S.amount; const b = panel.querySelector('.give span'); if (b) b.textContent = giveText(); };
  const at = (e) => { const r = g.getBoundingClientRect(), k = Math.min(1, Math.max(0, (1 - (e.clientY - r.top) / r.height) / (1 - top))); const n = Math.max(1, Math.round(k * k * c.max)); if (+S.amount !== n) { S.amount = String(n); put(); } };
  g.addEventListener('pointerdown', (e) => { g.setPointerCapture(e.pointerId); g.classList.add('drag'); at(e); });
  g.addEventListener('pointermove', (e) => g.classList.contains('drag') && at(e));
  for (const n of ['pointerup', 'pointercancel']) g.addEventListener(n, () => g.classList.remove('drag'));
  g.addEventListener('keydown', (e) => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); S.amount = String(Math.min(c.max, Math.max(1, Math.round(+S.amount || 1) + d))); put(); } });
  g.put = put; put();
  return g;
}
const canKey = () => isSecureContext && 'PublicKeyCredential' in window, hasKey = () => { try { return !!localStorage.getItem('yeti-studio-key'); } catch { return false; } };
const good = () => /^\d{1,9}(\.\d*)?$/.test(S.amount) && +S.amount > 0;
const giveText = () => (good() ? `Donate ${S.amount} ${S.coin}` : 'Pick an amount');
const error = () => S.error && h('p', { class: 'bad', role: 'alert' }, S.error);

const VIEWS = {
  give() {
    const more = open() && !S.practice, g = gauge();
    return [
      h('h2', {}, more ? 'Pour another splash' : guest ? `${S.from}’s Yeti: Your Turn` : 'Splash Water. Style Your Yeti.'),
      h('p', {}, more ? 'Send another boost to the clean-water fund and give your yeti a fresh wash.' : guest ? 'Donate any amount to the clean-water fund to unlock the full studio and remix this yeti.' : 'Donate any amount to fund clean-water wells, splash your yeti clean and unlock the 3D wardrobe.'),
      g,
      h('div', { class: 'row' }, h('div', { class: 'pair' }, Object.keys(COINS).map((c) => h('button', { 'aria-pressed': on(c === S.coin), onclick: () => { S.coin = c; draw(); } }, c))), h('input', { class: 'own', inputmode: 'decimal', 'aria-label': 'Custom donation amount', value: S.amount, maxlength: 12, oninput: (e) => { const v = e.target.value.trim(); S.amount = /^\d+,\d{1,2}$/.test(v) ? v.replace(',', '.') : v; if (S.error) { S.error = ''; panel.querySelector('.bad')?.remove(); } g.put(); } })),
      error(),
      go(giveText(), startGiving, { class: 'give' }),
      h('div', { class: 'two' },
        open()
          ? go('Back to Studio', () => visit('dress'), { class: 'pale' })
          : go('Practice Pour (Free)', practice, { class: 'pale' }),
        go('Verify Past Tx', () => { S.pay = 'proof'; visit('pay'); }, { class: 'pale' })
      ),
      h('p', { class: 'fine' }, 'Sent directly on-chain to the Lofi Foundation’s ', h('a', { href: FOUNDATION, target: '_blank', rel: 'noopener', style: 'color:inherit;font-weight:700' }, 'clean-water fund'), '. Connect a Passkey to mint your 3D Yeti NFT or post to the Yeti Wall (0 SUI gas).')
    ];
  },
  pay() {
    if (S.pay === 'unsure') return [h('h2', {}, 'Confirming on Sui…'), h('p', {}, 'Your signed donation was submitted, but Sui hasn’t finalized it yet. No need to resend; check status below.'), error(), go(S.busy || 'Check transaction', recheck, { off: S.busy }), h('p', { class: 'fine' }, 'Safe to close this tab. Your pending transfer is saved locally and checked when you return.')];
    const back = h('button', { class: 'quiet', disabled: !!S.busy && !!S.who && S.pay === 'key' && !!S.balances, style: 'align-self:flex-start', onclick: () => { turn++; S.busy = ''; visit('give'); } }, 'Back');
    if (S.pay === 'proof') {
      const box = h('textarea', { rows: 3, 'aria-label': 'Transaction link or digest', placeholder: 'suiscan.xyz/mainnet/tx/…', oninput: (e) => { S.proof = e.target.value; } }, S.proof || '');
      return [h('h2', {}, 'Already donated?'), h('p', {}, 'Paste your Sui mainnet transaction link or digest. We’ll verify the clean-water transfer and unlock the studio.'), box, error(), go(S.busy || 'Verify transaction', async () => { const v = box.value; await busy('Verifying on Sui…', async () => { const c = await chain(), r = await c.check(v); await thanks(r); }); }, { off: S.busy }), back];
    }
    if (S.pay === 'fill') {
      const code = h('div', { class: 'code' }), out = h('input', { class: 'name', placeholder: '0x…', 'aria-label': 'Destination Sui address', autocomplete: 'off', spellcheck: 'false', value: S.out || '', oninput: (e) => { S.out = e.target.value; } }); code.innerHTML = renderSVG(S.who.address, { border: 1, blackColor: '#17210f', whiteColor: '#ffffff' });
      const hasFunds = S.balances && (S.balances.SUI > 0n || S.balances.USDC > 0n);
      return [h('h2', {}, S.short ? 'Top up your wallet' : 'Quick Passkey Wallet'), h('p', {}, S.short ? `Send ${S.coin === 'SUI' ? `just over ${S.amount} SUI` : `${S.amount} USDC plus ~0.02 SUI for gas`} on the Sui network to this address.` : 'Secured by your WebAuthn passkey. Send SUI or USDC here on Sui mainnet.'),
        code, h('div', { class: 'slip' }, h('div', {}, h('span', {}, 'Wallet address'), h('code', {}, S.who.address)), h('div', {}, h('span', {}, 'Current balance'), h('b', {}, S.balances ? `${S.holds.SUI} SUI · ${S.holds.USDC} USDC` : 'Checking…'))),
        go('Copy address', () => copy(S.who.address, 'Wallet address copied.'), { class: 'pale' }), error(), S.short && h('p', { class: 'fine' }, 'Keep this tab open. The studio advances automatically once funds land.'),
        hasFunds && h('details', { class: 'out' }, h('summary', {}, 'Withdraw remaining balance'), h('div', { class: 'row' }, out, go(S.busy || 'Withdraw all', () => busy('Withdrawing…', async () => { const c = await chain(); await c.takeOut(S.who, S.balances, S.out || ''); S.out = ''; await refreshBalances(c); say('Balance transferred to your destination address.'); }), { off: S.busy }))), back];
    }
    if (S.who) return [h('h2', {}, 'Review your donation'), h('div', { class: 'slip' }, h('div', {}, h('span', {}, 'Amount'), h('b', {}, `${S.amount} ${S.coin}`)), h('div', {}, h('span', {}, 'Recipient (Lofi Foundation water fund)'), h('code', {}, TREASURY)), h('div', {}, h('span', {}, 'Network'), h('b', {}, 'Sui mainnet')), h('div', {}, h('span', {}, 'Wallet balance'), h('b', {}, S.holds ? `${S.holds[S.coin]} ${S.coin} available` : ''))), h('p', { class: 'fine' }, 'Transfers on Sui are final. Confirm the passkey prompt to sign; Sui adds a tiny gas fee.'), error(), go(S.busy || `Pour ${S.amount} ${S.coin}`, pay, { off: S.busy }), back];
    return [h('h2', {}, 'Quick Passkey Wallet'), h('p', {}, 'Instant Sui wallet powered by WebAuthn passkeys, with no browser extension or recovery phrase needed.'), go(S.busy || 'Create passkey wallet', () => unlock((c) => c.key.createKey()), { off: S.busy }), go('Sign in with existing passkey', () => unlock((c) => c.key.recoverKey()), { class: 'pale', off: S.busy }), error(), h('p', { class: 'fine' }, 'Keep your passkey synced in your password manager or device. Only fund this wallet with what you plan to donate.'), back];
  },
  dress() {
    const T = { looks: 'Looks', fur: 'Him', wear: 'Wear', move: 'Move', place: 'Place', words: 'Words' };
    return [
      h('div', { class: 'tabs', role: 'tablist' }, Object.entries(T).map(([k, n]) => h('button', { role: 'tab', 'aria-label': n, 'aria-selected': on(k === S.tab), onclick: () => { S.tab = k; draw(); } }, n))),
      S.tab === 'wear' && h('div', { class: 'chips' }, SLOTS.map((s) => h('button', { 'aria-label': { hat: 'Hats', eyes: 'Eyes', neck: 'Neck', top: 'Tops', back: 'Back', legs: 'Legs', feet: 'Feet', paws: 'Gloves', hold: 'Holding' }[s], 'aria-pressed': on(s === S.slot), onclick: () => { S.slot = s; draw(); } }, { hat: 'Hats', eyes: 'Eyes', neck: 'Neck', top: 'Tops', back: 'Back', legs: 'Legs', feet: 'Feet', paws: 'Gloves', hold: 'Holding' }[s]))),
      S.tab === 'fur' && h('div', { class: 'chips' }, Object.entries(PARTS).map(([k, [n]]) => h('button', { 'aria-label': n, 'aria-pressed': on(k === S.part), onclick: () => { S.part = k; draw(); } }, n))),
      h('div', { class: 'scroll', role: 'tabpanel' }, TABS[S.tab]()),
      S.practice && h('p', { class: 'fine' }, 'Practice pour mode: no on-chain donation sent yet.'),
      h('div', { class: 'foot' }, go(S.practice ? 'Donate for real' : 'Pour more water', () => visit('give'), { class: 'more' }), go('Save and share', () => { visit('share'); }))
    ];
  },
share() {
    const box = h('div', { class: 'play' }), clip = videoType(), opt = () => ({ onSign: signed(), stamp: stampText(), by: S.by, site: /^(localhost|[\d.]+)$/.test(location.hostname) ? '' : location.host });
    // What you see is what you save
    const still = () => { if (stage && !stage.clip) { const c = photo(stage, yeti, S.look, S.size, opt()); box.replaceChildren(c); S.still = c; } };
    setTimeout(still);
    const name = (e) => `yeti-${S.look.move}.${e}`, canSend = (f) => f && navigator.canShare && navigator.canShare({ files: [f] });
    const vid = go(clip ? 'Save video' : 'No video here', async () => {
      vid.classList.add('bar'); body.classList.add('filming'); panel.querySelectorAll('button, input').forEach((b) => (b.disabled = true));
      const heard = stage.heard;
      try { const { blob, ext } = await film(stage, S.look, S.size, opt(), beat, { small: phone, takeOver: (f) => { takeover = f; return () => { takeover = null; }; }, onProgress: (p) => { vid.style.setProperty('--done', p); vid.firstChild.textContent = p < 1 ? 'Filming him' : 'Saving'; } }); S.clip = new File([blob], name(ext), { type: blob.type }); S.clipOf = encode(S.look) + S.size; if (!canSend(S.clip) || !phone) save(blob, name(ext)); say(phone && canSend(S.clip) ? 'Filmed. Tap “Send the video”.' : ext === 'mp4' ? 'Video saved.' : 'Video saved as WebM. X only takes MP4, so use Chrome or Safari for that.'); } catch (e) { say(e.message); }
      stage.heard = heard; body.classList.remove('filming'); draw();
    }, { off: !clip });
    const fresh = S.clip && S.clipOf === encode(S.look) + S.size, water = S.gave && S.gave.own && S.stamp;
    return [
      box,
      h('div', { class: 'row' }, h('div', { class: 'pair' }, Object.entries(SIZES).map(([k, s]) => h('button', { 'aria-pressed': on(k === S.size), onclick: () => { S.size = k; draw(); } }, s.name))), h('input', { class: 'own', style: 'width:150px', placeholder: 'Your name', 'aria-label': 'Your name', maxlength: 20, value: S.by, oninput: (e) => { S.by = nameOf(e.target.value); store.set({ by: S.by }); still(); } })),
      S.gave && S.gave.own && h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: S.stamp, onchange: (e) => { S.stamp = e.target.checked; draw(); } }), 'Show that I gave water'),
      fresh && canSend(S.clip) && go('Send the video', () => navigator.share({ files: [S.clip], text: link() }).catch(() => {})),
      h('div', { class: 'two' }, vid, go('Save photo', async () => { save(await blobOf(S.still), name('png')); say('Photo saved.'); })),
      h('div', { class: 'two' }, go('Copy remix link', () => copy(link(), 'Link copied. Anyone who opens it can dress him again.'), { class: 'pale' }), go('Post on X', () => { window.open('https://x.com/intent/post?text=' + encodeURIComponent(water ? 'I gave clean water and dressed a yeti. Your turn:' : 'I dressed a yeti. Your turn:') + '&url=' + encodeURIComponent(link()), '_blank', 'noopener'); say(fresh ? 'Now drop your saved video into the post.' : 'Tip: save the video first and drop it into the post.'); }, { class: 'pale' })),
      go(S.busy || 'Mint Yeti NFT', mintNft, { class: 'mint', off: S.busy }),
      S.mint && h('div', { class: 'slip mint-card' },
        h('div', { class: 'row' },
          S.mint.imageUrl && h('img', { class: 'mint-thumb', src: S.mint.imageUrl, alt: S.mint.name }),
          h('div', {},
            h('b', {}, S.mint.digest ? 'Yeti NFT Minted!' : S.mint.offline ? 'Snapshot Preview Ready' : 'Walrus Snapshot Ready'),
            h('span', {}, S.mint.digest ? 'Visible in your Passkey wallet via Sui Display.' : S.mint.offline ? S.mint.note : 'Stored on Walrus Testnet. Set VITE_PACKAGE & VITE_WALL to mint on-chain.')
          )
        ),
        S.mint.blobId && h('div', { class: 'row split' },
          h('a', { class: 'quiet', href: S.mint.imageUrl, target: '_blank', rel: 'noopener' }, 'Open Walrus PNG'),
          S.mint.digest && h('a', { class: 'quiet', href: `https://suiscan.xyz/testnet/tx/${S.mint.digest}`, target: '_blank', rel: 'noopener' }, 'View on Suiscan')
        )
      ),
      WALL_OPEN && h('div', { class: 'two' }, go(S.busy || 'Hang on the Wall', onWall, { class: 'pale', off: S.busy }), go('Browse Yeti Wall', openWall, { class: 'pale', off: S.busy })),
      error(),
      h('button', { class: 'quiet', onclick: () => visit('dress') }, 'Back to the wardrobe')
    ];
  },
  wall() {
    const items = S.wallItems;
    return [
      h('h2', {}, 'Yeti Wall'),
      h('p', {}, 'Fresh 3D Yetis backed by Walrus snapshots. Tap any Yeti to remix it and bump its live remix count.'),
      error(),
      h('div', { class: 'scroll' },
        !items ? h('p', { class: 'fine' }, 'Loading yetis from Sui & Walrus…') :
          !items.length ? h('p', { class: 'fine' }, 'No yetis on the wall yet. Mint or post yours to be the first!') :
            h('div', { class: 'wall-grid' }, items.map((item) =>
              h('div', { class: 'wall-card' },
                item.imageUrl ? h('img', { src: item.imageUrl, alt: item.name, loading: 'lazy' }) : h('div', { class: 'wall-ph' }, 'YETI'),
                h('div', { class: 'wall-meta' },
                  h('b', {}, item.name),
                  h('span', {}, `${item.remixes} ${item.remixes === 1 ? 'remix' : 'remixes'}`)
                ),
                h('button', { class: 'go pale', onclick: () => remixFromWall(item) }, h('span', {}, 'Remix'))
              )
            ))
      ),
      h('button', { class: 'quiet', onclick: () => visit('share') }, 'Back to Save & Share')
    ];
  }
};
const auto = (key, name, list) => [h('h3', {}, name), h('div', { class: 'row' }, h('button', { class: 'auto', 'aria-pressed': on(!S.look[key]), onclick: () => change({ [key]: '' }) }, 'Match skin'), dots(list, S.look[key], (c, live) => change({ [key]: c }, live), true))];
const slide = (k) => { const v = h('input', { type: 'range', min: 0, max: 100, step: 1, value: String(S.look.shape[k]), 'aria-label': SHAPE[k], style: `--v:${S.look.shape[k]}%`, oninput: (e) => { const n = Math.abs(e.target.value - 50) < 4 ? 50 : +e.target.value; e.target.style.setProperty('--v', n + '%'); change({ shape: { ...S.look.shape, [k]: n } }, k); } }); return h('label', { class: 'slide' }, h('span', {}, SHAPE[k]), v); };
const PARTS = {
  fur: ['Fur', () => [dots(FURS, S.look.fur, (c, live) => change({ fur: c }, live), true), h('h3', {}, 'Pattern'), grid(4, PATTERNS.map((p) => pick('pattern-' + p, { plain: 'Plain', dip: 'Dip dye', spots: 'Spots', tiger: 'Tiger', mitts: 'Mitts', cow: 'Cow', belly: 'Belly', hoops: 'Hoops', camo: 'Camo', rainbow: 'Rainbow' }[p], p === S.look.pattern, () => change({ pattern: p })))), !['plain', 'rainbow'].includes(S.look.pattern) && [h('h3', {}, 'Pattern colour'), dots(FURS, S.look.fur2, (c, live) => change({ fur2: c }, live), true)], h('h3', {}, 'Hair'), grid(5, HAIRS.map((k) => pick('hair-' + k, { tuft: 'Tuft', short: 'Short', mohawk: 'Mohawk', fringe: 'Fringe', big: 'Big' }[k], k === S.look.hair, () => change({ hair: k })))), slide('fluff'), slide('mane')]],
  shape: ['Body', () => [['legs', 'wide', 'belly', 'shoulders', 'arms', 'paws', 'head', 'fluff', 'mane', 'eyes', 'nose', 'horn'].map(slide), h('button', { class: 'quiet', onclick: () => change({ shape: EVEN }) }, 'Back to normal')]],
  face: ['Face', () => [grid(4, Object.entries(MOODS).map(([k, n]) => pick('mood-' + k, n, k === S.look.mood, () => change({ mood: k })))), h('h3', {}, 'Mouth'), grid(4, Object.entries(MOUTHS).map(([k, n]) => pick('mouth-' + k, n, k === S.look.mouth, () => change({ mouth: k })))), h('h3', {}, 'Eye colour'), dots(['#2ea8ec', '#13a56b', '#b6e34a', '#ffc60a', '#7b4a2d', '#8b5cf6', '#f0386b', '#8d95a3'], S.look.eye, (c, live) => change({ eye: c }, live), true), slide('eyes'), slide('nose'), h('h3', {}, 'Face paint'), grid(4, Object.entries({ none: 'None', blush: 'Blush', stripes: 'Stripes', freckles: 'Freckles', mask: 'Mask', half: 'Half', tribal: 'Lines' }).map(([k, n]) => pick('paint-' + k, n, k === S.look.paint, () => change({ paint: k })))), S.look.paint !== 'none' && dots(COLOURS, S.look.paintc, (c, live) => change({ paintc: c }, live), true)]],
  skin: ['Skin', () => [dots([...SKINS, '#13a56b', '#ffc60a', '#ff9ec7', '#f4c9a8'], S.look.skin, (c, live) => change({ skin: c }, live), true), auto('muzzle', 'Muzzle', ['#ffffff', '#1b1c22', ...SKINS])]],
  horns: ['Horns', () => [grid(4, Object.entries(HORNS).map(([k, n]) => pick('horns-' + k, n, k === S.look.horns, () => change({ horns: k })))), S.look.horns !== 'none' && [slide('horn'), auto('hornc', 'Horn colour', COLOURS)]]]
};
const TABS = {
  looks: () => [grid(upright() ? 3 : 2, LOOKS.map((l, i) => pick('look-' + i, l.name, false, () => change(l.look), true)))],
  fur: () => PARTS[S.part][1](),
  wear() {
    const s = S.slot, now = S.look[s], cloth = now && ITEMS[s][now[0]].cloth, put = (i, v) => { const n = [...now]; n[i] = v; return { [s]: n }; };
    return [
      grid(4, pick('', 'Nothing', !now, () => change({ [s]: null })), Object.entries(ITEMS[s]).map(([id, it]) => pick(s + '-' + id, it.name, now && now[0] === id, () => { if (!now || now[0] !== id) change({ [s]: [id, it.c, it.c2, it.print] }); }))),
      now && [h('h3', {}, 'Colour'), dots(COLOURS, now[1], (c, live) => change(put(1, c), live), true)],
      cloth && [h('h3', {}, 'Second colour'), dots(COLOURS, now[2], (c, live) => change(put(2, c), live), true), !ITEMS[s][now[0]].skin && h('h3', {}, 'Print'), !ITEMS[s][now[0]].skin && grid(4, PRINTS.map((n, i) => pick('print-' + i, n, i === now[3], () => change(put(3, i)))))],
      cloth && s === 'top' && [h('h3', {}, 'Your text on it'), h('input', { class: 'name', maxlength: 10, placeholder: 'Name or number', 'aria-label': 'Text on his top', value: S.look.text, oninput: (e) => change({ text: e.target.value }, true) })]
    ];
  },
  move: () => [grid(3, Object.entries(MOVES).map(([k, m]) => pick('move-' + k, m.name, k === S.look.move, () => change({ move: k }))))],
  place: () => [grid(3, Object.entries(SCENES).map(([k, s]) => pick('scene-' + k, s.name, k === S.look.scene, () => change({ scene: k })))), S.look.scene === 'plain' && [h('h3', {}, 'Bottom'), dots(COLOURS, S.look.bg, (c, live) => change({ bg: c }, live), true), h('h3', {}, 'Top'), dots(COLOURS, S.look.bg2, (c, live) => change({ bg2: c }, live), true)]],
  words: () => [h('textarea', { rows: 2, maxlength: 60, placeholder: 'Say something short', 'aria-label': 'Words on the picture', oninput: (e) => { const v = words(e.target.value); if (v !== e.target.value && e.target.value.split('\n').length > 3) e.target.value = v; change({ caption: v }, true); resize(); } }, S.look.caption), h('div', { class: 'row' }, h('div', { class: 'pair' }, [['melt', 'Chunky'], ['plain', 'Clean'], ['tag', 'Label']].map(([k, n]) => h('button', { 'aria-pressed': on(k === S.look.style), onclick: () => change({ style: k }) }, n)))), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: signed(), onchange: (e) => { if (e.target.checked) { S.held = S.look.hold; change({ hold: ['sign', '#ffffff'] }); } else change({ hold: S.held && S.held[0] !== 'sign' ? S.held : null }); } }), 'Write it on a sign he holds')]
};

const stampText = () => (S.gave && S.gave.own && S.stamp ? `I gave ${S.gave.amount} ${S.gave.coin} for clean water` : '');
const link = () => location.href.split('#')[0] + '#y=' + encode(S.look, S.by, S.from === 'someone' ? '' : S.from);
async function copy(text, ok) { try { await navigator.clipboard.writeText(text); say(ok); } catch { prompt('Copy this link', text); } }
let noteTimer;
function say(t) { $('note').textContent = t; $('note').classList.add('on'); clearTimeout(noteTimer); noteTimer = setTimeout(() => $('note').classList.remove('on'), 4200); }

// ---------------------------------------------------------------- giving
let chainLoad;
const chain = () => (chainLoad ||= import('./chain.js').catch((e) => { chainLoad = null; throw e; }));
let turn = 0;
async function busy(text, f) {
  const mine = (turn += 1); S.busy = text; S.error = ''; draw(); let bad = '';
  try { await f(() => mine === turn); } catch (e) { bad = e?.message || 'Something went wrong. Please try again.'; }
  if (mine !== turn) return; // User navigated back while the async operation was running.
  S.busy = ''; S.error = bad; draw();
}
function signOutPasskey() {
  S.who = null; S.balances = null; S.holds = null;
  try { localStorage.removeItem('yeti-studio-key'); } catch { /* private window */ }
  say('Signed out of Passkey wallet.');
  draw();
}
async function connectPasskey() {
  if (!isSecureContext) { S.error = 'Passkey wallets require HTTPS (or localhost). Open Yeti Studio over a secure URL.'; return draw(); }
  if (!canKey()) { S.error = "Passkey sign-in isn't available in this browser."; return draw(); }
  await busy('Connecting passkey…', async (still) => {
    const c = await chain();
    const who = c.key.restoreKey() || (hasKey() ? await c.key.recoverKey() : await c.key.createKey());
    if (!still()) return;
    S.who = who;
    say('Passkey connected: ' + shortAddr(who.address));
  });
}
async function startGiving() {
  const c0 = COINS[S.coin]; if (!good() || (S.amount.split('.')[1] || '').length > c0.decimals) { S.error = 'Enter a plain number like 3 or 2.5.'; return draw(); }
  if (!isSecureContext) { S.error = 'Passkey wallets require HTTPS (or localhost). Open Yeti Studio over a secure URL.'; return draw(); }
  S.pay = 'key'; S.short = true; visit('pay');
  chain().catch(() => {});
  if (!canKey()) { S.error = "Passkey sign-in isn't available in this browser."; return draw(); }
  if (S.who) await unlock(() => S.who);
  else if (hasKey()) await unlock((c) => c.key.restoreKey() || c.key.recoverKey());
}
// Refresh on-chain balances for the active signer and check whether they cover the donation.
async function refreshBalances(c) { S.balances = await c.loadBalances(S.who).catch((e) => { console.error(e); throw new Error('Could not reach Sui right now. Try again in a moment.'); }); S.holds = { SUI: c.show(S.balances.SUI, 'SUI'), USDC: c.show(S.balances.USDC, 'USDC') }; return c.affords(S.balances, S.coin, S.amount); }
const unlock = (open) => busy('Connecting passkey…', async (still) => { const c = await chain(), who = await open(c); if (!still()) return; S.who = who; S.balances = S.holds = null; const deficit = await refreshBalances(c); if (still()) { S.pay = deficit || !S.short ? 'fill' : 'key'; watch(); } });
let peek;
function watch() {
  clearTimeout(peek); if (S.view !== 'pay' || S.pay !== 'fill') return;
  peek = setTimeout(async () => { if (S.view === 'pay' && S.pay === 'fill' && !S.busy && !document.hidden) { const prev = JSON.stringify(S.holds); try { const deficit = await refreshBalances(await chain()); if (S.short && !deficit) { S.pay = 'key'; say('Funds received. Ready to pour!'); } if (S.pay !== 'fill' || (JSON.stringify(S.holds) !== prev && document.activeElement?.tagName !== 'INPUT')) draw(); } catch { /* retry on next poll */ } } watch(); }, 5000);
}
const myWallet = () => { S.pay = 'key'; S.short = false; visit('pay'); return unlock((c) => S.who || c.key.restoreKey() || c.key.recoverKey()); };
const pay = () => { beat.wake(); const { coin, amount, who, balances } = S; return busy('Confirm the passkey prompt…', async () => { const c = await chain(); try { await thanks(await c.give(who, balances, coin, amount)); } catch (e) { if (e instanceof c.Unsure) S.pay = 'unsure'; throw e; } }); };
const recheck = () => busy('Checking Sui…', async () => { const r = await (await chain()).again(); if (r) await thanks(r); else visit('give'); });
async function thanks(gave) {
  // Donation confirmed on-chain; unlock the wardrobe regardless of animation state.
  const before = S.gave; if (before && before.own && gave.own && before.coin === gave.coin && before.digest !== gave.digest) gave = { ...gave, amount: String(Math.round((+before.amount + +gave.amount) * 1e6) / 1e6) };
  S.gave = gave; S.practice = false; S.stamp = !!gave.own; store.set({ gave }); S.busy = '';
  try { if (stage) await pour(); else visit('dress'); } catch { body.classList.remove('pouring'); $('can').inert = $('rack').inert = false; visit('dress'); }
  say(gave.own ? `Splash unlocked! ${gave.amount} ${gave.coin} sent to the clean-water fund.` : `Verified ${gave.amount} ${gave.coin} donation. Studio unlocked!`);
}
async function practice() { beat.wake(); if (!stage || body.classList.contains('pouring')) return; S.practice = true; await pour(); say('Practice pour complete. Studio open in demo mode.'); }
async function pour() {
  clearTimeout(teasing); teasing = 0; show();
  body.classList.add('pouring'); $('can').inert = $('rack').inert = true; resize();
  if (!mute) setTimeout(() => beat.splash(2.3), 1050);
  await stage.pour(yeti, (what) => { if (what === 'soaked') yeti.setMood('wow', 'o', S.look.eye); if (what === 'shaking') yeti.setMood('happy', 'grin', S.look.eye); if (what === 'shaking' && !mute) beat.play(); });
  body.classList.remove('pouring'); $('can').inert = $('rack').inert = false; show();
  if (S.practice && !guest && saved.look && !S.past.length) { S.look = clean({ ...START, ...saved.look }); show(); }
  S.tab = guest ? 'wear' : 'looks'; visit('dress'); tools();
}
const snapOpt = () => ({ onSign: signed(), stamp: stampText(), by: S.by, site: /^(localhost|[\d.]+)$/.test(location.hostname) ? '' : location.host });
const mintNft = () => busy('Uploading snapshot to Walrus…', async (still) => {
  if (!stage || stage.clip) throw new Error('Wait for the stage to finish before minting.');
  const { blob, dataUrl } = await snapshot(stage, yeti, S.look, snapOpt());
  const up = await savePicture(blob, { fallbackDataUrl: dataUrl });
  if (!still()) return;
  const lookCode = encode(S.look, S.by, S.from === 'someone' ? '' : S.from);
  const nftName = S.by ? `${S.by}’s Yeti` : 'Yeti Studio Creation';
  if (!WALL_OPEN) {
    S.mint = { name: nftName, lookCode, blobId: up.blobId, imageUrl: up.imageUrl, offline: up.offline, note: up.error || '', digest: '' };
    say(up.ok ? 'Snapshot stored on Walrus! Configure VITE_PACKAGE to mint on-chain.' : 'Snapshot preview ready (Walrus offline).');
    return;
  }
  const c = await chain();
  S.who ||= c.key.restoreKey();
  if (!S.who) {
    if (!canKey()) throw new Error("Passkey sign-in isn't available in this browser.");
    S.busy = 'Create or confirm passkey…'; draw();
    S.who = await c.key.createKey();
    if (!still()) return;
  }
  if (!up.ok) throw new Error(up.error || 'Walrus upload failed. Try again in a moment.');
  S.busy = 'Confirm passkey to mint NFT…'; draw();
  const { digest, nftId } = await c.mintYeti(S.who, { name: nftName, lookCode, walrusBlobId: up.blobId, imageUrl: up.imageUrl, parentId: S.parentId });
  if (!still()) return;
  S.mint = { name: nftName, lookCode, blobId: up.blobId, imageUrl: up.imageUrl, offline: false, digest, nftId };
  say('Yeti NFT minted to your Passkey wallet!');
});
const onWall = () => busy('Uploading snapshot & posting…', async (still) => {
  const c = await chain();
  S.who ||= c.key.restoreKey();
  if (!S.who) {
    if (!canKey()) throw new Error("Passkey sign-in isn't available in this browser.");
    S.busy = 'Create or confirm passkey…'; draw();
    S.who = await c.key.createKey();
    if (!still()) return;
  }
  let walrusBlobId = '';
  if (stage && !stage.clip) {
    const { blob } = await snapshot(stage, yeti, S.look, snapOpt());
    const up = await savePicture(blob);
    if (up.ok) walrusBlobId = up.blobId;
  }
  if (!still()) return;
  S.busy = 'Confirm passkey to post…'; draw();
  await c.post(S.who, { name: S.by || 'Yeti', look: encode(S.look, S.by, S.from), walrusBlobId, parent: S.parentId });
  say('Posted to the Yeti Wall with your Walrus snapshot!');
});
const openWall = () => {
  S.wallItems = null;
  visit('wall');
  chain().then((c) => c.wall()).then((items) => { S.wallItems = items; if (S.view === 'wall') draw(); }).catch((e) => { S.error = e?.message || 'Could not load the Yeti Wall.'; S.wallItems = []; if (S.view === 'wall') draw(); });
};
function remixFromWall(item) {
  const decoded = decode(item.look);
  if (!decoded) return say('Could not decode that Yeti look.');
  S.look = decoded.look;
  S.from = item.name || decoded.by || 'someone';
  S.parentId = item.id || null;
  show();
  visit('dress');
  say(`Remixing ${S.from}’s Yeti!`);
}

// ---------------------------------------------------------------- try one on
const TRY = [['hat', 'straw'], ['eyes', 'hearts'], ['top', 'puffer'], ['neck', 'drop'], ['feet', 'boots'], ['hold', 'boombox'], ['hat', 'crown'], ['top', 'shirt']];
function rack() {
  const r = $('rack'); if (open() || S.view !== 'give') return r.replaceChildren(); if (r.firstChild) return;
  r.append(h('div', { class: 'line' }, h('span', {}, 'Try one on'), h('div', {}, TRY.map(([s, id]) => h('button', { class: 'pick', 'aria-label': ITEMS[s][id].name, onclick: () => tease(s, id) }, h('i', { style: thumb(s + '-' + id) }))))));
}
function tease(s, id) {
  const base = S.look;
  if (body.classList.contains('pouring')) return;
  clearTimeout(teasing); yeti.act = null; yeti.apply({ ...base, [s]: [id, ITEMS[s][id].c, ITEMS[s][id].c2, ITEMS[s][id].print || 0], move: 'flex', ...(id === 'boombox' ? { move: 'bounce' } : {}) }); beat.wake(); beat.pop();
  teasing = setTimeout(() => { teasing = 0; yeti.apply(base); yeti.act = guest ? null : 'shiver'; beat.pop(); }, 3200);
}

// ---------------------------------------------------------------- tools
function tools() {
  const snd = tool(beat.on && !mute ? 'sound' : 'mute', beat.on && !mute ? 'Turn the beat off' : 'Turn the beat on', () => { if (beat.on) { beat.stop(); mute = true; } else { mute = false; beat.play(); } tools(); });
  const t = [snd]; if (open()) { const u = tool('undo', 'Undo', () => { const l = S.past.pop(); if (l) { S.look = l; show(); draw(); tools(); } }); u.disabled = !S.past.length; t.push(tool('dice', 'Surprise me', () => change(surprise(S.look))), u); }
  const had = document.activeElement?.closest?.('#tools') && document.activeElement.getAttribute('aria-label');
  $('tools').replaceChildren(...t); if (had) (t.find((b) => b.getAttribute('aria-label') === had) || t[0]).focus({ preventScroll: true });
}
void ICON;

function hands() {
  const el = $('stage'), v = stage.view, at = new Map(); let gap = 0;
  addEventListener('pointerdown', () => { touching = true; }, true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { touching = false; }, true);
  el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); at.set(e.pointerId, [e.clientX, e.clientY]); gap = 0; });
  addEventListener('pointermove', (e) => {
    yeti.gaze = { x: Math.max(-1, Math.min(1, ((e.clientX - (innerWidth - want.right + want.left) / 2) / innerWidth) * 2.4)), y: Math.max(-1, Math.min(1, ((e.clientY - innerHeight * 0.35) / innerHeight) * 2)) };
    const p = at.get(e.pointerId); if (!p) return;
    if (at.size === 1) { v.ty -= (e.clientX - p[0]) * 0.009; v.tp = Math.min(0.55, Math.max(-0.02, v.tp + (e.clientY - p[1]) * 0.004)); }
    at.set(e.pointerId, [e.clientX, e.clientY]);
    if (at.size === 2) { const [a, b] = [...at.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) v.td = Math.min(1.35, Math.max(0.45, (v.td * gap) / d)); gap = d; }
  });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { at.delete(e.pointerId); gap = 0; });
  el.addEventListener('wheel', (e) => { e.preventDefault(); v.td = Math.min(1.35, Math.max(0.45, v.td * (1 + e.deltaY * 0.0012))); }, { passive: false });
  el.addEventListener('dblclick', () => { v.ty = Math.round(v.yaw / 6.2832) * 6.2832; v.tp = 0.07; v.td = 1; });
}

let last = 0, touching = false;
export function frame(dt) {
  const m = stage.margin, k = 1 - Math.exp(-dt * 7);
  for (const s of ['left', 'right', 'top', 'bottom']) m[s] += (want[s] - m[s]) * k;
  stage.heard = beat.beat() ?? undefined;
  stage.tick(dt, yeti);
  if (takeover) takeover(dt); else if (!stage.clip) stage.draw();
}
function loop(now) {
  requestAnimationFrame(loop);
  // Phones: 30 pictures a second is plenty and keeps them cool, 60 while a finger is on him
  const gap = phone && !touching ? 1000 / 30 : 1000 / 60;
  if (now - last < gap - 3) return;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (window.HOLD) return;
  quality(dt, gap / 1000);
  frame(dt);
}
// Too slow? First fewer layers of fur, then fewer pixels. Only the middle value of many frames counts.
const STEPS = phone ? [[14, 1.75], [12, 1.5], [10, 1.25], [8, 1]] : [[26, 2], [20, 1.75], [16, 1.4], [12, 1.1], [9, 0.85]];
let step = 0, seen = [], since = 0;
function quality(dt, gap) {
  since += dt; if (takeover || document.hidden || since < 2.5 || step === STEPS.length - 1) return;
  seen.push(dt); if (seen.length < 60) return;
  const mid = seen.sort((a, b) => a - b)[30]; seen = [];
  if (mid > gap * 1.45 && mid > 0.024) { step++; since = 1; yeti.fur.setLayers(STEPS[step][0]); ratio = Math.min(devicePixelRatio || 1, STEPS[step][1]); resize(); }
}

async function start() {
  draw(); tools();
  if (hasKey()) {
    chain().then((c) => { const who = c.key.restoreKey(); if (who && !S.who) { S.who = who; draw(); } }).catch(() => {});
  }
  const models = await loadModels(bin);
  stage = new Stage($('view'), { low: phone });
  yeti = new Yeti(models, { layers: STEPS[0][0] });
  yeti.hint = true;
  stage.scene.add(yeti.group);
  if (!open() && !guest) yeti.act = 'shiver';
  await Promise.all(['400 40px "Climate Crisis Variable"', '400 40px "Lilita One"', '700 40px "Familjen Grotesk Variable"'].map((f) => document.fonts.load(f))).catch(() => {});
  show(); resize(); Object.assign(stage.margin, want); hands();
  addEventListener('resize', resize);
  addEventListener('hashchange', () => { if (/y=/.test(location.hash)) location.reload(); });
  document.addEventListener('visibilitychange', () => { if (!beat.ctx) return; if (document.hidden && !takeover) beat.ctx.suspend(); else if (beat.on) beat.ctx.resume(); });
  if (window.HOLD !== undefined || location.search.includes('test')) window.APP = { S, stage, yeti, frame, draw, visit, change, practice, tease, resize, film, beat };
  frame(1 / 60);
  try { if (localStorage.getItem('yeti-studio-pending')) { S.pay = 'unsure'; visit('pay'); } } catch { /* private window */ }
  body.classList.remove('loading');
  requestAnimationFrame((t) => { last = t; loop(t); });
}
start().catch((e) => { console.error(e); $('wait').replaceChildren(h('p', {}, 'He could not come out. Reload the page, or try another browser.')); });
