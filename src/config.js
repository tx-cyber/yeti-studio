// Where the water money goes. Checked on donate.lofifoundation.com on 25 December 2026.
export const TREASURY = '0xb1a99b2135e594ed62506352a79362a146dda11398cacb187cb42533b66ce69c';
export const FOUNDATION = 'https://donate.lofifoundation.com';
export const NETWORK = 'testnet';
export const FULLNODE = 'https://fullnode.testnet.sui.io:443';
export const GRAPHQL = 'https://graphql.testnet.sui.io/graphql';
export const MAINNET_FULLNODE = 'https://fullnode.mainnet.sui.io:443';
export const COINS = {
  SUI: { type: '0x2::sui::SUI', decimals: 9, amounts: [1, 3, 5, 10, 25], start: 3, max: 25 },
  USDC: { type: '0xdba34672e30cb065b1f93e3ab55318768fd6fef66c15942c9f7cb846e2f900e7::usdc::USDC', decimals: 6, amounts: [1, 3, 5, 10, 25], start: 3, max: 25 }
};
// Filled in after the contract in move/ is published. Empty: donations are plain transfers and NFT minting runs in Walrus preview mode.
export const PACKAGE =
  (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_PACKAGE : '') ||
  (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_PACKAGE_ID : '') ||
  '';
export const WALL =
  (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_WALL : '') || '';
export const DEFAULT_WALRUS_PUBLISHERS = [
  'https://publisher.walrus-testnet.walrus.space',
  'https://walrus-testnet-publisher.nodes.guru',
  'https://walrus-testnet-publisher.stakely.io'
];

const parsePublishers = (rawList, primary) => {
  const items = [
    ...(primary ? [primary] : []),
    ...String(rawList || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    ...DEFAULT_WALRUS_PUBLISHERS
  ];
  return [...new Set(items.map((u) => u.replace(/\/+$/, '')))];
};

export const WALRUS_PUBLISHERS = parsePublishers(
  typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_WALRUS_PUBLISHERS : '',
  typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_WALRUS_PUBLISHER : ''
);
export const WALRUS_PUBLISHER = WALRUS_PUBLISHERS[0];
export const WALRUS_AGGREGATOR =
  (typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_WALRUS_AGGREGATOR : '') ||
  'https://aggregator.walrus-testnet.walrus.space';
