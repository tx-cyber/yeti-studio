import code from '../move/bytecode.json';
import { getWallets, signAndExecuteTransaction } from '@mysten/wallet-standard'; import { registerSlushWallet } from '@mysten/slush-wallet';
import { SuiGrpcClient } from '@mysten/sui/grpc'; import { Transaction } from '@mysten/sui/transactions';
const $ = (i) => document.getElementById(i), say = (t) => { $('out').textContent = t; };
registerSlushWallet('Yeti Studio');
const draw = () => $('w').replaceChildren(...getWallets().get().filter((w) => w.features['standard:connect']).map((w) => { const b = document.createElement('button'); b.textContent = 'Publish with ' + w.name; b.onclick = () => go(w); return b; }));
draw(); getWallets().on('register', draw);
async function go(w) {
  try {
    const net = $('net').value, chain = 'sui:' + net, client = new SuiGrpcClient({ network: net, baseUrl: `https://fullnode.${net}.sui.io:443` });
    const account = (await w.features['standard:connect'].connect()).accounts[0], tx = new Transaction();
    tx.setSender(account.address);
    tx.transferObjects([tx.publish({ modules: code.modules, dependencies: code.dependencies })], account.address);
    say('Approve it in your wallet.');
    const { digest } = await signAndExecuteTransaction(w, { account, chain, transaction: { toJSON: () => tx.toJSON({ client }) } });
    say('Sent: ' + digest + '\nWaiting for Sui.');
    const r = await client.waitForTransaction({ digest, include: { effects: true, objectTypes: true } }), t = r.Transaction ?? r.FailedTransaction;
    if (!t.status.success) throw new Error('Sui turned it down.');
    const pack = t.effects.changedObjects.find((o) => o.outputState === 'PackageWrite')?.objectId, wall = Object.entries(t.objectTypes).find(([, v]) => v.endsWith('::studio::Wall'))?.[0];
    if (net !== 'mainnet') return say(`It works: published on ${net}.\n\nPackage ${pack}\nWall ${wall}\n\nThis was only a rehearsal. The app gives on mainnet, so do not put these into .env.\n\nTransaction: ${digest}`);
    say(`Published on ${net}.\n\nPut these two lines in a file called .env in the yeti-studio folder:\n\nVITE_PACKAGE=${pack}\nVITE_WALL=${wall}\n\nTransaction: ${digest}`);
  } catch (e) { say(e.message || String(e)); }
}
