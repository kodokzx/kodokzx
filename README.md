# 🎯 Doppler Telegram Tracker Bot

Telegram bot for tracking tokens launched via [Doppler.lol](https://doppler.lol) protocol. Monitor new launches, big swaps, volume spikes, and query token/pool data in real-time.

## Features

### 📱 Bot Commands
| Command | Description |
|---------|-------------|
| `/search <query>` | Search tokens by name, symbol, or address |
| `/token <address>` | Full token info: price, market cap, volume, holders |
| `/price <address>` | Quick price check |
| `/pools` | Top 10 pools by liquidity |
| `/pool <address>` | Pool details: liquidity, volume, token info |
| `/swaps <pool_address>` | Last 10 swaps in a pool |

### 🔔 Alert System (Auto)
- **🚀 New Token Alert** — Notifies when a new token launches via Doppler
- **🐋 Big Swap Alert** — Notifies when a swap exceeds USD threshold
- **📈 Volume Spike Alert** — Notifies when 24h volume spikes above multiplier

## Setup

### Prerequisites
- Node.js 18+
- Telegram Bot Token (get from [@BotFather](https://t.me/BotFather))

### Installation

```bash
# Clone
git clone https://github.com/kodokzx/kodokzx.git
cd kodokzx

# Install dependencies
npm install

# Configure
cp .env.example .env
# Edit .env with your bot token and settings

# Build
npm run build

# Run
npm start
```

### Development

```bash
npm run dev
```

## Configuration

All configuration via `.env` file:

```env
# Required
BOT_TOKEN=your_telegram_bot_token

# Doppler API (defaults work out of the box)
DOPPLER_GRAPHQL_URL=https://indexer.doppler.lol/graphql
DOPPLER_REST_URL=https://indexer.doppler.lol
DOPPLER_CHAIN_ID=8453

# Alerts (set chat ID to enable)
ALERT_CHAT_ID=your_chat_id
NEW_TOKEN_ALERT=true
BIG_SWAP_THRESHOLD_USD=10000
VOLUME_SPIKE_MULTIPLIER=3

# Polling intervals (seconds)
POLL_NEW_TOKENS_INTERVAL=30
POLL_SWAPS_INTERVAL=15
POLL_VOLUME_INTERVAL=60
```

### Supported Chains
| Chain | ID |
|-------|-----|
| Base | 8453 |
| Unichain | 130 |
| Ink | 57073 |
| Base Sepolia | 84532 |

## Architecture

```
src/
├── index.ts          # Bot entry point, command registration
├── config.ts         # Environment configuration
├── api/
│   ├── graphql.ts    # GraphQL client (pools, tokens, swaps)
│   └── rest.ts       # REST client (search)
├── commands/
│   ├── search.ts     # /search command
│   ├── token.ts      # /token and /price commands
│   ├── pools.ts      # /pools and /pool commands
│   └── swaps.ts      # /swaps command
├── alerts/
│   └── index.ts      # Alert monitoring system (cron-based)
└── utils/
    └── format.ts     # Formatting utilities (USD, addresses, links)
```

## Data Source

All data comes from the [Doppler Indexer API](https://docs.doppler.lol/reference/overview), which tracks:
- Token launches via Doppler protocol
- Uniswap V2/V3/V4 pool data
- Real-time swap events
- Price data via Chainlink oracle (ETH-based)

## License

MIT
