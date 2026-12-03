// GARGANTUA — per-pixel Schwarzschild null-geodesic raytracer.
//
// Everything visible (shadow, photon ring, lensed disk, lensed sky) is produced
// by integrating one null geodesic per pixel inside this fragment shader. There
// is no black-hole mesh, no disk mesh, no texture, no cubemap.
//
// ── Coordinates ────────────────────────────────────────────────────────────
//   Units: r_s = 2GM/c² = 1 (so the horizon is r = 1, the photon sphere r = 1.5
//   and the ISCO r = 3). Schwarzschild coordinates (t, r, θ, φ); the spatial
//   trajectory is carried in a flat 3-D embedding x = r·n̂. The embedding is
//   only a bookkeeping device for the *shape* of the orbit — the radial
//   equation below is the exact Schwarzschild one, so the path is a true null
//   geodesic and not a Newtonian/flat-space approximation.
//
// ── State ──────────────────────────────────────────────────────────────────
//   pos  : x(λ), the photon position.
//   vel  : dx/dλ for an affine parameter λ.
//   L    : |x × v|, conserved angular momentum of the photon (exactly conserved
//          here because the acceleration is central).
//   E²   : dr/dλ² + (1 − r_s/r)·L²/r², the conserved energy, fixed by the null
//          condition at the camera (used only for the impact parameter b = L/E).
//
// ── Equation of motion ─────────────────────────────────────────────────────
//   From the Schwarzschild null condition (dr/dλ)² = E² − (1 − r_s/r)L²/r² and
//   r²·dφ/dλ = L, differentiating gives
//       d²r/dλ² = L²/r³ − (3/2)·r_s·L²/r⁴
//   The first term is the flat-space centrifugal term, so in the embedding
//       d²x/dλ² = −(3/2)·r_s·L²·x / r⁵           (the "photon" acceleration)
//   is exact for null geodesics. Light is therefore attracted *more* than a
//   Newtonian particle of the same L, which is what produces the photon ring.
//
// ── Camera ─────────────────────────────────────────────────────────────────
//   The camera is a static observer at radius r₀. A unit direction in its local
//   orthonormal frame (d_r, d_⊥) maps to the coordinate velocity
//       v = √(1 − r_s/r₀)·d_r·r̂ + d_⊥
//   so rays start on the correct null cone even when the camera sits deep in
//   the potential well.
//
// ── Stepping / termination ─────────────────────────────────────────────────
//   Classical RK4 on (pos, vel) with an adaptive step h = η·r that tightens
//   near the horizon and the photon sphere. The loop ends when
//     • r ≤ r_s                     → captured by the event horizon (no light),
//     • r > r_escape and r·v > 0     → escaped, sample the lensed sky with the
//                                     asymptotic direction (weak-field tail
//                                     correction applied),
//     • the step budget is spent     → unresolved (kept, flagged in debug 2),
//     • the accumulated disk opacity saturates.
//   The accretion disk is a slab |y| ≤ 2.5·H around the equatorial plane; every
//   step that intersects the slab is clipped to the chord and sampled, and the
//   crossings are composited front-to-back in path order, so one ray collects
//   the primary image, the secondary (lensed) image and higher orders.

