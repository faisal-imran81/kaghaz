import { Container } from "@/components/ui/container";

const kinds = [
  {
    title: "Utility bills",
    items: ["Electricity", "Gas", "Water", "Internet and phone"],
    finds:
      "The billing month, the amount, the due date, the amount after it, the company and the reference number.",
  },
  {
    title: "University notices",
    items: ["Fee challans", "Date sheets", "Admission notices", "Any other notice"],
    finds:
      "The deadline, the fee if there is one, who sent it and what it asks you to do.",
  },
];

export function WhatItReads() {
  return (
    <section aria-labelledby="reads-title" className="py-20 sm:py-28">
      <Container>
        <h2 id="reads-title" className="max-w-[20ch] text-h2 sm:text-h1">
          The papers that pile up every month
        </h2>
        <div className="mt-12 grid gap-12 md:grid-cols-2 md:gap-16">
          {kinds.map((kind) => (
            <div key={kind.title} className="border-t border-ink pt-5">
              <h3 className="text-h3">{kind.title}</h3>
              <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-lead">
                {kind.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <p className="mt-5 max-w-reading text-ink-soft">
                <span className="font-medium text-ink">What it finds: </span>
                {kind.finds}
              </p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
