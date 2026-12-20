"use client";

import dynamic from "next/dynamic";

// The 3D core is WebGL, so it only renders in the browser.
const GpuCore = dynamic(
  () => import("@/components/canvas/GpuCore").then((m) => m.GpuCore),
  { ssr: false }
);

/** Fixed, mouse-reactive 3D background behind every section. */
export function SiteBackground() {
  return <GpuCore className="pointer-events-none fixed inset-0 z-0 h-screen w-full" />;
}
