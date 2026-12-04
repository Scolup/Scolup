import { Skeleton } from "@/components/ui/skeleton"

const HEIGHTS = [140, 90, 180, 110, 150, 100]

export function PostItsSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto w-full max-w-7xl columns-1 gap-3 px-4 py-4 sm:columns-2 lg:columns-3 2xl:columns-4"
    >
      {HEIGHTS.map((height, index) => (
        <Skeleton
          key={index}
          className="mb-3 w-full break-inside-avoid rounded-2xl"
          style={{ height }}
        />
      ))}
    </div>
  )
}
