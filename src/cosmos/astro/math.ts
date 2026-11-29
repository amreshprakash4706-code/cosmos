/** Astronomical helpers. Simulation distances are AU (ecliptic J2000 frame) until the render boundary. */

export const AU_KM = 149_597_870.7;
export const J2000 = 2_451_545.0;
/** Gaussian gravitational parameter of the Sun, km^3/s^2. NASA/JPL. */
export const GM_SUN_KM = 1.32712440018e11;
export const C_KM_S = 299_792.458;
export const DAY_SEC = 86_400;
export const EARTH_YEAR_DAYS = 365.256363;
export const EARTH_G = 9.80665;

export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export function v3(x = 0, y = 0, z = 0): V3 {
  return { x, y, z };
}

export function setV(o: V3, x: number, y: number, z: number): V3 {
  o.x = x;
  o.y = y;
  o.z = z;
  return o;
}

export function copyV(o: V3, a: V3): V3 {
  return setV(o, a.x, a.y, a.z);
}

export function addV(o: V3, a: V3, b: V3): V3 {
  return setV(o, a.x + b.x, a.y + b.y, a.z + b.z);
}

export function subV(o: V3, a: V3, b: V3): V3 {
  return setV(o, a.x - b.x, a.y - b.y, a.z - b.z);
}

export function scaleV(o: V3, a: V3, s: number): V3 {
  return setV(o, a.x * s, a.y * s, a.z * s);
}

export function lenV(a: V3): number {
  return Math.hypot(a.x, a.y, a.z);
}

export function normV(o: V3, a: V3): V3 {
  const L = lenV(a);
  if (L < 1e-15) return setV(o, 0, 0, 0);
  return scaleV(o, a, 1 / L);
}

