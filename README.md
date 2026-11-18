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

The development server runs at `http://localhost:3000`. Routes include `/` (overview), `/login`, `/register`, `/dashboard`, and `/labs/:experimentId` (`/labs/titration`, `/labs/salt`, `/labs/crystallization`, `/labs/distillation`).

Copy `.env.example` to `.env` to configure optional integrations:
- `GEMINI_API_KEY` — enables Gemini AI evaluation in the Titration Evaluation Dossier (falls back to deterministic grading when omitted).
- `MONGODB_URI` & `MONGODB_DB_NAME` — connects persistent `users`, `sessions`, and `lab_runs` collections to MongoDB (falls back to `MemoryLabStore` when omitted or unreachable for local dev and Guest Mode).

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
- `npm test` — Runs unit tests (`tsx --test src/services/chemistryKinetics.test.ts server/models/titrationEvaluation.test.ts server/services/storeService.test.ts`)
- `npm run build` — Builds the client bundle into `dist/`
- `npm run clean` — Removes `dist/`

## Project Structure

```text
server.ts                             # Entry point (dotenv + Express bootstrap)
server/                               # Backend MVC + MongoDB persistence
  app.ts                              # Express app, DB init, auth middleware, /api mount, Vite dev / dist SPA fallback
  config/database.ts                  # MongoDB connection with MemoryLabStore fallback
  middleware/authMiddleware.ts        # HTTP-only session cookie parsing & requireAuth guard
  routes/                             # aiRoutes.ts, authRoutes.ts, labRunRoutes.ts
  controllers/                        # aiController.ts, authController.ts, labRunController.ts
  services/                           # geminiEvaluationService.ts, storeService.ts, storeService.test.ts
  models/
    authModels.ts                     # Zod schemas, scrypt password hashing, session token helpers
    labRunModels.ts                   # Lab run Zod schema & TypeScript record interface
    titrationEvaluation.ts            # Request schema & deterministic evaluation fallback
    titrationEvaluation.test.ts       # Backend schema & evaluation unit tests

src/
  App.tsx                             # React Router shell (/, /login, /register, /dashboard, /labs/:experimentId)
  main.tsx                            # React entry point
  index.css                           # Tailwind v4 theme, top-layer <dialog>, :user-invalid
  constants/experiments.ts            # Shared experiment metadata & route catalog
  context/AuthContext.tsx             # Session provider, login/register/logout, Guest Mode state
  pages/                              # LandingPage.tsx, AuthPage.tsx, DashboardPage.tsx, LabWorkbenchPage.tsx
  experiments/                        # Lazy-loaded experiment modules & custom hooks
    titration/                        # useTitrationLab.ts, TitrationWorkspace.tsx
    salt/                             # useSaltAnalysisLab.ts, SaltWorkspace.tsx
    crystallization/                  # useCrystallizationLab.ts, CrystallizationWorkspace.tsx
    distillation/                     # useDistillationLab.ts, DistillationWorkspace.tsx
  components/                         # Shared shell, modals, and 3D/HUD components
    salt/, crystallization/, distillation/
  services/                           # apiClient.ts, chemistry models, exports, audio, visibility, tests
  types/                              # lab.ts, salt.ts, crystallization.ts, distillation.ts

public/assets/aistudio/               # Static image assets
ROADMAP.md                            # 6-phase architecture & feature roadmap
DEVELOPMENT_WORKFLOW.md               # Canonical repo & verification rules
```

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
