import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatTokenId,
  formatWeiToEth,
  getNextIpfsGatewayUrl,
  isValidEvmAddress,
  maskWalletAddress,
  normalizeEvmAddress,
  parseTokenIdDecimal,
  sanitizeAvatarUrl,
  sanitizeNftImageUrl,
  sanitizeUsername,
  validateGameOverPayload,
} from "../lib/validation.js";

describe("EVM address & identity helpers", () => {
  const validAddr = "0xAbCdEf0123456789aBcDeF0123456789AbCdEf01";

  it("validates and normalizes EVM addresses strictly", () => {
    assert.equal(isValidEvmAddress(validAddr), true);
    assert.equal(normalizeEvmAddress(` ${validAddr} `), validAddr.toLowerCase());
    assert.equal(isValidEvmAddress("0x1234"), false);
    assert.equal(isValidEvmAddress("0xGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG"), false);
    assert.equal(isValidEvmAddress(null), false);
  });

  it("masks wallet addresses for public displays", () => {
    assert.equal(maskWalletAddress(validAddr), "0xAbCd...Ef01");
    assert.equal(maskWalletAddress("not-an-address"), "");
  });

  it("strips control/BiDi characters and leading @ from usernames", () => {
    assert.equal(sanitizeUsername("  @@warrior\u202E_01  "), "warrior_01");
    assert.equal(sanitizeUsername("   "), null);
  });
});

describe("URL sanitization", () => {
  it("allows only verified https pbs.twimg.com profile_images avatars", () => {
    const good = "https://pbs.twimg.com/profile_images/12345/avatar_normal.jpg";
    assert.equal(sanitizeAvatarUrl(good), good);
    assert.equal(sanitizeAvatarUrl("http://pbs.twimg.com/profile_images/123.jpg"), null);
    assert.equal(sanitizeAvatarUrl("https://evil.example/profile_images/123.jpg"), null);
    assert.equal(sanitizeAvatarUrl("https://pbs.twimg.com/other/123.jpg"), null);
    assert.equal(sanitizeAvatarUrl("javascript:alert(1)"), null);
    assert.equal(sanitizeAvatarUrl("https://user:pass@pbs.twimg.com/profile_images/123.jpg"), null);
  });

  it("normalizes IPFS and Arweave NFT image URLs and rejects untrusted hosts", () => {
    assert.equal(sanitizeNftImageUrl("ipfs://QmHash123/image.png"), "https://ipfs.io/ipfs/QmHash123/image.png");
    assert.equal(sanitizeNftImageUrl("ipfs://ipfs/QmHash123/image.png"), "https://ipfs.io/ipfs/QmHash123/image.png");
    assert.equal(sanitizeNftImageUrl("ar://txid12345"), "https://arweave.net/txid12345");
    assert.equal(sanitizeNftImageUrl("ipfs://../secret"), null);
    assert.equal(sanitizeNftImageUrl("https://tracker.attacker.io/pixel.png"), null);
    assert.equal(sanitizeNftImageUrl("data:image/svg+xml,<svg/>"), null);
  });

  it("rotates IPFS gateways cleanly", () => {
    const next = getNextIpfsGatewayUrl("https://ipfs.io/ipfs/QmTest/1.png");
    assert.equal(next, "https://gateway.ipfs.io/ipfs/QmTest/1.png");
    const next2 = getNextIpfsGatewayUrl(next);
    assert.equal(next2, "https://cf-ipfs.com/ipfs/QmTest/1.png");
    assert.equal(getNextIpfsGatewayUrl("https://arweave.net/abc"), null);
  });
});

describe("Numeric & BigInt helpers", () => {
  it("formats arbitrary-precision hex and decimal token IDs safely", () => {
    assert.equal(formatTokenId("0x000000000000000000000000000000000000000000000000000000000000002a"), "#42");
    assert.equal(parseTokenIdDecimal("0xffffffffffffffffffffffffffffffff"), "340282366920938463463374607431768211455");
    assert.equal(formatTokenId("not-a-number"), "#?");
  });

  it("converts wei hex strings accurately to ETH strings", () => {
    assert.equal(formatWeiToEth("0x0"), "0.0000");
    assert.equal(formatWeiToEth("0xde0b6b3a7640000"), "1.0000"); // 1e18
    assert.equal(formatWeiToEth("0x1bc16d674ec80000"), "2.0000"); // 2e18
  });
});

describe("validateGameOverPayload", () => {
  it("accepts a plausible run within server session duration", () => {
    const start = 1_700_000_000_000;
    const now = start + 120_000; // 2 minutes
    const res = validateGameOverPayload(
      {
        gold: 1200,
        kills: 85,
        waveNumber: 3,
        timeAliveMS: 118_500,
      },
      { sessionStartedAt: start, nowMs: now },
    );
    assert.equal(res.ok, true);
    assert.equal(res.value.timeAlive, "118.500");
  });

  it("rejects negative, NaN, out-of-range, and spoofed durations", () => {
    assert.equal(validateGameOverPayload({ gold: -1, kills: 0, waveNumber: 1, timeAliveMS: 5000 }).ok, false);
    assert.equal(validateGameOverPayload({ gold: 999_999_999, kills: 10, waveNumber: 1, timeAliveMS: 5000 }).ok, false);
    assert.equal(validateGameOverPayload({ gold: 100, kills: 5000, waveNumber: 1, timeAliveMS: 5000 }).ok, false);
    assert.equal(validateGameOverPayload({ gold: 100, kills: 10, waveNumber: 50, timeAliveMS: 5000 }).ok, false);
    assert.equal(
      validateGameOverPayload(
        { gold: 100, kills: 10, waveNumber: 1, timeAliveMS: 120_000 },
        { sessionStartedAt: 10_000, nowMs: 20_000 },
      ).ok,
      false,
    );
  });
});
