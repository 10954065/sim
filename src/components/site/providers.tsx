"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { BagProvider } from "@/components/bag/bag-provider";

/** App-wide client providers: the bag, and motion that respects "reduce motion". */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <BagProvider>{children}</BagProvider>
    </MotionConfig>
  );
}
