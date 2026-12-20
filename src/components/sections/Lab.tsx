"use client";

import dynamic from "next/dynamic";
import { SectionReveal } from "@/components/ui/SectionReveal";
import { LAB_INTRO } from "@/data/config";

// WebGL only runs in the browser, so these load on the client.
const ParticleField = dynamic(
  () => import("@/components/lab/ParticleField").then((m) => m.ParticleField),
  { ssr: false, loading: () => <DemoPlaceholder /> }
);
const ShaderPlayground = dynamic(
  () => import("@/components/lab/ShaderPlayground").then((m) => m.ShaderPlayground),
  { ssr: false, loading: () => <DemoPlaceholder /> }
);

function DemoPlaceholder() {
  return (
    <div className="flex aspect-[16/9] w-full items-center justify-center rounded-2xl border border-white/10 bg-surface/60 font-mono text-xs text-white/30">
      warming up the GPU…
    </div>
  );
}

const demos = [
  {
    index: "01",
    title: "Particle Field",
    accent: "text-cyan",
    body: "Up to a million points. Every position is computed in the vertex shader each frame from nothing but the vertex index, so there is no CPU loop and no vertex buffer.",
    Component: ParticleField,
  },
  {
    index: "02",
    title: "Shader Playground",
    accent: "text-magenta",
    body: "Edit the GLSL and it recompiles as you type. Shadertoy-style uniforms: iTime, iResolution and iMouse. Break it on purpose and the compiler error shows up below.",
    Component: ShaderPlayground,
  },
];

export function Lab() {
  return (
    <section id="lab" className="relative px-6 py-24 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionReveal>
          <span className="font-mono text-sm tracking-[0.3em] text-cyan/70">01. LAB</span>
          <h2 className="mt-3 text-4xl font-bold text-white md:text-5xl">
            Running on Your{" "}
            <span className="text-cyan glow-cyan">GPU</span>
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/60">{LAB_INTRO}</p>
        </SectionReveal>

        <div className="mt-16 space-y-20">
          {demos.map(({ index, title, accent, body, Component }) => (
            <SectionReveal key={title}>
              <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between md:gap-10">
                <h3 className="text-2xl font-bold text-white md:text-3xl">
                  <span className={`mr-3 font-mono text-base ${accent}`}>{index} /</span>
                  {title}
                </h3>
                <p className="max-w-xl text-sm leading-relaxed text-white/50">{body}</p>
              </div>
              <Component />
            </SectionReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
