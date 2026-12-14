"use client";

import { ShieldWarning, SignOut, Wallet } from "@phosphor-icons/react";
import { useLogin, useLogout, usePrivy } from "@privy-io/react-auth";
import { useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { insertNewLogin } from "@/actions/InsertNewLogin";
import { updateExistingLogin } from "@/actions/UpdateLogin";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { generateAvatar } from "@/lib/utils";
import { maskWalletAddress, sanitizeAvatarUrl } from "@/lib/validation";

export default function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { ready, authenticated, user, exportWallet, getAccessToken } = usePrivy();
  const disableLogin = !ready || authenticated;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const router = useRouter();

  const { logout } = useLogout({
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ["walletBalance"] });
      queryClient.removeQueries({ queryKey: ["nfts"] });
      queryClient.removeQueries({ queryKey: ["accessVerification"] });
    },
  });

  const { login } = useLogin({
    onComplete: async ({ isNewUser }) => {
      try {
        const accessToken = await getAccessToken();
        if (accessToken) {
          if (isNewUser) {
            await insertNewLogin(accessToken);
            queryClient.invalidateQueries({ queryKey: ["memberCount"] });
          } else {
            await updateExistingLogin(accessToken);
          }
        }
      } catch {
        // Non-fatal: login still succeeds even if profile sync retries later
      }

      toast({
        title: isNewUser ? "Welcome to ShapeCraft Survivors!" : "Welcome back warrior!",
        description: isNewUser ? "Your battle awaits!" : "Ready for another battle?",
      });

      router.push("/arena");
    },
    onError: () => {
      toast({
        title: "Login Error",
        variant: "destructive",
        description: "Unable to complete sign-in. Please try again.",
      });
    },
  });

  const avatarImage = useMemo(() => {
    const safeTwitterAvatar = sanitizeAvatarUrl(user?.twitter?.profilePictureUrl);
    if (safeTwitterAvatar) return safeTwitterAvatar;
    if (user?.wallet?.address) return generateAvatar(user.wallet.address);
    return undefined;
  }, [user?.wallet?.address, user?.twitter?.profilePictureUrl]);

  const hasEmbeddedWallet = useMemo(() => {
    return Boolean(
      user?.linkedAccounts?.some(
        (account) =>
          account.type === "wallet" && (account.walletClientType === "privy" || account.walletClient === "privy"),
      ),
    );
  }, [user?.linkedAccounts]);

  const maskedWallet = maskWalletAddress(user?.wallet?.address);

  return (
    <>
      <nav aria-label="Primary navigation" className="fixed top-0 z-50 w-full">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black via-black/60 to-transparent" />
        <div className="container relative mx-auto flex items-center justify-between px-4 py-4 font-vt323">
          <div className="flex items-center space-x-2">
            <Link
              href="/"
              className="flex items-center space-x-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f39c12] rounded-lg"
            >
              <div className="relative size-12 md:size-16">
                <Image src="/ss-logo.svg" alt="ShapeCraft Survivors logo" fill className="object-contain" priority />
              </div>
              <span className="text-2xl font-bold text-white md:text-4xl">ShapeCraft Survivors</span>
            </Link>
          </div>
          <div className="flex items-center space-x-4">
            {ready && authenticated ? (
              <DropdownMenu onOpenChange={setIsMenuOpen}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Account menu"
                    className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f39c12]"
                  >
                    <Avatar className="size-9 md:size-12 cursor-pointer ring-2 ring-[#F5A190] transition-all hover:ring-[#f39c12]">
                      <AvatarImage src={avatarImage} alt="" />
                      <AvatarFallback>{maskedWallet ? maskedWallet.slice(0, 4) : "SC"}</AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 z-[60]">
                  {user?.twitter?.username && <DropdownMenuLabel>{`@${user.twitter.username}`}</DropdownMenuLabel>}
                  {maskedWallet && (
                    <DropdownMenuLabel className="flex items-center font-normal text-white/75">
                      <Wallet className="mr-2 h-4 w-4" aria-hidden="true" />
                      <span>{maskedWallet}</span>
                    </DropdownMenuLabel>
                  )}
                  <DropdownMenuSeparator />
                  {hasEmbeddedWallet && (
                    <DropdownMenuItem onClick={exportWallet} className="cursor-pointer">
                      <ShieldWarning className="mr-2 h-4 w-4" aria-hidden="true" />
                      <span>Export Private Key</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={logout} className="cursor-pointer">
                    <SignOut className="mr-2 h-4 w-4" aria-hidden="true" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                type="button"
                disabled={disableLogin}
                onClick={login}
                className="ml-auto cursor-pointer rounded-xl border border-white/20 bg-black/40 text-white transition-all duration-200 hover:bg-white/10"
              >
                <Wallet color="#f39c12" weight="duotone" aria-hidden="true" /> Connect
              </Button>
            )}
          </div>
        </div>
        {isMenuOpen && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-40 bg-black/50 backdrop-blur-xs transition-opacity"
          />
        )}
      </nav>
      <div className="h-24 md:h-28" />
    </>
  );
}
