import { dateToJd } from "../astro/time";
import type { SkyEvent } from "../types";

function ev(id: string, title: string, y: number, m: number, d: number, note: string): SkyEvent {
  return { id, title, date: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, jd: dateToJd(y, m, d, 12), note };
}

/**
 * Dates are historical or published predictions. Jumping here sets the clock.
 * The sim does not render eclipse shadows or compute new eclipse circumstances.
 */
export const EVENTS: readonly SkyEvent[] = [
  ev("apollo11", "Apollo 11 landing", 1969, 7, 20, "First crewed landing, Mare Tranquillitatis. The Moon's depicted phase is schematic."),
  ev("v2-launch", "Voyager 2 launch", 1977, 8, 20, "Launched before Voyager 1, on a longer tour of the outer planets."),
  ev("v1-launch", "Voyager 1 launch", 1977, 9, 5, "The faster trajectory. Jupiter and Saturn, then north out of the ecliptic."),
  ev("halley-1986", "Halley at perihelion, 1986", 1986, 2, 9, "Last return. Giotto flew the nucleus the following month."),
  ev("v2-neptune", "Voyager 2 at Neptune", 1989, 8, 25, "Still the only spacecraft visit."),
  ev("cassini-soi", "Cassini enters Saturn orbit", 2004, 7, 1, "Saturn orbit insertion. Huygens landed on Titan the next January."),
  ev("pluto-flyby", "New Horizons at Pluto", 2015, 7, 14, "Closest approach, 14 July 2015."),
  ev("juno", "Juno enters Jupiter orbit", 2016, 7, 5, "Polar orbits that skim the cloud tops."),
  ev("eclipse-2017", "Total solar eclipse, 2017", 2017, 8, 21, "The Great American Eclipse. This view jumps to the date; it does not draw the Moon's shadow."),
  ev("parker-launch", "Parker Solar Probe launch", 2018, 8, 12, "Bound for the corona."),
  ev("conjunction-2020", "Jupiter–Saturn conjunction", 2020, 12, 21, "The closest conjunction of the two since 1623. Separation was about 6 arcminutes — this sim is not accurate to arcminutes."),
  ev("perseverance", "Perseverance landing", 2021, 2, 18, "Jezero Crater."),
  ev("jwst-launch", "JWST launch", 2021, 12, 25, "Ariane 5, then a month-long deploy on the way to L2."),
  ev("eclipse-2024", "Total solar eclipse, 2024", 2024, 4, 8, "Crossed North America. Date jump only — no umbra is rendered."),
  ev("eclipse-2026", "Total solar eclipse, 2026", 2026, 8, 12, "Greenland, Iceland, and Spain. Date jump only."),
  ev("eclipse-2027", "Total solar eclipse, 2027", 2027, 8, 2, "A long totality crossing North Africa and the Middle East. Date jump only."),
  ev("halley-2061", "Halley at perihelion, 2061", 2061, 7, 28, "The next predicted return. Planetary perturbations will shift this; treat the day as approximate."),
];
