import { Telegraf } from 'telegraf';
import { config } from './config';
import { handleSearch } from './commands/search';
import { handlePools, handlePool } from './commands/pools';
import { handleToken, handlePrice } from './commands/token';
import { handleSwaps } from './commands/swaps';
import { startAlerts } from './alerts';
import { initializeClient, checkApiHealth } from './api/graphql';

// Validate config
if (!config.botToken) {
  console.error('❌ BOT_TOKEN is required. Set it in .env file.');
  process.exit(1);
}

const bot = new Telegraf(config.botToken);
let apiHealthy = false;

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
    `🩺 /status — API connection status\n` +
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
    `   Last 10 swaps in a pool\n\n` +
    `🩺 /status\n` +
    `   Check API connection status\n`,
    { parse_mode: 'HTML' }
  );
});

// Status command - check API health
bot.command('status', async (ctx) => {
  await ctx.reply('🩺 Checking API connection...');
  const healthy = await checkApiHealth();
  apiHealthy = healthy;

  const chainName = config.chainNames[config.chainId] || 'Unknown';
  const alertStatus = config.alertChatId ? '✅ Enabled' : '❌ Disabled (no ALERT_CHAT_ID)';

  const message = `
🩺 <b>Bot Status</b>
━━━━━━━━━━━━━━━━━━

🌐 <b>API:</b> ${config.graphqlUrl}
${healthy ? '✅ Connected' : '❌ Unreachable'}

⛓ <b>Chain:</b> ${chainName} (${config.chainId})
🔔 <b>Alerts:</b> ${alertStatus}

<b>Alert Settings:</b>
• New tokens: ${config.newTokenAlert ? '✅' : '❌'}
• Big swap threshold: $${config.bigSwapThresholdUsd.toLocaleString()}
• Volume spike: ${config.volumeSpikeMultiplier}x

<b>Poll intervals:</b>
• New tokens: ${config.pollNewTokensInterval}s
• Swaps: ${config.pollSwapsInterval}s
• Volume: ${config.pollVolumeInterval}s
`.trim();

  await ctx.reply(message, { parse_mode: 'HTML' });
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
  console.log('');
  console.log('═══════════════════════════════════════');
  console.log('  🤖 Doppler Tracker Bot');
  console.log('═══════════════════════════════════════');
  console.log(`  ⛓ Chain: ${config.chainNames[config.chainId] || config.chainId}`);
  console.log(`  🌐 API:  ${config.graphqlUrl}`);
  console.log(`  🔔 Alerts: ${config.alertChatId ? 'Enabled' : 'Disabled (no ALERT_CHAT_ID)'}`);
  console.log('═══════════════════════════════════════');
  console.log('');

  // Health check - verify API is reachable
  console.log('🩺 Connecting to Doppler API...');
  apiHealthy = await initializeClient();

  if (!apiHealthy) {
    console.log('');
    console.warn('╔══════════════════════════════════════════════════════════╗');
    console.warn('║  ⚠️  Doppler API is NOT reachable!                       ║');
    console.warn('║                                                          ║');
    console.warn('║  Bot will start but queries will fail until API is up.   ║');
    console.warn('║                                                          ║');
    console.warn('║  How to fix:                                             ║');
    console.warn('║  1. Open https://app.doppler.lol in Chrome               ║');
    console.warn('║  2. F12 → Network → filter "graphql"                     ║');
    console.warn('║  3. Copy the request URL                                 ║');
    console.warn('║  4. Set DOPPLER_GRAPHQL_URL in .env                      ║');
    console.warn('║                                                          ║');
    console.warn('║  Known URLs to try:                                      ║');
    console.warn('║  • https://mainnet-indexer.doppler.lol/graphql           ║');
    console.warn('║  • https://testnet-indexer.doppler.lol/graphql           ║');
    console.warn('╚══════════════════════════════════════════════════════════╝');
    console.log('');
  } else {
    console.log('✅ API connection verified!');
    console.log('');
  }

  // Start alert system (even if API is down — it will retry)
  startAlerts(bot);

  // Launch bot
  await bot.launch();
  console.log('✅ Bot is running! Send /start in Telegram.');
  console.log('   Press Ctrl+C to stop.');

  // Graceful shutdown
  process.once('SIGINT', () => {
    console.log('\n🛑 Shutting down...');
    bot.stop('SIGINT');
  });
  process.once('SIGTERM', () => {
    console.log('\n🛑 Shutting down...');
    bot.stop('SIGTERM');
  });
}

main().catch((err) => {
  console.error('💀 Fatal error:', err);
  process.exit(1);
});
