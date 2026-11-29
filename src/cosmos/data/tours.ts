import type { Tour } from "../types";

export const TOURS: readonly Tour[] = [
  {
    id: "grand",
    title: "Sun to Neptune",
    summary: "A pass through the eight planets, inside-out.",
    steps: [
      { bodyId: "sun", seconds: 16, distMul: 8, pitch: 0.3, yaw: 0.4, subtitle: "The Sun. A G-type star, and 99.8% of everything that orbits it." },
      { bodyId: "mercury", seconds: 12, distMul: 5, pitch: 0.35, yaw: 0.8, subtitle: "Mercury. Small, dense, and cooked on one side, frozen on the other." },
      { bodyId: "venus", seconds: 12, distMul: 4.5, pitch: 0.4, yaw: 1.1, subtitle: "Venus. A runaway greenhouse under a permanent cloud deck." },
      { bodyId: "earth", seconds: 14, distMul: 5, pitch: 0.45, yaw: 0.6, subtitle: "Earth. Oceans, weather, and the only biosphere we can confirm." },
      { bodyId: "moon", seconds: 12, distMul: 5, pitch: 0.3, yaw: 1.4, subtitle: "The Moon, a quarter of a million miles out. Phase in this sim is schematic." },
      { bodyId: "mars", seconds: 13, distMul: 4.8, pitch: 0.4, yaw: 0.2, subtitle: "Mars. Olympus Mons, Valles Marineris, and a thin carbon-dioxide sky." },
      { bodyId: "jupiter", seconds: 14, distMul: 5.5, pitch: 0.35, yaw: 0.9, subtitle: "Jupiter. The Great Red Spot is a storm wider than Earth." },
      { bodyId: "saturn", seconds: 16, distMul: 6, pitch: 0.55, yaw: 0.4, subtitle: "Saturn. The rings are tens of meters thick and tens of thousands of kilometers wide." },
      { bodyId: "uranus", seconds: 13, distMul: 5.5, pitch: 0.2, yaw: 1.2, subtitle: "Uranus, rolled onto its side. Only Voyager 2 has been here." },
      { bodyId: "neptune", seconds: 14, distMul: 5.5, pitch: 0.4, yaw: 0.7, subtitle: "Neptune. Predicted with mathematics, visited once, in 1989." },
    ],
  },
  {
    id: "moons",
    title: "Moons of Jupiter and Saturn",
    summary: "Volcanoes, an ocean world, and a moon with weather.",
    steps: [
      { bodyId: "io", seconds: 13, distMul: 4.2, pitch: 0.3, yaw: 0.5, subtitle: "Io. Tides from Jupiter keep it the most volcanic body we know." },
      { bodyId: "europa", seconds: 13, distMul: 4.2, pitch: 0.35, yaw: 1, subtitle: "Europa. An ice shell over a global salt ocean." },
      { bodyId: "ganymede", seconds: 12, distMul: 4.5, pitch: 0.3, yaw: 0.2, subtitle: "Ganymede. Bigger than Mercury, and magnetic." },
      { bodyId: "callisto", seconds: 12, distMul: 4.5, pitch: 0.4, yaw: 1.3, subtitle: "Callisto. Ancient craters, and a possible ocean far under the ice." },
      { bodyId: "enceladus", seconds: 13, distMul: 4, pitch: 0.5, yaw: 0.8, subtitle: "Enceladus. The south pole sprays ocean water into Saturn's E ring." },
      { bodyId: "titan", seconds: 14, distMul: 5, pitch: 0.35, yaw: 0.4, subtitle: "Titan. Nitrogen air, methane rain, and the Huygens landing site." },
      { bodyId: "iapetus", seconds: 12, distMul: 4.5, pitch: 0.4, yaw: 1.5, subtitle: "Iapetus. One face dark, one face bright, and a ridge around the equator." },
    ],
  },
  {
    id: "dwarfs",
    title: "Dwarf planets and beyond",
    summary: "From the asteroid belt to the scattered disc.",
    steps: [
      { bodyId: "ceres", seconds: 13, distMul: 4.5, pitch: 0.4, yaw: 0.6, subtitle: "Ceres, dwarf planet of the asteroid belt. Dawn found salt from a deep brine." },
      { bodyId: "pluto", seconds: 15, distMul: 5, pitch: 0.35, yaw: 0.3, subtitle: "Pluto. The heart is a glacier of nitrogen ice. New Horizons, 14 July 2015." },
      { bodyId: "charon", seconds: 12, distMul: 4.5, pitch: 0.3, yaw: 1.1, subtitle: "Charon. Large enough that Pluto orbits a point outside itself." },
      { bodyId: "haumea", seconds: 12, distMul: 5, pitch: 0.45, yaw: 0.8, subtitle: "Haumea. A fast spinner, stretched into an ellipsoid. The mesh exaggerates that shape." },
      { bodyId: "makemake", seconds: 12, distMul: 5, pitch: 0.3, yaw: 1.4, subtitle: "Makemake. Methane ice in the Kuiper Belt. No spacecraft has been." },
      { bodyId: "eris", seconds: 14, distMul: 5, pitch: 0.5, yaw: 0.5, subtitle: "Eris. More massive than Pluto, and the discovery that restarted the planet argument." },
    ],
  },
  {
    id: "small",
    title: "Comets and asteroids",
    summary: "Rubble, ice, and the trails they leave.",
    steps: [
      { bodyId: "vesta", seconds: 12, distMul: 5, pitch: 0.4, yaw: 0.4, subtitle: "Vesta, a differentiated asteroid with a metal core. Dawn orbited it." },
      { bodyId: "bennu", seconds: 12, distMul: 6, pitch: 0.3, yaw: 0.9, subtitle: "Bennu. OSIRIS-REx took a sample home in 2023." },
      { bodyId: "ryugu", seconds: 12, distMul: 6, pitch: 0.35, yaw: 1.2, subtitle: "Ryugu. Hayabusa2 sampled the surface and the subsurface." },
      { bodyId: "halley", seconds: 14, distMul: 7, pitch: 0.4, yaw: 0.2, speed: 86400 * 20, subtitle: "Halley. Backwards, eccentric, and due again in 2061. Time is running so you can see it move." },
      { bodyId: "67p", seconds: 13, distMul: 6, pitch: 0.35, yaw: 1, subtitle: "67P. Rosetta orbited it. Philae landed — and bounced." },
      { bodyId: "hale-bopp", seconds: 13, distMul: 7, pitch: 0.5, yaw: 0.6, subtitle: "Hale–Bopp, the great comet of 1997. The tail always points away from the Sun." },
    ],
  },
  {
    id: "craft",
    title: "Humanity's spacecraft",
    summary: "Where the machines are, approximately.",
    steps: [
      { bodyId: "iss", seconds: 12, distMul: 10, pitch: 0.4, yaw: 0.5, subtitle: "The ISS, 400 km up. This is a circular sketch, not a live TLE." },
      { bodyId: "perseverance", seconds: 12, distMul: 8, pitch: 0.6, yaw: 0.3, subtitle: "Perseverance, in Jezero Crater. A marker on Mars, not a separate orbit." },
      { bodyId: "jwst", seconds: 13, distMul: 8, pitch: 0.3, yaw: 1, subtitle: "JWST, near the Sun–Earth L2 point, 1.5 million km out. The halo orbit is not drawn." },
      { bodyId: "parker", seconds: 13, distMul: 8, pitch: 0.45, yaw: 0.7, speed: 86400 * 5, subtitle: "Parker Solar Probe. A representative ellipse, not every Venus flyby." },
      { bodyId: "new-horizons", seconds: 13, distMul: 8, pitch: 0.35, yaw: 0.2, subtitle: "New Horizons, outbound through the Kuiper Belt since the Pluto flyby." },
      { bodyId: "voyager1", seconds: 14, distMul: 8, pitch: 0.4, yaw: 0.8, subtitle: "Voyager 1, beyond the heliopause. The path after Saturn is a straight schematic." },
      { bodyId: "voyager2", seconds: 14, distMul: 8, pitch: 0.3, yaw: 1.3, subtitle: "Voyager 2, the only visitor to Uranus and Neptune, now in interstellar space." },
    ],
  },
];

export function getTour(id: string): Tour | undefined {
  return TOURS.find((t) => t.id === id);
}
