import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const avatarCache = new Map();

/**
 * Generates an SSR-safe, deterministic 8x8 symmetric SVG data URI avatar
 * for a wallet address or player hash (no DOM canvas needed).
 */
export function generateAvatar(seedInput) {
  const key = typeof seedInput === "string" && seedInput.trim() ? seedInput.trim().toLowerCase() : "default";
  if (avatarCache.has(key)) {
    return avatarCache.get(key);
  }

  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const nextRand = () => {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    return (hash >>> 0) / 4294967296;
  };

  const hue = Math.floor(nextRand() * 360);
  const fg = `hsl(${hue},75%,60%)`;
  const bg = `hsl(${(hue + 180) % 360},35%,14%)`;

  const rects = [`<rect width="8" height="8" fill="${bg}"/>`];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 4; x++) {
      if (nextRand() > 0.45) {
        rects.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${fg}"/>`);
        rects.push(`<rect x="${7 - x}" y="${y}" width="1" height="1" fill="${fg}"/>`);
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" shape-rendering="crispEdges">${rects.join("")}</svg>`;
  const dataUri = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

  if (avatarCache.size > 500) {
    avatarCache.clear();
  }
  avatarCache.set(key, dataUri);
  return dataUri;
}
