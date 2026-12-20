"use client";

import { useEffect, useRef } from "react";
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
    float n2 = noise(dir * 5.0 - uTime * 0.2);
    p = dir * (1.0 + 0.3 * n + 0.06 * n2);
    col = mix(CYAN, MAGENTA, smoothstep(0.35, 0.75, n));
    size = 1.4 + 2.0 * n2;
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

  gl_Position = project(p, uAspect);
  gl_PointSize = size * uPixelRatio * (4.8 / -p.z);
  vColor = col;
  vAlpha = clamp(1.5 - (-p.z - 3.4) * 0.55, 0.12, 1.0);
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

/**
 * Hero background: a noise-displaced sphere of points with orbit rings,
 * drawn from gl_VertexID alone (no vertex buffers).
 */
export function GpuCore({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const { supported } = useWebGL2<CoreScene>(canvasRef, (gl) => {
    const { program, error } = compileProgram(gl, VERTEX, FRAGMENT);
    if (!program) {
      console.error(error);
      return null;
    }

    const small = window.innerWidth < 768;
    const sphereCount = small ? 12000 : 26000;
    const ringCount = small ? 3600 : 7200;
    const total = sphereCount + ringCount;

    const vao = gl.createVertexArray();
    const u = {
      time: gl.getUniformLocation(program, "uTime"),
      rot: gl.getUniformLocation(program, "uRot"),
      aspect: gl.getUniformLocation(program, "uAspect"),
      sphereCount: gl.getUniformLocation(program, "uSphereCount"),
      ringCount: gl.getUniformLocation(program, "uRingCount"),
      pixelRatio: gl.getUniformLocation(program, "uPixelRatio"),
      intensity: gl.getUniformLocation(program, "uIntensity"),
    };

    const rot = { x: 0, y: 0 };

    return {
      pointCount: total,
      frame({ time, dt, width, height, dpr }) {
        const targetX = time * 0.08 + pointer.current.x * 0.6;
        const targetY = pointer.current.y * 0.35;
        const ease = 1 - Math.exp(-dt * 3);
        rot.x += (targetX - rot.x) * (dt > 0 ? ease : 1);
        rot.y += (targetY - rot.y) * (dt > 0 ? ease : 1);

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
        gl.uniform1f(u.intensity, 0.55);
        gl.drawArrays(gl.POINTS, 0, total);
      },
      dispose() {
        gl.deleteVertexArray(vao);
        gl.deleteProgram(program);
      },
    };
  });

  if (!supported) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className ?? "pointer-events-none absolute inset-0 h-full w-full"}
    />
  );
}
