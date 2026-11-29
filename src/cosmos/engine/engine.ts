import * as THREE from "three";
import { CosmosAudio } from "../audio";
import {
  AU_KM,
  C_KM_S,
  DEG,
  GM_SUN_KM,
  J2000,
  copyV,
  jplMeanLongitudeDeg,
  jplPosition,
  lenV,
  meanAnomalyFraction,
  mulberry32,
  setV,
  simplePosition,
  slerpDir,
  v3,
  visVivaKmS,
  wrapPi,
  type V3,
} from "../astro/math";
import { bodyRadiusUnits, radialCompress } from "../astro/scale";
import { dateToJd, formatDuration, formatJd, formatSpeed, MAX_RATE, nowJd, SPEED_PRESETS } from "../astro/time";
import { CATALOG, EARTH_ID, getBody } from "../data/catalog";
import { getTour } from "../data/tours";
import type { BodyDef, Layers, LiveStats, Quality, Units } from "../types";
import {
  makeAtmoMaterial,
  makeBodyMaterial,
  makeCloudMaterial,
  makeCoronaMaterial,
  makeGlowTexture,
  makeRingMaterial,
  makeRockMaterial,
  makeSkyMaterial,
  makeStarTexture,
  makeSunMaterial,
} from "./shaders";

const G_KM = 6.6743e-20;
const CB_ORBIT = [0xe69f00, 0x56b4e9, 0x009e73, 0xf0e442, 0x0072b2, 0xd55e00, 0xcc79a7, 0x999999];

export interface ClockView {
  dateLabel: string;
  speedLabel: string;
  scaleLabel: string;
  lightLabel: string;
}

export interface TourView {
  id: string;
  title: string;
  step: number;
  steps: number;
  text: string;
}

export interface SimState {
  selectedId: string | null;
  hoverId: string | null;
  playing: boolean;
  speed: number;
  scale: number;
  follow: boolean;
  layers: Layers;
  quality: Quality;
  units: Units;
  muted: boolean;
  reducedMotion: boolean;
  colorblind: boolean;
  tour: TourView | null;
  ready: boolean;
  fallback: boolean;
  intro: boolean;
  viewFromId: string | null;
  live: LiveStats | null;
}

interface Flight {
  t: number;
  dur: number;
  fromYaw: number;
  toYaw: number;
  fromPitch: number;
  toPitch: number;
  fromDist: number;
  toDist: number;
  fromFocus: V3;
  targetId: string;
}

interface EncNode {
  jd: number;
  pos: V3;
}

interface Runtime {
  def: BodyDef;
  slot: "star" | "kepler" | "moon" | "craft";
  sim: V3;
  root: THREE.Group;
  tilt: THREE.Group;
  surface: THREE.Mesh;
  clouds?: THREE.Mesh;
  atmo?: THREE.Mesh;
  ring?: THREE.Mesh;
  plume?: THREE.Points;
  sprite?: THREE.Sprite;
  orbit?: THREE.Line;
  orbitN: number;
  mat: THREE.ShaderMaterial;
  enc?: EncNode[];
  escapeAuPerDay?: number;
  escapeLatDeg?: number;
}

interface RockBelt {
  mesh: THREE.InstancedMesh;
  a: Float32Array;
  e: Float32Array;
  inc: Float32Array;
  m0: Float32Array;
  node: Float32Array;
  om: Float32Array;
  km: Float32Array;
  phase: Float32Array;
  l4: Uint8Array;
  count: number;
  mode: "belt" | "kuiper" | "trojan";
}

const DEFAULT_LAYERS: Layers = {
  orbits: true,
  labels: true,
  moons: true,
  asteroids: true,
  kuiper: true,
  trojans: true,
  comets: true,
  spacecraft: true,
  constellations: false,
  grid: false,
  heliosphere: false,
  oort: false,
};

const QUALITY_COUNT: Record<Quality, { belt: number; kuiper: number; trojan: number; oort: number; stars: number; dpr: number }> = {
  low: { belt: 4000, kuiper: 1400, trojan: 600, oort: 4000, stars: 1400, dpr: 1 },
  medium: { belt: 12000, kuiper: 4000, trojan: 1400, oort: 8000, stars: 2600, dpr: 1.35 },
  high: { belt: 24000, kuiper: 8000, trojan: 2400, oort: 14000, stars: 4200, dpr: 1.75 },
  ultra: { belt: 36000, kuiper: 14000, trojan: 4000, oort: 22000, stars: 6400, dpr: 2 },
};

const ATMOS: Record<string, { color: string; strength: number; pad: number }> = {
  earth: { color: "#8ec5ff", strength: 0.9, pad: 1.065 },
  mars: { color: "#e08a62", strength: 0.42, pad: 1.045 },
  venus: { color: "#f0e0b0", strength: 1.05, pad: 1.08 },
  jupiter: { color: "#e6d2b0", strength: 0.5, pad: 1.045 },
  saturn: { color: "#f0ddb4", strength: 0.48, pad: 1.045 },
  uranus: { color: "#bffff0", strength: 0.72, pad: 1.06 },
  neptune: { color: "#6aa0ff", strength: 0.78, pad: 1.06 },
  titan: { color: "#e39a4a", strength: 1.3, pad: 1.2 },
  triton: { color: "#d5e4ea", strength: 0.32, pad: 1.04 },
  pluto: { color: "#f0e6dc", strength: 0.22, pad: 1.035 },
};