export const RAYTRACE_FRAG = /* glsl */ `
precision highp float;
precision highp int;

in vec2 vUv;
out vec4 fragColor;

uniform vec2  uResolution;      // internal render target size (px)
uniform vec3  uCamPos;          // camera position (r_s units)
uniform vec3  uCamRight;        // camera basis, from OrbitControls' camera
uniform vec3  uCamUp;
uniform vec3  uCamForward;
uniform float uTanHalfFov;      // tan(fov / 2)
uniform float uPixelAngle;      // angular size of one internal pixel (rad)
uniform float uEscapeRadius;    // radius at which a ray counts as escaped
uniform float uTime;            // simulation time (s), frozen in capture mode
uniform int   uMaxSteps;        // geodesic step budget
uniform float uStepScale;       // adaptive step factor η
uniform int   uDiskSamples;     // samples per slab chord
uniform int   uOctaves;         // fbm octaves
uniform float uDiskInner;
uniform float uDiskOuter;
uniform float uDiskHalfThickness;
uniform float uDiskTemp;        // peak disk temperature (K)
uniform float uDiskIntensity;
uniform float uDiskOpacity;
uniform float uOrbitSpeed;      // orbital speed multiplier (1 = Keplerian)
uniform float uTurbAmp;
uniform float uTurbSpeed;
uniform float uStarDensity;
uniform float uStarBright;
uniform float uGalaxyBright;
uniform int   uDebug;

const float PI = 3.14159265359;

// ── hashing / noise ────────────────────────────────────────────────────────
// "Hash without sine" (Dave Hoskins, MIT) — stable across GPUs, no trig.
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 hash32(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i);
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
             mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}

float fbm(vec3 p) {
  float amp = 0.5;
  float sum = 0.0;
  float norm = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= uOctaves) break;
    sum += amp * vnoise(p);
    norm += amp;
    p = p * 2.02 + vec3(13.7, 7.3, 3.1);
    amp *= 0.5;
  }
  return sum / max(norm, 1e-4);
}

// Error function (Abramowitz & Stegun 7.1.26, |error| < 1.5e-7). Used to
// integrate the disk's Gaussian vertical profile along a chord exactly, so the
// optical depth does not depend on where the integrator's steps happen to land.
float erf(float x) {
  float a = abs(x);
  float t = 1.0 / (1.0 + 0.3275911 * a);
  float y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-a * a);
  return sign(x) * y;
}

// ── blackbody colour ───────────────────────────────────────────────────────
// Tanner Helland's fit of the Planckian locus (sRGB encoded), decoded to
// linear light and normalised so the brightest channel is 1. Brightness is
// applied separately from the temperature ratio.
vec3 blackbody(float kelvin) {
  float t = clamp(kelvin, 1000.0, 40000.0) / 100.0;
  vec3 c;
  if (t <= 66.0) {
    c.r = 255.0;
    c.g = 99.4708025861 * log(t) - 161.1195681661;
    c.b = t <= 19.0 ? 0.0 : 138.5177312231 * log(t - 10.0) - 305.0447927307;
  } else {
    c.r = 329.698727446 * pow(t - 60.0, -0.1332047592);
    c.g = 288.1221695283 * pow(t - 60.0, -0.0755148492);
    c.b = 255.0;
  }
  c = clamp(c / 255.0, 0.0, 1.0);
  return pow(c, vec3(2.2));
}

// ── procedural sky ─────────────────────────────────────────────────────────
// One star layer: the direction is projected on the cube face it points at, the
// face is cut into cells, and each cell holds at most one star whose position,
// magnitude and tint come from a hash. The star profile is a Gaussian in cell
// units; it is widened (and dimmed to conserve flux) when a pixel is larger
// than the star, so the field does not shimmer at low internal resolution.
vec3 starLayer(vec3 d, float cells, float density, float seed) {
  vec3 a = abs(d);
  vec2 uv;
  float face;
  if (a.x >= a.y && a.x >= a.z) { uv = d.yz / a.x; face = d.x > 0.0 ? 0.0 : 1.0; }
  else if (a.y >= a.z) { uv = d.xz / a.y; face = d.y > 0.0 ? 2.0 : 3.0; }
  else { uv = d.xy / a.z; face = d.z > 0.0 ? 4.0 : 5.0; }
  uv = uv * 0.5 + 0.5;
  vec2 g = uv * cells;
  vec2 id = floor(g);
  vec2 f = g - id;
  vec3 h = hash32(id + vec2(face * 71.0 + seed, seed * 3.7));
  if (h.x > density) return vec3(0.0);
  vec2 c = 0.3 + 0.4 * h.yz;                       // keep the profile inside the cell
  float dist = length(f - c);
  float cellAngle = (0.5 * PI) / cells;            // ≈ angular size of a cell
  float sig = clamp(0.75 * uPixelAngle / cellAngle, 0.03, 0.08);
  float prof = exp(-dist * dist / (2.0 * sig * sig));
  float flux = (0.03 * 0.03) / (sig * sig);
  float mag = pow(hash12(id * 1.7 + vec2(face * 13.0, seed)), 6.0);
  vec3 tint = mix(vec3(1.0, 0.80, 0.60), vec3(0.70, 0.83, 1.0), hash12(id * 2.3 + vec2(face, seed * 5.0)));
  return tint * (prof * flux * (0.35 + 5.5 * mag));
}

// Galactic frame: the band is tilted so it crosses the image diagonally.
vec3 galactic(vec3 d) {
  const float c1 = 0.9135, s1 = 0.4067;            // 24° about x
  const float c2 = 0.9563, s2 = 0.2924;            // 17° about z
  vec3 a = vec3(d.x, c1 * d.y - s1 * d.z, s1 * d.y + c1 * d.z);
  return vec3(c2 * a.x - s2 * a.y, s2 * a.x + c2 * a.y, a.z);
}

vec3 galaxy(vec3 d) {
  vec3 g = galactic(d);
  float lat = g.y;
  float core = exp(-(1.0 - g.x) * 5.0);            // towards the galactic centre
  float band = exp(-lat * lat / (2.0 * 0.125 * 0.125));
  float n1 = fbm(g * 3.1 + vec3(0.0, 0.0, 4.0));
  float n2 = fbm(g * 8.5 + vec3(2.0, 5.0, 1.0));
  float dust = smoothstep(0.40, 0.70, fbm(vec3(g.x * 4.0, g.y * 15.0, g.z * 4.0) + 9.0));
  float arms = band * (0.25 + 1.0 * n1) * (1.0 - 0.85 * dust * band);
  vec3 col = mix(vec3(0.55, 0.66, 0.95), vec3(1.0, 0.76, 0.50), core) * arms * 0.26;
  col += vec3(1.0, 0.80, 0.58) * core * core * (0.30 + 0.9 * n2) * 0.42;
  col += vec3(0.006, 0.008, 0.014) * (0.4 + n1);   // faint unresolved all-sky glow
  return col;
}

vec3 sky(vec3 d) {
  vec3 col = starLayer(d, 96.0, uStarDensity, 1.0);
  col += starLayer(d, 210.0, uStarDensity * 0.85, 7.0) * 0.4;
  return col * uStarBright + galaxy(d) * uGalaxyBright;
}

// ── accretion disk ─────────────────────────────────────────────────────────
// Debug accumulators for the ray currently being traced.
float gHitR = 0.0;
float gHitPhi = 0.0;
float gHitG = 1.0;
float gHitW = 0.0;
int   gCross = 0;      // crossings seen so far (order of the current chord)
int   gOrder = 0;      // highest order that actually contributed light

// Differential rotation with a two-phase cross-fade: each phase shears with the
// local Keplerian angular velocity for one period and then hands over, so the
// pattern keeps winding without ever stretching to infinity. A log-spiral
// coordinate stretches the noise along the orbit into streaks.
//
// Rate: Ω = sqrt(M/r³) (r_s = c = 1) × uTurbSpeed × ROT_SCALE. In geometric
// units the inner edge needs ~46 time units per orbit, which reads as a frozen
// disk at 60 fps, so the disk's clock deliberately runs faster than the ray
// clock; ROT_SCALE is the visual time compression. Direction: the pattern
// orbits the way the Doppler beaming assumes (phihat in accumulateDisk), and
// the spiral is trailing (outer parts lag) so the shear keeps winding the arms
// up instead of unwinding them. The shear per phase is Ω·period, independent
// of the slider, so changing the speed does not change how streaky it looks.
const float ROT_SCALE = 8.0;
float turbulence(float r, float phi) {
  float omega = sqrt(0.5 / (r * r * r)) * uTurbSpeed * ROT_SCALE;   // Ω = sqrt(M/r³) × speed
  float period = 5.0 / max(uTurbSpeed, 0.02);
  float tt = uTime / period;
  float p0 = fract(tt);
  float p1 = fract(tt + 0.5);
  float w = abs(2.0 * p0 - 1.0);
  float ang0 = phi + omega * period * (p0 - 0.5);
  float ang1 = phi + omega * period * (p1 - 0.5);
  float k = sqrt(r);
  float spiral = -2.2 * log(r);
  // Slow evolution of the noise itself: fast enough to keep the streaks alive,
  // slow enough that the eye can track a feature across several seconds.
  float evolve = uTime * 0.04 * min(uTurbSpeed, 3.0);
  vec3 c0 = vec3(k * cos(ang0 + spiral), k * sin(ang0 + spiral), evolve);
  vec3 c1 = vec3(k * cos(ang1 + spiral), k * sin(ang1 + spiral), evolve + 31.0);
  float coarse = mix(fbm(c0 * 1.35), fbm(c1 * 1.35), w);
  float fine = mix(fbm(c0 * 4.1 + 5.0), fbm(c1 * 4.1 + 5.0), w);
  float hair = mix(fbm(c0 * 11.0 + 9.0), fbm(c1 * 11.0 + 9.0), w);
  // value-noise fbm clusters around 0.5; expand it so the streaks actually read
  return clamp(1.0 + (coarse * 1.5 + fine * 0.9 + hair * 0.5 - 1.45) * 4.2, 0.0, 2.6);
}

// One sample of the slab at q, for a ray with coordinate velocity vq. The
// column argument is the path integral of the vertical Gaussian over the
// sub-chord, so the optical depth is exact in the vertical direction.
// Radiative transfer along the chord: source function S, optical depth tau,
// front-to-back compositing.
void accumulateDisk(vec3 q, vec3 vq, float column, float camR, inout vec3 acc, inout float trans) {
  float r = length(q.xz);
  if (r <= uDiskInner || r >= uDiskOuter) return;
  float x = r / uDiskInner;

  // surface density: sharp inner edge, soft outer edge, gentle radial decay
  float prof = smoothstep(uDiskInner, uDiskInner * 1.06, r)
             * (1.0 - smoothstep(uDiskOuter * 0.55, uDiskOuter, r))
             * pow(x, -0.35);
  float phi = atan(q.z, q.x);
  float turb = turbulence(r, phi);
  float dens = prof * mix(1.0, turb, uTurbAmp);
  if (dens < 1e-5) return;

  // Shakura–Sunyaev temperature profile, normalised so the peak is uDiskTemp.
  float ss = pow(x, -0.75) * pow(max(1.0 - sqrt(1.0 / x), 0.0), 0.25) / 0.488;
  float temp = uDiskTemp * ss * (1.0 + 0.22 * uTurbAmp * (turb - 1.0));

  // Frequency ratio g = ν_obs / ν_em between a circular geodesic emitter and
  // the static observer at the camera: gravitational redshift × special
  // relativistic Doppler, evaluated with the ray's local direction.
  float rr = length(q);
  vec3 rh = q / rr;
  float vr = dot(vq, rh);
  float f = max(1.0 - 1.0 / rr, 1e-3);
  vec3 nloc = normalize((vr / sqrt(f)) * rh + (vq - vr * rh));
  vec3 phihat = normalize(vec3(q.z, 0.0, -q.x));    // orbital motion direction
  float vOrb = min(uOrbitSpeed * sqrt(0.5 / max(rr - 1.0, 0.02)), 0.98);
  float gam = inversesqrt(1.0 - vOrb * vOrb);
  float cosT = dot(phihat, -nloc);                  // photon travels back to the camera
  float g = sqrt(f) / (sqrt(max(1.0 - 1.0 / camR, 1e-3)) * gam * (1.0 - vOrb * cosT));

  float tObs = temp * g;                            // observed colour temperature
  // Bolometric-style brightness ∝ T²: the temperature control sets the colour,
  // the intensity control sets the peak level, and g² carries the Doppler
  // beaming (approaching side brighter, receding side dimmer).
  vec3 source = blackbody(tObs) * (pow(tObs / uDiskTemp, 2.0) * uDiskIntensity);

  float tau = uDiskOpacity * dens * column;
  float a = 1.0 - exp(-tau);
  float w = trans * a;
  acc += w * source;
  trans *= 1.0 - a;
  if (w > gHitW) {
    gHitW = w;
    gHitR = r;
    gHitPhi = phi;
    gHitG = g;
    gOrder = gCross;
  }
}

// ── geodesic integration ───────────────────────────────────────────────────
vec3 accel(vec3 p, float L2) {
  float r2 = dot(p, p);
  return (-1.5 * L2 / (r2 * r2 * sqrt(r2))) * p;   // −(3/2)·r_s·L²·x / r⁵
}

void rk4(inout vec3 p, inout vec3 v, float h, float L2) {
  vec3 k1p = v;
  vec3 k1v = accel(p, L2);
  vec3 k2p = v + 0.5 * h * k1v;
  vec3 k2v = accel(p + 0.5 * h * k1p, L2);
  vec3 k3p = v + 0.5 * h * k2v;
  vec3 k3v = accel(p + 0.5 * h * k2p, L2);
  vec3 k4p = v + h * k3v;
  vec3 k4v = accel(p + h * k3p, L2);
  p += (h / 6.0) * (k1p + 2.0 * k2p + 2.0 * k3p + k4p);
  v += (h / 6.0) * (k1v + 2.0 * k2v + 2.0 * k3v + k4v);
}

float stepSize(float r) {
  float h = uStepScale * r;
  h = min(h, uStepScale * 6.0 * max(r - 1.0, 0.02));   // tighten near horizon / photon sphere
  return clamp(h, 0.01, 8.0);
}

vec3 ramp(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = vec3(0.0);
  c = mix(c, vec3(0.35, 0.05, 0.55), smoothstep(0.0, 0.33, t));
  c = mix(c, vec3(1.0, 0.35, 0.05), smoothstep(0.33, 0.66, t));
  c = mix(c, vec3(1.0, 0.95, 0.60), smoothstep(0.66, 1.0, t));
  return c;
}

void main() {
  // View ray from the OrbitControls camera basis.
  vec2 ndc = vUv * 2.0 - 1.0;
  float aspect = uResolution.x / uResolution.y;
  vec3 dir = normalize(uCamForward
                     + (ndc.x * aspect * uTanHalfFov) * uCamRight
                     + (ndc.y * uTanHalfFov) * uCamUp);

  // Static-observer frame → coordinate velocity (see header).
  float camR = length(uCamPos);
  vec3 rhat0 = uCamPos / camR;
  float f0 = max(1.0 - 1.0 / camR, 1e-3);
  float dr = dot(dir, rhat0);
  vec3 pos = uCamPos;
  vec3 vel = sqrt(f0) * dr * rhat0 + (dir - dr * rhat0);
  vec3 angMom = cross(pos, vel);
  float L2 = dot(angMom, angMom);
  float E2 = dr * dr + f0 * (1.0 - dr * dr);
  float impact = sqrt(L2 / max(E2, 1e-6));          // b = L/E

  float hs = 2.5 * uDiskHalfThickness;
  bool inside = abs(pos.y) < hs;
  gCross = inside ? 1 : 0;

  vec3 acc = vec3(0.0);
  float trans = 1.0;
  int steps = 0;
  bool captured = false;
  bool escaped = false;
  bool unresolved = false;
  float minR = camR;

  for (int i = 0; i < 512; i++) {
    if (i >= uMaxSteps) { unresolved = true; break; }
    float r = length(pos);
    minR = min(minR, r);
    if (r <= 1.0) { captured = true; break; }                       // event horizon
    if (r > uEscapeRadius && dot(pos, vel) > 0.0) { escaped = true; break; }
    if (trans < 0.004) { unresolved = true; break; }

    vec3 p0 = pos;
    vec3 v0 = vel;
    rk4(pos, vel, stepSize(r), L2);
    steps++;

    // Disk slab |y| ≤ hs: clip the step to the chord and sample it. The test is
    // on the segment's y-range, not on its endpoints: with a step much longer
    // than the slab, a ray can jump clean over it between two endpoints that
    // are both outside, which would silently drop the crossing.
    bool wasInside = inside;
    inside = abs(pos.y) < hs;
    float yMin = min(p0.y, pos.y);
    float yMax = max(p0.y, pos.y);
    if (yMax >= -hs && yMin <= hs) {
      float s0 = 0.0;
      float s1 = 1.0;
      float dy = pos.y - p0.y;
      if (abs(dy) > 1e-7) {
        float ta = (-hs - p0.y) / dy;
        float tb = (hs - p0.y) / dy;
        s0 = clamp(min(ta, tb), 0.0, 1.0);
        s1 = clamp(max(ta, tb), 0.0, 1.0);
      }
      if (s1 > s0) {
        if (!wasInside) gCross++;
        // Split the chord into sub-chords and integrate the vertical Gaussian
        // exp(-(y/H)²) over each one exactly. Point-sampling it instead would
        // make the brightness depend on where the step boundaries land, which
        // shows up as banding when the step is much longer than the slab.
        float segLen = length(pos - p0);
        float slope = abs(pos.y - p0.y) / max(segLen, 1e-6);   // |dy/ds| along the chord
        float n = float(uDiskSamples);
        float h = uDiskHalfThickness;
        for (int k = 0; k < 8; k++) {
          if (k >= uDiskSamples) break;
          float sa = s0 + (s1 - s0) * float(k) / n;
          float sb = s0 + (s1 - s0) * (float(k) + 1.0) / n;
          float ya = mix(p0.y, pos.y, sa);
          float yb = mix(p0.y, pos.y, sb);
          float column = 0.5 * 1.7724539 * h / max(slope, 1e-4)
                       * abs(erf(yb / h) - erf(ya / h));
          float sm = 0.5 * (sa + sb);
          accumulateDisk(mix(p0, pos, sm), mix(v0, vel, sm), column, camR, acc, trans);
        }
      }
    }
  }

  // Escaped rays look up the sky along the asymptotic direction: the remaining
  // weak-field deflection from the current radius to infinity is
  //   α = (r_s/b)·(1 − cos ψ),  cos ψ = v̂·r̂
  // applied as a rotation of v̂ towards the hole.
  vec3 skyDir = vec3(0.0);
  if (escaped) {
    vec3 vhat = normalize(vel);
    float rEnd = length(pos);
    vec3 rhat = pos / rEnd;
    float cosPsi = dot(vhat, rhat);
    vec3 toward = normalize(-rhat + cosPsi * vhat + vec3(1e-6));
    float alpha = (1.0 / max(impact, 1e-3)) * max(1.0 - cosPsi, 0.0);
    skyDir = normalize(vhat + alpha * toward);
  }

  vec3 col = acc;
  if (escaped) col += trans * sky(skyDir);
  col = max(col, vec3(0.0));
  if (any(isnan(col)) || any(isinf(col))) col = vec3(0.0);

  // ── diagnostic views ─────────────────────────────────────────────────────
  if (uDebug == 1) {
    col = ramp(float(steps) / float(uMaxSteps));
  } else if (uDebug == 2) {
    float approach = clamp(1.0 - (minR - 1.0) / 5.0, 0.0, 1.0);
    col = captured ? vec3(1.0) : (unresolved ? vec3(0.15, 0.3, 1.0) : vec3(approach * 0.85));
  } else if (uDebug == 3) {
    if (gOrder <= 0) col = vec3(0.0);
    else if (gOrder == 1) col = vec3(1.0, 0.12, 0.08);
    else if (gOrder == 2) col = vec3(0.15, 1.0, 0.2);
    else if (gOrder == 3) col = vec3(0.2, 0.45, 1.0);
    else col = vec3(1.0);
  } else if (uDebug == 4) {
    if (gOrder <= 0) col = vec3(0.0);
    else {
      float rn = (gHitR - uDiskInner) / max(uDiskOuter - uDiskInner, 1e-3);
      col = vec3(rn, 0.5 + 0.5 * sin(gHitPhi), 0.5 + 0.5 * cos(gHitPhi));
    }
  } else if (uDebug == 5) {
    if (gOrder <= 0) col = vec3(0.0);
    else {
      float t = clamp((gHitG - 1.0) * 1.6, -1.0, 1.0);
      col = t > 0.0 ? mix(vec3(1.0), vec3(0.2, 0.5, 1.0), t) : mix(vec3(1.0), vec3(1.0, 0.15, 0.1), -t);
    }
  } else if (uDebug == 6) {
    if (!escaped) col = vec3(0.0);
    else {
      float lat = asin(clamp(skyDir.y, -1.0, 1.0));
      float lon = atan(skyDir.z, skyDir.x);
      vec2 g = vec2(lon, lat) * (12.0 / PI);
      float chk = mod(floor(g.x) + floor(g.y), 2.0);
      vec2 fr = abs(fract(g) - 0.5);
      float line = smoothstep(0.44, 0.5, max(fr.x, fr.y));
      vec3 tint = mix(vec3(1.0, 0.55, 0.25), vec3(0.35, 0.65, 1.0), 0.5 + 0.5 * skyDir.y);
      col = mix(tint * mix(0.12, 0.9, chk), vec3(1.0), line * 0.6);
    }
  } else if (uDebug == 7) {
    col = escaped ? sky(skyDir) : vec3(0.0);
    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
  } else if (uDebug == 8) {
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = ramp((log2(max(lum, 1e-6)) + 10.0) / 14.0);
  }

  fragColor = vec4(col, 1.0);
}
`;
