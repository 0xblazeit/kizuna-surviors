import Link from "next/link";

export const metadata = {
  title: "Privacy Policy — ShapeCraft Survivors",
  description: "How ShapeCraft Survivors handles authentication, gameplay stats, and wallet data.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10 text-white">
      <div className="rounded-xl border border-white/15 bg-black/70 p-6 backdrop-blur-md space-y-6">
        <header className="space-y-2 border-b border-white/15 pb-4">
          <h1 className="text-4xl font-bold text-[#f39c12]">Privacy Policy</h1>
          <p className="text-lg text-white/70">
            ShapeCraft Survivors collects only the minimum data needed to run authentication, on-chain weapon unlocks,
            and the game leaderboard.
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white">1. No Third-Party Analytics or Ad Trackers</h2>
          <p className="text-lg text-white/80">
            We do not load third-party analytics scripts, advertising pixels, or session replay tools.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white">2. Authentication &amp; Wallets</h2>
          <p className="text-lg text-white/80">
            Sign-in and optional embedded wallets are provided by Privy. When you connect an account, our server
            verifies your Privy session token directly with Privy and never reads private keys or seed phrases.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white">3. On-Chain Reads</h2>
          <p className="text-lg text-white/80">
            Your Shape L2 ETH balance and NFT holdings are queried server-side for your authenticated account using
            public blockchain RPC endpoints. Your wallet address is not passed in query strings or third-party browser
            requests.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-2xl font-bold text-white">4. Leaderboard &amp; Stored Records</h2>
          <p className="text-lg text-white/80">
            Completed runs store your verified display name (if linked), wallet address, avatar URL (if allowlisted),
            and gameplay stats (gold, kills, wave reached, survival time) in our database. Public leaderboard responses
            display masked wallet addresses rather than exposing full wallet-to-handle mappings.
          </p>
        </section>

        <div className="pt-2">
          <Link
            href="/"
            className="inline-block rounded-lg border border-white/25 px-4 py-2 text-lg text-white hover:bg-white/10 transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
