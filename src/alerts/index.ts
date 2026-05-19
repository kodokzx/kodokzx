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
let consecutiveErrors = 0;
const MAX_CONSECUTIVE_ERRORS = 10;

/**
 * Start all alert monitors
 */
export function startAlerts(bot: Telegraf) {
  const chatId = config.alertChatId;

  if (!chatId) {
    console.log('⚠️  ALERT_CHAT_ID not set — alerts disabled');
    return;
  }

  console.log('🔔 Starting alert monitors...');

  // Initialize state first, then start cron jobs
  initializeState().then((success) => {
    if (!success) {
      console.warn('⚠️  Could not initialize alert state. Will retry on first poll cycle.');
    }

    // New Token Alert — use setInterval for second-level precision
    if (config.newTokenAlert) {
      setInterval(() => checkNewTokens(bot, chatId), config.pollNewTokensInterval * 1000);
      console.log(`  ✅ New Token Alert: every ${config.pollNewTokensInterval}s`);
    }

    // Big Swap Alert
    setInterval(() => checkBigSwaps(bot, chatId), config.pollSwapsInterval * 1000);
    console.log(`  ✅ Big Swap Alert: every ${config.pollSwapsInterval}s (threshold: $${config.bigSwapThresholdUsd})`);

    // Volume Spike Alert
    setInterval(() => checkVolumeSpikes(bot, chatId), config.pollVolumeInterval * 1000);
    console.log(`  ✅ Volume Spike Alert: every ${config.pollVolumeInterval}s (multiplier: ${config.volumeSpikeMultiplier}x)`);
  });
}

async function initializeState(): Promise<boolean> {
  try {
    // Seed seen tokens
    const tokens = await getRecentTokens(config.chainId, 50);
    if (tokens.length === 0) {
      console.warn('  ⚠️  No tokens returned from API during initialization');
      initialized = false;
      return false;
    }

    tokens.forEach((t) => seenTokens.add(t.address.toLowerCase()));

    // Seed seen swaps
    const swaps = await getRecentSwapsAll(config.chainId, 50);
    swaps.forEach((s) => seenSwaps.add(s.id || s.txHash));

    // Seed volumes
    tokens.forEach((t) => {
      previousVolumes.set(t.address.toLowerCase(), parseFloat(t.volumeUsd) || 0);
    });

    initialized = true;
    consecutiveErrors = 0;
    console.log(`  📦 Initialized: ${seenTokens.size} tokens, ${seenSwaps.size} swaps tracked`);
    return true;
  } catch (error: any) {
    console.error('❌ Error initializing alert state:', error?.message || error);
    initialized = false;
    return false;
  }
}

/**
 * Try to initialize if not yet done (retry mechanism)
 */
async function ensureInitialized(): Promise<boolean> {
  if (initialized) return true;

  // Try to initialize again
  const success = await initializeState();
  return success;
}

/**
 * Track errors and log with backoff (avoid spamming console)
 */
function handlePollError(context: string, error: any) {
  consecutiveErrors++;
  // Only log every Nth error to avoid spam
  if (consecutiveErrors <= 3 || consecutiveErrors % 10 === 0) {
    console.error(`[${context}] Error (${consecutiveErrors}x): ${error?.message || error}`);
  }
  if (consecutiveErrors === MAX_CONSECUTIVE_ERRORS) {
    console.error(`⚠️  ${MAX_CONSECUTIVE_ERRORS} consecutive errors. API may be unreachable. Will keep retrying silently...`);
  }
}

function resetErrors() {
  if (consecutiveErrors > 0) {
    console.log(`✅ API connection recovered after ${consecutiveErrors} errors`);
  }
  consecutiveErrors = 0;
}

/**
 * Check for new token launches
 */
async function checkNewTokens(bot: Telegraf, chatId: string) {
  if (!(await ensureInitialized())) return;

  try {
    const tokens = await getRecentTokens(config.chainId, 10);
    if (tokens.length === 0) return;

    resetErrors();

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

      try {
        await bot.telegram.sendMessage(chatId, message, {
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
        });
        // Small delay between messages to avoid rate limiting
        await delay(500);
      } catch (sendErr: any) {
        console.error('Error sending new token alert:', sendErr?.message);
      }
    }
  } catch (error) {
    handlePollError('NewTokens', error);
  }
}

/**
 * Check for big swaps above threshold
 */
async function checkBigSwaps(bot: Telegraf, chatId: string) {
  if (!(await ensureInitialized())) return;

  try {
    const swaps = await getRecentSwapsAll(config.chainId, 20);
    if (swaps.length === 0) return;

    resetErrors();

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

      try {
        await bot.telegram.sendMessage(chatId, message, {
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
        });
        await delay(500);
      } catch (sendErr: any) {
        console.error('Error sending big swap alert:', sendErr?.message);
      }
    }

    // Cleanup old swaps from memory (keep last 500)
    if (seenSwaps.size > 1000) {
      const arr = Array.from(seenSwaps);
      seenSwaps.clear();
      arr.slice(-500).forEach((s) => seenSwaps.add(s));
    }
  } catch (error) {
    handlePollError('BigSwaps', error);
  }
}

/**
 * Check for volume spikes
 */
async function checkVolumeSpikes(bot: Telegraf, chatId: string) {
  if (!(await ensureInitialized())) return;

  try {
    const tokens = await getRecentTokens(config.chainId, 30);
    if (tokens.length === 0) return;

    resetErrors();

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

        try {
          await bot.telegram.sendMessage(chatId, message, {
            parse_mode: 'HTML',
            link_preview_options: { is_disabled: true },
          });
          await delay(500);
        } catch (sendErr: any) {
          console.error('Error sending volume spike alert:', sendErr?.message);
        }
      }
    }

    // Cleanup old volume data (keep last 200)
    if (previousVolumes.size > 500) {
      const entries = Array.from(previousVolumes.entries());
      previousVolumes = new Map(entries.slice(-200));
    }
  } catch (error) {
    handlePollError('VolumeSpike', error);
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
