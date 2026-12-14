"use client";

import { usePrivy } from "@privy-io/react-auth";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function Home() {
  const { ready, login, authenticated } = usePrivy();
  const router = useRouter();

  return (
    <main className="flex justify-center items-center bg-transparent min-h-fit">
      <div className="p-8 mx-auto max-w-2xl">
        <div className="p-8 mt-8 rounded-xl border shadow-lg backdrop-blur-sm bg-black/60 border-white/20">
          <h1 className="mb-4 text-3xl font-bold tracking-widest text-white md:text-4xl">
            Survive the horde. Forge weapons. Climb the ranks.
          </h1>
          <p className="mb-6 text-2xl tracking-tight md:text-3xl text-slate-200">
            A 2D top-down shooter survival game where players unleash chaos in a relentless firestorm to fend off
            endless waves of enemies while upgrading weapons found on-chain at{" "}
            <a
              href="https://shape.network/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 underline-offset-4 hover:text-blue-300 hover:underline"
            >
              Shape L2
            </a>
            .
          </p>
          <div className="flex gap-4 justify-center mt-8">
            {!authenticated ? (
              <Button
                type="button"
                disabled={!ready}
                onClick={login}
                className="group relative flex items-center gap-3 px-8 py-3 font-mono font-bold text-white uppercase transition-all duration-200 bg-gradient-to-r from-purple-600 to-blue-600 border-2 border-white/20 hover:from-purple-700 hover:to-blue-700 hover:scale-105 hover:shadow-[0_0_20px_rgba(88,28,135,0.5)] active:scale-95"
              >
                <Image
                  src="/ss-logo.svg"
                  alt=""
                  aria-hidden="true"
                  width={24}
                  height={24}
                  className="w-6 h-6 transition-transform group-hover:rotate-180"
                />
                Connect Wallet
                <Image
                  src="/ss-logo.svg"
                  alt=""
                  aria-hidden="true"
                  width={24}
                  height={24}
                  className="w-6 h-6 transition-transform group-hover:-rotate-180"
                />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => router.push("/arena")}
                className="group relative flex items-center gap-3 px-8 py-3 font-mono font-bold text-white uppercase transition-all duration-200 bg-gradient-to-r from-emerald-600 to-cyan-600 border-2 border-white/20 hover:from-emerald-700 hover:to-cyan-700 hover:scale-105 hover:shadow-[0_0_20px_rgba(16,185,129,0.5)] active:scale-95"
              >
                <Image
                  src="/ss-logo.svg"
                  alt=""
                  aria-hidden="true"
                  width={24}
                  height={24}
                  className="w-6 h-6 transition-transform group-hover:rotate-180"
                />
                Enter Arena
                <Image
                  src="/ss-logo.svg"
                  alt=""
                  aria-hidden="true"
                  width={24}
                  height={24}
                  className="w-6 h-6 transition-transform group-hover:-rotate-180"
                />
              </Button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
