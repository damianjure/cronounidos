import { cn } from "@/lib/utils";

type DivProps = React.ComponentProps<"div">;

// Decorative placeholder block. The surrounding LoadingRegion announces the
// loading state once, so every block is hidden from assistive technology.
function Skeleton({ className, ...props }: DivProps) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("skeleton", className)}
      {...props}
    />
  );
}

// One text line. It occupies exactly one line-height of the text it replaces
// (see .skeleton-text), so swapping it for real text moves nothing.
function SkeletonText({
  width = "100%",
  className,
  style,
  ...props
}: DivProps & { width?: string }) {
  return (
    <Skeleton
      className={cn("skeleton-text", className)}
      style={{ width, ...style }}
      {...props}
    />
  );
}

// A paragraph of `lines` lines; the last one is shorter, like real text.
function SkeletonLines({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: lines }, (_, line) => (
        <SkeletonText
          key={line}
          width={lines > 1 && line === lines - 1 ? "60%" : "100%"}
        />
      ))}
    </div>
  );
}

export { Skeleton, SkeletonText, SkeletonLines };
