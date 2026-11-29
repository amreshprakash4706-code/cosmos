import { J2000 } from "../astro/math";
import type { BodyDef, Composition, JplElements, Mission, ShaderKind } from "../types";

const SRC_JPL = "JPL Keplerian elements for approximate positions of the major planets (linear rates). Valid roughly 1800–2050.";
const SRC_NASA = "NASA Planetary Fact Sheet";
const SRC_MOON = "NASA planetary satellite fact sheets. Orbital phase at J2000 is schematic, not a measured mean anomaly.";

const H2HE: Composition[] = [
  { name: "Hydrogen", pct: 89.8, color: "#d7c4a3" },
  { name: "Helium", pct: 10.2, color: "#8eb4d4" },
];

function P(
  partial: Omit<BodyDef, "missions" | "approximate" | "facts"> & {
    missions?: readonly Mission[];
    approximate?: boolean;
    facts?: readonly string[];
  },
): BodyDef {
  return {
    missions: partial.missions ?? [],
    approximate: partial.approximate ?? false,
    facts: partial.facts ?? [],
    ...partial,
  };
}

const JUP: JplElements = {
  a: 5.202887, ad: -0.00011607, e: 0.04838624, ed: -0.00013253, I: 1.30439695, Id: -0.00183714,
  L: 34.39644051, Ld: 3034.74612775, w: 14.72847983, wd: 0.21252668, N: 100.47390909, Nd: 0.20469106,
};

export const SUN_ID = "sun";
export const EARTH_ID = "earth";

