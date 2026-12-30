"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, useState } from "react";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";
import { STAGE_HEIGHT, STAGE_WIDTH, StoryStage, storySamples } from "./story-stage";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const steps = [
  {
    title: "Take a photo or upload the PDF",
    body: "A phone photo of the paper works, and so does the PDF from your email or the university portal.",
  },
  {
    title: "It marks where each value is",
    body: "Green where it read the value clearly, yellow where it wants you to look.",
  },
  {
    title: "You check what it found",
    body: "Keep a value, change it, or say it is not on your copy. Nothing counts until you do.",
  },
  {
    title: "It goes on your timeline",
    body: "The date becomes a task, and the paper is explained in a few plain words.",
  },
];

/** Where an element sits inside the stage, ignoring any transforms on the way. */
function offsetIn(el: HTMLElement, stage: HTMLElement) {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== stage) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
}

/** Scales the fixed-size stage down to the width it is given. */
function useStageScale() {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(Math.min(1, entry.contentRect.width / STAGE_WIDTH));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, scale };
}

/**
 * How Kaghaz reads a paper, told as you scroll: the page is framed and
 * scanned, each value is marked, lifted onto a slip and stamped, and the date
 * lands on the timeline. The section pins while the story plays and the scroll
 * position drives it, so scrolling back plays it backwards. People pick which
 * paper to watch: a bill, a fee challan or a date sheet.
 */
