export const EVM_ADDRESS_REGEX = /^0x[a-fA-F0-9]{40}$/;

export const IPFS_GATEWAYS = ["https://ipfs.io/ipfs/", "https://gateway.ipfs.io/ipfs/", "https://cf-ipfs.com/ipfs/"];

const ALLOWED_NFT_IMAGE_HOSTS = new Set(["ipfs.io", "gateway.ipfs.io", "cf-ipfs.com", "arweave.net", "pbs.twimg.com"]);

const IPFS_PATH_REGEX = /^[a-zA-Z0-9._\-/]+$/;
const ARWEAVE_PATH_REGEX = /^[a-zA-Z0-9_\-/]+$/;

function stripUnsafeTextChars(value) {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const isControl = code <= 0x1f || (code >= 0x7f && code <= 0x9f);
    const isBidi =
      code === 0x200e || code === 0x200f || (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
    if (!isControl && !isBidi) {
      out += value[i];
    }
  }
  return out;
}

export const MAX_GAME_GOLD = 5_000_000;
export const MAX_GAME_KILLS = 250_000;
export const MAX_GAME_WAVE = 100;
export const MAX_GAME_TIME_MS = 24 * 60 * 60 * 1000; // 24 hours
export const CLOCK_SKEW_TOLERANCE_MS = 15_000;

export function isValidEvmAddress(address) {
  return typeof address === "string" && EVM_ADDRESS_REGEX.test(address.trim());
}

export function normalizeEvmAddress(address) {
  if (!isValidEvmAddress(address)) return null;
  return address.trim().toLowerCase();
}

export function maskWalletAddress(address) {
  if (typeof address !== "string") return "";
  const trimmed = address.trim();
  if (!EVM_ADDRESS_REGEX.test(trimmed)) return "";
  return `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`;
}

export function sanitizeDisplayText(value, maxLength = 64) {
  if (typeof value !== "string") return null;
  const cleaned = stripUnsafeTextChars(value).trim();
  if (!cleaned) return null;
  return cleaned.slice(0, maxLength);
}

export function sanitizeUsername(value) {
  const cleaned = sanitizeDisplayText(value, 40);
  if (!cleaned) return null;
  return cleaned.replace(/^@+/, "").trim() || null;
}

export function sanitizeAvatarUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password || parsed.port) return null;
    if (parsed.hostname !== "pbs.twimg.com") return null;
    if (!parsed.pathname.startsWith("/profile_images/")) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeNftImageUrl(rawUrl) {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1024) return null;

  if (trimmed.startsWith("ipfs://")) {
    const rest = trimmed.slice("ipfs://".length).replace(/^ipfs\//, "");
    if (!rest || rest.includes("..") || !IPFS_PATH_REGEX.test(rest)) return null;
    return `${IPFS_GATEWAYS[0]}${rest}`;
  }

  if (trimmed.startsWith("ar://")) {
    const rest = trimmed.slice("ar://".length);
    if (!rest || rest.includes("..") || !ARWEAVE_PATH_REGEX.test(rest)) return null;
    return `https://arweave.net/${rest}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password || parsed.port) return null;
    if (!ALLOWED_NFT_IMAGE_HOSTS.has(parsed.hostname)) return null;

    if (
      (parsed.hostname === "ipfs.io" || parsed.hostname === "gateway.ipfs.io" || parsed.hostname === "cf-ipfs.com") &&
      !parsed.pathname.startsWith("/ipfs/")
    ) {
      return null;
    }

    if (parsed.hostname === "pbs.twimg.com" && !parsed.pathname.startsWith("/profile_images/")) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

export function getNextIpfsGatewayUrl(currentUrl) {
  if (typeof currentUrl !== "string") return null;
  const gatewayIndex = IPFS_GATEWAYS.findIndex((gw) => currentUrl.startsWith(gw));
  if (gatewayIndex === -1) return null;
  const path = currentUrl.slice(IPFS_GATEWAYS[gatewayIndex].length);
  if (!path || path.includes("..") || !IPFS_PATH_REGEX.test(path)) return null;
  const nextGateway = IPFS_GATEWAYS[(gatewayIndex + 1) % IPFS_GATEWAYS.length];
  return `${nextGateway}${path}`;
}

export function formatTokenId(tokenId) {
  if (tokenId === null || tokenId === undefined) return "#?";
  try {
    const raw = String(tokenId).trim();
    if (!raw) return "#?";
    const value = BigInt(raw);
    if (value < 0n) return "#?";
    return `#${value.toString(10)}`;
  } catch {
    return "#?";
  }
}