const bodies: BodyDef[] = [
  P({
    id: "sun", name: "Sun", kind: "star", radiusKm: 695_700, massKg: 1.9885e30, densityGcm3: 1.408,
    gravityMs2: 274, escapeKmS: 617.7, rotationHours: 609.12, axialTiltDeg: 7.25, tempK: [5772],
    color: "#ffb15a", shader: "sun", source: "NASA Sun fact sheet. Equatorial rotation ~25.4 days; the Sun rotates differentially.",
    description: "An ordinary G-type star that holds 99.8% of the solar system's mass. The photosphere you see is a 400 km skin on a ball of plasma.",
    discovery: "Known since prehistory. The first person to see sunspots with a telescope was Galileo (and contemporaries) in 1610.",
    atmosphere: [
      { name: "Hydrogen", pct: 73.5, color: "#e8d7b0" },
      { name: "Helium", pct: 24.8, color: "#7fa8c9" },
      { name: "Metals", pct: 1.7, color: "#c4845a" },
    ],
    facts: [
      "Sunlight takes 8 minutes 19 seconds to reach Earth.",
      "The core is about 15.7 million K. Fusion there is a proton-proton chain.",
      "Solar Cycle 25 peaked around 2024–2025. These notes are static, not a live space-weather feed.",
      "The heliopause, where the solar wind yields to interstellar space, sits near 120 AU. Voyager 1 crossed it on 25 August 2012.",
    ],
    missions: [
      { year: "1995–", name: "SOHO", summary: "Still watching the Sun from the Sun–Earth L1 point." },
      { year: "2018–", name: "Parker Solar Probe", summary: "Dives to about 9.9 solar radii, inside the outer corona." },
      { year: "2020–", name: "Solar Orbiter", summary: "ESA/NASA mission imaging the poles and the inner heliosphere." },
    ],
  }),
  P({
    id: "mercury", name: "Mercury", kind: "planet", radiusKm: 2439.7, massKg: 3.3011e23, densityGcm3: 5.427,
    gravityMs2: 3.7, escapeKmS: 4.25, rotationHours: 1407.6, axialTiltDeg: 0.034, tempK: [100, 700],
    color: "#b5ada4", shader: "mercury", source: `${SRC_NASA}. ${SRC_JPL}`, periodDays: 87.969,
    jpl: {
      a: 0.38709927, ad: 0.00000037, e: 0.20563593, ed: 0.00001906, I: 7.00497902, Id: -0.00594749,
      L: 252.2503235, Ld: 149472.67411175, w: 77.45779628, wd: 0.16047689, N: 48.33076593, Nd: -0.12534081,
    },
    description: "The smallest planet and the one with the oldest surface still exposed to space. A day-night swing here is the most violent in the solar system.",
    discovery: "Known since antiquity. Never more than 28° from the Sun in Earth's sky.",
    facts: [
      "A solar day on Mercury (sunrise to sunrise) lasts 176 Earth days — longer than its year.",
      "It has a global magnetic field, unexpected for a body this small, which implies a partly liquid core.",
      "Caloris Basin, about 1,550 km across, is the scar of one of the largest impacts in the inner system.",
    ],
    missions: [
      { year: "1974–75", name: "Mariner 10", summary: "Three flybys. Mapped about half the surface." },
      { year: "2011–15", name: "MESSENGER", summary: "First orbiter. Mapped the whole globe, including the ice in polar craters." },
      { year: "2025–", name: "BepiColombo", summary: "ESA/JAXA dual craft. Mercury orbit insertion is planned after its flyby tour." },
    ],
  }),
  P({
    id: "venus", name: "Venus", kind: "planet", radiusKm: 6051.8, massKg: 4.8675e24, densityGcm3: 5.243,
    gravityMs2: 8.87, escapeKmS: 10.36, rotationHours: 5832.5, axialTiltDeg: 177.4, tempK: [737],
    color: "#e6d3a1", shader: "venus", source: `${SRC_NASA}. Obliquity 177° is the IAU pole; spin is shown about that pole. ${SRC_JPL}`,
    periodDays: 224.701,
    jpl: {
      a: 0.72333566, ad: 0.0000039, e: 0.00677672, ed: -0.00004107, I: 3.39467605, Id: -0.0007889,
      L: 181.9790995, Ld: 58517.81538729, w: 131.60246718, wd: 0.00268329, N: 76.67984255, Nd: -0.27769418,
    },
    description: "Earth's near-twin in size, wrapped in a carbon-dioxide greenhouse that has cooked the surface hotter than Mercury's dayside.",
    discovery: "Known since antiquity. The evening and morning star are the same planet.",
    atmosphere: [
      { name: "Carbon dioxide", pct: 96.5, color: "#d7c07a" },
      { name: "Nitrogen", pct: 3.5, color: "#8fb4c8" },
    ],
    facts: [
      "Surface pressure is about 92 times Earth's — closer to a kilometer under the ocean than to air.",
      "The clouds are sulfuric acid. The surface is hidden in visible light; radar does the mapping.",
      "A Venusian sidereal day is longer than the Venusian year, and the Sun rises in the west.",
    ],
    missions: [
      { year: "1970–85", name: "Venera", summary: "Soviet landers. Venera 13 returned color images and survived about two hours." },
      { year: "1990–94", name: "Magellan", summary: "Radar-mapped 98% of the surface." },
      { year: "2006–14", name: "Venus Express", summary: "ESA orbiter. Found evidence of recent volcanism." },
      { year: "2015–", name: "Akatsuki", summary: "JAXA orbiter studying the super-rotating atmosphere." },
    ],
  }),
  P({
    id: "earth", name: "Earth", kind: "planet", radiusKm: 6371, massKg: 5.9722e24, densityGcm3: 5.514,
    gravityMs2: 9.807, escapeKmS: 11.186, rotationHours: 23.9345, axialTiltDeg: 23.439, tempK: [185, 331],
    color: "#6ea8d8", shader: "earth", source: `${SRC_NASA}. Orbit is the Earth–Moon barycenter (the Earth itself sits ~4,670 km off it). ${SRC_JPL}`,
    periodDays: 365.256,
    jpl: {
      a: 1.00000261, ad: 0.00000562, e: 0.01671123, ed: -0.00004392, I: -0.00001531, Id: -0.01294668,
      L: 100.46457166, Ld: 35999.37244981, w: 102.93768193, wd: 0.32327364, N: 0, Nd: 0,
    },
    description: "The only world we know with liquid water at the surface, a biosphere, and a radio-loud civilization. The baseline every other world is compared against.",
    discovery: "Home. The first photograph of Earth from the Moon's vicinity was Luna 3's far-side context and, famously, Apollo 8's Earthrise in 1968.",
    atmosphere: [
      { name: "Nitrogen", pct: 78.08, color: "#7eb0d4" },
      { name: "Oxygen", pct: 20.95, color: "#e07a5f" },
      { name: "Argon", pct: 0.93, color: "#c4b49a" },
      { name: "Other", pct: 0.04, color: "#8d8a84" },
    ],
    facts: [
      "Mean sea-level pressure is 1013 hPa. The Karman line, a common edge of space, is at 100 km.",
      "The magnetic field steers charged solar wind into the aurorae and keeps the atmosphere from being stripped.",
      "One sidereal day is 23 h 56 min. The 24-hour solar day includes the extra spin needed to face the Sun again.",
    ],
    missions: [
      { year: "1961–", name: "Human spaceflight", summary: "Vostok through Artemis. The ISS has been continuously crewed since November 2000." },
      { year: "1969", name: "Apollo 11", summary: "First crewed landing, Mare Tranquillitatis, 20 July 1969." },
    ],
  }),
  P({
    id: "mars", name: "Mars", kind: "planet", radiusKm: 3389.5, massKg: 6.4171e23, densityGcm3: 3.933,
    gravityMs2: 3.71, escapeKmS: 5.027, rotationHours: 24.6229, axialTiltDeg: 25.19, tempK: [130, 308],
    color: "#c46a45", shader: "mars", source: `${SRC_NASA}. ${SRC_JPL}`, periodDays: 686.98,
    jpl: {
      a: 1.52371034, ad: 0.00001847, e: 0.0933941, ed: 0.00007882, I: 1.84969142, Id: -0.00813131,
      L: -4.55343205, Ld: 19140.30268499, w: -23.94362959, wd: 0.44441088, N: 49.55953891, Nd: -0.29257343,
    },
    description: "A cold desert with the tallest volcano and one of the longest canyon systems in the solar system. Dust, ice, and a thin carbon-dioxide sky.",
    discovery: "Known since antiquity. Named for the Roman god of war.",
    atmosphere: [
      { name: "Carbon dioxide", pct: 95.1, color: "#d08a62" },
      { name: "Nitrogen", pct: 2.6, color: "#8fb4c8" },
      { name: "Argon", pct: 1.9, color: "#c4b49a" },
      { name: "Other", pct: 0.4, color: "#8d8a84" },
    ],
    facts: [
      "Olympus Mons rises about 22 km above the surrounding plains. Valles Marineris runs some 4,000 km.",
      "A Martian day — a sol — is 24 hours 37 minutes. Surface missions keep sol calendars.",
      "Polar caps are water ice plus a seasonal frosting of carbon-dioxide ice.",
    ],
    missions: [
      { year: "1976", name: "Viking 1 & 2", summary: "First successful landings. Searched for metabolic signs of life." },
      { year: "1997", name: "Pathfinder / Sojourner", summary: "First rover." },
      { year: "2004", name: "Spirit & Opportunity", summary: "MER rovers. Opportunity lasted nearly 15 years." },
      { year: "2012", name: "Curiosity", summary: "Gale Crater. Still assessing ancient habitability." },
      { year: "2021", name: "Perseverance & Ingenuity", summary: "Jezero Crater. First helicopter flights on another world." },
      { year: "2014–", name: "MAVEN, MOM, TGO, Hope, Tianwen-1", summary: "A fleet of orbiters from NASA, India, ESA, UAE, and China." },
    ],
  }),
  P({
    id: "jupiter", name: "Jupiter", kind: "planet", radiusKm: 69_911, massKg: 1.8982e27, densityGcm3: 1.326,
    gravityMs2: 24.79, escapeKmS: 59.5, rotationHours: 9.925, axialTiltDeg: 3.13, tempK: [165],
    color: "#d2b48a", shader: "jupiter", source: `${SRC_NASA}. Equatorial radius. ${SRC_JPL}`, periodDays: 4332.589,
    jpl: JUP,
    description: "More massive than everything else orbiting the Sun combined. A hydrogen world with no solid surface, banded by jet streams and the Great Red Spot.",
    discovery: "Known since antiquity. Galileo resolved the four large moons in January 1610.",
    atmosphere: H2HE,
    facts: [
      "The Great Red Spot is a storm wider than Earth, observed since at least 1831 and possibly 1665.",
      "Jupiter radiates more heat than it receives. The extra energy is leftover formation heat.",
      "A faint ring, discovered by Voyager 1, is made of dust kicked off small inner moons.",
    ],
    missions: [
      { year: "1973–79", name: "Pioneer 10/11 & Voyager 1/2", summary: "First flybys. Voyager found the rings, lightning, and active Io." },
      { year: "1995–2003", name: "Galileo", summary: "First orbiter. Dropped a probe into the atmosphere." },
      { year: "2016–", name: "Juno", summary: "Polar orbiter mapping gravity, magnetism, and the deep atmosphere." },
      { year: "2024–", name: "Europa Clipper", summary: "Launched October 2024, bound for dozens of Europa flybys in the 2030s." },
    ],
  }),
  P({
    id: "saturn", name: "Saturn", kind: "planet", radiusKm: 58_232, massKg: 5.6834e26, densityGcm3: 0.687,
    gravityMs2: 10.44, escapeKmS: 35.5, rotationHours: 10.656, axialTiltDeg: 26.73, tempK: [134],
    color: "#e6d2a8", shader: "saturn", source: `${SRC_NASA}. Equatorial radius. ${SRC_JPL}`, periodDays: 10759.22,
    rings: { innerRp: 1.24, outerRp: 2.27, color: "#e5d2ae" },
    jpl: {
      a: 9.53667594, ad: -0.0012506, e: 0.05386179, ed: -0.00047722, I: 2.48599187, Id: 0.00193609,
      L: 49.95424423, Ld: 1222.49362201, w: 92.59887831, wd: -0.41897216, N: 113.66242448, Nd: -0.28867794,
    },
    description: "The least dense planet — it would float, if you had a bathtub big enough. The rings are a few tens of meters thick and thousands of kilometers wide.",
    discovery: "Known since antiquity. Christiaan Huygens correctly described the rings in 1655, after Galileo's confusion.",
    atmosphere: [
      { name: "Hydrogen", pct: 96.3, color: "#e6d7b8" },
      { name: "Helium", pct: 3.3, color: "#8eb4d4" },
      { name: "Other", pct: 0.4, color: "#c4a574" },
    ],
    facts: [
      "The main rings span roughly 7,000 to 80,000 km from the cloud tops, yet are only about 10–30 m thick in places.",
      "The Cassini Division is a real gap, cleared by a resonance with the moon Mimas.",
      "Saturn's north pole carries a persistent hexagon of jet-stream clouds, about 30,000 km across.",
    ],
    missions: [
      { year: "1979–81", name: "Pioneer 11 & Voyagers", summary: "Flybys. Voyager 1's parting frame is the Pale Blue Dot." },
      { year: "2004–17", name: "Cassini–Huygens", summary: "Thirteen years in orbit. Huygens landed on Titan on 14 January 2005." },
    ],
  }),
  P({
    id: "uranus", name: "Uranus", kind: "planet", radiusKm: 25_362, massKg: 8.681e25, densityGcm3: 1.27,
    gravityMs2: 8.87, escapeKmS: 21.3, rotationHours: 17.24, axialTiltDeg: 97.77, tempK: [76],
    color: "#b7e6e0", shader: "uranus", source: `${SRC_NASA}. Obliquity 97.8°; the spin is about that IAU pole. ${SRC_JPL}`,
    periodDays: 30_685.4,
    rings: { innerRp: 1.6, outerRp: 2.0, color: "#9bb8b8" },
    jpl: {
      a: 19.18916464, ad: -0.00196176, e: 0.04725744, ed: -0.00004397, I: 0.77263783, Id: -0.00242939,
      L: 313.23810451, Ld: 428.48202785, w: 170.9542763, wd: 0.40805281, N: 74.01692503, Nd: 0.04240589,
    },
    description: "An ice giant knocked onto its side. It rolls around the Sun with its poles taking turns pointing at the light for decades.",
    discovery: "William Herschel, 13 March 1781, from Bath. The first planet found with a telescope.",
    atmosphere: [
      { name: "Hydrogen", pct: 82.5, color: "#cfe7e4" },
      { name: "Helium", pct: 15.2, color: "#8eb4d4" },
      { name: "Methane", pct: 2.3, color: "#3fbfa0" },
    ],
    facts: [
      "Methane in the air absorbs red light, which is why the planet looks cyan.",
      "A season at one pole lasts about 21 Earth years of continuous day, then 21 of night.",
      "Only Voyager 2 has been there, on 24 January 1986.",
    ],
    missions: [
      { year: "1986", name: "Voyager 2", summary: "The only visit. Found 10 new moons and two new rings during the flyby." },
    ],
  }),
  P({
    id: "neptune", name: "Neptune", kind: "planet", radiusKm: 24_622, massKg: 1.02413e26, densityGcm3: 1.638,
    gravityMs2: 11.15, escapeKmS: 23.5, rotationHours: 16.11, axialTiltDeg: 28.32, tempK: [72],
    color: "#4f78e0", shader: "neptune", source: `${SRC_NASA}. ${SRC_JPL}`, periodDays: 60_189,
    jpl: {
      a: 30.06992276, ad: 0.00026291, e: 0.00859048, ed: 0.00005105, I: 1.77004347, Id: 0.00035372,
      L: -55.12002969, Ld: 218.45945325, w: 44.96476227, wd: -0.32241464, N: 131.78422574, Nd: -0.00508664,
    },
    description: "The windiest planet. Storms here have been clocked near 2,000 km/h. Predicted with a pen before anyone saw it in a telescope.",
    discovery: "Johann Galle, 23 September 1846, from calculations by Urbain Le Verrier. John Couch Adams had predicted it independently.",
    atmosphere: [
      { name: "Hydrogen", pct: 80, color: "#9db7ef" },
      { name: "Helium", pct: 19, color: "#8eb4d4" },
      { name: "Methane", pct: 1, color: "#3d6fe0" },
    ],
    facts: [
      "Neptune was the first planet found by mathematics rather than by accident.",
      "Triton, its largest moon, orbits backwards — almost certainly a captured Kuiper Belt object.",
      "Voyager 2's 1989 flyby is still the only close look. The Great Dark Spot it saw has since vanished.",
    ],
    missions: [
      { year: "1989", name: "Voyager 2", summary: "Flew 4,950 km above the cloud tops on 25 August 1989, then on to interstellar space." },
    ],
  }),
];

