import { motion } from "framer-motion";
import { cn } from "../lib/utils";

export function Skeleton({ className, ...props }) {
  return (
    <motion.div
      initial={{ opacity: 0.5 }}
      animate={{ opacity: 1 }}
      transition={{ repeat: Infinity, duration: 1.5, repeatType: "reverse" }}
      className={cn("bg-muted rounded-md", className)}
      {...props}
    />
  );
}

export function BallotSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="card p-4 space-y-3">
          <div className="flex justify-between items-center">
            <div className="space-y-2">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
            <Skeleton className="h-6 w-16" />
          </div>
          <Skeleton className="h-2 w-full mt-4" />
        </div>
      ))}
    </div>
  );
}
