"use client";

import { Circle, CurrencyEth, GameController, Users } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEthPrice } from "@/hooks/useEthPrice";

async function fetchJsonCount(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Failed to fetch metric");
  return response.json();
}

export default function FooterContent() {
  const { data: ethData } = useEthPrice();

  const queryMemberCount = useQuery({
    queryKey: ["memberCount"],
    queryFn: () => fetchJsonCount("/api/member-total"),
    staleTime: 60_000,
  });

  const queryGameTotalPlays = useQuery({
    queryKey: ["gameTotalPlays"],
    queryFn: () => fetchJsonCount("/api/game-total-plays"),
    staleTime: 60_000,
    refetchInterval: 180_000,
  });

  return (
    <div className="mx-auto flex flex-wrap items-center justify-center gap-x-2 text-base md:gap-x-3 md:text-xl">
      <div className="flex items-center" title="ETH price (USD)">
        <CurrencyEth className="mr-1 size-5" aria-hidden="true" />
        <span className="sr-only">ETH price: </span>
        <span>${typeof ethData?.price === "number" ? ethData.price.toFixed(2) : "--.--"}</span>
      </div>
      <span aria-hidden="true">•</span>
      <div className="flex items-center" title="Registered players">
        <Users className="mr-1 size-5" aria-hidden="true" />
        <span className="sr-only">Players: </span>
        {queryMemberCount.isLoading ? (
          <Circle weight="fill" className="size-2 text-yellow-500" aria-label="Loading" />
        ) : typeof queryMemberCount.data?.count === "number" ? (
          <span>{queryMemberCount.data.count.toLocaleString()}</span>
        ) : (
          <span className="text-white/50">--</span>
        )}
      </div>
      <span aria-hidden="true">•</span>
      <div className="flex items-center" title="Total games played">
        <GameController className="mr-1 size-5" aria-hidden="true" />
        <span className="sr-only">Total runs: </span>
        {queryGameTotalPlays.isLoading ? (
          <Circle weight="fill" className="size-2 text-yellow-500" aria-label="Loading" />
        ) : typeof queryGameTotalPlays.data?.count === "number" ? (
          <span>{queryGameTotalPlays.data.count.toLocaleString()}</span>
        ) : (
          <span className="text-white/50">--</span>
        )}
      </div>
      <span aria-hidden="true">•</span>
      <Link href="/privacy" className="text-white/75 underline-offset-4 hover:text-white hover:underline">
        Privacy
      </Link>
    </div>
  );
}