function moon(
  id: string,
  name: string,
  parentId: string,
  radiusKm: number,
  aKm: number,
  periodDays: number,
  iDeg: number,
  color: string,
  shader: ShaderKind,
  extra: Partial<BodyDef> = {},
): BodyDef {
  return P({
    id, name, kind: "moon", radiusKm, massKg: extra.massKg ?? null,
    densityGcm3: extra.densityGcm3 ?? null, gravityMs2: extra.gravityMs2 ?? null, escapeKmS: extra.escapeKmS ?? null,
    rotationHours: extra.rotationHours ?? (extra.locked === false ? null : periodDays * 24),
    axialTiltDeg: extra.axialTiltDeg ?? 0, tempK: extra.tempK ?? [],
    color, shader, source: extra.source ?? SRC_MOON, approximate: extra.approximate ?? true,
    description: extra.description ?? `${name} orbits ${parentId}.`,
    discovery: extra.discovery ?? "See source.",
    facts: extra.facts ?? [],
    missions: extra.missions ?? [],
    atmosphere: extra.atmosphere,
    visualBias: extra.visualBias,
    plume: extra.plume,
    locked: extra.locked !== false,
    moon: {
      parentId, aKm, periodDays, iDeg,
      phaseDeg: extra.moon?.phaseDeg ?? phaseFromId(id),
      retrograde: extra.moon?.retrograde,
    },
  });
}

function phaseFromId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return (h >>> 0) % 360;
}

