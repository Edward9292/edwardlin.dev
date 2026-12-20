"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { CoreVariant } from "@/components/canvas/GpuCore";
import { prefersLightBackground } from "@/lib/device";

// Both backgrounds only render in the browser, and each loads only when it's used.
const GpuCore = dynamic(
  () => import("@/components/canvas/GpuCore").then((m) => m.GpuCore),
  { ssr: false }
);
const AmbientField = dynamic(
  () => import("@/components/canvas/AmbientField").then((m) => m.AmbientField),
  { ssr: false }
);

const CLASS = "pointer-events-none fixed inset-0 z-0 h-screen w-full";

/**
 * Fixed animated background behind every section.
 * Desktops with a mouse get the WebGL particle core, which reacts to the cursor.
 * Phones, tablets and low-power machines get a light 2D field of drifting dots
 * that ripples where you tap.
 */
export function SiteBackground({ variant = "home" }: { variant?: CoreVariant }) {
  const [mode, setMode] = useState<"gl" | "light" | null>(null);

  useEffect(() => {
    setMode(prefersLightBackground() ? "light" : "gl");
  }, []);

  if (mode === null) return null;
  const light = <AmbientField variant={variant} className={CLASS} />;
  if (mode === "light") return light;
  return <GpuCore variant={variant} className={CLASS} fallback={light} />;
}
