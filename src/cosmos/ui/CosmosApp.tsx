import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  Camera,
  CircleHelp,
  Compass,
  Layers as LayersIcon,
  Maximize,
  Pause,
  Play,
  Search,
  Settings,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Cell, Pie, PieChart } from "recharts";
import { CATALOG, getBody } from "../data/catalog";
import { EVENTS } from "../data/events";
import { TOURS } from "../data/tours";
import { EARTH_G } from "../astro/math";
import { dateToJd, SPEED_PRESETS } from "../astro/time";
import type { BodyDef, Layers, LiveStats } from "../types";
import type { CosmosEngine, SimState } from "../engine/engine";

const TABS = ["Overview", "Physical", "Orbit", "Live", "You", "Missions", "Compare"] as const;

const LAYER_KEYS: { key: keyof Layers; label: string }[] = [
  { key: "orbits", label: "Orbits" },
  { key: "labels", label: "Labels" },
  { key: "moons", label: "Moons" },
  { key: "asteroids", label: "Asteroid belt" },
  { key: "trojans", label: "Jupiter Trojans" },
  { key: "kuiper", label: "Kuiper belt" },
  { key: "comets", label: "Comets" },
  { key: "spacecraft", label: "Spacecraft" },
  { key: "constellations", label: "Constellations" },
  { key: "grid", label: "Ecliptic grid" },
  { key: "heliosphere", label: "Heliosphere" },
  { key: "oort", label: "Oort cloud" },
];

function fmtNum(n: number, digits = 2): string {
  if (!Number.isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a !== 0 && (a < 0.01 || a >= 1e7)) return n.toExponential(2);
  return n.toLocaleString("en-US", { maximumFractionDigits: digits });
}

function fmtKm(km: number, imperial: boolean): string {
  if (!Number.isFinite(km)) return "—";
  if (imperial) {
    const mi = km * 0.621371;
    if (mi >= 1e6) return `${fmtNum(mi / 1e6)} million mi`;
    return `${fmtNum(mi)} mi`;
  }
  if (km >= 1e6) return `${fmtNum(km / 1e6)} million km`;
  return `${fmtNum(km)} km`;
}

function fmtMass(kg: number | null): string {
  if (kg == null || !Number.isFinite(kg)) return "—";
  return `${kg.toExponential(3)} kg`;
}

function fmtTemp(k: readonly number[] | undefined, imperial: boolean): string {
  if (!k || k.length === 0) return "—";
  const to = (n: number) => (imperial ? ((n - 273.15) * 9) / 5 + 32 : n - 273.15);
  const unit = imperial ? "°F" : "°C";
  if (k.length === 1) return `${fmtNum(to(k[0]), 0)} ${unit}`;
  return `${fmtNum(to(Math.min(...k)), 0)}–${fmtNum(to(Math.max(...k)), 0)} ${unit}`;
}