bodies.push(
  moon("moon", "Moon", "earth", 1737.4, 384_400, 27.3217, 5.145, "#d9d3c7", "rock", {
    massKg: 7.342e22, densityGcm3: 3.344, gravityMs2: 1.62, escapeKmS: 2.38, axialTiltDeg: 6.68, tempK: [100, 390],
    approximate: false, source: `${SRC_NASA} / lunar fact sheet. Phase is still schematic in this sim.`,
    description: "Earth's companion, tidally locked so the same face points here. The far side is not the dark side — it gets just as much sunlight.",
    discovery: "Known since prehistory. The far side was first photographed by Luna 3 in 1959.",
    facts: [
      "Mean distance 384,400 km. Light-travel time from Earth is about 1.3 seconds.",
      "The crust on the near side is thinner, which is why the dark maria face us.",
      "It recedes about 3.8 cm per year, measured by laser retroreflectors left by Apollo.",
    ],
    missions: [
      { year: "1969–72", name: "Apollo 11–17", summary: "Six landings, 382 kg of samples." },
      { year: "2019–", name: "Chang'e, Chandrayaan, Artemis", summary: "Far-side landing (Chang'e 4), south-pole search for ice, and the return of crews." },
    ],
  }),
  moon("phobos", "Phobos", "mars", 11.27, 9376, 0.3189, 1.09, "#9a9088", "rock", {
    description: "A potato-shaped moon skimming only 6,000 km above Mars. It rises in the west and sets in the east, several times a sol.",
    discovery: "Asaph Hall, 18 August 1877, at the US Naval Observatory.",
    facts: ["Phobos is inside Mars's synchronous orbit and is slowly spiraling inward.", "Stickney crater is nearly half as wide as the moon itself."],
    tempK: [170, 300], gravityMs2: 0.0057, approximate: true,
  }),
  moon("deimos", "Deimos", "mars", 6.2, 23_463, 1.263, 0.93, "#a79b90", "rock", {
    description: "The outer, smaller Martian moon. Smoother than Phobos, blanketed in regolith that softens its craters.",
    discovery: "Asaph Hall, 12 August 1877.",
    facts: ["A day on Deimos is about 30 hours.", "From Mars it looks star-like — only a couple of arcminutes across."],
    gravityMs2: 0.003, approximate: true,
  }),
  moon("io", "Io", "jupiter", 1821.6, 421_700, 1.7691, 0.05, "#e6d15a", "io", {
    massKg: 8.932e22, densityGcm3: 3.528, gravityMs2: 1.796, escapeKmS: 2.558, tempK: [90, 130],
    description: "The most volcanic body in the solar system. Jupiter's tides knead its interior, and sulfur paints the surface yellow, red, and black.",
    discovery: "Galileo Galilei, 8 January 1610. Independently by Simon Marius.",
    facts: ["Hundreds of active volcanoes. Plumes can rise 500 km.", "A lap around Jupiter takes 1.77 days — locked 1:1 with its spin."],
    missions: [{ year: "1979–", name: "Voyager, Galileo, Juno", summary: "Voyager discovered the volcanism. Juno's extended mission has made close flybys." }],
  }),
  moon("europa", "Europa", "jupiter", 1560.8, 671_100, 3.5512, 0.47, "#d5ddd8", "europa", {
    massKg: 4.8e22, densityGcm3: 3.013, gravityMs2: 1.314, escapeKmS: 2.025, tempK: [50, 125],
    description: "An ice shell over a global salt ocean. The ocean may hold more water than all of Earth's seas.",
    discovery: "Galileo Galilei, 1610.",
    facts: ["The ice shell is estimated at 15–25 km over an ocean tens of kilometers deep.", "Lineae — the reddish cracks — are where the shell has pulled apart."],
    missions: [{ year: "2030s", name: "Europa Clipper", summary: "Dozens of flybys, launched 2024, to test whether Europa is habitable." }],
  }),
  moon("ganymede", "Ganymede", "jupiter", 2634.1, 1_070_400, 7.1546, 0.2, "#b7aea4", "ganymede", {
    massKg: 1.482e23, densityGcm3: 1.936, gravityMs2: 1.428, escapeKmS: 2.741, tempK: [70, 152],
    description: "The largest moon in the solar system, bigger than Mercury, and the only moon with its own magnetic field.",
    discovery: "Galileo Galilei, 1610.",
    facts: ["A subsurface ocean is sandwiched between ice layers.", "Grooved terrain looks like it was pulled and restacked."],
  }),
  moon("callisto", "Callisto", "jupiter", 2410.3, 1_882_700, 16.689, 0.192, "#8d847c", "callisto", {
    massKg: 1.076e23, densityGcm3: 1.834, gravityMs2: 1.235, escapeKmS: 2.44, tempK: [80, 165],
    description: "The most heavily cratered large moon, and the outermost Galilean. Its surface has been quiet for billions of years.",
    discovery: "Galileo Galilei, 1610.",
    facts: ["Valhalla is a multi-ring impact about 3,800 km across.", "A subsurface ocean is likely, buried deeper than Europa's."],
  }),
  moon("amalthea", "Amalthea", "jupiter", 83.5, 181_366, 0.4982, 0.374, "#c45a48", "rock", {
    description: "A small, red, irregular inner moon. It sheds the dust that feeds Jupiter's faint rings.",
    discovery: "Edward Emerson Barnard, 9 September 1892 — the last moon found by eye.",
    facts: ["Mean radius about 84 km. It is noticeably elongated.", "Io's volcanoes and Amalthea's dust share the inner Jovian environment."],
    visualBias: 1.35,
  }),
  moon("mimas", "Mimas", "saturn", 198.2, 185_520, 0.942, 1.57, "#d9d4cc", "ice", {
    description: "A small ice moon dominated by Herschel crater, 130 km wide — the impact nearly broke it.",
    discovery: "William Herschel, 1789.",
    facts: ["Herschel crater makes Mimas look like a famous fictional battlestation. The resemblance is coincidence.", "Its resonance with ring particles clears the Cassini Division."],
    gravityMs2: 0.064, approximate: true,
  }),
  moon("enceladus", "Enceladus", "saturn", 252.1, 238_020, 1.3702, 0.009, "#f4f7f8", "enceladus", {
    massKg: 1.08e20, densityGcm3: 1.609, gravityMs2: 0.113, escapeKmS: 0.239, tempK: [75],
    plume: true,
    description: "A bright ice moon that sprays its ocean into space. Cassini flew through the plume and tasted salt, silica, and molecular hydrogen.",
    discovery: "William Herschel, 1789.",
    facts: ["The south-polar tiger stripes are warmer than the rest of the surface and source the plume.", "The plume feeds Saturn's E ring."],
    missions: [{ year: "2005–15", name: "Cassini", summary: "Discovered the plume and sampled it on multiple flybys." }],
  }),
  moon("tethys", "Tethys", "saturn", 531.1, 294_619, 1.8878, 1.12, "#e7e4de", "ice", {
    description: "An ice moon with Odysseus, a crater 400 km across, and Ithaca Chasma, a canyon that runs three-quarters of the way around.",
    discovery: "Giovanni Cassini, 1684.",
    facts: ["Density near 0.97 g/cm³ — almost pure water ice.", "Two Trojan moons, Telesto and Calypso, share its orbit."],
    gravityMs2: 0.146, approximate: true,
  }),
  moon("dione", "Dione", "saturn", 561.4, 377_396, 2.7369, 0.019, "#ddd6cc", "ice", {
    description: "Wispy fractures trace across a trailing hemisphere of ice cliffs. A subsurface ocean is possible.",
    discovery: "Giovanni Cassini, 1684.",
    facts: ["Helene and Polydeuces share Dione's orbit as Trojans.", "The wisps are bright ice exposed on fault faces."],
    gravityMs2: 0.232, massKg: 1.095e21, approximate: true,
  }),
  moon("rhea", "Rhea", "saturn", 763.8, 527_108, 4.5182, 0.345, "#d4cdc4", "ice", {
    massKg: 2.307e21, densityGcm3: 1.236, gravityMs2: 0.264, escapeKmS: 0.635, tempK: [53, 99],
    description: "Saturn's second-largest moon, a cratered ice ball. Cassini hinted at a tenuous oxygen–carbon-dioxide exosphere.",
    discovery: "Giovanni Cassini, 1672.",
    facts: ["No confirmed ring. A suspected debris disk was later ruled out.", "The surface is ancient and saturated with craters."],
  }),
  moon("titan", "Titan", "saturn", 2574.7, 1_221_870, 15.945, 0.349, "#e0a15a", "titan", {
    massKg: 1.3452e23, densityGcm3: 1.88, gravityMs2: 1.352, escapeKmS: 2.639, tempK: [94],
    description: "The only moon with a thick atmosphere and the only world besides Earth with stable liquid on the surface — methane and ethane, not water.",
    discovery: "Christiaan Huygens, 25 March 1655.",
    atmosphere: [
      { name: "Nitrogen", pct: 95.0, color: "#e0b07a" },
      { name: "Methane", pct: 4.9, color: "#f0d7a0" },
      { name: "Other", pct: 0.1, color: "#b8a48c" },
    ],
    facts: ["Surface pressure is 1.5 times Earth's. You would not need a pressure suit, only an oxygen supply and a coat rated for 94 K.", "Lakes cluster near the north pole. Ontario Lacus sits in the south.", "Huygens landed on a pebble-strewn floodplain on 14 January 2005."],
    missions: [{ year: "2005", name: "Huygens", summary: "The only landing in the outer solar system." }],
  }),
  moon("iapetus", "Iapetus", "saturn", 734.5, 3_560_820, 79.3215, 15.47, "#c8b8a4", "rock", {
    massKg: 1.806e21, densityGcm3: 1.089, gravityMs2: 0.223, escapeKmS: 0.573, tempK: [90, 130],
    description: "Two-toned: a leading face as dark as charcoal and a trailing face as bright as dirty snow. An equatorial ridge makes it look walnut-shaped.",
    discovery: "Giovanni Cassini, 1671. He could see it on one side of Saturn and not the other — the dark side defeated his telescope.",
    facts: ["The dark material, Cassini Regio, is only meters thick and likely swept up from Phoebe's dust ring.", "The ridge rises up to 20 km and runs 1,300 km along the equator."],
  }),
  moon("miranda", "Miranda", "uranus", 235.8, 129_390, 1.4135, 4.34, "#cfc8c0", "ice", {
    description: "A small moon that looks like it was taken apart and put back wrong. Verona Rupes may be the tallest cliff in the solar system, about 20 km.",
    discovery: "Gerard Kuiper, 1948.",
    facts: ["Coronae — oval racetrack terrains — are unique to Miranda.", "Voyager 2 saw only the southern hemisphere, in sunlight."],
    approximate: true, gravityMs2: 0.079,
  }),
  moon("ariel", "Ariel", "uranus", 578.9, 191_020, 2.52, 0.26, "#d5d0c8", "ice", {
    description: "The brightest Uranian moon, cut by long canyons and patched with flows that may be icy cryovolcanism.",
    discovery: "William Lassell, 1851.",
    facts: ["Canyons are hundreds of kilometers long and several kilometers deep."],
    gravityMs2: 0.269, approximate: true,
  }),
  moon("umbriel", "Umbriel", "uranus", 584.7, 266_000, 4.144, 0.128, "#8a8682", "rock", {
    description: "Darker than Ariel and more uniformly cratered. A bright ring, Wunda, marks one pole like a frosted eye.",
    discovery: "William Lassell, 1851.",
    facts: ["Albedo is only about 0.26 — dark for an icy moon."],
    approximate: true,
  }),
  moon("titania", "Titania", "uranus", 788.9, 435_910, 8.706, 0.079, "#c9c2b8", "ice", {
    massKg: 3.4e21, densityGcm3: 1.71, gravityMs2: 0.367, escapeKmS: 0.76, tempK: [70, 89],
    description: "Uranus's largest moon. Fault canyons and a few large basins cut an otherwise cratered ice surface.",
    discovery: "William Herschel, 1787.",
    facts: ["Messina Chasma runs nearly 1,500 km.", "A subsurface ocean is possible but unconfirmed."],
    approximate: true,
  }),
  moon("oberon", "Oberon", "uranus", 761.4, 583_520, 13.463, 0.068, "#b7b0a6", "rock", {
    massKg: 3.076e21, densityGcm3: 1.63, gravityMs2: 0.346, escapeKmS: 0.73, tempK: [70, 80],
    description: "The outermost large Uranian moon, dark and cratered, with a few bright-floored basins and a mountain that may be a central peak.",
    discovery: "William Herschel, 1787.",
    facts: ["Some crater floors are dark patches — possible erupted material."],
    approximate: true,
  }),
  moon("triton", "Triton", "neptune", 1353.4, 354_759, 5.8769, 156.9, "#d5ddd8", "triton", {
    massKg: 2.14e22, densityGcm3: 2.061, gravityMs2: 0.779, escapeKmS: 1.455, tempK: [38],
    description: "Neptune's largest moon, orbiting backwards. Voyager saw active geysers of nitrogen on a surface colder than Pluto.",
    discovery: "William Lassell, 10 October 1846 — 17 days after Neptune itself.",
    facts: ["Retrograde, inclined orbit: Triton is a captured Kuiper Belt object.", "It is spiraling inward and will eventually be torn into a ring.", "The surface is mostly nitrogen ice over a water-ice crust, with a likely subsurface ocean."],
    moon: { parentId: "neptune", aKm: 354_759, periodDays: 5.8769, iDeg: 156.9, phaseDeg: 40, retrograde: true },
    missions: [{ year: "1989", name: "Voyager 2", summary: "The only visit. Imaged about 40% of the surface and caught the plumes." }],
  }),
  moon("nereid", "Nereid", "neptune", 170, 5_513_400, 360.14, 7.23, "#b7b2aa", "rock", {
    description: "A distant, highly eccentric moon. Its distance from Neptune swings from about 1.4 million to 9.6 million km.",
    discovery: "Gerard Kuiper, 1949.",
    facts: ["Eccentricity is about 0.75 — this sim draws a circular path at the semi-major axis and flags it as approximate.", "Voyager 2 saw it only as a distant, unresolved body."],
    approximate: true, visualBias: 1.4,
    source: "NASA satellite fact sheet. Orbit drawn as a circle at the semi-major axis; the real eccentricity is ~0.75.",
  }),
  moon("charon", "Charon", "pluto", 606, 19_591, 6.3872, 0.08, "#c5bfb6", "ice", {
    massKg: 1.586e21, densityGcm3: 1.702, gravityMs2: 0.288, escapeKmS: 0.59, tempK: [53],
    description: "So large relative to Pluto that the two orbit a point in space between them. The system is a double world.",
    discovery: "James Christy, 22 June 1978, on plates taken at the US Naval Observatory.",
    facts: ["The barycenter lies outside Pluto.", "A dark red polar cap, Mordor Macula, is stained by molecules that escaped Pluto's atmosphere."],
    missions: [{ year: "2015", name: "New Horizons", summary: "Flew the system on 14 July 2015." }],
  }),
  moon("nix", "Nix", "pluto", 20, 48_694, 24.85, 0.13, "#e6e0d6", "ice", {
    description: "A small, elongated, tumbling moon of Pluto. New Horizons resolved it as a jelly-bean of ice.",
    discovery: "Hubble Space Telescope, 2005. Named for the mother of Charon in Greek myth (a creative spelling of Nyx).",
    facts: ["Roughly 50 × 35 × 33 km. The 20 km figure is a volume-equivalent scale, approximate.", "It tumbles rather than rotating smoothly."],
    visualBias: 1.6, approximate: true, locked: false,
  }),
  moon("hydra", "Hydra", "pluto", 20, 64_738, 38.2, 0.24, "#ddd6cc", "ice", {
    description: "Pluto's outermost small moon, about 65 × 45 × 25 km, also tumbling.",
    discovery: "Hubble Space Telescope, 2005.",
    facts: ["Orbits just outside Nix, in the same plane as Charon.", "Like Nix, it is not tidally locked."],
    visualBias: 1.6, approximate: true, locked: false,
  }),
  moon("dysnomia", "Dysnomia", "eris", 350, 37_273, 15.786, 0, "#c8c2ba", "ice", {
    description: "Eris's only known moon. Its orbit is what let astronomers weigh Eris — and find it more massive than Pluto.",
    discovery: "Mike Brown and the Keck adaptive-optics team, 2005. Named for the daughter of Eris.",
    facts: ["Radius is poorly known; 350 km is a rough upper-end estimate and is flagged approximate.", "The orbit is nearly circular, about 15.8 days."],
    approximate: true, visualBias: 1.2,
    source: "Published orbital period and distance; radius is uncertain and marked approximate.",
  }),
);

