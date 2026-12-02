# BWAN quantitative layer (v11)

Updated 24 October 2026. This layer adds computed physics/chemistry on top of the stoichiometric engine described in [CHEMISTRY-SOURCES.md](CHEMISTRY-SOURCES.md).

## Files

- `dist/science-data.js` — data tables only (JSON-compatible). Every block names its source key; `est:true` marks teaching estimates that must not be cited as data.
- `dist/science.js` — pure models (no DOM): `Science.solvePH`, `titrationCurve`, `transmittedColor`, `flameColor`, `gasVolume`, `metalAcidRate`, `thermo`, `calorimeterStep`, `kspAt`, `measure`, `ghs`, …
- `dist/quant-lab.js`, `dist/quant-lab.css` — the **⚗ Phòng định lượng** dialog (button in the bench dock).
- `science-tests.cjs` — 57 checks against textbook formulas and literature values (run by `node tests.cjs`).

## What is computed now

| Area | Model | Where |
|---|---|---|
| pH | Exact charge balance: strong ions, acetic, carbonate, HSO₄⁻, NH₄⁺, metal-ion hydrolysis (Fe³⁺, Al³⁺, Cu²⁺, Zn²⁺, Fe²⁺, Mg²⁺); Kw(T) by van 't Hoff; Davies activities (I ≤ ~0.5 M) | Engine `ph()` for every vessel; titration |
| Weak acid | CH₃COOH stock + 19 balanced rules (base, acetate protonation, carbonate/bicarbonate, metals, hydroxide/carbonate dissolution) | Engine |
| Colour | Beer–Lambert absorbance → CIE 1931 colour matching (Wyman 2013 fit) → sRGB. Cu²⁺, Fe³⁺, Fe²⁺, I₂, three indicators | Engine `appearance()`, titration |
| Ksp(T) | van 't Hoff with dissolution ΔH from ΔfH° (AgCl, BaSO₄) | Engine `equilibrate()` |
| Thermochemistry | ΔH from ΔfH° (CRC); ΔG from −nFE°, −RT ln K or RT ln Ksp; ΔS = (ΔH − ΔG)/T | All tabs |
| Calorimetry | Lumped heat capacity + Newton cooling, linear back-extrapolation to the mixing time | Calorimetry tab |
| Gases | Ideal gas, water vapour pressure (Antoine, NIST), boiling point vs pressure | H₂ tab |
| Kinetics | rate = k(T)·A·[H⁺]ⁿ, Arrhenius, shrinking surface | H₂ tab, Mg in calorimeter |
| Settling | Stokes law with T-dependent viscosity | Precipitation tab |
| Flame | NIST ASD atomic lines + molecular bands → CIE colour; cobalt-glass filter; Na contamination | Flame tab |
| Instruments | Class A tolerances (ASTM), readability rounding, seeded Gaussian noise, systematic biases (calibration, parallax, unrinsed glassware) | All tabs |
| Safety | GHS pictograms/H-statements with CLP specific concentration limits for HCl, NaOH, CH₃COOH, H₂SO₄; PPE derived from hazards; waste route per chemical; H₂SO₄ dilution order demo (NBS Circular 500) | All tabs |

| Electrochemistry | Nernst cell EMF, internal resistance, ion depletion; electrolysis with decomposition voltage and Faraday's law (Cu refining, inert-electrode CuSO₄ with pH drop, water H₂:O₂ = 2:1) | Electrochemistry tab |
| Equilibrium | 2NO₂ ⇌ N₂O₄: Kp(T) from ΔfH°, S° (NIST-JANAF), sealed-syringe pressure, Qp vs Kp, temperature and volume (Le Chatelier) | Equilibrium tab |
| Phase change | Heating curve ice → water → steam with plateaus, latent heats (CRC, Watson), boiling point vs altitude/pressure (Antoine + barometric), ebullioscopy that rises as water boils off | Phase tab |
| Catalysis / enzyme | H₂O₂ decomposition: uncatalysed, KI, MnO₂, catalase (Michaelis–Menten × Arrhenius × pH bell × thermal denaturation), reaction heat | Catalysis tab |
| Condition-dependent products | Cu/Ag + HNO₃: dilute → NO, concentrated (≥ 8 M H⁺, est. boundary) → NO₂ | Engine |
| SDS | First-aid / fire summaries derived from H-statements | All GHS blocks |

