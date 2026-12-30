import { Sheet } from "@/components/ui/sheet";
import { Loading, Skeleton } from "@/components/ui/skeleton";

/** The grouped list the loaded pages use: one card, rows divided by hairlines. */
const group = "divide-y divide-hairline overflow-hidden rounded-lg bg-sheet shadow-sheet";

/** The search field and three rows of one grouped list, shaped like the list that replaces them. */
export function DocumentListLoading() {
  return (
    <Loading label="Loading your documents" className="mt-6">
      <Skeleton className="h-11 w-full rounded-sm" />
      <Skeleton className="mt-8 h-4 w-12" />
      <div className={`mt-2 ${group}`}>
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex gap-3.5 px-4 py-4 sm:gap-4 sm:px-5">
            <Skeleton className="size-10 shrink-0 rounded-sm" />
            <div className="grid flex-1 content-start gap-2">
              <Skeleton className="h-5 w-56 max-w-full" />
              <Skeleton className="h-3.5 w-40 max-w-full" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** A group title and a list of tasks, each with its calendar tile. */
export function TimelineLoading() {
  return (
    <Loading label="Loading your tasks" className="mt-8">
      <Skeleton className="h-6 w-32" />
      <div className={`mt-2 ${group}`}>
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="grid grid-cols-[3rem_1fr] gap-x-3.5 px-4 py-4 sm:gap-x-4 sm:px-5"
          >
            <Skeleton className="h-13 w-12 rounded-sm" />
            <div className="grid content-start gap-2">
              <Skeleton className="h-4.5 w-3/5" />
              <Skeleton className="h-3.5 w-2/5" />
            </div>
          </div>
        ))}
      </div>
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
        <div className={group}>
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="grid gap-2 px-4 py-4 sm:px-5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-5 w-40" />
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}