function dwarf(
  id: string, name: string, radiusKm: number, a: number, e: number, iDeg: number, node: number, om: number,
  periodDays: number, epoch: number, color: string, shader: ShaderKind, extra: Partial<BodyDef>,
): BodyDef {
  return P({
    id, name, kind: "dwarf", radiusKm, color, shader,
    massKg: extra.massKg ?? null, densityGcm3: extra.densityGcm3 ?? null, gravityMs2: extra.gravityMs2 ?? null,
    escapeKmS: extra.escapeKmS ?? null, rotationHours: extra.rotationHours ?? null, axialTiltDeg: extra.axialTiltDeg ?? null,
    tempK: extra.tempK ?? [], description: extra.description ?? "", discovery: extra.discovery ?? "",
    facts: extra.facts ?? [], missions: extra.missions ?? [], atmosphere: extra.atmosphere,
    approximate: extra.approximate ?? true, source: extra.source ?? "NASA / JPL small-body and dwarf-planet fact sheets. Angles rounded; flagged approximate.",
    visualBias: extra.visualBias, periodDays,
    simple: { epoch, a, e, iDeg, omDeg: om, nodeDeg: node, Mdeg: 0, periodDays },
  });
}

bodies.push(
  dwarf("ceres", "Ceres", 469.7, 2.769, 0.076, 10.59, 80.3, 73.6, 1681.6, J2000, "#c8c2b4", "ceres", {
    massKg: 9.3835e20, densityGcm3: 2.162, gravityMs2: 0.28, escapeKmS: 0.51, rotationHours: 9.074, axialTiltDeg: 4, tempK: [168, 235],
    description: "The largest body in the asteroid belt and the only dwarf planet inside Neptune. Dawn found bright salt deposits in Occator crater — brine from a deep reservoir.",
    discovery: "Giuseppe Piazzi, 1 January 1801. Briefly classed as a planet.",
    facts: ["It holds about a third of the mass of the whole asteroid belt.", "Ahuna Mons is a steep-sided cryovolcanic dome."],
    missions: [{ year: "2015–18", name: "Dawn", summary: "Orbited Vesta, then Ceres. First spacecraft to orbit two extraterrestrial bodies." }],
    approximate: true,
  }),
  dwarf("pluto", "Pluto", 1188.3, 39.482, 0.2488, 17.16, 110.3, 113.8, 90_560, 2_447_774.5, "#e4d5c4", "pluto", {
    massKg: 1.303e22, densityGcm3: 1.854, gravityMs2: 0.62, escapeKmS: 1.21, rotationHours: 153.3, axialTiltDeg: 122.5, tempK: [33, 55],
    description: "A Kuiper Belt world with a heart-shaped glacier of nitrogen ice, a hazy blue sky, and five moons. Reclassified as a dwarf planet in 2006; the geology did not notice.",
    discovery: "Clyde Tombaugh, 18 February 1930, at Lowell Observatory.",
    atmosphere: [
      { name: "Nitrogen", pct: 99, color: "#e6d7c8" },
      { name: "Methane & CO", pct: 1, color: "#c4a882" },
    ],
    facts: [
      "Tombaugh Regio, the 'heart', is a basin of convecting nitrogen ice.",
      "Perihelion was 5 September 1989. This orbit is integrated from that date with two-body elements, so it is approximate.",
      "Pluto and Charon are mutually tidally locked.",
    ],
    missions: [{ year: "2015", name: "New Horizons", summary: "Flew 12,500 km above the surface on 14 July 2015." }],
    source: "NASA Pluto fact sheet. Two-body elements anchored at the 1989 perihelion; angles rounded.",
  }),
  dwarf("haumea", "Haumea", 780, 43.13, 0.191, 28.19, 122.1, 239.1, 103_410, J2000, "#e7e4dc", "haumea", {
    massKg: 4.006e21, densityGcm3: 2.6, gravityMs2: 0.44, rotationHours: 3.915, tempK: [50],
    description: "A fast-spinning ellipsoid, stretched by a 3.9-hour day. It has two moons and a ring, and a collisional family of icy fragments.",
    discovery: "Announced 2005. Credit is shared, contentiously, between the Ortiz team and Brown / Palomar.",
    facts: ["The shape is about 2,100 × 1,700 × 1,100 km. The mesh is stretched to suggest that, not a measured model.", "Rings were found by stellar occultation in 2017."],
    approximate: true, visualBias: 1.05,
  }),
  dwarf("makemake", "Makemake", 715, 45.43, 0.155, 29.0, 79.4, 296.8, 111_690, J2000, "#e8d7c0", "pluto", {
    massKg: 3.1e21, densityGcm3: 2.1, gravityMs2: 0.5, rotationHours: 22.83, tempK: [30, 40],
    description: "A bright Kuiper Belt dwarf, red with methane ice. It has one known small moon, nicknamed MK2.",
    discovery: "Mike Brown, Chad Trujillo, and David Rabinowitz, 31 March 2005.",
    facts: ["No detectable atmosphere in the 2011 occultation — any air had frozen onto the surface.", "Named for the creator god of Rapa Nui."],
    approximate: true,
    source: "NASA fact sheet. Orbital angles rounded and flagged approximate. Shader reuses the icy-dwarf look.",
  }),
  dwarf("eris", "Eris", 1163, 67.86, 0.436, 44.04, 35.95, 151.6, 203_830, J2000, "#e8e4dc", "ice", {
    massKg: 1.66e22, densityGcm3: 2.43, gravityMs2: 0.82, escapeKmS: 1.38, rotationHours: 25.9, tempK: [30, 56],
    description: "More massive than Pluto, on a tilted loop that carries it from 38 to 97 AU. Finding Eris forced the argument that became the 2006 planet definition.",
    discovery: "Mike Brown, Chad Trujillo, and David Rabinowitz, 5 January 2005, from images taken in 2003.",
    facts: ["At aphelion it is the most distant known dwarf of this size.", "Named for the Greek goddess of discord, which was the point."],
    approximate: true,
    source: "NASA / JPL. Semi-major axis, eccentricity, and inclination are published; node and argument are rounded.",
  }),
);

