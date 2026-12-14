import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-16 text-center text-white">
      <div className="w-full rounded-xl border border-white/15 bg-black/70 p-8 backdrop-blur-md space-y-4">
        <h1 className="text-5xl font-bold text-[#f39c12]">404</h1>
        <p className="text-2xl text-white/80">That arena sector could not be found.</p>
        <Link
          href="/"
          className="inline-block rounded-lg border border-white/25 px-4 py-2 text-lg hover:bg-white/10 transition-colors"
        >
          Back to Home
        </Link>
      </div>
    </main>
  );
}
