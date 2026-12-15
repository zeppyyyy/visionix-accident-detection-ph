export const ClipCardSkeleton = () => (
  <div aria-hidden="true" className="animate-pulse motion-reduce:animate-none">
    <div className="aspect-video w-full rounded-2xl bg-gray-200" />
    <div className="px-1 pt-2.5 space-y-2">
      <div className="h-3 w-3/4 rounded-full bg-gray-200" />
      <div className="h-2.5 w-1/2 rounded-full bg-gray-200/80" />
      <div className="h-2.5 w-1/3 rounded-full bg-gray-200/60" />
    </div>
  </div>
)

export default ClipCardSkeleton
