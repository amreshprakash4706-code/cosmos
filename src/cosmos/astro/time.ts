import { DAY_SEC } from "./math";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export interface CalendarDate {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/**
 * Gregorian calendar date → Julian Date (UT scale, not TT).
 * Years use astronomical numbering: year 0 is 1 BCE.
 * Valid intent: 3000 BCE through 3000 CE. This is proleptic Gregorian before 1582.
 */
export function dateToJd(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const dayPart = day + (hour + minute / 60 + second / 3600) / 24;
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + dayPart + B - 1524.5;
}

/** Inverse of dateToJd (Meeus). */
export function jdToCalendar(jd: number): CalendarDate {
  const zFloat = jd + 0.5;
  let Z = Math.floor(zFloat);
  const F = zFloat - Z;
  let A = Z;
  if (Z >= 2_299_161) {
    const alpha = Math.floor((Z - 1_867_216.25) / 36_524.25);
    A = Z + 1 + alpha - Math.floor(alpha / 4);
  }
  const B = A + 1524;
  const C = Math.floor((B - 122.1) / 365.25);
  const D = Math.floor(365.25 * C);
  const E = Math.floor((B - D) / 30.6001);
  const dayF = B - D - Math.floor(30.6001 * E) + F;
  const month = E < 14 ? E - 1 : E - 13;
  const year = month > 2 ? C - 4716 : C - 4715;
  const day = Math.floor(dayF);
  const frac = dayF - day;
  const hours = frac * 24;
  const hour = Math.floor(hours);
  const minutes = (hours - hour) * 60;
  const minute = Math.floor(minutes);
  const second = Math.floor((minutes - minute) * 60);
  return { year, month, day, hour, minute, second };
}

export function formatCalendar(c: CalendarDate): string {
  const mon = MONTHS[c.month - 1] ?? "???";
  let yearLabel: string;
  if (c.year > 0) yearLabel = String(c.year);
  else if (c.year === 0) yearLabel = "1 BCE";
  else yearLabel = `${1 - c.year} BCE`;
  const hh = String(c.hour).padStart(2, "0");
  const mm = String(c.minute).padStart(2, "0");
  return `${c.day} ${mon} ${yearLabel} · ${hh}:${mm} UTC`;
}

export function formatJd(jd: number): string {
  return formatCalendar(jdToCalendar(jd));
}

export function nowJd(): number {
  const d = new Date();
  return dateToJd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
}

export function formatDuration(seconds: number): string {
  const s = Math.abs(seconds);
  if (s < 0.05) return "0 s";
  if (s < 90) return `${s.toFixed(s < 10 ? 1 : 0)} s`;
  const m = s / 60;
  if (m < 90) return `${m.toFixed(m < 10 ? 1 : 0)} min`;
  const h = s / 3600;
  if (h < 48) return `${h.toFixed(h < 10 ? 1 : 0)} h`;
  const d = s / DAY_SEC;
  if (d < 800) return `${d.toFixed(d < 10 ? 1 : 0)} d`;
  return `${(d / 365.25).toFixed(2)} yr`;
}

/** Sim-seconds per real second → a short label. */
export function formatSpeed(mult: number): string {
  const a = Math.abs(mult);
  const sign = mult < 0 ? "−" : "";
  const year = 365.25 * DAY_SEC;
  const near = (v: number) => Math.abs(a - v) / v < 0.02;
  if (a < 1.5) return `${sign}${a.toFixed(2)}× realtime`;
  if (near(60)) return `${sign}1 min / sec`;
  if (near(3600)) return `${sign}1 hour / sec`;
  if (near(DAY_SEC)) return `${sign}1 day / sec`;
  if (near(7 * DAY_SEC)) return `${sign}1 week / sec`;
  if (near(30 * DAY_SEC)) return `${sign}30 days / sec`;
  if (a >= year * 0.9) {
    const y = a / year;
    if (near(year)) return `${sign}1 year / sec`;
    if (near(100 * year)) return `${sign}100 years / sec`;
    if (near(1000 * year)) return `${sign}1,000 years / sec`;
    if (y >= 1_000_000) return `${sign}${(y / 1_000_000).toFixed(y >= 10_000_000 ? 0 : 1)} million years / sec`;
    if (y >= 100) return `${sign}${Math.round(y).toLocaleString("en-US")} years / sec`;
    return `${sign}${y.toFixed(1)} years / sec`;
  }
  if (a >= 1000) return `${sign}${Math.round(a).toLocaleString("en-US")}×`;
  return `${sign}${Math.round(a)}× realtime`;
}

/** Fastest rate the clock will accept: a million years per second, with headroom. */
export const MAX_RATE = 1e15;

export const SPEED_PRESETS: { id: string; label: string; mult: number }[] = [
  { id: "real", label: "1×", mult: 1 },
  { id: "hour", label: "1 h", mult: 3600 },
  { id: "day", label: "1 d", mult: DAY_SEC },
  { id: "week", label: "1 w", mult: 7 * DAY_SEC },
  { id: "month", label: "30 d", mult: 30 * DAY_SEC },
  { id: "year", label: "1 y", mult: 365.25 * DAY_SEC },
  { id: "century", label: "100 y", mult: 100 * 365.25 * DAY_SEC },
  { id: "kyr", label: "1 ky", mult: 1000 * 365.25 * DAY_SEC },
  { id: "myr", label: "1 My", mult: 1_000_000 * 365.25 * DAY_SEC },
];
