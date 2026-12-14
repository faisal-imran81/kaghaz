import { Sheet } from "@/components/ui/sheet";
import { Loading, Skeleton } from "@/components/ui/skeleton";

/** Three document rows, shaped like the list that replaces them. */
export function DocumentListLoading() {
  return (
    <Loading label="Loading your documents" className="mt-8">
      <div className="grid gap-3">
        {[0, 1, 2].map((row) => (
          <Sheet key={row} className="flex flex-wrap items-center justify-between gap-4">
            <div className="grid gap-2">
              <Skeleton className="h-5 w-56 max-w-full" />
              <Skeleton className="h-3.5 w-28" />
            </div>
            <Skeleton className="h-3.5 w-40" />
          </Sheet>
        ))}
      </div>
    </Loading>
  );
}

/** A heading and a sheet of tasks, each with its date in the margin. */
export function TimelineLoading() {
  return (
    <Loading label="Loading your tasks" className="mt-8">
      <Skeleton className="h-6 w-40" />
      <Sheet className="mt-3">
        <div className="divide-y divide-dashed divide-rule">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="grid grid-cols-[3.5rem_1fr] gap-x-4 py-4 first:pt-0 last:pb-0 sm:grid-cols-[4rem_1fr]"
            >
              <div className="grid gap-1.5">
                <Skeleton className="h-7 w-8" />
                <Skeleton className="h-3 w-7" />
              </div>
              <div className="grid content-start gap-2">
                <Skeleton className="h-4.5 w-3/5" />
                <Skeleton className="h-3.5 w-2/5" />
              </div>
            </div>
          ))}
        </div>
      </Sheet>
    </Loading>
  );
}

/** The title, its details line and the slip of found values. */
export function DocumentLoading() {
  return (
    <Loading label="Loading the document" className="mt-3">
      <Skeleton className="h-10 w-80 max-w-full" />
      <Skeleton className="mt-3 h-4 w-64 max-w-full" />
      <Sheet perforated className="mt-8 max-w-reading">
        <Skeleton className="h-5 w-48" />
        <div className="mt-4 divide-y divide-dashed divide-rule border-t border-dashed border-rule">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center justify-between gap-4 py-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </Sheet>
    </Loading>
  );
}

/** The picture of the page beside the list of values to check. */
export function ReviewLoading() {
  return (
    <Loading label="Loading the values">
      <Skeleton className="h-10 w-80 max-w-full" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
        <Skeleton className="aspect-[3/4] w-full rounded-md" />
        <div className="grid gap-3">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <Sheet key={row} className="grid gap-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-5 w-40" />
            </Sheet>
          ))}
        </div>
      </div>
    </Loading>
  );
}
