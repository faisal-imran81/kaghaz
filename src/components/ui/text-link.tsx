import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type TextLinkProps = ComponentProps<typeof Link>;

/** An inline link inside running text. External links open in the same tab. */
export function TextLink({ className, ...props }: TextLinkProps) {
  return (
    <Link
      className={cn(
        "underline decoration-perforation decoration-1 underline-offset-4 transition-colors hover:decoration-ink",
        className,
      )}
      {...props}
    />
  );
}
