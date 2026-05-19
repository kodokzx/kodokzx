import { Context } from 'telegraf';
import { searchTokens } from '../api/rest';
import { formatUsd, shortenAddress, escapeHtml } from '../utils/format';

export async function handleSearch(ctx: Context) {
  const text = (ctx.message as any)?.text || '';
  const query = text.replace(/^\/search\s*/, '').trim();

  if (!query) {
    await ctx.reply('Usage: /search <name, symbol, or address>\nExample: /search DEGEN');
    return;
  }

  await ctx.reply('🔍 Searching...');

  const results = await searchTokens(query);

  if (!results || results.length === 0) {
    await ctx.reply(`No tokens found for "${query}"`);
    return;
  }

  const lines = results.slice(0, 10).map((token, i) => {
    const name = escapeHtml(token.name || 'Unknown');
    const symbol = escapeHtml(token.symbol || '???');
    const addr = shortenAddress(token.address);
    const price = token.price ? formatUsd(token.price) : 'N/A';
    const vol = token.volumeUsd ? formatUsd(token.volumeUsd) : 'N/A';

    return `${i + 1}. <b>${name}</b> ($${symbol})\n   📍 <code>${token.address}</code>\n   💰 Price: ${price} | Vol: ${vol}`;
  });

  const message = `🔍 <b>Search results for "${escapeHtml(query)}"</b>\n\n${lines.join('\n\n')}`;

  await ctx.reply(message, { parse_mode: 'HTML' });
}
