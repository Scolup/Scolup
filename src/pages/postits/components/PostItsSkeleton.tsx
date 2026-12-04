import { Skeleton } from "@/components/ui/skeleton"

const HEIGHTS = [140, 90, 180, 110, 150, 100]

export function PostItsSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto flex w-full max-w-7xl flex-wrap items-start justify-center gap-3 px-4 py-4"
    >
      {HEIGHTS.map((height, index) => (
        <div
          key={index}
          className="w-full min-w-0 sm:w-[calc(50%_-_0.375rem)] lg:w-[calc(33.333%_-_0.5rem)] 2xl:w-[calc(25%_-_0.5625rem)]"
        >
          <Skeleton className="w-full rounded-2xl" style={{ height }} />
        </div>
      ))}
    </div>
  )
}