function asteroid(
  id: string, name: string, radiusKm: number, a: number, e: number, iDeg: number, periodDays: number, color: string, extra: Partial<BodyDef>,
): BodyDef {
  return P({
    id, name, kind: "asteroid", radiusKm, color, shader: "rock",
    massKg: extra.massKg ?? null, densityGcm3: extra.densityGcm3 ?? null, gravityMs2: extra.gravityMs2 ?? null,
    escapeKmS: extra.escapeKmS ?? null, rotationHours: extra.rotationHours ?? null, axialTiltDeg: extra.axialTiltDeg ?? null,
    tempK: extra.tempK ?? [], description: extra.description ?? "", discovery: extra.discovery ?? "",
    facts: extra.facts ?? [], missions: extra.missions ?? [], approximate: true,
    source: extra.source ?? "NASA/JPL SBDB, elements rounded. Treated as two-body; flagged approximate.",
    visualBias: extra.visualBias ?? 1.8, periodDays,
    simple: {
      epoch: J2000, a, e, iDeg, omDeg: extra.simple?.omDeg ?? 40, nodeDeg: extra.simple?.nodeDeg ?? 80,
      Mdeg: extra.simple?.Mdeg ?? phaseFromId(id) * 0.5, periodDays,
    },
  });
}

bodies.push(
  asteroid("vesta", "Vesta", 262.7, 2.362, 0.089, 7.14, 1325, "#e6e0d4", {
    massKg: 2.59e20, densityGcm3: 3.456, gravityMs2: 0.25, rotationHours: 5.342, tempK: [85, 255],
    description: "The brightest asteroid and the only one you can sometimes see with the naked eye. A differentiated world with a metal core and a huge south-polar basin, Rheasilvia.",
    discovery: "Heinrich Olbers, 29 March 1807.",
    facts: ["Rheasilvia is 500 km wide on a body 525 km across.", "HED meteorites on Earth are pieces of Vesta."],
    missions: [{ year: "2011–12", name: "Dawn", summary: "Orbited for 14 months, then departed for Ceres." }],
  }),
  asteroid("pallas", "Pallas", 256, 2.772, 0.23, 34.8, 1686, "#cfc8be", {
    description: "The third-largest asteroid, on an unusually tilted orbit. Hubble shows a battered, roundish body.",
    discovery: "Heinrich Olbers, 28 March 1802 — the second asteroid found.",
    facts: ["Inclination is about 35°, steep for a large belt object.", "No spacecraft has visited."],
  }),
  asteroid("hygiea", "Hygiea", 217, 3.142, 0.112, 3.84, 2031, "#d5d0c8", {
    description: "The fourth-largest belt body, nearly spherical, and a candidate dwarf planet that has not been officially classified as one.",
    discovery: "Annibale de Gasparis, 12 April 1849.",
    facts: ["It is the largest member of its own collisional family.", "SPHERE imaging in 2019 showed it is rounder than expected."],
  }),
  asteroid("eros", "Eros", 8.42, 1.458, 0.223, 10.83, 643, "#c2b6a4", {
    massKg: 6.69e15, densityGcm3: 2.67, gravityMs2: 0.0059, rotationHours: 5.27, tempK: [170, 370],
    description: "A stony near-Earth asteroid shaped like a peanut. NEAR Shoemaker landed on it — softly, and not entirely on purpose — in 2001.",
    discovery: "Gustav Witt and Auguste Charlois, independently, 13 August 1898.",
    facts: ["About 34 × 11 × 11 km.", "The landing on 12 February 2001 was the first on an asteroid."],
    missions: [{ year: "2000–01", name: "NEAR Shoemaker", summary: "Orbited, then landed, and kept transmitting from the surface." }],
    visualBias: 2.4,
  }),
  asteroid("bennu", "Bennu", 0.245, 1.1264, 0.2037, 6.03, 436.6, "#6e6a66", {
    description: "A rubble-pile near-Earth asteroid. OSIRIS-REx grabbed a sample in 2020 and delivered it to Utah in 2023. There is a small chance it hits Earth in the late 2100s.",
    discovery: "LINEAR survey, 11 September 1999. Named for the Egyptian heron god.",
    facts: ["Mean radius about 245 m.", "The sample includes carbon and water-bearing minerals."],
    missions: [{ year: "2018–23", name: "OSIRIS-REx", summary: "Touch-and-go sample collection on 20 October 2020. Return 24 September 2023." }],
    visualBias: 3.2,
    source: "NASA OSIRIS-REx / JPL SBDB. Elements rounded.",
  }),
  asteroid("ryugu", "Ryugu", 0.448, 1.19, 0.19, 5.88, 474, "#5c5956", {
    description: "A dark, spinning-top rubble pile. Hayabusa2 sampled it twice, blasted a crater, and returned the material in 2020.",
    discovery: "LINEAR, 10 May 1999.",
    facts: ["About 1 km across, with an equatorial ridge.", "The returned grains are among the most primitive rocks ever handled."],
    missions: [{ year: "2018–20", name: "Hayabusa2", summary: "Two samples, one from a subsurface crater, returned 5 December 2020." }],
    visualBias: 3,
    source: "JAXA Hayabusa2 / JPL SBDB. Elements rounded.",
  }),
);

