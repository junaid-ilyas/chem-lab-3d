# ChemLab 3D

Interactive 3D virtual chemistry laboratory built with React, Three.js, Vite 8 (Rolldown), Express, and Node.js.

## Experiments & Apparatus Builder

All four experiments share a **Dual-Mode Live 3D Apparatus Builder** (`Pre-Assembled` vs. `Build Rig`) with drag-and-drop or click-to-mount 3D socket snapping, dependency DAG validation (prerequisite & reverse-unmount safety checks), Auto-Assemble Next Step, and cross-lab rig-readiness gating.

1. **01 Titration** — Acid-base neutralization (`0.100 M HCl` and `0.100 M CH₃COOH` with `0.100 M NaOH`) in Guided Practice and Unknown Challenge modes (`Sample A`, `Sample B`, `Sample C`). Powered by a 25 °C charge-balance equilibrium solver with Davies activity correction, 5 indicators (`Phenolphthalein`, `Bromothymol Blue`, `Methyl Orange`, plus educational redox-only visuals `Starch` and `KMnO₄`), signed optical meniscus parallax simulation, half-drop fractionation (`0.025 mL`), real-time `pH` and `dpH/dV` plotting, formula-safe CSV export, and AI-assisted evaluation (`/api/ai/evaluate-titration`).
2. **02 Salt Analysis** — Qualitative inorganic analysis on a 4-tube rack with **10 curated binary salt presets**, a distilled-water negative control, and Unknown Salt forensic exams (`SAMPLE-X01` to `SAMPLE-X05`). Supports interactive nichrome-wire flame spectroscopy, Bunsen air-vane control, dropwise/excess wet reagent tests (`NaOH`, `NH₄OH`, `Dil. HCl`, `Dil. H₂SO₄`, `BaCl₂`, `AgNO₃`), precipitate and gas-effervescence macro views, solubility matrix reference, and `.txt` forensic report export.
3. **03 Crystallization** — Recrystallization of **4 solutes** (`CuSO₄·5H₂O`, `Benzoic Acid`, `KNO₃`, and `Potassium Alum`) plus **Unknown Impure Sample** practical exams (`CRYST-X1` to `CRYST-X3`). Simulates mass-conserving thermal dissolution and boil-off, hot gravity filtration, slow-bench vs. ice-bath cooling, seed nucleation, Buchner vacuum filtration, 0 °C cold solvent washing, watch-glass weighing, melting-point purity verification, solubility curves, crystal morphology views, and `.txt` Certificate of Analysis export.
4. **04 Distillation** — Simple (`N = 1`) and Vigreux fractional (`N = 5`) distillation of 4 binary mixtures (`Acetone–Water`, `Methanol–Water`, `Ethanol–Water` with 3-suffix Margules azeotrope at ~78.15 °C, `Hexane–Toluene`) plus Unknown Blend challenges (`DIST-X1` to `DIST-X3`). Uses mole-weighted Rayleigh pot/receiver composition conservation, Antoine + Margules VLE with overhead vapor dew-point thermometry, condenser cooling-water & dry-boil interlocks, boiling chips, `Forerun`/`Heart`/`Tail` receiver cuts, refractive index (`n_D^20`), VLE phase curves, and formula-safe CSV/forensic report export.

## Requirements

- Node.js `>= 20.19.0`
- npm (included with Node.js)

## Install and Run

```sh
npm install
npm run dev
```

The development server runs at `http://localhost:3000`. Routes include `/` (overview), `/login`, `/register`, `/dashboard`, `/account`, and `/labs/:experimentId` (`/labs/titration`, `/labs/salt`, `/labs/crystallization`, `/labs/distillation`).

