import { GraphQLClient, gql } from 'graphql-request';
import { config } from '../config';

// Create client with timeout
const client = new GraphQLClient(config.graphqlUrl, {
  timeout: 15000, // 15 second timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// ==================== QUERIES ====================

const GET_POOLS = gql`
  query GetPools($chainId: Int!, $limit: Int!, $orderBy: String!) {
    pools(
      where: { chainId: $chainId }
      orderBy: $orderBy
      orderDirection: "desc"
      limit: $limit
    ) {
      id
      address
      chainId
      dollarLiquidity
      volumeUsd
      token {
        address
        name
        symbol
        imageUri
      }
      createdAt
    }
  }
`;

const GET_POOL = gql`
  query GetPool($address: String!) {
    pool(id: $address) {
      id
      address
      chainId
      dollarLiquidity
      volumeUsd
      price
      token {
        address
        name
        symbol
        imageUri
        holderCount
      }
      createdAt
    }
  }
`;

const GET_TOKEN = gql`
  query GetToken($address: String!) {
    token(id: $address) {
      address
      name
      symbol
      imageUri
      volumeUsd
      holderCount
      price
      marketCap
      chainId
      pool {
        address
        dollarLiquidity
      }
      createdAt
    }
  }
`;

const GET_SWAPS = gql`
  query GetSwaps($pool: String!, $limit: Int!) {
    swaps(
      where: { pool: $pool }
      orderBy: "timestamp"
      orderDirection: "desc"
      limit: $limit
    ) {
      id
      txHash
      timestamp
      type
      amountIn
      amountOut
      usdPrice
      sender
    }
  }
`;

const GET_RECENT_TOKENS = gql`
  query GetRecentTokens($chainId: Int!, $limit: Int!) {
    tokens(
      where: { chainId: $chainId }
      orderBy: "createdAt"
      orderDirection: "desc"
      limit: $limit
    ) {
      address
      name
      symbol
      imageUri
      volumeUsd
      holderCount
      price
      marketCap
      chainId
      createdAt
    }
  }
`;

const GET_RECENT_SWAPS_ALL = gql`
  query GetRecentSwapsAll($chainId: Int!, $limit: Int!) {
    swaps(
      where: { chainId: $chainId }
      orderBy: "timestamp"
      orderDirection: "desc"
      limit: $limit
    ) {
      id
      txHash
      timestamp
      type
      amountIn
      amountOut
      usdPrice
      sender
      pool {
        address
        token {
          name
          symbol
        }
      }
    }
  }
`;

// ==================== INTERFACES ====================

export interface Pool {
  id: string;
  address: string;
  chainId: number;
  dollarLiquidity: string;
  volumeUsd: string;
  price?: string;
  token: {
    address: string;
    name: string;
    symbol: string;
    imageUri?: string;
    holderCount?: number;
  };
  createdAt: string;
}

export interface Token {
  address: string;
  name: string;
  symbol: string;
  imageUri?: string;
  volumeUsd: string;
  holderCount: number;
  price: string;
  marketCap: string;
  chainId: number;
  pool?: {
    address: string;
    dollarLiquidity: string;
  };
  createdAt: string;
}

export interface Swap {
  id: string;
  txHash: string;
  timestamp: string;
  type: string;
  amountIn: string;
  amountOut: string;
  usdPrice: string;
  sender: string;
  pool?: {
    address: string;
    token: {
      name: string;
      symbol: string;
    };
  };
}

// ==================== API FUNCTIONS ====================

export async function getPools(
  chainId: number = config.chainId,
  limit: number = 10,
  orderBy: string = 'dollarLiquidity'
): Promise<Pool[]> {
  try {
    const data = await client.request<{ pools: Pool[] }>(GET_POOLS, {
      chainId,
      limit,
      orderBy,
    });
    return data.pools || [];
  } catch (error: any) {
    logApiError('getPools', error);
    return [];
  }
}

export async function getPool(address: string): Promise<Pool | null> {
  try {
    const data = await client.request<{ pool: Pool }>(GET_POOL, { address });
    return data.pool || null;
  } catch (error: any) {
    logApiError('getPool', error);
    return null;
  }
}

export async function getToken(address: string): Promise<Token | null> {
  try {
    const data = await client.request<{ token: Token }>(GET_TOKEN, { address });
    return data.token || null;
  } catch (error: any) {
    logApiError('getToken', error);
    return null;
  }
}

export async function getSwaps(pool: string, limit: number = 10): Promise<Swap[]> {
  try {
    const data = await client.request<{ swaps: Swap[] }>(GET_SWAPS, { pool, limit });
    return data.swaps || [];
  } catch (error: any) {
    logApiError('getSwaps', error);
    return [];
  }
}

export async function getRecentTokens(
  chainId: number = config.chainId,
  limit: number = 10
): Promise<Token[]> {
  try {
    const data = await client.request<{ tokens: Token[] }>(GET_RECENT_TOKENS, {
      chainId,
      limit,
    });
    return data.tokens || [];
  } catch (error: any) {
    logApiError('getRecentTokens', error);
    return [];
  }
}

export async function getRecentSwapsAll(
  chainId: number = config.chainId,
  limit: number = 50
): Promise<Swap[]> {
  try {
    const data = await client.request<{ swaps: Swap[] }>(GET_RECENT_SWAPS_ALL, {
      chainId,
      limit,
    });
    return data.swaps || [];
  } catch (error: any) {
    logApiError('getRecentSwapsAll', error);
    return [];
  }
}

/**
 * Health check - verify the GraphQL API is reachable
 * Tries an introspection query to confirm connectivity
 */
export async function checkApiHealth(): Promise<boolean> {
  const HEALTH_QUERY = gql`
    query HealthCheck {
      __typename
    }
  `;

  try {
    await client.request(HEALTH_QUERY);
    return true;
  } catch (error: any) {
    // If we get a GraphQL error (not network error), API is still reachable
    if (error?.response?.errors) {
      return true;
    }
    // Network-level error
    const msg = error?.message || String(error);
    if (msg.includes('ENOTFOUND')) {
      console.error(`❌ DNS lookup failed for API URL. Domain does not exist.`);
      console.error(`   Current URL: ${config.graphqlUrl}`);
    } else if (msg.includes('ECONNREFUSED')) {
      console.error(`❌ Connection refused to API URL.`);
    } else if (msg.includes('ETIMEDOUT') || msg.includes('timeout')) {
      console.error(`❌ Connection timed out to API URL.`);
    } else {
      console.error(`❌ API health check failed: ${msg}`);
    }
    return false;
  }
}

/**
 * Helper to log API errors concisely (not full stack trace)
 */
function logApiError(context: string, error: any) {
  const msg = error?.message || String(error);
  // Only log concise message, not full stack trace
  if (msg.includes('ENOTFOUND') || msg.includes('ECONNREFUSED') || msg.includes('ETIMEDOUT')) {
    // Network error — already known, don't spam
    return;
  }
  // GraphQL error — log it
  if (error?.response?.errors) {
    const gqlErrors = error.response.errors.map((e: any) => e.message).join(', ');
    console.error(`[${context}] GraphQL error: ${gqlErrors}`);
  } else {
    console.error(`[${context}] Error: ${msg}`);
  }
}