function comet(
  id: string, name: string, radiusKm: number, a: number, e: number, iDeg: number, node: number, om: number,
  periodDays: number, epoch: number, extra: Partial<BodyDef>,
): BodyDef {
  return P({
    id, name, kind: "comet", radiusKm, color: "#d7e4ea", shader: "ice",
    massKg: null, densityGcm3: extra.densityGcm3 ?? 0.5, gravityMs2: null, escapeKmS: null,
    rotationHours: extra.rotationHours ?? null, axialTiltDeg: null, tempK: extra.tempK ?? [],
    description: extra.description ?? "", discovery: extra.discovery ?? "", facts: extra.facts ?? [],
    missions: extra.missions ?? [], approximate: true, visualBias: extra.visualBias ?? 2.5,
    source: extra.source ?? "Published period, eccentricity, and inclination. Two-body orbit anchored at a perihelion; flagged approximate.",
    periodDays,
    simple: { epoch, a, e: Math.min(e, 0.997), iDeg, omDeg: om, nodeDeg: node, Mdeg: 0, periodDays },
  });
}

bodies.push(
  comet("halley", "Halley's Comet", 5.5, 17.834, 0.9671, 162.26, 58.42, 111.33, 27_510, dateJd(1986, 2, 9), {
    rotationHours: 52.8, tempK: [180, 300],
    description: "The most famous comet. A 15 × 8 km nucleus on a backwards orbit that returns about every 76 years. Last perihelion: 9 February 1986. Next: 28 July 2061.",
    discovery: "Edmond Halley predicted the return. The 1066 apparition is on the Bayeux Tapestry; recorded returns go back to 240 BCE.",
    facts: ["Eccentricity is about 0.967. The Kepler solver here is built for that.", "Giotto flew 596 km from the nucleus on 13 March 1986.", "The Eta Aquariid and Orionid meteors are its dust."],
    missions: [{ year: "1986", name: "Giotto", summary: "ESA flyby. First close images of a comet nucleus." }],
    source: "NASA/JPL. Anchored at the 9 February 1986 perihelion. Angles rounded.",
  }),
  comet("hale-bopp", "Hale–Bopp", 30, 185, 0.995, 89.4, 282.5, 130.6, 924_000, dateJd(1997, 4, 1), {
    description: "The great comet of 1997, visible to the naked eye for 18 months. A huge nucleus, perhaps 30–40 km, on a steeply inclined orbit.",
    discovery: "Alan Hale and Thomas Bopp, independently, 23 July 1995.",
    facts: ["Perihelion was 1 April 1997 at 0.91 AU.", "It will not be back for about 2,500 years. This two-body sketch does not include planetary kicks."],
    source: "Published q, e, i and the 1997 perihelion. Semi-major axis derived from q and e; flagged approximate.",
  }),
  comet("67p", "67P/Churyumov–Gerasimenko", 2, 3.463, 0.641, 7.04, 50.1, 12.8, 2355, dateJd(2015, 8, 13), {
    description: "A rubber-duck of two lobes. Rosetta orbited it for two years and set Philae on the surface — the first soft landing on a comet.",
    discovery: "Klim Churyumov and Svetlana Gerasimenko, 1969.",
    facts: ["The lobes are about 4.1 × 3.3 × 1.8 km and 2.6 × 2.3 × 1.8 km.", "Philae landed 12 November 2014, bounced, and settled in shadow."],
    missions: [{ year: "2014–16", name: "Rosetta / Philae", summary: "ESA. Orbiter escorted 67P through perihelion." }],
    visualBias: 2.8,
  }),
  comet("tempel1", "Tempel 1", 3, 3.12, 0.51, 10.47, 68.9, 178.9, 2038, dateJd(2016, 8, 2), {
    description: "A Jupiter-family comet, and the target of Deep Impact, which hit it with a copper slug in 2005 to see what the interior was made of.",
    discovery: "Wilhelm Tempel, 3 April 1867.",
    facts: ["The impact on 4 July 2005 excavated water ice and dust from beneath a dry crust.", "Stardust flew by the same nucleus in 2011."],
    missions: [
      { year: "2005", name: "Deep Impact", summary: "Impactor plus flyby." },
      { year: "2011", name: "Stardust-NExT", summary: "Revisited the crater." },
    ],
    source: "Elements rounded. Perihelion epoch is a published return and is approximate in this two-body model.",
  }),
  comet("neowise", "C/2020 F3 (NEOWISE)", 2.5, 360, 0.997, 128.9, 61, 0, 2_500_000, dateJd(2020, 7, 3), {
    description: "The bright comet of July 2020, found by the NEOWISE space telescope. A long-period visitor on a steeply retrograde path.",
    discovery: "NEOWISE survey, 27 March 2020.",
    facts: ["Perihelion 3 July 2020 at 0.29 AU.", "The orbit is near-parabolic. This sim uses a bound ellipse with e = 0.997 so the Kepler solver stays elliptic — an approximation."],
    visualBias: 2.6,
    source: "JPL close-approach data for perihelion date and inclination. Eccentricity clamped below 1 for the elliptic solver.",
  }),
);

function craft(partial: Omit<BodyDef, "kind" | "shader" | "color" | "missions" | "approximate"> & {
  missions?: readonly Mission[];
  color?: string;
}): BodyDef {
  return P({
    ...partial,
    kind: "spacecraft",
    shader: "rock",
    color: partial.color ?? "#f2efe6",
    approximate: true,
    radiusKm: partial.radiusKm,
    missions: partial.missions ?? [],
  });
}

