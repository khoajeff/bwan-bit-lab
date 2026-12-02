# BITLAB chemistry coverage and provenance

Updated 24 October 2026. The source-backed teaching model contains 42 stock materials, 19 precipitation equilibria, 45 stoichiometric rules, two binary crystallisation models and 67 reaction-book entries (including qualitative Cu–Cl colour). These counts describe implemented rules, not all reactions in chemistry. Phase-change data and limits are in [PHASES.md](PHASES.md).

## Representation and API

`dist/engine.js` exposes browser `ChemEngine` and CommonJS exports. Amounts are mmol, liquid volume is mL, input concentrations mol/L. Species have explicit elements, charge, phase and identity. Vessels store `ions`, `solid`, and `gas`; `water` is solvent stoichiometry bookkeeping, not a prediction of volume change. Workbench operations vent open-vessel gas into the environmental ledger; supported closed-vessel gas can enter a finite collector.

- `catalogue`, `species`, `reactionBook`, `rules`, `precipitates`: inspectable definitions and source URLs.
- `create(id, volume, molarity)`, `prepare(vessel)`: create/migrate state.
- `react(vessel, {temperature, heated})`: mutate and return equation/observation/product events.
- `transfer(from, to, mL, conditions)`: transfer dissolved ions, not settled solid; obey capacity and available volume.
- `addSolid`, `appearance`, `describe`, `unknownStatus`, `copperState`, `inventory` support the UI and checks.

## Sources and decisions

1. University of British Columbia, [Ksp table at 25 °C](https://groups.chem.ubc.ca/courseware/pH/kspdata.html): AgCl/AgBr/AgI, sulfates, carbonates, Fe hydroxides and Mg(OH)2. Values can differ among compilations and solid forms; source is attached to each equilibrium.
2. University of Wisconsin–Madison, [Ksp compilation](https://www2.chem.wisc.edu/deptfiles/genchem/tables/KspTable.htm): Al/Zn/Cu hydroxides, calcium hydroxide and silver sulfate. For Ag2O the table's Ag+·OH− convention is squared for the 2Ag+ + 2OH− stoichiometry used here; water is included in atom accounting.
3. University of Colorado Boulder, [Al hydroxide amphoterism](https://www.colorado.edu/lab/lecture-demo-manual/e760-acid-base-amphoterism-aluminum-hydroxide): precipitation, dissolution in excess base and acid reversal. The published molecular equation omits a spectator coefficient; this implementation uses balanced ionic equations.
4. University of Helsinki, [Water and hydroxide ion](https://blogs.helsinki.fi/inorganic-kvali/water-and-hydroxide-ion/): hydroxides, oxide formation and zinc hydroxo complexes. Amphoterism is implemented as a qualitative, stoichiometric excess-reagent model, not a calibrated speciation solver.
5. University of Washington, [Bicarbonate fizz](https://chem.washington.edu/lecture-demos/bicarbonate-fizz): bicarbonate plus HCl evolves CO2. The source page's displayed reaction omits acid; code uses the balanced net ionic reaction.
6. University of Washington, [Zn/Cu replacement](https://chem.washington.edu/lecture-demos/replacement-reaction-copper-zinc) and [Cu/Ag replacement](https://chem.washington.edu/lecture-demos/replacement-reaction-silver-copper): metal deposition and dissolved products. The [OpenStax electrode potential chapter](https://openstax.org/books/chemistry-2e/pages/17-3-electrode-and-cell-potentials) supports ordering within the implemented metal set.
7. RSC, [Metals with acids](https://edu.rsc.org/experiments/microscale-reactions-of-metals-with-acids/509.article): nonoxidizing acid/metal family. Nitrate-containing acidic metal mixtures are conservatively marked partial and do not use the ordinary H2 rule.
8. UC Davis, [Chemistry 2B laboratory manual, pp. 39–46](https://chemistry.ucdavis.edu/sites/g/files/dgvnsk196/files/inline-files/CHE%202B%20Student%20Lab%20Manual%20S2022.pdf): copper compounds change across precipitation, heating, acid dissolution and metal recovery. Temperature here is an activation control, not a measured kinetic or calorimetric model.
9. University of Washington, [Copper complexes](https://chem.washington.edu/lecture-demos/copper-complexes): concentrated chloride produces green colours. The existing two-complex colour approximation remains explicitly uncalibrated (visual K=0.015); RGB output is not experimental data.
10. Cambridge International, [9701 specimen paper, copper etching question](https://www.cambridgeinternational.org/images/164950-2016-specimen-paper-4.pdf): Cu plus Fe(III). Stoichiometric product amounts also pass atom/charge tests.
11. Pearson Edexcel, [Chemistry sample assessments](https://qualifications.pearson.com/content/dam/pdf/A%20Level/Chemistry/2015/Specification%20and%20sample%20assessments/A-level-Chemistry-2015-SAMs.pdf): Cu(II)/iodide gives CuI and iodine, not CuI2.
12. Wisconsin/ACS, [Aqueous Fe(III) reactions](https://www2.chem.wisc.edu/deptfiles/genchem/lab/ccaold/main/fe3x/page1.htm): Fe(III)/iodide and carbonate/hydroxide phenomena. Ferric carbonate is represented by hydroxide formation and CO2 evolution, not a stable Fe2(CO3)3 salt.
13. OpenStax, [pH](https://openstax.org/books/chemistry-2e/pages/14-2-ph-and-poh) and [acid/base strength](https://openstax.org/books/chemistry-2e/pages/14-3-relative-strengths-of-acids-and-bases): strong acid/base equivalents and carbonate proton-transfer relationships.

## Verified behavior and practical limits

`node engine-tests.cjs` checks all 903 unordered stock pairs (including identical stocks) for finite nonnegative quantities and atom/charge conservation. All 45 rule equations are independently balanced by species metadata. Targeted tests cover limiting reagent quantities, Cu hydroxide → acid → displacement → Zn hydroxide, Al/Zn amphoteric sequences, carbonate proton equivalents, Cu versus Zn in HCl, heating, pipette capacity, chloride colour reversal and legacy migration. Additional phase tests cover crystallisation, redissolution, bicarbonate thermal yields and reuse. Passing mass balance is necessary but does not establish a full thermodynamic prediction.

Browser QA exercised selecting a receiver, precipitating Cu(OH)2, filtering a finite 1.205 mmol specimen into the personal library, withdrawing it, converting it to CuO under heat and dissolving that product into acid. Discovery records are automatic; reusable stock is the actual saved mixture, with spectator ions and impurities. Filtering is an idealized phase separation. Gases emitted from open vessels are journaled, not collected into infinite bottles.

The engine is a bounded aqueous teaching library. It omits most organic chemistry, catalysis, measured kinetics, dissolved CO2 gas absorption/limewater reversal, oxidation by air, passivation, many weak acid/base equilibria and activity corrections. Cu/Zn/Mg/Al carbonate mixtures beyond the supported cases, silver chloride complexing at high chloride, oxidizing-acid mixtures and unsupported heating receive partial-model notices. Al/Zn hydroxo complex distributions are qualitative; all Ksp data remain at 25 °C. Colour/thermal animations are illustrative. Highly mixed systems may take competing pathways not described by this rule order.

The older saved model omitted spectator ions and could not preserve original compound identities. Migration keeps a backup in the old storage key and flags inferred counterions visibly. New samples preserve explicit species and quantities.
