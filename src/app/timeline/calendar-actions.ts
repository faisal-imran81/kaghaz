"use server";

import { refresh } from "next/cache";
import { siteConfig } from "@/config/site";
import { feedPath } from "@/lib/calendar/feed";
import { createClient } from "@/lib/supabase/server";

export type CalendarLinkResult = {
  /** The new link. Shown once: only a hash of it is kept. */
  url?: string;
  error?: string;
};

/** Makes a new private calendar link. Any older one stops working. */
export async function makeCalendarLink(): Promise<CalendarLinkResult> {
  const supabase = await createClient();
  const { data: token, error } = await supabase.rpc("make_calendar_feed");
  if (error || !token) {
    return { error: "The link could not be made. Try again in a minute." };
  }
  refresh();
  return { url: `${siteConfig.url}${feedPath(token)}` };
}

/** Turns the calendar link off. Calendars that use it stop getting dates. */
export async function removeCalendarLink(): Promise<CalendarLinkResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { error: "Sign in again, then try once more." };

  const { error } = await supabase.from("calendar_feeds").delete().eq("user_id", userId);
  if (error) return { error: "The link could not be turned off. Try again in a minute." };
  refresh();
  return {};
}
