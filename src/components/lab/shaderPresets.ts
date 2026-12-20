// Starter shaders for the playground. Shadertoy-style: write mainImage().

export interface ShaderPreset {
  id: string;
  label: string;
  source: string;
}

const PLASMA = `// Classic plasma: a few sine waves added together.
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
  float t = iTime * 0.6;
  float v = sin(uv.x * 6.0 + t)
          + sin(uv.y * 7.0 - t * 1.3)
          + sin((uv.x + uv.y) * 5.0 + t * 0.7)
          + sin(length(uv - 0.3 * vec2(sin(t), cos(t))) * 12.0 - t * 2.0);

  vec3 cyan = vec3(0.0, 0.96, 1.0);
  vec3 magenta = vec3(1.0, 0.0, 0.43);
  vec3 col = mix(cyan, magenta, 0.5 + 0.5 * sin(v * 1.5));
  col *= 0.35 + 0.65 * smoothstep(-1.0, 1.0, sin(v * 3.0));
  fragColor = vec4(col, 1.0);
}
`;

const RAYMARCH = `// Ray-marched metaballs over a checker floor.
// Move the mouse over the canvas to orbit the camera.
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float map(vec3 p) {
  float t = iTime;
  float d = length(p - vec3(sin(t) * 0.9, 0.0, 0.0)) - 0.55;
  d = smin(d, length(p - vec3(0.0, cos(t * 1.3) * 0.7, sin(t * 0.7) * 0.5)) - 0.45, 0.4);
  d = smin(d, length(p - vec3(cos(t * 0.8) * 0.8, sin(t * 1.1) * 0.4, 0.0)) - 0.35, 0.4);
  return min(d, p.y + 1.0);
}

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.001, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
  vec2 m = iMouse.z > 0.0 ? (iMouse.xy / iResolution.xy - 0.5) * vec2(4.0, 1.5) : vec2(0.0);

  vec3 ro = vec3(3.0 * sin(m.x), 0.4 + m.y, -3.0 * cos(m.x));
  vec3 fw = normalize(-ro);
  vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, rt);
  vec3 rd = normalize(uv.x * rt + uv.y * up + 1.6 * fw);

  float t = 0.0;
  for (int i = 0; i < 96; i++) {
    float d = map(ro + rd * t);
    if (d < 0.001 || t > 20.0) break;
    t += d;
  }

  vec3 bg = vec3(0.02, 0.02, 0.05);
  vec3 col = bg;
  if (t < 20.0) {
    vec3 p = ro + rd * t;
    vec3 n = normalAt(p);
    vec3 l = normalize(vec3(0.6, 0.8, -0.4));
    float diff = max(dot(n, l), 0.0);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    float checker = mod(floor(p.x * 2.0) + floor(p.z * 2.0), 2.0);
    vec3 base = p.y < -0.99 ? vec3(0.03 + 0.04 * checker) : vec3(0.08, 0.1, 0.16);
    vec3 glow = mix(vec3(0.0, 0.96, 1.0), vec3(1.0, 0.0, 0.43), 0.5 + 0.5 * n.y);
    col = base * (0.3 + diff) + rim * glow;
    col = mix(col, bg, 1.0 - exp(-0.04 * t * t));
  }
  fragColor = vec4(pow(col, vec3(0.4545)), 1.0);
}
`;

const WARP = `// Domain warping: noise fed back into itself.
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  vec2 uv = fragCoord / iResolution.y * 3.0;
  float t = iTime * 0.15;
  vec2 q = vec2(fbm(uv + t), fbm(uv + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(uv + 4.0 * q + vec2(1.7, 9.2) + t * 1.5),
                fbm(uv + 4.0 * q + vec2(8.3, 2.8) - t));
  float f = fbm(uv + 4.0 * r);

  vec3 col = mix(vec3(0.02, 0.02, 0.06), vec3(0.0, 0.96, 1.0), clamp(f * f * 2.0, 0.0, 1.0));
  col = mix(col, vec3(1.0, 0.0, 0.43), clamp(length(q) - 0.6, 0.0, 1.0) * 0.8);
  col *= 0.6 + 0.8 * f;
  fragColor = vec4(col, 1.0);
}
`;

export const SHADER_PRESETS: ShaderPreset[] = [
  { id: "raymarch", label: "Ray march", source: RAYMARCH },
  { id: "plasma", label: "Plasma", source: PLASMA },
  { id: "warp", label: "Domain warp", source: WARP },
];
