type SlipRow = {
  label: string;
  value: string;
  emphasis?: boolean;
};

const rows: SlipRow[] = [
  { label: "Pay by", value: "24 December 2026", emphasis: true },
  { label: "Amount", value: "Rs 8,450", emphasis: true },
  { label: "After due date", value: "Rs 8,920" },
  { label: "Reference no.", value: "07 12345 6789012" },
];

/** A static example of what Kaghaz pulls out of one electricity bill. */
export function BillSlip() {
  return (
    <figure className="w-full max-w-sm">
      <div className="rounded-b-md bg-sheet perforated px-6 pt-8 pb-6 shadow-[0_1px_0_var(--color-rule),0_12px_24px_-16px_rgb(30_42_90/0.35)]">
        <p className="font-serif text-lg">Electricity bill, November</p>
        <dl className="mt-4 divide-y divide-dashed divide-[var(--color-rule)] border-t border-dashed border-rule">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-baseline justify-between gap-4 py-2.5"
            >
              <dt className="text-sm text-ink-soft">{row.label}</dt>
              <dd
                className={
                  row.emphasis ? "font-semibold text-stamp tabular-nums" : "tabular-nums"
                }
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 border-l-2 border-ink pl-3 text-sm leading-relaxed">
          Task added: pay the electricity bill before 24 December.
        </p>
      </div>
      <figcaption className="mt-3 text-sm text-ink-soft">
        An example of what Kaghaz finds on one bill.
      </figcaption>
    </figure>
  );
}
