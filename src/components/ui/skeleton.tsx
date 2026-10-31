import { cn } from "@/lib/utils";

// Decorative placeholder block. Parents announce the loading state once
// (see PageSkeleton), so every block is hidden from assistive technology.
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("skeleton", className)}
      {...props}
    />
  );
}

// Text line sized in `em` so it inherits the line height of the text it replaces.
function SkeletonText({
  width = "100%",
  className,
  ...props
}: React.ComponentProps<"div"> & { width?: string }) {
  return (
    <Skeleton
      className={cn("skeleton-text", className)}
      style={{ width }}
      {...props}
    />
  );
}

export { Skeleton, SkeletonText };
