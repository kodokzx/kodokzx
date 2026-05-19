import cron from 'node-cron';
import { Telegraf } from 'telegraf';
import { config } from '../config';
import { getRecentTokens, getRecentSwapsAll, Token, Swap } from '../api/graphql';
import { formatUsd, shortenAddress, txLink, addressLink, escapeHtml } from '../utils/format';

// Track seen tokens and swaps to avoid duplicate alerts
const seenTokens = new Set<string>();
const seenSwaps = new Set<string>();
let previousVolumes: Map<string, number> = new Map();
let initialized = false;

/**
 * Start all alert monitors
 */
export function startAlerts(bot: Telegraf) {
  const chatId = config.alertChatId;

  if (!chatId) {
    console.log('⚠️ ALERT_CHAT_ID not set — alerts disabled');
    return;
  }

  console.log('🔔 Starting alert monitors...');

  // Initialize: fetch current state so we don't alert on existing data
  initializeState().then(() => {
    // New Token Alert
    if (config.newTokenAlert) {
      const tokenInterval = `*/${config.pollNewTokensInterval} * * * * *`;
      cron.schedule(tokenInterval, () => checkNewTokens(bot, chatId));
      console.log(`  ✅ New Token Alert: every ${config.pollNewTokensInterval}s`);
    }

    // Big Swap Alert
    const swapInterval = `*/${config.pollSwapsInterval} * * * * *`;
    cron.schedule(swapInterval, () => checkBigSwaps(bot, chatId));
    console.log(`  ✅ Big Swap Alert: every ${config.pollSwapsInterval}s (threshold: $${config.bigSwapThresholdUsd})`);

    // Volume Spike Alert
    const volumeInterval = `*/${config.pollVolumeInterval} * * * * *`;
    cron.schedule(volumeInterval, () => checkVolumeSpikes(bot, chatId));
    console.log(`  ✅ Volume Spike Alert: every ${config.pollVolumeInterval}s (multiplier: ${config.volumeSpikeMultiplier}x)`);
  });
}

async function initializeState() {
  try {
    // Seed seen tokens
    const tokens = await getRecentTokens(config.chainId, 50);
    tokens.forEach((t) => seenTokens.add(t.address.toLowerCase()));

    // Seed seen swaps
    const swaps = await getRecentSwapsAll(config.chainId, 50);
    swaps.forEach((s) => seenSwaps.add(s.id || s.txHash));

    // Seed volumes
    tokens.forEach((t) => {
      previousVolumes.set(t.address.toLowerCase(), parseFloat(t.volumeUsd) || 0);
    });

    initialized = true;
    console.log(`  📦 Initialized: ${seenTokens.size} tokens, ${seenSwaps.size} swaps tracked`);
  } catch (error) {
    console.error('Error initializing alert state:', error);
    initialized = true; // Continue anyway
  }
}

/**
 * Check for new token launches
 */
async function checkNewTokens(bot: Telegraf, chatId: string) {
  if (!initialized) return;

  try {
    const tokens = await getRecentTokens(config.chainId, 10);

    for (const token of tokens) {
      const addr = token.address.toLowerCase();
      if (seenTokens.has(addr)) continue;

      seenTokens.add(addr);

      const name = escapeHtml(token.name || 'Unknown');
      const symbol = escapeHtml(token.symbol || '???');
      const chainName = config.chainNames[token.chainId] || 'Unknown';

      const message = `
🚀 <b>NEW TOKEN LAUNCH!</b>
━━━━━━━━━━━━━━━━━━

🪙 <b>${name}</b> ($${symbol})
⛓ Chain: ${chainName}
📍 <code>${token.address}</code>
💰 Price: ${formatUsd(token.price)}
📊 Market Cap: ${formatUsd(token.marketCap)}

🔗 <a href="${addressLink(token.address, token.chainId)}">Explorer</a> | <a href="https://app.doppler.lol/token/${token.address}">Doppler</a>
`.trim();

      await bot.telegram.sendMessage(chatId, message, {
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
      });
    }
  } catch (error) {
    console.error('Error checking new tokens:', error);
  }
}

/**
 * Check for big swaps above threshold
 */
async function checkBigSwaps(bot: Telegraf, chatId: string) {
  if (!initialized) return;

  try {
    const swaps = await getRecentSwapsAll(config.chainId, 20);

    for (const swap of swaps) {
      const swapId = swap.id || swap.txHash;
      if (seenSwaps.has(swapId)) continue;

      seenSwaps.add(swapId);

      const usdValue = parseFloat(swap.usdPrice) || 0;
      if (usdValue < config.bigSwapThresholdUsd) continue;

      const type = swap.type === 'buy' ? '🟢 BIG BUY' : '🔴 BIG SELL';
      const tokenName = escapeHtml(swap.pool?.token?.name || 'Unknown');
      const tokenSymbol = escapeHtml(swap.pool?.token?.symbol || '???');

      const message = `
🐋 <b>${type}!</b>
━━━━━━━━━━━━━━━━━━

🪙 ${tokenName} ($${tokenSymbol})
💰 Value: <b>${formatUsd(usdValue)}</b>
📊 In: ${swap.amountIn} → Out: ${swap.amountOut}
👤 Sender: <code>${shortenAddress(swap.sender)}</code>

🔗 <a href="${txLink(swap.txHash, config.chainId)}">View TX</a>
`.trim();

      await bot.telegram.sendMessage(chatId, message, {
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
      });
    }

    // Cleanup old swaps from memory (keep last 1000)
    if (seenSwaps.size > 1000) {
      const arr = Array.from(seenSwaps);
      seenSwaps.clear();
      arr.slice(-500).forEach((s) => seenSwaps.add(s));
    }
  } catch (error) {
    console.error('Error checking big swaps:', error);
  }
}

/**
 * Check for volume spikes
 */
async function checkVolumeSpikes(bot: Telegraf, chatId: string) {
  if (!initialized) return;

  try {
    const tokens = await getRecentTokens(config.chainId, 30);

    for (const token of tokens) {
      const addr = token.address.toLowerCase();
      const currentVol = parseFloat(token.volumeUsd) || 0;
      const prevVol = previousVolumes.get(addr) || 0;

      // Update volume
      previousVolumes.set(addr, currentVol);

      // Skip if no previous data or volume too low
      if (prevVol < 100 || currentVol < 100) continue;

      const multiplier = currentVol / prevVol;
      if (multiplier >= config.volumeSpikeMultiplier) {
        const name = escapeHtml(token.name || 'Unknown');
        const symbol = escapeHtml(token.symbol || '???');

        const message = `
📈 <b>VOLUME SPIKE!</b>
━━━━━━━━━━━━━━━━━━

🪙 <b>${name}</b> ($${symbol})
📊 Volume: ${formatUsd(prevVol)} → <b>${formatUsd(currentVol)}</b>
🔥 Spike: <b>${multiplier.toFixed(1)}x</b>
💰 Price: ${formatUsd(token.price)}

🔗 <a href="https://app.doppler.lol/token/${token.address}">View on Doppler</a>
`.trim();

        await bot.telegram.sendMessage(chatId, message, {
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
        });
      }
    }
  } catch (error) {
    console.error('Error checking volume spikes:', error);
  }
}
