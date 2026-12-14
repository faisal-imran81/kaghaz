import { Container } from "@/components/ui/container";
import { StatusStamp, type Status } from "@/components/ui/status-stamp";

const promises: { status: Status; text: string }[] = [
  {
    status: "verified",
    text: "Read clearly, and Kaghaz can show you the exact line it came from.",
  },
  {
    status: "review",
    text: "Something looked off, like a blurry digit. It waits for you to check it.",
  },
  {
    status: "unknown",
    text: "Not on the page. Kaghaz says so instead of making a number up.",
  },
];

export function NoGuessing() {
  return (
    <section
      aria-labelledby="honest-title"
      className="border-y border-rule bg-sheet py-20 sm:py-28"
    >
      <Container className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)] lg:gap-20">
        <div>
          <h2 id="honest-title" className="max-w-[16ch] text-h2 sm:text-h1">
            It tells you how sure it is
          </h2>
          <p className="mt-5 max-w-[42ch] text-lead text-ink-soft">
            A wrong due date costs a late fee, so every value carries a stamp. Your
            documents stay private to your account; the database itself enforces it.
          </p>
        </div>
        <dl className="divide-y divide-dashed divide-rule self-center border-y border-dashed border-rule">
          {promises.map((promise) => (
            <div
              key={promise.status}
              className="grid gap-2 py-5 sm:grid-cols-[9.5rem_1fr] sm:items-baseline sm:gap-6"
            >
              <dt>
                <StatusStamp status={promise.status} />
              </dt>
              <dd>{promise.text}</dd>
            </div>
          ))}
        </dl>
      </Container>
    </section>
  );
}
