"use client";

import dynamic from "next/dynamic";
import type { CoreVariant } from "@/components/canvas/GpuCore";

// The 3D core is WebGL, so it only renders in the browser.
const GpuCore = dynamic(
  () => import("@/components/canvas/GpuCore").then((m) => m.GpuCore),
  { ssr: false }
);

/**
 * Fixed 3D background behind every section. With a mouse, it reacts to the cursor;
 * on touch screens, a lighter version drifts on its own and ripples where you tap.
 */
export function SiteBackground({ variant = "home" }: { variant?: CoreVariant }) {
  return (
    <GpuCore
      variant={variant}
      className="pointer-events-none fixed inset-0 z-0 h-screen w-full"
    />
  );
}
