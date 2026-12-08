import { cn } from "@/lib/cn";
import { formatRupees } from "@/lib/format";

type AmountProps = {
  value: number;
  /** Money you still have to pay is printed in stamp red. */
  due?: boolean;
  className?: string;
};

export function Amount({ value, due = false, className }: AmountProps) {
  return (
    <data
      value={value}
      className={cn("figures", due && "font-semibold text-stamp", className)}
    >
      {formatRupees(value)}
    </data>
  );
}
