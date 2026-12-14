"use client";

import { usePrivy } from "@privy-io/react-auth";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import {
  formatTokenId,
  getNextIpfsGatewayUrl,
  IPFS_GATEWAYS,
  parseTokenIdDecimal,
  sanitizeNftImageUrl,
} from "@/lib/validation";

async function fetchNFTs(getAccessToken) {
  const token = await getAccessToken();
  if (!token) return { nfts: [] };

  const response = await fetch("/api/wallet-nfts", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    throw new Error("Failed to fetch NFTs");
  }
  return response.json();
}

export function NftView({ enabled, walletKey }) {
  const { getAccessToken } = usePrivy();
  const [imageState, setImageState] = useState({});

  const { data, isLoading, isError } = useQuery({
    queryKey: ["nfts", walletKey],
    queryFn: () => fetchNFTs(getAccessToken),
    enabled: Boolean(enabled),
    staleTime: 60_000,
  });

  const handleImageError = (nftId, currentSrc) => {
    setImageState((prev) => {
      const attempts = (prev[nftId]?.attempts || 0) + 1;
      const nextUrl = attempts < IPFS_GATEWAYS.length ? getNextIpfsGatewayUrl(currentSrc) : null;
      return {
        ...prev,
        [nftId]: {
          attempts,
          currentSrc: nextUrl,
          failed: !nextUrl,
        },
      };
    });
  };

  if (isLoading) {
    return (
      <div role="status" className="grid grid-cols-3 gap-2 pt-2" aria-label="Loading NFTs">
        <div className="aspect-square animate-pulse rounded-lg bg-white/10" />
        <div className="aspect-square animate-pulse rounded-lg bg-white/10" />
        <div className="aspect-square animate-pulse rounded-lg bg-white/10" />
      </div>
    );
  }

  if (isError) {
    return <div className="py-3 text-center text-sm text-amber-400">Unable to load wallet NFTs right now.</div>;
  }

  const nfts = Array.isArray(data?.nfts) ? data.nfts : [];
  if (nfts.length === 0) {
    return (
      <div className="py-3 text-center text-white">
        <p className="text-base text-white/55">No Shape L2 NFTs found in this wallet.</p>
      </div>
    );
  }

  return (
    <div className="w-full pt-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {nfts.map((nft, index) => {
          const nftId = `${nft.contractAddress}-${nft.tokenId}-${index}`;
          const state = imageState[nftId];
          const baseSrc = sanitizeNftImageUrl(nft.image);
          const imageUrl = state?.failed ? null : state?.currentSrc || baseSrc;
          const decimalId = parseTokenIdDecimal(nft.tokenId);
          const highlightHref = decimalId
            ? `https://highlight.xyz/mint/shape:${nft.contractAddress}?tokenId=${decimalId}`
            : `https://shapescan.xyz/address/${nft.contractAddress}`;

          return (
            <Link
              href={highlightHref}
              key={nftId}
              className="block rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f39c12]"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Card className="overflow-hidden border-white/10 bg-black/40 text-white transition-colors hover:bg-black/60">
                <CardHeader className="p-0">
                  <div className="relative aspect-square w-full bg-white/5">
                    {imageUrl ? (
                      <Image
                        src={imageUrl}
                        alt={nft.title || "NFT artwork"}
                        fill
                        className="object-cover opacity-90 transition-opacity hover:opacity-100"
                        sizes="(max-width: 768px) 40vw, 140px"
                        priority={index < 3}
                        onError={() => handleImageError(nftId, imageUrl)}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-white/45">
                        No preview
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="p-1.5">
                  <h3 className="truncate text-sm font-medium text-white/90">{nft.title || "Untitled NFT"}</h3>
                </CardContent>
                <CardFooter className="px-1.5 pb-1.5 pt-0">
                  <p className="text-xs text-white/55">{formatTokenId(nft.tokenId)}</p>
                </CardFooter>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