Copy `.env.example` to `.env` to configure optional integrations:
- `GEMINI_API_KEY` & `GEMINI_MODEL` — enables Gemini AI evaluation in the Titration Evaluation Dossier and Lab Copilot (defaults to `gemini-2.5-flash`; falls back to deterministic grading when omitted).
- `MONGODB_URI` & `MONGODB_DB_NAME` — connects persistent `users`, `sessions`, `lab_runs`, and `saved_rigs` collections to MongoDB (defaults to `chemlab3d`; falls back to `MemoryLabStore` when omitted or unreachable for local dev and Guest Mode).
- `COOKIE_SECURE` — optional override for the `Secure` attribute on HTTP-only session cookies (defaults to `true` when `NODE_ENV=production`).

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

- `npm run lint` — Strict TypeScript type-check across split client (`tsconfig.app.json`) and server (`tsconfig.server.json`) configs
- `npm test` — Cross-platform auto-discovery runner executing all `*.test.ts` unit & integration suites under `src/` and `server/` via Node's test runner + `tsx`
- `npm run build` — Production client bundle into `dist/` with Rolldown vendor chunk splitting (`vendor-three`, `vendor-three-core`, `vendor-react`, `vendor-motion`)
- `npm run clean` — Removes `dist/`

## Project Structure

```text
server.ts                             # Entry point (dotenv + Express bootstrap)
server/                               # Backend MVC + MongoDB persistence
  app.ts                              # Express app, DB init, security headers, rate limiting, auth middleware, /api mount, Vite dev / dist SPA fallback
  app.test.ts                         # HTTP API integration tests (health, auth, runs CRUD/IDOR, AI evaluation)
  config/database.ts                  # MongoDB connection with MemoryLabStore fallback
  middleware/                         # authMiddleware.ts, rateLimit.ts, rateLimit.test.ts
  routes/                             # aiRoutes.ts, authRoutes.ts, labRunRoutes.ts, savedRigRoutes.ts
  controllers/                        # aiController.ts, authController.ts, labRunController.ts, savedRigController.ts
  services/                           # geminiEvaluationService.ts, storeService.ts, storeService.test.ts
  models/
    authModels.ts                     # Zod schemas (register/login/profile/password), async scrypt hashing, session helpers
    labRunModels.ts                   # Lab run Zod schema & TypeScript record interface
    savedRigModels.ts                 # Saved Apparatus Rig Zod schema & TypeScript record interface
    titrationEvaluation.ts            # Request schema & deterministic evaluation fallback
    titrationEvaluation.test.ts       # Backend schema & evaluation unit tests

src/
  App.tsx                             # React Router shell (/, /login, /register, /dashboard, /account, /labs/:experimentId)
  main.tsx                            # React entry point
  index.css                           # Tailwind v4 theme, top-layer <dialog>, :user-invalid
  constants/experiments.ts            # Shared experiment metadata & route catalog
  context/AuthContext.tsx             # Session provider, login/register/profile/password/logout, Guest Mode state
  pages/                              # LandingPage.tsx, AuthPage.tsx, DashboardPage.tsx, AccountPage.tsx, LabWorkbenchPage.tsx
  experiments/                        # Lazy-loaded experiment modules & custom hooks
    titration/                        # useTitrationLab.ts, TitrationWorkspace.tsx
    salt/                             # useSaltAnalysisLab.ts, SaltWorkspace.tsx
    crystallization/                  # useCrystallizationLab.ts, CrystallizationWorkspace.tsx
    distillation/                     # useDistillationLab.ts, DistillationWorkspace.tsx
  components/                         # Shared shell, modals, Apparatus Builder, and 3D/HUD components
    salt/, crystallization/, distillation/
  services/                           # apiClient.ts, chemistry models, apparatus DAG, exports, audio, visibility, tests
  types/                              # lab.ts, salt.ts, crystallization.ts, distillation.ts

.github/workflows/ci.yml              # GitHub Actions CI (lint, test, build, audit)
tsconfig.app.json                     # Strict TypeScript config for browser client (src/)
tsconfig.server.json                  # Strict TypeScript config for Node backend (server/, server.ts, vite.config.ts)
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
