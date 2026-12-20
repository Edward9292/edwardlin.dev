"use client";

import { useEffect, useRef, useState } from "react";
import { useWebGL2, GLScene } from "@/hooks/useWebGL2";
import { compileProgram, GLSL_CAMERA, GLSL_HASH } from "@/lib/gl/webgl";

const VERTEX = /* glsl */ `#version 300 es
precision highp float;

uniform float uTime;
uniform vec2 uRot;
uniform float uAspect;
uniform float uSphereCount;
uniform float uRingCount;
uniform float uPixelRatio;
uniform vec2 uOffset;   // clip-space shift, so the core can slide aside on scroll
uniform vec3 uPointer;  // xy in clip space, z = 1 while the mouse is over the page
uniform vec4 uRipple;   // touch screens: xy = tap in clip space, z = tap time, w = strength
uniform float uSizeScale;

out vec3 vColor;
out float vAlpha;

${GLSL_HASH}
${GLSL_CAMERA}

float hash3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x),
        mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x),
        mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

const vec3 CYAN = vec3(0.0, 0.96, 1.0);
const vec3 MAGENTA = vec3(1.0, 0.0, 0.43);

void main() {
  float id = float(gl_VertexID);
  vec3 p;
  vec3 col;
  float size;

  if (id < uSphereCount) {
    // Fibonacci sphere, displaced by animated 3D noise.
    float i = id + 0.5;
    float phi = acos(1.0 - 2.0 * i / uSphereCount);
    float theta = 3.14159265 * (1.0 + sqrt(5.0)) * i;
    vec3 dir = vec3(cos(theta) * sin(phi), cos(phi), sin(theta) * sin(phi));
    float n = noise(dir * 2.2 + vec3(0.0, uTime * 0.35, 0.0));
    // One noise lookup per point; a fixed random size stands in for the second one.
    float n2 = rnd(uint(gl_VertexID) * 7u + 3u);
    p = dir * (1.0 + 0.3 * n + 0.04 * n2);
    col = mix(CYAN, MAGENTA, smoothstep(0.35, 0.75, n));
    size = 1.5 + 1.8 * n2;
  } else {
    // Three tilted orbit rings.
    float j = id - uSphereCount;
    float perRing = uRingCount / 3.0;
    float ring = floor(j / perRing);
    float k = j - ring * perRing;
    float dirSign = mod(ring, 2.0) * 2.0 - 1.0;
    float a = k / perRing * 6.2831853 + uTime * (0.15 + ring * 0.07) * dirSign;
    float jitter = rnd(uint(gl_VertexID)) - 0.5;
    float radius = 1.8 + ring * 0.3 + 0.05 * jitter;
    p = vec3(cos(a) * radius, 0.03 * jitter, sin(a) * radius);
    p = rotX(0.45 + ring * 0.55) * rotY(ring * 1.1) * p;
    col = mod(ring, 2.0) > 0.5 ? MAGENTA : CYAN;
    size = 1.1;
  }

  p = rotX(uRot.y) * rotY(uRot.x) * p;
  p.z -= 4.8;

  vec4 clip = project(p, uAspect);
  clip.xy += uOffset * clip.w;

  // Points scatter away from the mouse and light up near it.
  vec2 ndc = clip.xy / clip.w;
  vec2 toPoint = ndc - uPointer.xy;
  toPoint.x *= uAspect;
  float falloff = exp(-dot(toPoint, toPoint) * 10.0) * uPointer.z;
  vec2 push = normalize(toPoint + 1e-5) * falloff * 0.14;
  push.x /= uAspect;
  clip.xy += push * clip.w;

  // Touch screens: a ring that spreads out from the last tap and fades.
  float age = uTime - uRipple.z;
  vec2 fromTap = ndc - uRipple.xy;
  fromTap.x *= uAspect;
  float dist = length(fromTap);
  float front = age * 1.4;
  float wave = exp(-pow((dist - front) * 9.0, 2.0)) * exp(-age * 1.6) * uRipple.w * step(0.0, age);
  vec2 ripplePush = normalize(fromTap + 1e-5) * wave * 0.06;
  ripplePush.x /= uAspect;
  clip.xy += ripplePush * clip.w;

  float glow = max(falloff, wave);
  gl_Position = clip;
  gl_PointSize = size * uSizeScale * uPixelRatio * (4.8 / -p.z) * (1.0 + glow * 1.2);
  vColor = mix(col, vec3(1.0), glow * 0.5);
  vAlpha = clamp(1.5 - (-p.z - 3.4) * 0.55, 0.12, 1.0) * (1.0 + glow);
}
`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;

