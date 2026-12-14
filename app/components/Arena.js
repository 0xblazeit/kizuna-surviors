"use client";

import { Check, Copy, Info } from "@phosphor-icons/react";
import { usePrivy } from "@privy-io/react-auth";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Image from "next/image";
import React from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { maskWalletAddress } from "@/lib/validation";
import { AccessDenied } from "./AccessDenied";
import Leaderboard from "./Leaderboard";
import { NftView } from "./NftView";

async function fetchWalletBalance(getAccessToken) {
  const token = await getAccessToken();
  if (!token) return null;

  const response = await fetch("/api/eth-balance", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    throw new Error("Failed to fetch wallet balance");
  }
  const data = await response.json();
  return data.balance;
}

const Game = dynamic(() => import("./Game"), {
  ssr: false,
  loading: () => (
    <div className="flex w-full max-w-[800px] aspect-[4/3] items-center justify-center rounded-xl border border-white/15 bg-black/75">
      <p className="text-2xl text-white animate-pulse">Loading game...</p>
    </div>
  ),
});

export function Arena() {
  const { user, authenticated, ready, getAccessToken } = usePrivy();
  const [hasCopied, setHasCopied] = React.useState(false);

  const walletAddress = user?.wallet?.address || null;
  const maskedWallet = maskWalletAddress(walletAddress);

  const {
    data: balance,
    isLoading: isBalanceLoading,
    isError: isBalanceError,
  } = useQuery({
    queryKey: ["walletBalance", walletAddress],
    queryFn: () => fetchWalletBalance(getAccessToken),
    enabled: Boolean(ready && authenticated && walletAddress),
    staleTime: 60_000,
    refetchInterval: 60_000 * 10,
  });

  const copyToClipboard = async (text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setHasCopied(true);
      setTimeout(() => setHasCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div className="mx-auto w-full max-w-[840px] rounded-lg bg-transparent p-3">
      <div className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Player Profile & NFTs */}
        <section
          aria-label="Player account"
          className="flex max-h-[380px] w-full flex-col overflow-y-auto rounded-xl border border-white/10 bg-black/60 p-4 text-white backdrop-blur-xs"
        >
          {!ready ? (
            <p className="text-lg text-white/75">Loading...</p>
          ) : !authenticated ? (
            <div className="flex h-full min-h-[220px] w-full flex-col items-center justify-center gap-2">
              <Image
                src="/ss-logo.svg"
                alt="ShapeCraft Survivors logo"
                width={120}
                height={120}
                className="opacity-80 transition-opacity hover:opacity-100"
              />
              <p className="text-lg text-white/80">Please connect your wallet to enter the arena.</p>
            </div>
          ) : (
            <>
              <h1 className="mb-2 text-2xl font-bold md:text-3xl">
                Welcome, {user?.twitter?.username || maskedWallet || "Player"}
              </h1>
              <div className="space-y-1.5 text-lg md:text-xl">
                <div className="flex flex-wrap items-center gap-1.5 text-white/60">
                  <span>Wallet:</span>
                  {walletAddress ? (
                    <span className="flex items-center gap-2 text-white">
                      <a
                        href={`https://shapescan.xyz/address/${walletAddress}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        {maskedWallet}
                      </a>
                      <button
                        type="button"
                        aria-label={hasCopied ? "Wallet address copied" : "Copy wallet address"}
                        onClick={() => copyToClipboard(walletAddress)}
                        className="rounded p-0.5 transition-opacity hover:opacity-75 focus-visible:ring-2 focus-visible:ring-[#f39c12]"
                      >
                        {hasCopied ? (
                          <Check className="text-green-400" size={16} weight="bold" aria-hidden="true" />
                        ) : (
                          <Copy size={16} weight="bold" aria-hidden="true" />
                        )}
                      </button>
                      <TooltipProvider>
                        <Tooltip delayDuration={200}>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              aria-label="Embedded wallet security info"
                              className="rounded p-0.5 text-white/70 hover:text-white focus-visible:ring-2 focus-visible:ring-[#f39c12]"
                            >
                              <Info size={16} weight="bold" aria-hidden="true" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent
                            className="max-w-xs rounded-xl border-white/25 bg-black/90 text-base text-white backdrop-blur-md"
                            sideOffset={5}
                            side="bottom"
                          >
                            <p>• Your embedded wallet is created and protected by Privy.</p>
                            <p>• Export your embedded wallet anytime from the profile menu.</p>
                            <p>
                              • Learn more about{" "}
                              <a
                                className="underline"
                                href="https://privy.io/blog/shamir-secret-sharing-deep-dive"
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Privy Security
                              </a>
                              .
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </span>
                  ) : (
                    <span>No wallet connected</span>
                  )}
                </div>
                <p className="text-white/60">
                  Chain: <span className="text-white">Shape L2</span>
                </p>
                <div>
                  <span className="text-white/60">Balance: </span>
                  {isBalanceLoading ? (
                    <span className="text-white/70">loading...</span>
                  ) : isBalanceError ? (
                    <span className="text-amber-400">Unavailable</span>
                  ) : (
                    <span className="text-white">
                      {balance ?? "0.0000"}
                      <small className="ml-1 text-white/60">ETH</small>
                    </span>
                  )}
                </div>
                <NftView enabled={Boolean(ready && authenticated && walletAddress)} walletKey={walletAddress} />
              </div>
            </>
          )}
        </section>

        {/* Leaderboard */}
        <section
          aria-label="Leaderboard"
          className="flex max-h-[380px] w-full flex-col overflow-y-auto rounded-xl border border-white/10 bg-black/60 p-4 text-white backdrop-blur-xs"
        >
          <Leaderboard />
        </section>
      </div>

      <div className="flex w-full flex-col items-center gap-4">
        <div className="flex w-full justify-center">{ready && authenticated ? <Game /> : <AccessDenied />}</div>
      </div>
    </div>
  );
}

export default Arena;
