"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { controlStyles, useFieldControl } from "./field";

export function Textarea({
  className,
  id,
  rows = 4,
  "aria-describedby": ownDescribedBy,
  ...props
}: ComponentProps<"textarea">) {
  const field = useFieldControl();
  // Keep the caller's description and add the field's hint and error to it.
  const describedBy =
    [ownDescribedBy, field?.describedBy].filter(Boolean).join(" ") || undefined;
  return (
    <textarea
      {...props}
      id={id ?? field?.id}
      rows={rows}
      aria-describedby={describedBy}
      aria-invalid={field?.invalid || props["aria-invalid"]}
      required={field?.required || props.required}
      className={cn(controlStyles, "min-h-24 py-2 leading-relaxed", className)}
    />
  );
}
