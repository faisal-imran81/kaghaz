import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader, AppHeaderFallback } from "@/components/app/app-header";
import { LoadError } from "@/components/app/load-error";
import { TimelineLoading } from "@/components/app/page-loading";
import { AddTaskForm } from "@/components/tasks/add-task-form";
import { ShareLink } from "@/components/share/share-link";
import { CalendarLink } from "@/components/tasks/calendar-link";
import { TaskTimeline, type TimelineTask } from "@/components/tasks/task-timeline";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Sheet } from "@/components/ui/sheet";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { formatLongDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { groupTasks } from "@/lib/tasks/timeline";
import { confirmedValue } from "@/lib/documents/payment";

export const metadata: Metadata = { title: "Timeline" };

export default function TimelinePage() {
  return (
    <>
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader current="timeline" />
      </Suspense>
      <main id="main" tabIndex={-1} className="outline-none">
        <Container className="py-10 sm:py-14">
          <div className="max-w-reading">
            <h1 className="text-h1">Coming up</h1>
            <p className="mt-2 text-ink-soft">
              What to pay and when, from the bills and notices you checked, with anything
              you add yourself.
            </p>
          </div>
          {/* Tasks on the left; ways to use them beside, so the page fills a wide screen. */}
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-12">
            <div className="min-w-0">
              <Suspense fallback={<TimelineLoading />}>
                <Timeline />
              </Suspense>
            </div>
            <div className="grid gap-10 lg:mt-8">
              <section aria-labelledby="your-calendar">
                <h2 id="your-calendar" className="font-sans text-lead font-semibold">
                  In your calendar
                </h2>
                <Sheet className="mt-2">
                  <Suspense
                    fallback={
                      <Loading label="Loading your calendar link">
                        <Skeleton className="h-4 w-full max-w-md" />
                        <Skeleton className="mt-4 h-8 w-44" />
                      </Loading>
                    }
                  >
                    <CalendarSection />
                  </Suspense>
                </Sheet>
              </section>

              <section aria-labelledby="share-family">
                <h2 id="share-family" className="font-sans text-lead font-semibold">
                  Share with family
                </h2>
                <Sheet className="mt-2">
                  <Suspense
                    fallback={
                      <Loading label="Loading your share link">
                        <Skeleton className="h-4 w-full max-w-md" />
                        <Skeleton className="mt-4 h-8 w-44" />
                      </Loading>
                    }
                  >
                    <ShareSection />
                  </Suspense>
                </Sheet>
              </section>

              <section aria-labelledby="add-task">
                <h2 id="add-task" className="font-sans text-lead font-semibold">
                  Add your own
                </h2>
                <Sheet className="mt-2">
                  <p className="text-small text-ink-soft">
                    For anything that did not come on paper.
                  </p>
                  <div className="mt-4">
                    <AddTaskForm />
                  </div>
                </Sheet>
              </section>
            </div>
          </div>
        </Container>
      </main>
    </>
  );
}

async function Timeline() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login?next=/timeline");

  // Row level security returns only this person's tasks.
  const { data, error } = await supabase
    .from("tasks")
    .select(
      "id, title, due_on, amount, done_at, source, document_id, created_at, documents(title, status, extracted_fields(key, value, person_choice, person_value))",
    )
    // Only the reference is shown, so leave the other values in the database.
    .eq("documents.extracted_fields.key", "reference_number");

  if (error) {
    return <LoadError title="Your tasks could not be loaded" className="mt-8" />;
  }

  // A document whose answers are being changed again waits off the timeline,
  // so it never shows values the person is no longer sure of.
  const tasks: TimelineTask[] = data
    .filter((task) => task.documents === null || task.documents.status === "confirmed")
    .map(({ documents, ...task }) => ({
      ...task,
      source: task.source as TimelineTask["source"],
      documentTitle: documents?.title ?? null,
      // What the bank or wallet app asks for, as the person confirmed it.
      reference:
        confirmedValue(
          documents?.extracted_fields.find((field) => field.key === "reference_number"),
        )?.trim() || null,
    }));

  if (tasks.length === 0) {
    return (
      <Sheet className="mt-8">
        <h2 className="text-h4">Nothing to do yet</h2>
        <p className="mt-2 text-ink-soft">
          When you check the values on a bill or a notice, what to pay and by when shows
          up here.
        </p>
        <ButtonLink href="/documents/new" variant="secondary" className="mt-5">
          Upload a document
        </ButtonLink>
      </Sheet>
    );
  }

  return (
    <div className="mt-8">
      <TaskTimeline groups={groupTasks(tasks)} />
    </div>
  );
}

async function CalendarSection() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("calendar_feeds")
    .select("created_at")
    .maybeSingle();
  return <CalendarLink since={data ? formatLongDate(new Date(data.created_at)) : null} />;
}

async function ShareSection() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("share_links")
    .select("created_at")
    .maybeSingle();
  // Not knowing must not look like having none: making one would replace the
  // link the family already has.
  if (error) return <LoadError title="Your share link could not be loaded" />;
  return <ShareLink since={data ? formatLongDate(new Date(data.created_at)) : null} />;
}
