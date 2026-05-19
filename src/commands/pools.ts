import { Context } from 'telegraf';
import { getPools, getPool } from '../api/graphql';
import { formatUsd, shortenAddress, formatTimestamp, escapeHtml } from '../utils/format';
import { config } from '../config';

export async function handlePools(ctx: Context) {
  await ctx.reply('⏳ Fetching top pools...');

  const pools = await getPools(config.chainId, 10, 'dollarLiquidity');

  if (!pools || pools.length === 0) {
    await ctx.reply('No pools found.');
    return;
  }

  const chainName = config.chainNames[config.chainId] || 'Unknown';

  const lines = pools.map((pool, i) => {
    const name = escapeHtml(pool.token?.name || 'Unknown');
    const symbol = escapeHtml(pool.token?.symbol || '???');
    const liq = formatUsd(pool.dollarLiquidity);
    const vol = formatUsd(pool.volumeUsd);

    return `${i + 1}. <b>${name}</b> ($${symbol})\n   💧 Liq: ${liq} | 📈 Vol: ${vol}\n   📍 <code>${pool.address}</code>`;
  });

  const message = `🏊 <b>Top Pools on ${chainName}</b>\n━━━━━━━━━━━━━━━━━━\n\n${lines.join('\n\n')}`;

  await ctx.reply(message, { parse_mode: 'HTML' });
}

export async function handlePool(ctx: Context) {
  const text = (ctx.message as any)?.text || '';
  const address = text.replace(/^\/pool\s*/, '').trim();

  if (!address || !address.startsWith('0x')) {
    await ctx.reply('Usage: /pool <pool_address>\nExample: /pool 0x1234...');
    return;
  }

  await ctx.reply('⏳ Fetching pool info...');

  const pool = await getPool(address.toLowerCase());

  if (!pool) {
    await ctx.reply(`Pool not found: ${address}`);
    return;
  }

  const chainName = config.chainNames[pool.chainId] || `Chain ${pool.chainId}`;
  const name = escapeHtml(pool.token?.name || 'Unknown');
  const symbol = escapeHtml(pool.token?.symbol || '???');

  const message = `
🏊 <b>Pool: ${name} ($${symbol})</b>
━━━━━━━━━━━━━━━━━━

📍 <b>Pool:</b> <code>${pool.address}</code>
⛓ <b>Chain:</b> ${chainName}
💧 <b>Liquidity:</b> ${formatUsd(pool.dollarLiquidity)}
📈 <b>Volume:</b> ${formatUsd(pool.volumeUsd)}
${pool.price ? `💰 <b>Price:</b> ${formatUsd(pool.price)}` : ''}
${pool.token?.holderCount ? `👥 <b>Holders:</b> ${pool.token.holderCount.toLocaleString()}` : ''}
📅 <b>Created:</b> ${pool.createdAt ? formatTimestamp(pool.createdAt) : 'N/A'}
`.trim();

  await ctx.reply(message, { parse_mode: 'HTML' });
}
