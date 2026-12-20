"use client";

import Image from "next/image";
import { SectionReveal } from "@/components/ui/SectionReveal";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { timelineEntries } from "@/data/experience";
import { skillGroups } from "@/data/skills";
import { NAME, RESUME_SUMMARY, RESUME_URL, SOCIALS } from "@/data/config";
import { cn } from "@/lib/utils";

const linkedIn = SOCIALS.find((s) => s.label === "LinkedIn");

/** The whole résumé on one screen: summary, roles, skills. */
export function Resume() {
  return (
    <section id="resume" className="relative px-6 py-24 md:py-32">
      <div className="mx-auto max-w-6xl">
        <SectionReveal>
          <span className="font-mono text-sm tracking-[0.3em] text-cyan/70">02. RESUME</span>
          <h2 className="mt-3 text-4xl font-bold text-white md:text-5xl">
            The Résumé, in{" "}
            <span className="text-magenta glow-magenta">One Screen</span>
          </h2>
        </SectionReveal>

        <div className="mt-12 grid gap-10 lg:grid-cols-12">
          {/* Summary */}
          <SectionReveal className="lg:col-span-4">
            <div className="flex items-center gap-4">
              <div className="relative h-16 w-16 overflow-hidden rounded-full border border-cyan/30">
                <Image src="/avatar.png" alt={NAME} fill sizes="64px" className="object-cover" />
              </div>
              <div>
                <div className="text-lg font-semibold text-white">{NAME}</div>
                <div className="font-mono text-xs text-white/40">Software Engineer</div>
              </div>
            </div>
            <p className="mt-6 leading-relaxed text-white/60">{RESUME_SUMMARY}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <MagneticButton>
                <a
                  href={RESUME_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-cyan/40 bg-cyan/10 px-5 py-2.5 font-mono text-sm text-cyan transition-all hover:border-cyan/80 hover:bg-cyan/20 hover:shadow-neon-cyan"
                  data-interactive
                >
                  Download PDF <span>↓</span>
                </a>
              </MagneticButton>
              {linkedIn && (
                <MagneticButton>
                  <a
                    href={linkedIn.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-5 py-2.5 font-mono text-sm text-white/70 transition-all hover:border-white/30 hover:text-white"
                    data-interactive
                  >
                    LinkedIn ↗
                  </a>
                </MagneticButton>
              )}
            </div>
          </SectionReveal>

          {/* Roles */}
          <SectionReveal className="lg:col-span-5" delay={0.1}>
            <ol className="space-y-6 border-l border-white/10 pl-6">
              {timelineEntries.map((entry) => (
                <li key={entry.id} className="relative">
                  <span
                    className={cn(
                      "absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full",
                      entry.accentColor === "cyan" ? "bg-cyan shadow-neon-cyan" : "bg-magenta shadow-neon-magenta"
                    )}
                  />
                  <div className="font-mono text-xs text-white/40">
                    {entry.startDate} — {entry.endDate}
                  </div>
                  <div className="mt-1 font-semibold text-white">{entry.title}</div>
                  <div className={cn("text-sm", entry.accentColor === "cyan" ? "text-cyan/80" : "text-magenta/80")}>
                    {entry.organization}
                  </div>
                  {entry.description[0] && (
                    <p className="mt-1 text-sm leading-relaxed text-white/50">{entry.description[0]}</p>
                  )}
                </li>
              ))}
            </ol>
          </SectionReveal>

          {/* Skills */}
          <SectionReveal className="lg:col-span-3" delay={0.2}>
            <div className="space-y-5">
              {skillGroups.map((group) => (
                <div key={group.category}>
                  <div
                    className={cn(
                      "font-mono text-xs tracking-wider",
                      group.accentColor === "cyan" ? "text-cyan/70" : "text-magenta/70"
                    )}
                  >
                    {group.category.toUpperCase()}
                  </div>
                  <div className="mt-2 text-sm leading-relaxed text-white/60">
                    {group.skills.join(" · ")}
                  </div>
                </div>
              ))}
            </div>
          </SectionReveal>
        </div>
      </div>
    </section>
  );
}
