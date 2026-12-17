"use client";

import { Button } from "@/components/ui/button";

/** Opens the browser's print dialog, where the statement can be saved as a PDF. */
export function PrintButton() {
  return (
    <Button type="button" variant="secondary" size="sm" onClick={() => window.print()}>
      Print or save as PDF
    </Button>
  );
}
