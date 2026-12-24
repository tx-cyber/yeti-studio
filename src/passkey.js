// WebAuthn passkey signer for Yeti Studio. Creates and manages a local Sui keypair
// without requiring a browser extension or seed phrase.
import { BrowserPasskeyProvider, PasskeyKeypair, findCommonPublicKey } from '@mysten/sui/keypairs/passkey';
import { fromBase64, toBase64 } from '@mysten/sui/utils';

const STORAGE_KEY = 'yeti-studio-key';

const buildProvider = () =>
  new BrowserPasskeyProvider('Yeti Studio', {
    rp: { id: location.hostname },
    user: { name: 'Yeti Studio Passkey Wallet', displayName: 'Yeti Studio Passkey Wallet' },
    authenticatorSelection: {
      authenticatorAttachment: undefined,
      residentKey: 'required',
      userVerification: 'required'
    }
  });

const formatPasskeyError = (err) =>
  err && /NotAllowed|Abort/.test(err.name)
    ? 'Passkey prompt was dismissed. No changes were made.'
    : "Passkey sign-in isn't available in this browser.";

async function runPasskeyOp(task) {
  try {
    return await task();
  } catch (err) {
    console.error(err);
    throw new Error(formatPasskeyError(err));
  }
}

// Expose a minimal signer interface to the rest of the studio.
const toSigner = (keypair) => ({
  address: keypair.getPublicKey().toSuiAddress(),
  sign: (bytes) => runPasskeyOp(() => keypair.signTransaction(bytes))
});

function persistKey(keypair) {
  const credentialId = keypair.getCredentialId();
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        pub: toBase64(keypair.getPublicKey().toRawBytes()),
        id: credentialId && toBase64(credentialId)
      })
    );
  } catch {
    // Storage unavailable (e.g., private browsing); wallet can still be recovered next visit.
  }
  return toSigner(keypair);
}

export const isPasskeySupported = () => isSecureContext && 'PublicKeyCredential' in window;

export function restoreKey() {
  try {
    const { pub, id } = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const keypair = new PasskeyKeypair(
      fromBase64(pub),
      buildProvider(),
      id ? fromBase64(id) : undefined
    );
    return toSigner(keypair);
  } catch {
    return null;
  }
}

export const createKey = () =>
  runPasskeyOp(async () => persistKey(await PasskeyKeypair.getPasskeyInstance(buildProvider())));

// Derive the wallet's secp256r1 public key on a fresh browser by intersecting
// candidate keys recovered from two distinct WebAuthn assertion challenges.
export const recoverKey = () =>
  runPasskeyOp(async () => {
    const provider = buildProvider();
    const signChallenge = (tag) =>
      PasskeyKeypair.signAndRecover(
        provider,
        new TextEncoder().encode(`Yeti Studio wallet recovery (${tag})`)
      );
    const first = await signChallenge('1');
    const second = await signChallenge('2');
    return persistKey(new PasskeyKeypair(findCommonPublicKey(first, second).toRawBytes(), provider));
  });
