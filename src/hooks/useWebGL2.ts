"use client";

import { RefObject, useEffect, useRef, useState } from "react";

export interface GLFrameInfo {
  /** Seconds since the scene started (frozen when the user prefers reduced motion). */
  time: number;
  /** Seconds since the previous frame. */
  dt: number;
  /** Drawing-buffer size in device pixels. */
  width: number;
  height: number;
  /** Device-pixel ratio actually used for the drawing buffer. */
  dpr: number;
}

export interface GLScene {
  frame: (info: GLFrameInfo) => void;
  dispose: () => void;
}

interface Options {
  /** Cap on devicePixelRatio, to keep fill-rate sane on 3x phones. */
  maxDpr?: number;
  /** Cap on frames per second (0 = no cap). Lower caps save battery and heat on phones. */
  maxFps?: number;
}

/**
 * Owns a WebGL2 context and a render loop for one canvas.
 * The loop pauses when the canvas is off screen or the tab is hidden,
 * and renders a single still frame when the user prefers reduced motion.
 */
export function useWebGL2<S extends GLScene>(
  canvasRef: RefObject<HTMLCanvasElement>,
  create: (gl: WebGL2RenderingContext) => S | null,
  { maxDpr = 1.5, maxFps = 0 }: Options = {}
) {
  const sceneRef = useRef<S | null>(null);
  const createRef = useRef(create);
  const renderRef = useRef<() => void>(() => {});
  const [supported, setSupported] = useState(true);

  createRef.current = create;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: true,
      powerPreference: "high-performance",
    });
    if (!gl) {
      setSupported(false);
      return;
    }

    let scene: S | null = null;
    try {
      scene = createRef.current(gl);
    } catch (err) {
      console.error(err);
    }
    if (!scene) {
      setSupported(false);
      return;
    }
    const activeScene = scene;
    sceneRef.current = activeScene;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 1;
    let height = 1;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
    };
    resize();

    let visible = true;
    let raf = 0;
    let last = performance.now();
    let time = 0;

    const minFrameMs = maxFps > 0 ? 1000 / maxFps : 0;

    const tick = (now: number) => {
      raf = 0;
      // Skip this display frame if it comes sooner than the fps cap allows.
      if (minFrameMs && now - last < minFrameMs - 2 && !reduceMotion) {
        if (visible && !document.hidden) raf = requestAnimationFrame(tick);
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!reduceMotion) time += dt;
      activeScene.frame({ time, dt, width, height, dpr });
      if (!reduceMotion && visible && !document.hidden) {
        raf = requestAnimationFrame(tick);
      }
    };

    const schedule = () => {
      if (raf || !visible || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    renderRef.current = schedule;

    const ro = new ResizeObserver(() => {
      resize();
      schedule();
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
        schedule();
      },
      { rootMargin: "200px" }
    );
    io.observe(canvas);

    document.addEventListener("visibilitychange", schedule);
    schedule();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      activeScene.dispose();
      sceneRef.current = null;
      renderRef.current = () => {};
    };
  }, [canvasRef, maxDpr, maxFps]);

  /** Ask for a redraw (needed when motion is reduced and something changed). */
  const requestRender = () => renderRef.current();

  return { sceneRef, supported, requestRender };
}
