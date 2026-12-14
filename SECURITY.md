# Security Policy

## Reporting a Vulnerability

If you discover a security or privacy vulnerability in ShapeCraft Survivors, please report it responsibly via a private GitHub security advisory rather than opening a public issue.

## Security Architecture

- **Authentication & Authorization**: All write endpoints (`POST /api/game-session`, `POST /api/game-over`, and login Server Actions) and wallet-scoped RPC proxies (`/api/eth-balance`, `/api/wallet-nfts`, `/api/verify-access`) verify Privy ES256 JWTs server-side via `jose` against Privy's app verification key and resolve user identity exclusively from Privy's API.
- **Anti-Replay & Score Validation**: Runs obtain an HMAC-SHA256 signed session token bound to the authenticated user. Game-over submissions verify the signature, enforce single-use replay protection, validate bounds and rate plausibility, and bound survival duration against server-observed session time.
- **Privacy**: No third-party analytics or ad trackers are loaded. Wallet addresses are never transmitted in query strings and are masked in public leaderboard responses.
- **Browser Hardening**: Responses enforce Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and HSTS. Phaser 3 is bundled locally instead of loaded from third-party CDNs.