export function ReadingStory() {
  const root = useRef<HTMLElement>(null);
  const { ref: frame, scale } = useStageScale();
  const [sampleId, setSampleId] = useState(storySamples[0]!.id);
  const sample = storySamples.find((s) => s.id === sampleId) ?? storySamples[0]!;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          wide: "(min-width: 1024px)",
          // Pinning needs room for the whole stage, and motion has to be welcome.
          motion: "(prefers-reduced-motion: no-preference) and (min-height: 560px)",
        },
        (context) => {
          const { wide, motion } = context.conditions as {
            wide: boolean;
            motion: boolean;
          };
          if (!motion) return;

          const q = gsap.utils.selector(root);
          const stage = q("[data-stage]")[0] as HTMLElement;
          const list = q("[data-steps]")[0] as HTMLElement;
          const items = q("[data-step]");
          // Wide screens show every step and fade the others to faint ink, which
          // still reads; narrow screens show only the current one.
          const tones = getComputedStyle(document.documentElement);
          const resting = wide
            ? { color: tones.getPropertyValue("--color-ink-faint").trim() }
            : { opacity: 0 };
          const current = wide
            ? { color: tones.getPropertyValue("--color-ink").trim() }
            : { opacity: 1 };

          // On narrow screens only the current step shows, in one place.
          if (!wide) list.dataset.stacked = "";

          const tl = gsap.timeline({
            defaults: { ease: "power2.out", duration: 1 },
            scrollTrigger: {
              trigger: q("[data-pin]")[0],
              start: "top top",
              end: () => `+=${wide ? 2800 : 2200}`,
              pin: true,
              scrub: 0.7,
              invalidateOnRefresh: true,
            },
          });

          gsap.set(items.slice(1), resting);
          const showStep = (index: number, at: string) => {
            const before = items[index - 1];
            const next = items[index];
            if (!before || !next) return;
            tl.to(before, { ...resting, duration: 0.4 }, at);
            tl.to(next, { ...current, duration: 0.4 }, at);
          };

          // 1. The bill lands crooked, the camera frames it and reads it top to bottom.
          tl.addLabel("framed")
            .from(q("[data-bill]"), { rotate: -7, x: -24, y: 36, duration: 1.2 }, 0)
            .fromTo(
              q("[data-corner]"),
              { opacity: 0, scale: 1.6 },
              { opacity: 1, scale: 1, duration: 0.8, stagger: 0.08 },
              0.5,
            )
            .fromTo(
              q("[data-scan]"),
              { opacity: 0, y: 0 },
              { opacity: 1, duration: 0.2 },
              1.2,
            )
            .to(q("[data-scan]"), { y: 300, duration: 1.6, ease: "none" }, 1.3)
            .to(q("[data-scan]"), { opacity: 0, duration: 0.3 }, 2.7);

          // 2. A marker stroke over each value it found.
          tl.addLabel("marked", 3);
          showStep(1, "marked");
          tl.from(
            q("[data-marker]"),
            { scaleX: 0, duration: 0.6, stagger: 0.45, ease: "power1.inOut" },
            "marked+=0.2",
          ).to(q("[data-corner]"), { opacity: 0, duration: 0.5 }, "marked+=0.2");

          // 3. The slip slides in and each value flies over from its line, then
          // gets its stamp.
          tl.addLabel("checked", 6);
          showStep(2, "checked");
          tl.from(q("[data-slip]"), { x: 80, opacity: 0, duration: 0.8 }, "checked");
          q("[data-value]").forEach((value, i) => {
            const key = (value as HTMLElement).dataset.value;
            const mark = q(`[data-mark="${key}"]`)[0] as HTMLElement | undefined;
            if (!mark) return;
            const at = `checked+=${0.6 + i * 0.5}`;
            tl.from(
              value,
              {
                x: () =>
                  offsetIn(mark, stage).x - offsetIn(value as HTMLElement, stage).x,
                y: () =>
                  offsetIn(mark, stage).y - offsetIn(value as HTMLElement, stage).y,
                opacity: 0,
                duration: 0.7,
                ease: "power2.inOut",
              },
              at,
            );
          });
          tl.from(
            q("[data-stamp]"),
            { scale: 1.8, opacity: 0, duration: 0.25, stagger: 0.5, ease: "power4.in" },
            "checked+=1.2",
          );

          // 4. The papers step back and the task comes forward, then the bill
          // is said in plain words, one word at a time.
          tl.addLabel("planned", 10);
          showStep(3, "planned");
          tl.to(
            q("[data-bill-frame], [data-slip]"),
            { y: -20, opacity: 0.5, duration: 0.8 },
            "planned",
          )
            .from(q("[data-task]"), { y: 90, opacity: 0, duration: 0.9 }, "planned+=0.2")
            .from(
              q("[data-word]"),
              { opacity: 0.12, duration: 0.15, stagger: 0.08, ease: "none" },
              "planned+=1",
            )
            .addLabel("done", "+=0.4");

          // The progress rule beside the steps fills as the story plays.
          tl.fromTo(
            q("[data-progress]"),
            { scaleY: 0 },
            { scaleY: 1, ease: "none", duration: tl.duration() },
            0,
          );

          // Late font loads move text, which moves the measured offsets.
          document.fonts?.ready.then(() => ScrollTrigger.refresh());

          return () => {
            delete list.dataset.stacked;
          };
        },
      );
    },
    // A new paper is a new story: the old timeline and pin are undone first.
    { scope: root, dependencies: [sampleId], revertOnUpdate: true },
  );

  return (
    <section ref={root} aria-labelledby="story-title" className="bg-sunk/60">
      <div data-pin className="flex min-h-svh items-center py-10 lg:py-16">
        <Container className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-16 lg:gap-y-6">
          <h2 id="story-title" className="font-serif text-h3 sm:text-h2 lg:self-end">
            How Kaghaz reads your papers
          </h2>

          <div role="group" aria-label="Paper to read" className="flex flex-wrap gap-2">
            {storySamples.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={option.id === sample.id}
                onClick={() => setSampleId(option.id)}
                className={cn(
                  "duration-quick h-9 rounded-md border px-3.5 text-small font-medium transition-colors ease-paper",
                  option.id === sample.id
                    ? "border-ink bg-ink text-sheet"
                    : "border-rule-strong bg-sheet text-ink hover:border-ink",
                )}
              >
                {option.name}
              </button>
            ))}
          </div>

          <div
            ref={frame}
            aria-hidden="true"
            className="mx-auto w-full max-w-[600px] overflow-hidden lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:overflow-visible"
            style={{ height: STAGE_HEIGHT * scale }}
          >
            <div
              className="origin-top-left"
              style={{ width: STAGE_WIDTH, transform: `scale(${scale})` }}
            >
              <StoryStage key={sample.id} sample={sample} />
            </div>
          </div>

          <div className="relative lg:col-start-1 lg:self-start">
            <span
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-0 hidden w-0.5 bg-rule lg:block"
            />
            <span
              data-progress
              aria-hidden="true"
              className="absolute top-1 bottom-1 left-0 hidden w-0.5 origin-top bg-ink lg:block"
            />
            <ol
              data-steps
              className="grid gap-6 data-stacked:*:col-start-1 data-stacked:*:row-start-1 lg:pl-8"
            >
              {steps.map((step, i) => (
                <li
                  key={step.title}
                  data-step
                  className="grid grid-cols-[2rem_1fr] gap-x-2 text-ink"
                >
                  <span className="font-serif text-h4 figures">{i + 1}</span>
                  <div>
                    <h3 className="font-serif text-h4">{step.title}</h3>
                    <p className="mt-1 max-w-[34ch]">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </div>
    </section>
  );
}
