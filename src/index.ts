import { Telegraf } from 'telegraf';
import { config } from './config';
import { handleSearch } from './commands/search';
import { handlePools, handlePool } from './commands/pools';
import { handleToken, handlePrice } from './commands/token';
import { handleSwaps } from './commands/swaps';
import { startAlerts } from './alerts';
import { checkApiHealth } from './api/graphql';

// Validate config
if (!config.botToken) {
  console.error('❌ BOT_TOKEN is required. Set it in .env file.');
  process.exit(1);
}

const bot = new Telegraf(config.botToken);

// ==================== COMMANDS ====================

bot.start((ctx) => {
  const chainName = config.chainNames[config.chainId] || 'Unknown';
  ctx.reply(
    `🎯 <b>Doppler Tracker Bot</b>\n` +
    `━━━━━━━━━━━━━━━━━━\n\n` +
    `Track tokens launched via Doppler protocol on <b>${chainName}</b>.\n\n` +
    `<b>Commands:</b>\n` +
    `🔍 /search &lt;query&gt; — Search tokens\n` +
    `🪙 /token &lt;address&gt; — Token details\n` +
    `💰 /price &lt;address&gt; — Quick price check\n` +
    `🏊 /pools — Top pools by liquidity\n` +
    `📋 /pool &lt;address&gt; — Pool details\n` +
    `📊 /swaps &lt;pool_address&gt; — Recent swaps\n` +
    `ℹ️ /help — Show this message\n\n` +
    `<b>Alerts (auto):</b>\n` +
    `🚀 New token launches\n` +
    `🐋 Big swaps (>${formatThreshold()})\n` +
    `📈 Volume spikes\n`,
    { parse_mode: 'HTML' }
  );
});

bot.help((ctx) => {
  ctx.reply(
    `<b>Doppler Tracker — Commands</b>\n\n` +
    `🔍 /search &lt;name/symbol/address&gt;\n` +
    `   Search for tokens on Doppler\n\n` +
    `🪙 /token &lt;address&gt;\n` +
    `   Full token info: price, mcap, volume, holders\n\n` +
    `💰 /price &lt;address&gt;\n` +
    `   Quick price check\n\n` +
    `🏊 /pools\n` +
    `   Top 10 pools by liquidity\n\n` +
    `📋 /pool &lt;pool_address&gt;\n` +
    `   Pool details: liquidity, volume\n\n` +
    `📊 /swaps &lt;pool_address&gt;\n` +
    `   Last 10 swaps in a pool\n`,
    { parse_mode: 'HTML' }
  );
});

// Register command handlers
bot.command('search', handleSearch);
bot.command('token', handleToken);
bot.command('price', handlePrice);
bot.command('pools', handlePools);
bot.command('pool', handlePool);
bot.command('swaps', handleSwaps);

// Handle unknown commands
bot.on('text', (ctx) => {
  const text = (ctx.message as any)?.text || '';
  if (text.startsWith('/')) {
    ctx.reply('Unknown command. Use /help to see available commands.');
  }
});

// ==================== LAUNCH ====================

function formatThreshold(): string {
  const val = config.bigSwapThresholdUsd;
  if (val >= 1000) return `$${(val / 1000).toFixed(0)}K`;
  return `$${val}`;
}

async function main() {
  console.log('🤖 Doppler Tracker Bot starting...');
  console.log(`⛓ Chain: ${config.chainNames[config.chainId] || config.chainId}`);
  console.log(`🌐 API: ${config.graphqlUrl}`);

  // Health check - verify API is reachable
  const healthy = await checkApiHealth();
  if (!healthy) {
    console.warn('⚠️  Doppler API is not reachable. Bot will start but queries may fail.');
    console.warn('    Check DOPPLER_GRAPHQL_URL in your .env file.');
    console.warn('    Try: https://mainnet-indexer.doppler.lol/graphql');
    console.warn('    Or:  https://testnet-indexer.doppler.lol/graphql (testnet)');
  } else {
    console.log('✅ API connection verified!');
  }

  // Start alert system
  startAlerts(bot);

  // Launch bot
  await bot.launch();
  console.log('✅ Bot is running!');

  // Graceful shutdown
  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