export function dotV(a: V3, b: V3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function wrapDeg(d: number): number {
  const w = d % 360;
  return w < 0 ? w + 360 : w;
}

export function wrapPi(rad: number): number {
  const two = Math.PI * 2;
  let x = rad % two;
  if (x > Math.PI) x -= two;
  if (x < -Math.PI) x += two;
  return x;
}

/**
 * Newton/Halley solver for Kepler's equation M = E − e sin E.
 * Stable for comet eccentricities (Halley e ≈ 0.967). Angles in radians.
 */
export function solveKepler(M: number, e: number): number {
  const ecc = Math.min(Math.max(e, 0), 0.999_999);
  let m = wrapPi(M);
  let E = ecc < 0.8 ? m : Math.PI * Math.sign(m || 1);
  if (ecc > 0.8) E = m + ecc * Math.sin(m);
  for (let i = 0; i < 20; i++) {
    const s = Math.sin(E);
    const c = Math.cos(E);
    const f = E - ecc * s - m;
    const fp = 1 - ecc * c;
    const fpp = ecc * s;
    const denom = fp - (f * fpp) / (2 * fp);
    const d = denom === 0 ? f / (fp || 1e-12) : f / denom;
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return E;
}

/** JPL "Approximate Positions" linear elements. Angles in degrees, a in AU, rates per Julian century. */
export interface JplElements {
  a: number;
  ad: number;
  e: number;
  ed: number;
  I: number;
  Id: number;
  L: number;
  Ld: number;
  w: number;
  wd: number;
  N: number;
  Nd: number;
}

/**
 * Heliocentric ecliptic position in AU.
 * Frame: +X vernal equinox, +Y 90° in the ecliptic, +Z north ecliptic pole.
 * Linear secular rates only — see the About panel for accuracy limits.
 */
export function jplPosition(el: JplElements, jd: number, out: V3, meanAnomalyOverride?: number): V3 {
  const T = (jd - J2000) / 36_525;
  const a = el.a + el.ad * T;
  const e = Math.min(Math.max(el.e + el.ed * T, 0), 0.999);
  const I = (el.I + el.Id * T) * DEG;
  const L = wrapDeg(el.L + el.Ld * T) * DEG;
  const wBar = wrapDeg(el.w + el.wd * T) * DEG;
  const Om = wrapDeg(el.N + el.Nd * T) * DEG;
  const M = meanAnomalyOverride ?? wrapPi(L - wBar);
  const w = wrapPi(wBar - Om);
  const E = solveKepler(M, e);
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const xv = a * (cosE - e);
  const yv = a * Math.sqrt(Math.max(0, 1 - e * e)) * sinE;
  const v = Math.atan2(yv, xv);
  const r = Math.hypot(xv, yv);
  const cosN = Math.cos(Om);
  const sinN = Math.sin(Om);
  const cosVW = Math.cos(v + w);
  const sinVW = Math.sin(v + w);
  const cosI = Math.cos(I);
  const sinI = Math.sin(I);
  out.x = r * (cosN * cosVW - sinN * sinVW * cosI);
  out.y = r * (sinN * cosVW + cosN * sinVW * cosI);
  out.z = r * sinVW * sinI;
  return out;
}

export function jplMeanLongitudeDeg(el: JplElements, jd: number): number {
  const T = (jd - J2000) / 36_525;
  return wrapDeg(el.L + el.Ld * T);
}

/** Classical elements with mean anomaly at `epoch` (degrees). No secular rates. */
export interface SimpleElements {
  epoch: number;
  a: number;
  e: number;
  iDeg: number;
  omDeg: number;
  nodeDeg: number;
  Mdeg: number;
  periodDays: number;
}

export function simplePosition(el: SimpleElements, jd: number, out: V3, meanOverride?: number): V3 {
  const n = (Math.PI * 2) / el.periodDays;
  const M = meanOverride ?? (el.Mdeg * DEG + n * (jd - el.epoch));
  const a = el.a;
  const e = Math.min(Math.max(el.e, 0), 0.999_999);
  const I = el.iDeg * DEG;
  const w = el.omDeg * DEG;
  const Om = el.nodeDeg * DEG;
  const E = solveKepler(wrapPi(M), e);
  const cosE = Math.cos(E);
  const sinE = Math.sin(E);
  const xv = a * (cosE - e);
  const yv = a * Math.sqrt(Math.max(0, 1 - e * e)) * sinE;
  const v = Math.atan2(yv, xv);
  const r = Math.hypot(xv, yv);
  const cosN = Math.cos(Om);
  const sinN = Math.sin(Om);
  const cosVW = Math.cos(v + w);
  const sinVW = Math.sin(v + w);
  const cosI = Math.cos(I);
  const sinI = Math.sin(I);
  out.x = r * (cosN * cosVW - sinN * sinVW * cosI);
  out.y = r * (sinN * cosVW + cosN * sinVW * cosI);
  out.z = r * sinVW * sinI;
  return out;
}

/** Mean anomaly progress 0–1 since perihelion. */
export function meanAnomalyFraction(Mrad: number): number {
  const two = Math.PI * 2;
  let x = Mrad % two;
  if (x < 0) x += two;
  return x / two;
}

export function visVivaKmS(gmKm: number, rKm: number, aKm: number): number {
  if (rKm <= 0 || aKm === 0) return 0;
  const v2 = gmKm * (2 / rKm - 1 / aKm);
  return v2 > 0 ? Math.sqrt(v2) : 0;
}

/** Map ecliptic (x, y, z) to three.js (x, up, z) with +Y = ecliptic north. A proper rotation. */
export function eclipticToThree(src: V3, out: { set: (x: number, y: number, z: number) => void }): void {
  out.set(src.x, src.z, -src.y);
}

export function slerpDir(ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number, out: V3): V3 {
  const al = Math.hypot(ax, ay, az) || 1;
  const bl = Math.hypot(bx, by, bz) || 1;
  let dx = ax / al;
  let dy = ay / al;
  let dz = az / al;
  const ex = bx / bl;
  const ey = by / bl;
  const ez = bz / bl;
  let cos = dx * ex + dy * ey + dz * ez;
  cos = Math.min(1, Math.max(-1, cos));
  const omega = Math.acos(cos);
  if (omega < 1e-5) return setV(out, dx, dy, dz);
  const so = Math.sin(omega);
  const s0 = Math.sin((1 - t) * omega) / so;
  const s1 = Math.sin(t * omega) / so;
  return setV(out, dx * s0 + ex * s1, dy * s0 + ey * s1, dz * s0 + ez * s1);
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
