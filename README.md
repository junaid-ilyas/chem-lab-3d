# ChemLab 3D

Interactive 3D virtual chemistry laboratory built with React, Three.js, Vite, Express, and Node.js.

## Experiments

1. **01 Titration** — Acid-base neutralization (`0.100 M HCl` and `0.100 M CH₃COOH` with `0.100 M NaOH`) in Guided Practice and Unknown Challenge modes (`Sample A`, `Sample B`, `Sample C`). Includes 5 indicators (`Phenolphthalein`, `Bromothymol Blue`, `Methyl Orange`, plus educational redox-only visuals `Starch` and `KMnO₄`), burette meniscus parallax simulation, half-drop fractionation (`0.025 mL`), real-time `pH` and `dpH/dV` plotting, CSV/notebook export, and AI-assisted evaluation (`/api/ai/evaluate-titration`).
2. **02 Salt Analysis** — Qualitative inorganic analysis on a 4-tube rack with preset salt loadouts, a distilled-water negative control, and Unknown Salt forensic exams (`SAMPLE-X01` to `SAMPLE-X05`). Supports interactive nichrome-wire flame spectroscopy, Bunsen air-vane control, dropwise/excess wet reagent tests (`NaOH`, `NH₄OH`, `Dil. HCl`, `BaCl₂`, `AgNO₃`), precipitate and gas-effervescence macro views, solubility matrix reference, and `.txt` forensic report export.
3. **03 Crystallization** — Recrystallization of `CuSO₄·5H₂O`, `Benzoic Acid`, `KNO₃`, and `Potassium Alum`. Simulates heating and boil-off, hot gravity filtration, slow-bench vs. ice-bath cooling, seeding, vacuum filtration, cold solvent washing, watch-glass weighing, solubility curves, crystal morphology views, and `.txt` dossier export.
4. **04 Distillation** — Simple (`N = 1`) and Vigreux fractional (`N = 5`) distillation of binary mixtures (`Acetone–Water`, `Methanol–Water`, `Ethanol–Water`, `Hexane–Toluene`) plus Unknown Blend challenges (`DIST-X1` to `DIST-X3`). Tracks pot/head temperatures, condenser cooling water, boiling chips, `Forerun`/`Heart`/`Tail` receiver cuts, refractive index (`n_D^20`), VLE phase curves, and CSV/forensic report export.

## Requirements

- Node.js `>= 20.19.0`
- npm (included with Node.js)

## Install and Run

```sh
npm install
npm run dev
```

The development server runs at `http://localhost:3000`. To enable Gemini AI evaluation in the Titration Evaluation Dossier, copy `.env.example` to `.env` and set `GEMINI_API_KEY` (without a key, the server uses its deterministic fallback evaluation).

## Build and Production

```sh
npm run build
npm start
```

Set `NODE_ENV=production` when starting the server to serve the built app from `dist`. For example, in PowerShell:

```powershell
$env:NODE_ENV = "production"
npm start
```

## Verification & Utility Scripts

- `npm run lint` — Type-checks the project with `tsc --noEmit`
- `npm test` — Runs unit tests (`tsx --test src/services/chemistryKinetics.test.ts`)
- `npm run build` — Builds the client bundle into `dist/`
- `npm run clean` — Removes `dist/`

## Titration pH Model

The titration simulation calculates pH from charge balance and acid/base equilibrium for monoprotic HCl or acetic acid titrated with NaOH. It reports pH as hydrogen-ion activity and uses the Davies equation to estimate monovalent-ion activity coefficients:

```text
pH = -log10(a_H+)
I = 0.5 * sum(c_i * z_i^2)
log10(gamma) = -0.509 * (sqrt(I) / (1 + sqrt(I)) - 0.3 * I)
```

The current model assumes 25 °C, `Kw = 1.0e-14`, an acetic-acid `Ka = 1.75e-5`, and an activity coefficient of 1 for neutral acetic acid. It solves charge balance and iterates the ionic strength with the activity coefficient. It rejects ionic strengths above `0.5 mol/L`, outside the intended range of this approximation.

For HCl, charge balance is `[H+] + [Na+] = [OH-] + [Cl-]`. For acetic acid, the model also applies `Ka = a_H+ * a_Ac- / [HAc]` and acid mass balance `[HAc] + [Ac-] = C_acid,total`. Water uses `Kw = a_H+ * a_OH-`. The model solves these relationships numerically and uses the resulting hydrogen-ion activity for pH.

Useful reference outputs from the current model at 25 °C:

| System | Titrant added | Model pH |
| --- | ---: | ---: |
| 25.00 mL 0.100 M HCl + 0.100 M NaOH | 0.00 mL | 1.107 |
| Same HCl titration | 24.90 mL | 3.784 |
| Same HCl titration | 25.00 mL | 7.000 |
| Same HCl titration | 25.10 mL | 10.215 |
| 25.00 mL 0.100 M acetic acid + 0.100 M NaOH | 0.00 mL | 2.881 |
| Same acetic acid titration | 12.50 mL | 4.684 |
| Same acetic acid titration | 25.00 mL | 8.643 |

These are software reference points for regression tests, not independently measured validation results.

This is a theoretical educational model, not a calibrated pH meter or an experimentally validated accuracy claim. The Davies correction improves on ideal-concentration calculations at moderate dilution, but does not model temperature changes, electrode calibration and junction potentials, or uncertainty in prepared solutions and delivered volumes. The reference tests check implementation values for this model; they do not establish experimental accuracy. Practical accuracy claims require comparison with calibrated experimental measurements.
