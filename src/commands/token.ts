import { Context } from 'telegraf';
import { getToken } from '../api/graphql';
import { formatUsd, shortenAddress, formatTimestamp, addressLink, escapeHtml } from '../utils/format';
import { config } from '../config';

export async function handleToken(ctx: Context) {
  const text = (ctx.message as any)?.text || '';
  const address = text.replace(/^\/token\s*/, '').trim();

  if (!address || !address.startsWith('0x')) {
    await ctx.reply('Usage: /token <address>\nExample: /token 0x1234...');
    return;
  }

  await ctx.reply('⏳ Fetching token info...');

  const token = await getToken(address.toLowerCase());

  if (!token) {
    await ctx.reply(`Token not found: ${address}`);
    return;
  }

  const chainName = config.chainNames[token.chainId] || `Chain ${token.chainId}`;
  const name = escapeHtml(token.name || 'Unknown');
  const symbol = escapeHtml(token.symbol || '???');

  const message = `
🪙 <b>${name}</b> ($${symbol})
━━━━━━━━━━━━━━━━━━

📍 <b>Address:</b> <code>${token.address}</code>
⛓ <b>Chain:</b> ${chainName}
💰 <b>Price:</b> ${formatUsd(token.price)}
📊 <b>Market Cap:</b> ${formatUsd(token.marketCap)}
📈 <b>Volume (24h):</b> ${formatUsd(token.volumeUsd)}
👥 <b>Holders:</b> ${token.holderCount?.toLocaleString() || 'N/A'}
${token.pool ? `💧 <b>Liquidity:</b> ${formatUsd(token.pool.dollarLiquidity)}` : ''}
📅 <b>Created:</b> ${token.createdAt ? formatTimestamp(token.createdAt) : 'N/A'}

🔗 <a href="${addressLink(token.address, token.chainId)}">Explorer</a> | <a href="https://app.doppler.lol/token/${token.address}">Doppler</a>
`.trim();

  await ctx.reply(message, { parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
}

export async function handlePrice(ctx: Context) {
  const text = (ctx.message as any)?.text || '';
  const address = text.replace(/^\/price\s*/, '').trim();

  if (!address || !address.startsWith('0x')) {
    await ctx.reply('Usage: /price <address>\nExample: /price 0x1234...');
    return;
  }

  const token = await getToken(address.toLowerCase());

  if (!token) {
    await ctx.reply(`Token not found: ${address}`);
    return;
  }

  const name = escapeHtml(token.name || 'Unknown');
  const symbol = escapeHtml(token.symbol || '???');

  const message = `💰 <b>${name}</b> ($${symbol})\nPrice: <b>${formatUsd(token.price)}</b>\nMarket Cap: ${formatUsd(token.marketCap)}`;

  await ctx.reply(message, { parse_mode: 'HTML' });
}
