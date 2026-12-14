import { useQuery } from "@tanstack/react-query";

export function useEthPrice() {
  return useQuery({
    queryKey: ["ethPrice"],
    queryFn: async () => {
      const response = await fetch("/api/eth-price");
      if (!response.ok) throw new Error("Failed to fetch ETH price");
      return response.json();
    },
    staleTime: 60_000,
    refetchInterval: 1000 * 60 * 10,
  });
}
