import {
  Award,
  CalendarDays,
  Droplet,
  Flame,
  GraduationCap,
  Receipt,
  School,
  ScrollText,
  Wifi,
  Zap,
  FileText,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";

const ICONS: Record<string, LucideIcon> = {
  electricity_bill: Zap,
  gas_bill: Flame,
  water_bill: Droplet,
  phone_internet_bill: Wifi,
  fee_challan: GraduationCap,
  date_sheet: CalendarDays,
  admission_notice: School,
  scholarship_notice: Award,
  utility_bill: Receipt,
  university_notice: ScrollText,
};

/**
 * What kind of paper it is, at a glance: a small ink tile with a line icon,
 * the same for every kind so that only the shape tells them apart.
 */
export function KindIcon({
  type,
  className,
}: {
  type: string | null;
  className?: string;
}) {
  const Icon = (type && ICONS[type]) || FileText;
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-sm bg-ink/[0.06] text-ink",
        className,
      )}
    >
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  );
}
