# ShapeCraft Survivors

A 2D top-down survival arena game built with **Next.js 15**, **React 18**, **Phaser 3**, **Drizzle ORM + Turso**, and **Privy** on **Shape L2**.

## Features

- **Real-Time Phaser 3 Survival Engine**: Wave-based enemy progression (Basic, Advanced, Epic, Shooter), pooled entities and projectiles, 9 upgradable weapons, XP gem progression, and pause/upgrade scenes.
- **On-Chain Shape L2 Weapon Boosts**: Authenticated server-side Alchemy lookups unlock special weapons for ShapeCraft Key, Awakened, and ShapeCraft Survivors Genesis holders.
- **Hardened Auth & Leaderboard**: Server-verified Privy JWTs, HMAC-signed game run sessions with single-use replay protection, plausibility checks, rate limiting, and privacy-preserving masked leaderboard outputs.
- **Zero Third-Party Trackers**: Bundled local Phaser 3 runtime (no external CDN scripts), strict HTTP security headers, and a built-in `/privacy` policy page.

## Local Development

1. Copy `.env.example` to `.env` and fill in your Privy, Turso, and Alchemy credentials:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Push database schema (if using a fresh Turso database):
   ```bash
   npm run migrate
   ```
4. Start the dev server:
   ```bash
   npm run dev
   ```

## Verification

```bash
npm test       # Unit tests (validation, auth/session signing, game math)
npm run lint   # Next.js ESLint checks
npm run build  # Production build verification
```
