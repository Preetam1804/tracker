import { Suspense } from "react";
import { WorkoutTrackerApp } from "@/components/WorkoutTrackerApp";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#090d16] text-sm text-slate-400">
          Loading workout tracker...
        </div>
      }
    >
      <WorkoutTrackerApp />
    </Suspense>
  );
}
