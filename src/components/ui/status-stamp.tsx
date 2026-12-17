import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Status = "verified" | "review" | "unknown" | "overdue" | "wrong";

const styles: Record<Status, string> = {
  verified: "border-verified/40 bg-verified-wash text-verified",
  review: "border-review/40 bg-review-wash text-review",
  unknown: "border-unknown/50 border-dashed bg-unknown-wash text-unknown",
  overdue: "border-stamp/40 bg-stamp-wash text-stamp",
  wrong: "border-stamp/40 bg-stamp-wash text-stamp",
};

const defaultLabels: Record<Status, string> = {
  verified: "Found on page",
  review: "Check this",
  unknown: "Not found",
  overdue: "Overdue",
  wrong: "Looks wrong",
};

type StatusStampProps = {
  status: Status;
  children?: ReactNode;
  className?: string;
};

/**
 * Says how sure we are about one value. The shape, icon and words all carry
 * the meaning, so it still reads without colour.
 */
export function StatusStamp({ status, children, className }: StatusStampProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xs border px-2 py-0.5 text-caption font-medium",
        styles[status],
        className,
      )}
    >
      <StatusIcon status={status} />
      {children ?? defaultLabels[status]}
    </span>
  );
}

function StatusIcon({ status }: { status: Status }) {
  const common = {
    "aria-hidden": true,
    viewBox: "0 0 12 12",
    className: "size-3 shrink-0",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (status) {
    case "verified":
      return (
        <svg {...common}>
          <path d="M2.5 6.2 5 8.5l4.5-5" />
        </svg>
      );
    case "review":
      return (
        <svg {...common}>
          <path d="M7.8 2.2 9.8 4.2 4.5 9.5H2.5v-2z" />
        </svg>
      );
    case "unknown":
      return (
        <svg {...common}>
          <path d="M4.4 4.4a1.7 1.7 0 1 1 2.3 1.6c-.5.2-.7.6-.7 1.1" />
          <path d="M6 9.3h.01" />
        </svg>
      );
    case "overdue":
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="4.2" />
          <path d="M6 3.8V6l1.5 1" />
        </svg>
      );
    case "wrong":
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="4.2" />
          <path d="M6 3.7v2.6" />
          <path d="M6 8.3h.01" />
        </svg>
      );
  }
}