function smooth(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function isoToJd(iso: string): number {
  const [ys, ms, ds] = iso.split("-");
  return dateToJd(Number(ys), Number(ms), Number(ds));
}

function spinOf(def: BodyDef, jd: number): number {
  if (!def.rotationHours) return 0;
  return ((jd - J2000) / (def.rotationHours / 24)) * Math.PI * 2;
}

function detectQuality(): Quality {
  const cores = navigator.hardwareConcurrency ?? 8;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  if (coarse && (cores <= 4 || mem <= 3)) return "medium";
  if (coarse) return "high";
  if (cores >= 8 && mem >= 8) return "ultra";
  if (cores >= 4) return "high";
  return "medium";
}

export class CosmosEngine {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.01, 100000);
  private list: Runtime[] = [];
  private byId = new Map<string, Runtime>();
  private belts: RockBelt[] = [];
  private oort: THREE.Points | null = null;
  private sky = new THREE.Group();
  private constel: THREE.LineSegments | null = null;
  private grid: THREE.LineSegments | null = null;
  private helio: THREE.Mesh[] = [];
  private reticle: THREE.Mesh;
  private rockMat: THREE.ShaderMaterial;
  private sunGlow: THREE.Sprite | null = null;
  private coronaMat: THREE.ShaderMaterial | null = null;
  private sunMat: THREE.ShaderMaterial | null = null;
  private audio: CosmosAudio;
  private labels = new Map<string, HTMLButtonElement>();
  private abort = new AbortController();
  private keys = new Set<string>();
  private pointers = new Map<number, { x: number; y: number }>();
  private drag: { x: number; y: number; moved: boolean; button: number; pinch: number } | null = null;
  private focusSim = v3();
  private focusDisplay = new THREE.Vector3();
  private sunDisplay = new THREE.Vector3();
  private nudge = new THREE.Vector3();
  private tmp = v3();
  private tmp2 = v3();
  private tmp3 = v3();
  private tA = new THREE.Vector3();
  private tB = new THREE.Vector3();
  private tC = new THREE.Vector3();
  private mat4 = new THREE.Matrix4();
  private clock = new THREE.Timer();
  private jd = nowJd();
  private speed = 0;
  private playing = false;
  private scaleT = 0;
  private scaleTarget = 0;
  private camYaw = 0.55;
  private camPitch = 0.42;
  private camDist = 560;
  private follow = true;
  private selectedId: string | null = null;
  private hoverId: string | null = null;
  private viewFromId: string | null = null;
  private flight: Flight | null = null;
  private intro = 0;
  private introDur = 7.2;
  private layers: Layers = { ...DEFAULT_LAYERS };
  private quality: Quality = "high";
  private units: Units = "metric";
  private muted = false;
  private reduced = false;
  private colorblind = false;
  private tour: { id: string; step: number; t: number } | null = null;
  private live: LiveStats | null = null;
  private lastLive = 0;
  private lastHash = 0;
  private dirty = true;
  private dead = false;
  private ready = false;
  private fallback = false;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsStamp = 0;
  private mapScale = 1;
  private mapMax = 34;
  private disposed = false;

  constructor(
    private opts: {
      canvas: HTMLCanvasElement;
      labels: HTMLElement;
      minimap: HTMLCanvasElement;
      onClock: (c: ClockView) => void;
      onChange: (s: SimState) => void;
    },
  ) {
    this.audio = new CosmosAudio();
    this.reticle = new THREE.Mesh(
      new THREE.RingGeometry(1.22, 1.32, 72),
      new THREE.MeshBasicMaterial({
        color: 0xe4a853,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    this.reticle.rotation.x = -Math.PI / 2;
    this.reticle.visible = false;
    this.rockMat = makeRockMaterial();
    this.loadSettings();
    this.parseHash();
    this.boot();
  }

  private loadSettings(): void {
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.quality = detectQuality();
    try {
      const raw = localStorage.getItem("cosmos-settings-v1");
      if (!raw) return;
      const s = JSON.parse(raw) as Partial<{
        quality: Quality;
        units: Units;
        muted: boolean;
        reduced: boolean;
        colorblind: boolean;
        scale: number;
        layers: Partial<Layers>;
      }>;
      if (s.quality) this.quality = s.quality;
      if (s.units) this.units = s.units;
      if (typeof s.muted === "boolean") this.muted = s.muted;
      if (typeof s.reduced === "boolean") this.reduced = s.reduced;
      if (typeof s.colorblind === "boolean") this.colorblind = s.colorblind;
      if (typeof s.scale === "number") this.scaleTarget = s.scale;
      if (s.layers) this.layers = { ...this.layers, ...s.layers };
    } catch {
      /* ignore corrupt settings */
    }
    this.scaleT = this.scaleTarget;
    this.audio.setMuted(this.muted);
    this.introDur = this.reduced ? 0.35 : 1.6;
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(
        "cosmos-settings-v1",
        JSON.stringify({
          quality: this.quality,
          units: this.units,
          muted: this.muted,
          reduced: this.reduced,
          colorblind: this.colorblind,
          scale: this.scaleTarget,
          layers: this.layers,
        }),
      );
    } catch {
      /* private mode */
    }
  }

  private parseHash(): void {
    const q = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const jd = Number(q.get("jd"));
    if (Number.isFinite(jd) && Math.abs(jd) < 1e8) this.jd = jd;
    const spd = Number(q.get("spd"));
    if (Number.isFinite(spd)) this.speed = Math.max(-MAX_RATE, Math.min(MAX_RATE, spd));
    if (q.get("play") === "1") this.playing = true;
    const scale = Number(q.get("scale"));
    if (scale === 0 || scale === 1) {
      this.scaleTarget = scale;
      this.scaleT = scale;
    }
    const yaw = Number(q.get("yaw"));
    const pitch = Number(q.get("pitch"));
    const dist = Number(q.get("dist"));
    if (Number.isFinite(yaw)) this.camYaw = yaw;
    if (Number.isFinite(pitch)) this.camPitch = pitch;
    if (Number.isFinite(dist) && dist > 0) this.camDist = dist;
    const body = q.get("body");
    if (body && getBody(body)) {
      this.selectedId = body;
      this.intro = 1;
      this.introDur = 0.01;
    }
  }

  private boot(): void {
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: this.opts.canvas,
        antialias: this.quality !== "low",
        logarithmicDepthBuffer: true,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      this.fallback = true;
      this.emit();
      return;
    }
    if (!renderer.capabilities.isWebGL2) {
      renderer.dispose();
      this.fallback = true;
      this.emit();
      return;
    }
    this.renderer = renderer;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x07080c, 1);
    this.scene.add(this.sky);
    this.buildSky();
    this.buildBodies();
    this.buildBelts();
    this.buildHelio();
    this.buildGrid();
    this.scene.add(this.reticle);
    this.bindInput();
    this.resize();
    this.ready = true;
    this.dirty = true;
    if (this.selectedId) this.flyTo(this.selectedId, 0.01);
    this.emit();
    renderer.setAnimationLoop((t) => this.frame(t));
  }

  private buildSky(): void {
    const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 20), makeSkyMaterial());
    skyMesh.frustumCulled = false;
    skyMesh.renderOrder = -20;
    this.sky.add(skyMesh);
    const count = QUALITY_COUNT.ultra.stars;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const rand = mulberry32(42);
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const u = rand();
      const v = rand();
      const th = 2 * Math.PI * u;
      const ph = Math.acos(2 * v - 1);
      const r = 420;
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph);
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const warm = rand();
      c.set(warm > 0.85 ? "#c9d6ff" : warm > 0.7 ? "#ffe2c2" : "#f4f1ea");
      const mag = 0.35 + rand() * 0.65;
      col[i * 3] = c.r * mag;
      col[i * 3 + 1] = c.g * mag;
      col[i * 3 + 2] = c.b * mag;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setDrawRange(0, QUALITY_COUNT[this.quality].stars);
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 1.5,
        sizeAttenuation: false,
        map: makeStarTexture(),
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
      }),
    );
    pts.renderOrder = -10;
    pts.frustumCulled = false;
    this.sky.add(pts);
    this.buildConstellations();
  }

  private buildConstellations(): void {
    const stars: { name: string; ra: number; dec: number }[] = [
      { name: "betelgeuse", ra: 5.919, dec: 7.407 },
      { name: "rigel", ra: 5.242, dec: -8.202 },
      { name: "bellatrix", ra: 5.418, dec: 6.35 },
      { name: "saiph", ra: 5.796, dec: -9.67 },
      { name: "alnitak", ra: 5.679, dec: -1.943 },
      { name: "alnilam", ra: 5.603, dec: -1.202 },
      { name: "mintaka", ra: 5.533, dec: -0.299 },
      { name: "dubhe", ra: 11.062, dec: 61.75 },
      { name: "merak", ra: 11.031, dec: 56.382 },
      { name: "phecda", ra: 11.897, dec: 53.695 },
      { name: "megrez", ra: 12.257, dec: 57.033 },
      { name: "alioth", ra: 12.9, dec: 55.96 },
      { name: "mizar", ra: 13.399, dec: 54.925 },
      { name: "alkaid", ra: 13.792, dec: 49.313 },
      { name: "schedar", ra: 0.675, dec: 56.537 },
      { name: "caph", ra: 0.153, dec: 59.15 },
      { name: "gammaCas", ra: 0.945, dec: 60.717 },
      { name: "ruchbah", ra: 1.43, dec: 60.235 },
      { name: "segin", ra: 1.907, dec: 63.67 },
      { name: "acrux", ra: 12.443, dec: -63.099 },
      { name: "mimosa", ra: 12.795, dec: -59.689 },
      { name: "gacrux", ra: 12.52, dec: -57.113 },
      { name: "regulus", ra: 10.139, dec: 11.967 },
      { name: "algieba", ra: 10.332, dec: 19.842 },
      { name: "denebola", ra: 11.818, dec: 14.572 },
      { name: "deneb", ra: 20.69, dec: 45.28 },
      { name: "sadr", ra: 20.37, dec: 40.257 },
      { name: "albireo", ra: 19.512, dec: 27.96 },
      { name: "antares", ra: 16.49, dec: -26.432 },
      { name: "shaula", ra: 17.56, dec: -37.1 },
    ];
    const idx = new Map(stars.map((s, i) => [s.name, i]));
    const lines = [
      ["betelgeuse", "bellatrix"],
      ["bellatrix", "mintaka"],
      ["mintaka", "alnilam"],
      ["alnilam", "alnitak"],
      ["alnitak", "saiph"],
      ["saiph", "rigel"],
      ["rigel", "mintaka"],
      ["betelgeuse", "alnitak"],
      ["dubhe", "merak"],
      ["merak", "phecda"],
      ["phecda", "megrez"],
      ["megrez", "dubhe"],
      ["megrez", "alioth"],
      ["alioth", "mizar"],
      ["mizar", "alkaid"],
      ["caph", "schedar"],
      ["schedar", "gammaCas"],
      ["gammaCas", "ruchbah"],
      ["ruchbah", "segin"],
      ["acrux", "mimosa"],
      ["mimosa", "gacrux"],
      ["regulus", "algieba"],
      ["algieba", "denebola"],
      ["albireo", "sadr"],
      ["sadr", "deneb"],
      ["antares", "shaula"],
    ];
    const pos = new Float32Array(lines.length * 2 * 3);
    const p = new THREE.Vector3();
    const eps = 23.439 * DEG;
    const place = (raH: number, dec: number, o: THREE.Vector3) => {
      const ra = raH * 15 * DEG;
      const d = dec * DEG;
      const x = Math.cos(d) * Math.cos(ra);
      const y = Math.cos(d) * Math.sin(ra);
      const z = Math.sin(d);
      const xe = x;
      const ye = y * Math.cos(eps) + z * Math.sin(eps);
      const ze = -y * Math.sin(eps) + z * Math.cos(eps);
      o.set(xe, ze, -ye).multiplyScalar(410);
    };
    lines.forEach((pair, i) => {
      const a = stars[idx.get(pair[0]) ?? 0];
      const b = stars[idx.get(pair[1]) ?? 0];
      place(a.ra, a.dec, p);
      pos[i * 6] = p.x;
      pos[i * 6 + 1] = p.y;
      pos[i * 6 + 2] = p.z;
      place(b.ra, b.dec, p);
      pos[i * 6 + 3] = p.x;
      pos[i * 6 + 4] = p.y;
      pos[i * 6 + 5] = p.z;
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.constel = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0x9bb7c9, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    this.constel.renderOrder = -9;
    this.constel.frustumCulled = false;
    this.constel.visible = this.layers.constellations;
    this.sky.add(this.constel);
  }

  private buildBodies(): void {
    const seg = this.quality === "low" ? 32 : this.quality === "medium" ? 48 : this.quality === "high" ? 56 : 72;
    const sphere = new THREE.SphereGeometry(1, seg, Math.max(16, Math.round(seg * 0.7)));
    const color = new THREE.Color();
    for (const def of CATALOG) {
      const root = new THREE.Group();
      const tilt = new THREE.Group();
      tilt.rotation.z = (def.axialTiltDeg ?? 0) * DEG;
      root.add(tilt);
      color.set(def.color);
      let mat: THREE.ShaderMaterial;
      let surface: THREE.Mesh;
      if (def.shader === "sun") {
        mat = makeSunMaterial();
        this.sunMat = mat;
        surface = new THREE.Mesh(sphere, mat);
        const corona = new THREE.Mesh(sphere, makeCoronaMaterial());
        this.coronaMat = corona.material as THREE.ShaderMaterial;
        corona.scale.setScalar(1.55);
        corona.renderOrder = 2;
        tilt.add(corona);
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: makeGlowTexture(),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            transparent: true,
            opacity: 0.85,
            toneMapped: false,
          }),
        );
        sprite.renderOrder = 1;
        root.add(sprite);
        this.sunGlow = sprite;
      } else {
        mat = makeBodyMaterial(def.shader, color, def.rings ? { innerRp: def.rings.innerRp, outerRp: def.rings.outerRp } : null);
        surface = new THREE.Mesh(sphere, mat);
      }
      tilt.add(surface);
      const at = ATMOS[def.shader];
      let atmo: THREE.Mesh | undefined;
      if (at) {
        atmo = new THREE.Mesh(sphere, makeAtmoMaterial(new THREE.Color(at.color), at.strength));
        atmo.renderOrder = 3;
        atmo.scale.setScalar(at.pad);
        tilt.add(atmo);
      }
      let clouds: THREE.Mesh | undefined;
      if (def.shader === "earth") {
        clouds = new THREE.Mesh(sphere, makeCloudMaterial());
        clouds.scale.setScalar(1.02);
        clouds.renderOrder = 2;
        tilt.add(clouds);
      }
      let ring: THREE.Mesh | undefined;
      if (def.rings) {
        const geo = new THREE.RingGeometry(def.rings.innerRp, def.rings.outerRp, 160);
        geo.rotateX(-Math.PI / 2);
        ring = new THREE.Mesh(geo, makeRingMaterial(new THREE.Color(def.rings.color), def.rings.innerRp, def.rings.outerRp));
        ring.renderOrder = 2;
        tilt.add(ring);
      }
      let plume: THREE.Points | undefined;
      if (def.plume) {
        const n = 56;
        const arr = new Float32Array(n * 3);
        const rnd = mulberry32(99);
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          arr[i * 3] = (rnd() - 0.5) * 0.18 * t;
          arr[i * 3 + 1] = -1.02 - t * 1.7;
          arr[i * 3 + 2] = (rnd() - 0.5) * 0.18 * t;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
        plume = new THREE.Points(
          g,
          new THREE.PointsMaterial({
            color: 0xd7f6ff,
            size: 0.05,
            transparent: true,
            opacity: 0.75,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
          }),
        );
        tilt.add(plume);
      }
      let sprite: THREE.Sprite | undefined;
      if (def.kind === "spacecraft" || def.kind === "comet") {
        sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: makeStarTexture(),
            color: def.kind === "comet" ? 0xd5f2ff : 0xf4efe4,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        root.add(sprite);
      }
      let orbit: THREE.Line | undefined;
      let orbitN = 0;
      if (def.jpl || def.simple || def.moon) {
        orbitN = def.moon ? 80 : 128;
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(orbitN * 3), 3));
        const oc = new THREE.Color(def.color);
        orbit = new THREE.Line(
          g,
          new THREE.LineBasicMaterial({ color: oc, transparent: true, opacity: def.moon ? 0.35 : 0.55 }),
        );
        orbit.frustumCulled = false;
        this.scene.add(orbit);
      }
      let tail: THREE.Line | undefined;
      if (def.kind === "comet") {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(32 * 3), 3));
        tail = new THREE.Line(
          g,
          new THREE.LineBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.75 }),
        );
        tail.frustumCulled = false;
        this.scene.add(tail);
        const g2 = new THREE.BufferGeometry();
        g2.setAttribute("position", new THREE.BufferAttribute(new Float32Array(32 * 3), 3));
        const dust = new THREE.Line(
          g2,
          new THREE.LineBasicMaterial({ color: 0xe6c98a, transparent: true, opacity: 0.55 }),
        );
        dust.frustumCulled = false;
        this.scene.add(dust);
        (root.userData as { ion?: THREE.Line; dust?: THREE.Line }).ion = tail;
        (root.userData as { dust?: THREE.Line }).dust = dust;
      }
      const slot: Runtime["slot"] =
        def.kind === "star" ? "star" : def.moon ? "moon" : def.craft && !def.simple ? "craft" : def.jpl || def.simple ? "kepler" : "craft";
      const rt: Runtime = {
        def,
        slot,
        sim: v3(),
        root,
        tilt,
        surface,
        clouds,
        atmo,
        ring,
        plume,
        sprite,
        orbit,
        orbitN,
        mat,
      };
      if (def.craft?.kind === "encounters") {
        rt.enc = def.craft.encounters
          .map((e) => {
            const b = getBody(e.bodyId);
            const pos = v3();
            if (b) this.keplerAt(b, isoToJd(e.date), pos);
            return { jd: isoToJd(e.date), pos };
          })
          .sort((a, b) => a.jd - b.jd);
        rt.escapeAuPerDay = def.craft.escapeAuPerDay ?? 0;
        rt.escapeLatDeg = def.craft.escapeLatDeg ?? 0;
      }
      this.scene.add(root);
      this.list.push(rt);
      this.byId.set(def.id, rt);
      this.makeLabel(def);
    }
    this.paintOrbitColors();
  }

  private keplerAt(def: BodyDef, jd: number, out: V3): void {
    if (def.jpl) jplPosition(def.jpl, jd, out);
    else if (def.simple) simplePosition(def.simple, jd, out);
    else if (def.moon) {
      const parent = getBody(def.moon.parentId);
      if (!parent) {
        setV(out, 0, 0, 0);
        return;
      }
      this.keplerAt(parent, jd, this.tmp3);
      this.moonOffset(def, jd, this.tmp3, parent.axialTiltDeg ?? 0, out);
    } else setV(out, 0, 0, 0);
  }

  private moonOffset(def: BodyDef, jd: number, parentSim: V3, tiltDeg: number, out: V3): void {
    const m = def.moon;
    if (!m) {
      copyV(out, parentSim);
      return;
    }
    let inc = m.iDeg;
    let retro = !!m.retrograde;
    if (inc > 90) {
      retro = true;
      inc = 180 - inc;
    }
    const n = (Math.PI * 2) / m.periodDays;
    let th = m.phaseDeg * DEG + n * (jd - J2000);
    if (retro) th = -th;
    const aAu = m.aKm / AU_KM;
    const incR = inc * DEG;
    const lx = Math.cos(th);
    const ly = Math.sin(incR) * Math.sin(th);
    const lz = Math.cos(incR) * Math.sin(th);
    const obl = tiltDeg * DEG;
    const c = Math.cos(obl);
    const s = Math.sin(obl);
    const tx = (lx * c - ly * s) * aAu;
    const ty = (lx * s + ly * c) * aAu;
    const tz = lz * aAu;
    out.x = parentSim.x + tx;
    out.y = parentSim.y - tz;
    out.z = parentSim.z + ty;
  }

  private makeLabel(def: BodyDef): void {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cosmos-label";
    btn.textContent = def.name;
    btn.setAttribute("aria-label", `Focus ${def.name}`);
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this.select(def.id);
    });
    this.opts.labels.appendChild(btn);
    this.labels.set(def.id, btn);
  }

  private buildBelts(): void {
    const rand = mulberry32(2026);
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const make = (mode: RockBelt["mode"], count: number, fill: (i: number, b: RockBelt) => void): RockBelt => {
      const mesh = new THREE.InstancedMesh(geo, this.rockMat, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = QUALITY_COUNT[this.quality][mode === "belt" ? "belt" : mode === "kuiper" ? "kuiper" : "trojan"];
      const belt: RockBelt = {
        mesh,
        a: new Float32Array(count),
        e: new Float32Array(count),
        inc: new Float32Array(count),
        m0: new Float32Array(count),
        node: new Float32Array(count),
        om: new Float32Array(count),
        km: new Float32Array(count),
        phase: new Float32Array(count),
        l4: new Uint8Array(count),
        count,
        mode,
      };
      const c = new THREE.Color();
      for (let i = 0; i < count; i++) {
        fill(i, belt);
        if (mode === "kuiper") c.setHSL(0.58, 0.15, 0.45 + rand() * 0.25);
        else if (mode === "trojan") c.setHSL(0.08, 0.35, 0.4 + rand() * 0.2);
        else c.setHSL(0.07, 0.25, 0.28 + rand() * 0.28);
        mesh.setColorAt(i, c);
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      this.scene.add(mesh);
      return belt;
    };
    this.belts.push(
      make("belt", QUALITY_COUNT.ultra.belt, (i, b) => {
        let a = 2.15 + rand() * 1.15;
        if (a > 2.48 && a < 2.52) a += 0.08;
        if (a > 2.78 && a < 2.86) a += 0.1;
        b.a[i] = a;
        b.e[i] = rand() * 0.16;
        b.inc[i] = (rand() - 0.5) * 0.28;
        b.m0[i] = rand() * Math.PI * 2;
        b.node[i] = rand() * Math.PI * 2;
        b.om[i] = rand() * Math.PI * 2;
        b.km[i] = 12 + rand() * 70;
      }),
    );
    this.belts.push(
      make("kuiper", QUALITY_COUNT.ultra.kuiper, (i, b) => {
        b.a[i] = 32 + rand() * 16;
        b.e[i] = rand() * 0.18;
        b.inc[i] = (rand() - 0.5) * 0.55;
        b.m0[i] = rand() * Math.PI * 2;
        b.node[i] = rand() * Math.PI * 2;
        b.om[i] = rand() * Math.PI * 2;
        b.km[i] = 20 + rand() * 90;
      }),
    );
    this.belts.push(
      make("trojan", QUALITY_COUNT.ultra.trojan, (i, b) => {
        b.a[i] = 5.05 + rand() * 0.28;
        b.phase[i] = (rand() - 0.5) * 0.35;
        b.l4[i] = i % 2 === 0 ? 1 : 0;
        b.inc[i] = (rand() - 0.5) * 0.4;
        b.km[i] = 14 + rand() * 50;
      }),
    );
    this.applyBeltVisibility();
  }

  private buildHelio(): void {
    const geo = new THREE.SphereGeometry(1, 48, 32);
    for (const [au, color, opacity] of [
      [90, 0x7f9cc4, 0.045],
      [120, 0xc4a36a, 0.06],
    ] as const) {
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          side: THREE.BackSide,
          depthWrite: false,
        }),
      );
      mesh.userData.au = au;
      mesh.visible = this.layers.heliosphere;
      this.scene.add(mesh);
      this.helio.push(mesh);
    }
  }

  private buildGrid(): void {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6000), 3));
    this.grid = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0x8d97a8, transparent: true, opacity: 0.28, depthWrite: false }),
    );
    this.grid.frustumCulled = false;
    this.grid.visible = this.layers.grid;
    this.scene.add(this.grid);
  }

  private bindInput(): void {
    const opt = { signal: this.abort.signal };
    const canvas = this.opts.canvas;
    canvas.addEventListener("pointerdown", (e) => this.onDown(e), opt);
    canvas.addEventListener("pointermove", (e) => this.onMove(e), opt);
    window.addEventListener("pointerup", (e) => this.onUp(e), opt);
    canvas.addEventListener("wheel", (e) => this.onWheel(e), { ...opt, passive: false });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault(), opt);
    window.addEventListener("keydown", (e) => this.onKey(e, true), opt);
    window.addEventListener("keyup", (e) => this.onKey(e, false), opt);
    window.addEventListener("resize", () => this.resize(), opt);
    this.opts.minimap.addEventListener("pointerdown", (e) => this.onMap(e), opt);
    canvas.addEventListener(
      "webglcontextlost",
      (e) => {
        e.preventDefault();
        this.fallback = true;
        this.emit();
      },
      opt,
    );
  }

  private resize(): void {
    const parent = this.opts.canvas.parentElement;
    if (!parent || !this.renderer) return;
    const r = parent.getBoundingClientRect();
    this.width = Math.max(1, r.width);
    this.height = Math.max(1, r.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, QUALITY_COUNT[this.quality].dpr);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
  }

  private onDown(e: PointerEvent): void {
    this.audio.unlock();
    this.opts.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pinch = this.pinchDist();
    this.drag = { x: e.clientX, y: e.clientY, moved: false, button: e.button, pinch };
    if (this.viewFromId && e.button === 0) this.viewFromId = null;
  }

  private onMove(e: PointerEvent): void {
    const prev = this.pointers.get(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!this.drag || !prev) {
      this.hoverAt(e.clientX, e.clientY);
      return;
    }
    if (this.pointers.size >= 2) {
      const d = this.pinchDist();
      if (this.drag.pinch > 0 && d > 0) this.camDist *= this.drag.pinch / d;
      this.drag.pinch = d;
      this.drag.moved = true;
      this.clampDist();
      return;
    }
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    if (Math.abs(e.clientX - this.drag.x) + Math.abs(e.clientY - this.drag.y) > 4) this.drag.moved = true;
    if (this.drag.button === 2 || e.shiftKey) this.pan(dx, dy);
    else {
      this.camYaw -= dx * 0.005;
      this.camPitch = Math.max(-1.15, Math.min(1.15, this.camPitch + dy * 0.004));
      this.flight = null;
      this.stopTour();
    }
  }

  private onUp(e: PointerEvent): void {
    const was = this.drag;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 0) this.drag = null;
    if (!was || was.moved || e.button !== 0) return;
    const id = this.pick(e.clientX, e.clientY);
    if (id) this.select(id);
  }

  private onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.camDist *= Math.exp(e.deltaY * 0.0011);
    this.clampDist();
    this.flight = null;
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (down) {
      if (e.code === "Space") {
        e.preventDefault();
        this.togglePlay();
        return;
      }
      if (e.key === "[") {
        this.nudgeSpeed(-1);
        return;
      }
      if (e.key === "]") {
        this.nudgeSpeed(1);
        return;
      }
      if (e.key === "f" || e.key === "F") {
        this.setFollow(!this.follow);
        return;
      }
      if (e.key === "1") {
        this.setScaleTarget(0);
        return;
      }
      if (e.key === "2") {
        this.setScaleTarget(1);
        return;
      }
    }
    this.keys[down ? "add" : "delete"](e.code);
  }

  private pinchDist(): number {
    const pts = [...this.pointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private pan(dx: number, dy: number): void {
    const wpp = (2 * Math.tan((this.camera.fov * DEG) / 2) * this.camDist) / this.height;
    this.tA.setFromMatrixColumn(this.camera.matrixWorld, 0);
    this.tB.setFromMatrixColumn(this.camera.matrixWorld, 1);
    this.nudge.addScaledVector(this.tA, -dx * wpp);
    this.nudge.addScaledVector(this.tB, dy * wpp);
    const cap = Math.max(this.camDist * 6, 80);
    if (this.nudge.length() > cap) this.nudge.multiplyScalar(cap / this.nudge.length());
  }

  private clampDist(): void {
    const R = this.selectedId ? this.radiusOf(this.byId.get(this.selectedId)?.def) : 1;
    this.camDist = Math.max(R * 1.15, Math.min(8e7, this.camDist));
  }

  private hoverAt(x: number, y: number): void {
    const id = this.pick(x, y);
    if (id !== this.hoverId) {
      this.hoverId = id;
      this.opts.canvas.style.cursor = id ? "pointer" : "grab";
      this.emit();
    }
  }

  private pick(clientX: number, clientY: number): string | null {
    const rect = this.opts.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best: string | null = null;
    let bestD = 1e9;
    let bestZ = 1e9;
    for (const rt of this.list) {
      if (!rt.root.visible) continue;
      this.tA.copy(rt.root.position);
      this.tA.project(this.camera);
      if (this.tA.z < -1 || this.tA.z > 1) continue;
      const sx = (this.tA.x * 0.5 + 0.5) * this.width;
      const sy = (-this.tA.y * 0.5 + 0.5) * this.height;
      const d = Math.hypot(sx - x, sy - y);
      const R = rt.surface.scale.x;
      const pr = this.projectedRadius(rt.root.position, R);
      const hit = Math.max(16, pr);
      if (d < hit && (this.tA.z < bestZ || d < bestD * 0.5)) {
        best = rt.def.id;
        bestD = d;
        bestZ = this.tA.z;
      }
    }
    return best;
  }

  private projectedRadius(pos: THREE.Vector3, radius: number): number {
    const dist = pos.distanceTo(this.camera.position);
    const fov = (this.camera.fov * DEG) / 2;
    const px = (radius / Math.max(0.0001, dist)) / Math.tan(fov);
    return px * this.height * 0.5;
  }

  private onMap(e: PointerEvent): void {
    e.stopPropagation();
    const rect = this.opts.minimap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const auX = (x - cx) / this.mapScale;
    const auY = -(y - cy) / this.mapScale;
    let best: string | null = null;
    let bestD = 2.2;
    for (const rt of this.list) {
      if (rt.def.kind === "moon" || rt.def.kind === "spacecraft" || rt.def.kind === "surface") continue;
      const d = Math.hypot(rt.sim.x - auX, rt.sim.y - auY);
      if (d < bestD) {
        bestD = d;
        best = rt.def.id;
      }
    }
    if (best) this.select(best);
  }

  private frame(time: number): void {
    if (this.dead || this.disposed || !this.renderer) return;
    this.clock.update(time);
    const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
    try {
      this.step(dt);
    } catch (err) {
      this.dead = true;
      console.error(err);
      this.fallback = true;
      this.emit();
    }
  }

  private step(dt: number): void {
    if (this.playing && this.speed !== 0) {
      this.jd += (this.speed * dt) / 86400;
      this.dirty = true;
    }
    if (Math.abs(this.scaleT - this.scaleTarget) > 0.0008) {
      this.scaleT += (this.scaleTarget - this.scaleT) * (1 - Math.exp(-dt * 2.4));
      this.dirty = true;
    } else if (this.scaleT !== this.scaleTarget) {
      this.scaleT = this.scaleTarget;
      this.dirty = true;
    }
    this.keysStep(dt);
    if (this.intro < 1) {
      this.intro = Math.min(1, this.intro + dt / this.introDur);
      const u = smooth(this.intro);
      this.camDist = 1800 + (560 - 1800) * u;
      this.camPitch = 0.9 + (0.42 - 0.9) * u;
      this.camYaw = 0.2 + (0.55 - 0.2) * u;
      if (this.intro >= 1) this.emit();
    }
    if (this.flight) this.advanceFlight(dt);
    if (this.tour) this.advanceTour(dt);
    if (this.dirty) this.simulate();
    this.applyCamera();
    this.sky.position.copy(this.camera.position);
    this.updateLabels();
    if ((this.fpsFrames & 1) === 0) this.drawMap();
    this.adapt(dt);
    this.opts.onClock(this.clockView());
    const now = performance.now();
    if (now - this.lastLive > 280) {
      this.lastLive = now;
      this.live = this.selectedId ? this.computeLive(this.selectedId) : null;
      this.emit();
    }
    if (now - this.lastHash > 700) {
      this.lastHash = now;
      this.writeHash();
    }
    this.renderer?.render(this.scene, this.camera);
    this.dirty = false;
  }

  private keysStep(dt: number): void {
    const turn = dt * 0.85;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) this.camYaw -= turn;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) this.camYaw += turn;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) this.camPitch = Math.min(1.15, this.camPitch + turn);
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) this.camPitch = Math.max(-1.15, this.camPitch - turn);
    if (this.keys.has("Minus") || this.keys.has("NumpadSubtract")) this.camDist *= Math.exp(dt * 0.85);
    if (this.keys.has("Equal") || this.keys.has("NumpadAdd")) this.camDist *= Math.exp(-dt * 0.85);
    this.clampDist();
    const pads = navigator.getGamepads?.();
    const gp = pads ? pads[0] : null;
    if (gp) {
      this.camYaw += (gp.axes[0] ?? 0) * dt * 1.4;
      this.camPitch = Math.max(-1.15, Math.min(1.15, this.camPitch + (gp.axes[1] ?? 0) * dt));
      this.camDist *= Math.exp((gp.axes[3] ?? 0) * dt * 0.9);
      this.clampDist();
    }
  }

  private advanceFlight(dt: number): void {
    const f = this.flight;
    if (!f) return;
    f.t += dt;
    const u = smooth(Math.min(1, f.t / f.dur));
    const target = this.byId.get(f.targetId);
    if (!target) {
      this.flight = null;
      return;
    }
    const lift = Math.sin(u * Math.PI) * Math.hypot(target.sim.x - f.fromFocus.x, target.sim.y - f.fromFocus.y, target.sim.z - f.fromFocus.z) * 0.16;
    this.focusSim.x = f.fromFocus.x + (target.sim.x - f.fromFocus.x) * u;
    this.focusSim.y = f.fromFocus.y + (target.sim.y - f.fromFocus.y) * u;
    this.focusSim.z = f.fromFocus.z + (target.sim.z - f.fromFocus.z) * u + lift;
    this.camYaw = f.fromYaw + (f.toYaw - f.fromYaw) * u;
    this.camPitch = f.fromPitch + (f.toPitch - f.fromPitch) * u;
    this.camDist = f.fromDist + (f.toDist - f.fromDist) * u;
    this.dirty = true;
    if (u >= 1) {
      this.flight = null;
      this.follow = true;
    }
  }

  private advanceTour(dt: number): void {
    const tour = this.tour ? getTour(this.tour.id) : undefined;
    if (!this.tour || !tour) return;
    this.tour.t += dt;
    const step = tour.steps[this.tour.step];
    if (!step) {
      this.stopTour();
      return;
    }
    if (this.tour.t >= step.seconds) {
      this.tour.step += 1;
      this.tour.t = 0;
      if (this.tour.step >= tour.steps.length) {
        this.stopTour();
        return;
      }
      this.applyTourStep();
    }
  }

  private simulate(): void {
    for (const rt of this.list) {
      if (rt.slot === "star") setV(rt.sim, 0, 0, 0);
      else if (rt.slot === "kepler") {
        if (rt.def.jpl) jplPosition(rt.def.jpl, this.jd, rt.sim);
        else if (rt.def.simple) simplePosition(rt.def.simple, this.jd, rt.sim);
      }
    }
    for (const rt of this.list) {
      if (rt.slot !== "moon" || !rt.def.moon) continue;
      const parent = this.byId.get(rt.def.moon.parentId);
      if (!parent) continue;
      this.moonOffset(rt.def, this.jd, parent.sim, parent.def.axialTiltDeg ?? 0, rt.sim);
    }
    for (const rt of this.list) {
      if (rt.slot !== "craft") continue;
      this.craftPos(rt, rt.sim);
    }
    const focusBody = this.viewFromId ? this.byId.get(this.viewFromId) : this.selectedId ? this.byId.get(this.selectedId) : undefined;
    if (!this.flight) {
      if ((this.follow || this.viewFromId) && focusBody) copyV(this.focusSim, focusBody.sim);
    }
    this.toAbs(this.focusSim, this.focusDisplay);
    setV(this.tmp, 0, 0, 0);
    this.toAbs(this.tmp, this.sunDisplay);
    const t = (performance.now() / 1000) * (this.reduced ? 0 : 1);
    if (this.sunMat) this.sunMat.uniforms.uTime.value = t;
    if (this.coronaMat) this.coronaMat.uniforms.uTime.value = t;
    (this.rockMat.uniforms.uSun.value as THREE.Vector3).copy(this.sunDisplay);
    for (const rt of this.list) this.placeBody(rt, t);
    this.placeBelts();
    this.placeHelio();
    this.placeGrid();
    if (this.oort && this.layers.oort) this.placeOort();
  }

  private craftPos(rt: Runtime, out: V3): void {
    const craft = rt.def.craft;
    if (!craft) {
      setV(out, 0, 0, 0);
      return;
    }
    if (craft.kind === "encounters" && rt.enc && rt.enc.length) {
      const enc = rt.enc;
      if (this.jd <= enc[0].jd) {
        copyV(out, enc[0].pos);
        return;
      }
      const last = enc[enc.length - 1];
      if (this.jd >= last.jd) {
        const days = this.jd - last.jd;
        const lat = (rt.escapeLatDeg ?? 0) * DEG;
        const lon = Math.atan2(last.pos.y, last.pos.x);
        const cl = Math.cos(lat);
        const boost = (rt.escapeAuPerDay ?? 0) * days;
        out.x = last.pos.x + cl * Math.cos(lon) * boost;
        out.y = last.pos.y + cl * Math.sin(lon) * boost;
        out.z = last.pos.z + Math.sin(lat) * boost;
        return;
      }
      let i = 0;
      while (i < enc.length - 1 && enc[i + 1].jd < this.jd) i++;
      const a = enc[i];
      const b = enc[i + 1];
      const u = (this.jd - a.jd) / Math.max(1e-6, b.jd - a.jd);
      const ra = lenV(a.pos);
      const rb = lenV(b.pos);
      slerpDir(a.pos.x, a.pos.y, a.pos.z, b.pos.x, b.pos.y, b.pos.z, u, out);
      const r = ra + (rb - ra) * u;
      out.x *= r;
      out.y *= r;
      out.z *= r;
      return;
    }
    if (craft.kind === "leo") {
      const parent = this.byId.get(craft.parentId);
      if (!parent) return;
      const n = (Math.PI * 2) / (craft.periodMin / 1440);
      const th = n * (this.jd - J2000);
      const rAu = (parent.def.radiusKm + craft.altKm) / AU_KM;
      const inc = craft.iDeg * DEG;
      const lx = Math.cos(th);
      const ly = Math.sin(inc) * Math.sin(th);
      const lz = Math.cos(inc) * Math.sin(th);
      const obl = (parent.def.axialTiltDeg ?? 0) * DEG;
      const c = Math.cos(obl);
      const s = Math.sin(obl);
      const tx = (lx * c - ly * s) * rAu;
      const ty = (lx * s + ly * c) * rAu;
      const tz = lz * rAu;
      out.x = parent.sim.x + tx;
      out.y = parent.sim.y - tz;
      out.z = parent.sim.z + ty;
      return;
    }
    if (craft.kind === "sel2") {
      const earth = this.byId.get(EARTH_ID);
      if (!earth) return;
      const L = lenV(earth.sim) || 1;
      const f = (L + craft.distKm / AU_KM) / L;
      out.x = earth.sim.x * f;
      out.y = earth.sim.y * f;
      out.z = earth.sim.z * f;
      return;
    }
    if (craft.kind === "surface") {
      const parent = this.byId.get(craft.parentId);
      if (parent) copyV(out, parent.sim);
    }
  }

  private toAbs(sim: V3, out: THREE.Vector3): void {
    out.set(sim.x, sim.z, -sim.y);
    const r = out.length();
    if (r > 1e-10) out.multiplyScalar(radialCompress(r, this.scaleT) / r);
  }

  private place(sim: V3, out: THREE.Vector3): void {
    this.toAbs(sim, out);
    out.sub(this.focusDisplay);
  }

  private radiusOf(def: BodyDef | undefined): number {
    if (!def) return 1;
    return bodyRadiusUnits(def.radiusKm, this.scaleT, def.visualBias ?? 1);
  }

  private shownRadius(def: BodyDef, R: number): number {
    const big = def.kind === "star" || def.kind === "planet" || def.kind === "dwarf" || def.kind === "moon" || def.radiusKm >= 80;
    if (big) return R;
    return Math.max(R, 0.07 + 0.12 * (1 - this.scaleT));
  }

  private placeBody(rt: Runtime, time: number): void {
    const def = rt.def;
    this.place(rt.sim, rt.root.position);
    if (def.craft?.kind === "surface") {
      const parent = this.byId.get(def.craft.parentId);
      if (parent) {
        const R = this.radiusOf(parent.def);
        this.surfaceVector(parent.def, def.craft.latDeg, def.craft.lonDeg, R * 1.02, this.tC);
        rt.root.position.copy(parent.root.position).add(this.tC);
        rt.root.visible = this.layers.spacecraft && this.camDist < R * 22;
      }
    } else if (def.craft?.kind === "leo") {
      rt.root.visible = this.layers.spacecraft;
    } else if (def.kind === "moon") {
      rt.root.visible = this.layers.moons;
    } else if (def.kind === "asteroid") {
      rt.root.visible = this.layers.asteroids;
    } else if (def.kind === "comet") {
      rt.root.visible = this.layers.comets;
    } else if (def.kind === "spacecraft") {
      rt.root.visible = this.layers.spacecraft;
    } else rt.root.visible = true;

    const R = this.radiusOf(def);
    const S = this.shownRadius(def, R);
    if (def.shader === "haumea") rt.surface.scale.set(S * 1.85, S * 0.82, S * 1.15);
    else rt.surface.scale.setScalar(S);
    if (def.shader === "sun") {
      for (const child of rt.tilt.children) {
        if (child !== rt.surface && child instanceof THREE.Mesh) child.scale.setScalar(S * 1.55);
      }
    }
    const spin = spinOf(def, this.jd);
    rt.surface.rotation.y = def.locked === false ? spin * 0.2 : spin;
    if (rt.clouds) {
      rt.clouds.scale.setScalar(S * 1.02);
      rt.clouds.rotation.y = spin * 1.08;
      const u = rt.clouds.material as THREE.ShaderMaterial;
      (u.uniforms.uSun.value as THREE.Vector3).copy(this.sunDisplay);
      u.uniforms.uTime.value = time;
    }
    if (rt.atmo) {
      const pad = ATMOS[def.shader]?.pad ?? 1.06;
      rt.atmo.scale.setScalar(S * pad);
    }
    if (rt.ring) rt.ring.scale.setScalar(S);
    if (rt.plume) {
      rt.plume.scale.setScalar(S);
      (rt.plume.material as THREE.PointsMaterial).size = Math.max(0.02, S * 0.09);
    }
    if (this.sunGlow && def.shader === "sun") this.sunGlow.scale.setScalar(S * 14);
    if (rt.sprite) {
      const ss = Math.min(1.1, Math.max(S * 4, this.camDist * 0.01));
      rt.sprite.scale.setScalar(def.kind === "comet" ? ss * 0.45 : ss);
    }
    if (def.shader !== "sun") {
      const u = rt.mat.uniforms;
      (u.uSun.value as THREE.Vector3).copy(this.sunDisplay);
      u.uTime.value = time;
      u.uSpin.value = spin;
      this.tA.copy(this.sunDisplay).sub(rt.root.position);
      const obl = (def.axialTiltDeg ?? 0) * DEG;
      const c = Math.cos(-obl);
      const s = Math.sin(-obl);
      const x = this.tA.x * c - this.tA.y * s;
      const y = this.tA.x * s + this.tA.y * c;
      (u.uSunEq.value as THREE.Vector3).set(x, y, this.tA.z);
      if (rt.ring) {
        const ru = (rt.ring.material as THREE.ShaderMaterial).uniforms;
        (ru.uSunLocal.value as THREE.Vector3).set(x, y, this.tA.z);
      }
    }
    if (rt.orbit) {
      const show =
        this.layers.orbits &&
        ((def.kind === "moon" && this.layers.moons && (this.selectedId === def.moon?.parentId || this.selectedId === def.id || this.camDist < 90)) ||
          (def.kind === "comet" && this.layers.comets) ||
          (def.kind === "spacecraft" && this.layers.spacecraft && !!def.simple) ||
          (def.kind !== "moon" && def.kind !== "comet" && def.kind !== "spacecraft" && def.kind !== "surface"));
      rt.orbit.visible = show;
      if (show) this.writeOrbit(rt);
    }
    if (def.kind === "comet") this.writeTail(rt);
    if (this.selectedId === def.id) {
      if (this.reticle.parent !== rt.tilt) rt.tilt.add(this.reticle);
      this.reticle.scale.setScalar(Math.max(S, 0.05));
      this.reticle.visible = rt.root.visible;
    }
  }

  private surfaceVector(def: BodyDef, latDeg: number, lonDeg: number, radius: number, out: THREE.Vector3): void {
    const lat = latDeg * DEG;
    const lon = lonDeg * DEG;
    const spin = spinOf(def, this.jd);
    const x = Math.cos(lat) * Math.cos(lon);
    const y = Math.sin(lat);
    const z = Math.cos(lat) * Math.sin(lon);
    const c = Math.cos(spin);
    const s = Math.sin(spin);
    const x1 = x * c + z * s;
    const z1 = -x * s + z * c;
    const obl = (def.axialTiltDeg ?? 0) * DEG;
    const co = Math.cos(obl);
    const so = Math.sin(obl);
    out.set(x1 * co - y * so, x1 * so + y * co, z1).multiplyScalar(radius);
  }

  private writeOrbit(rt: Runtime): void {
    const attr = rt.orbit?.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!attr) return;
    const n = rt.orbitN;
    for (let i = 0; i < n; i++) {
      const M = (i / n) * Math.PI * 2;
      if (rt.def.jpl) jplPosition(rt.def.jpl, this.jd, this.tmp, M);
      else if (rt.def.simple) simplePosition(rt.def.simple, this.jd, this.tmp, M);
      else if (rt.def.moon) {
        const parent = this.byId.get(rt.def.moon.parentId);
        if (!parent) continue;
        const saved = rt.def.moon.phaseDeg;
        rt.def.moon.phaseDeg = (M * 180) / Math.PI;
        this.moonOffset(rt.def, J2000, parent.sim, parent.def.axialTiltDeg ?? 0, this.tmp);
        rt.def.moon.phaseDeg = saved;
      }
      this.place(this.tmp, this.tA);
      attr.setXYZ(i, this.tA.x, this.tA.y, this.tA.z);
    }
    attr.needsUpdate = true;
  }

  private writeTail(rt: Runtime): void {
    const data = rt.root.userData as { ion?: THREE.Line; dust?: THREE.Line };
    const show = this.layers.comets && rt.root.visible;
    if (data.ion) data.ion.visible = show;
    if (data.dust) data.dust.visible = show;
    if (!show) return;
    const r = Math.max(0.2, lenV(rt.sim));
    const lenAu = Math.min(2.2, 0.35 / r);
    const inv = 1 / r;
    const ax = rt.sim.x * inv;
    const ay = rt.sim.y * inv;
    const az = rt.sim.z * inv;
    const px = -ay;
    const py = ax;
    this.stampTail(data.ion, rt, ax, ay, az, 0, 0, lenAu * 1.3);
    this.stampTail(data.dust, rt, ax + px * 0.25, ay + py * 0.25, az, px, py, lenAu * 0.7);
  }

  private stampTail(line: THREE.Line | undefined, rt: Runtime, dx: number, dy: number, dz: number, px: number, py: number, lenAu: number): void {
    if (!line) return;
    const L = Math.hypot(dx, dy, dz) || 1;
    dx /= L;
    dy /= L;
    dz /= L;
    const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < 32; i++) {
      const t = i / 31;
      this.tmp.x = rt.sim.x + dx * lenAu * t + px * lenAu * t * t * 0.35;
      this.tmp.y = rt.sim.y + dy * lenAu * t + py * lenAu * t * t * 0.35;
      this.tmp.z = rt.sim.z + dz * lenAu * t;
      this.place(this.tmp, this.tA);
      attr.setXYZ(i, this.tA.x, this.tA.y, this.tA.z);
    }
    attr.needsUpdate = true;
  }

  private placeBelts(): void {
    const q = QUALITY_COUNT[this.quality];
    const jup = getBody("jupiter")?.jpl;
    const jl = jup ? jplMeanLongitudeDeg(jup, this.jd) * DEG : 0;
    for (const belt of this.belts) {
      const active = belt.mode === "belt" ? q.belt : belt.mode === "kuiper" ? q.kuiper : q.trojan;
      belt.mesh.count = active;
      belt.mesh.visible =
        (belt.mode === "belt" && this.layers.asteroids) ||
        (belt.mode === "kuiper" && this.layers.kuiper) ||
        (belt.mode === "trojan" && this.layers.trojans);
      if (!belt.mesh.visible) continue;
      for (let i = 0; i < active; i++) {
        if (belt.mode === "trojan") {
          const th = jl + (belt.l4[i] ? 1 : -1) * (Math.PI / 3) + belt.phase[i];
          const a = belt.a[i];
          this.tmp.x = a * Math.cos(th);
          this.tmp.y = a * Math.sin(th);
          this.tmp.z = a * Math.sin(belt.inc[i]) * Math.sin(th);
        } else {
          const a = belt.a[i];
          const e = belt.e[i];
          const n = (Math.PI * 2) / (365.256 * Math.pow(a, 1.5));
          const M = belt.m0[i] + n * (this.jd - J2000);
          const E = M + e * Math.sin(M);
          const xv = a * (Math.cos(E) - e);
          const yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
          const v = Math.atan2(yv, xv);
          const r = Math.hypot(xv, yv);
          const w = belt.om[i];
          const Om = belt.node[i];
          const cosN = Math.cos(Om);
          const sinN = Math.sin(Om);
          const cosVW = Math.cos(v + w);
          const sinVW = Math.sin(v + w);
          const cosI = Math.cos(belt.inc[i]);
          const sinI = Math.sin(belt.inc[i]);
          this.tmp.x = r * (cosN * cosVW - sinN * sinVW * cosI);
          this.tmp.y = r * (sinN * cosVW + cosN * sinVW * cosI);
          this.tmp.z = r * sinVW * sinI;
        }
        this.place(this.tmp, this.tA);
        const size = bodyRadiusUnits(belt.km[i], this.scaleT, 1.6);
        const rot = belt.m0[i];
        const c = Math.cos(rot);
        const s = Math.sin(rot);
        const e = this.mat4.elements;
        e[0] = c * size;
        e[1] = 0;
        e[2] = -s * size;
        e[3] = 0;
        e[4] = 0;
        e[5] = size;
        e[6] = 0;
        e[7] = 0;
        e[8] = s * size;
        e[9] = 0;
        e[10] = c * size;
        e[11] = 0;
        e[12] = this.tA.x;
        e[13] = this.tA.y;
        e[14] = this.tA.z;
        e[15] = 1;
        belt.mesh.setMatrixAt(i, this.mat4);
      }
      belt.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private placeHelio(): void {
    for (const mesh of this.helio) {
      mesh.visible = this.layers.heliosphere;
      if (!mesh.visible) continue;
      const au = mesh.userData.au as number;
      mesh.position.copy(this.sunDisplay);
      const rad = radialCompress(au, this.scaleT);
      mesh.scale.setScalar(rad);
    }
  }

  private placeGrid(): void {
    if (!this.grid) return;
    this.grid.visible = this.layers.grid;
    if (!this.grid.visible) return;
    const attr = this.grid.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    let k = 0;
    const push = (x: number, y: number, z: number) => {
      if (k < arr.length - 3) {
        arr[k++] = x;
        arr[k++] = y;
        arr[k++] = z;
      }
    };
    for (const au of [1, 5, 10, 30, 100, 500, 2000, 10000, 50000]) {
      const rad = radialCompress(au, this.scaleT);
      let px = 0;
      let pz = 0;
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const x = this.sunDisplay.x + Math.cos(a) * rad;
        const z = this.sunDisplay.z - Math.sin(a) * rad;
        if (i > 0) {
          push(px, 0, pz);
          push(x, 0, z);
        }
        px = x;
        pz = z;
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rad = radialCompress(50000, this.scaleT);
      push(this.sunDisplay.x, 0, this.sunDisplay.z);
      push(this.sunDisplay.x + Math.cos(a) * rad, 0, this.sunDisplay.z - Math.sin(a) * rad);
    }
    attr.needsUpdate = true;
    this.grid.geometry.setDrawRange(0, k / 3);
  }

  private ensureOort(): void {
    if (this.oort) return;
    const n = QUALITY_COUNT.ultra.oort;
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.oort = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0x9eb0c4,
        size: 1.2,
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );
    this.oort.frustumCulled = false;
    this.scene.add(this.oort);
    const rand = mulberry32(7);
    const dir = geo.userData as { x: Float32Array; y: Float32Array; z: Float32Array; au: Float32Array };
    dir.x = new Float32Array(n);
    dir.y = new Float32Array(n);
    dir.z = new Float32Array(n);
    dir.au = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const u = rand();
      const v = rand();
      const th = 2 * Math.PI * u;
      const ph = Math.acos(2 * v - 1);
      dir.x[i] = Math.sin(ph) * Math.cos(th);
      dir.y[i] = Math.sin(ph) * Math.sin(th);
      dir.z[i] = Math.cos(ph);
      dir.au[i] = 8000 + rand() * 42000;
    }
  }

  private placeOort(): void {
    this.ensureOort();
    if (!this.oort) return;
    const n = QUALITY_COUNT[this.quality].oort;
    this.oort.visible = true;
    const geo = this.oort.geometry;
    geo.setDrawRange(0, n);
    const attr = geo.getAttribute("position") as THREE.BufferAttribute;
    const dir = geo.userData as { x: Float32Array; y: Float32Array; z: Float32Array; au: Float32Array };
    for (let i = 0; i < n; i++) {
      const rad = radialCompress(dir.au[i], this.scaleT);
      this.tmp.x = dir.x[i] * (dir.au[i] / Math.max(dir.au[i], 1));
      // direction is unit; build sim AU vector then display
      this.tmp.x = dir.x[i] * dir.au[i];
      this.tmp.y = dir.y[i] * dir.au[i];
      this.tmp.z = dir.z[i] * dir.au[i];
      this.place(this.tmp, this.tA);
      // place() compresses magnitude again — dir.au is already AU, place compresses. Good.
      // The unused rad avoids a lint if I referenced it. Don't double-compress.
      void rad;
      attr.setXYZ(i, this.tA.x, this.tA.y, this.tA.z);
    }
    attr.needsUpdate = true;
  }

  private applyCamera(): void {
    if (this.viewFromId && !this.flight) {
      const obs = this.byId.get(this.viewFromId);
      const tgt = this.byId.get(this.selectedId ?? "sun");
      if (obs && tgt) {
        this.place(tgt.sim, this.tA);
        if (this.tA.lengthSq() < 1e-8) this.tA.set(0, 0.2, 1);
        const R = this.shownRadius(obs.def, this.radiusOf(obs.def));
        this.tB.copy(this.tA).normalize().multiplyScalar(Math.max(R * 1.8, 0.2));
        this.camera.position.copy(this.tB);
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(this.tA);
        this.updateClip();
        return;
      }
    }
    const cp = Math.cos(this.camPitch);
    const x = this.camDist * cp * Math.sin(this.camYaw);
    const y = this.camDist * Math.sin(this.camPitch);
    const z = this.camDist * cp * Math.cos(this.camYaw);
    this.camera.position.set(x + this.nudge.x, y + this.nudge.y, z + this.nudge.z);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.nudge);
    this.updateClip();
  }

  private updateClip(): void {
    const dist = Math.max(0.05, this.camDist);
    const near = Math.max(0.0004, dist * 0.001);
    const far = Math.max(4000, dist * 80);
    if (Math.abs(this.camera.near - near) / near > 0.08 || Math.abs(this.camera.far - far) / far > 0.08) {
      this.camera.near = near;
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
    }
  }

  private updateLabels(): void {
    const want = this.layers.labels;
    const accepted: { x: number; y: number }[] = [];
    const items: { id: string; x: number; y: number; pri: number; el: HTMLButtonElement }[] = [];
    for (const rt of this.list) {
      const el = this.labels.get(rt.def.id);
      if (!el) continue;
      if (!want || !rt.root.visible) {
        el.style.display = "none";
        continue;
      }
      this.tA.copy(rt.root.position);
      this.tA.project(this.camera);
      if (this.tA.z < -1 || this.tA.z > 1) {
        el.style.display = "none";
        continue;
      }
      const pri =
        rt.def.id === this.selectedId ? 100 : rt.def.kind === "star" ? 90 : rt.def.kind === "planet" ? 80 : rt.def.kind === "dwarf" ? 70 : rt.def.kind === "spacecraft" ? 60 : rt.def.kind === "comet" ? 55 : rt.def.kind === "moon" ? 40 : 30;
      items.push({
        id: rt.def.id,
        x: (this.tA.x * 0.5 + 0.5) * this.width,
        y: (-this.tA.y * 0.5 + 0.5) * this.height,
        pri,
        el,
      });
    }
    items.sort((a, b) => b.pri - a.pri);
    const narrow = this.width < 760;
    const close = this.camDist < (narrow ? 80 : 180);
    const collideX = narrow ? 92 : 70;
    const collideY = narrow ? 28 : 20;
    const hudTop = narrow ? 108 : 64;
    const hudBot = this.height - (narrow ? 76 : 92);
    const cap = close ? (narrow ? 20 : 40) : narrow ? 10 : 24;
    const minPri = close ? 30 : narrow ? 80 : 55;
    for (const item of items) {
      const selected = item.id === this.selectedId;
      if (item.pri < minPri && !selected && item.id !== this.hoverId) {
        item.el.style.display = "none";
        continue;
      }
      let blocked = false;
      for (const a of accepted) {
        if (Math.abs(a.x - item.x) < collideX && Math.abs(a.y - item.y) < collideY) {
          blocked = true;
          break;
        }
      }
      const dist = Math.hypot(item.x - this.width / 2, item.y - this.height / 2);
      const fade = item.pri >= 80 || selected ? 1 : Math.max(0, 1 - dist / (this.width * 0.72));
      const inHud = !selected && (item.y < hudTop || item.y > hudBot);
      if (blocked || inHud || fade < 0.08 || accepted.length >= cap || item.x < -20 || item.y < -20 || item.x > this.width + 20 || item.y > this.height + 20) {
        item.el.style.display = "none";
        continue;
      }
      accepted.push(item);
      item.el.style.display = "block";
      item.el.style.transform = `translate(${item.x + 8}px, ${item.y}px) translateY(-50%)`;
      item.el.style.opacity = selected ? "1" : String(0.45 + fade * 0.55);
    }
  }

  private drawMap(): void {
    const c = this.opts.minimap;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "rgba(8,10,16,0.72)";
    ctx.fillRect(0, 0, w, h);
    let maxAu = 34;
    if (this.selectedId) {
      const rt = this.byId.get(this.selectedId);
      if (rt) maxAu = Math.max(34, lenV(rt.sim) * 1.25);
    }
    this.mapMax = maxAu;
    const s = (w * 0.42) / maxAu;
    this.mapScale = s;
    const cx = w / 2;
    const cy = h / 2;
    ctx.strokeStyle = "rgba(228,168,83,0.35)";
    ctx.beginPath();
    ctx.arc(cx, cy, 2.2 * s, 0, Math.PI * 2);
    ctx.arc(cx, cy, 3.3 * s, 0, Math.PI * 2);
    ctx.stroke();
    for (const rt of this.list) {
      if (rt.def.kind === "moon" || rt.def.kind === "surface") continue;
      if (rt.def.kind === "spacecraft" && !this.layers.spacecraft) continue;
      if (rt.def.kind === "comet" && !this.layers.comets) continue;
      const x = cx + rt.sim.x * s;
      const y = cy - rt.sim.y * s;
      if (x < 2 || y < 2 || x > w - 2 || y > h - 2) continue;
      ctx.fillStyle = rt.def.id === this.selectedId ? "#e4a853" : rt.def.kind === "star" ? "#fff4d2" : rt.def.color;
      const rad = rt.def.kind === "star" ? 2.4 : rt.def.id === this.selectedId ? 3 : 1.7;
      ctx.beginPath();
      ctx.arc(x, y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private adapt(dt: number): void {
    this.fpsAccum += dt;
    this.fpsFrames += 1;
    const now = performance.now();
    if (now - this.fpsStamp < 2000 || !this.renderer) return;
    const fps = this.fpsFrames / this.fpsAccum;
    this.fpsStamp = now;
    this.fpsFrames = 0;
    this.fpsAccum = 0;
    const cap = QUALITY_COUNT[this.quality].dpr;
    if (fps < 42 && this.dpr > 0.7) {
      this.dpr = Math.max(0.7, this.dpr * 0.85);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(this.width, this.height, false);
    } else if (fps > 57 && this.dpr < cap - 0.05) {
      this.dpr = Math.min(cap, this.dpr * 1.08);
      this.renderer.setPixelRatio(this.dpr);
      this.renderer.setSize(this.width, this.height, false);
    }
  }

  private clockView(): ClockView {
    const target = this.selectedId ?? EARTH_ID;
    const live = this.computeLive(target);
    const mode = this.scaleT < 0.08 ? "Explorer scale" : this.scaleT > 0.92 ? "True scale" : `Morph ${Math.round((1 - this.scaleT) * 100)}% explorer`;
    return {
      dateLabel: formatJd(this.jd),
      speedLabel: this.playing ? formatSpeed(this.speed) : "Paused",
      scaleLabel: mode,
      lightLabel: `Sunlight: ${formatDuration(live?.lightSunSec ?? 0)}`,
    };
  }

  private computeLive(id: string): LiveStats | null {
    const rt = this.byId.get(id);
    if (!rt) return null;
    const earth = this.byId.get(EARTH_ID);
    const sunKm = lenV(rt.sim) * AU_KM;
    const de = earth ? Math.hypot(rt.sim.x - earth.sim.x, rt.sim.y - earth.sim.y, rt.sim.z - earth.sim.z) * AU_KM : 0;
    let speed = 0;
    let note = "two-body";
    let aAu: number | null = null;
    let e: number | null = null;
    let iDeg: number | null = null;
    let period: number | null = rt.def.periodDays ?? null;
    let frac = 0;
    if (rt.def.jpl) {
      const T = (this.jd - J2000) / 36525;
      const el = rt.def.jpl;
      aAu = el.a + el.ad * T;
      e = el.e + el.ed * T;
      iDeg = el.I + el.Id * T;
      const M = wrapPi((el.L + el.Ld * T) * DEG - (el.w + el.wd * T) * DEG);
      frac = meanAnomalyFraction(M);
      speed = visVivaKmS(GM_SUN_KM, Math.max(1, sunKm), aAu * AU_KM);
      note = "vis-viva, Sun";
    } else if (rt.def.simple) {
      const el = rt.def.simple;
      aAu = el.a;
      e = el.e;
      iDeg = el.iDeg;
      period = el.periodDays;
      const n = (Math.PI * 2) / el.periodDays;
      frac = meanAnomalyFraction(el.Mdeg * DEG + n * (this.jd - el.epoch));
      speed = visVivaKmS(GM_SUN_KM, Math.max(1, sunKm), el.a * AU_KM);
      note = "vis-viva, schematic elements";
    } else if (rt.def.moon) {
      const parent = getBody(rt.def.moon.parentId);
      aAu = rt.def.moon.aKm / AU_KM;
      e = 0;
      iDeg = rt.def.moon.iDeg;
      period = rt.def.moon.periodDays;
      const n = (Math.PI * 2) / rt.def.moon.periodDays;
      frac = meanAnomalyFraction(rt.def.moon.phaseDeg * DEG + n * (this.jd - J2000));
      const gm = G_KM * (parent?.massKg ?? 0);
      speed = gm > 0 ? visVivaKmS(gm, rt.def.moon.aKm, rt.def.moon.aKm) : 0;
      note = "relative to parent, circular";
    } else {
      note = "schematic path";
    }
    return {
      id,
      distSunKm: sunKm,
      distEarthKm: id === EARTH_ID ? 0 : de,
      lightSunSec: sunKm / C_KM_S,
      lightEarthSec: id === EARTH_ID ? 0 : de / C_KM_S,
      speedKmS: speed,
      speedNote: note,
      orbitFrac: frac,
      aAu,
      e,
      iDeg,
      periodDays: period,
    };
  }

  private writeHash(): void {
    const q = new URLSearchParams();
    if (this.selectedId) q.set("body", this.selectedId);
    q.set("jd", this.jd.toFixed(4));
    q.set("spd", String(Math.round(this.speed)));
    q.set("play", this.playing ? "1" : "0");
    q.set("scale", this.scaleTarget > 0.5 ? "1" : "0");
    q.set("yaw", this.camYaw.toFixed(3));
    q.set("pitch", this.camPitch.toFixed(3));
    q.set("dist", this.camDist.toFixed(3));
    const hash = `#${q.toString()}`;
    if (window.location.hash !== hash) history.replaceState(null, "", hash);
  }

  private paintOrbitColors(): void {
    this.list.forEach((rt, i) => {
      const mat = rt.orbit?.material as THREE.LineBasicMaterial | undefined;
      if (!mat) return;
      mat.color.set(this.colorblind ? CB_ORBIT[i % CB_ORBIT.length] : rt.def.color);
    });
  }

  private applyBeltVisibility(): void {
    const q = QUALITY_COUNT[this.quality];
    for (const belt of this.belts) {
      belt.mesh.count = belt.mode === "belt" ? q.belt : belt.mode === "kuiper" ? q.kuiper : q.trojan;
    }
    const stars = this.sky.children.find((o) => o instanceof THREE.Points) as THREE.Points | undefined;
    stars?.geometry.setDrawRange(0, q.stars);
    if (this.oort && !this.layers.oort) this.oort.visible = false;
  }

  private emit(): void {
    this.opts.onChange(this.snapshot());
  }

  private snapshot(): SimState {
    const tourDef = this.tour ? getTour(this.tour.id) : undefined;
    const step = tourDef && this.tour ? tourDef.steps[this.tour.step] : undefined;
    return {
      selectedId: this.selectedId,
      hoverId: this.hoverId,
      playing: this.playing,
      speed: this.speed,
      scale: this.scaleTarget,
      follow: this.follow,
      layers: { ...this.layers },
      quality: this.quality,
      units: this.units,
      muted: this.muted,
      reducedMotion: this.reduced,
      colorblind: this.colorblind,
      tour: tourDef && this.tour && step ? { id: tourDef.id, title: tourDef.title, step: this.tour.step, steps: tourDef.steps.length, text: step.subtitle } : null,
      ready: this.ready,
      fallback: this.fallback,
      intro: this.intro < 1,
      viewFromId: this.viewFromId,
      live: this.live,
    };
  }

  private flyTo(id: string, dur: number, yaw?: number, pitch?: number, distMul?: number): void {
    const rt = this.byId.get(id);
    if (!rt) return;
    const R = this.shownRadius(rt.def, this.radiusOf(rt.def));
    let mul = distMul ?? (rt.def.kind === "star" ? 14 : rt.def.kind === "spacecraft" || rt.def.kind === "surface" ? 8 : 5);
    let toDist = Math.max(R * mul, 0.28);
    if (rt.def.craft?.kind === "surface" || rt.def.craft?.kind === "leo") {
      const parent = this.byId.get(rt.def.craft.parentId);
      const Rp = parent ? this.radiusOf(parent.def) : R;
      toDist = Math.max(Rp * 3.4, 0.5);
    }
    this.flight = {
      t: 0,
      dur: Math.max(0.01, dur),
      fromYaw: this.camYaw,
      toYaw: yaw ?? this.camYaw + 0.35,
      fromPitch: this.camPitch,
      toPitch: pitch ?? 0.38,
      fromDist: this.camDist,
      toDist,
      fromFocus: copyV(v3(), this.focusSim),
      targetId: id,
    };
    this.nudge.set(0, 0, 0);
    this.viewFromId = null;
  }

  select(id: string | null): void {
    if (!id || !this.byId.has(id)) {
      this.selectedId = null;
      this.reticle.visible = false;
      this.audio.blip();
      this.emit();
      return;
    }
    const changed = this.selectedId !== id;
    this.selectedId = id;
    this.follow = true;
    if (changed) {
      this.stopTour();
      this.flyTo(id, this.reduced ? 0.35 : 2.4);
      this.audio.blip();
    }
    this.live = this.computeLive(id);
    this.dirty = true;
    this.emit();
  }

  togglePlay(): void {
    this.playing = !this.playing;
    if (this.playing && this.speed === 0) this.speed = 86400;
    this.emit();
  }

  setSpeed(v: number): void {
    this.speed = Math.max(-MAX_RATE, Math.min(MAX_RATE, v));
    this.emit();
  }

  nudgeSpeed(dir: number): void {
    const presets = SPEED_PRESETS.map((p) => p.mult);
    const sign = this.speed < 0 ? -1 : 1;
    const mag = Math.abs(this.speed) || 86400;
    let i = presets.findIndex((p) => p >= mag - 1);
    if (i < 0) i = presets.length - 1;
    i = Math.max(0, Math.min(presets.length - 1, i + dir));
    this.speed = sign * presets[i];
    this.emit();
  }

  setJd(jd: number): void {
    this.jd = jd;
    this.dirty = true;
    this.playing = false;
    this.emit();
  }

  setNow(): void {
    this.jd = nowJd();
    this.dirty = true;
    this.emit();
  }

  shiftDays(days: number): void {
    this.jd += days;
    this.dirty = true;
    this.emit();
  }

  setScaleTarget(t: number): void {
    this.scaleTarget = t > 0.5 ? 1 : 0;
    this.saveSettings();
    this.emit();
  }

  toggleLayer(key: keyof Layers): void {
    this.layers[key] = !this.layers[key];
    if (key === "constellations" && this.constel) this.constel.visible = this.layers.constellations;
    if (key === "grid" && this.grid) this.grid.visible = this.layers.grid;
    if (key === "heliosphere") for (const m of this.helio) m.visible = this.layers.heliosphere;
    if (key === "oort") {
      if (this.layers.oort) {
        this.ensureOort();
        this.dirty = true;
      } else if (this.oort) this.oort.visible = false;
    }
    this.applyBeltVisibility();
    this.dirty = true;
    this.saveSettings();
    this.emit();
  }

  setQuality(q: Quality): void {
    this.quality = q;
    this.applyBeltVisibility();
    this.resize();
    this.dirty = true;
    this.saveSettings();
    this.emit();
  }

  setUnits(u: Units): void {
    this.units = u;
    this.saveSettings();
    this.emit();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    this.audio.setMuted(m);
    if (!m) this.audio.unlock();
    this.saveSettings();
    this.emit();
  }

  setReduced(m: boolean): void {
    this.reduced = m;
    this.saveSettings();
    this.emit();
  }

  setColorblind(m: boolean): void {
    this.colorblind = m;
    this.paintOrbitColors();
    this.saveSettings();
    this.emit();
  }

  setFollow(v: boolean): void {
    this.follow = v;
    if (!v && this.selectedId) {
      const rt = this.byId.get(this.selectedId);
      if (rt) copyV(this.focusSim, rt.sim);
    }
    this.emit();
  }

  viewFrom(id: string | null): void {
    this.viewFromId = id && this.byId.has(id) ? id : null;
    this.flight = null;
    this.dirty = true;
    this.emit();
  }

  startTour(id: string): void {
    if (!getTour(id)) return;
    this.tour = { id, step: 0, t: 0 };
    this.intro = 1;
    this.applyTourStep();
    this.emit();
  }

  stopTour(): void {
    if (!this.tour) return;
    this.tour = null;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    this.emit();
  }

  private applyTourStep(): void {
    const tour = this.tour ? getTour(this.tour.id) : undefined;
    const step = tour?.steps[this.tour?.step ?? 0];
    if (!this.tour || !step) return;
    this.selectedId = step.bodyId;
    if (step.speed) {
      this.playing = true;
      this.speed = step.speed;
    } else this.playing = false;
    this.flyTo(step.bodyId, this.reduced ? 0.4 : 2.1, step.yaw, step.pitch, step.distMul);
    this.live = this.computeLive(step.bodyId);
    this.emit();
  }

  skipIntro(): void {
    this.intro = 1;
    this.camDist = 560;
    this.camPitch = 0.42;
    this.camYaw = 0.55;
    this.emit();
  }

  screenshot(): void {
    if (!this.renderer) return;
    this.renderer.render(this.scene, this.camera);
    const url = this.renderer.domElement.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "cosmos.png";
    a.click();
  }

  body(id: string): BodyDef | undefined {
    return getBody(id);
  }

  dispose(): void {
    this.disposed = true;
    this.abort.abort();
    this.renderer?.setAnimationLoop(null);
    this.renderer?.dispose();
    this.audio.dispose();
    this.opts.labels.replaceChildren();
  }
}
