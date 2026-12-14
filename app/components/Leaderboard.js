"use client";

import { CaretDown, Medal, MedalMilitary, PawPrint, Trophy } from "@phosphor-icons/react";
import { usePrivy } from "@privy-io/react-auth";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import { useState } from "react";
import { generateAvatar } from "@/lib/utils";
import { maskWalletAddress, sanitizeAvatarUrl } from "@/lib/validation";

function formatTime(timeValue) {
  const seconds = typeof timeValue === "string" ? Number.parseFloat(timeValue) : Number(timeValue);
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00.0";

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);

  const hoursStr = hours > 0 ? `${hours}:` : "";
  return `${hoursStr}${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}.${tenths}`;
}

function LeaderboardTable({ data }) {
  const [imageErrors, setImageErrors] = useState({});
  const { ready, authenticated, user } = usePrivy();

  const currentWalletMasked = maskWalletAddress(user?.wallet?.address).toLowerCase();
  const currentUsername = user?.twitter?.username?.toLowerCase() || "";

  const isCurrentUser = (player) => {
    if (!ready || !authenticated || !user) return false;
    const isWalletMatch = Boolean(currentWalletMasked && player.walletDisplay?.toLowerCase() === currentWalletMasked);
    const isUsernameMatch = Boolean(currentUsername && player.username?.toLowerCase() === currentUsername);
    return isWalletMatch || isUsernameMatch;
  };

  const getRankDisplay = (index) => {
    switch (index) {
      case 0:
        return (
          <div className="flex items-center justify-center">
            <Trophy weight="duotone" className="h-7 w-7 text-[#FFD700]" aria-hidden="true" />
            <span className="sr-only">1st place</span>
          </div>
        );
      case 1:
        return (
          <div className="flex items-center justify-center">
            <Medal weight="duotone" className="h-6 w-6 text-slate-200" aria-hidden="true" />
            <span className="sr-only">2nd place</span>
          </div>
        );
      case 2:
        return (
          <div className="flex items-center justify-center">
            <MedalMilitary weight="duotone" className="h-6 w-6 text-amber-400" aria-hidden="true" />
            <span className="sr-only">3rd place</span>
          </div>
        );
      default:
        return <span className="text-base text-white/70">{index + 1}</span>;
    }
  };

  if (data.length === 0) {
    return (
      <div className="py-8 text-center text-lg text-white/60">
        No runs recorded yet. Play a round to claim the #1 spot!
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full rounded-lg bg-black/40">
        <thead className="border-b border-white/20">
          <tr>
            <th scope="col" className="p-2 text-center text-sm font-medium uppercase tracking-wider text-white/70">
              #
            </th>
            <th scope="col" className="p-2 text-left text-sm font-medium uppercase tracking-wider text-white/70">
              Player
            </th>
            <th scope="col" className="p-2 text-right text-sm font-medium uppercase tracking-wider text-white/70">
              <div className="flex items-center justify-end gap-1">
                Gold
                <CaretDown weight="bold" className="h-3 w-3" aria-hidden="true" />
              </div>
            </th>
            <th scope="col" className="p-2 text-center text-sm font-medium uppercase tracking-wider text-white/70">
              Kills
            </th>
            <th scope="col" className="p-2 text-center text-sm font-medium uppercase tracking-wider text-white/70">
              Wave
            </th>
            <th scope="col" className="p-2 text-right text-sm font-medium uppercase tracking-wider text-white/70">
              Time
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/10">
          {data.map((player, index) => {
            const isYou = isCurrentUser(player);
            const rowKey = String(player.id ?? `${player.playerHash}-${index}`);
            const safeRemoteAvatar = !imageErrors[rowKey] ? sanitizeAvatarUrl(player.profileImage) : null;
            const fallbackAvatar = generateAvatar(player.playerHash || player.walletDisplay || rowKey);
            const displayName = player.username || player.walletDisplay || "Survivor";

            return (
              <tr
                key={rowKey}
                className={`transition-colors ${isYou ? "bg-white/10 hover:bg-white/15" : "hover:bg-white/5"}`}
              >
                <td className="p-1.5 text-center whitespace-nowrap">{getRankDisplay(index)}</td>
                <td className="p-1.5 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full bg-white/10">
                      {safeRemoteAvatar ? (
                        <Image
                          src={safeRemoteAvatar}
                          alt={`${displayName}'s avatar`}
                          className="object-cover"
                          fill
                          sizes="28px"
                          onError={() => {
                            setImageErrors((prev) => ({ ...prev, [rowKey]: true }));
                          }}
                        />
                      ) : (
                        <Image
                          src={fallbackAvatar}
                          alt={`${displayName}'s avatar`}
                          fill
                          sizes="28px"
                          unoptimized
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="max-w-[110px] truncate text-base font-semibold text-white/90">
                        {displayName}
                      </span>
                      {isYou && (
                        <span className="inline-flex items-center rounded-full bg-white/15 px-1.5 py-0.5 text-xs text-white">
                          <PawPrint weight="duotone" className="h-3 w-3" aria-hidden="true" />
                          <span className="sr-only">Current player</span>
                        </span>
                      )}
                    </div>
                  </div>
                </td>
                <td className="p-1.5 text-right whitespace-nowrap text-base text-white/90">
                  {Number(player.gold ?? 0).toLocaleString()}
                </td>
                <td className="p-1.5 text-center whitespace-nowrap text-base text-white/90">
                  {Number(player.kills ?? 0).toLocaleString()}
                </td>
                <td className="p-1.5 text-center whitespace-nowrap text-base text-white/90">
                  {player.waveNumber ?? 1}
                </td>
                <td className="p-1.5 text-right whitespace-nowrap text-base text-white/90">
                  {formatTime(player.timeAlive)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex h-32 items-center justify-center" role="status" aria-label="Loading leaderboard">
      <div className="h-8 w-8 animate-spin rounded-full border-t-2 border-b-2 border-white/80" />
    </div>
  );
}

async function fetchLeaderboard() {
  const response = await fetch("/api/leaderboard");
  if (!response.ok) {
    throw new Error("Failed to fetch leaderboard");
  }
  return response.json();
}

export default function Leaderboard() {
  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: fetchLeaderboard,
    staleTime: 30_000,
    retry: 2,
  });

  if (isLoading) return <LoadingSpinner />;
  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 p-4 text-center">
        <div className="text-base text-red-400">Failed to load leaderboard</div>
        <button
          type="button"
          onClick={() => refetch()}
          className="rounded-md bg-red-500/20 px-3 py-1 text-sm text-white transition-colors hover:bg-red-500/30"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2 className="mb-2 text-center text-2xl font-bold text-white md:text-3xl">Leaderboard</h2>
      <LeaderboardTable data={Array.isArray(response?.data) ? response.data : []} />
    </div>
  );
}
