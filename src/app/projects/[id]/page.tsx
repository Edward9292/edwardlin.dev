import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { projects, getProject } from "@/data/projects";
import { SiteBackground } from "@/components/canvas/SiteBackground";
import { NAME } from "@/data/config";
import { cn } from "@/lib/utils";

type Params = Promise<{ id: string }>;

export function generateStaticParams() {
  return projects.map((p) => ({ id: p.id }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const project = getProject(id);
  if (!project) return {};
  return {
    title: `${project.title} | ${NAME}`,
    description: project.description,
    openGraph: {
      title: `${project.title} | ${NAME}`,
      description: project.description,
      type: "article",
      images: project.gallery?.[0] ? [{ url: project.gallery[0].src }] : undefined,
    },
  };
}

export default async function ProjectPage({ params }: { params: Params }) {
  const { id } = await params;
  const project = getProject(id);
  if (!project) notFound();

  const magenta = project.accentColor === "magenta";
  const accentText = magenta ? "text-magenta" : "text-cyan";
  const accentBorder = magenta ? "border-magenta/40" : "border-cyan/40";
  const gallery = project.gallery ?? [];
  const isPairs = gallery.length > 0 && gallery.every((g) => g.shape === "square");

  // Other projects, for the "next" link at the bottom.
  const index = projects.findIndex((p) => p.id === project.id);
  const next = projects.length > 1 ? projects[(index + 1) % projects.length] : undefined;

  return (
    <main className="relative">
      <SiteBackground variant="page" />

      <div className="relative z-10 mx-auto max-w-4xl px-6 pb-24 pt-32">
        <Link
          href="/#projects"
          className="font-mono text-xs text-white/40 transition-colors hover:text-white"
          data-interactive
        >
          ← All projects
        </Link>

        {/* Header */}
        <header className="mt-8">
          <div className="mb-4 flex items-center gap-3 font-mono text-xs">
            <span className="text-white/30">{project.year}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5",
                magenta ? "bg-magenta/10 text-magenta" : "bg-cyan/10 text-cyan"
              )}
            >
              {project.category}
            </span>
          </div>
          <h1 className={cn("text-4xl font-bold tracking-tight md:text-5xl", accentText)}>
            {project.title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-white/70">
            {project.description}
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            {project.techStack.map((tech) => (
              <span
                key={tech}
                className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-xs text-white/60"
              >
                {tech}
              </span>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            {project.githubUrl && (
              <a
                href={project.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "rounded border px-4 py-2 font-mono text-xs transition-colors hover:bg-white/5",
                  accentBorder,
                  accentText
                )}
                data-interactive
              >
                GitHub ↗
              </a>
            )}
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border border-white/20 px-4 py-2 font-mono text-xs text-white/70 transition-colors hover:bg-white/5"
                data-interactive
              >
                Live ↗
              </a>
            )}
            {project.links?.map((link) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border border-white/20 px-4 py-2 font-mono text-xs text-white/70 transition-colors hover:bg-white/5"
                data-interactive
              >
                {link.label} ↗
              </a>
            ))}
          </div>
        </header>

        {/* Gallery */}
        {gallery.length > 0 && (
          <section className="mt-16" aria-label="Images">
            {isPairs ? (
              <div className="grid grid-cols-2 gap-4 md:gap-6">
                {gallery.map((img) => (
                  <figure key={img.src}>
                    <div className="overflow-hidden rounded-lg border border-white/10 bg-black/40">
                      <Image
                        src={img.src}
                        alt={img.alt}
                        width={img.width}
                        height={img.height}
                        className="h-auto w-full [image-rendering:auto]"
                        sizes="(min-width: 896px) 420px, 50vw"
                      />
                    </div>
                    {img.caption && (
                      <figcaption className="mt-2 font-mono text-xs text-white/40">
                        {img.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            ) : (
              <div className="-mx-6 flex snap-x gap-6 overflow-x-auto px-6 pb-4 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
                {gallery.map((img, i) => (
                  <figure key={img.src} className="w-56 shrink-0 snap-center md:w-auto">
                    <div className="overflow-hidden rounded-[1.75rem] border-4 border-white/10 bg-black/60 shadow-[0_0_40px_rgba(0,245,255,0.08)]">
                      <Image
                        src={img.src}
                        alt={img.alt}
                        width={img.width}
                        height={img.height}
                        className="h-auto w-full"
                        sizes="(min-width: 768px) 280px, 224px"
                        priority={i === 0}
                      />
                    </div>
                    {img.caption && (
                      <figcaption className="mt-3 text-center font-mono text-xs text-white/40">
                        {img.caption}
                      </figcaption>
                    )}
                  </figure>
                ))}
              </div>
            )}
          </section>
        )}

        {/* About + highlights */}
        <div className="mt-16 grid gap-12 md:grid-cols-5">
          {project.about && project.about.length > 0 && (
            <section className="md:col-span-3">
              <h2 className="mb-4 font-mono text-xs uppercase tracking-widest text-white/40">
                About
              </h2>
              <div className="space-y-4 leading-relaxed text-white/70">
                {project.about.map((para) => (
                  <p key={para}>{para}</p>
                ))}
              </div>
            </section>
          )}
          {project.highlights && project.highlights.length > 0 && (
            <section className="md:col-span-2">
              <h2 className="mb-4 font-mono text-xs uppercase tracking-widest text-white/40">
                Highlights
              </h2>
              <ul className="space-y-3 text-sm leading-relaxed text-white/60">
                {project.highlights.map((h) => (
                  <li key={h} className="flex gap-3">
                    <span className={cn("mt-2 h-1 w-1 shrink-0 rounded-full", magenta ? "bg-magenta" : "bg-cyan")} />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Next project */}
        {next && next.id !== project.id && (
          <div className="mt-24 border-t border-white/10 pt-8">
            <span className="font-mono text-xs text-white/30">Next project</span>
            <Link
              href={`/projects/${next.id}`}
              className={cn(
                "mt-2 block text-2xl font-semibold transition-opacity hover:opacity-80",
                next.accentColor === "magenta" ? "text-magenta" : "text-cyan"
              )}
              data-interactive
            >
              {next.title} →
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
