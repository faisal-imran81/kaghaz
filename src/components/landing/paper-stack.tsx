import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";

type PaperProps = {
  tilt: number;
  delay: number;
  className: string;
  children: ReactNode;
};

/** One printed document dropped on the desk, landing at its own angle. */
function Paper({ tilt, delay, className, children }: PaperProps) {
  return (
    <div
      className={cn(
        "absolute animate-paper-land rounded-sm bg-sheet p-4 font-print text-[11px] leading-[18px] text-ink shadow-sheet-raised sm:p-5 sm:text-[12px] sm:leading-5",
        className,
      )}
      style={
        {
          "--tilt": `${tilt}deg`,
          rotate: `${tilt}deg`,
          animationDelay: `${delay}ms`,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

function Line({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-ink-soft">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

/** A marker stroke laid over a printed value after the papers land. */
function Marked({ delay, children }: { delay: number; children: ReactNode }) {
  return (
    <span className="relative inline-block px-1">
      <span
        aria-hidden="true"
        className="absolute inset-x-0 -inset-y-px origin-left animate-marker-sweep rounded-[3px] bg-marker-verified mix-blend-multiply"
        style={{ animationDelay: `${delay}ms` }}
      />
      <span className="relative">{children}</span>
    </span>
  );
}

/**
 * The papers of an ordinary month: a fee challan, a date sheet and an
 * electricity bill, landing one on top of the other.
 */
export function PaperStack() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto h-[24rem] w-full max-w-[30rem] sm:h-[28rem]"
    >
      <Paper tilt={6} delay={120} className="top-0 right-0 w-[68%]">
        <p className="font-medium">FEE CHALLAN</p>
        <p className="text-ink-soft">Spring semester 2027</p>
        <div className="mt-3 grid gap-0.5 border-t border-dashed border-rule pt-2">
          <Line label="Tuition fee" value="92,500" />
          <Line label="Pay by" value="15 JAN 2027" />
        </div>
      </Paper>

      <Paper tilt={-5} delay={320} className="top-[3.5rem] left-0 w-[70%] sm:top-16">
        <p className="font-medium">DATE SHEET</p>
        <p className="text-ink-soft">Final examinations</p>
        <div className="mt-3 grid gap-0.5 border-t border-dashed border-rule pt-2">
          <Line label="Data Structures" value="MON 11 JAN" />
          <Line label="Linear Algebra" value="WED 13 JAN" />
          <Line label="Pakistan Studies" value="FRI 15 JAN" />
        </div>
      </Paper>

      <Paper
        tilt={2}
        delay={520}
        className="top-[8.5rem] left-[12%] w-[80%] sm:top-[9.5rem]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-ink/70 pb-2">
          <div>
            <p className="font-medium">SAMPLE POWER CO.</p>
            <p className="text-ink-soft">Electricity bill</p>
          </div>
          <p lang="ur" dir="rtl" className="font-urdu text-[14px] leading-nastaliq">
            بجلی کا بل
          </p>
        </div>
        <div className="mt-2 grid gap-1">
          <Line label="Billing month" value="NOV 2026" />
          <Line label="Due date" value={<Marked delay={1300}>24 DEC 2026</Marked>} />
          <Line
            label="Payable within due date"
            value={<Marked delay={1450}>8,450</Marked>}
          />
          <Line label="Payable after due date" value="9,295" />
        </div>
        <span className="absolute -right-3 -bottom-4 inline-block -rotate-6 animate-stamp-down rounded-xs border-2 border-verified bg-sheet/90 px-2 py-0.5 font-sans text-caption font-semibold text-verified [animation-delay:1750ms]">
          Found on page
        </span>
      </Paper>
    </div>
  );
}
