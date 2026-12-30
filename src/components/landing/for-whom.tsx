import { Container } from "@/components/ui/container";

const places = [
  {
    title: "At home",
    papers: "Electricity, gas, water, internet and phone bills",
    body: "For your own house and for your parents’ meters too. Each bill lands on the list with its last date, and the amount it grows to if that date slips by.",
  },
  {
    title: "At university",
    papers: "Fee challans, date sheets, admission and scholarship notices",
    body: "The last day to pay the challan, the first paper of the exams and the deadline to apply sit on the same list as the bills, so nothing waits in a WhatsApp group.",
  },
];

export function ForWhom() {
  return (
    <section aria-labelledby="whom-title" className="py-20 sm:py-28">
      <Container>
        <h2 id="whom-title" className="max-w-[22ch] font-serif text-h2 sm:text-h1">
          For whoever keeps the papers in the house
        </h2>
        <div className="mt-12 grid gap-12 md:grid-cols-2 md:gap-16">
          {places.map((place) => (
            <div key={place.title} className="border-t border-ink pt-5">
              <h3 className="font-serif text-h3">{place.title}</h3>
              <p className="mt-2 text-lead font-medium">{place.papers}</p>
              <p className="mt-3 max-w-[52ch] text-ink-soft">{place.body}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}
