import { formatWeiToEth, normalizeEvmAddress, sanitizeDisplayText, sanitizeNftImageUrl } from "./validation.js";

export const SHAPE_CRAFT_KEY_CONTRACT = "0x05aa491820662b131d285757e5da4b74bd0f0e5f";
export const AWAKEN_EYE_CONTRACT = "0xf3851e1b7824bd920350e6fe9b890bb76d01c9f7";
export const SSG_CONTRACT = "0xb96f9c2345395aa7b1a3f3984e398436457e5561";

const ALCHEMY_TIMEOUT_MS = 8_000;
const BALANCE_CACHE_TTL_MS = 30_000;
const NFT_CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 1_000;

const balanceCache = new Map();
const nftCache = new Map();

function getAlchemyApiKey() {
  const apiKey = process.env.ALCHEMY_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Alchemy API key is not configured");
  }
  return apiKey;
}

function getCached(cache, key, nowMs = Date.now()) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= nowMs) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(cache, key, value, ttlMs, nowMs = Date.now()) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    for (const [k, v] of cache) {
      if (v.expiresAt <= nowMs) cache.delete(k);
    }
    if (cache.size >= MAX_CACHE_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
  }
  cache.set(key, { value, expiresAt: nowMs + ttlMs });
}

export async function fetchEthBalance(walletAddress) {
  const normalized = normalizeEvmAddress(walletAddress);
  if (!normalized) {
    throw new Error("Invalid wallet address");
  }

  const cached = getCached(balanceCache, normalized);
  if (cached !== null) {
    return cached;
  }

  const apiKey = getAlchemyApiKey();
  const response = await fetch(`https://shape-mainnet.g.alchemy.com/v2/${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_getBalance",
      params: [normalized, "latest"],
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(ALCHEMY_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Alchemy RPC error (${response.status})`);
  }

  const payload = await response.json();
  if (payload?.error || typeof payload?.result !== "string" || !/^0x[0-9a-fA-F]+$/.test(payload.result)) {
    throw new Error("Invalid RPC balance response");
  }

  const formatted = formatWeiToEth(payload.result, 4);
  setCached(balanceCache, normalized, formatted, BALANCE_CACHE_TTL_MS);
  return formatted;
}

export async function fetchWalletNfts(walletAddress) {
  const normalized = normalizeEvmAddress(walletAddress);
  if (!normalized) {
    throw new Error("Invalid wallet address");
  }

  const cached = getCached(nftCache, normalized);
  if (cached !== null) {
    return cached;
  }

  const apiKey = getAlchemyApiKey();
  const params = new URLSearchParams({
    owner: normalized,
    withMetadata: "true",
    pageSize: "100",
  });

  const response = await fetch(
    `https://shape-mainnet.g.alchemy.com/nft/v2/${encodeURIComponent(apiKey)}/getNFTs?${params.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(ALCHEMY_TIMEOUT_MS),
    },
  );

  if (!response.ok) {
    throw new Error(`Alchemy NFT API error (${response.status})`);
  }

  const payload = await response.json();
  const ownedNfts = Array.isArray(payload?.ownedNfts) ? payload.ownedNfts : [];

  let isShapeCraftKeyHolder = false;
  let isAwakenEyeHolder = false;
  let isSSGHolder = false;

  const formattedNfts = ownedNfts.map((nft) => {
    const contractAddress = normalizeEvmAddress(nft?.contract?.address) || "";
    if (contractAddress === SHAPE_CRAFT_KEY_CONTRACT) isShapeCraftKeyHolder = true;
    if (contractAddress === AWAKEN_EYE_CONTRACT) isAwakenEyeHolder = true;
    if (contractAddress === SSG_CONTRACT) isSSGHolder = true;

    const rawImage = nft?.metadata?.image || nft?.metadata?.image_url || nft?.media?.[0]?.gateway || null;

    return {
      contractAddress,
      tokenId: typeof nft?.id?.tokenId === "string" ? nft.id.tokenId : "",
      title: sanitizeDisplayText(nft?.title, 120) || "Untitled NFT",
      description: sanitizeDisplayText(nft?.description, 240) || "",
      tokenType: sanitizeDisplayText(nft?.id?.tokenMetadata?.tokenType, 16) || "",
      image: sanitizeNftImageUrl(rawImage),
      collectionName: sanitizeDisplayText(nft?.contractMetadata?.name || nft?.contract?.name, 120) || "",
    };
  });

  const result = {
    totalCount: Number.isInteger(payload?.totalCount) ? payload.totalCount : formattedNfts.length,
    nfts: formattedNfts,
    isShapeCraftKeyHolder,
    isAwakenEyeHolder,
    isSSGHolder,
  };

  setCached(nftCache, normalized, result, NFT_CACHE_TTL_MS);
  return result;
}
