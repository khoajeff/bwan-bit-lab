# BWAN phase changes — version 10

Updated 24 October 2026. The “Crystals & heat” / “Thử kết tinh / nhiệt” button adds
one of three prepared experiments without clearing the current bench. Study-mode
undo removes the added setup and restores the preceding material state.

## Supported processes

- KNO3 in water: warm to dissolve, cool to crystallise, add water or warm to
  redissolve. The setup starts with 8 g salt and 10 mL model water in a 50 mL beaker.
- NaCl in water: evaporate water, observe increasing saturation, collect crystals,
  redissolve a small sample and test with AgNO3. The setup has 3 g salt and 10 mL water.
- Dry NaHCO3: active heating in an open vessel above 110 °C gradually converts
  `2 NaHCO3 → Na2CO3 + CO2 + H2O(g)`. The 2 mmol setup yields at most 1 mmol of
  each product. Dry Na2CO3 can be dissolved and tested with acid or CaCl2.

The NaHCO3 temperature gate is an educational activation condition. Conversion
rate, evaporation rate, heating and cooling time are illustrative and accelerated;
none is a measured kinetic law. A wet or closed bicarbonate sample does not use
this dry thermal pathway. Cu(OH)2 decomposition from the previous version remains.

## Data and units

- [Universidad de Antofagasta, Nitrato de Potasio, table 3](https://intranetua.uantof.cl/salitre/Nitrato%20K.pdf):
  KNO3 solubility in **grams per 100 g water**, at 0, 10, …, 100 °C. The university
  document attributes this table to Perry and Chilton (1986).
- [Journal of Chemical & Engineering Data, 2020, DOI 10.1021/acs.jced.0c00402, table 3](https://pubs.acs.org/doi/10.1021/acs.jced.0c00402):
  IUPAC recommended NaCl saturation **molality**, converted to g/100 g water by
  multiplying by `58.44 / 10`. This is not grams per 100 g solution.
- [College of Alameda, Chemistry 1A experiment 7](https://alameda.edu/hubfs/2025-website-alameda/Chem%201B/Wednesday%20Chem%201A%20Experiments%20Schedule/Chem-1A-Exp.-7-Decomposition-of-Sodium-Carbonate.pdf):
  dry sodium bicarbonate decomposition and investigation of its solid product.

Linear interpolation is limited to 0–100 °C. The phase solver accepts one salt
in otherwise pure water with matching ion proportions. It does not extrapolate
the table or assign a pure crystal identity to arbitrary mixed residues.

The existing solvent convention is `1 mL ≈ 1 g water`. Dissolved salt does not
change the displayed volume; concentrated-solution volumes/densities are therefore
not quantitative predictions. Capacity in mmol is `g_per_100g * mL * 10 / molarMass`.

Small amounts of new salts can dissolve in dilute mixed samples and react further.
That approximation is bounded by a total dissolved-ion ceiling of 0.3 mmol/mL;
this is an implementation limit, **not a measured solubility or universal threshold**.
It does not model saturation of mixed salts. Carbonate acid reactions have their
own balanced stoichiometric rule.

## Material accounting and remaining limits

Crystallisation removes exactly the corresponding dissolved ions; redissolution
returns them. Filtration, stored samples, adding water and evaporation retain their
finite quantities. Open-vessel thermal gases move once into the environmental
ledger. Condensation transfers actual solvent into available receiver capacity.

Nucleation, supersaturation delay, crystal-growth kinetics, hydrates, mixed-salt
phase diagrams, pressure effects, melting and arbitrary thermal decomposition
remain unsupported. Pixel crystal shapes illustrate the phase; they are not
microscopy or a prediction of the specimen's morphology. Filtration remains ideal.

`node tests.cjs` includes source-unit conversion, zero-temperature handling,
cooling/warming reversibility, dry recovery, filtration and reuse, unsupported
mixtures, thermal yields/conditions, gas accounting, persistence, finite quick
water addition, guided buttons, heating-to-cooling attachment and setup undo.
