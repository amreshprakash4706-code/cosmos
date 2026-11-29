import * as THREE from "three";

const NOISE = /* glsl */ `
float hash13(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash13(i), hash13(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 2.4);
    a *= 0.5;
  }
  return v;
}
`;

const VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vObj;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vObj = position;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
  #include <logdepthbuf_vertex>
}
`;

const BODY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vObj;
uniform vec3 uSun;
uniform vec3 uSunEq;
uniform float uSpin;
uniform float uTime;
uniform float uStyle;
uniform vec3 uColor;
uniform float uRingInner;
uniform float uRingOuter;
uniform float uHasRings;
${NOISE}
#include <common>
#include <logdepthbuf_pars_fragment>

vec3 eqPos(vec3 p, float spin) {
  float c = cos(spin);
  float s = sin(spin);
  return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
}

void main() {
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uSun - vWorld);
  vec3 V = normalize(cameraPosition - vWorld);
  float ndl = dot(N, L);
  float day = clamp(ndl, 0.0, 1.0);
  float wrap = clamp(ndl * 0.65 + 0.35, 0.0, 1.0);
  vec3 p = normalize(vObj);
  float lat = p.y;
  float lon = atan(p.z, p.x);
  vec3 col = uColor;
  float style = uStyle;

  if (style < 0.5) {
    // mercury
    float c = fbm(p * 7.0);
    col = mix(vec3(0.45, 0.43, 0.40), vec3(0.72, 0.68, 0.62), c);
    col *= 0.75 + 0.5 * fbm(p * 22.0);
    float crater = smoothstep(0.62, 0.78, fbm(p * 14.0));
    col *= 1.0 - 0.35 * crater;
  } else if (style < 1.5) {
    // venus
    float c = fbm(p * 3.0 + vec3(0.0, uTime * 0.01, 0.0));
    col = mix(vec3(0.86, 0.74, 0.46), vec3(0.96, 0.90, 0.70), c);
    col = mix(col, vec3(0.72, 0.58, 0.32), smoothstep(0.55, 0.8, fbm(p * 8.0)));
  } else if (style < 2.5) {
    // earth
    float cont = fbm(p * 2.4);
    float cont2 = fbm(p * 6.0);
    float land = smoothstep(0.48, 0.56, cont + cont2 * 0.15);
    float ice = smoothstep(0.72, 0.92, abs(lat));
    vec3 ocean = vec3(0.05, 0.18, 0.38);
    vec3 shore = vec3(0.10, 0.32, 0.42);
    vec3 grass = vec3(0.18, 0.32, 0.16);
    vec3 dry = vec3(0.45, 0.38, 0.24);
    vec3 ground = mix(grass, dry, smoothstep(0.45, 0.7, cont2));
    col = mix(mix(ocean, shore, smoothstep(0.42, 0.5, cont)), ground, land);
    col = mix(col, vec3(0.93, 0.95, 0.97), ice);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 70.0) * (1.0 - land) * (1.0 - ice);
    col += vec3(0.65, 0.75, 0.85) * spec * day;
    float cities = smoothstep(0.62, 0.82, fbm(p * 18.0)) * land * (1.0 - ice);
    float night = 1.0 - smoothstep(-0.05, 0.15, ndl);
    col += vec3(1.0, 0.82, 0.45) * cities * night * 1.15;
  } else if (style < 3.5) {
    // mars
    float n = fbm(p * 4.0);
    col = mix(vec3(0.55, 0.24, 0.12), vec3(0.78, 0.42, 0.26), n);
    col = mix(col, vec3(0.35, 0.16, 0.10), smoothstep(0.6, 0.85, fbm(p * 9.0)));
    float cap = smoothstep(0.78, 0.95, abs(lat));
    col = mix(col, vec3(0.94, 0.95, 0.96), cap);
  } else if (style < 4.5) {
    // jupiter
    float band = sin(lat * 18.0 + fbm(vec3(lon * 0.5, lat * 4.0, 2.0)) * 1.4);
    col = mix(vec3(0.62, 0.42, 0.28), vec3(0.90, 0.78, 0.62), smoothstep(-0.4, 0.7, band));
    col = mix(col, vec3(0.78, 0.55, 0.40), smoothstep(0.55, 0.9, fbm(vec3(lon * 2.0, lat * 10.0, 1.0))));
    float dlat = lat + 0.22;
    float dlon = lon + 1.15;
    dlon = mod(dlon + 3.14159, 6.28318) - 3.14159;
    float grs = exp(-(dlat * dlat * 90.0 + dlon * dlon * 28.0));
    col = mix(col, vec3(0.72, 0.28, 0.18), smoothstep(0.15, 0.7, grs));
  } else if (style < 5.5) {
    // saturn
    float band = sin(lat * 16.0);
    col = mix(vec3(0.86, 0.74, 0.48), vec3(0.96, 0.90, 0.72), band * 0.5 + 0.5);
    col *= 0.92 + 0.12 * fbm(vec3(lon, lat * 8.0, 1.0));
  } else if (style < 6.5) {
    // uranus
    col = mix(vec3(0.55, 0.82, 0.80), vec3(0.78, 0.95, 0.93), fbm(p * 3.0));
    col *= 0.94 + 0.08 * sin(lat * 20.0);
  } else if (style < 7.5) {
    // neptune
    float n = fbm(p * 3.5);
    col = mix(vec3(0.10, 0.22, 0.72), vec3(0.25, 0.45, 0.95), n);
    float storm = exp(-pow(lat - 0.15, 2.0) * 40.0 - pow(lon - 0.8, 2.0) * 18.0);
    col = mix(col, vec3(0.05, 0.12, 0.35), smoothstep(0.2, 0.8, storm));
  } else if (style < 8.5) {
    // pluto
    float n = fbm(p * 5.0);
    col = mix(vec3(0.72, 0.58, 0.46), vec3(0.90, 0.82, 0.74), n);
    float dlat = lat - 0.25;
    float dlon = lon - 0.6;
    float heart = exp(-(dlat * dlat * 14.0 + dlon * dlon * 7.0));
    col = mix(col, vec3(0.93, 0.90, 0.86), smoothstep(0.25, 0.75, heart));
  } else if (style < 9.5) {
    // io
    float n = fbm(p * 6.0);
    col = mix(vec3(0.85, 0.75, 0.20), vec3(0.95, 0.95, 0.55), n);
    col = mix(col, vec3(0.75, 0.25, 0.08), smoothstep(0.62, 0.8, fbm(p * 14.0)));
    float spot = smoothstep(0.72, 0.86, fbm(p * 9.0));
    col = mix(col, vec3(0.15, 0.08, 0.05), spot);
  } else if (style < 10.5) {
    // europa
    col = vec3(0.86, 0.90, 0.88);
    float cracks = smoothstep(0.46, 0.54, abs(fract(sin(lat * 40.0 + fbm(p * 8.0) * 6.0) * 8.0) - 0.5));
    col = mix(vec3(0.55, 0.32, 0.22), col, cracks);
    col *= 0.9 + 0.15 * fbm(p * 10.0);
  } else if (style < 11.5) {
    // ganymede
    float n = fbm(p * 4.0);
    col = mix(vec3(0.45, 0.40, 0.36), vec3(0.72, 0.68, 0.62), n);
    float groove = abs(sin((lat + fbm(p * 3.0)) * 30.0));
    col *= 0.85 + 0.2 * groove;
  } else if (style < 12.5) {
    // callisto
    float n = fbm(p * 8.0);
    col = mix(vec3(0.32, 0.30, 0.28), vec3(0.55, 0.50, 0.46), n);
    float crater = smoothstep(0.55, 0.75, fbm(p * 16.0));
    col *= 1.0 - 0.4 * crater;
  } else if (style < 13.5) {
    // titan body, under the haze
    col = mix(vec3(0.55, 0.32, 0.16), vec3(0.75, 0.48, 0.24), fbm(p * 3.0));
  } else if (style < 14.5) {
    // generic ice
    float n = fbm(p * 5.0);
    col = mix(uColor * 0.75, uColor, n);
    col = mix(col, vec3(0.95), smoothstep(0.7, 0.95, abs(lat)) * 0.4);
  } else if (style < 15.5) {
    // rock
    float n = fbm(p * 5.0);
    col = uColor * (0.7 + 0.55 * n);
    col *= 1.0 - 0.3 * smoothstep(0.6, 0.85, fbm(p * 12.0));
  } else if (style < 16.5) {
    // ceres
    float n = fbm(p * 6.0);
    col = mix(vec3(0.55, 0.52, 0.48), vec3(0.78, 0.75, 0.70), n);
    float salt = exp(-pow(lat - 0.15, 2.0) * 80.0 - pow(lon - 1.0, 2.0) * 80.0);
    col = mix(col, vec3(0.95, 0.95, 0.92), smoothstep(0.4, 0.9, salt));
  } else if (style < 17.5) {
    // enceladus
    col = vec3(0.92, 0.96, 0.97);
    float tiger = smoothstep(0.55, 0.95, -lat) * smoothstep(0.15, 0.0, abs(fract(lon * 1.4) - 0.5));
    col = mix(col, vec3(0.55, 0.75, 0.85), tiger);
    col *= 0.92 + 0.1 * fbm(p * 12.0);
  } else if (style < 18.5) {
    // triton
    float n = fbm(p * 4.0);
    col = mix(vec3(0.75, 0.78, 0.76), vec3(0.55, 0.42, 0.40), n);
    col = mix(col, vec3(0.95, 0.97, 0.98), smoothstep(0.55, 0.9, abs(lat)));
  } else {
    col = uColor * (0.75 + 0.4 * fbm(p * 4.0));
  }

  // limb
  float mu = clamp(dot(N, V), 0.0, 1.0);
  col *= 0.82 + 0.18 * mu;

  // saturn / uranus ring shadow in the equatorial frame
  if (uHasRings > 0.5) {
    vec3 eq = eqPos(p, uSpin);
    vec3 rd = normalize(uSunEq);
    if (abs(rd.y) > 0.02) {
      float t = -eq.y / rd.y;
      if (t > 0.0) {
        vec3 hit = eq + rd * t;
        float rr = length(hit.xz);
        if (rr > uRingInner && rr < uRingOuter) {
          float gap = smoothstep(0.045, 0.0, abs(rr - (uRingInner + uRingOuter) * 0.48));
          float sh = 0.62 * (1.0 - gap * 0.75);
          col *= 1.0 - sh;
        }
      }
    }
  }

  vec3 lit = col * (wrap * 0.92 + 0.04);
  // keep a little night-side albedo, plus earth city lights already added
  lit += col * (1.0 - day) * 0.03;
  gl_FragColor = vec4(lit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SUN_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vObj;
uniform float uTime;
${NOISE}
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  float mu = clamp(dot(N, V), 0.0, 1.0);
  float limb = pow(mu, 0.45);
  vec3 p = normalize(vObj);
  float g = fbm(p * 18.0 + vec3(uTime * 0.035, uTime * 0.02, 0.0));
  float g2 = fbm(p * 40.0 - vec3(uTime * 0.05));
  vec3 hot = vec3(1.0, 0.96, 0.82);
  vec3 edge = vec3(0.95, 0.32, 0.05);
  vec3 col = mix(edge, hot, limb);
  col *= 0.82 + 0.35 * g + 0.08 * g2;
  float spots = fbm(p * 5.0 + vec3(uTime * 0.008, 0.2, 0.0));
  float spot = smoothstep(0.18, 0.05, spots);
  col *= 1.0 - 0.55 * spot * limb;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const ATMO_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec3 vNormal;
uniform vec3 uColor;
uniform float uStrength;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);
  gl_FragColor = vec4(uColor, fres * uStrength);
}
`;

