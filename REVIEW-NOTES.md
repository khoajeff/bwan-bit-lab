# Independent chemistry review — 23 October 2026

Scope: review of the previous `dist/app.js` / `dist/chemistry.js`, source checks, and acceptance criteria for the expanded educational model. This document is not a claim that every reaction or condition is simulated.

## Material problems in the previous model

- Copper hydroxide was stored as generic `solid.precip`, losing its chemical identity. Added acid never dissolved it, and its copper could not return to solution.
- Displacement produced `zincSalt` / `ironSalt` labels that subsequent reaction rules did not understand. Products must use the same species representation as stock reagents.
- Zn/Fe plus HCl was explicitly unsupported despite being a common reaction. A quiet simulation must distinguish unsupported combinations from verified absence of reaction.
- Solid samples were initialized as `1` without identifying mmol or mass. Display the amount, conserve it, and consume only the limiting amount.
- `transfer()` moved dissolved substances only. A precipitate could not be recovered and the UI did not explain whether pouring was decanting clear liquid or moving a suspension.
- The pH calculation only subtracted free strong acid and strong base. Bicarbonate, carbonate, ammonia, acetic acid, hydrolysing metal ions, and buffers need separate handling or an explicit approximate/unsupported label.
- Reaction log suppression used a permanent key per vessel. A reaction that reoccurred after reprecipitation could happen silently.
- The Cu–Cl function uses a selected visual coefficient, not a measured equilibrium constant. Its output must stay labelled qualitative; a broad accuracy claim is inappropriate.

## Bounded verified families and conditions

These are net ionic descriptions. Counterions must remain in the vessel, including in recovered products.

| Family | Supported target behavior | Conditions and traps |
|---|---|---|
| Strong acid–strong base | H⁺ + OH⁻ → H₂O | Use equivalents; H₂SO₄ cannot be treated as identical to monoprotic HCl at every concentration. Neutralization can be visually quiet. |
| Carbonate + acid | CO₃²⁻ + 2H⁺ → CO₂ + H₂O | First equivalent may produce HCO₃⁻ rather than immediate complete gas evolution. Track stoichiometry. |
| Bicarbonate + acid | HCO₃⁻ + H⁺ → CO₂ + H₂O | Bubbling consumes acid and bicarbonate; gas cannot remain available after it escapes an open vessel. |
| Metal + dilute nonoxidizing acid | Mg/Zn/Fe + 2H⁺ → Mg²⁺/Zn²⁺/Fe²⁺ + H₂ | Rates and coatings differ. Cu does not give the ordinary H₂ reaction with dilute HCl on the classroom timescale. Do not extend this rule blindly to nitric acid. [S1] |
| Hydroxide precipitation | Cu²⁺/Zn²⁺/Fe²⁺/Mg²⁺ + 2OH⁻; Fe³⁺/Al³⁺ + 3OH⁻ | Distinct solid identity, color and finite dissolved equilibrium are necessary. `Q > Ksp` determines precipitation, not mere coexistence of ions. [S2] |
| Acid dissolution | M(OH)ₙ + nH⁺ → Mⁿ⁺ + nH₂O | Acid first removes excess free OH⁻, then dissolves hydroxide. Recovered solid must work identically to newly formed solid. [S3, S4] |
| Aluminum amphoterism | Al(OH)₃ + OH⁻ ⇌ Al(OH)₄⁻ | White precipitate forms, dissolves in excess base, reappears during acid addition, then dissolves in excess acid. The university source has a missing coefficient in its molecular equation: use the balanced ionic equations. [S3] |
| Zinc amphoterism | Zn(OH)₂ + 2OH⁻ ⇌ Zn(OH)₄²⁻ | Excess 1 M NaOH dissolves the white precipitate; acid also dissolves it. This is different from aluminum's one additional OH⁻. [S4] |
| Chloride / sulfate / iodide precipitates | AgCl, BaSO₄, PbI₂ | Use measured solubility thresholds, charge and atoms, rather than a universal “swap ions” function. Group 1 and nitrate salts normally remain dissolved. [S2, S5] |
| Copper–chloride color | Hydrated Cu²⁺ ⇌ chloride-containing Cu(II) complexes | Concentrated HCl produces green; low chloride need not visibly change the blue. Quantitative colors need speciation/activity and optical calibration. [S6] |
| Copper–ammonia complex | Small NH₃ addition can yield Cu(OH)₂; excess yields deep blue complex | NH₃ is a weak base and ligand, not a bottle of free OH⁻. Acid protonates ammonia and changes complex stability. [S6] |
| Limewater and CO₂ | Ca(OH)₂ + CO₂ gives CaCO₃; enough additional CO₂ redissolves the precipitate | Must include bicarbonate / dissolved carbon balance. Heating can drive CO₂ out and precipitate CaCO₃ again; implement only when heating/gas exchange is available. [S7, S4] |
| Cu²⁺ plus iodide | 2Cu²⁺ + 4I⁻ → 2CuI(s) + I₂ | Brown appearance can mask pale CuI. Do not create nonexistent stable aqueous “CuI₂” by generic salt exchange. [S8] |
| Cu plus Fe³⁺ | Cu + 2Fe³⁺ → Cu²⁺ + 2Fe²⁺ | Iron(III) is an oxidant; an activity series based on Fe²⁺ cannot decide this combination. [S9] |

