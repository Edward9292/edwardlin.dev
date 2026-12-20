"use client";

import { useEffect, useRef } from "react";

const CYAN = "0,245,255";
const MAGENTA = "255,0,110";

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  phase: number;
}

interface Ripple {
  x: number;
  y: number;
  start: number;
}

/**
 * Light background for phones and low-power machines: a plain 2D canvas with
 * a few dozen slowly drifting dots, faint lines between close neighbours, and
 * a ripple where you tap. No WebGL, 1x pixel ratio, at most 30 frames a second,
 * and it stops drawing whenever the tab is hidden.
 */
export function AmbientField({
  className,
  variant = "home",
}: {
  className?: string;
  variant?: "home" | "page";
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const FRAME_MS = 1000 / 30;
    const LINK = 110; // px: dots closer than this get a faint line

    let w = 0;
    let h = 0;
    let dots: Dot[] = [];
    const ripples: Ripple[] = [];

    const makeDots = () => {
      // About one dot per 9,000 px², capped, so small phones stay cheap.
      const count = Math.min(70, Math.max(28, Math.round((w * h) / 9000)));
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 14,
        vy: (Math.random() - 0.5) * 14,
        r: 0.8 + Math.random() * 1.4,
        color: Math.random() < 0.25 ? MAGENTA : CYAN,
        phase: Math.random() * Math.PI * 2,
      }));
    };

    // Only resize the buffer when the width changes or the height grows a lot,
    // so phone toolbars sliding in and out while you scroll don't trigger it.
    const resize = () => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (cw === w && Math.abs(ch - h) < 150) return;
      const first = w === 0;
      w = cw;
      h = ch;
      canvas.width = w;
      canvas.height = h;
      if (first || dots.length === 0) makeDots();
      draw(0, 0);
    };

    let scrollT = variant === "page" ? 1 : 0;
    const onScroll = () => {
      if (variant === "page") return;
      scrollT = Math.min(1, window.scrollY / Math.max(1, window.innerHeight * 0.8));
      // Opacity on the canvas element is cheap: the browser composites it, no redraw needed.
      canvas.style.opacity = String(1 - scrollT * 0.65);
    };

    const onDown = (e: PointerEvent) => {
      if (reduceMotion) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      ripples.push({ x, y, start: performance.now() });
      if (ripples.length > 3) ripples.shift();
      // Nudge nearby dots outward.
      for (const d of dots) {
        const dx = d.x - x;
        const dy = d.y - y;
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 160) {
          const k = (1 - dist / 160) * 60;
          d.vx += (dx / dist) * k;
          d.vy += (dy / dist) * k;
        }
      }
      wake();
    };

    function draw(time: number, dt: number) {
      ctx!.clearRect(0, 0, w, h);
      const base = variant === "page" ? 0.35 : 0.6;

      // Move.
      for (const d of dots) {
        // A gentle sideways sway on top of the drift, and friction on tap pushes.
        const sway = Math.sin(time * 0.0004 + d.phase) * 4;
        d.x += (d.vx + sway) * dt;
        d.y += d.vy * dt;
        const speed = Math.hypot(d.vx, d.vy);
        if (speed > 8) {
          d.vx *= 0.94;
          d.vy *= 0.94;
        }
        if (d.x < -10) d.x = w + 10;
        else if (d.x > w + 10) d.x = -10;
        if (d.y < -10) d.y = h + 10;
        else if (d.y > h + 10) d.y = -10;
      }

      // Lines between close neighbours.
      ctx!.lineWidth = 0.6;
      for (let i = 0; i < dots.length; i++) {
        const a = dots[i];
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > LINK * LINK) continue;
          const alpha = (1 - Math.sqrt(d2) / LINK) * 0.18 * base;
          ctx!.strokeStyle = `rgba(${CYAN},${alpha.toFixed(3)})`;
          ctx!.beginPath();
          ctx!.moveTo(a.x, a.y);
          ctx!.lineTo(b.x, b.y);
          ctx!.stroke();
        }
      }

      // Dots.
      for (const d of dots) {
        const twinkle = 0.6 + 0.4 * Math.sin(time * 0.0015 + d.phase);
        ctx!.fillStyle = `rgba(${d.color},${(base * twinkle).toFixed(3)})`;
        ctx!.beginPath();
        ctx!.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Tap ripples: a ring that grows and fades over about a second.
      const now = performance.now();
      for (let i = ripples.length - 1; i >= 0; i--) {
        const age = (now - ripples[i].start) / 1000;
        if (age > 1.1) {
          ripples.splice(i, 1);
          continue;
        }
        ctx!.strokeStyle = `rgba(${CYAN},${((1 - age / 1.1) * 0.5).toFixed(3)})`;
        ctx!.lineWidth = 1.2;
        ctx!.beginPath();
        ctx!.arc(ripples[i].x, ripples[i].y, 12 + age * 140, 0, Math.PI * 2);
        ctx!.stroke();
      }
    }

    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      raf = 0;
      if (document.hidden) return;
      if (last && now - last < FRAME_MS - 2) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      draw(now, dt);
      if (!reduceMotion) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (raf || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };

    resize();
    onScroll();
    if (variant === "page") canvas.style.opacity = "0.55";

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("visibilitychange", wake);
    if (reduceMotion) draw(0, 0);
    else wake();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [variant]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}
