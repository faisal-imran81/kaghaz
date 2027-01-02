/** One row of the made-up month on the home page. */
export type PileItem = {
  day: string;
  month: string;
  title: string;
  from: string;
  amount?: number;
};

export type ExampleMonth = {
  /** "January": the month the list is about. */
  monthName: string;
  items: PileItem[];
  /** What the papers peeking out from under the list say. */
  papers: { gas: string; challan: string };
};

const SHORT = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** The month `offset` months from year/month (1-12). */
function shift(year: number, month: number, offset: number) {
  const index = year * 12 + (month - 1) + offset;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function daysIn(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * A household's month of bills and notices, made up, dated around `today`
 * (YYYY-MM-DD) so the example never looks months old: this month's bills,
 * then next month's exams and fee.
 */
export function exampleMonth(today: string): ExampleMonth {
  const [year, month] = today.split("-").map(Number) as [number, number];
  const now = { year, month };
  const last = shift(year, month, -1);
  const next = shift(year, month, 1);
  const short = (m: { month: number }) => SHORT[m.month - 1]!;
  const long = (m: { month: number }) => LONG[m.month - 1]!;

  return {
    monthName: long(now),
    items: [
      {
        day: "15",
        month: short(now),
        title: "Pay the internet bill",
        from: `Internet bill, ${long(now)}`,
        amount: 3500,
      },
      {
        day: "20",
        month: short(now),
        title: "Pay the gas bill",
        from: `Gas bill, ${long(last)}`,
        amount: 2340,
      },
      {
        day: "24",
        month: short(now),
        title: "Pay the electricity bill",
        from: `Electricity bill, ${long(last)}`,
        amount: 8450,
      },
      {
        day: String(daysIn(now.year, now.month)),
        month: short(now),
        title: "Pay the water bill",
        from: `Water bill, ${long(last)}`,
        amount: 1725,
      },
      {
        day: "11",
        month: short(next),
        title: "Get ready for the exams",
        from: "Date sheet, final exams",
      },
      {
        day: "15",
        month: short(next),
        title: "Pay the fee challan",
        from: "Fee challan, next semester",
        amount: 92500,
      },
    ],
    papers: {
      gas: `${short(last)}-${last.year}`,
      challan: `${short(next)} ${next.year}`,
    },
  };
}
