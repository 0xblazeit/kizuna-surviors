import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createGameSessionToken,
  createRateLimiter,
  createReplayGuard,
  extractBearerToken,
  hashPlayerKey,
  resolvePrivyIdentity,
  verifyGameSessionToken,
} from "../lib/server-auth.js";

const TEST_SECRET = "test-session-secret-0123456789abcdef";

describe("Bearer token extraction & Privy identity resolution", () => {
  it("extracts Bearer tokens strictly", () => {
    const req = { headers: new Headers({ authorization: "Bearer abc.def.ghi" }) };
    assert.equal(extractBearerToken(req), "abc.def.ghi");
    assert.equal(extractBearerToken({ headers: new Headers({ authorization: "Basic 123" }) }), null);
    assert.equal(extractBearerToken({ headers: new Headers() }), null);
  });

  it("derives safe identity for Twitter and wallet-only users", () => {
    const twitterUser = {
      wallet: { address: "0xAbCdEf0123456789aBcDeF0123456789AbCdEf01" },
      twitter: {
        username: "HeroOne",
        profilePictureUrl: "https://pbs.twimg.com/profile_images/99/pic.png",
      },
    };
    const id1 = resolvePrivyIdentity(twitterUser);
    assert.equal(id1.walletAddress, "0xabcdef0123456789abcdef0123456789abcdef01");
    assert.equal(id1.username, "HeroOne");
    assert.equal(id1.profileImage, "https://pbs.twimg.com/profile_images/99/pic.png");
    assert.equal(id1.accountKey, "HeroOne");

    const walletOnlyUser = {
      linkedAccounts: [{ type: "wallet", address: "0x1111111111111111111111111111111111111111" }],
      twitter: {
        username: "",
        profilePictureUrl: "https://evil.example/payload.svg",
      },
    };
    const id2 = resolvePrivyIdentity(walletOnlyUser);
    assert.equal(id2.walletAddress, "0x1111111111111111111111111111111111111111");
    assert.equal(id2.username, null);
    assert.equal(id2.profileImage, null);
    assert.equal(id2.accountKey, "0x1111111111111111111111111111111111111111");

    const restApiUser = {
      id: "did:privy:rest1",
      linked_accounts: [
        { type: "wallet", address: "0x2222222222222222222222222222222222222222" },
        {
          type: "twitter_oauth",
          username: "ShapeKnight",
          profile_picture_url: "https://pbs.twimg.com/profile_images/42/knight.png",
        },
      ],
    };
    const id3 = resolvePrivyIdentity(restApiUser);
    assert.equal(id3.walletAddress, "0x2222222222222222222222222222222222222222");
    assert.equal(id3.username, "ShapeKnight");
    assert.equal(id3.profileImage, "https://pbs.twimg.com/profile_images/42/knight.png");
    assert.equal(id3.accountKey, "ShapeKnight");
  });
});

describe("Signed game session tokens", () => {
  it("verifies valid HMAC-signed tokens and rejects tampering, wrong user, or expiry", () => {
    const now = 1_700_000_000_000;
    const session = createGameSessionToken({ userId: "did:privy:user1", nowMs: now, secret: TEST_SECRET });

    const ok = verifyGameSessionToken(session.token, "did:privy:user1", {
      nowMs: now + 30_000,
      secret: TEST_SECRET,
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.runId, session.runId);
    assert.equal(ok.startedAt, now);

    const wrongUser = verifyGameSessionToken(session.token, "did:privy:attacker", {
      nowMs: now + 30_000,
      secret: TEST_SECRET,
    });
    assert.equal(wrongUser.ok, false);

    const tampered = `${session.token.slice(0, -2)}AA`;
    assert.equal(
      verifyGameSessionToken(tampered, "did:privy:user1", { nowMs: now + 30_000, secret: TEST_SECRET }).ok,
      false,
    );

    const expired = verifyGameSessionToken(session.token, "did:privy:user1", {
      nowMs: now + 7 * 60 * 60 * 1000,
      secret: TEST_SECRET,
    });
    assert.equal(expired.ok, false);
  });
});

describe("Replay guard & rate limiter", () => {
  it("prevents replaying a consumed runId", () => {
    const guard = createReplayGuard({ ttlMs: 10_000, maxEntries: 5 });
    assert.equal(guard.consume("run-1", 1000), true);
    assert.equal(guard.consume("run-1", 2000), false);
    assert.equal(guard.consume("run-1", 12_000), true);
  });

  it("enforces sliding-window request limits", () => {
    const limiter = createRateLimiter({ windowMs: 10_000, maxRequests: 2 });
    assert.equal(limiter.check("u1", 1000).allowed, true);
    assert.equal(limiter.check("u1", 2000).allowed, true);
    const blocked = limiter.check("u1", 3000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSec >= 1);
    assert.equal(limiter.check("u1", 12_000).allowed, true);
  });

  it("produces deterministic non-reversible player hashes", () => {
    const h1 = hashPlayerKey("0xAbCd");
    const h2 = hashPlayerKey("0xabcd");
    assert.equal(h1, h2);
    assert.equal(h1.length, 12);
    assert.notEqual(h1, hashPlayerKey("0x9999"));
  });
});
