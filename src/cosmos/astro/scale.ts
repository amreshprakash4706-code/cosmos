import { AU_KM } from "./math";

/** World units per AU in true scale. Explorer mode compresses radius with a square root. */
export const TRUE_UNITS_PER_AU = 100;

export function radialCompress(au: number, scaleT: number): number {
  const r = Math.abs(au);
  const trueU = r * TRUE_UNITS_PER_AU;
  const explU = Math.sqrt(r) * 42;
  return trueU * scaleT + explU * (1 - scaleT);
}

export function bodyRadiusUnits(km: number, scaleT: number, bias = 1): number {
  const trueU = (km / AU_KM) * TRUE_UNITS_PER_AU;
  const expl = Math.pow(Math.max(km, 0.2), 0.33) * 0.065 * bias;
  const v = trueU * scaleT + expl * (1 - scaleT);
  return Math.max(v, 1e-6);
}