export function CosmosApp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const dateRef = useRef<HTMLSpanElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  const scaleRef = useRef<HTMLSpanElement>(null);
  const lightRef = useRef<HTMLSpanElement>(null);
  const engineRef = useRef<CosmosEngine | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [sim, setSim] = useState<SimState | null>(null);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [panel, setPanel] = useState<null | "layers" | "tours" | "events" | "settings" | "help" | "about">(null);
  const [compareId, setCompareId] = useState<string>("earth");
  const [weight, setWeight] = useState("70");
  const [age, setAge] = useState("30");
  const [year, setYear] = useState("2026");
  const [month, setMonth] = useState("11");
  const [day, setDay] = useState("15");
  const [factIdx, setFactIdx] = useState(0);
  const [speak, setSpeak] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const labels = labelRef.current;
    const map = mapRef.current;
    if (!canvas || !labels || !map) return;
    let gone = false;
    let engine: CosmosEngine | null = null;
    void import("../engine/engine").then(({ CosmosEngine: Engine }) => {
      if (gone) return;
      engine = new Engine({
        canvas,
        labels,
        minimap: map,
        onClock: (c) => {
          if (dateRef.current) dateRef.current.textContent = c.dateLabel;
          if (speedRef.current) speedRef.current.textContent = c.speedLabel;
          if (scaleRef.current) scaleRef.current.textContent = c.scaleLabel;
          if (lightRef.current) lightRef.current.textContent = c.lightLabel;
        },
        onChange: (s) => {
          if (!gone) setSim(s);
        },
      });
      engineRef.current = engine;
    });
    return () => {
      gone = true;
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        if (e.key === "Escape") (e.target as HTMLElement).blur();
        return;
      }
      if (e.key === "?" || (e.shiftKey && e.key === "/")) {
        e.preventDefault();
        setPanel((p) => (p === "help" ? null : "help"));
      } else if (e.key === "/") {
        e.preventDefault();
        setSearchOpen(true);
        searchRef.current?.focus();
      } else if (e.key === "Escape") {
        setPanel(null);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const selected = sim?.selectedId ? getBody(sim.selectedId) : undefined;

  useEffect(() => {
    if (!selected) return;
    const id = window.setInterval(() => setFactIdx((n) => n + 1), 8000);
    return () => window.clearInterval(id);
  }, [selected?.id]);

  useEffect(() => {
    if (!speak || !sim?.tour) return;
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(sim.tour.text);
    utter.rate = 1;
    window.speechSynthesis.speak(utter);
  }, [speak, sim?.tour?.id, sim?.tour?.step]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATALOG;
    return CATALOG.filter((b) => b.name.toLowerCase().includes(q) || b.id.includes(q) || b.kind.includes(q));
  }, [query]);

  const live: LiveStats | null = sim?.live ?? null;
  const imperial = sim?.units === "imperial";

  const go = (id: string) => {
    engineRef.current?.select(id);
    setSearchOpen(false);
    setQuery("");
    setTab("Overview");
    setPanel(null);
  };

  return (
    <main className="cosmos-root">
      <canvas ref={canvasRef} className="cosmos-canvas" aria-label="Interactive solar system" />
      <div ref={labelRef} className="cosmos-labels" />
      <div className="sr-only" aria-live="polite">
        {selected ? `${selected.name} selected` : "Solar system view"}
      </div>

      <div className="hud">
        <header className="topbar">
          <div className="brand">
            <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
              <circle cx="16" cy="16" r="4" fill="var(--color-solar)" />
              <ellipse cx="16" cy="16" rx="13" ry="5.5" fill="none" stroke="var(--color-ivory)" strokeWidth="1.2" />
            </svg>
            <h1>Cosmos</h1>
          </div>
          <div className="search">
            <label className="sr-only" htmlFor="cosmos-search">
              Search the solar system
            </label>
            <input
              id="cosmos-search"
              ref={searchRef}
              role="combobox"
              aria-expanded={searchOpen}
              aria-controls="cosmos-results"
              placeholder="Search planets, moons, craft…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
            />
            {searchOpen && (
              <div className="results glass" id="cosmos-results" role="listbox">
                {results.length === 0 && <p className="sub">Nothing matches.</p>}
                {results.map((b) => (
                  <button key={b.id} type="button" role="option" onClick={() => go(b.id)}>
                    <span>{b.name}</span>
                    <span className="text-mist text-xs uppercase">{b.kind}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="icon-btn" type="button" aria-label="Layers" onClick={() => setPanel(panel === "layers" ? null : "layers")}>
            <LayersIcon size={18} />
          </button>
          <button className="icon-btn" type="button" aria-label="Tours" onClick={() => setPanel(panel === "tours" ? null : "tours")}>
            <Compass size={18} />
          </button>
          <button className="icon-btn" type="button" aria-label="Events" onClick={() => setPanel(panel === "events" ? null : "events")}>
            <Calendar size={18} />
          </button>
          <button className="icon-btn" type="button" aria-label="Settings" onClick={() => setPanel(panel === "settings" ? null : "settings")}>
            <Settings size={18} />
          </button>
          <button className="icon-btn" type="button" aria-label="Help" onClick={() => setPanel(panel === "help" ? null : "help")}>
            <CircleHelp size={18} />
          </button>
        </header>

        <div className="minimap glass" title="Overview map">
          <canvas ref={mapRef} width={256} height={256} aria-label="System map" />
        </div>

        {panel && (
          <section className="menu glass" aria-label={panel}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <h2 className="font-display text-lg capitalize">{panel}</h2>
              <button className="icon-btn" type="button" aria-label="Close" onClick={() => setPanel(null)}>
                <X size={18} />
              </button>
            </div>
            {panel === "layers" &&
              LAYER_KEYS.map((l) => (
                <button key={l.key} type="button" className="chip m-1" aria-pressed={!!sim?.layers[l.key]} onClick={() => engineRef.current?.toggleLayer(l.key)}>
                  {l.label}
                </button>
              ))}
            {panel === "tours" &&
              TOURS.map((t) => (
                <button key={t.id} type="button" className="block w-full text-left py-2" onClick={() => engineRef.current?.startTour(t.id)}>
                  <strong className="font-display">{t.title}</strong>
                  <span className="block text-mist text-sm">{t.summary}</span>
                </button>
              ))}
            {panel === "events" &&
              EVENTS.map((ev) => (
                <button key={ev.id} type="button" className="block w-full text-left py-2" onClick={() => engineRef.current?.setJd(ev.jd)}>
                  <strong>{ev.title}</strong>
                  <span className="block text-mist text-sm">
                    {ev.date}. {ev.note}
                  </span>
                </button>
              ))}
            {panel === "settings" && sim && (
              <div className="flex flex-col gap-3 text-sm">
                <label className="flex flex-col gap-1 text-mist">
                  Quality
                  <select value={sim.quality} onChange={(e) => engineRef.current?.setQuality(e.target.value as SimState["quality"])}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="ultra">Ultra</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-mist">
                  Units
                  <select value={sim.units} onChange={(e) => engineRef.current?.setUnits(e.target.value as SimState["units"])}>
                    <option value="metric">Metric</option>
                    <option value="imperial">Imperial</option>
                  </select>
                </label>
                <button type="button" className="chip" aria-pressed={sim.colorblind} onClick={() => engineRef.current?.setColorblind(!sim.colorblind)}>
                  Colorblind-safe orbits
                </button>
                <button type="button" className="chip" aria-pressed={sim.reducedMotion} onClick={() => engineRef.current?.setReduced(!sim.reducedMotion)}>
                  Reduce motion
                </button>
                <button type="button" className="chip" aria-pressed={speak} onClick={() => setSpeak((v) => !v)}>
                  Speak tour subtitles
                </button>
                <button type="button" className="chip" onClick={() => setPanel("about")}>
                  Accuracy and sources
                </button>
              </div>
            )}
            {panel === "help" && (
              <ul className="text-sm text-mist flex flex-col gap-1">
                <li>Drag to orbit. Shift-drag or right-drag to pan. Scroll or pinch to zoom.</li>
                <li>Click a body or a label to fly there. Search with / — every body is listed.</li>
                <li>Space plays and pauses time. [ and ] run from realtime up to a million years a second. 1 explorer scale, 2 true scale.</li>
                <li>Zoom and pan are not clipped to the planets. Pull back for the Kuiper belt, the heliopause, and the Oort cloud.</li>
                <li>Arrow keys orbit. F toggles follow. ? opens this list.</li>
              </ul>
            )}
            {panel === "about" && (
              <div className="text-sm text-mist flex flex-col gap-2">
                <p>
                  Planet positions use the JPL linear Keplerian elements. Periodic terms are omitted. Expect arcminutes to about a degree inside 1800–2050, and growing error outside that window. This is a two-body model, not a full ephemeris.
                </p>
                <p>
                  Physical numbers follow NASA planetary fact sheets. Moon distances and periods are published; their phase at epoch is schematic. Comet and dwarf angles are rounded. Spacecraft ride real encounter dates, then a straight escape — not an official kernel.
                </p>
                <p>Surfaces are procedural, so the system still draws offline. The calendar is proleptic Gregorian. Years at or before 0 use astronomical numbering (0 = 1 BCE). The clock runs from prehistory through deep time; it is not clipped to 3000 BCE–3000 CE.</p>
              </div>
            )}
          </section>
        )}

        {sim?.tour && (
          <div className="tour-card glass">
            <p className="eyebrow">
              {sim.tour.title} · {sim.tour.step + 1}/{sim.tour.steps}
            </p>
            <p>{sim.tour.text}</p>
            <button type="button" className="chip mt-2" onClick={() => engineRef.current?.stopTour()}>
              Stop tour
            </button>
          </div>
        )}

        {selected && (
          <aside className="info-panel glass panel" aria-label={`${selected.name} details`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="eyebrow">{selected.kind}</p>
                <h2 className="font-display text-2xl m-0">{selected.name}</h2>
              </div>
              <button className="icon-btn" type="button" aria-label="Close details" onClick={() => engineRef.current?.select(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="tabs" role="tablist">
              {TABS.map((name) => (
                <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => setTab(name)}>
                  {name}
                </button>
              ))}
            </div>
            {tab === "Overview" && (
              <div className="text-sm flex flex-col gap-2">
                <p>{selected.description}</p>
                <p className="text-mist">{selected.discovery}</p>
                {selected.facts.length > 0 && (
                  <p>
                    <span className="text-solar">Did you know? </span>
                    {selected.facts[factIdx % selected.facts.length]}
                  </p>
                )}
                <p className="text-mist text-xs">{selected.source}</p>
                <ViewFrom selected={selected} viewFromId={sim?.viewFromId ?? null} onChange={(id) => engineRef.current?.viewFrom(id)} />
              </div>
            )}
            {tab === "Physical" && (
              <>
                <dl className="stat-grid">
                  <Stat label="Diameter" value={fmtKm(selected.radiusKm * 2, imperial)} />
                  <Stat label="Mass" value={fmtMass(selected.massKg)} />
                  <Stat label="Density" value={selected.densityGcm3 == null ? "—" : `${selected.densityGcm3} g/cm³`} />
                  <Stat label="Gravity" value={selected.gravityMs2 == null ? "—" : `${selected.gravityMs2} m/s²`} />
                  <Stat label="Escape" value={selected.escapeKmS == null ? "—" : `${selected.escapeKmS} km/s`} />
                  <Stat label="Rotation" value={selected.rotationHours == null ? "—" : `${fmtNum(Math.abs(selected.rotationHours), 2)} h`} />
                  <Stat label="Axial tilt" value={selected.axialTiltDeg == null ? "—" : `${selected.axialTiltDeg}°`} />
                  <Stat label="Temperature" value={fmtTemp(selected.tempK, imperial)} />
                </dl>
                {selected.atmosphere && mounted && (
                  <div className="mt-3 flex items-center gap-3">
                    <PieChart width={120} height={120}>
                      <Pie data={[...selected.atmosphere]} dataKey="pct" nameKey="name" innerRadius={28} outerRadius={46} stroke="none" isAnimationActive={false}>
                        {selected.atmosphere.map((s) => (
                          <Cell key={s.name} fill={s.color} />
                        ))}
                      </Pie>
                    </PieChart>
                    <ul className="text-xs text-mist flex flex-col gap-1">
                      {selected.atmosphere.map((s) => (
                        <li key={s.name}>
                          <span className="inline-block w-2 h-2 rounded-full mr-1" style={{ background: s.color }} />
                          {s.name} {fmtNum(s.pct, 1)}%
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
            {tab === "Orbit" && (
              <dl className="stat-grid">
                <Stat label="Semi-major axis" value={live?.aAu == null ? "—" : `${fmtNum(live.aAu, 4)} AU`} />
                <Stat label="Eccentricity" value={live?.e == null ? "—" : fmtNum(live.e, 4)} />
                <Stat label="Inclination" value={live?.iDeg == null ? "—" : `${fmtNum(live.iDeg, 2)}°`} />
                <Stat label="Period" value={live?.periodDays == null ? "—" : `${fmtNum(live.periodDays, 2)} days`} />
                <Stat label="Speed" value={live ? `${fmtNum(live.speedKmS, 2)} km/s` : "—"} />
                <Stat label="Model" value={live?.speedNote ?? "—"} />
              </dl>
            )}
            {tab === "Live" && live && (
              <div className="text-sm flex flex-col gap-2">
                <dl className="stat-grid">
                  <Stat label="From the Sun" value={fmtKm(live.distSunKm, imperial)} />
                  <Stat label="From Earth" value={fmtKm(live.distEarthKm, imperial)} />
                  <Stat label="Light from Sun" value={`${fmtNum(live.lightSunSec, 1)} s`} />
                  <Stat label="Light from Earth" value={`${fmtNum(live.lightEarthSec, 1)} s`} />
                </dl>
                <p className="text-mist text-xs">Orbit progress since perihelion (mean anomaly)</p>
                <div className="bar" aria-valuenow={Math.round(live.orbitFrac * 100)} aria-valuemin={0} aria-valuemax={100} role="meter">
                  <span style={{ width: `${Math.round(live.orbitFrac * 100)}%` }} />
                </div>
              </div>
            )}
            {tab === "You" && <YouPanel body={selected} weight={weight} age={age} imperial={imperial} onWeight={setWeight} onAge={setAge} />}
            {tab === "Missions" && (
              <ul className="text-sm flex flex-col gap-2">
                {selected.missions.length === 0 && <li className="text-mist">No dedicated landing is listed. Flybys are on the parent world when they exist.</li>}
                {selected.missions.map((m) => (
                  <li key={m.name}>
                    <strong>
                      {m.year} · {m.name}
                    </strong>
                    <span className="block text-mist">{m.summary}</span>
                  </li>
                ))}
              </ul>
            )}
            {tab === "Compare" && <Compare a={selected} bId={compareId} onPick={setCompareId} />}
          </aside>
        )}

        <footer className="timebar glass">
          <button className="icon-btn" type="button" aria-label={sim?.playing ? "Pause time" : "Play time"} onClick={() => engineRef.current?.togglePlay()}>
            {sim?.playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <div className="min-w-0 time-readout">
            <span ref={dateRef} className="block text-sm">
              Setting the clock…
            </span>
            <span className="text-mist text-xs">
              <span ref={speedRef}>Paused</span>
              {" · "}
              <span ref={scaleRef}>Explorer scale</span>
              {" · "}
              <span ref={lightRef}>Sunlight</span>
            </span>
          </div>
          <div className="time-tools">
            {SPEED_PRESETS.map((p) => (
              <button key={p.id} type="button" className="chip" aria-pressed={sim?.speed === p.mult} onClick={() => engineRef.current?.setSpeed(p.mult)}>
                {p.label}
              </button>
            ))}
          </div>
          <button type="button" className="chip" onClick={() => engineRef.current?.setNow()}>
            Now
          </button>
          <button type="button" className="chip" onClick={() => engineRef.current?.shiftDays(-365.25)}>
            −1 y
          </button>
          <button type="button" className="chip" onClick={() => engineRef.current?.shiftDays(365.25)}>
            +1 y
          </button>
          <form
            className="flex gap-1 items-center"
            onSubmit={(e) => {
              e.preventDefault();
              const y = Number(year);
              const m = Number(month);
              const d = Number(day);
              if (Number.isFinite(y) && m >= 1 && m <= 12 && d >= 1 && d <= 31) engineRef.current?.setJd(dateToJd(y, m, d));
            }}
          >
            <input className="w-20" aria-label="Year" value={year} onChange={(e) => setYear(e.target.value)} />
            <input className="w-12" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <input className="w-12" aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)} />
            <button className="chip" type="submit">
              Go
            </button>
          </form>
          <button type="button" className="chip" aria-pressed={sim?.scale === 0} onClick={() => engineRef.current?.setScaleTarget(0)}>
            Explorer
          </button>
          <button type="button" className="chip" aria-pressed={sim?.scale === 1} onClick={() => engineRef.current?.setScaleTarget(1)}>
            True
          </button>
          <button type="button" className="chip" aria-pressed={!!sim?.follow} onClick={() => engineRef.current?.setFollow(!sim?.follow)}>
            Follow
          </button>
          <button className="icon-btn" type="button" aria-label={sim?.muted ? "Unmute" : "Mute"} onClick={() => engineRef.current?.setMuted(!sim?.muted)}>
            {sim?.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button className="icon-btn" type="button" aria-label="Save image" onClick={() => engineRef.current?.screenshot()}>
            <Camera size={18} />
          </button>
          <button
            className="icon-btn"
            type="button"
            aria-label="Fullscreen"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else void document.documentElement.requestFullscreen();
            }}
          >
            <Maximize size={18} />
          </button>
        </footer>
      </div>

      {sim?.fallback && (
        <div className="fallback">
          <h1>Cosmos</h1>
          <p className="sub">This browser has no working WebGL2 context, so the 3D sky cannot start. A current desktop browser is the way through.</p>
        </div>
      )}
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function ViewFrom({ selected, viewFromId, onChange }: { selected: BodyDef; viewFromId: string | null; onChange: (id: string | null) => void }) {
  const options = CATALOG.filter((b) => b.id !== selected.id);
  return (
    <label className="flex flex-col gap-1 text-mist">
      View from
      <select value={viewFromId ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Orbit {selected.name}</option>
        {options.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function YouPanel({
  body,
  weight,
  age,
  imperial,
  onWeight,
  onAge,
}: {
  body: BodyDef;
  weight: string;
  age: string;
  imperial: boolean;
  onWeight: (v: string) => void;
  onAge: (v: string) => void;
}) {
  const w = Number(weight);
  const a = Number(age);
  const g = body.gravityMs2;
  const kg = imperial ? w * 0.453592 : w;
  const there = g != null && Number.isFinite(kg) ? kg * (g / EARTH_G) : null;
  const years = body.periodDays && Number.isFinite(a) ? a * (365.256 / body.periodDays) : null;
  const shown = there == null ? null : imperial ? there / 0.453592 : there;
  return (
    <div className="text-sm flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-mist">
        Your weight ({imperial ? "lb" : "kg"})
        <input value={weight} inputMode="decimal" onChange={(e) => onWeight(e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-mist">
        Your age in Earth years
        <input value={age} inputMode="decimal" onChange={(e) => onAge(e.target.value)} />
      </label>
      <p>
        {shown == null
          ? "No surface gravity is published for this body, so a weight is not shown."
          : `On ${body.name} you would weigh ${fmtNum(shown, 1)} ${imperial ? "lb" : "kg"}.`}
      </p>
      <p className="text-mist">
        {years == null
          ? "No year length is listed, so an age on this world is not shown."
          : `That is ${fmtNum(years, 2)} years on ${body.name}.`}
      </p>
    </div>
  );
}

function Compare({ a, bId, onPick }: { a: BodyDef; bId: string; onPick: (id: string) => void }) {
  const b = getBody(bId) ?? getBody("earth") ?? a;
  const maxR = Math.max(a.radiusKm, b.radiusKm, 1);
  const gRatio = a.gravityMs2 != null && b.gravityMs2 ? a.gravityMs2 / b.gravityMs2 : null;
  return (
    <div className="text-sm flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-mist">
        Compare with
        <select value={b.id} onChange={(e) => onPick(e.target.value)}>
          {CATALOG.filter((x) => x.id !== a.id).map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-end justify-around gap-4 py-3">
        {[a, b].map((body) => (
          <div key={body.id} className="flex flex-col items-center gap-1">
            <div
              style={{
                width: `${Math.max(12, (body.radiusKm / maxR) * 120)}px`,
                height: `${Math.max(12, (body.radiusKm / maxR) * 120)}px`,
                borderRadius: "999px",
                background: body.color,
              }}
            />
            <span>{body.name}</span>
            <span className="text-mist text-xs">{fmtNum(body.radiusKm * 2, 0)} km across</span>
          </div>
        ))}
      </div>
      {gRatio != null && (
        <p>
          Surface gravity on {a.name} is {fmtNum(gRatio, 2)}× {b.name}.
        </p>
      )}
    </div>
  );
}
