import type { JplElements, SimpleElements } from "./astro/math";

export type { JplElements, SimpleElements };

export type BodyKind = "star" | "planet" | "moon" | "dwarf" | "asteroid" | "comet" | "spacecraft" | "surface";

export type ShaderKind =
  | "sun"
  | "mercury"
  | "venus"
  | "earth"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune"
  | "pluto"
  | "io"
  | "europa"
  | "ganymede"
  | "callisto"
  | "titan"
  | "enceladus"
  | "triton"
  | "ice"
  | "rock"
  | "ceres"
  | "haumea";

export interface Composition {
  name: string;
  pct: number;
  /** CSS color for the donut. From a fixed scientific palette, not invented composition. */
  color: string;
}

export interface Mission {
  year: string;
  name: string;
  summary: string;
}

export interface MoonOrbit {
  parentId: string;
  aKm: number;
  periodDays: number;
  iDeg: number;
  /** Schematic phase at J2000, degrees. Not a measured mean anomaly. */
  phaseDeg: number;
  retrograde?: boolean;
  eccentric?: boolean;
}

export interface Encounter {
  /** ISO-8601 UTC date. */
  date: string;
  bodyId: string;
  note: string;
}

export interface SpacecraftPath {
  kind: "encounters";
  encounters: Encounter[];
  /** After the last encounter, AU per day along a schematic asymptote. */
  escapeAuPerDay?: number;
  /** Ecliptic latitude of the post-encounter asymptote, degrees. Approximate. */
  escapeLatDeg?: number;
}

export interface StationPath {
  kind: "leo";
  parentId: string;
  altKm: number;
  periodMin: number;
  iDeg: number;
}

export interface L2Path {
  kind: "sel2";
  /** Distance beyond Earth, km. */
  distKm: number;
}

export interface SurfacePath {
  kind: "surface";
  parentId: string;
  latDeg: number;
  lonDeg: number;
}

export type CraftPath = SpacecraftPath | StationPath | L2Path | SurfacePath;

export interface BodyDef {
  id: string;
  name: string;
  kind: BodyKind;
  radiusKm: number;
  /** Null when a published mass is not included (small moons). */
  massKg: number | null;
  densityGcm3: number | null;
  gravityMs2: number | null;
  escapeKmS: number | null;
  /** Sidereal rotation about the IAU pole, hours. Sign is spin sense about that pole. */
  rotationHours: number | null;
  axialTiltDeg: number | null;
  tempK: readonly number[];
  description: string;
  discovery: string;
  facts: readonly string[];
  atmosphere?: readonly Composition[];
  missions: readonly Mission[];
  color: string;
  shader: ShaderKind;
  approximate: boolean;
  source: string;
  jpl?: JplElements;
  /** Published sidereal period, days, for display (planets). */
  periodDays?: number;
  simple?: SimpleElements;
  moon?: MoonOrbit;
  craft?: CraftPath;
  /** Explorer-mode radius tweak, 1 = formula default. */
  visualBias?: number;
  rings?: { innerRp: number; outerRp: number; color: string };
  plume?: boolean;
  locked?: boolean;
}

export interface Layers {
  orbits: boolean;
  labels: boolean;
  moons: boolean;
  asteroids: boolean;
  kuiper: boolean;
  trojans: boolean;
  comets: boolean;
  spacecraft: boolean;
  constellations: boolean;
  grid: boolean;
  heliosphere: boolean;
  oort: boolean;
}

export type Quality = "low" | "medium" | "high" | "ultra";
export type Units = "metric" | "imperial";

export interface LiveStats {
  id: string;
  distSunKm: number;
  distEarthKm: number;
  lightSunSec: number;
  lightEarthSec: number;
  speedKmS: number;
  speedNote: string;
  orbitFrac: number;
  aAu: number | null;
  e: number | null;
  iDeg: number | null;
  periodDays: number | null;
}

export interface TourStep {
  bodyId: string;
  seconds: number;
  subtitle: string;
  /** Camera distance in visual radii of the target. */
  distMul: number;
  pitch: number;
  yaw: number;
  /** If set, time plays at this many sim-seconds per real second. */
  speed?: number;
}

export interface Tour {
  id: string;
  title: string;
  summary: string;
  steps: readonly TourStep[];
}

export interface SkyEvent {
  id: string;
  title: string;
  date: string;
  jd: number;
  note: string;
}