const CLOUD_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vObj;
uniform vec3 uSun;
uniform float uTime;
${NOISE}
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec3 p = normalize(vObj);
  float n = fbm(p * 3.2 + vec3(uTime * 0.012, 0.0, uTime * 0.008));
  float a = smoothstep(0.48, 0.68, n);
  if (a < 0.02) discard;
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uSun - vWorld);
  float day = clamp(dot(N, L), 0.0, 1.0);
  vec3 col = vec3(0.95, 0.96, 0.98) * (0.25 + 0.85 * day);
  gl_FragColor = vec4(col, a * 0.72);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const RING_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec3 vObj;
uniform vec3 uSunLocal;
uniform vec3 uColor;
uniform float uInner;
uniform float uOuter;
${NOISE}
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vObj.xz);
  if (r < uInner || r > uOuter) discard;
  float t = (r - uInner) / (uOuter - uInner);
  float bands = 0.45 + 0.55 * (0.5 + 0.5 * sin(r * 46.0 + fbm(vec3(r * 4.0, 0.0, 0.0)) * 3.0));
  float cassini = smoothstep(0.03, 0.0, abs(r - (uInner + uOuter) * 0.48));
  float alpha = bands * (1.0 - cassini) * 0.9;
  alpha *= smoothstep(uInner, uInner + 0.05, r) * smoothstep(uOuter, uOuter - 0.08, r);
  vec3 rd = normalize(uSunLocal);
  vec3 p = vObj;
  float b = dot(-p, rd);
  float h = b * b - dot(p, p) + 1.0;
  float shadow = (b > 0.0 && h > 0.0) ? 0.28 : 1.0;
  vec3 col = uColor * (0.65 + 0.5 * bands) * shadow;
  // lit from the sun side of the ring plane
  col *= 0.55 + 0.45 * clamp(rd.y * 2.0 + 0.5, 0.15, 1.0);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const CORONA_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vObj;