in vec3 vColor;
in float vAlpha;
uniform float uIntensity;
out vec4 outColor;

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  if (d > 0.25) discard;
  float a = smoothstep(0.25, 0.0, d) * vAlpha * uIntensity;
  outColor = vec4(vColor * a, a);
}
`;

interface CoreScene extends GLScene {
  pointCount: number;
}

/** "home" is bright behind the hero; "page" starts calm, aside and dim, for pages that open on text. */
export type CoreVariant = "home" | "page";

/** Phones and tablets: no hover and a coarse pointer. They get the light version. */
function isTouchDevice() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(hover: none) and (pointer: coarse)").matches ||
    window.innerWidth < 768
  );
}

/**
 * Site background: a noise-displaced sphere of points with orbit rings,
 * drawn from gl_VertexID alone (no vertex buffers). It follows the mouse,
 * scatters under the cursor, and slides aside and dims as the page scrolls.
 */
export function GpuCore({
  className,
  variant = "home",
  fallback,
}: {
  className?: string;
  variant?: CoreVariant;
  /** Shown instead if WebGL2 isn't available. */
  fallback?: React.ReactNode;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({ x: 0, y: 0, active: 0 });
  const scroll = useRef(0);
  // Last tap on a touch screen, in clip space, with the scene time it happened at.
  const tap = useRef({ x: 0, y: 0, pending: false });
  const [lite] = useState(isTouchDevice);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      pointer.current.active = 1;
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      // Measure against the canvas, since phone toolbars make it taller than innerHeight.
      const rect = canvasRef.current?.getBoundingClientRect();
      const w = rect?.width || window.innerWidth;
      const h = rect?.height || window.innerHeight;
      tap.current.x = ((e.clientX - (rect?.left ?? 0)) / w) * 2 - 1;
      tap.current.y = -(((e.clientY - (rect?.top ?? 0)) / h) * 2 - 1);
      tap.current.pending = true;
    };
    const onLeave = (e: MouseEvent) => {
      if (!e.relatedTarget) pointer.current.active = 0;
    };
    const onScroll = () => {
      scroll.current = window.scrollY / Math.max(1, window.innerHeight);
    };
    onScroll();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("mouseout", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseout", onLeave);
    };
  }, []);

  const { supported } = useWebGL2<CoreScene>(canvasRef, (gl) => {
    const { program, error } = compileProgram(gl, VERTEX, FRAGMENT);
    if (!program) {
      console.error(error);
      return null;
    }

    // Touch screens get far fewer points, slightly bigger so the shape still reads.
    const sphereCount = lite ? 3200 : 14000;
    const ringCount = lite ? 1200 : 4000;
    const total = sphereCount + ringCount;
    const sizeScale = lite ? 1.35 : 1.0;

    const vao = gl.createVertexArray();
    const u = {
      time: gl.getUniformLocation(program, "uTime"),
      rot: gl.getUniformLocation(program, "uRot"),
      aspect: gl.getUniformLocation(program, "uAspect"),
      sphereCount: gl.getUniformLocation(program, "uSphereCount"),
      ringCount: gl.getUniformLocation(program, "uRingCount"),
      pixelRatio: gl.getUniformLocation(program, "uPixelRatio"),
      intensity: gl.getUniformLocation(program, "uIntensity"),
      offset: gl.getUniformLocation(program, "uOffset"),
      pointer: gl.getUniformLocation(program, "uPointer"),
      ripple: gl.getUniformLocation(program, "uRipple"),
      sizeScale: gl.getUniformLocation(program, "uSizeScale"),
    };

    const rot = { x: 0, y: 0 };
    const glow = { active: 0, scroll: 0 };
    const ripple = { x: 0, y: 0, start: -100 };

    return {
      pointCount: total,
      frame({ time, dt, width, height, dpr }) {
        if (tap.current.pending) {
          tap.current.pending = false;
          ripple.x = tap.current.x;
          ripple.y = tap.current.y;
          ripple.start = time;
        }

        // On touch screens there is no mouse, so the core just drifts slowly on its own.
        const targetX = lite
          ? time * 0.06
          : time * 0.08 + pointer.current.x * 0.6;
        const targetY = lite ? Math.sin(time * 0.15) * 0.2 : pointer.current.y * 0.35;
        const ease = dt > 0 ? 1 - Math.exp(-dt * 3) : 1;
        rot.x += (targetX - rot.x) * ease;
        rot.y += (targetY - rot.y) * ease;
        glow.active += (pointer.current.active - glow.active) * ease;
        glow.scroll += (Math.min(scroll.current, 1.5) - glow.scroll) * ease;

        // Past the hero, slide the core aside and dim it a lot, so text on top reads clearly.
        // Pages that open on text ("page") start in that calm state.
        const t = variant === "page" ? 1 : Math.min(glow.scroll / 0.8, 1);
        const wide = width / height > 1.2;
        const offsetX = wide ? t * 0.7 : 0;
        const offsetY = wide ? 0 : t * 0.45;
        const top = lite ? 0.42 : 0.48;
        const calm = lite ? 0.1 : 0.12;
        const intensity = top + (calm - top) * t;
        // The mouse glow fades too, so it can't flare up behind a paragraph.
        const pointerStrength = glow.active * (1 - t * 0.7);
        const rippleStrength = lite ? 1 - t * 0.5 : 0;

        gl.viewport(0, 0, width, height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);

        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.uniform1f(u.time, time);
        gl.uniform2f(u.rot, rot.x, rot.y);
        gl.uniform1f(u.aspect, width / height);
        gl.uniform1f(u.sphereCount, sphereCount);
        gl.uniform1f(u.ringCount, ringCount);
        gl.uniform1f(u.pixelRatio, dpr);
        gl.uniform1f(u.intensity, intensity);
        gl.uniform2f(u.offset, offsetX, offsetY);
        gl.uniform3f(u.pointer, pointer.current.x, -pointer.current.y, lite ? 0 : pointerStrength);
        gl.uniform4f(u.ripple, ripple.x, ripple.y, ripple.start, rippleStrength);
        gl.uniform1f(u.sizeScale, sizeScale);
        gl.drawArrays(gl.POINTS, 0, total);
      },
      dispose() {
        gl.deleteVertexArray(vao);
        gl.deleteProgram(program);
      },
    };
  }, lite ? { maxDpr: 1, maxFps: 30 } : { maxDpr: 1.25, maxFps: 60 });

  if (!supported) return <>{fallback ?? null}</>;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className ?? "pointer-events-none fixed inset-0 h-screen w-full"}
    />
  );
}
