import type { ComponentProps, ElementType } from "react";
import { cn } from "@/lib/cn";

type SheetProps<T extends ElementType> = {
  as?: T;
  /** Adds the torn, punched top edge of a bill stub. */
  perforated?: boolean;
  /** Lifts the sheet a little higher, for the one thing on screen that matters most. */
  raised?: boolean;
} & Omit<ComponentProps<T>, "as">;

/** A piece of paper on the desk: the base surface for documents and panels. */
export function Sheet<T extends ElementType = "div">({
  as,
  perforated = false,
  raised = false,
  className,
  ...props
}: SheetProps<T>) {
  const Component: ElementType = as ?? "div";
  return (
    <Component
      className={cn(
        "bg-sheet px-5 py-5 sm:px-6",
        raised ? "shadow-sheet-raised" : "shadow-sheet",
        perforated ? "rounded-b-md perforated pt-8" : "rounded-md",
        className,
      )}
      {...props}
    />
  );
}
