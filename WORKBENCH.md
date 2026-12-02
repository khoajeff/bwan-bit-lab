# BWAN physical workbench

## Implemented interactions

34 equipment types (6 previous + 28 additions), pixel hand cursor, body dragging,
direct cap/tilt/bulb/valve/dial handles, camera pan/zoom, close view and Escape.
The material model tracks finite volumes, ions, solid samples, cumulative produced
gas, collected gas, waste and spills. A closed source or receiver blocks transfers.
Suspended solids follow pouring; settled solids remain during decantation.

Pipette/micropipette draw and dispense, selectable 100–1000 µL setting, tip attachment,
burette readings/priming/single drops, graduated cylinder and volumetric flask,
spatula portions, weighing boats/tare, mortar manipulation, stirring/settling,
magnetic stir bars, device attachment, gradual hotplate/bath/ice-bath temperature,
ideal filtration to separate paper and filtrate, supported water evaporation and
condensation, gas tubing and capacity-limited collection, pH and temperature probes,
finite-water rinsing with retained liquid film, waste collection, sample storage,
custom vessel labels, readings in the journal and study-mode undo/redo.

Left click selects, holds and drags; right click (long press or 🎯 on phones) sets the receiver,
marked with a green outline and its name. Tilt pouring and the hold button pour only into that
receiver when the mouth is over it; otherwise the liquid spills on the bench (logged, undoable).
A full receiver overflows. Explore view shows only bench essentials; Academic view (or
“Xem giải thích”) adds composition, concentrations, the last equation with limiting/excess
reagents, HCl vapour data and sources. Both views share one bench state.

The bench is drawn in 3D (dist/bench3d.js on three@0.160.0, vendored as dist/vendor/three.module.js and wrapped into
dist/vendor/three.global.js by build-three.cjs so file:// still works). Items keep bench coordinates (x across,
y = depth); the pointer is ray-cast onto the bench top and items are picked by their 3D boxes. Mounted items get an
elevation (burette on a clamp high on the stand, beaker on the hotplate top). Drag the background to pan, Shift/Alt +
drag to turn around the bench, scroll to zoom. Without WebGL the old 2.5D pixel renderer is used.

Motion is eased: items glide to their bench position (snappy while carried), rise while carried, squash slightly
when set down, pop in and shrink out; liquid level and colour ease and the surface sloshes against the vessel's
acceleration; the camera glides. Reduced-motion users get instant changes. Slow devices drop to 1× pixel ratio.
For students, an action bubble floats near the selected item with big buttons (lid, receiver, hold to pour, burner,
power, clean up, ⋯ more) and one next-step hint; on phones it docks at the bottom. In Explore the side panel is compact
until ⋯ is pressed. Holding 🫗 with a nearby receiver first glides the source beside it, then pours once the mouth is
over it; the manual tilt handle keeps the real rule (a miss spills). While dragging, the device or vessel that will
receive the item is highlighted.

Picking, labels and control handles follow the item as drawn (eased position and tilt). Glass and metal reflect a soft
procedural room (prefiltered once per theme); flat vessel bottoms are separate discs lifted 0.6 mm off the bench (a
coplanar bottom z-fought into a fan pattern). A yellow arrow bounces above the object the next step needs (the
lighter for an unlit burner, a salt or the burner for the loop, a far receiver, a beaker for an empty heater). The
toolbar shows one main row; lessons, practice mode, the item list and rooms sit behind ☰.

Pouring needs no receiver picking: the receiver is the one chosen by right click if any, otherwise the nearest open
vessel within reach (never a reagent bottle: nothing goes back into stock, and its narrow neck spills; right click
still can choose one). Drag-to-pour: hold an open bottle still beside a cup (≈0.3 s) and it slides into place, tilts toward
the cup on whichever side it is and pours; move away or let go to stop. The tilt handle also tilts toward the cup.
The toolbar's ⏩ ×10 button fast-forwards chemistry time (reactions, burning, heating/cooling, evaporation, settling, gas
collection) tenfold; pouring, stirring and dragging stay real time. It starts off on every load.
The default room is the violet cosmos (dark purple, night sky drawn pixel-style: square stars, a blocky moon, stepped
mountains); the saved-room key is `bwan-room-theme-v3`. In the bright lab glass gets a light blue tint. Labels are name pills.

