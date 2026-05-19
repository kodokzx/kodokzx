import dotenv from 'dotenv';
dotenv.config();

export const config = {
  // Telegram
  botToken: process.env.BOT_TOKEN || '',

  // Doppler API
  // Docs: https://docs.doppler.lol/reference/api-usage
  // The bot will auto-discover the correct URL if not set.
  // Known endpoints:
  //   https://indexer.doppler.lol/graphql (mainnet)
  //   https://testnet-indexer.doppler.lol/graphql (testnet)
  graphqlUrl: process.env.DOPPLER_GRAPHQL_URL || '',
  restUrl: process.env.DOPPLER_REST_URL || '',
  chainId: parseInt(process.env.DOPPLER_CHAIN_ID || '8453'),

  // Candidate URLs to try if DOPPLER_GRAPHQL_URL is not set
  candidateUrls: [
    'https://indexer.doppler.lol',
    'https://mainnet-indexer.doppler.lol',
    'https://api.doppler.lol',
    'https://testnet-indexer.doppler.lol',
  ],

  // Alerts
  alertChatId: process.env.ALERT_CHAT_ID || '',
  newTokenAlert: process.env.NEW_TOKEN_ALERT === 'true',
  bigSwapThresholdUsd: parseFloat(process.env.BIG_SWAP_THRESHOLD_USD || '10000'),
  volumeSpikeMultiplier: parseFloat(process.env.VOLUME_SPIKE_MULTIPLIER || '3'),

  // Polling intervals (seconds)
  pollNewTokensInterval: parseInt(process.env.POLL_NEW_TOKENS_INTERVAL || '30'),
  pollSwapsInterval: parseInt(process.env.POLL_SWAPS_INTERVAL || '15'),
  pollVolumeInterval: parseInt(process.env.POLL_VOLUME_INTERVAL || '60'),

  // Chain names mapping
  chainNames: {
    8453: 'Base',
    130: 'Unichain',
    57073: 'Ink',
    84532: 'Base Sepolia',
  } as Record<number, string>,
};
