export interface CryptoOption {
  id: string;
  name: string;
  symbol: string;
  network: string;
  address: string;
  /** Opens MetaMask with the address filled in (EVM networks only). */
  metamaskUrl?: string;
}

export const BUY_ME_A_COFFEE_URL = "https://buymeacoffee.com/chalist1";
export const GITHUB_SPONSORS_URL = "https://github.com/sponsors/x-helpers";
export const REQUESTS_URL =
  "https://github.com/x-helpers/requested-items/issues/new/choose";

const EVM_ADDRESS = "0x65F6cD8F2FbD74E13a6dbC5DF0BB74feED4365d3";

export const CRYPTO_OPTIONS: readonly CryptoOption[] = [
  {
    id: "btc",
    name: "Bitcoin",
    symbol: "BTC",
    network: "Bitcoin network",
    address: "bc1qcvc7pmh2fqh83ts44enwfn3ey72m2v437xmr0j",
  },
  {
    id: "eth",
    name: "Ethereum",
    symbol: "ETH",
    network: "Ethereum network",
    address: EVM_ADDRESS,
    metamaskUrl: `https://link.metamask.io/send/${EVM_ADDRESS}@1`,
  },
  {
    id: "sol",
    name: "Solana",
    symbol: "SOL",
    network: "Solana network",
    address: "7T4DcQpbRwJkyaT396VCAmBeQGkLF6rZHRJnG1uZSZwJ",
  },
  {
    id: "trx",
    name: "Tron",
    symbol: "TRX",
    network: "Tron network (TRC-20)",
    address: "TEoBR7sFJhYU7rFp1k5qNmFMrKoaSHaeoG",
  },
  {
    id: "bnb",
    name: "BNB",
    symbol: "BNB",
    network: "BNB Smart Chain (BEP-20)",
    address: EVM_ADDRESS,
    metamaskUrl: `https://link.metamask.io/send/${EVM_ADDRESS}@56`,
  },
];
