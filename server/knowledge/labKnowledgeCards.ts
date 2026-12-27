import { CopilotExperiment } from '../models/copilotModels';

export interface LabKnowledgeCard {
  /** Always injected into Copilot context — strictly zero exam spoilers. */
  examSafeBrief: string;
  /** Strictly excluded whenever isUnknownExam === true. */
  guidedOnlyNotes: string;
}

/**
 * Curated static per-lab knowledge cards (Zero-RAG architecture).
 * Keeps system grounding fast, deterministic, version-controlled, and
 * strictly partitioned between Exam Safe and Guided Practice contexts.
 */
export const LAB_KNOWLEDGE_CARDS: Record<CopilotExperiment, LabKnowledgeCard> = {
  titration: {
    examSafeBrief: `TITRATION BENCH REFERENCE (EXAM-SAFE):
- Apparatus & Controls: 50.0 mL volumetric burette (0.05 mL graduations; supports burette refill when cumulative volume exceeds 50.0 mL), 250 mL Erlenmeyer flask on magnetic stir plate (keep stirrer ON during dispensing), optional calculated pH meter (hidden in Strict Optical exam mode), and Meniscus Zoom Box.
- Parallax Rigor: Always read the bottom of the aqueous meniscus at 0.0° eye level. Reading from above the meniscus yields an artificially low volume reading; reading from below yields an artificially high reading. Viewing tilt > 1.5° while dispensing reduces analytical integrity score.
- Delivery Technique: Use STREAM only in the flat early region well before equivalence. Switch to DROPWISE (0.05 mL/drop) and hanging half-drop touch-off (0.025 mL) as the indicator color flash lingers longer in the flask.
- Equilibrium & Indicators: An acid-base indicator works accurately when its transition window (roughly pKa +/- 1) overlaps the steepest vertical pH inflection at the equivalence point.
  • Phenolphthalein: colorless (< 8.2) -> faint blush pink (8.2–8.6) -> magenta (> 10.0), pKa 9.30.
  • Bromothymol Blue: yellow (< 6.0) -> emerald green (6.8–7.2) -> royal blue (> 7.6), pKa 7.00.
  • Methyl Orange: red (< 3.1) -> orange (3.7) -> yellow (> 4.4), pKa 3.70.
  • Starch is an iodometric redox indicator (never valid for acid-base neutralization).
  • KMnO4 acts as its own redox self-indicator in acidic permanganate-oxalate titrations.
- Stoichiometry Principles: At equivalence, moles of reactive equivalents are equal: n_titrant * V_eq * C_titrant = n_analyte * V_analyte * C_analyte. Standard bench titrant concentration is 0.100 M NaOH (or 0.100 M KMnO4 for redox oxalate) with a 25.00 mL analyte aliquot unless otherwise stated.`,

    guidedOnlyNotes: `TITRATION GUIDED PRACTICE ANALYTE PROFILES (GUIDED MODE ONLY):
- Strong monoprotic HCl (0.100 M, 25.00 mL + 0.100 M NaOH): 1:1 stoichiometry, V_eq = 25.00 mL, initial pH ~1.05, sharp vertical cliff pH 4->10, equivalence pH = 7.00. Optimal indicators: Phenolphthalein or Bromothymol Blue.
- Weak monoprotic CH3COOH (pKa 4.76, 0.100 M, 25.00 mL + 0.100 M NaOH): 1:1 stoichiometry, V_eq = 25.00 mL, buffer plateau around pH = pKa at half-equivalence (12.50 mL), basic equivalence pH ~8.64 (acetate hydrolysis). Optimal indicator: Phenolphthalein (Methyl Orange transitions far too early; BTB transitions ~0.4 mL early).
- Diprotic H2SO4 (0.100 M, 25.00 mL + 0.100 M NaOH): H2SO4 + 2 NaOH -> Na2SO4 + 2 H2O; total equivalence at V_eq = 50.00 mL (pH ~7.15). Refill burette if pushing past 50.0 mL.
- Triprotic H3PO4 (0.100 M, 25.00 mL + 0.100 M NaOH): Stepwise buffer/equivalence inflections at 25.00 mL (H2PO4-, pH ~4.55), 50.00 mL (HPO4^2-, pH ~9.7, detected by phenolphthalein), and 75.00 mL total neutralization (requires burette refill after 50.0 mL).
- Redox Oxalic Acid H2C2O4 (0.100 M, 25.00 mL + 0.100 M KMnO4 in H2SO4): 2 MnO4- + 5 C2O4^2- + 16 H+ -> 2 Mn2+ + 10 CO2 + 8 H2O. Stoichiometry ratio 2:5 gives V_eq = 10.00 mL. Solution remains strongly acidic (pH ~1); use KMnO4 self-indication (persistent faint pink endpoint).`,
  },

  salt: {
    examSafeBrief: `QUALITATIVE SALT ANALYSIS BENCH REFERENCE (EXAM-SAFE):
- Apparatus & Controls: 4-slot test tube rack, reagent watch glass, Bunsen burner with adjustable air collar (safety yellow <= 15° vs. roaring blue oxidizing flame at 65°), nichrome flame loop wand, and precision dropper pipette (dropwise vs. excess).
- Flame Test Rigor: Always open the Bunsen air collar to an oxidizing blue flame before running flame spectroscopy; luminous yellow carbon soot from a closed collar obscures weak emission lines. Flame tests alone cannot identify non-emitting cations or any anion.
- Wet Reagent Logic:
  • Cumulative Stoichiometry: Adding >= 3 dropwise aliquots escalates to excess reagent behavior, or toggle directly to Excess mode.
  • Multi-Precipitate Conservation: Dissolving a soluble complex or amphoteric hydroxide in excess reagent leaves insoluble salts intact in the tube.
  • Alkali Screening (NaOH vs. NH4OH): Distinguishes insoluble hydroxides, amphoteric hydroxides (dissolve in excess strong base), ammine-complex formers (dissolve in excess aqueous ammonia), and volatile alkaline gas evolution.
  • Acid & Anion Screening: Dilute acid tests for effervescence (gas evolution) and verifies whether a precipitate is acid-soluble vs. acid-insoluble. Barium and silver salt reagents screen sulfate/carbonate vs. halide/carbonate precipitates; verify halide precipitates with aqueous ammonia solubility and confirm nitrate via the junction ring test (FeSO4 + conc. H2SO4).
- Elimination Strategy: Always pair a dry/flame check with both a cation alkali test and an anion confirmatory test before drawing a final conclusion.`,

    guidedOnlyNotes: `QUALITATIVE SALT ANALYSIS GUIDED REFERENCE (GUIDED MODE ONLY):
- Flame Emissions (oxidizing blue flame): Cu2+ Emerald Green (515.2 nm), Ba2+ Apple Green (524.2 nm), Na+ Intense Golden Yellow (589.0 nm), Ca2+ Brick Red (622.0 nm), K+ Lilac/Violet (766.5 nm). Fe3+, Al3+, Zn2+, NH4+, and H2O blank show no characteristic flame color.
- Key Cation Wet Signatures:
  • Cu2+: pale blue gelatinous Cu(OH)2; insoluble in excess NaOH, dissolves in excess NH4OH to deep royal-blue [Cu(NH3)4]2+.
  • Fe3+: reddish-brown gelatinous Fe(OH)3; insoluble in both excess NaOH and excess NH4OH.
  • Al3+: white gelatinous Al(OH)3; amphoteric — dissolves in excess NaOH ([Al(OH)4]-), remains insoluble in excess NH4OH.
  • Zn2+: white gelatinous Zn(OH)2; dissolves in BOTH excess NaOH ([Zn(OH)4]2-) and excess NH4OH ([Zn(NH3)4]2+).
  • Ca2+: faint white Ca(OH)2 in excess NaOH, no ppt with NH4OH, sparing white CaSO4 with Dil. H2SO4.
  • Ba2+: dense white BaSO4 with Dil. H2SO4 (insoluble in acids).
  • NH4+: no precipitate with NaOH, evolves pungent NH3 gas.
- Key Anion Wet Signatures:
  • CO3^2-: brisk CO2 effervescence with Dil. HCl or Dil. H2SO4; BaCO3/Ag2CO3 dissolve in dilute acid with CO2 gas.
  • SO4^2-: dense white BaSO4 with BaCl2, completely insoluble in Dil. HCl.
  • Cl-: curdy white AgCl with AgNO3, insoluble in Dil. HCl, dissolves completely in NH4OH to [Ag(NH3)2]+.
  • NO3-: all simple salts soluble; positive Brown Ring Test forms dark brown [Fe(H2O)5(NO)]2+ junction ring.`,
  },

  crystallization: {
    examSafeBrief: `RECRYSTALLIZATION BENCH REFERENCE (EXAM-SAFE):
- Apparatus & Workflow: Gas burner (OFF / LOW 350 W / HIGH 750 W), tripod & ceramic wire gauze, 250 mL dissolution beaker, optional ice-water bath, Buchner vacuum filtration assembly, and analytical watch-glass balance.
- 5-Stage Protocol:
  1. Minimum Hot Solvent Dissolution: Heat solvent and dissolve crude solid using the minimum volume of hot solvent needed so the hot solution is near saturation without boiling dry. Excess solvent permanently lowers final crystal recovery because more solute stays dissolved in the cold mother liquor.
  2. Hot Gravity Filtration: Perform ONLY after target solute is fully dissolved while still hot; removes insoluble grit/charcoal without trapping undissolved product on the filter paper.
  3. Controlled Cooling & Nucleation: Cool slowly on the bench first to allow ordered lattice growth and exclude soluble impurities; optionally add a seed crystal if supersaturated without nucleating, then chill in an ice bath near the end to maximize yield. Quenching directly from near boiling into ice favors rapid micro-crystals with occluded impurities.
  4. Vacuum Filtration & Ice-Cold Wash: Isolate crystals on the Buchner funnel, then rinse the filter cake with a small volume of ice-cold solvent to displace impurity-laden mother liquor without redissolving the crop.
  5. Weighing & Purity Audit: Weigh dry crystal crop on a tared watch glass; compare percent recovery against theoretical yield = (m_pure - S(T_final) * V_solvent / 100).
- Soluble vs. Insoluble Impurities: Over-boiling too much water off risks pushing a soluble impurity above its own cold solubility limit, causing co-crystallization. Adding solvent while cool and undersaturated redissolves already-formed crystals.`,

    guidedOnlyNotes: `CRYSTALLIZATION GUIDED SOLUTE PROFILES (GUIDED MODE ONLY):
- Copper(II) Sulfate Pentahydrate (CuSO4·5H2O): vivid blue triclinic prisms; crude 32.0 g (82.5% pure) with insoluble silica sand & Fe(II) traces; hydrate thermal verification (dehydration ~110 °C).
- Benzoic Acid (C6H5COOH): white acicular needles; CRC solubility 0.17 g/100 mL at 0 °C, 0.29 g at 20 °C, 6.80 g at 95–100 °C; crude 5.0 g (84.0% pure) with charcoal grit; organic capillary melting point 122.3 °C (sharp range confirms high purity).
- Potassium Nitrate (KNO3): white orthorhombic prisms; very steep curve (~13.3 g at 0 °C to ~246 g at 100 °C); crude 30.0 g (80.0% pure) contaminated with soluble NaCl (35.7 g/100 mL at 0 °C) — avoid boiling solvent below ~17 mL or NaCl will co-crystallize!
- Potassium Alum (KAl(SO4)2·12H2O): clear octahedral gems; CRC solubility 5.7 g/100 mL at 0 °C, 11.4 g at 20 °C, 151 g at 92.5 °C; crude 20.0 g (85.0% pure); CAUTION: melts in its own water of crystallization above 92.5 °C (keep heating controlled!).`,
  },

  distillation: {
    examSafeBrief: `DISTILLATION BENCH REFERENCE (EXAM-SAFE):
- Apparatus & Safety Checklist: Electric heating mantle (0–100% power), 250 mL boiling flask, porous boiling chips, Simple head (N = 1 stage) or Vigreux fractionating column (N = 5 theoretical plates) with adjustable Reflux Ratio (R = 0.5–10.0), still-head vapor thermometer, Liebig counter-current condenser, and 3-port cow receiver (Forerun / Heart / Tail).
- Mandatory Safety Rules:
  1. Add porcelain boiling chips BEFORE heating to prevent superheating and violent bumping.
  2. Turn Liebig condenser cooling water ON BEFORE boiling begins to avoid uncondensed vapor loss.
  3. Never distill to dryness (thermal dry-stop interlock triggers at <= 6.0 mL pot heel).
- Thermodynamic & Cutting Principles:
  • Pot vs. Head Temperature: Pot temperature reflects the boiling liquid mixture (bubble point), whereas the still-head thermometer reads the vapor actually reaching the condenser. Head temperature stays near ambient until the vapor front reaches the still head, holds steady during a pure/azeotropic plateau, and rises sharply during transition to the less volatile component.
  • Theoretical Plates & Reflux Ratio: More equilibrium stages (Vigreux N = 5) and higher reflux ratios (R = 5–8) enrich overhead vapor in the more volatile component at the cost of slower takeoff rate.
  • Receiver Cut Strategy: Collect the initial stabilizing distillate in Forerun, rotate to Heart once head temperature settles on a flat plateau, and rotate to Tail as soon as head temperature climbs noticeably above the plateau.
  • Refractometry: Refractive index (n_D^20) of each receiver cut provides an independent analytical measure of composition alongside the T(V) boiling curve.`,

    guidedOnlyNotes: `DISTILLATION GUIDED MIXTURE PROFILES (GUIDED MODE ONLY):
- Acetone–Water (bp 56.05 °C / 100.0 °C, ΔT = 44.0 °C): Zeotropic, wide boiling gap; separates cleanly even with simple distillation, sharper plateau with fractional column. n_D^20: acetone 1.3588, water 1.3330.
- Methanol–Water (bp 64.7 °C / 100.0 °C, ΔT = 35.3 °C): Zeotropic aqueous alcohol; Vigreux fractional column (N = 5) significantly sharpens the 64.7 °C heart cut. n_D^20: methanol 1.3284, water 1.3330.
- Ethanol–Water (bp 78.37 °C / 100.0 °C): Minimum-boiling homogeneous AZEOTROPE at x_EtOH = 0.894 mol frac (95.6 wt%) and T = 78.15 °C. Even infinite plates/reflux cannot exceed 89.4 mol% EtOH by ordinary atmospheric distillation! Use Fractional N = 5 with higher reflux (R >= 5) and careful heart-cutting to approach the azeotropic ceiling cleanly.
- Hexane–Toluene (bp 68.7 °C / 110.6 °C, ΔT = 41.9 °C): Near-ideal hydrocarbon pair; strong refractive index contrast (hexane 1.3749 vs. toluene 1.4969) makes Abbe refractometry highly sensitive.`,
  },
};

export function getKnowledgeCardForPrompt(
  experiment: CopilotExperiment,
  isUnknownExam: boolean
): string {
  const card = LAB_KNOWLEDGE_CARDS[experiment];
  if (isUnknownExam) {
    return card.examSafeBrief;
  }
  return `${card.examSafeBrief}\n\n${card.guidedOnlyNotes}`;
}