uniform float uTime;
${NOISE}
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 1.6);
  float flame = fbm(normalize(vObj) * 3.0 + vec3(0.0, uTime * 0.05, uTime * 0.03));
  float a = fres * smoothstep(0.35, 0.85, flame) * 0.85;
  if (a < 0.02) discard;
  vec3 col = mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.85, 0.45), flame);
  gl_FragColor = vec4(col, a);
}
`;

const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vObj;
uniform float uTime;
${NOISE}
void main() {
  vec3 d = normalize(vObj);
  float band = exp(-pow(d.y * 1.15 + d.x * 0.15, 2.0) * 18.0);
  float dust = fbm(d * 6.0);
  vec3 col = vec3(0.015, 0.02, 0.035);
  col += vec3(0.10, 0.09, 0.14) * band * (0.45 + dust);
  col += vec3(0.16, 0.12, 0.08) * band * dust * 0.5;
  gl_FragColor = vec4(col, 1.0);
}
`;

const ROCK_VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vColor;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  #ifdef USE_INSTANCING_COLOR
    vColor = instanceColor;
  #else
    vColor = vec3(0.6);
  #endif
  #ifdef USE_INSTANCING
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix * instanceMatrix) * normal);
  #else
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
  #endif
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
  #include <logdepthbuf_vertex>
}
`;

const ROCK_FRAG = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec3 vColor;
uniform vec3 uSun;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec3 N = normalize(vNormal);
  vec3 L = normalize(uSun - vWorld);
  float wrap = clamp(dot(N, L) * 0.7 + 0.3, 0.05, 1.0);
  gl_FragColor = vec4(vColor * wrap, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const SKY_VERT = /* glsl */ `
