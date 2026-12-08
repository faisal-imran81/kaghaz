"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { controlStyles, useFieldControl } from "./field";

export function Input({
  className,
  id,
  "aria-describedby": ownDescribedBy,
  ...props
}: ComponentProps<"input">) {
  const field = useFieldControl();
  // Keep the caller's description and add the field's hint and error to it.
  const describedBy =
    [ownDescribedBy, field?.describedBy].filter(Boolean).join(" ") || undefined;
  return (
    <input
      {...props}
      id={id ?? field?.id}
      aria-describedby={describedBy}
      aria-invalid={field?.invalid || props["aria-invalid"]}
      required={field?.required || props.required}
      className={cn(controlStyles, "h-10", className)}
    />
  );
}
