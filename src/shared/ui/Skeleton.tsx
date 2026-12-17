type SkeletonProps = { rows?: number; className?: string };

function Skeleton({ rows = 3, className = "" }: SkeletonProps) {
  return (
    <div className={`flex flex-col gap-3 ${className}`} aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className={`motion-shimmer h-3.5 rounded ${
            index === 0 ? "w-1/3" : "w-full"
          }`}
        />
      ))}
    </div>
  );
}

export default Skeleton;
