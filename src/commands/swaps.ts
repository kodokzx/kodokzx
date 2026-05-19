import { Context } from 'telegraf';
import { getSwaps } from '../api/graphql';
import { formatUsd, shortenAddress, formatTimestamp, txLink, escapeHtml } from '../utils/format';
import { config } from '../config';

export async function handleSwaps(ctx: Context) {
  const text = (ctx.message as any)?.text || '';
  const poolAddress = text.replace(/^\/swaps\s*/, '').trim();

  if (!poolAddress || !poolAddress.startsWith('0x')) {
    await ctx.reply('Usage: /swaps <pool_address>\nExample: /swaps 0x1234...');
    return;
  }

  await ctx.reply('⏳ Fetching recent swaps...');

  const swaps = await getSwaps(poolAddress.toLowerCase(), 10);

  if (!swaps || swaps.length === 0) {
    await ctx.reply(`No swaps found for pool: ${poolAddress}`);
    return;
  }

  const lines = swaps.map((swap, i) => {
    const type = swap.type === 'buy' ? '🟢 BUY' : '🔴 SELL';
    const price = formatUsd(swap.usdPrice);
    const time = formatTimestamp(swap.timestamp);
    const tx = shortenAddress(swap.txHash);

    return `${type} | ${price}\n   📊 In: ${swap.amountIn} → Out: ${swap.amountOut}\n   🕐 ${time}\n   🔗 <a href="${txLink(swap.txHash, config.chainId)}">${tx}</a>`;
  });

  const message = `📊 <b>Recent Swaps</b>\n📍 Pool: <code>${poolAddress}</code>\n━━━━━━━━━━━━━━━━━━\n\n${lines.join('\n\n')}`;

  await ctx.reply(message, { parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
}
