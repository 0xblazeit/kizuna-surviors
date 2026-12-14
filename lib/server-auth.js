import crypto from "node:crypto";
import { importSPKI, jwtVerify } from "jose";
import { isValidEvmAddress, normalizeEvmAddress, sanitizeAvatarUrl, sanitizeUsername } from "./validation.js";

const PRIVY_API_URL = (process.env.PRIVY_API_URL || "https://auth.privy.io").replace(/\/+$/, "");
const PRIVY_TIMEOUT_MS = 8_000;

let cachedVerificationKey = null;

function getPrivyCredentials() {
  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID?.trim();
  const appSecret = process.env.PRIVY_APP_SECRET?.trim();

  if (!appId || !appSecret) {
    throw new Error("Privy server credentials are not configured");
  }

  return { appId, appSecret };
}

function getPrivyAuthHeaders(appId, appSecret) {
  const encoded = Buffer.from(`${appId}:${appSecret}`).toString("base64");
  return {
    Accept: "application/json",
    Authorization: `Basic ${encoded}`,
    "privy-app-id": appId,
  };
}

async function getPrivyVerificationKey(appId, appSecret) {
  if (cachedVerificationKey && cachedVerificationKey.appId === appId) {
    return cachedVerificationKey.key;
  }

  const response = await fetch(`${PRIVY_API_URL}/api/v1/apps/${encodeURIComponent(appId)}`, {
    method: "GET",
    headers: getPrivyAuthHeaders(appId, appSecret),
    cache: "no-store",
    signal: AbortSignal.timeout(PRIVY_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error("Failed to fetch Privy verification key");
  }

  const settings = await response.json();
  const pem = settings?.verification_key || settings?.verificationKey;
  if (typeof pem !== "string" || !pem.includes("BEGIN PUBLIC KEY")) {
    throw new Error("Invalid Privy verification key format");
  }

  const key = await importSPKI(pem, "ES256");
  cachedVerificationKey = { appId, key };
  return key;
}

async function fetchPrivyUserById(userId, appId, appSecret) {
  const response = await fetch(`${PRIVY_API_URL}/api/v1/users/${encodeURIComponent(userId)}`, {
    method: "GET",
    headers: getPrivyAuthHeaders(appId, appSecret),
    cache: "no-store",
    signal: AbortSignal.timeout(PRIVY_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error("Failed to load Privy user");
  }

  return response.json();
}

export function extractBearerToken(request) {
  const header = request?.headers?.get?.("authorization");
  if (typeof header !== "string") return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  if (!match) return null;
  const token = match[1];
  if (!token || token.length > 4096) return null;
  return token;
}

export function resolvePrivyIdentity(privyUser) {
  if (!privyUser || typeof privyUser !== "object") {
    return { walletAddress: null, username: null, profileImage: null, accountKey: null };
  }

  const linkedAccounts = Array.isArray(privyUser.linkedAccounts)
    ? privyUser.linkedAccounts
    : Array.isArray(privyUser.linked_accounts)
      ? privyUser.linked_accounts
      : [];

  let walletAddress = null;
  if (isValidEvmAddress(privyUser.wallet?.address)) {
    walletAddress = normalizeEvmAddress(privyUser.wallet.address);
  } else {
    const linkedWallet = linkedAccounts.find(
      (account) => account?.type === "wallet" && isValidEvmAddress(account?.address),
    );
    if (linkedWallet) {
      walletAddress = normalizeEvmAddress(linkedWallet.address);
    }
  }

  const linkedTwitter = linkedAccounts.find((account) => account?.type === "twitter_oauth");
  const rawUsername = privyUser.twitter?.username ?? linkedTwitter?.username;
  const rawProfilePicture =
    privyUser.twitter?.profilePictureUrl ?? linkedTwitter?.profile_picture_url ?? linkedTwitter?.profilePictureUrl;

  const username = sanitizeUsername(rawUsername);
  const profileImage = sanitizeAvatarUrl(rawProfilePicture);
  const accountKey = username || walletAddress;

  return {
    walletAddress,
    username,
    profileImage,
    accountKey,
  };
}

export async function verifyAccessToken(accessToken) {
  if (typeof accessToken !== "string" || !accessToken.trim() || accessToken.length > 4096) {
    return { ok: false, status: 401, error: "Authentication required" };
  }

  try {
    const { appId, appSecret } = getPrivyCredentials();
    const key = await getPrivyVerificationKey(appId, appSecret);
    const { payload } = await jwtVerify(accessToken.trim(), key, {
      typ: "JWT",
      algorithms: ["ES256"],
      issuer: "privy.io",
      audience: appId,
    });

    const userId = typeof payload?.sub === "string" && payload.sub.trim() ? payload.sub.trim() : null;
    if (!userId) {
      return { ok: false, status: 401, error: "Invalid authentication token" };
    }

    const user = await fetchPrivyUserById(userId, appId, appSecret);
    const identity = resolvePrivyIdentity(user);

    return {
      ok: true,
      userId,
      identity,
      user,
    };
  } catch {
    return { ok: false, status: 401, error: "Authentication failed" };
  }
}

export async function authenticateRequest(request) {
  const token = extractBearerToken(request);
  if (!token) {
    return { ok: false, status: 401, error: "Authorization token required" };
  }
  return verifyAccessToken(token);
}

function getSessionSecret(explicitSecret) {
  const secret = explicitSecret || process.env.GAME_SESSION_SECRET || process.env.PRIVY_APP_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("Game session signing secret is not configured");
  }
  return crypto.createHash("sha256").update(`shapecraft-session:${secret}`).digest();
}

export function createGameSessionToken({ userId, nowMs = Date.now(), secret } = {}) {
  if (typeof userId !== "string" || !userId.trim()) {
    throw new Error("userId is required");
  }
  const key = getSessionSecret(secret);
  const runId = crypto.randomBytes(16).toString("hex");
  const startedAt = Math.floor(nowMs);
  const payload = Buffer.from(JSON.stringify({ u: userId, r: runId, t: startedAt })).toString("base64url");
  const signature = crypto.createHmac("sha256", key).update(payload).digest("base64url");
  return {
    runId,
    startedAt,
    token: `${payload}.${signature}`,
  };
}

export function verifyGameSessionToken(
  token,
  expectedUserId,
  { nowMs = Date.now(), maxAgeMs = 6 * 60 * 60 * 1000, secret } = {},
) {
  if (typeof token !== "string" || token.length > 1024) {
    return { ok: false, error: "Missing or malformed session token" };
  }
  const parts = token.split(".");
  if (parts.length !== 2) {
    return { ok: false, error: "Malformed session token" };
  }

  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) {
    return { ok: false, error: "Malformed session token" };
  }

  try {
    const key = getSessionSecret(secret);
    const expectedSig = crypto.createHmac("sha256", key).update(payloadB64).digest();
    const providedSig = Buffer.from(signatureB64, "base64url");

    if (expectedSig.length !== providedSig.length || !crypto.timingSafeEqual(expectedSig, providedSig)) {
      return { ok: false, error: "Invalid session signature" };
    }

    const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
    if (!decoded || typeof decoded.u !== "string" || typeof decoded.r !== "string" || !Number.isInteger(decoded.t)) {
      return { ok: false, error: "Invalid session payload" };
    }

    if (decoded.u !== expectedUserId) {
      return { ok: false, error: "Session user mismatch" };
    }

    if (decoded.t > nowMs + 5_000) {
      return { ok: false, error: "Session timestamp is in the future" };
    }

    if (nowMs - decoded.t > maxAgeMs) {
      return { ok: false, error: "Game session expired" };
    }

    return {
      ok: true,
      runId: decoded.r,
      startedAt: decoded.t,
    };
  } catch {
    return { ok: false, error: "Invalid session token" };
  }
}

export function createReplayGuard({ ttlMs = 6 * 60 * 60 * 1000, maxEntries = 10_000 } = {}) {
  const seen = new Map();

  function prune(nowMs) {
    for (const [id, expiresAt] of seen) {
      if (expiresAt <= nowMs) {
        seen.delete(id);
      }
    }
    while (seen.size >= maxEntries) {
      const oldestKey = seen.keys().next().value;
      if (oldestKey === undefined) break;
      seen.delete(oldestKey);
    }
  }

  return {
    consume(runId, nowMs = Date.now()) {
      if (typeof runId !== "string" || !runId) return false;
      prune(nowMs);
      if (seen.has(runId)) return false;
      seen.set(runId, nowMs + ttlMs);
      return true;
    },
  };
}

export function createRateLimiter({ windowMs = 60_000, maxRequests = 30, maxKeys = 5_000 } = {}) {
  const buckets = new Map();

  function prune(nowMs) {
    if (buckets.size < maxKeys) return;
    for (const [key, timestamps] of buckets) {
      const recent = timestamps.filter((ts) => nowMs - ts < windowMs);
      if (recent.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, recent);
      }
    }
    while (buckets.size >= maxKeys) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey === undefined) break;
      buckets.delete(oldestKey);
    }
  }

  return {
    check(key, nowMs = Date.now()) {
      if (!key) return { allowed: true, retryAfterSec: 0 };
      prune(nowMs);

      const existing = buckets.get(key) || [];
      const recent = existing.filter((ts) => nowMs - ts < windowMs);

      if (recent.length >= maxRequests) {
        const oldestInWindow = recent[0];
        const retryAfterSec = Math.max(1, Math.ceil((windowMs - (nowMs - oldestInWindow)) / 1000));
        buckets.set(key, recent);
        return { allowed: false, retryAfterSec };
      }

      recent.push(nowMs);
      buckets.set(key, recent);
      return { allowed: true, retryAfterSec: 0 };
    },
  };
}

export function hashPlayerKey(value) {
  if (typeof value !== "string" || !value) return "anon";
  return crypto.createHash("sha256").update(value.toLowerCase()).digest("hex").slice(0, 12);
}

export const gameRunReplayGuard = createReplayGuard();
export const gameSessionLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 15 });
export const gameOverLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 10 });
export const alchemyLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 30 });
export const authActionLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 12 });
