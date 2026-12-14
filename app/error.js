"use client";

import Link from "next/link";

export default function GlobalError({ reset }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col items-center justify-center px-6 py-16 text-center text-white">
      <div className="w-full rounded-xl border border-red-500/30 bg-black/70 p-8 backdrop-blur-md space-y-4">
        <h1 className="text-4xl font-bold text-red-400">Something went wrong</h1>
        <p className="text-xl text-white/75">
          An unexpected error interrupted your session. You can retry or return to the home screen.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-lg border border-white/25 px-4 py-2 text-lg hover:bg-white/10 transition-colors"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-white/25 px-4 py-2 text-lg hover:bg-white/10 transition-colors"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
