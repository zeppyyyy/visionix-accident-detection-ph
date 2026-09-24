// frontend/src/pages/reports/components/ReportsSkeleton.tsx
// Same grids and rough card sizes as the real page, so nothing jumps when data arrives.
const Block = ({ className = '' }: { className?: string }) => (
  <div className={`animate-pulse rounded-2xl border border-gray-100 bg-white ${className}`} />
)

export const ReportsSkeleton = () => (
  <div className="space-y-8" role="status" aria-label="Loading report">
    <div className="h-14 max-w-3xl animate-pulse rounded-xl bg-gray-100" />
    <div className="grid auto-rows-fr grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => <Block key={i} className="h-44" />)}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <Block className="h-80 lg:col-span-8" />
      <Block className="h-80 lg:col-span-4" />
    </div>
    <div className="grid auto-rows-fr grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
      {[0, 1, 2, 3, 4].map((i) => <Block key={i} className="h-36" />)}
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Block className="h-72" />
      <Block className="h-72" />
    </div>
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {[0, 1, 2].map((i) => <Block key={i} className="h-80" />)}
    </div>
    <Block className="h-96" />
  </div>
)

export default ReportsSkeleton
