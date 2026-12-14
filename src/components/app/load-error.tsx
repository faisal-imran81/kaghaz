import { Notice } from "@/components/ui/notice";
import { RetryButton } from "@/components/ui/retry-button";
import { cn } from "@/lib/cn";

/**
 * Says that part of a page could not be loaded and offers to try again. Most
 * of the time the connection dropped for a moment.
 */
export function LoadError({ title, className }: { title: string; className?: string }) {
  return (
    <Notice tone="error" title={title} live className={cn("max-w-reading", className)}>
      <p>Check your internet connection, then try again.</p>
      <div className="mt-3">
        <RetryButton />
      </div>
    </Notice>
  );
}