export function parseTokenIdDecimal(tokenId) {
  if (tokenId === null || tokenId === undefined) return null;
  try {
    const raw = String(tokenId).trim();
    if (!raw) return null;
    const value = BigInt(raw);
    if (value < 0n) return null;
    return value.toString(10);
  } catch {
    return null;
  }
}

export function formatWeiToEth(weiHexOrDecimal, decimals = 4) {
  const wei = BigInt(weiHexOrDecimal);
  if (wei < 0n) {
    throw new Error("Negative wei balance");
  }
  const scale = 10n ** BigInt(18 - decimals);
  const rounded = (wei + scale / 2n) / scale;
  const factor = 10n ** BigInt(decimals);
  const whole = rounded / factor;
  const frac = (rounded % factor).toString().padStart(decimals, "0");
  return `${whole}.${frac}`;
}

export function validateGameOverPayload(body, options = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, error: "Invalid request payload" };
  }

  const gold = Number(body.gold);
  const kills = Number(body.kills);
  const waveNumber = Number(body.waveNumber);
  const timeAliveMS = Number(body.timeAliveMS);

  if (!Number.isInteger(gold) || gold < 0 || gold > MAX_GAME_GOLD) {
    return { ok: false, error: "Invalid gold value" };
  }
  if (!Number.isInteger(kills) || kills < 0 || kills > MAX_GAME_KILLS) {
    return { ok: false, error: "Invalid kills value" };
  }
  if (!Number.isInteger(waveNumber) || waveNumber < 1 || waveNumber > MAX_GAME_WAVE) {
    return { ok: false, error: "Invalid wave number" };
  }
  if (!Number.isInteger(timeAliveMS) || timeAliveMS < 0 || timeAliveMS > MAX_GAME_TIME_MS) {
    return { ok: false, error: "Invalid survival duration" };
  }

  if ((kills > 0 || gold > 0) && timeAliveMS < 1000) {
    return { ok: false, error: "Survival duration too short for reported score" };
  }

  const seconds = timeAliveMS / 1000;
  const maxPlausibleKills = Math.max(25, Math.ceil(seconds * 25));
  if (kills > maxPlausibleKills) {
    return { ok: false, error: "Kill count exceeds plausible rate" };
  }

  const maxPlausibleGold = Math.max(500, Math.ceil(seconds * 1500));
  if (gold > maxPlausibleGold) {
    return { ok: false, error: "Gold exceeds plausible rate" };
  }

  const maxPlausibleWave = Math.max(2, Math.floor(seconds / 20) + 2);
  if (waveNumber > maxPlausibleWave) {
    return { ok: false, error: "Wave number exceeds plausible progression" };
  }

  if (typeof options.sessionStartedAt === "number") {
    const nowMs = typeof options.nowMs === "number" ? options.nowMs : Date.now();
    const serverElapsedMs = Math.max(0, nowMs - options.sessionStartedAt);
    if (timeAliveMS > serverElapsedMs + CLOCK_SKEW_TOLERANCE_MS) {
      return { ok: false, error: "Reported survival time exceeds session duration" };
    }
  }

  return {
    ok: true,
    value: {
      gold,
      kills,
      waveNumber,
      timeAliveMS,
      timeAlive: seconds.toFixed(3),
    },
  };
}
