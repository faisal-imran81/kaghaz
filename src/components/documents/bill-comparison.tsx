import { cn } from "@/lib/cn";
import { percentChange, type Comparison, type MonthPoint } from "@/lib/documents/compare";
import { formatMonth, formatRupees } from "@/lib/format";

const units = (value: number) => `${value.toLocaleString("en-PK")} units`;

const rupeesOrUnits = (value: number, measure: Comparison["measure"]) =>
  measure === "amount" ? formatRupees(value) : units(value);

/**
 * This bill against the months printed in its own history table: a sentence
 * that says what changed, and a quiet bar chart with this month in ink.
 */
export function BillComparison({ comparison }: { comparison: Comparison }) {
  const { points, measure, previous, lastYear, rank, ranked } = comparison;
  const current = points.at(-1)!;
  const now = current[measure];

  const lines: { text: string; tone?: "up" | "down" }[] = [];
  if (now !== null && previous?.[measure] != null) {
    const before = previous[measure]!;
    const difference = now - before;
    const percent = percentChange(now, before);
    const name = formatMonth(previous.month).split(" ")[0];
    lines.push(
      difference === 0
        ? { text: `The same as ${name}.` }
        : {
            text: `${rupeesOrUnits(Math.abs(difference), measure)} ${difference > 0 ? "more" : "less"} than ${name}${
              percent !== null && percent !== 0
                ? `, ${difference > 0 ? "up" : "down"} ${Math.abs(percent)}%`
                : ""
            }.`,
            tone: difference > 0 ? "up" : "down",
          },
    );
  }
  if (measure === "amount" && current.units !== null && previous?.units != null) {
    const difference = current.units - previous.units;
    const name = formatMonth(previous.month).split(" ")[0];
    lines.push({
      text:
        difference === 0
          ? `${units(current.units)}, the same as ${name}.`
          : `${units(current.units)}, ${Math.abs(difference).toLocaleString("en-PK")} ${difference > 0 ? "more" : "fewer"} than ${name}.`,
    });
  }
  if (now !== null && lastYear?.[measure] != null) {
    const difference = now - lastYear[measure]!;
    lines.push({
      text:
        difference === 0
          ? `The same as ${formatMonth(lastYear.month)}.`
          : `${rupeesOrUnits(Math.abs(difference), measure)} ${difference > 0 ? "more" : "less"} than ${formatMonth(lastYear.month)}.`,
    });
  }
  if (rank) {
    lines.push({
      text:
        measure === "amount"
          ? `The ${rank} bill of the ${ranked} months shown.`
          : `The ${rank} use of the ${ranked} months shown.`,
      tone: rank === "highest" ? "up" : "down",
    });
  }

  const [lead, ...rest] = lines;

  return (
    <section aria-labelledby="bill-comparison" className="mt-10 max-w-reading">
      <h2 id="bill-comparison" className="text-h3">
        Compared with earlier months
      </h2>
      {lead ? (
        <p
          className={cn(
            "mt-3 font-serif text-lead",
            lead.tone === "up" && "text-stamp",
            lead.tone === "down" && "text-verified",
          )}
        >
          {lead.text}
        </p>
      ) : null}
      {rest.length > 0 ? (
        <ul className="mt-2 grid gap-1 text-ink-soft">
          {rest.map((line) => (
            <li key={line.text}>{line.text}</li>
          ))}
        </ul>
      ) : null}

      <MonthBars points={points} measure={measure} />

      <details className="mt-4 text-small">
        <summary className="cursor-pointer text-ink-soft hover:text-ink">
          See the months as a table
        </summary>
        <table className="mt-3 w-full text-left figures">
          <caption className="sr-only">
            {measure === "amount" ? "Bill amount" : "Units used"} by month
          </caption>
          <thead className="text-ink-soft">
            <tr className="border-b border-rule">
              <th scope="col" className="py-1 font-normal">
                Month
              </th>
              <th scope="col" className="py-1 text-right font-normal">
                Units
              </th>
              <th scope="col" className="py-1 text-right font-normal">
                Bill
              </th>
            </tr>
          </thead>
          <tbody>
            {points.toReversed().map((point) => (
              <tr
                key={point.month}
                className={cn(
                  "border-b border-rule/60",
                  point.current && "font-semibold",
                )}
              >
                <th scope="row" className="py-1 font-normal">
                  {formatMonth(point.month)}
                  {point.current ? " (this bill)" : ""}
                </th>
                <td className="py-1 text-right">
                  {point.units !== null ? point.units.toLocaleString("en-PK") : "-"}
                </td>
                <td className="py-1 text-right">
                  {point.amount !== null ? formatRupees(point.amount) : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <p className="mt-3 text-caption text-ink-soft">
        Earlier months come from the table printed on this bill. Kaghaz keeps a month only
        if its numbers are on that line.
      </p>
    </section>
  );
}

/**
 * One bar per month, this bill's in ink and labelled, the rest in a quiet
 * gray. The table above carries every value, so the chart is hidden from
 * screen readers; hovering a bar shows its month and value.
 */
function MonthBars({
  points,
  measure,
}: {
  points: MonthPoint[];
  measure: Comparison["measure"];
}) {
  const values = points.map((point) => point[measure] ?? 0);
  const max = Math.max(...values, 1);
  const peak = values.indexOf(max);

  return (
    <div aria-hidden="true" className="mt-6">
      <div className="flex h-44 items-end gap-0.5 border-b border-rule pt-6">
        {points.map((point, index) => {
          const value = point[measure];
          const height = value === null ? 0 : Math.max((value / max) * 100, 2);
          // This bill, and the highest month unless it sits right next to
          // this bill, where the two labels would run into each other.
          const labelled = point.current || (index === peak && peak < points.length - 2);
          return (
            <div
              key={point.month}
              className="group relative flex h-full flex-1 items-end justify-center"
            >
              <span
                className={cn(
                  "relative block w-full max-w-6 rounded-t-xs transition-opacity",
                  point.current ? "bg-ink" : "bg-rule-strong group-hover:opacity-80",
                  value === null && "bg-transparent",
                )}
                style={{ height: `${height}%` }}
              >
                {labelled && value !== null ? (
                  // Outside the bar, so the bar keeps its true height.
                  <span
                    className={cn(
                      "absolute bottom-full mb-1 text-caption whitespace-nowrap figures",
                      // Edge labels lean inwards so they never leave the chart.
                      index === 0
                        ? "left-0"
                        : index === points.length - 1
                          ? "right-0"
                          : "left-1/2 -translate-x-1/2",
                      point.current ? "font-semibold text-ink" : "text-ink-soft",
                    )}
                  >
                    {measure === "amount"
                      ? formatRupees(value)
                      : value.toLocaleString("en-PK")}
                  </span>
                ) : null}
              </span>
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-sm bg-ink px-2 py-1 text-caption whitespace-nowrap text-sheet figures shadow-sheet group-hover:block">
                {formatMonth(point.month)}
                <br />
                {point.amount !== null ? formatRupees(point.amount) : "No amount"}
                {point.units !== null ? `, ${units(point.units)}` : ""}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex gap-0.5">
        {points.map((point) => (
          <span
            key={point.month}
            className={cn(
              "flex-1 pt-1 text-center text-caption",
              point.current ? "font-semibold text-ink" : "text-ink-faint",
            )}
          >
            <span className="sm:hidden">
              {formatMonth(point.month, "short").charAt(0)}
            </span>
            <span className="hidden sm:inline">{formatMonth(point.month, "short")}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
