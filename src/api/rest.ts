import axios from 'axios';
import { config } from '../config';

export interface SearchResult {
  address: string;
  name: string;
  symbol: string;
  imageUri?: string;
  chainId: number;
  price?: string;
  volumeUsd?: string;
  marketCap?: string;
}

/**
 * Search for tokens by name, symbol, or address
 */
export async function searchTokens(query: string): Promise<SearchResult[]> {
  try {
    const response = await axios.get(`${config.restUrl}/search/${encodeURIComponent(query)}`);
    return response.data || [];
  } catch (error) {
    console.error('Error searching tokens:', error);
    return [];
  }
}