bodies.push(
  craft({
    id: "voyager1", name: "Voyager 1", radiusKm: 0.004, massKg: 826, densityGcm3: null, gravityMs2: null, escapeKmS: null,
    rotationHours: null, axialTiltDeg: null, tempK: [], visualBias: 1,
    description: "The farthest human-made object. Launched 5 September 1977, it flew Jupiter and Saturn and crossed the heliopause on 25 August 2012. The trajectory after Saturn is a straight schematic asymptote, not a reconstructed ephemeris.",
    discovery: "Launched from Cape Canaveral, 5 September 1977.",
    facts: [
      "Distance grows by roughly 3.6 AU per year. The exact figure changes; this model uses 3.6 AU/year after Saturn.",
      "The Golden Record is aboard.",
      "Marked approximate: encounters are real dates; the path between and after them is interpolated, not an official SPICE kernel.",
    ],
    source: "NASA Voyager mission timeline. Path is a schematic through real encounter dates.",
    craft: {
      kind: "encounters",
      encounters: [
        { date: "1977-09-05", bodyId: "earth", note: "Launch." },
        { date: "1979-03-05", bodyId: "jupiter", note: "Jupiter flyby." },
        { date: "1980-11-12", bodyId: "saturn", note: "Saturn flyby. The trajectory was bent north, sacrificing a Titan-free path to Uranus so Voyager 1 could pass near Titan." },
      ],
      escapeAuPerDay: 3.6 / 365.25,
      escapeLatDeg: 35,
    },
  }),
  craft({
    id: "voyager2", name: "Voyager 2", radiusKm: 0.004, massKg: 815, densityGcm3: null, gravityMs2: null, escapeKmS: null,
    rotationHours: null, axialTiltDeg: null, tempK: [],
    description: "The only spacecraft to visit Uranus and Neptune. Launched 20 August 1977 — before Voyager 1, which then overtook it. It crossed the heliopause on 5 November 2018.",
    discovery: "Launched 20 August 1977.",
    facts: [
      "Four giant-planet flybys: Jupiter, Saturn, Uranus, Neptune.",
      "Post-Neptune path is a schematic asymptote tilted south of the ecliptic.",
      "Approximate, same caveat as Voyager 1.",
    ],
    source: "NASA Voyager mission timeline. Schematic path.",
    craft: {
      kind: "encounters",
      encounters: [
        { date: "1977-08-20", bodyId: "earth", note: "Launch." },
        { date: "1979-07-09", bodyId: "jupiter", note: "Jupiter flyby." },
        { date: "1981-08-26", bodyId: "saturn", note: "Saturn flyby." },
        { date: "1986-01-24", bodyId: "uranus", note: "Uranus flyby." },
        { date: "1989-08-25", bodyId: "neptune", note: "Neptune flyby, then south toward interstellar space." },
      ],
      escapeAuPerDay: 3.3 / 365.25,
      escapeLatDeg: -34,
    },
  }),
  craft({
    id: "new-horizons", name: "New Horizons", radiusKm: 0.003, massKg: 478, densityGcm3: null, gravityMs2: null, escapeKmS: null,
    rotationHours: null, axialTiltDeg: null, tempK: [],
    description: "Flew Pluto and Charon on 14 July 2015, then the Kuiper Belt object Arrokoth on 1 January 2019. Still reporting from the belt.",
    discovery: "Launched 19 January 2006.",
    facts: [
      "It crossed Jupiter's orbit in 2007 for a gravity assist.",
      "The path here stitches launch, Jupiter, and Pluto, then a schematic escape near the ecliptic. Arrokoth is not a separate body in this build.",
    ],
    source: "NASA New Horizons timeline. Schematic path, approximate.",
    missions: [{ year: "2015", name: "Pluto flyby", summary: "14 July 2015." }],
    craft: {
      kind: "encounters",
      encounters: [
        { date: "2006-01-19", bodyId: "earth", note: "Launch." },
        { date: "2007-02-28", bodyId: "jupiter", note: "Gravity assist." },
        { date: "2015-07-14", bodyId: "pluto", note: "Pluto system flyby." },
      ],
      escapeAuPerDay: 2.9 / 365.25,
      escapeLatDeg: 2,
    },
  }),
  craft({
    id: "parker", name: "Parker Solar Probe", radiusKm: 0.003, massKg: 685, densityGcm3: null, gravityMs2: null, escapeKmS: null,
    rotationHours: null, axialTiltDeg: null, tempK: [],
    description: "A craft that touches the Sun, in the operational sense: it flies through the outer corona. Perihelia reach about 9.9 solar radii (0.046 AU).",
    discovery: "Launched 12 August 2018.",
    facts: [
      "The heat shield faces temperatures near 1,400 °C while the instruments stay near room temperature.",
      "The ellipse here is a single schematic orbit (q ≈ 0.046 AU, Q ≈ 0.73 AU), not the sequence of Venus flybys that shrank the real one.",
    ],
    source: "NASA Parker fact sheet. Single representative ellipse, approximate.",
    simple: {
      epoch: dateJd(2024, 12, 24), a: 0.388, e: 0.881, iDeg: 3.4, omDeg: 40, nodeDeg: 50, Mdeg: 0, periodDays: 88,
    },
    periodDays: 88,
  }),
  craft({
    id: "jwst", name: "James Webb Space Telescope", radiusKm: 0.01, massKg: 6161, densityGcm3: null, gravityMs2: null, escapeKmS: null,
    rotationHours: null, axialTiltDeg: null, tempK: [40],
    description: "A 6.5 m infrared observatory parked in a halo orbit around the Sun–Earth L2 point, 1.5 million km beyond Earth. The halo is not modeled; JWST is drawn on the anti-sun line.",
    discovery: "Launched 25 December 2021. First images 12 July 2022.",
    facts: ["L2 is not a stable shelf. JWST station-keeps with small thruster burns.", "The sunshield is the size of a tennis court."],
    source: "NASA JWST. Position is the Sun–Earth L2 line, approximate (no halo).",
    craft: { kind: "sel2", distKm: 1_500_000 },
  }),
  craft({
    id: "iss", name: "International Space Station", radiusKm: 0.05, massKg: 420_000, densityGcm3: null, gravityMs2: null, escapeKmS: null,
    rotationHours: null, axialTiltDeg: null, tempK: [],
    description: "A crewed laboratory in low Earth orbit, about 400 km up, inclined 51.6°. At solar-system scale it is a dot glued to Earth; zoom in and it circles.",
    discovery: "First module, Zarya, launched 20 November 1998. Continuously crewed since 2 November 2000.",
    facts: ["A lap takes about 93 minutes.", "The marker is a circular orbit, not a real TLE."],
    source: "NASA ISS facts. Circular schematic orbit.",
    craft: { kind: "leo", parentId: "earth", altKm: 420, periodMin: 92.9, iDeg: 51.6 },
    visualBias: 1,
  }),
  P({
    id: "perseverance", name: "Perseverance", kind: "surface", radiusKm: 0.002, massKg: 1025, densityGcm3: null,
    gravityMs2: null, escapeKmS: null, rotationHours: null, axialTiltDeg: null, tempK: [], color: "#f2efe6", shader: "rock",
    approximate: true, visualBias: 1,
    description: "NASA's Mars 2020 rover, in Jezero Crater, caching samples for a future return. The marker sits on the schematic coordinates of the landing ellipse.",
    discovery: "Landed 18 February 2021.",
    facts: ["Jezero once held a lake. A river delta is still visible from orbit.", "Ingenuity, the helicopter, flew from this same site."],
    source: "NASA. Surface coordinates rounded (18.4° N, 77.5° E).",
    missions: [{ year: "2021", name: "Landing", summary: "Jezero Crater, 18 February 2021." }],
    craft: { kind: "surface", parentId: "mars", latDeg: 18.4, lonDeg: 77.5 },
  }),
  P({
    id: "curiosity", name: "Curiosity", kind: "surface", radiusKm: 0.002, massKg: 899, densityGcm3: null,
    gravityMs2: null, escapeKmS: null, rotationHours: null, axialTiltDeg: null, tempK: [], color: "#f2efe6", shader: "rock",
    approximate: true,
    description: "The Mars Science Laboratory rover, climbing the lower slopes of Mount Sharp in Gale Crater since 2012.",
    discovery: "Landed 6 August 2012, under a sky crane.",
    facts: ["Gale's mountain is a stack of sediments, a timeline of early Mars.", "The landing was 6 August 2012."],
    source: "NASA. Surface coordinates rounded (5.4° S, 137.8° E).",
    missions: [{ year: "2012", name: "Landing", summary: "Gale Crater, 6 August 2012." }],
    craft: { kind: "surface", parentId: "mars", latDeg: -5.4, lonDeg: 137.8 },
  }),
);

function dateJd(y: number, m: number, d: number): number {
  // Local duplicate to avoid a cycle with time.ts consumers; same formula as dateToJd at 0h UTC.
  let yy = y;
  let mm = m;
  if (mm <= 2) {
    yy -= 1;
    mm += 12;
  }
  const A = Math.floor(yy / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm + 1)) + d + B - 1524.5;
}

export const CATALOG: readonly BodyDef[] = bodies;

const byId = new Map<string, BodyDef>();
for (const b of bodies) {
  if (byId.has(b.id)) throw new Error(`Duplicate body id ${b.id}`);
  byId.set(b.id, b);
}

export function getBody(id: string): BodyDef | undefined {
  return byId.get(id);
}

export function bodiesByKind(kind: BodyDef["kind"]): BodyDef[] {
  return bodies.filter((b) => b.kind === kind);
}

export const BODY_IDS: readonly string[] = bodies.map((b) => b.id);
