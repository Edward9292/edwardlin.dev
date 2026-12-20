"use client";

import { useEffect, useRef, useState } from "react";
import { useWebGL2, GLScene } from "@/hooks/useWebGL2";
import { compileProgram, GLSL_CAMERA, GLSL_HASH } from "@/lib/gl/webgl";
import { cn } from "@/lib/utils";

const MAX_POINTS = 1_000_000;

const MODES = [
  { id: 0, label: "Galaxy" },
  { id: 1, label: "Vortex" },
  { id: 2, label: "Ripple" },
] as const;

const COUNT_STEPS = [10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000];

const VERTEX = /* glsl */ `#version 300 es
precision highp float;

uniform float uTime;
uniform float uCount;
uniform int uMode;
uniform vec2 uRot;
uniform float uAspect;
uniform float uPixelRatio;
uniform vec3 uPointer; // xy in clip space, z = 1 when hovering

out vec3 vColor;
out float vAlpha;

${GLSL_HASH}
${GLSL_CAMERA}

const vec3 CYAN = vec3(0.0, 0.96, 1.0);
const vec3 MAGENTA = vec3(1.0, 0.0, 0.43);

void main() {
  uint uid = uint(gl_VertexID);
  float id = float(gl_VertexID);
  float h1 = rnd(uid * 3u);
  float h2 = rnd(uid * 3u + 1u);
  float h3 = rnd(uid * 3u + 2u);
  vec3 p;
  vec3 col;
  float size = 1.0;

  if (uMode == 0) {
    // Spiral galaxy: three arms, inner stars orbit faster.
    float arm = floor(h1 * 3.0);
    float r = pow(h2, 0.6) * 2.2;
    float a = arm / 3.0 * 6.2831853 + r * 2.4 - uTime * (0.6 / (0.4 + r));
    float spread = (h3 - 0.5) * 0.35 * (1.0 + r);
    float y = (rnd(uid * 7u + 5u) - 0.5) * 0.16 * (2.4 - r);
    p = vec3(cos(a + spread) * r, y, sin(a + spread) * r);
    col = mix(vec3(1.0, 0.92, 1.0), mix(CYAN, MAGENTA, smoothstep(0.3, 1.8, r)), smoothstep(0.0, 0.5, r));
  } else if (uMode == 1) {
    // Vortex: a funnel that spins faster near the bottom.
    float y = h1 * 3.0 - 1.5;
    float r = 0.12 + (y + 1.5) * 0.42 + h2 * 0.22;
    float a = h3 * 6.2831853 + uTime * (2.4 - (y + 1.5) * 0.55);
    p = vec3(cos(a) * r, y + 0.05 * sin(a * 3.0 + uTime), sin(a) * r);
    col = mix(MAGENTA, CYAN, (y + 1.5) / 3.0);
  } else {
    // Ripple: a grid of points shaped by interfering waves.
    float side = floor(sqrt(uCount));
    if (id >= side * side) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }
    vec2 uv = vec2(mod(id, side), floor(id / side)) / side * 2.0 - 1.0;
    float d = length(uv);
    float y = 0.28 * sin(d * 12.0 - uTime * 2.5) * exp(-d * 1.3)
            + 0.07 * sin(uv.x * 7.0 + uTime) * cos(uv.y * 5.0 - uTime * 0.7);
    p = vec3(uv.x * 2.2, y, uv.y * 2.2);
    col = mix(CYAN, MAGENTA, smoothstep(-0.12, 0.25, y));
    size = 1.2;
  }

  p = rotX(0.5 + uRot.y) * rotY(uRot.x) * p;
  p.z -= 5.2;

  vec4 clip = project(p, uAspect);

  // Push points away from the pointer, in screen space.
  vec2 ndc = clip.xy / clip.w;
  vec2 toPoint = ndc - uPointer.xy;
  toPoint.x *= uAspect;
  float falloff = exp(-dot(toPoint, toPoint) * 14.0) * uPointer.z;
  vec2 push = normalize(toPoint + 1e-5) * falloff * 0.16;
  push.x /= uAspect;
  clip.xy += push * clip.w;

  gl_Position = clip;
  gl_PointSize = size * uPixelRatio * (5.2 / clip.w) * (1.0 + falloff * 1.5);
  vColor = mix(col, vec3(1.0), falloff * 0.6);
  vAlpha = clamp(45000.0 / uCount, 0.12, 1.0);
}
`;

const FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
out vec4 outColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.25, 0.0, dot(c, c)) * vAlpha;
  outColor = vec4(vColor * a, a);
}
`;

interface Controls {
  count: number;
  mode: number;
}

export function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [count, setCount] = useState(250_000);
  const [mode, setMode] = useState<number>(0);
  const [fps, setFps] = useState<number | null>(null);

  const controls = useRef<Controls>({ count, mode });
  const pointer = useRef({ x: 0, y: 0, active: 0 });
  const drag = useRef({ down: false, lastX: 0, lastY: 0, rotX: 0, rotY: 0 });

  // Start lighter on phones.
  useEffect(() => {
    if (window.innerWidth < 768) setCount(100_000);
  }, []);

  const { supported, requestRender } = useWebGL2(canvasRef, (gl) => {
    const { program, error } = compileProgram(gl, VERTEX, FRAGMENT);
    if (!program) {
      console.error(error);
      return null;
    }
    const vao = gl.createVertexArray();
    const u = {
      time: gl.getUniformLocation(program, "uTime"),
      count: gl.getUniformLocation(program, "uCount"),
      mode: gl.getUniformLocation(program, "uMode"),
      rot: gl.getUniformLocation(program, "uRot"),
      aspect: gl.getUniformLocation(program, "uAspect"),
      pixelRatio: gl.getUniformLocation(program, "uPixelRatio"),
      pointer: gl.getUniformLocation(program, "uPointer"),
    };

    let frames = 0;
    let acc = 0;

    const scene: GLScene = {
      frame({ time, dt, width, height, dpr }) {
        const c = controls.current;
        const d = drag.current;
        if (!d.down) d.rotX += dt * 0.05;

        gl.viewport(0, 0, width, height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(program);
        gl.bindVertexArray(vao);
        gl.uniform1f(u.time, time);
        gl.uniform1f(u.count, c.count);
        gl.uniform1i(u.mode, c.mode);
        gl.uniform2f(u.rot, d.rotX, d.rotY);
        gl.uniform1f(u.aspect, width / height);
        gl.uniform1f(u.pixelRatio, dpr);
        gl.uniform3f(u.pointer, pointer.current.x, pointer.current.y, pointer.current.active);
        gl.drawArrays(gl.POINTS, 0, Math.min(c.count, MAX_POINTS));

        if (dt > 0) {
          frames += 1;
          acc += dt;
          if (acc >= 0.5) {
            setFps(Math.round(frames / acc));
            frames = 0;
            acc = 0;
          }
        }
      },
      dispose() {
        gl.deleteVertexArray(vao);
        gl.deleteProgram(program);
      },
    };
    return scene;
  });

  useEffect(() => {
    controls.current = { count, mode };
    requestRender();
  }, [count, mode, requestRender]);

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointer.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.current.y = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    pointer.current.active = 1;
    const d = drag.current;
    if (d.down) {
      d.rotX += (e.clientX - d.lastX) * 0.006;
      d.rotY = Math.max(-0.9, Math.min(0.9, d.rotY + (e.clientY - d.lastY) * 0.004));
      d.lastX = e.clientX;
      d.lastY = e.clientY;
    }
    requestRender();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drag.current.down = true;
    drag.current.lastX = e.clientX;
    drag.current.lastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerUp = () => {
    drag.current.down = false;
  };

  const onPointerLeave = () => {
    pointer.current.active = 0;
    drag.current.down = false;
    requestRender();
  };

  const stepIndex = Math.max(0, COUNT_STEPS.indexOf(count));

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-surface/60 backdrop-blur">
      <div className="relative aspect-[4/3] w-full sm:aspect-[16/9]">
        {supported ? (
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full touch-none"
            onPointerMove={onPointerMove}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerLeave}
            data-interactive
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center font-mono text-sm text-white/40">
            Your browser doesn&apos;t support WebGL2, so this demo can&apos;t run here.
          </div>
        )}

        <div className="pointer-events-none absolute left-4 top-4 font-mono text-xs text-white/50">
          <div>
            <span className="text-cyan">{count.toLocaleString("en-US")}</span> points
          </div>
          <div>{fps !== null ? `${fps} fps` : "—"}</div>
        </div>
        <div className="pointer-events-none absolute bottom-4 right-4 hidden font-mono text-xs text-white/30 sm:block">
          drag to rotate · hover to disturb
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t border-white/10 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={cn(
                "rounded-lg border px-3 py-1.5 font-mono text-xs transition-all",
                mode === m.id
                  ? "border-cyan/60 bg-cyan/10 text-cyan"
                  : "border-white/10 text-white/50 hover:border-white/30 hover:text-white"
              )}
              data-interactive
            >
              {m.label}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-3 font-mono text-xs text-white/50">
          <span>Points</span>
          <input
            type="range"
            min={0}
            max={COUNT_STEPS.length - 1}
            step={1}
            value={stepIndex}
            onChange={(e) => setCount(COUNT_STEPS[Number(e.target.value)])}
            className="w-40 accent-[#00f5ff]"
            aria-label="Number of points"
            data-interactive
          />
        </label>
      </div>
    </div>
  );
}
