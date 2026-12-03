// Post-processing chain: HDR bright-pass + dual-filter bloom + final composite
// (chromatic aberration, bloom add, exposure, ACES filmic, vignette, sRGB
// encode, film grain). All passes draw the same full-screen triangle.

export const FULLSCREEN_VERT = /* glsl */ `
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** Bright-pass + downsample. TAPS is set per quality tier (4, 9 or 13). */
export const BLOOM_DOWN_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSource;
uniform vec2  uTexel;      // texel size of the source
uniform float uThreshold;
uniform float uKnee;
uniform float uFirst;      // 1 = apply the bright-pass threshold

vec3 S(float x, float y) { return texture(uSource, vUv + vec2(x, y) * uTexel).rgb; }

// Soft-knee threshold: keeps the HDR disk hot, drops the sky.
vec3 prefilter(vec3 c) {
  c = min(c, vec3(64.0));
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
  soft = soft * soft / (4.0 * uKnee + 1e-4);
  float contrib = max(soft, br - uThreshold) / max(br, 1e-4);
  return c * contrib;
}

void main() {
  vec3 c;
#if TAPS >= 13
  vec3 j = S(-1.0, -1.0), k = S(1.0, -1.0), l = S(-1.0, 1.0), m = S(1.0, 1.0);
  c = S(0.0, 0.0) * 0.125
    + (S(-2.0, -2.0) + S(2.0, -2.0) + S(-2.0, 2.0) + S(2.0, 2.0)) * 0.03125
    + (S(0.0, -2.0) + S(-2.0, 0.0) + S(2.0, 0.0) + S(0.0, 2.0)) * 0.0625
    + (j + k + l + m) * 0.125;
#elif TAPS >= 9
  c = S(0.0, 0.0) * 0.25
    + (S(-1.0, 0.0) + S(1.0, 0.0) + S(0.0, -1.0) + S(0.0, 1.0)) * 0.125
    + (S(-1.0, -1.0) + S(1.0, -1.0) + S(-1.0, 1.0) + S(1.0, 1.0)) * 0.0625;
#else
  c = (S(-0.5, -0.5) + S(0.5, -0.5) + S(-0.5, 0.5) + S(0.5, 0.5)) * 0.25;
#endif
  if (uFirst > 0.5) c = prefilter(c);
  fragColor = vec4(max(c, vec3(0.0)), 1.0);
}
`;

/** Progressive upsample: blend this level's downsample with the wider one. */
export const BLOOM_UP_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uLow;
uniform sampler2D uHigh;
uniform vec2  uTexelLow;
uniform float uSpread;

vec3 T(float x, float y) { return texture(uLow, vUv + vec2(x, y) * uTexelLow).rgb; }

void main() {
  vec3 low = T(0.0, 0.0) * 4.0
           + (T(1.0, 0.0) + T(-1.0, 0.0) + T(0.0, 1.0) + T(0.0, -1.0)) * 2.0
           + (T(1.0, 1.0) + T(-1.0, -1.0) + T(1.0, -1.0) + T(-1.0, 1.0));
  low *= 1.0 / 16.0;
  fragColor = vec4(mix(texture(uHigh, vUv).rgb, low, uSpread), 1.0);
}
`;

export const FINAL_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uScene;   // HDR radiance from the raytracer
uniform sampler2D uBloom;   // upsampled bloom chain
uniform float uBloomStrength;
uniform float uExposure;
uniform float uVignette;
uniform float uGrain;
uniform float uChroma;
uniform float uTime;
uniform int   uDebug;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// ACES filmic (Stephen Hill's RRT + ODT fit).
vec3 rrtOdt(vec3 v) {
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return a / b;
}
vec3 aces(vec3 c) {
  const mat3 inM = mat3(0.59719, 0.07600, 0.02840,
                        0.35458, 0.90834, 0.13383,
                        0.04823, 0.01566, 0.83777);
  const mat3 outM = mat3(1.60475, -0.10208, -0.00327,
                         -0.53108, 1.10813, -0.07276,
                         -0.07367, -0.00605, 1.07602);
  return clamp(outM * rrtOdt(inM * c), 0.0, 1.0);
}

vec3 toSRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
  // Diagnostic views 1–8 are written display-referred by the raytracer.
  if (uDebug >= 1 && uDebug <= 8) {
    fragColor = vec4(texture(uScene, vUv).rgb, 1.0);
    return;
  }

  vec3 bloom = texture(uBloom, vUv).rgb;
  if (uDebug == 9) {
    fragColor = vec4(toSRGB(aces(bloom * uExposure)), 1.0);
    return;
  }

  // Lateral chromatic aberration: zero at the centre, growing to the corners,
  // so the photon ring and the shadow edge stay untouched.
  vec2 d = vUv - 0.5;
  vec2 off = d * dot(d, d) * uChroma * 0.012;
  vec3 hdr;
  hdr.r = texture(uScene, vUv - off).r;
  hdr.g = texture(uScene, vUv).g;
  hdr.b = texture(uScene, vUv + off).b;

  vec3 c = (hdr + bloom * uBloomStrength) * uExposure;
  c = aces(c);

  float vig = smoothstep(0.30, 0.95, length(d) * 1.35);
  c *= 1.0 - uVignette * vig;

  c = toSRGB(c);

  float n = hash12(gl_FragCoord.xy + fract(uTime * 0.37) * 517.0) - 0.5;
  c += n * uGrain * (1.0 - 0.55 * dot(c, vec3(0.3333)));

  fragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;
