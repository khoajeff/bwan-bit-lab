# Interaction and usability repair

## Confirmed repairs

- Hotplates now offer one-click 60/100/200 °C presets, automatically mount a nearby
  compatible vessel, and display the vessel's current temperature. Dragging a vessel
  onto a heating device also mounts it. Device on/off and empty-device states are clear.
- Model updates and readouts use elapsed time instead of a fixed number of animation
  frames. A lower frame rate no longer makes heating and measurements appear frozen.
- Actions retain their DOM nodes while values update, preserving click and keyboard focus.
- Undo closes dialogs bound to previous objects. Old callbacks cannot transfer matter
  from objects that no longer belong to the active bench.
- Selecting a solid no longer accidentally drops it into nearby acid.
- Cancelled/interrupted drags return to their original state. Thumbnails no longer consume IDs.
- Unsupported receivers are excluded. Source/receiver identity, closed containers,
  invalid numerical inputs and condensation into a sealed receiver are guarded.
- Cold vessels warm back to room temperature. Dry-residue labels clear on rehydration.
- Opening a gas-producing vessel vents remaining gas to the environmental ledger once.
- Filtration keeps solid samples and filtrate separate. Mixed temperature is used for reactions.
- Mounted components cannot be silently stored while leaving orphan references.
- Chemical and physical state are saved together. Corrupt saves have a recovery copy;
  invalid identities/links are repaired and heating equipment is paused on reload.
- Conflicting saves from another tab cannot silently overwrite the active bench. The
  interface lets the user choose which version to continue and retains the other locally.
- Equipment search, an item selector, fixed-volume pouring, visible pipette tip controls,
  and a filter preparation button reduce the number of steps for common tasks.
- Asset revision URLs prevent a page from mixing old cached scripts with new modules.

## Verification

`node tests.cjs` runs 844 chemistry atom/charge checks, 19 physical checks and
18 interaction/persistence regression scenarios. The latter execute production
workbench callbacks in an in-memory DOM without touching browser or user state.

Browser QA on a separate localhost origin confirmed equipment search, preset heating,
automatic placement, temperature rising to 99.9 °C, switch-off, close-view undo,
the bench item selector and an empty JavaScript error log. This does not claim that
every possible browser/device or every chemistry outside the documented model has
been exhaustively tested.

## Pixel room update (version 9)

- Fixed old-frame trails when zooming below 100% or panning: reset and clear the
  complete canvas in screen coordinates before applying the camera transform.
- Paint wall/floor across the visible world bounds. There are no cropped room edges
  leaving repeated benches outside the original 1000 × 640 rectangle.
- Added four illustrated pixel rooms (cosmos, aurora, sunset, greenhouse), preview
  cards, VN/EN labels, saved visual preferences and an animation toggle. System
  reduced-motion preferences are respected. Visual preferences never write the
  experiment record or alter chemical colours.
- Fixed an out-of-scope `dock` reference during undo with ResizeObserver enabled.
  Layout measurement now runs at startup and after rebuilding the language controls.
  The zoom readout also reflects a restored camera instead of always saying 100%.
- `scene-render-check.cjs` runs the production frame function using a real native
  Canvas. All 56 pixel comparisons passed across four themes, 70–300% zoom, extreme
  pan and wide/portrait canvases; a reused canvas exactly matches a fresh frame and
  every viewport pixel is opaque. Picker, persistence and language callbacks passed.
  Run with `node scene-render-check.cjs <path-to-@napi-rs/canvas> [preview.png]`.
- Current-update browser QA could not run: browser policy blocked observing an
  existing error-page preview tab. No alternate browser path was used. The earlier
  hotplate browser results above apply to version 8, not a fresh browser run of v9.

## Phase changes (version 10)

- Added source-backed, binary NaCl/KNO3 crystallisation and redissolution at
  0–100 °C, dry NaHCO3 decomposition and reusable carbonate products.
- Added three guided setups, finite quick-water addition, heat/cool controls,
  saturation and mass readouts, VN/EN labels and pixel crystal shapes.
- Zero degrees is now preserved instead of being treated as a missing temperature.
- Reactions use elapsed time when active, including slower frames. Cooling a sample
  rechecks its phase even after moving it away from the hotplate.
- Air evaporation pauses on reload and under a closed cap. Unsupported volatile
  mixtures remain explicitly excluded. Existing samples retain composition.
- Passed 969 atom/charge checks, 19 physical checks, 18 workbench scenarios and
  19 phase scenarios. Six production sprites were rendered and visually inspected
  on native Canvas. Browser policy still prevented a fresh browser QA pass; these
  checks do not establish complete browser layout or universal chemistry coverage.
- Scientific references, numerical conventions and limits are in PHASES.md.
