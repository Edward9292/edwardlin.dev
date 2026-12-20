// Small raw-WebGL2 helpers shared by the lab demos.
// No 3D library on purpose: every scene on the site is a hand-written shader.

export interface CompileResult {
  program: WebGLProgram | null;
  error: string | null;
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): { shader: WebGLShader | null; error: string | null } {
  const shader = gl.createShader(type);
  if (!shader) return { shader: null, error: "Could not create shader" };
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || "Shader failed to compile";
    gl.deleteShader(shader);
    return { shader: null, error: log };
  }
  return { shader, error: null };
}

export function compileProgram(
  gl: WebGL2RenderingContext,
  vertexSource: string,
  fragmentSource: string
): CompileResult {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  if (!vs.shader) return { program: null, error: vs.error };

  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  if (!fs.shader) {
    gl.deleteShader(vs.shader);
    return { program: null, error: fs.error };
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs.shader);
    gl.deleteShader(fs.shader);
    return { program: null, error: "Could not create program" };
  }

  gl.attachShader(program, vs.shader);
  gl.attachShader(program, fs.shader);
  gl.linkProgram(program);
  gl.deleteShader(vs.shader);
  gl.deleteShader(fs.shader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) || "Program failed to link";
    gl.deleteProgram(program);
    return { program: null, error: log };
  }

  return { program, error: null };
}

/** Shared GLSL: a PCG integer hash, so per-point randomness stays stable at a million points. */
export const GLSL_HASH = /* glsl */ `
uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
float rnd(uint v) { return float(pcg(v)) / 4294967295.0; }
`;

/** Shared GLSL: rotation matrices and a perspective projection that keeps the scene inside portrait screens. */
export const GLSL_CAMERA = /* glsl */ `
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
vec4 project(vec3 p, float aspect) {
  const float f = 2.4142136; // 1 / tan(45deg / 2)
  const float zn = 0.1;
  const float zf = 30.0;
  float s = min(aspect, 1.0);
  return vec4(p.x * f * s / aspect, p.y * f * s, (p.z * (zf + zn) + 2.0 * zf * zn) / (zn - zf), -p.z);
}
`;

export const CYAN = [0.0, 0.96, 1.0] as const;
export const MAGENTA = [1.0, 0.0, 0.43] as const;
