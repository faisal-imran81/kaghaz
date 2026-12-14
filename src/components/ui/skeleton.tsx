import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** A grey bar standing in for text or a control that has not loaded yet. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span className={cn("block animate-skeleton rounded-xs bg-rule/60", className)} />
  );
}

type LoadingProps = {
  /** What is loading, read out to screen readers, such as "Loading your tasks". */
  label: string;
  children: ReactNode;
  className?: string;
};

/**
 * Wraps the placeholders for one part of a page. Screen readers hear the label
 * once; the grey bars themselves are hidden from them.
 */
export function Loading({ label, children, className }: LoadingProps) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}
