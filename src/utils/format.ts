/**
 * Format a number as USD currency
 */
export function formatUsd(value: string | number): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '$0.00';

  if (num >= 1_000_000) {
    return `$${(num / 1_000_000).toFixed(2)}M`;
  }
  if (num >= 1_000) {
    return `$${(num / 1_000).toFixed(2)}K`;
  }
  if (num < 0.01) {
    return `$${num.toFixed(8)}`;
  }
  return `$${num.toFixed(2)}`;
}

/**
 * Shorten an Ethereum address
 */
export function shortenAddress(address: string): string {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Format timestamp to readable date
 */
export function formatTimestamp(timestamp: string | number): string {
  const date = new Date(
    typeof timestamp === 'string' ? parseInt(timestamp) * 1000 : timestamp * 1000
  );
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }) + ' UTC';
}

/**
 * Get BaseScan link for transaction
 */
export function txLink(txHash: string, chainId: number = 8453): string {
  const explorers: Record<number, string> = {
    8453: 'https://basescan.org/tx/',
    130: 'https://uniscan.xyz/tx/',
    57073: 'https://explorer.inkonchain.com/tx/',
    84532: 'https://sepolia.basescan.org/tx/',
  };
  const base = explorers[chainId] || explorers[8453];
  return `${base}${txHash}`;
}

/**
 * Get BaseScan link for address
 */
export function addressLink(address: string, chainId: number = 8453): string {
  const explorers: Record<number, string> = {
    8453: 'https://basescan.org/address/',
    130: 'https://uniscan.xyz/address/',
    57073: 'https://explorer.inkonchain.com/address/',
    84532: 'https://sepolia.basescan.org/address/',
  };
  const base = explorers[chainId] || explorers[8453];
  return `${base}${address}`;
}

/**
 * Escape HTML special chars for Telegram
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