varying vec3 vObj;
void main() {
  vObj = position;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w;
}
`;

function baseUniforms(extra: Record<string, THREE.IUniform>): { [k: string]: THREE.IUniform } {
  return extra;
}

export const STYLE_ID: Record<string, number> = {
  mercury: 0,
  venus: 1,
  earth: 2,
  mars: 3,
  jupiter: 4,
  saturn: 5,
  uranus: 6,
  neptune: 7,
  pluto: 8,
  io: 9,
  europa: 10,
  ganymede: 11,
  callisto: 12,
  titan: 13,
  ice: 14,
  rock: 15,
  ceres: 16,
  enceladus: 17,
  triton: 18,
  haumea: 15,
};

export function makeBodyMaterial(style: string, color: THREE.Color, rings: { innerRp: number; outerRp: number } | null): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: BODY_FRAG,
    uniforms: baseUniforms({
      uSun: { value: new THREE.Vector3(1, 0, 0) },
      uSunEq: { value: new THREE.Vector3(1, 0.2, 0) },
      uSpin: { value: 0 },
      uTime: { value: 0 },
      uStyle: { value: STYLE_ID[style] ?? 15 },
      uColor: { value: color.clone() },
      uRingInner: { value: rings?.innerRp ?? 1.2 },
      uRingOuter: { value: rings?.outerRp ?? 2.2 },
      uHasRings: { value: rings ? 1 : 0 },
    }),
  });
}

export function makeSunMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: SUN_FRAG,
    uniforms: { uTime: { value: 0 } },
    toneMapped: false,
  });
}

export function makeAtmoMaterial(color: THREE.Color, strength: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: ATMO_FRAG,
    uniforms: { uColor: { value: color }, uStrength: { value: strength } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.FrontSide,
  });
}

export function makeCloudMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: CLOUD_FRAG,
    uniforms: { uSun: { value: new THREE.Vector3() }, uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
  });
}

export function makeRingMaterial(color: THREE.Color, inner: number, outer: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: RING_FRAG,
    uniforms: {
      uSunLocal: { value: new THREE.Vector3(1, 0.4, 0) },
      uColor: { value: color },
      uInner: { value: inner },
      uOuter: { value: outer },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function makeCoronaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: CORONA_FRAG,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    toneMapped: false,
  });
}

export function makeSkyMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: { uTime: { value: 0 } },
    depthWrite: false,
    side: THREE.BackSide,
    toneMapped: false,
  });
}

export function makeRockMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: ROCK_VERT,
    fragmentShader: ROCK_FRAG,
    uniforms: { uSun: { value: new THREE.Vector3() } },
  });
}

export function makeStarTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  if (!g) return new THREE.CanvasTexture(c);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.25, "rgba(255,255,255,0.85)");
  grd.addColorStop(0.55, "rgba(255,255,255,0.15)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d");
  if (!g) return new THREE.CanvasTexture(c);
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, "rgba(255,244,220,0.95)");
  grd.addColorStop(0.18, "rgba(255,190,90,0.55)");
  grd.addColorStop(0.45, "rgba(255,120,30,0.12)");
  grd.addColorStop(1, "rgba(255,80,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
