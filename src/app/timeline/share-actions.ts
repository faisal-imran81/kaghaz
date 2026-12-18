"use server";

import { refresh } from "next/cache";
import { siteConfig } from "@/config/site";
import { sharePath } from "@/lib/share/link";
import { createClient } from "@/lib/supabase/server";

export type ShareLinkResult = {
  /** The new link. Shown once: only a hash of it is kept. */
  url?: string;
  error?: string;
};

/** Makes a new family share link. Any older one stops working. */
export async function makeShareLink(): Promise<ShareLinkResult> {
  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("make_share_link");
  if (error || !token) {
    return { error: "The link could not be made. Try again in a minute." };
  }
  refresh();
  return { url: `${siteConfig.url}${sharePath(token)}` };
}

/** Turns the share link off. Anyone who has it sees nothing from then on. */
export async function removeShareLink(): Promise<ShareLinkResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { error: "Sign in again, then try once more." };

  const { error } = await supabase.from("share_links").delete().eq("user_id", userId);
  if (error) return { error: "The link could not be turned off. Try again in a minute." };
  refresh();
  return {};
}
