import { Container } from "@/components/ui/container";

const questions = [
  {
    q: "Does a phone photo work?",
    a: "Yes. Lay the paper flat in good light and take the photo from above. A PDF from your email or the university portal works too. Photos take up to a minute to read; PDFs take a few seconds.",
  },
  {
    q: "Can it read the Urdu on my bill?",
    a: "It reads the English printed on bills and challans, which is where the amount, the dates and the reference number are. Lines written only in Urdu are not read yet.",
  },
  {
    q: "Does Kaghaz pay the bill for me?",
    a: "No. It tells you how much and by when. You pay the way you always do: at the bank, in your banking app or at a shop.",
  },
  {
    q: "What if it reads something wrong?",
    a: "You see every value next to the line it came from, and you keep it, change it, or say it is not on your copy. Nothing goes on your list until you have checked it.",
  },
  {
    q: "Who can see my papers?",
    a: "Only you. Files are stored privately, and the database only ever returns your own rows to your account.",
  },
];

export function Questions() {
  return (
    <section aria-labelledby="questions-title" className="py-20 sm:py-28">
      <Container className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,40rem)] lg:gap-20">
        <h2 id="questions-title" className="max-w-[14ch] font-serif text-h2 sm:text-h1">
          Before you start
        </h2>
        <div className="divide-y divide-rule border-y border-rule">
          {questions.map((item) => (
            <details key={item.q} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-4 text-lead font-medium [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden="true"
                  className="duration-base font-serif text-h3 leading-none text-ink-soft transition-transform ease-paper group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="max-w-[60ch] pb-5 text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