## Product recovery semantics

Unlocking a substance in a collection is a discovery record. It is not evidence that the vessel contains a pure bottled reagent. “Keep this sample” should copy or move the actual finite composition, remaining amount, volume, pH-related species and solids. Label mixed products as mixtures. If pure stock bottles become available after discovery, explicitly describe that as an educational reward, not separation or purification.

Recovered filtrate and recovered precipitate require an actual separation operation. Never transfer an insoluble solid by a pipette unless the action is explicitly sampling a suspension. If gases are not collectable, journal them but do not silently add unlimited reusable gas stock.

## Required regression sequences

1. CuSO₄ → add NaOH → blue Cu(OH)₂ → add sufficient HCl → dissolve → add Zn → copper solid. Preserve Cu, Zn, sulfate and chloride.
2. AlCl₃ → limited NaOH → white hydroxide → excess NaOH → clear aluminate → gradual HCl → hydroxide → excess HCl → clear Al³⁺.
3. ZnSO₄ → NaOH → white hydroxide → excess NaOH → zincate → acid reversal. Do not use aluminum's OH⁻ ratio.
4. Carbonate + one acid equivalent versus two equivalents: preserve inorganic carbon, do not emit twice the available CO₂.
5. Limewater + some CO₂ → white solid; much more CO₂ → dissolve. Avoid a loop that both precipitates and dissolves indefinitely.
6. AgNO₃ + NaCl → AgCl; fresh liquid aliquot and recovered solid remain different phases. AgCl must not disappear merely because more water is poured in unless solubility actually permits.
7. Cu + dilute HCl → no ordinary H₂ reaction; Zn + dilute HCl → H₂; Zn/Cu²⁺ → Cu; Cu/Fe³⁺ → Fe²⁺ and Cu²⁺.
8. Repeat a reaction in the same vessel after dissolution; the observation should be logged again where meaningful.
9. All state changes: finite nonnegative volume and amounts; charge balance; conserved elements excluding explicitly emitted gas; capacity limit; transfer cannot create or duplicate matter.
10. Saving and reopening the page preserves full composition and finite recovered samples; legacy save migration cannot turn all old precipitate into unrelated material.

## Deliberate limitations to expose

No bounded rule library can warrant “all reactions, all phenomena.” Separate “supported, no visible reaction under these conditions” from “not yet modelled.” State temperature and aqueous conditions. Approximate pH must be labelled if the model omits weak acid/base equilibria or hydrolysis. A color rendering does not prove a quantitative equilibrium model. Acid/metal reactions with passivation or oxidizing acids need individual verified rules; mark unsupported rather than inventing H₂. Complex mixtures may have competing pathways and kinetics outside the teaching model.

## Sources consulted

- **S1:** Royal Society of Chemistry, *Microscale reactions of metals with acids*: https://edu.rsc.org/experiments/microscale-reactions-of-metals-with-acids/509.article
- **S2:** OpenStax / Rice University, *Precipitation and Dissolution*: https://openstax.org/books/chemistry-atoms-first-2e/pages/15-1-precipitation-and-dissolution
- **S3:** University of Colorado Boulder, *E760: Acid Base – Amphoterism of Aluminum Hydroxide*: https://www.colorado.edu/lab/lecture-demo-manual/e760-acid-base-amphoterism-aluminum-hydroxide
- **S4:** University of Sydney, *Chemistry Lecture Demonstrations*, demonstrations 5.5 and 9.11: https://scilearn.sydney.edu.au/fychemistry/demonstrations/files/fullset.pdf
- **S5:** California State University, Dominguez Hills, *Solubility Rules*: https://www2.csudh.edu/oliver/chemdata/solrules.htm
- **S6:** University of Washington, *Copper Complexes*: https://chem.washington.edu/lecture-demos/copper-complexes
- **S7:** University of Wisconsin–Madison, *Reaction Between Carbon Dioxide and Limewater*: https://demolab.chem.wisc.edu/aqueous-equilibrium-and-precipitation-reactions-reactions-between-carbon-dioxide-and-limewater/
- **S8:** Royal Society of Chemistry, *Investigating redox reactions on a microscale*: https://edu.rsc.org/experiments/investigating-redox-reactions-on-a-microscale/511.article
- **S9:** Cambridge International, *9701/04/SP/16 specimen paper*, question on copper etching with FeCl₃: https://www.cambridgeinternational.org/images/164950-2016-specimen-paper-4.pdf

Sources support phenomena and conditions; source availability alone does not validate implementation, measured rate constants, equilibrium constants or visual color calibration.