Data is also exported as JSON: `node export-data.cjs` writes `dist/data/science-data.json` and `dist/data/substances-reactions.json`; `science-tests.cjs` fails if they are out of date.

Phase-1 experiments: acid–base titration (strong/weak, three indicators, unknown concentration in guided mode, uncertainty propagation), metal + acid → H₂ (gas syringe or over water, molar volume), precipitation gravimetry (filter, wash, dry to constant mass), calorimetry (8 processes) and flame tests. Each tab has guided/free mode, a fixed 0.05 s timestep with ×0.25–×20 speed, live charts, a notebook and CSV export.

## General equilibrium solver (v12)

Products are no longer written by hand for this layer: they are derived from thermodynamic data.

- **Data:** `thermo-db/raw/llnl.dat` (LLNL thermo.com.V8.R6.230 in PHREEQC format, USGS `usgs-coupled/phreeqc3`, public domain). `node build-thermo.cjs thermo-db/raw/llnl.dat` rewrites every species and phase in terms of 38 components and writes `dist/data/thermo-llnl.json` / `dist/thermo-llnl.js`: 365 aqueous species, 494 solids and gases, log K on a 0–200 °C grid from the database's analytic expressions. Plus one supplement with its own source: Cu(OH)₂ (Ksp from the engine's UW–Madison table; its ΔH is borrowed from CuO — estimate).
- **Redox is decoupled:** each valence state (Fe²⁺/Fe³⁺, Cu⁺/Cu²⁺, S(VI)/S(−II), N(V)/N(III)/N(−III)…) is its own component, so electron transfer never happens by equilibrium alone. This mirrors reality (air does not oxidise Fe²⁺ instantly) and leaves electron transfer to kinetic rules. Metals and redox-only phases (46) are excluded and listed in the JSON.
- **Solver (`dist/geochem.js`):** Newton–Raphson in log activities. It applies mass balance per component, charge balance (which fixes pH), SI = 0 rows for the phase assemblage, and gases at fixed partial pressure. Activities use B-dot (llnl parameters) plus Drummond for CO₂/O₂, with a(H₂O) ≈ 1 − 0.017Σm. The phase assemblage is found the way PHREEQC does it: add the most supersaturated phase, drop phases whose amount goes negative. Water bound in hydrates is removed from the solvent.
- **Very soluble salts:** B-dot is not valid in saturated brines (I = 3–17 mol/kg; on its own it never saturates NaCl). For these salts, `node calibrate-solubility.cjs` builds molality-based solubility products from the measured solubility tables in `thermo-db/solubility-tables.json`: NaCl and KNO₃ use the sources already cited in the engine; KCl, K₂SO₄, Ba(NO₃)₂, Na₂SO₄, MgSO₄·7H₂O, CaCl₂·6H₂O and CuSO₄·5H₂O come from the Wikipedia solubility table (CRC/Lange's), and CuSO₄·5H₂O is flagged as an estimate because its source basis is unclear. Outside the measured range, Km follows llnl's own temperature dependence. This is exact for single salts; in mixtures it keeps the common-ion effect but ignores salting-in/out.
- **Evaporation & crystallisation (`dist/crystallizer.js`, tab "Cô cạn & kết tinh"):**
  - Heating and boiling happen at the solution's own boiling point.
  - Natural evaporation uses mass transfer driven by vapour pressure, humidity and a fan.
  - Volatile solutes leave with the vapour in proportion to their gas SI (HCl, NH₃, CO₂ — for example, boiling NaHCO₃ loses CO₂ and turns into carbonate).
  - Nucleation follows classical nucleation theory: induction time and nucleus count depend on supersaturation, so slow evaporation gives a few large crystals. Seeding is available.
  - Growth and dissolution relax toward equilibrium.
  - At dryness the remaining solutes are assigned to salts.
  - Dry hydrates exchange water with air (CuSO₄·5H₂O ⇄ CuSO₄).
  - Dry chlorides hydrolyse with water vapour, MClz + H₂O(g) → oxide/hydroxide + HCl(g). The equilibrium HCl pressure comes from llnl log K and the rate is limited by HCl escape (FeCl₃ → Fe₂O₃, MgCl₂·6H₂O → MgOHCl; NaCl stable).
  - Only phases that form within a lab session may nucleate. Stable but slow phases (hematite from solution, tenorite, basic copper salts, anhydrite…) are listed as "kinetically inhibited".
- **Checks (`geochem-tests.cjs`, 38):**
  - Speciation: pH of water, 0.01 m HCl and 0.1 m acetic acid; calcite + air (PHREEQC pH 8.27); gypsum (15.3 mmol/kg); AgCl (1.33e-5); exact mass and charge balance.
  - Solubility: calibrated values for NaCl, KNO₃ and KCl; the Na₂SO₄·10H₂O/Na₂SO₄ transition emerges between 33 and 35 °C (measured 32.4 °C).
  - Crystallisation: KNO₃ crop on cooling; fractional crystallisation of KNO₃ from NaCl; crystal size slow ≫ fast.
  - Evaporation and drying: NaHCO₃ boiling; FeCl₃ → Fe₂O₃ + 3 HCl; MgCl₂ hydrolysis; CuSO₄ blue → white → blue.
  - Element conservation including gas loss.

### Main bench on the solver (v13)

`dist/engine.js` now sends every vessel through the general solver. The `react()` function works like this:

- **What the solver handles:**
  - Engine ions map to solver components. H⁺/OH⁻ follow from the charge balance, which is exact because vessels are always electroneutral.
  - Engine solids map to database phases (e.g. `agCl` → Chlorargyrite, `alOH3` → amorphous Al(OH)₃, `naclCrystal` → Halite). Any other lab phase gets a generated id from its database formula (e.g. `g_Gypsum` = CaSO₄·2H₂O).
  - Results are written back as dissolved ions, split by speciation (HCO₃⁻ / CO₃²⁻ / new `CO2aq`, CH₃COOH / CH₃COO⁻, Al³⁺ / Al(OH)₄⁻, Zn²⁺ / Zn(OH)₄²⁻), plus precipitates and CO₂ bubbles above 1 atm saturation.
  - Element balance is verified on every solve. The H/O difference is booked as water made or consumed. If the balance fails, the vessel reverts and the rule engine runs for that pass.
- **What stays as kinetic rules:** metal displacement, metals + acids (H₂), HNO₃ (NO/NO₂), Fe³⁺ + metals, Fe³⁺/I⁻, Cu²⁺/I⁻, Cu(OH)₂ → CuO on heating, dry NaHCO₃ decomposition.
- **Open vessels:** dissolved CO₂ leaves toward the air with τ ≈ 60 s stirred, 300 s still (estimate). A 0.1 M carbonate + acid mixture therefore fizzes only slightly at first and loses its CO₂ over minutes, while 1 M fizzes at once.
- **Dry vessels:** dissolved ions are assigned to anhydrous salts. Liquids outside 0–100 °C keep their previous state, with a notice.
- **Behaviour changes vs the rule engine (tests updated, reasons in comments):**
  - **Na₂CO₃ + 1 eq HCl** gives ≈97.5 % HCO₃⁻; the rest disproportionates to CO₃²⁻ + CO₂.
  - **Zn(OH)₂ in excess NaOH:** it does not dissolve in dilute excess NaOH (K ≈ 0.1 for Zn(OH)₂ + 2OH⁻), only in concentrated NaOH. NaOH 2 M and 6 M stocks were added.
  - **Fe³⁺ + Cu²⁺ + NaOH:** Fe(OH)₃ precipitates before Cu(OH)₂.
  - **AgCl in 9 mM Cl⁻:** dissolved Ag is ≈7·10⁻⁷ M, because AgCl° and AgCl₂⁻ form (measured minimum ≈ 4–6·10⁻⁷ M).
  - **Vinegar + bicarbonate** reacts incompletely (K ≈ 40).
  - **CaSO₄** comes out as gypsum, with its water of crystallisation taken from the solvent.

Known gaps: no Pitzer model, so mixed brines are approximate. llnl lacks CuSO₄·3H₂O and CuSO₄·H₂O, NH₄Cl solids, NaNO₃ and AgNO₃ solids. Acetic acid volatility is missing. a(H₂O) is approximate (saturated NaCl boils at 106.7 °C in the model vs 108.7 °C measured). All kinetic constants are estimates. The main bench now runs on this solver (see below).

## Verified against theory (selected)

0.1 M acetic acid pH 2.88; half-equivalence pH = pKa 4.756; equivalence 8.73; strong equivalence 7.00; Na₂CO₃ 0.1 M 11.66; pKw(50 °C) 13.24 (lit. 13.26); 0.1 M HCl with activity 1.11 (measured ≈ 1.10); AgCl Ksp(50 °C) ≈ 1.4×10⁻⁹ (lit. ≈ 1.3×10⁻⁹); molar volume 24.465 L; water boils at 100.0 °C at 101.325 kPa; calorimetry recovers ΔH(neutralisation) within 1 % and ΔsolH(NH₄NO₃) within 0.5 % in the UI.

## Known approximations (also shown in the UI)

- Davies activities only; no ion pairing (e.g. CuSO₄° — the model gives CuSO₄ 0.1 M pH ≈ 5.0, measured ≈ 4). No polynuclear hydrolysis.
- Rate constants, Ea, specific surface areas, particle radii, filter losses, retained water, cup heat-loss coefficients and all indicator/ion absorption band shapes are **estimates** (`est` in the data file).
- Colour fixes (v13): phenolphthalein turns pink only after losing two protons, so its fraction is 1/(1+10^(2·(pKa−pH))). The stock is colourless at pH 7, it starts to tint near 8.2 and is ≈70 % pink at 9.6, matching the 8.0–9.6 range. Fe²⁺ gets a UV charge-transfer tail (≈300 nm) besides its near-IR band, so it is pale green, not cyan. The Cu²⁺ band (800 nm) is narrower on the green side (σ 100 nm), so 1 M CuSO₄ is deep blue, not violet.
- Solutions use water's heat capacity and density 1 g/mL. Dissolution enthalpies are at infinite dilution.
- Cu–Cl complex colour on the bench keeps the earlier qualitative model.
- HNO₃ 6–10 M really gives NO + NO₂ mixtures; Mg/Zn/Fe + HNO₃ (N₂O, N₂, NH₄⁺) is flagged, not modelled. Davies activities are unreliable above I ≈ 0.5 M (flagged on the bench).
- NO₂ relaxation is slowed (τ 0.5 s) to be visible; catalase/KI/MnO₂ constants and overpotentials are estimates.
- Not yet modelled: visual meniscus/layering/diffusion and micro view on the main bench, CO₂ uptake by neutral/acidic solutions (pH < 8), instrument noise on bench readouts, volatility of acids other than HCl.

### Fire, sodium and ice on the bench (v15)

- **Stocks:**
  - Ethanol at 10/30/50/70/96 % v/v. It is a spectator for the solver, is volatile, and is not distilled.
  - Sodium: a 1 mmol (23 mg) piece.
  - Ice: a 5 g piece.
- **Tools:** lighter and flame-test loop (`dist/fire.js`). Drag the tool onto a sample; the nearest target within reach is highlighted while dragging.
- **Sodium:** `2Na + 2H2O → 2Na⁺ + 2OH⁻ + H2`, kinetic rule.
  - ΔH = −184.3 kJ/mol Na (ΔfH°, CRC). The rate (0.3 mmol/s, scaled by the water fraction in ethanol) is an estimate.
  - Dry sodium does nothing and reports "Thiếu điều kiện".
  - Pieces larger than 0.1 g trigger a safety warning.
- **Ice:** melts from the heat the vessel holds above 0 °C (ΔfusH 333.6 J/g, CRC; vessel 60 J/K) and stays at 0 °C while ice remains. In a dry vessel it melts slowly from room air (0.5 W/K, estimate).
- **Combustion vs emission:**
  - `ChemEngine.ignite()` burns only fuel above its flash point. Ethanol–water flash points are published values, rounded: 96 % ≈ 14 °C, 50 % ≈ 24 °C, 10 % ≈ 49 °C.
  - Burning products are C2H5OH + 3O2 → 2CO2 + 3H2O. O2 drawn from the room is booked in `v.airO2`, so atoms stay conserved. ~10 % of ΔcH° (−1367 kJ/mol, NIST) heats the liquid, capped at the mixture's boiling point. The 10 % fraction is an estimate.
  - The ethanol is used up: the liquid shrinks by the ethanol burned (46.07/0.789 mL/mol), CO2 and water vapour leave, and the flame goes out when the remaining mixture is below its flash point (96 % ethanol leaves a little water). Burning rate: pool value m″ ≈ 0.015 kg/(m²·s) = 0.033 mmol/(s·cm²) (Babrauskas, SFPE Handbook), scaled by the ethanol fraction, over the open surface from the bench geometry (a narrow neck burns only at its mouth). 30 mL of 96 % ethanol in a 250 mL beaker (≈31 cm²) burns ≈3.4 mL/min and goes out after ≈10 min with ≈1.4 mL left. Small pools burn somewhat slower than m″, so this is an upper estimate.
  - The 3D flame stands on the open surface, as wide as it, with height from Heskestad L = 0.235·Q^0.4 − 1.02·D (m, kW; capped at 160 mm), fading toward the tip.
  - The bench now runs the reaction step every tick for burning vessels, sodium and ice (before, a vessel off a heater never advanced).
  - Covering the vessel or dropping below the flash point puts the flame out.
  - H2 in a gas jar gives the pop test.
  - Salts and water report "no fuel".
  - The flame-test loop shows emission colours (`Science.flameColor`, NIST lines). Na masks other colours, the loop keeps contamination until it is dipped in HCl.
  - A burning ethanol flame is tinted by metal ions in the liquid (emission), never by "burning salt". Copper depends on the anion: with chloride, CuCl bands give blue–green/blue; without chloride (CuSO₄, Cu(NO₃)₂), the Cu I lines 510.6/515.3/521.8 nm (NIST ASD) and CuOH bands (≈525–555 nm, estimated) give green. A flame-test loop is cleaned in HCl, so its sample counts as the chloride. Ion-coloured flames are drawn more opaque than bare ethanol, which burns almost invisibly.
  - Burning metals is reported as not simulated.
- **Status line:** every vessel now reports one of "Thiếu điều kiện" (with what is missing), "Không có hiện tượng mới", or "Chưa được mô phỏng".

### CO₂ from room air (v16)

- **What happens:** an open vessel with pH ≥ 8 takes up CO₂ from the air (`ChemEngine.absorbCO2`), and the solver then re-equilibrates it:
  - limewater: Ca²⁺ + CO₃²⁻ → CaCO₃↓ (white film on the surface, haze, then a white bed), pH falls from 12.2 towards ≈ 9.6 once Ca²⁺ is used up;
  - NaOH → Na₂CO₃ → NaHCO₃ and Na₂CO₃ solutions: pH falls slowly, no visible change.
  - A lid stops it. CO₂ drawn from the air is booked in `v.airCO2`, so atoms stay conserved; the vessel's contents line shows the amount.
- **Rate (two-film model):** interface CO₂(aq) = kH·pCO₂ = 0.034 × 10^−3.4 M (same constants as the outgassing step).
  - Liquid film enhanced by CO₂ + OH⁻ → HCO₃⁻: E·kL = √(kL² + D·k·[OH⁻]) with k = 8.4 × 10³ L/(mol·s) (Pinsent et al. 1956) and D = 1.9 × 10⁻⁹ m²/s.
  - kL = 2 × 10⁻⁶ m/s (still surface), gas film kG = 0.004 m/s (still air, as in the crystallizer) and the open areas (beaker 20 cm² at 100 mL, tube 2, flask neck 4, bottle 5, cylinder 6) are estimates.
  - 50 mL of 0.01 M limewater in a 100 mL beaker absorbs ≈ 1.8 × 10⁻⁵ mmol/s at first.
- **Timing:** the bench runs this process at ×60 (1 s on the bench ≈ 1 min), like the other slow air processes, so the haze appears within about 10 s.
- **Turbidity:** suspended solid is drawn by concentration (≈ 0.3 mM of fine precipitate already clouds a 5 cm beaker, visual estimate). Settling is now first order, so a steady supply of new precipitate keeps a steady haze (same ~26 s to 90 % settled as before).
- **Not modelled:** uptake below pH 8 (purely physical, ≤ 1.4 × 10⁻⁵ M), temperature dependence of kH and k, and the slow CO₂ + CO₃²⁻ pathway.

### Closed vessels pop (v16)

- Pressure above 1 atm = trapped gas (ideal gas in the headspace) + warmed air + extra water vapour (Magnus formula) since the lid was closed.
- Above ≈ 0.5 atm a stopper or lid pops (2 atm for a screw-cap bottle); the gas goes to the room. Thresholds are estimates.
- Metal + acid still reacts at once when mixed, so in practice the pop comes from heating a stoppered vessel or from sodium still reacting after the lid is closed.

### Hydrochloric acid vapour and fumes (v17)

- **Data:** partial pressures of HCl and of H₂O over aqueous HCl from Perry's Chemical Engineers' Handbook, 7th ed., Tables 2-10 and 2-9 (p. 2-76), using the printed fit `log10 p[mmHg] = A − B/T` per wt % (the fit is within ≈5–20 % of the tables). Below 2 % HCl, p(HCl) ∝ w².
- **Composition:** free acid as an equivalent binary solution, c = √(H⁺·Cl⁻)/V. Wt % uses ρ ≈ 1 + 0.0158·c g/mL (matches 10/20/38 % within 1 %). Mixtures such as HCl + NaCl are therefore approximate.
- **Checks:** 6 M ≈ 20 % boils at ≈107 °C (azeotrope 20.2 %, 108.6 °C). 12 M ≈ 37 % gives p(HCl) ≈ 21 kPa at 25 °C (≈19 kPa at 20 °C in a supplier SDS) and boils at ≈55 °C (table: 61 °C at 36 %, 48 °C at 38 %).
- **Fumes:** visible acid mist is drawn when p(HCl) exceeds ≈3 mmHg. This threshold is an illustrative assumption: real fuming depends on air humidity. In practice 1–6 M acid never fumes at room temperature; 10–12 M acid does; hot 6 M acid does weakly. The fumes come from the mouth, are stronger for 1.5 s after opening, and stop once the vessel is closed or the acid has weakened.
- **Loss of matter:** an open vessel loses HCl as `J = k·A·p/(RT)` (k ≈ 3 mm/s for still room air, an estimate) on the 60× room-air clock. H⁺ and Cl⁻ leave as HCl gas into the room ledger. Each mmol also removes ≈0.020 mL of solution volume (apparent molar volume of HCl). When heated on a hotplate or bath, water leaves the same way with p(H₂O) of the solution, not of pure water. Dilute acid therefore concentrates toward the azeotrope and concentrated acid weakens toward it.
- **Boiling:** an HCl solution never rises above its own boiling point. The boiling bubbles follow that boiling point instead of a fixed 98 °C.
- **Closed vessels:** the rise of p(HCl) since sealing adds to the pop pressure.
- **Limits:** water uptake by concentrated acid from humid air, HCl absorption by other open vessels, and activity effects above ≈6 M (pH is shown as indicative only) are not modelled.

### Receiver, pouring and spills (v20)

- The receiver is chosen by right click, by a long press on touch screens, or with the 🎯 button. It is never replaced by the nearest vessel.
- **Tilt pouring (v22, `dist/vessel-geom.js`):** each vessel has a measured-style profile (radius vs height, ≈ mm). Volume sets the upright level from the profile's volume table. When tilted, the level line of the cross-section keeps the same liquid area, and `head` is how far that surface stands above the downhill lip.
  - **Flow:** liquid spills over the lip as a weir, Q = 0.62·(2/3)·√(2g)·b·h^1.5, with an effective lip width b ≈ min(2r, 1.6√(r·h)). Q is capped by the mouth as an orifice, 0.6·πr²·√(2gh). Narrow necks (r < 14 mm) pass under half of that and gurgle (the flow pulses), because air has to enter through the same opening. A bottle filled to the shoulder starts pouring between 0.9 and 1.2 rad, and a nearly empty one has to be tipped past horizontal.
  - **Jet:** it leaves the lip along the vessel axis at 0.9·√(2g·h) and falls on a parabola (g = 9.81 m/s²). It goes into the receiver only if it lands inside the opening; otherwise it lands on the bench where it falls. A steeper tilt gives a faster jet that lands farther. The drawn stream thins as it speeds up (continuity) and shows ripples where it enters a liquid; a few drips fall from the lip after it stops.
  - **Hands-free pouring:** the hold button and drag-to-pour tilt just enough for a head of about 6 mm (about 10–40 mL/s), keep the source where that jet lands mid-receiver, and stop when only a residue is left.
  - **Limits:** a 2-D cross-section stands in for the 3-D tilted volume, the exit-speed and discharge coefficients are textbook values, and there is no surface tension, dribbling down the outside, or splash loss.
- The stream lands in the receiver only when the mouth is over its opening; otherwise it falls on the bench as a puddle. Either way the source loses exactly what the receiver or puddle gains, solutes included.
- A full receiver takes the liquid in and mixes it; the same volume of mixture overflows onto the bench.
- Spills are logged as incidents with the lost volume and can be undone or wiped into a waste bottle or the trash ledger.

### Bunsen burner and flame tests (v21)

- **Burner state:** the air-hole opening goes from 0 (closed) to 1 (open). It is lit with the air hole closed, by the lighter or the 🔥 Châm đèn button.
- **Flame kinds (qualitative):**
  - Closed air hole: little premixed air, so combustion is incomplete. Glowing soot gives a luminous, wavy yellow flame that is cooler.
  - Open air hole: a non-luminous blue flame with a pale inner cone, hottest just above that cone.
  - The flame shape and colour shown are illustrative; no temperatures are displayed.
- **Flame test:** dip the loop in a salt (1 M LiCl, NaCl, KCl, CuCl₂ in the 🔥 Thử màu lửa setup), then drag it into the flame. The colour comes from the emission lines already in `science-data.js` (NIST ASD): Li 670.8 nm crimson, Na 589 nm yellow-orange, K 766/770 nm lilac, Cu CuCl bands blue-green.
  - In a yellow flame the soot glow hides the ion colour, and the bench says so.
  - An unclean loop keeps earlier elements: Na masks K, so look through cobalt glass. HCl cleans the loop.
- **New stock:** LiCl (Li⁺ is passed to the llnl.dat solver as `Li+`).
- **Limits:** Li₂CO₃ does not precipitate yet (no phase in the calibrated set); the burner does not heat vessels.
