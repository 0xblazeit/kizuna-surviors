"use server";

import { db } from "@/db";
import { accountTable } from "@/db/schema";
import { authActionLimiter, verifyAccessToken } from "@/lib/server-auth";

/**
 * Inserts or updates the authenticated user's account record using
 * server-verified Privy identity data (never client-supplied fields).
 *
 * @param {string} accessToken - Privy access token from getAccessToken()
 * @returns {Promise<{success: boolean, error?: string}>}
 */
export async function insertNewLogin(accessToken) {
  const auth = await verifyAccessToken(accessToken);
  if (!auth.ok) {
    return { success: false, error: auth.error };
  }

  const rate = authActionLimiter.check(auth.userId);
  if (!rate.allowed) {
    return { success: false, error: "Too many requests" };
  }

  const { accountKey, walletAddress, profileImage } = auth.identity;
  if (!accountKey || !walletAddress) {
    return { success: false, error: "Verified wallet is required" };
  }

  try {
    const now = new Date().toISOString();
    await db
      .insert(accountTable)
      .values({
        userName: accountKey,
        profileImage: profileImage || "",
        walletAddress,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: accountTable.userName,
        set: {
          profileImage: profileImage || "",
          walletAddress,
          updatedAt: now,
        },
      });

    return { success: true };
  } catch {
    console.error("Failed to record authenticated login");
    return { success: false, error: "Failed to save account" };
  }
}
