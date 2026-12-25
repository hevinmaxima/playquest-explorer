export const gridClass = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,17.5rem),1fr))] gap-4';

export function GridSkeleton() {
  return (
    <div aria-hidden className={gridClass}>
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} className="rounded-2xl border bg-surface p-4">
          <div className="flex gap-3">
            <div className="skeleton size-16 rounded-[22%]" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="skeleton h-4 w-4/5" />
              <div className="skeleton h-3 w-1/2" />
              <div className="skeleton h-5 w-16" />
            </div>
          </div>
          <div className="skeleton mt-4 h-5 w-3/4" />
          <div className="skeleton mt-4 h-5 w-full" />
        </div>
      ))}
    </div>
  );
}
