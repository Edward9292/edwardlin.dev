"use client";

import { useEffect, useRef, useState } from "react";
import { useWebGL2, GLScene } from "@/hooks/useWebGL2";
import { compileProgram } from "@/lib/gl/webgl";
import { SHADER_PRESETS } from "./shaderPresets";
import { cn } from "@/lib/utils";

const VERTEX = /* glsl */ `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

// Keep this header's line count in HEADER_LINES so error line numbers match the editor.
const HEADER = `#version 300 es
precision highp float;
uniform vec3 iResolution;
uniform float iTime;
uniform vec4 iMouse;
out vec4 outColor_;
`;
const HEADER_LINES = HEADER.split("\n").length - 1;

const FOOTER = `
void main() {
  vec4 c = vec4(0.0, 0.0, 0.0, 1.0);
  mainImage(c, gl_FragCoord.xy);
  outColor_ = vec4(c.rgb, 1.0);
}
`;

function remapErrors(log: string): string {
  return log
    .replace(/(ERROR|WARNING):\s*\d+:(\d+):/g, (_m, kind: string, line: string) => {
      const n = Number(line) - HEADER_LINES;
      return `${kind}: line ${n > 0 ? n : line}:`;
    })
    .replace(/\u0000/g, "")
    .trim();
}

interface PlaygroundScene extends GLScene {
  setSource: (source: string) => { error: string | null; ms: number };
}

export function ShaderPlayground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [presetId, setPresetId] = useState(SHADER_PRESETS[0].id);
  const [source, setSource] = useState(SHADER_PRESETS[0].source);
  const [status, setStatus] = useState<{ error: string | null; ms: number } | null>(null);
  const mouse = useRef({ x: 0, y: 0, active: 0 });

  const { sceneRef, supported, requestRender } = useWebGL2<PlaygroundScene>(
    canvasRef,
    (gl) => {
      const vao = gl.createVertexArray();
      let current: {
        program: WebGLProgram;
        res: WebGLUniformLocation | null;
        time: WebGLUniformLocation | null;
        mouse: WebGLUniformLocation | null;
      } | null = null;

      const scene: PlaygroundScene = {
        setSource(src) {
          const start = performance.now();
          const { program, error } = compileProgram(gl, VERTEX, HEADER + src + FOOTER);
          const ms = performance.now() - start;
          if (!program) return { error: remapErrors(error ?? "Compile failed"), ms };
          if (current) gl.deleteProgram(current.program);
          current = {
            program,
            res: gl.getUniformLocation(program, "iResolution"),
            time: gl.getUniformLocation(program, "iTime"),
            mouse: gl.getUniformLocation(program, "iMouse"),
          };
          return { error: null, ms };
        },
        frame({ time, width, height }) {
          gl.viewport(0, 0, width, height);
          if (!current) {
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            return;
          }
          gl.useProgram(current.program);
          gl.bindVertexArray(vao);
          gl.uniform3f(current.res, width, height, 1);
          gl.uniform1f(current.time, time);
          gl.uniform4f(
            current.mouse,
            mouse.current.x * width,
            mouse.current.y * height,
            mouse.current.active,
            0
          );
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        },
        dispose() {
          if (current) gl.deleteProgram(current.program);
          gl.deleteVertexArray(vao);
        },
      };
      return scene;
    },
    { maxDpr: 1.25 }
  );

  // Recompile as the user types, with a short debounce.
  useEffect(() => {
    const handle = window.setTimeout(() => {
      const scene = sceneRef.current;
      if (!scene) return;
      setStatus(scene.setSource(source));
      requestRender();
    }, 300);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, supported]);

  const choosePreset = (id: string) => {
    const preset = SHADER_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setPresetId(id);
    setSource(preset.source);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const el = e.currentTarget;
    const { selectionStart, selectionEnd, value } = el;
    const next = value.slice(0, selectionStart) + "  " + value.slice(selectionEnd);
    setSource(next);
    requestAnimationFrame(() => {
      el.selectionStart = el.selectionEnd = selectionStart + 2;
    });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouse.current.x = (e.clientX - rect.left) / rect.width;
    mouse.current.y = 1 - (e.clientY - rect.top) / rect.height;
    mouse.current.active = 1;
    requestRender();
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-surface/60 backdrop-blur">
      <div className="grid lg:grid-cols-2">
        <div className="relative aspect-[16/10] w-full bg-black/40 lg:aspect-auto lg:min-h-[420px]">
          {supported ? (
            <canvas
              ref={canvasRef}
              className="absolute inset-0 h-full w-full touch-none"
              onPointerMove={onPointerMove}
              onPointerLeave={() => {
                mouse.current.active = 0;
                requestRender();
              }}
              data-interactive
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-6 text-center font-mono text-sm text-white/40">
              Your browser doesn&apos;t support WebGL2, so this demo can&apos;t run here.
            </div>
          )}
        </div>

        <div className="flex min-h-[420px] flex-col border-t border-white/10 lg:border-l lg:border-t-0">
          <div className="flex flex-wrap gap-2 border-b border-white/10 p-3">
            {SHADER_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => choosePreset(p.id)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 font-mono text-xs transition-all",
                  presetId === p.id
                    ? "border-magenta/60 bg-magenta/10 text-magenta"
                    : "border-white/10 text-white/50 hover:border-white/30 hover:text-white"
                )}
                data-interactive
              >
                {p.label}
              </button>
            ))}
          </div>

          <textarea
            value={source}
            onChange={(e) => setSource(e.target.value)}
            onKeyDown={onKeyDown}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label="GLSL fragment shader source"
            data-lenis-prevent
            className="h-[360px] w-full flex-1 resize-none bg-transparent p-4 font-mono text-xs leading-relaxed text-white/80 outline-none lg:h-auto"
            style={{ cursor: "text" }}
          />

          <div
            className={cn(
              "border-t border-white/10 px-4 py-2 font-mono text-xs",
              status?.error ? "text-magenta" : "text-white/40"
            )}
          >
            {status === null
              ? "compiling…"
              : status.error
                ? <pre className="max-h-24 overflow-auto whitespace-pre-wrap" data-lenis-prevent>{status.error}</pre>
                : `compiled in ${status.ms.toFixed(1)} ms · uniforms: iTime, iResolution, iMouse`}
          </div>
        </div>
      </div>
    </div>
  );
}
