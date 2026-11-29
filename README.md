# Cosmos

An immersive solar-system explorer. Open the site, drag to look around, and click any world.

Time starts paused on today's date. Space plays it, from realtime up to a million years per second. The scale toggle moves between an explorer view (distances compressed, bodies enlarged) and true scale. Zoom is not limited to the planets: the heliosphere and Oort cloud are layers you can pull back to see.

## Accuracy

Planet positions use JPL's linear Keplerian elements for the approximate positions of the major planets. Extra periodic terms are not included. Inside roughly 1800–2050 the error is arcminutes to about a degree; it grows outside that range. This is a two-body model.

Moon distances and periods follow NASA satellite fact sheets. Their phase at the epoch is schematic. Dwarf-planet and comet angles are rounded and flagged in the source line on each body. Spacecraft pass through published encounter dates, then leave on a straight schematic path — not a reconstructed ephemeris.

Physical figures follow NASA planetary fact sheets. Surfaces are procedural, so the scene still draws with no network.

The calendar is proleptic Gregorian. Year 0 is 1 BCE.

## Controls

- Drag to orbit, scroll or pinch to zoom, shift-drag to pan
- Click a body, a label, or a search result to fly there
- Space play/pause, `[` `]` speed, `1` explorer scale, `2` true scale
- Arrow keys orbit, `F` follow, `/` search, `?` help
