import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "info" | "success" | "warning" | "error";

const tones: Record<Tone, string> = {
  info: "border-ink bg-sheet",
  success: "border-verified bg-verified-wash",
  warning: "border-review bg-review-wash",
  error: "border-stamp bg-stamp-wash",
};

const titleTones: Record<Tone, string> = {
  info: "text-ink",
  success: "text-verified",
  warning: "text-review",
  error: "text-stamp",
};

type NoticeProps = {
  tone?: Tone;
  title: string;
  children?: ReactNode;
  /** Set for notices that appear after an action, so screen readers announce them. */
  live?: boolean;
  className?: string;
};

/** A short message about the page or the last action, with what to do next. */
export function Notice({
  tone = "info",
  title,
  children,
  live = false,
  className,
}: NoticeProps) {
  const role = live ? (tone === "error" ? "alert" : "status") : undefined;
  return (
    <div
      role={role}
      className={cn("rounded-r-sm border-l-3 px-4 py-3", tones[tone], className)}
    >
      <p className={cn("text-small font-semibold", titleTones[tone])}>{title}</p>
      {children ? <div className="mt-1 text-small text-ink">{children}</div> : null}
    </div>
  );
}