Art style: soft cartoon shapes + pixel textures. Boxes have rounded edges (UVs re-projected so pixel textures stay even),
shading is smooth, lathes have 28 sides and cylinders 24; every surface uses small nearest-filtered painted textures (wood
planks, tiles, 2×2 shade blocks, pixel labels and displays); materials are matte; a soft key light plus a cool rim light
from behind; flames have a glow; film grain and a vignette sit between the 3D view and the labels. In the bright room
flames blend normally so a blue flame stays blue on a light wall. The bright room uses a cozy pixel palette (mint tiles,
honey-wood bench) with a pixel sky in the window (chunky clouds, stepped hills); the wall has the live pH poster only.
Motion: items pop in, wobble like jelly for ~0.5 s when set down and lean against the motion while carried.
An item dropped onto another vessel or device slides out to the nearest free spot; a vessel dropped onto a balance is set on
it (like a hotplate), and stands and funnels may still overlap what they hold.

Precipitation is drawn as it looks in a beaker: a precipitate that forms in a transfer starts suspended (`o.settling`
drops in proportion to the new solid) and settles over ~10 s. Flocs appear where the stream enters, are carried down
and outward by the stream, slow to a sinking speed (curds of hydroxides/silver halides ≈3 mm/s, fine sulfate/carbonate
powder slower), come to rest on the sediment layer and merge into it as the suspension clears; stirring lifts and swirls
them. The solution keeps the colour of its dissolved ions (suspended solid adds only a light haze), and a coloured stream
leaves a fading dye plume. The liquid surface is see-through (62 %) so all of this shows from above; the sediment layer
draws after the liquid body so it is not hidden by it.

Open gas moves to the environmental ledger; gas remaining in stoppered vessels can
enter connected collectors. Collection uses 24.45 mL/mmol (25 °C, 1 atm). A stored
specimen remains the same mixture and can react again using the existing ionic engine.

## Boundaries shown in the interface

- This is an educational aqueous model. Flow, settling, heat and time are illustrative.
- Balance uses solvent density 1 g/mL plus solute mass and a 5 g illustrative vessel tare;
  it is not a density/mass prediction for concentrated solutions.
- Filtration is ideal and does not resolve colloids, adsorption or retained mother liquor.
- Evaporation/condensation is disabled for selected unsupported volatile/reactive solutes.
  Pure NaCl and KNO3 can crystallise or redissolve using temperature-dependent data.
  Other dry ions remain an unspecified residue; hydration and mixed-salt crystal
  identities are not inferred. See PHASES.md for scope and guided setups.
- Separating funnels have a working drain. Immiscible organic solvents and partition
  equilibria are not included in the current aqueous catalogue.
- Centrifugation accelerates settling only; it does not separate dissolved ions.
- Gas pressure, leaks, solubility, fractional distillation, melting, electrode calibration,
  calorimetry and exact kinetics are not implemented.
- pH is withheld for unsupported hydrolysis/weak-electrolyte mixtures.
- Dry NaHCO3 thermal decomposition and subsequent carbonate reactions are supported;
  this does not imply universal thermal chemistry.

## Technique references

- UC Davis, introductory laboratory techniques (volumetric apparatus and retained TD
  pipette tip): https://chemistry.ucdavis.edu/sites/g/files/dgvnsk196/files/inline-files/Che%202A%20Student%20Lab%20Manual%20-%20Fall%202017.pdf
- Purdue, cleaning and using a burette (rinsing, controlled drops and reading):
  https://chemed.chem.purdue.edu/genchem/lab/equipment/buret/use.html
- Chemistry reaction provenance remains in CHEMISTRY-SOURCES.md.

## Verification

`node tests.cjs` checks 903 stock pairs, all 45 equations and reaction
chains, with 969 atom/charge checks. `node operations-tests.cjs` checks finite pipetting,
caps, filtration followed by product redissolution, decanting/suspension, conserved
drying/rehydration and condensation, gas capacity, gradual temperature and solid mass.
Earlier browser QA checked equipment placement, 0.500 mL micropipette uptake, close-view
settings, undo/redo, VN/EN inventory and interface rendering; no console errors observed.
For version 10, 19 additional phase checks run the real chemistry and workbench callbacks
in memory. Native Canvas renders six production phase sprites. A fresh browser QA run
was unavailable due to the existing browser policy block; prior browser results do not
verify the current version's layout.
