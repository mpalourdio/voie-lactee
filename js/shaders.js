'use strict';

const GLSL_NOISE = /* glsl */ `
float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p, int octaves) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < octaves; i++) {
    sum += amp * noise(p);
    p = p * 2.03 + 17.1;
    amp *= 0.5;
  }
  return sum;
}
float ridged(vec3 p, int octaves) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < octaves; i++) {
    float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
    sum += amp * n * n;
    p = p * 2.07 + 11.7;
    amp *= 0.5;
  }
  return sum;
}
`;

// Shared by the volume and the disc stars, so both are hidden by the same dust.
const GLSL_DUST = /* glsl */ `
const vec3 DUST_SIGMA = vec3(1.9, 2.7, 3.9);
float dustHeight(float R) { return 0.15 + 0.003 * R; }
`;

const SHADERS = {
  fullscreenVertex: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
  `,

  // Face-on map of the disc, baked once: rgb = emitted light, a = dust density.
  galaxyMapFragment: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform float uHalfSize, uPitch, uBarAngle;
    uniform vec4 uArmR0, uArmWeight;
    ${GLSL_NOISE}
    const float PI = 3.14159265;

    float armOffset(float s, float r0) {
      float period = 2.0 * PI * uPitch;
      return mod(s - log(r0) + period * 0.5, period) - period * 0.5;
    }

    void main() {
      vec2 p = (vUv * 2.0 - 1.0) * uHalfSize;
      float R = length(p);

      // Domain warp: real arms are ragged, not drawn with a compass.
      vec2 warp = vec2(fbm(vec3(p * 0.075, 3.1), 5), fbm(vec3(p * 0.075, 9.7), 5)) - 0.48;
      vec2 fine = vec2(fbm(vec3(p * 0.42, 5.3), 4), fbm(vec3(p * 0.42, 1.9), 4)) - 0.47;
      vec2 q = p + warp * 8.5 + fine * 1.7;
      float Rq = max(length(q), 0.3);
      float beta = atan(-q.y, -q.x);
      float lr = log(Rq);
      float s = lr + beta * uPitch;

      // Coordinates following the winding, used to stretch noise along the arms.
      float phi = s / uPitch;
      vec3 along = vec3(cos(phi) * 5.0, sin(phi) * 5.0, lr * 5.5);
      float streak = fbm(along, 6);
      float filament = ridged(along * 1.6 + vec3(warp * 2.0, 0.0), 6);
      float mottling = fbm(vec3(p * 0.55, 2.2), 6);
      float grain = fbm(vec3(p * 2.1, 7.7), 5);

      float arms = 0.0, dustArms = 0.0, young = 0.0;
      for (int i = 0; i < 4; i++) {
        float d = armOffset(s, uArmR0[i]);
        float width = 0.085 + 0.03 * (mottling - 0.5);
        float profile = exp(-d * d / (2.0 * width * width));
        arms += uArmWeight[i] * profile;
        young += uArmWeight[i] * exp(-d * d / (2.0 * 0.045 * 0.045));
        float dd = d + 0.075; // dust piles up on the inner edge
        dustArms += (0.5 + 0.5 * uArmWeight[i]) * exp(-dd * dd / (2.0 * 0.04 * 0.04));
      }
      // Local (Orion) spur, the short segment the Sun sits in.
      float dl = lr - log(27.6) + beta * 0.2;
      float spur = exp(-dl * dl / 0.0032) * smoothstep(1.25, 0.5, abs(beta - 0.15));
      arms += spur * 0.55;
      young += spur * 0.45;

      float armZone = smoothstep(9.0, 17.0, Rq);
      float edge = 1.0 - smoothstep(36.0, 57.0, Rq + (streak - 0.5) * 16.0);

      float clumps = smoothstep(0.32, 0.78, streak * 0.55 + mottling * 0.6);
      float oldDisc = exp(-R / 8.0) * 1.0 + 0.05 * exp(-R / 22.0);
      float armLight = arms * armZone * (0.22 + 1.5 * clumps) * exp(-R / 21.0);
      float youngLight = young * armZone * pow(clumps, 1.6) * (0.35 + 1.5 * grain) * exp(-R / 26.0);

      vec3 col = vec3(1.0, 0.80, 0.58) * oldDisc * (0.75 + 0.5 * mottling);
      col += vec3(0.74, 0.82, 1.0) * armLight * 0.55;
      col += vec3(0.36, 0.58, 1.0) * youngLight * 1.25;

      // Star-forming regions: hydrogen glows pink, only on the arm crests.
      float knots = fbm(vec3(p * 1.35, 4.4), 3);
      float hii = smoothstep(0.55, 0.70, knots) * young * armZone * smoothstep(0.35, 0.6, clumps);
      col += vec3(1.0, 0.26, 0.36) * hii * 0.95 * exp(-R / 40.0);

      float dust = dustArms * (0.25 + 1.9 * filament * filament) * smoothstep(6.0, 12.0, Rq);
      dust += 0.95 * pow(filament, 2.2) * smoothstep(3.0, 9.0, Rq);
      dust += 0.26;

      // Dust lanes running along the leading edges of the bar.
      vec2 b = mat2(cos(uBarAngle), -sin(uBarAngle), sin(uBarAngle), cos(uBarAngle)) * (p + fine * 1.6);
      float lane = exp(-pow((b.y + sign(b.x) * (1.1 + abs(b.x) * 0.03)) / 0.55, 2.0)) * smoothstep(1.5, 4.0, abs(b.x)) * smoothstep(17.0, 11.0, abs(b.x));
      dust += lane * (0.4 + 0.9 * filament);
      dust *= exp(-R / 34.0);

      gl_FragColor = vec4(max(col * edge, 0.0), max(dust * edge, 0.0));
    }
  `,

  galaxyVertex: /* glsl */ `
    varying vec3 vWorld;
    void main() {
      vWorld = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,

  // Ray-marches the disc and the bar so the galaxy keeps real thickness from any angle.
  galaxyFragment: /* glsl */ `
    precision highp float;
    varying vec3 vWorld;
    uniform sampler2D uMap;
    uniform float uHalfSize, uBarAngle;
    uniform vec3 uBox;
    ${GLSL_NOISE}
    ${GLSL_DUST}

    float asinhf(float x) { return sign(x) * log(abs(x) + sqrt(x * x + 1.0)); }

    void main() {
      vec3 ro = cameraPosition;
      vec3 rd = normalize(vWorld - ro);
      vec3 inv = 1.0 / rd;
      vec3 t0 = (-uBox - ro) * inv, t1 = (uBox - ro) * inv;
      vec3 lo = min(t0, t1), hi = max(t0, t1);
      float tNear = max(max(lo.x, lo.y), max(lo.z, 0.0));
      float tFar = min(hi.x, min(hi.y, hi.z));
      if (tFar <= tNear) discard;

      // Cluster the samples around the thin mid-plane.
      float steep = max(abs(rd.y), 0.004);
      float tPlane = clamp(-ro.y / (abs(rd.y) < 0.0005 ? 0.0005 : rd.y), tNear, tFar);
      float k = 0.3 / steep;
      float uA = asinhf((tNear - tPlane) / k), uB = asinhf((tFar - tPlane) / k);
      const int STEPS = 52;
      float du = (uB - uA) / float(STEPS);
      float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

      vec3 light = vec3(0.0), trans = vec3(1.0);
      float cb = cos(uBarAngle), sb = sin(uBarAngle);

      for (int i = 0; i < STEPS; i++) {
        float u = uA + (float(i) + jitter) * du;
        float t = tPlane + k * sinh(u);
        float dt = k * cosh(u) * du;
        vec3 p = ro + rd * t;
        float R = length(p.xz);
        float ay = abs(p.y);

        // Shear the map with height, otherwise its details extrude into vertical curtains.
        vec2 shear = (vec2(noise(p * 1.1), noise(p * 1.1 + 31.7)) - 0.5) * min(ay * 5.0, 2.6);
        vec4 m = textureLod(uMap, (p.xz + shear) / uHalfSize * 0.5 + 0.5, 0.0);
        // Young blue stars hug the plane, old ones spread higher. Dividing by the height keeps
        // the face-on brightness unchanged.
        float hStars = 0.26 + 0.005 * R;
        vec3 spread = vec3(1.22, 1.13, 1.02);
        vec3 emit = m.rgb * exp(-ay / (hStars * spread)) / spread * 1.75;
        emit += vec3(1.0, 0.84, 0.66) * exp(-R / 10.0) * exp(-ay / 2.4) * 0.008; // thick disc

        vec3 q = vec3(cb * p.x - sb * p.z, p.y, sb * p.x + cb * p.z);
        float bar = length(q / vec3(5.6, 1.75, 2.15));
        float bulge = length(q / vec3(2.5, 1.9, 2.3));
        emit += vec3(1.0, 0.74, 0.47) * exp(-bar * 2.0) * 0.75;
        emit += vec3(1.0, 0.80, 0.56) * exp(-bulge * 2.3) * 1.7;

        float dust = m.a * exp(-ay / dustHeight(R));
        // Finer clouds than the baked map can hold, only once we are close enough to see them.
        float near = smoothstep(22.0, 5.0, t);
        if (near > 0.0 && dust > 0.01) dust *= mix(1.0, 2.3 * ridged(p * 1.7, 4), near);

        vec3 sigma = dust * DUST_SIGMA;
        vec3 stepTrans = exp(-sigma * dt);
        light += trans * emit * dt * (1.0 + stepTrans) * 0.5;
        trans *= stepTrans;
      }
      float alpha = 1.0 - dot(trans, vec3(0.333));
      light = max(mix(vec3(dot(light, vec3(0.3, 0.55, 0.15))), light, 1.45), 0.0);
      light = pow(light, vec3(1.22)) * 0.80;
      light /= 1.0 + 0.16 * dot(light, vec3(0.333)); // tame the long edge-on sight lines
      // Inside the disc the glow resolves into individual stars, so let the haze recede.
      float outside = smoothstep(3.0, 48.0, length(ro - vec3(clamp(ro.x, -45.0, 45.0), 0.0, clamp(ro.z, -45.0, 45.0))));
      // Seen from outside, grazing rays cross the whole disc and would burn out: lower the exposure.
      float grazing = mix(0.5, 1.0, smoothstep(0.0, 0.3, abs(rd.y)));
      gl_FragColor = vec4(light * mix(0.30, grazing, outside), alpha);
    }
  `,

  discStarsVertex: /* glsl */ `
    attribute float aLum;
    attribute vec3 aColor;
    uniform float uPixelRatio, uMapHalf;
    uniform sampler2D uGalaxyMap;
    varying vec3 vColor;
    ${GLSL_DUST}

    // Dust column between the star and the camera.
    float dustColumn(vec3 from, vec3 to) {
      vec3 path = to - from;
      // Keep only the part of the path that crosses the dusty slab.
      vec3 slab = vec3(57.0, 1.6, 57.0);
      vec3 inv = 1.0 / (path + vec3(equal(path, vec3(0.0))) * 1e-6);
      vec3 a = (-slab - from) * inv, b = (slab - from) * inv;
      vec3 lo = min(a, b), hi = max(a, b);
      float t0 = max(max(lo.x, lo.y), max(lo.z, 0.0)), t1 = min(min(hi.x, hi.y), min(hi.z, 1.0));
      if (t1 <= t0) return 0.0;
      const int STEPS = 10;
      float dt = (t1 - t0) / float(STEPS), sum = 0.0;
      for (int i = 0; i < STEPS; i++) {
        vec3 p = from + path * (t0 + (float(i) + 0.5) * dt);
        float h = dustHeight(length(p.xz));
        // Exact mean of exp(-|y| / h) over the step: the layer is thinner than a steep step.
        float y0 = p.y - path.y * dt * 0.5, y1 = p.y + path.y * dt * 0.5;
        float mean = abs(y1 - y0) < 0.01 ? exp(-abs(p.y) / h)
          : h * (sign(y1) * (1.0 - exp(-abs(y1) / h)) - sign(y0) * (1.0 - exp(-abs(y0) / h))) / (y1 - y0);
        sum += textureLod(uGalaxyMap, p.xz / uMapHalf * 0.5 + 0.5, 0.0).a * mean;
      }
      return sum * dt * length(path);
    }

    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      float d = max(-mv.z, 0.05);
      float size = aLum * 26.0 / d;
      float px = clamp(size, 1.1, 5.0);
      float fade = min(1.0, pow(size / px, 1.4)) * smoothstep(0.05, 0.6, d);
      vColor = aColor * fade;
      #ifdef DUST
        vColor *= exp(-DUST_SIGMA * dustColumn(position, cameraPosition));
      #endif
      gl_PointSize = px * uPixelRatio;
      gl_Position = projectionMatrix * mv;
    }
  `,

  // Real catalogue stars. Brightness is the true apparent magnitude from the camera position.
  starVertex: /* glsl */ `
    attribute float aMag;
    attribute vec3 aColor;
    uniform float uPixelRatio, uSky, uLimit;
    varying vec3 vColor;
    void main() {
      vec3 p = position;
      float d;
      vec4 mv;
      if (uSky > 0.0) {
        d = length(p);
        mv = modelViewMatrix * vec4(p / d * uSky, 1.0);
      } else {
        mv = modelViewMatrix * vec4(p, 1.0);
        d = length(mv.xyz);
      }
      float m = aMag + 5.0 * log2(max(d, 0.02) / 32.6156) * 0.30103;
      float flux = pow(10.0, -0.4 * (m - uLimit));
      float px = clamp(1.5 + 1.0 * pow(flux, 0.3), 1.6, 15.0);
      float energy = min(pow(flux, 0.8), 1.0) * 0.8 + 0.16 * min(pow(max(flux - 1.0, 0.0), 0.42), 14.0);
      // Within a light-year the star is drawn as a sphere instead.
      float near = uSky > 0.0 ? 1.0 : smoothstep(0.25, 1.2, d);
      vColor = aColor * energy * near;
      gl_PointSize = energy * near < 0.012 ? 0.0 : px * uPixelRatio;
      gl_Position = energy * near < 0.012 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
    }
  `,
  pointFragment: /* glsl */ `
    varying vec3 vColor;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      float a = exp(-r * r * 4.5) * smoothstep(1.0, 0.75, r);
      gl_FragColor = vec4(vColor * a, 1.0);
    }
  `,

  // Erases stars from the photo but keeps clouds and dust: in each neighbourhood, average only
  // the pixels that are not brighter than usual. The catalogue then supplies sharp stars.
  starRemovalFragment: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uMap;
    uniform vec2 uTexel;
    uniform float uRadius;
    void main() {
      vec3 mean = vec3(0.0);
      float n = 0.0;
      for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) {
        if (float(x * x + y * y) > uRadius * uRadius) continue;
        mean += textureLod(uMap, vUv + vec2(x, y) * uTexel, 0.0).rgb;
        n += 1.0;
      }
      float limit = dot(mean / n, vec3(0.333));
      vec4 kept = vec4(0.0);
      for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) {
        float r2 = float(x * x + y * y);
        if (r2 > uRadius * uRadius) continue;
        vec3 c = textureLod(uMap, vUv + vec2(x, y) * uTexel, 0.0).rgb;
        float w = exp(-r2 / (uRadius * uRadius) * 1.6) * (1.0 - smoothstep(limit * 0.95, limit * 1.25, dot(c, vec3(0.333))));
        kept += vec4(c, 1.0) * w;
      }
      gl_FragColor = vec4(kept.a > 1e-4 ? kept.rgb / kept.a : mean / n, 1.0);
    }
  `,

  panoramaVertex: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = position;
      vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
      gl_Position = p.xyww;
    }
  `,
  panoramaFragment: /* glsl */ `
    precision highp float;
    varying vec3 vDir;
    uniform sampler2D uMap;
    uniform float uGain;
    void main() {
      vec3 d = normalize(vDir);
      float l = atan(-d.z, d.x), b = asin(clamp(d.y, -1.0, 1.0));
      vec3 c = textureLod(uMap, vec2(0.5 - l / 6.2831853, 0.5 + b / 3.14159265), 0.0).rgb;
      gl_FragColor = vec4(c * uGain, 1.0);
    }
  `,

  planetVertex: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vNormalW, vPos, vPole;
    void main() {
      vUv = uv;
      // World position relative to the planet centre keeps full float precision.
      vPos = mat3(modelMatrix) * position;
      vNormalW = normalize(transpose(inverse(mat3(modelMatrix))) * normal);
      vPole = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  planetFragment: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    varying vec3 vNormalW, vPos, vPole;
    uniform sampler2D uMap, uNormalMap, uNight, uClouds, uSpecular, uRingMap;
    uniform vec3 uSunDir, uCamRel;
    uniform vec4 uAtmosphere;
    uniform float uHasMap, uHasNormal, uEarth, uGas, uRings, uGain, uSaturation, uRadius, uCloudShift;

    void main() {
      vec3 N = normalize(vNormalW), L = uSunDir, V = normalize(uCamRel - vPos);
      float muGeo = dot(N, L);
      vec3 Ng = N;
      if (uHasNormal > 0.5) {
        vec3 east = cross(vPole, N);
        float len = length(east);
        if (len > 0.02) {
          east /= len;
          vec3 north = cross(N, east);
          vec3 t = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
          N = normalize(east * t.x * 1.3 + north * t.y * 1.3 + N * max(t.z, 0.1));
        }
      }
      float mu = dot(N, L);
      vec3 base = uHasMap > 0.5 ? texture2D(uMap, vUv).rgb : vec3(0.22);
      float grey = dot(base, vec3(0.2126, 0.7152, 0.0722));
      base = mix(vec3(grey), base, uSaturation) * uGain;

      float lit = uGas > 0.5 ? smoothstep(-0.06, 1.0, muGeo) * 1.05 : max(mu, 0.0) * smoothstep(-0.04, 0.08, muGeo);
      vec3 col;

      if (uEarth > 0.5) {
        float ocean = texture2D(uSpecular, vUv).r;
        vec2 cuv = vec2(vUv.x + uCloudShift, vUv.y);
        float cloud = pow(texture2D(uClouds, cuv).r, 1.25);
        float shade = texture2D(uClouds, cuv + vec2(0.0016, 0.0010)).r;
        float day = smoothstep(-0.06, 0.12, muGeo) * max(mix(mu, muGeo, ocean), 0.0);
        vec3 sunTint = mix(vec3(1.0, 0.52, 0.30), vec3(1.0), smoothstep(0.0, 0.28, muGeo));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(Ng, H), 0.0), 140.0) * ocean * 0.30 + pow(max(dot(Ng, H), 0.0), 18.0) * ocean * 0.05;
        vec3 ground = base * (1.0 - 0.45 * shade) * day + spec * sunTint * day;
        vec3 clouds = vec3(0.95) * smoothstep(-0.08, 0.15, muGeo) * max(muGeo * 0.95 + 0.04, 0.0);
        col = mix(ground, clouds, cloud) * mix(vec3(1.0), sunTint, 0.8);
        vec3 lights = texture2D(uNight, vUv).rgb;
        col += pow(lights, vec3(1.35)) * vec3(1.0, 0.80, 0.52) * 1.5 * (1.0 - smoothstep(-0.16, 0.03, muGeo)) * (1.0 - cloud * 0.75);
      } else {
        col = base * lit;
      }

      if (uRings > 0.5) {
        // Shadow the rings cast on the globe.
        float h = dot(L, vPole);
        float s = -dot(vPos, vPole) / (abs(h) < 1e-4 ? 1e-4 : h);
        if (s > 0.0) {
          float r = length(vPos + L * s) / uRadius;
          float u = (r - 1.236) / (2.327 - 1.236);
          if (u > 0.0 && u < 1.0) col *= 1.0 - 0.82 * texture2D(uRingMap, vec2(u, 0.5)).a;
        }
      }

      float facing = max(dot(Ng, V), 0.0);
      if (uGas > 0.5) col *= mix(0.52, 1.0, pow(facing, 0.45)); // limb darkening
      float rim = pow(1.0 - facing, 3.2);
      col += uAtmosphere.rgb * uAtmosphere.a * rim * smoothstep(-0.15, 0.5, muGeo) * 0.75;
      col += base * 0.0035;
      gl_FragColor = vec4(col * 1.05, 1.0);
    }
  `,

  // Halo seen just outside the limb; depends on how low the sight line dips.
  atmosphereVertex: /* glsl */ `
    varying vec3 vPos;
    void main() {
      vPos = mat3(modelMatrix) * position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  atmosphereFragment: /* glsl */ `
    precision highp float;
    varying vec3 vPos;
    uniform vec3 uSunDir, uCamRel;
    uniform vec4 uAtmosphere;
    uniform float uRadius, uShell;
    void main() {
      vec3 rd = normalize(vPos - uCamRel);
      vec3 closest = uCamRel - rd * dot(uCamRel, rd);
      float b = length(closest);
      float h = clamp((b / uRadius - 1.0) / (uShell - 1.0), 0.0, 1.0);
      float density = exp(-h * 5.0) * (1.0 - h);
      float mu = dot(closest / b, uSunDir);
      float day = smoothstep(-0.28, 0.45, mu);
      float forward = pow(max(dot(rd, uSunDir), 0.0), 6.0);
      vec3 tint = mix(vec3(1.0, 0.45, 0.22), uAtmosphere.rgb, smoothstep(-0.15, 0.3, mu));
      gl_FragColor = vec4(tint * uAtmosphere.a * density * (day * 0.85 + forward * 0.9), 1.0);
    }
  `,

  ringVertex: /* glsl */ `
    varying vec3 vPos;
    varying float vR;
    void main() {
      vPos = mat3(modelMatrix) * position;
      vR = length(position.xy);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  ringFragment: /* glsl */ `
    precision highp float;
    varying vec3 vPos;
    varying float vR;
    uniform sampler2D uRingMap;
    uniform vec3 uSunDir, uCamRel, uPole;
    uniform float uRadius, uInner, uOuter;
    void main() {
      vec4 t = texture2D(uRingMap, vec2((vR - uInner) / (uOuter - uInner), 0.5));
      if (t.a < 0.004) discard;
      vec3 V = normalize(uCamRel - vPos);
      float sunSide = dot(uPole, uSunDir), camSide = dot(uPole, V);
      // The unlit face only receives light filtered through the ice.
      float light = sunSide * camSide > 0.0 ? 1.0 : mix(0.5, 0.07, t.a);
      light *= 0.55 + 0.45 * smoothstep(0.0, 0.25, abs(sunSide));
      float along = dot(vPos, uSunDir);
      float off = length(vPos - uSunDir * along);
      float shadow = along < 0.0 ? smoothstep(uRadius * 0.955, uRadius * 0.985, off) : 1.0;
      gl_FragColor = vec4(t.rgb * vec3(1.02, 0.96, 0.86) * light * (0.015 + 0.985 * shadow) * 1.25, t.a);
    }
  `,

  starSurfaceVertex: /* glsl */ `
    varying vec3 vObj, vNormalV, vPosV;
    void main() {
      vObj = normalize(position);
      vNormalV = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vPosV = mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  starSurfaceFragment: /* glsl */ `
    precision highp float;
    varying vec3 vObj, vNormalV, vPosV;
    uniform vec3 uColor;
    uniform float uTime, uGranules;
    ${GLSL_NOISE}
    void main() {
      vec3 p = vObj;
      float t = uTime;
      vec3 w = vec3(fbm(p * 3.0 + t * 0.012, 4), fbm(p * 3.0 + 5.2 - t * 0.01, 4), fbm(p * 3.0 + 9.1, 4)) - 0.47;
      float cells = ridged(p * uGranules + w * 3.0 + vec3(0.0, t * 0.05, 0.0), 4);
      float large = fbm(p * 5.0 + w * 2.5 + t * 0.008, 5);
      float lat = abs(p.y);
      float belt = smoothstep(0.05, 0.2, lat) * smoothstep(0.62, 0.4, lat);
      float spot = smoothstep(0.68, 0.76, fbm(p * 4.3 + w * 0.7 + 31.0, 4)) * belt;
      float faculae = smoothstep(0.56, 0.68, fbm(p * 4.3 + w * 0.9 + 31.0, 4)) * belt * (1.0 - spot);

      float mu = clamp(dot(normalize(vNormalV), normalize(-vPosV)), 0.0, 1.0);
      vec3 limb = 1.0 - vec3(0.42, 0.62, 0.80) * (1.0 - mu); // the edge is dimmer and redder
      float b = 0.62 + 0.55 * (1.0 - cells) + 0.42 * (large - 0.45);
      b += faculae * 0.35 * (1.3 - mu);
      // Giants show broad hot and cool patches rather than crisp sunspots.
      float giant = step(uGranules, 20.0);
      b *= mix(1.0 - 0.82 * spot, 0.74 + 0.42 * smoothstep(0.25, 0.68, large), giant);
      vec3 hot = pow(uColor, vec3(1.0, 1.35, 1.35)), deep = pow(uColor, vec3(1.0, 2.0, 2.8));
      gl_FragColor = vec4(mix(deep * 0.7, hot, clamp(b * 0.85, 0.0, 1.0)) * b * limb * 1.12, 1.0);
    }
  `,
  coronaVertex: /* glsl */ `
    varying vec2 vP;
    uniform float uScale;
    void main() {
      vP = position.xy;
      vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      mv.xy += position.xy * uScale;
      gl_Position = projectionMatrix * mv;
    }
  `,
  coronaFragment: /* glsl */ `
    precision highp float;
    varying vec2 vP;
    uniform vec3 uColor;
    uniform float uTime, uCore;
    ${GLSL_NOISE}
    void main() {
      float r = length(vP);
      if (r > 1.0) discard;
      float x = r / uCore; // 1.0 on the star's limb
      vec2 dir = vP / max(r, 1e-4);
      float rays = fbm(vec3(dir * 2.6, uTime * 0.02 + x * 0.12), 5);
      float glow = 0.34 / (1.0 + pow(max(x - 0.9, 0.0) * 2.1, 2.0)) + 0.07 / (1.0 + max(x - 1.0, 0.0) * 0.9);
      glow *= mix(1.0, 0.45 + 1.25 * rays, smoothstep(1.0, 2.2, x));
      gl_FragColor = vec4(uColor * glow * pow(1.0 - r, 1.6), 1.0);
    }
  `,

  orbitVertex: /* glsl */ `
    attribute float aT;
    varying float vT;
    void main() { vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  // Brightest just behind the body, fading along the path already travelled.
  orbitFragment: /* glsl */ `
    varying float vT;
    uniform vec3 uColor;
    uniform float uPhase, uOpacity, uDirection;
    void main() {
      float behind = fract((uPhase - vT) * uDirection);
      gl_FragColor = vec4(uColor, uOpacity * (0.16 + 0.84 * pow(1.0 - behind, 2.5)));
    }
  `,

  beltVertex: /* glsl */ `
    attribute vec4 aOrbit; // displayed radius, phase, inclination, node
    attribute vec2 aStyle; // mean motion (rad/day), brightness
    uniform float uDays, uPixelRatio;
    varying vec3 vColor;
    void main() {
      float a = aOrbit.y + mod(uDays * aStyle.x, 6.2831853);
      vec3 p = vec3(cos(a), sin(a) * sin(aOrbit.z), -sin(a) * cos(aOrbit.z)) * aOrbit.x;
      float c = cos(aOrbit.w), s = sin(aOrbit.w);
      p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float d = -mv.z;
      vColor = vec3(0.62, 0.57, 0.50) * aStyle.y * clamp(140.0 / max(d, 1.0), 0.25, 1.2) * smoothstep(1.0, 6.0, d);
      gl_PointSize = clamp(90.0 / max(d, 1.0), 1.2, 2.4) * uPixelRatio;
      gl_Position = projectionMatrix * mv;
    }
  `,
};
